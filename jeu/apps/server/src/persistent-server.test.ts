import {afterEach,describe,expect,it} from "vitest";
import type {GameState} from "../../../packages/game-core/src/index";
import * as core from "../../../packages/game-core/src/index";
import type {ClientCommand} from "../../../packages/protocol/src/index";
import {startPersistentServer,type PersistentServerOptions,type ServerLock} from "./persistent-server";
import type {Lobby} from "./lobby";
import type {LobbyEntry,LobbyView} from "../../../packages/protocol/src/lobby";
import {hashToken,type GameStore,type StoredSession} from "./persistent-store";
import {ControlledClock} from "./scheduler-test.fixture";

/** Behaves like the database: only JSON survives, and it outlives servers. */
class FakeDatabase implements GameStore {
 rows=new Map<string,string>();sessions=new Map<string,{gameId:string;playerId:string}>();
 lobbies=new Map<string,string>();
 async getLobby(code:string){this.check();const raw=this.lobbies.get(code);return raw?JSON.parse(raw) as Lobby:undefined;}
 async insertLobby(l:Lobby){if(this.lobbies.has(l.code))return false;this.lobbies.set(l.code,JSON.stringify(l));return true;}
 async updateLobby(l:Lobby){if((await this.getLobby(l.code))?.version!==l.version-1)return false;this.lobbies.set(l.code,JSON.stringify(l));return true;}
 async deleteLobby(code:string){this.lobbies.delete(code);}
 async countLobbies(){return this.lobbies.size;}
 async purgeLobbies(before:number){for(const [code,raw] of this.lobbies)if((JSON.parse(raw) as Lobby).createdAt<before)this.lobbies.delete(code);}
 async createFromLobby(game:GameState,sessions:readonly StoredSession[],l:Lobby){if(!await this.updateLobby(l))throw new Error("GAME_CREATION_CONFLICT");await this.create(game,sessions);}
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
  expect([...phases].sort()).toEqual(["MARKET","MILITARY_PROGRAMMING","MISSION_DRAFT","PREPARATION","TRUTH_PHASE"]);
  await clock.advance(1_000,()=>server.idle());
  expect(clock.tasks.size).toBe(0);
 },30_000);

 it("keeps the original deadline after a restart",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("game");await first.idle();
  const before=(await state(db)).deadlines;
  await clock.advance(60_000,()=>first.idle());await first.close();
  const second=await start(db,clock);
  expect(second.resumed).toEqual(["game"]);expect((await state(db)).deadlines).toEqual(before);
  await clock.advance(89_999,()=>second.idle());expect((await state(db)).phase).toBe("MISSION_DRAFT");
  await clock.advance(1,()=>second.idle());expect((await state(db)).phase).toBe("PREPARATION");
 });

 it("expires only the overdue step after a long stop, then gives a full new delay",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("game");await first.close();
  clock.time+=3_600_000;
  const second=await start(db,clock);await clock.advance(0,()=>second.idle());
  const g=await state(db);
  expect(g).toMatchObject({phase:"PREPARATION",round:1});
  expect(g.deadlines!.window).toMatchObject({startedAt:clock.time,expiresAt:clock.time+45_000});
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
  db.down=true;await clock.advance(152_000,()=>server.idle());
  expect(reports).toEqual([{gameId:"game",code:"STORAGE_UNAVAILABLE",retryInMs:1000},{gameId:"game",code:"STORAGE_UNAVAILABLE",retryInMs:2000}]);
  db.down=false;await clock.advance(1_000,()=>server.idle());
  expect((await state(db)).phase).toBe("PREPARATION");expect(server.diagnostics().blocked).toEqual([]);
 });

 it("blocks only the damaged game",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock();
  const first=await start(db,clock);await first.createGame("bad");await first.createGame("game");await first.close();
  const bad=await state(db,"bad");bad.deadlines!.window!.expiresAt+=1;db.rows.set("bad",JSON.stringify(bad));
  const second=await start(db,clock);
  await clock.advance(150_000,()=>second.idle());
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

describe("lobby",()=>{
 const post=async(server:Server,path:string,body:object={},token?:string)=>{
  const r=await server.app.inject({method:"POST",url:path,payload:body,...(token?{headers:{authorization:`Bearer ${token}`}}:{})});
  return {status:r.statusCode,body:r.json() as LobbyEntry&LobbyView&{error?:string}};
 };
 const names=["Ana","Bruno","Chloé","David","Élise","Farid","Gaëlle","Hugo","Inès"];
 async function full(server:Server){
  const host=(await post(server,"/lobby",{name:names[0]})).body,code=host.lobby.code,tokens=[host.token];
  for(const name of names.slice(1))tokens.push((await post(server,`/lobby/${code}/join`,{name})).body.token);
  return {code,tokens};
 }
 const ready=async(server:Server,code:string,tokens:string[])=>{for(const t of tokens.slice(1))expect((await post(server,`/lobby/${code}/ready`,{ready:true},t)).status).toBe(200);};

 it("goes from creation to a running game with chosen names and the same tokens",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock(),server=await start(db,clock),{code,tokens}=await full(server);
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);expect(new Set(tokens).size).toBe(9);
  const go=()=>post(server,`/lobby/${code}/start`,{},tokens[0]);
  expect(await go()).toMatchObject({status:409,body:{error:"NOT_READY"}});
  await ready(server,code,tokens);
  await clock.advance(600_000,()=>server.idle()); // waiting costs no game time
  await post(server,`/lobby/${code}/state`,{},tokens[0]);
  const started=await go();await server.idle();
  const gameId=started.body.gameId!,g=await state(db,gameId);
  expect(g).toMatchObject({phase:"MISSION_DRAFT",deadlines:{window:{startedAt:clock.time,expiresAt:clock.time+150_000}}});
  expect(Object.values(g.players).map(p=>p.displayName)).toEqual(names);
  expect(await db.findSession(await hashToken(tokens[4]!))).toEqual({gameId,playerId:"player-5"});
  expect((await go()).body.gameId).toBe(gameId);expect(db.rows.size).toBe(1);
  expect((await post(server,`/lobby/${code}/join`,{name:"Tard"})).body.error).toBe("ALREADY_STARTED");
  await clock.advance(150_000,()=>server.idle());expect((await state(db,gameId)).phase).toBe("PREPARATION");
 });
 it("creates one game when start is clicked twice at once",async()=>{
  const db=new FakeDatabase(),server=await start(db,new ControlledClock()),{code,tokens}=await full(server);await ready(server,code,tokens);
  const both=await Promise.all([1,2].map(()=>post(server,`/lobby/${code}/start`,{},tokens[0])));
  expect(both.map(r=>r.status)).toEqual([200,200]);expect(both[0]!.body.gameId).toBe(both[1]!.body.gameId);expect(db.rows.size).toBe(1);
 });
 it("never seats two people in the same place, nor a tenth player",async()=>{
  const db=new FakeDatabase(),server=await start(db,new ControlledClock()),code=(await post(server,"/lobby",{name:"Hôte"})).body.lobby.code;
  const joins=await Promise.all(Array.from({length:12},(_,i)=>post(server,`/lobby/${code}/join`,{name:`Joueur ${i}`})));
  const seated=joins.filter(j=>j.status===200);
  expect(new Set(seated.map(j=>j.body.lobby.you)).size).toBe(8);
  expect(joins.filter(j=>j.body.error==="LOBBY_FULL")).toHaveLength(4);
 });
 it("refuses bad names, duplicates, unknown codes and foreign tokens",async()=>{
  const db=new FakeDatabase(),server=await start(db,new ControlledClock());
  for(const name of [""," a ","<b>x</b>","x".repeat(21)])expect((await post(server,"/lobby",{name})).body.error).toBe("INVALID_NAME");
  expect((await post(server,"/lobby",{})).body.error).toBe("INVALID_REQUEST");
  const {lobby,token}=(await post(server,"/lobby",{name:"Ana"})).body,other=(await post(server,"/lobby",{name:"Ana"})).body;
  expect((await post(server,`/lobby/${lobby.code.toLowerCase()}/join`,{name:"aNA"})).body.error).toBe("NAME_TAKEN");
  expect((await post(server,"/lobby/ZZZZZZ/join",{name:"Bob"})).body.error).toBe("LOBBY_NOT_FOUND");
  expect((await post(server,`/lobby/${lobby.code}/state`,{},other.token)).body.error).toBe("NOT_A_MEMBER");
  expect((await post(server,`/lobby/${lobby.code}/state`)).status).toBe(401);
  const seen=await post(server,`/lobby/${lobby.code}/state`,{},token);
  expect(JSON.stringify(seen.body)).not.toMatch(/token|hash/i);expect([...db.lobbies.values()].join()).not.toContain(token);
 });
 it("lets the host remove a player, whose token stops working",async()=>{
  const db=new FakeDatabase(),server=await start(db,new ControlledClock()),{code,tokens}=await full(server);
  expect((await post(server,`/lobby/${code}/remove`,{playerId:"player-3"},tokens[1])).body.error).toBe("HOST_ONLY");
  expect((await post(server,`/lobby/${code}/remove`,{playerId:"player-3"},tokens[0])).body.members).toHaveLength(8);
  expect((await post(server,`/lobby/${code}/state`,{},tokens[2])).body.error).toBe("NOT_A_MEMBER");
  expect((await post(server,`/lobby/${code}/join`,{name:"Zoé"})).body.lobby.you).toBe("player-3");
 });
 it("hands over the host role on leave or long absence, and deletes an empty lobby",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock(),server=await start(db,clock);
  const a=(await post(server,"/lobby",{name:"Ana"})).body,code=a.lobby.code,b=(await post(server,`/lobby/${code}/join`,{name:"Bob"})).body;
  clock.time+=59_000;expect((await post(server,`/lobby/${code}/state`,{},b.token)).body.hostId).toBe("player-1");
  clock.time+=2_000;expect((await post(server,`/lobby/${code}/state`,{},b.token)).body.hostId).toBe("player-2");
  expect((await post(server,`/lobby/${code}/state`,{},a.token)).body.hostId).toBe("player-1");
  await post(server,`/lobby/${code}/leave`,{},a.token);
  expect((await post(server,`/lobby/${code}/state`,{},b.token)).body).toMatchObject({hostId:"player-2",members:[{name:"Bob"}]});
  await post(server,`/lobby/${code}/leave`,{},b.token);expect(db.lobbies.size).toBe(0);
 });
 it("keeps the lobby across a server restart",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock(),first=await start(db,clock),{code,tokens}=await full(first);await ready(first,code,tokens);await first.close();
  const second=await start(db,clock);
  expect((await post(second,`/lobby/${code}/start`,{},tokens[0])).status).toBe(200);
 });
 it("fills free seats with automatic players, and lets people take them back",async()=>{
  const db=new FakeDatabase(),server=await start(db,new ControlledClock());
  const host=(await post(server,"/lobby",{name:"robot 1"})).body,code=host.lobby.code,bob=(await post(server,`/lobby/${code}/join`,{name:"Bob"})).body;
  expect((await post(server,`/lobby/${code}/fill`,{},bob.token)).body.error).toBe("HOST_ONLY");
  const filled=(await post(server,`/lobby/${code}/fill`,{},host.token)).body;
  expect(filled.members).toHaveLength(9);expect(filled.members.filter(m=>m.auto)).toHaveLength(7);expect(new Set(filled.members.map(m=>m.name.toLowerCase())).size).toBe(9);
  expect(filled.members.filter(m=>m.auto).every(m=>m.ready&&m.present)).toBe(true);
  const zoe=(await post(server,`/lobby/${code}/join`,{name:"Zoé"})).body;expect(zoe.lobby.members.filter(m=>m.auto)).toHaveLength(6);expect(zoe.lobby.members).toHaveLength(9);
  await post(server,`/lobby/${code}/leave`,{},host.token);
  const left=(await post(server,`/lobby/${code}/state`,{},bob.token)).body;expect(left.hostId).toBe("player-2");
  await post(server,`/lobby/${code}/leave`,{},zoe.token);await post(server,`/lobby/${code}/leave`,{},bob.token);expect(db.lobbies.size).toBe(0);
 });
 it("plays for a person who left, after a minute, until they come back",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock(),server=await start(db,clock);await server.createGame("game");
  for(const p of Object.keys((await state(db)).players))await server.service.setConnected("game",p,true);
  await server.idle();await server.service.setConnected("game","player-2",false);
  const locked=async(p:string)=>(await state(db)).players[p]!.private.missionDraft.locked;
  await clock.advance(58_000,()=>server.idle());expect(await locked("player-2")).toBe(false);
  for(let i=0;i<6;i++)await clock.advance(1_000,()=>server.idle());expect(await locked("player-2")).toBe(true);expect(await locked("player-1")).toBe(false);
  await server.service.setConnected("game","player-2",true);
  for(const p of ["player-1","player-3","player-4","player-5","player-6","player-7","player-8","player-9"])await send(server,db,p,{type:"SELECT_MISSIONS",payload:{missionIds:core.projectGameView(await state(db),p).own!.missionDraft.offered.slice(0,2).map(m=>m.id)}});
  await clock.advance(5_000,()=>server.idle());const back=await state(db);
  expect(back.phase).toBe("PREPARATION");expect(back.players["player-2"]!.private.preparation.ready).toBe(core.nothingToPrepare(back.players["player-2"]!));
  // Nobody left at all: the game keeps its deadlines and does not run away.
  for(const p of Object.keys(back.players))await server.service.setConnected("game",p,false);
  await clock.advance(30_000,()=>server.idle());expect((await state(db)).phase).toBe("PREPARATION");
 });
 it("lets the host play with six, keeps people and sends extra robots away",async()=>{
  const db=new FakeDatabase(),server=await start(db,new ControlledClock());
  const host=(await post(server,"/lobby",{name:"Ana"})).body,code=host.lobby.code,bob=(await post(server,`/lobby/${code}/join`,{name:"Bob"})).body;
  const size=(n:number,token=host.token)=>post(server,`/lobby/${code}/size`,{size:n} as never,token);
  expect((await size(6,bob.token)).body.error).toBe("HOST_ONLY");expect((await size(7)).body.error).toBe("INVALID_REQUEST");
  await post(server,`/lobby/${code}/fill`,{},host.token);const six=(await size(6)).body;
  expect(six.size).toBe(6);expect(six.members).toHaveLength(6);expect(six.members.filter(m=>!m.auto).map(m=>m.name)).toEqual(["Ana","Bob"]);
  for(const name of ["Chloé","David","Élise","Farid"])await post(server,`/lobby/${code}/join`,{name});
  expect((await post(server,`/lobby/${code}/join`,{name:"Gaëlle"})).body.error).toBe("LOBBY_FULL");
  expect((await size(9)).body.size).toBe(9);await post(server,`/lobby/${code}/join`,{name:"Gaëlle"});expect((await size(6)).body.error).toBe("LOBBY_FULL");
 });
 it.each([9,6])("plays a whole game with one absent person and automatic players, across restarts (%i seats)",async seats=>{
  const db=new FakeDatabase(),clock=new ControlledClock();let seed=7;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const open=()=>start(db,clock,{entropy:{token:()=>`technical-session-token-${++tokens}`,seed:()=>133,random}});
  let server=await open();const host=(await post(server,"/lobby",{name:"Ana"})).body,code=host.lobby.code;
  if(seats===6)await post(server,`/lobby/${code}/size`,{size:6} as never,host.token);
  await post(server,`/lobby/${code}/fill`,{},host.token);
  const id=(await post(server,`/lobby/${code}/start`,{},host.token)).body.gameId!;await server.idle();
  await clock.advance(1_000,()=>server.idle());
  let g=await state(db,id);expect(Object.values(g.players).filter(p=>p.private.missionDraft.locked).map(p=>p.id)).toEqual(g.autoPlayerIds);
  expect(g.phase).toBe("MISSION_DRAFT"); // they wait for the person, whose delay is untouched
  for(let i=0;i<4000&&(g=await state(db,id)).phase!=="GAME_ENDED";i++){
   await clock.advance(1_000,()=>server.idle());
   if(i%200===199){await server.close();expect(clock.tasks.size).toBe(0);server=await open();}
  }
  expect(g).toMatchObject({phase:"GAME_ENDED",round:9});
  const robots=g.autoPlayerIds!.map(p=>g.players[p]!);
  expect(robots.every(p=>p.isConnected)).toBe(true);expect(robots.some(p=>p.stacks.some(s=>s.cardInstanceIds.length>1))).toBe(true);
  expect(robots.flatMap(p=>p.private.roundReports!.flatMap(r=>r.combats)).length).toBeGreaterThan(0);
  expect(g.accusations).toEqual([]);expect(Object.keys(g.truth.submissions)).toHaveLength(seats);
  await clock.advance(1_000,()=>server.idle());expect(clock.tasks.size).toBe(0);
 },30_000);
 it("limits repeated attempts and hides storage failures",async()=>{
  const db=new FakeDatabase(),clock=new ControlledClock(),server=await start(db,clock);
  for(let i=0;i<60;i++)await post(server,"/lobby/ZZZZZZ/join",{name:"Bob"});
  expect((await post(server,"/lobby/ZZZZZZ/join",{name:"Bob"})).status).toBe(429);
  clock.time+=60_000;db.down=true;
  expect(await post(server,"/lobby/ZZZZZZ/join",{name:"Bob"})).toEqual({status:503,body:{error:"UNAVAILABLE"}});
 });
});
