import {afterEach,describe,expect,it} from "vitest";
import type {GameState} from "../../../packages/game-core/src/index";
import type {ClientCommand} from "../../../packages/protocol/src/index";
import {startPersistentServer,type PersistentServerOptions,type ServerLock} from "./persistent-server";
import {hashToken,type GameStore,type StoredSession} from "./persistent-store";
import {ControlledClock} from "./scheduler-test.fixture";

/** Behaves like the database: only JSON survives, and it outlives servers. */
class FakeDatabase implements GameStore {
 rows=new Map<string,string>();sessions=new Map<string,{gameId:string;playerId:string}>();
 locked=false;down=false;lose=()=>{};
 private check(){if(this.down)throw new Error("connection refused");}
 async get(id:string){this.check();const raw=this.rows.get(id);return raw?JSON.parse(raw) as GameState:undefined;}
 async compareAndSwap(game:GameState,version:number){
  if((await this.get(game.id))?.version!==version)return false;
  this.rows.set(game.id,JSON.stringify(game));return true;
 }
 async listActive(){this.check();return [...this.rows].filter(([,raw])=>{const g=JSON.parse(raw) as GameState;return g.deadlines&&g.phase!=="GAME_ENDED";}).map(([id])=>id);}
 async create(game:GameState,sessions:readonly StoredSession[]){
  if(this.rows.has(game.id))throw new Error("GAME_CREATION_CONFLICT");
  this.rows.set(game.id,JSON.stringify(game));this.add(game.id,sessions);
 }
 private add(gameId:string,sessions:readonly StoredSession[]){for(const s of sessions)this.sessions.set(s.tokenHash,{gameId,playerId:s.playerId});}
 async replaceSessions(gameId:string,sessions:readonly StoredSession[]){for(const [h,s] of this.sessions)if(s.gameId===gameId)this.sessions.delete(h);this.add(gameId,sessions);}
 async findSession(hash:string){this.check();return this.sessions.get(hash);}
 lock():ServerLock{let mine=false;return {
  acquire:async()=>{if(this.locked)return false;return mine=this.locked=true;},
  release:async()=>{if(mine)this.locked=mine=false;},
  onLost:listener=>{this.lose=listener;},
 };}
}
type Server=Awaited<ReturnType<typeof startPersistentServer>>;
const opened:Server[]=[];
let tokens=0;
async function start(db:FakeDatabase,clock:ControlledClock,extra:Partial<PersistentServerOptions>={}){
 const server=await startPersistentServer({store:db,lock:db.lock(),clock,entropy:{token:()=>`technical-session-token-${++tokens}`,seed:()=>133,random:()=>0},...extra});
 opened.push(server);await server.idle();return server;
}
afterEach(async()=>{for(const s of opened.splice(0))await s.close();});
const state=async(db:FakeDatabase,id="game")=>(await db.get(id))!;
async function send(server:Server,db:FakeDatabase,playerId:string,command:ClientCommand,commandId=`c-${playerId}-${command.type}`){
 const result=await server.service.execute({gameId:"game",playerId,commandId,expectedGameVersion:(await state(db)).version,command});
 await server.idle();return result;
}

