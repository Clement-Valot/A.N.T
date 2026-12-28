import type {GameId} from "../../../packages/protocol/src/index";
import type {GameState} from "../../../packages/game-core/src/index";
import type {GameRepository} from "./index";

export interface SqlExecutor {
 query<T=unknown>(sql:string,params:readonly unknown[]):Promise<{rows:T[];rowCount:number}>;
}
type SnapshotRow={state_json:GameState;version:number};

export class PostgresGameRepository implements GameRepository {
 constructor(private readonly db:SqlExecutor){}
 async get(gameId:GameId){
   const r=await this.db.query<SnapshotRow>("select state_json, version from ant_game_snapshot where game_id=$1",[gameId]);
   return r.rows[0]?.state_json;
 }
 async put(game:GameState){
   await this.db.query(
    `insert into ant_game_snapshot(game_id,version,state_json,updated_at) values($1,$2,$3,now())
     on conflict(game_id) do update set version=excluded.version,state_json=excluded.state_json,updated_at=now()`,
    [game.id,game.version,game]
   );
 }
 async compareAndSwap(game:GameState,expectedVersion:number){
   const r=await this.db.query(
    `update ant_game_snapshot set version=$2,state_json=$3,updated_at=now()
     where game_id=$1 and version=$4`,
    [game.id,game.version,game,expectedVersion]
   );
   return r.rowCount===1;
 }
}
export interface AuditEvent {gameId:GameId;gameVersion:number;commandId:string;playerId:string;commandType:string;createdAt?:Date}
export class PostgresAuditLog {
 constructor(private readonly db:SqlExecutor){}
 async append(e:AuditEvent){
   await this.db.query(
    `insert into ant_game_event(game_id,game_version,command_id,player_id,command_type,created_at)
     values($1,$2,$3,$4,$5,coalesce($6,now())) on conflict(command_id) do nothing`,
    [e.gameId,e.gameVersion,e.commandId,e.playerId,e.commandType,e.createdAt]
   );
 }
}
