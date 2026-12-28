/** Durable storage for the single game server: games, deadlines and sessions. */
import type {GameState} from "../../../packages/game-core/src/index";
import type {GameId,PlayerId} from "../../../packages/protocol/src/index";
import type {GameRepository} from "./index";
import type {Lobby,LobbyStore} from "./lobby";
import {PostgresGameRepository,type SqlExecutor} from "./persistence";
import type {SessionPrincipal} from "./transport";

/** Only the hash of a session token is ever stored. */
export type StoredSession={tokenHash:string;playerId:PlayerId};
export interface GameStore extends Pick<GameRepository,"get"|"compareAndSwap">,LobbyStore {
 /** Games that are not finished and carry persisted deadlines. */
 listActive():Promise<GameId[]>;
 /** Game and sessions are created together or not at all. */
 create(game:GameState,sessions:readonly StoredSession[]):Promise<void>;
 /** Same, and closes the lobby in the same transaction. */
 createFromLobby(game:GameState,sessions:readonly StoredSession[],lobby:Lobby):Promise<void>;
 replaceSessions(gameId:GameId,sessions:readonly StoredSession[]):Promise<void>;
 findSession(tokenHash:string):Promise<SessionPrincipal|undefined>;
}

export const PERSISTENT_SCHEMA=[
 `create table if not exists ant_game_snapshot(
  game_id text primary key,
  version integer not null check(version>=0),
  state_json jsonb not null,
  updated_at timestamptz not null default now()
 )`,
 `create table if not exists ant_session(
  token_hash text primary key,
  game_id text not null references ant_game_snapshot(game_id) on delete cascade,
  player_id text not null,
  created_at timestamptz not null default now()
 )`,
 `create index if not exists ant_session_game_idx on ant_session(game_id)`,
 `create table if not exists ant_lobby(
  code text primary key,
  version integer not null,
  lobby_json jsonb not null,
  created_ms bigint not null
 )`,
] as const;

export class PostgresGameStore implements GameStore {
 private readonly games:PostgresGameRepository;
 constructor(private readonly db:SqlExecutor){this.games=new PostgresGameRepository(db);}
 async prepare(){for(const statement of PERSISTENT_SCHEMA)await this.db.query(statement,[]);}
 get(gameId:GameId){return this.games.get(gameId);}
 compareAndSwap(game:GameState,expectedVersion:number){return this.games.compareAndSwap(game,expectedVersion);}
 async listActive(){
  const r=await this.db.query<{game_id:string}>(
   `select game_id from ant_game_snapshot
    where state_json->>'phase'<>'GAME_ENDED' and state_json ? 'deadlines' order by game_id`,[]);
  return r.rows.map(row=>row.game_id);
 }
 async create(game:GameState,sessions:readonly StoredSession[]){
  // One statement, hence one transaction, whatever the pooled connection.
  const r=await this.db.query(
   `with created as (
     insert into ant_game_snapshot(game_id,version,state_json) values($1,$2,$3)
     on conflict(game_id) do nothing returning game_id)
    insert into ant_session(token_hash,game_id,player_id)
    select s.token_hash,created.game_id,s.player_id
    from created,unnest($4::text[],$5::text[]) as s(token_hash,player_id)`,
   [game.id,game.version,game,sessions.map(s=>s.tokenHash),sessions.map(s=>s.playerId)]);
  if(r.rowCount!==sessions.length||!sessions.length)throw new Error("GAME_CREATION_CONFLICT");
 }
 async createFromLobby(game:GameState,sessions:readonly StoredSession[],lobby:Lobby){
  const r=await this.db.query(
   `with closed as (
     update ant_lobby set version=$7,lobby_json=$8 where code=$6 and version=$7-1 returning code),
    created as (
     insert into ant_game_snapshot(game_id,version,state_json) select $1,$2,$3 from closed returning game_id)
    insert into ant_session(token_hash,game_id,player_id)
    select s.token_hash,created.game_id,s.player_id
    from created,unnest($4::text[],$5::text[]) as s(token_hash,player_id)`,
   [game.id,game.version,game,sessions.map(s=>s.tokenHash),sessions.map(s=>s.playerId),lobby.code,lobby.version,lobby]);
  if(r.rowCount!==sessions.length||!sessions.length)throw new Error("GAME_CREATION_CONFLICT");
 }
 async getLobby(code:string){
  const r=await this.db.query<{lobby_json:Lobby}>("select lobby_json from ant_lobby where code=$1",[code]);
  return r.rows[0]?.lobby_json;
 }
 async insertLobby(lobby:Lobby){
  const r=await this.db.query("insert into ant_lobby(code,version,lobby_json,created_ms) values($1,$2,$3,$4) on conflict(code) do nothing",[lobby.code,lobby.version,lobby,lobby.createdAt]);
  return r.rowCount===1;
 }
 async updateLobby(lobby:Lobby){
  const r=await this.db.query("update ant_lobby set version=$2,lobby_json=$3 where code=$1 and version=$2-1",[lobby.code,lobby.version,lobby]);
  return r.rowCount===1;
 }
 async deleteLobby(code:string){await this.db.query("delete from ant_lobby where code=$1",[code]);}
 async countLobbies(){const r=await this.db.query<{n:number}>("select count(*)::int as n from ant_lobby",[]);return r.rows[0]!.n;}
 async purgeLobbies(createdBefore:number){await this.db.query("delete from ant_lobby where created_ms<$1",[createdBefore]);}
 async replaceSessions(gameId:GameId,sessions:readonly StoredSession[]){
  await this.db.query(
   `with revoked as (delete from ant_session where game_id=$1)
    insert into ant_session(token_hash,game_id,player_id)
    select s.token_hash,$1,s.player_id from unnest($2::text[],$3::text[]) as s(token_hash,player_id)`,
   [gameId,sessions.map(s=>s.tokenHash),sessions.map(s=>s.playerId)]);
 }
 async findSession(tokenHash:string){
  const r=await this.db.query<{game_id:string;player_id:string}>("select game_id,player_id from ant_session where token_hash=$1",[tokenHash]);
  const row=r.rows[0];return row?{gameId:row.game_id,playerId:row.player_id}:undefined;
 }
}

export async function hashToken(token:string){
 const digest=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
