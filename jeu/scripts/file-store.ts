/** Trial games on one computer: everything in memory, copied to one JSON file. No database, no password. */
import {mkdir,readFile,rename,writeFile} from "node:fs/promises";
import {dirname} from "node:path";
import type {GameState} from "../packages/game-core/src/index";
import type {GameId} from "../packages/protocol/src/index";
import type {Lobby} from "../apps/server/src/lobby";
import type {GameStore,StoredSession} from "../apps/server/src/persistent-store";

type Row={gameId:GameId;playerId:string};
type Saved={games:Record<string,GameState>;sessions:Record<string,Row>;lobbies:Record<string,Lobby>};
const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;

export class FileGameStore implements GameStore {
 private data:Saved={games:{},sessions:{},lobbies:{}};
 private writing:Promise<void>|undefined;
 private dirty=false;
 constructor(private readonly path:string,private readonly report:(error:unknown)=>void=()=>{}){}
 /** A missing file is a first start. An unreadable one is refused, never overwritten. */
 async prepare(){
  let text:string;
  try{text=await readFile(this.path,"utf8");}
  catch(error){if((error as {code?:string}).code==="ENOENT"){await mkdir(dirname(this.path),{recursive:true});return;}throw error;}
  try{
   const saved=JSON.parse(text) as Partial<Saved>;
   if(!saved.games||!saved.sessions||!saved.lobbies)throw new Error();
   // Finished games are of no use after a restart.
   const games=Object.fromEntries(Object.entries(saved.games).filter(([,g])=>g.phase!=="GAME_ENDED"));
   this.data={games,sessions:Object.fromEntries(Object.entries(saved.sessions).filter(([,s])=>games[s.gameId])),lobbies:saved.lobbies};
  }catch{throw new Error("SAVE_FILE_UNREADABLE");}
 }
 private save(){
  this.dirty=true;
  this.writing??=(async()=>{
   // Several moves close together make one write.
   while(this.dirty){await new Promise(done=>setTimeout(done,200));await this.write();}
  })().catch(this.report).finally(()=>{this.writing=undefined;});
 }
 private async write(){
  this.dirty=false;const temporary=`${this.path}.tmp`;
  await writeFile(temporary,JSON.stringify(this.data));await rename(temporary,this.path);
 }
 async close(){await this.writing;}
 async get(gameId:GameId){const game=this.data.games[gameId];return game&&copy(game);}
 async compareAndSwap(game:GameState,expectedVersion:number){
  if(this.data.games[game.id]?.version!==expectedVersion)return false;
  this.data.games[game.id]=copy(game);this.save();return true;
 }
 async listActive(){return Object.values(this.data.games).filter(g=>g.phase!=="GAME_ENDED"&&"deadlines" in g).map(g=>g.id).sort();}
 private insert(game:GameState,sessions:readonly StoredSession[]){
  if(this.data.games[game.id]||!sessions.length||sessions.some(s=>this.data.sessions[s.tokenHash]))throw new Error("GAME_CREATION_CONFLICT");
  this.data.games[game.id]=copy(game);for(const s of sessions)this.data.sessions[s.tokenHash]={gameId:game.id,playerId:s.playerId};this.save();
 }
 async create(game:GameState,sessions:readonly StoredSession[]){this.insert(game,sessions);}
 async createFromLobby(game:GameState,sessions:readonly StoredSession[],lobby:Lobby){
  if(this.data.lobbies[lobby.code]?.version!==lobby.version-1)throw new Error("GAME_CREATION_CONFLICT");
  this.insert(game,sessions);this.data.lobbies[lobby.code]=copy(lobby);
 }
 async replaceSessions(gameId:GameId,sessions:readonly StoredSession[]){
  for(const [hash,s] of Object.entries(this.data.sessions))if(s.gameId===gameId)delete this.data.sessions[hash];
  for(const s of sessions)this.data.sessions[s.tokenHash]={gameId,playerId:s.playerId};this.save();
 }
 async findSession(tokenHash:string){const s=this.data.sessions[tokenHash];return s&&{...s};}
 async getLobby(code:string){const lobby=this.data.lobbies[code];return lobby&&copy(lobby);}
 async insertLobby(lobby:Lobby){if(this.data.lobbies[lobby.code])return false;this.data.lobbies[lobby.code]=copy(lobby);this.save();return true;}
 async updateLobby(lobby:Lobby){if(this.data.lobbies[lobby.code]?.version!==lobby.version-1)return false;this.data.lobbies[lobby.code]=copy(lobby);this.save();return true;}
 async deleteLobby(code:string){delete this.data.lobbies[code];this.save();}
 async countLobbies(){return Object.keys(this.data.lobbies).length;}
 async purgeLobbies(createdBefore:number){for(const l of Object.values(this.data.lobbies))if(l.createdAt<createdBefore){delete this.data.lobbies[l.code];this.save();}}
}