describe("persistent server: saved games with running deadlines",()=>{
 it("finishes a game with nine absent players across repeated restarts",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  let server=await start(db,clock);await server.createGame("game");await server.idle();
  const phases=new Set<string>();
  for(let i=0;i<400&&(await state(db)).phase!=="GAME_ENDED";i++){
   phases.add((await state(db)).phase);
   await clock.advance(15_000,()=>server.idle());
   if(i%5===4){await server.close();expect(clock.tasks.size).toBe(0);server=await start(db,clock);}
  }
  expect(await state(db)).toMatchObject({phase:"GAME_ENDED",round:9,deadlines:{window:null}});
  expect([...phases].sort()).toEqual(["ACCUSATION_WINDOW","MARKET","MILITARY_PROGRAMMING","MISSION_DRAFT","PREPARATION","TRUTH_PHASE"]);
  expect(clock.tasks.size).toBe(0);
 },30_000);

 it("keeps the original deadline after a restart",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("game");await first.idle();
  const before=(await state(db)).deadlines;
  await clock.advance(60_000,()=>first.idle());await first.close();
  const second=await start(db,clock);
  expect(second.resumed).toEqual(["game"]);expect((await state(db)).deadlines).toEqual(before);
  await clock.advance(29_999,()=>second.idle());expect((await state(db)).phase).toBe("MISSION_DRAFT");
  await clock.advance(1,()=>second.idle());expect((await state(db)).phase).toBe("PREPARATION");
 });

 it("expires only the overdue step after a long stop, then gives a full new delay",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("game");await first.close();
  clock.time+=3_600_000;
  const second=await start(db,clock);await clock.advance(0,()=>second.idle());
  const g=await state(db);
  expect(g).toMatchObject({phase:"PREPARATION",round:1});
  expect(g.deadlines!.window).toMatchObject({startedAt:clock.time,expiresAt:clock.time+30_000});
 });

 it("keeps player tokens valid after a restart and stores only their hash",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock),links=await first.createGame("game");await first.close();
  expect(links).toHaveLength(9);
  for(const l of links){expect(JSON.stringify([...db.sessions])).not.toContain(l.token);expect(await db.findSession(await hashToken(l.token))).toEqual({gameId:"game",playerId:l.playerId});}
  const second=await start(db,clock),renewed=await second.renewLinks("game");
  expect(await db.findSession(await hashToken(links[0]!.token))).toBeUndefined();
  expect(await db.findSession(await hashToken(renewed[0]!.token))).toBeDefined();
 });

 it("recognises a command already accepted before the restart",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("game");
  const missionIds=(await state(db)).players["player-1"]!.private.missionDraft.offeredMissionIds.slice(0,2);
  const command:ClientCommand={type:"SELECT_MISSIONS",payload:{missionIds}};
  expect(await send(first,db,"player-1",command,"same")).toMatchObject({ok:true});await first.close();
  const second=await start(db,clock),version=(await state(db)).version;
  expect(await send(second,db,"player-1",command,"same")).toMatchObject({ok:true,duplicate:true});
  expect((await state(db)).version).toBe(version);
 });

 it("marks everyone as disconnected when it starts",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("game");await first.close();
  await start(db,clock);
  expect(Object.values((await state(db)).players).every(p=>!p.isConnected)).toBe(true);
 });

 it("retries the same deadline when storage is briefly unavailable",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock(),reports:unknown[]=[];
  const server=await start(db,clock,{report:e=>reports.push(e)});await server.createGame("game");await server.idle();
  db.down=true;await clock.advance(92_000,()=>server.idle());
  expect(reports).toEqual([{gameId:"game",code:"STORAGE_UNAVAILABLE",retryInMs:1000},{gameId:"game",code:"STORAGE_UNAVAILABLE",retryInMs:2000}]);
  db.down=false;await clock.advance(1_000,()=>server.idle());
  expect((await state(db)).phase).toBe("PREPARATION");expect(server.diagnostics().blocked).toEqual([]);
 });

 it("blocks only the damaged game",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("bad");await first.createGame("game");await first.close();
  const bad=await state(db,"bad");bad.deadlines!.window!.expiresAt+=1;db.rows.set("bad",JSON.stringify(bad));
  const second=await start(db,clock);
  await clock.advance(90_000,()=>second.idle());
  expect(second.diagnostics().blocked).toEqual(["bad"]);
  expect((await state(db)).phase).toBe("PREPARATION");expect((await state(db,"bad")).phase).toBe("MISSION_DRAFT");
 });

 it("refuses a second server, and stops itself if the lock is lost",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();let lost=0;
  const server=await start(db,clock,{onLockLost:()=>{lost++;}});await server.createGame("game");
  await expect(start(db,clock)).rejects.toThrow("SERVER_ALREADY_RUNNING");
  db.lose();await server.close();expect(lost).toBe(1);expect(clock.tasks.size).toBe(0);
  await expect(server.createGame("other")).rejects.toThrow("SERVER_CLOSED");
  await expect(server.service.view("game","player-1")).rejects.toThrow("SERVER_CLOSED");
 });
});
