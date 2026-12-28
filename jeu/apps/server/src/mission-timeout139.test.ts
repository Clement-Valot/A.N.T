import {describe,it,expect,vi} from "vitest";
import {createLocalTestGame} from "./local-test-game";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {selectTimedOutMissions} from "./mission-timeout";
import {admissibleMissionPairs} from "../../../packages/game-core/src/mission-offers";
import {MISSIONS_V1} from "../../../packages/game-data/src/index";
import type {GameState} from "../../../packages/game-core/src/index";
import {createIsolatedServer} from "./isolated-server";
import {ControlledClock,schedulerEnv,schedulerEntropy} from "./scheduler-test.fixture";

const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const personal=MISSIONS_V1.filter(m=>m.scope==="PERSONAL"),collective=MISSIONS_V1.filter(m=>m.scope==="COLLECTIVE");
async function setup(snapshot?:GameState,random=vi.fn(()=>0.25)){
 const clock={time:1000};let seq=0;
 const runtime={now:()=>clock.time,windowId:()=>"draft139-"+ ++seq,random};
 const game=snapshot??createLocalTestGame("isolated-browser-mission139-unit",{random:()=>0,deadlineTracking:true,deadlineRuntime:runtime});
 const repo=new InMemoryGameRepository();await repo.put(game);const hub=new ConnectionHub(),svc=new AuthoritativeGameService(repo,hub,runtime);
 const state=async()=>(await repo.get(game.id))!;
 const window=game.deadlines?.window;
 const send=async(id:string)=>{const g=await state(),pair=admissibleMissionPairs(g.players[id]!.private.missionDraft.offeredMissionIds,MISSIONS_V1)[0]!;
  return svc.execute({gameId:g.id,playerId:id,commandId:"manual-"+id,expectedGameVersion:g.version,command:{type:"SELECT_MISSIONS",payload:{missionIds:pair}}});};
 const expire=(id:string)=>svc.expireDeadline(game.id,window!.id,window!.decisions.find(d=>d.playerId===id)!.id);
 return {clock,runtime,random,game,repo,hub,svc,state,window,send,expire};
}
describe("139.B persisted MISSION_DRAFT fallback",()=>{
 it("opens a common 90s window with the initial persisted offers, independently of views/presence",async()=>{
  const h=await setup(),w=h.window!;
  expect(w).toMatchObject({phase:"MISSION_DRAFT",round:0,scope:"PHASE",startedAt:1000,durationMs:90000,expiresAt:91000});
  expect(w.decisions).toHaveLength(9);expect(w.decisions.every(d=>d.kind==="MISSION_DRAFT")).toBe(true);
  const before=clone(await h.state());await h.svc.view(h.game.id,"player-1");expect(await h.state()).toEqual(before);
  await h.svc.setConnected(h.game.id,"player-1",false);await h.svc.reconnect(h.game.id,{playerId:"player-1",send:()=>{}});
  expect((await h.state()).deadlines!.window).toEqual(w);
 });
 it("rejects premature expiration without drawing, writing or emitting an event",async()=>{
  const h=await setup();h.clock.time=90999;const before=clone(await h.state());
  expect(await h.expire("player-1")).toMatchObject({status:"NOT_DUE"});expect(h.random).not.toHaveBeenCalled();expect(await h.state()).toEqual(before);
 });
 it("preserves a manual lock, with no random draw or timeout event",async()=>{
  const h=await setup();expect((await h.send("player-1")).ok).toBe(true);const before=clone(await h.state());h.clock.time=91000;
  expect(await h.expire("player-1")).toMatchObject({status:"NOT_PENDING"});expect(h.random).not.toHaveBeenCalled();expect(await h.state()).toEqual(before);
  expect(before.players["player-1"]!.private.missionDraft).not.toHaveProperty("timeoutSelection");
 });
 it.each([1,5,9])("advances after %s missing selections and applies round income once",async absent=>{
  const h=await setup();for(let i=1;i<=9-absent;i++)expect((await h.send("player-"+i)).ok).toBe(true);
  h.clock.time=91000;
  for(let i=10-absent;i<=9;i++)expect(await h.expire("player-"+i)).toMatchObject({status:"APPLIED"});
  const after=await h.state();expect(after).toMatchObject({phase:"PREPARATION",round:1});
  expect(after.deadlines!.window).toMatchObject({phase:"PREPARATION",startedAt:91000,expiresAt:121000});
  const events=Object.values(after.players).flatMap(p=>p.private.missionDraft.timeoutSelection?[p.private.missionDraft.timeoutSelection]:[]);
  expect(events).toHaveLength(absent);expect(new Set(events.map(e=>e.id)).size).toBe(absent);expect(h.random).toHaveBeenCalledTimes(absent);
  for(const p of Object.values(after.players)){expect(p.private.missionDraft.locked).toBe(true);expect(p.private.missions).toHaveLength(2);expect(p.resources.coins).toBe(4);}
  expect(await h.expire("player-9")).toMatchObject({status:"STALE"});expect(await h.state()).toBe(after);expect(h.random).toHaveBeenCalledTimes(absent);
 });
 it("reaches every pair on equal intervals and replays the persisted private draw",async()=>{
  const h=await setup(),g=clone(h.game),p=g.players["player-1"]!;
  p.private.missionDraft.offeredMissionIds=personal.slice(0,4).map(m=>m.id);
  const expected:string[]=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)expected.push([personal[i]!.id,personal[j]!.id].join("|"));
  const seen:string[]=[];
  for(let i=0;i<6;i++){
   const draw=(i+0.5)/6,a=selectTimedOutMissions(g,p.id,h.window!.id,"decision",()=>draw),saved=clone(a);
   seen.push(saved.players[p.id]!.private.missionDraft.selectedMissionIds.join("|"));
   const event=saved.players[p.id]!.private.missionDraft.timeoutSelection!;
   expect(selectTimedOutMissions(g,p.id,h.window!.id,"decision",()=>event.draw)).toEqual(saved);
  }
  expect(seen).toEqual(expected);expect(new Set(seen).size).toBe(6);
 });
 it("samples only admissible pairs, never two collective missions",async()=>{
  const h=await setup(),g=clone(h.game);g.players["player-1"]!.private.missionDraft.offeredMissionIds=[personal[0]!.id,collective[0]!.id,collective[1]!.id];
  for(const draw of [0,0.49,0.5,0.999]){
   const next=selectTimedOutMissions(g,"player-1",h.window!.id,"decision",()=>draw);
   expect(next.players["player-1"]!.private.missionDraft.selectedMissionIds).toEqual([personal[0]!.id,draw<0.5?collective[0]!.id:collective[1]!.id]);
  }
 });
 it("handles exactly one legal pair in a technical historical two-entry offer",async()=>{
  const h=await setup(),g=clone(h.game);g.players["player-1"]!.private.missionDraft.offeredMissionIds=[personal[0]!.id,collective[0]!.id];
  for(const n of [0,0.5,0.999])expect(selectTimedOutMissions(g,"player-1",h.window!.id,"decision",()=>n).players["player-1"]!.private.missionDraft.selectedMissionIds).toEqual([personal[0]!.id,collective[0]!.id]);
 });
 it.each(["manual","timeout"])("keeps the first CAS winner: %s",async winner=>{
  const h=await setup();h.clock.time=91000;const real=h.repo.compareAndSwap.bind(h.repo);
  let release!:()=>void;const committed=new Promise<void>(resolve=>{release=resolve;});
  vi.spyOn(h.repo,"compareAndSwap").mockImplementation(async(g,v)=>{
    const kind=g.players["player-1"]!.private.missionDraft.timeoutSelection?"timeout":"manual";
    if(kind!==winner)await committed;
    const won=await real(g,v);if(kind===winner)release();return won;
  });
  await Promise.all([h.send("player-1"),h.expire("player-1")]);
  const p=(await h.state()).players["player-1"]!;expect(p.private.missionDraft.locked).toBe(true);
  expect(!!p.private.missionDraft.timeoutSelection).toBe(winner==="timeout");expect(p.private.missions).toHaveLength(2);
 });
 it("retains the candidate draw after a CAS loss, then commits one private event",async()=>{
  const h=await setup();h.clock.time=91000;const real=h.repo.compareAndSwap.bind(h.repo);let lose=true;
  vi.spyOn(h.repo,"compareAndSwap").mockImplementation(async(g,v)=>{if(lose){lose=false;return false;}return real(g,v);});
  expect(await h.expire("player-1")).toMatchObject({status:"APPLIED"});expect(h.random).toHaveBeenCalledTimes(1);
  const saved=await h.state();expect(await h.expire("player-1")).toMatchObject({status:"NOT_PENDING"});expect(await h.state()).toBe(saved);
 });
 it("never persists a losing candidate or its event on sustained CAS conflict",async()=>{
  const h=await setup();h.clock.time=91000;const before=clone(h.game);vi.spyOn(h.repo,"compareAndSwap").mockResolvedValue(false);
  expect(await h.expire("player-1")).toMatchObject({status:"CONFLICT"});expect(h.random).toHaveBeenCalledTimes(1);expect(await h.state()).toEqual(before);
 });
 it("concurrent duplicate expirations persist exactly one choice and event",async()=>{
  const h=await setup();h.clock.time=91000;const results=await Promise.all([h.expire("player-1"),h.expire("player-1")]);
  expect(results.filter(r=>r.status==="APPLIED")).toHaveLength(1);expect(results.filter(r=>r.status==="NOT_PENDING")).toHaveLength(1);
  expect((await h.state()).version).toBe(h.game.version+1);expect(h.random).toHaveBeenCalledTimes(1);
 });
 it("returns a traceable non-destructive error for an impossible old offer",async()=>{
  const h=await setup(),g=clone(h.game);g.players["player-1"]!.private.missionDraft.offeredMissionIds=collective.map(m=>m.id);await h.repo.put(g);h.clock.time=91000;
  expect(await h.expire("player-1")).toMatchObject({status:"ERROR",code:"NO_ADMISSIBLE_MISSION_PAIR"});expect(await h.state()).toEqual(g);expect(h.random).not.toHaveBeenCalled();
 });
 it.each([false,true])("leaves an unqualified historical draft untimed, tracked-null=%s",async tracked=>{
  const h=await setup(),g=clone(h.game);if(tracked)g.deadlines={schemaVersion:1,generation:0,window:null};else delete g.deadlines;
  const old=await setup(g);old.clock.time=999999;
  expect((await old.svc.expireDeadline(g.id,h.window!.id,h.window!.decisions[0]!.id)).status).toBe(tracked?"STALE":"INELIGIBLE");
  expect((await old.send("player-1")).ok).toBe(true);expect((await old.state()).deadlines).toEqual(g.deadlines);expect(old.random).not.toHaveBeenCalled();
 });
 it("never projects the private event, draw, window or another player's missions",async()=>{
  const h=await setup();h.clock.time=91000;await h.expire("player-1");
  const saved=await h.state(),own=(await h.svc.view(saved.id,"player-1"))!,other=(await h.svc.view(saved.id,"player-2"))!;
  expect(own.own!.missionDraft.locked).toBe(true);expect(own.own!.missionDraft.selected.map(m=>m.id)).toEqual(saved.players["player-1"]!.private.missionDraft.selectedMissionIds);
  for(const v of [own,other]){for(const key of ["timeoutSelection","draw","windowId","deadlines","seed"])expect(JSON.stringify(v)).not.toContain('"'+key+'"');expect(v.players.every(p=>!("private" in p))).toBe(true);}
  expect(other.own!.missionDraft.locked).toBe(false);
 });
});

describe("139.B existing memory scheduler, simulated restart",()=>{
 it("progresses a new game with all nine players absent from draft through GAME_ENDED",async()=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock});
  try{
   const session=await h.createGame("isolated-browser-mission139-all-absent");await h.testing!.idle();
   await clock.advance(89999,()=>h.testing!.idle());expect((await h.testing!.snapshot(session.gameId))!.phase).toBe("MISSION_DRAFT");
   await clock.advance(1,()=>h.testing!.idle());const prepared=(await h.testing!.snapshot(session.gameId))!;
   expect(prepared.phase).toBe("PREPARATION");
   const events=Object.values(prepared.players).map(p=>p.private.missionDraft.timeoutSelection!);expect(events).toHaveLength(9);expect(events.every(Boolean)).toBe(true);
   await clock.advance(4000000,()=>h.testing!.idle());const ended=(await h.testing!.snapshot(session.gameId))!;
   expect(ended).toMatchObject({phase:"GAME_ENDED",round:9});expect(Object.values(ended.players).map(p=>p.private.missionDraft.timeoutSelection)).toEqual(events);
   expect(h.schedulerDiagnostics()).toMatchObject({timers:0,errors:[]});
  }finally{await h.close();}expect(clock.tasks.size).toBe(0);
 });
 it.each([false,true])("restores a persisted draft without renewing its date, expired=%s",async expired=>{
  const base=await setup(),snapshot=clone(base.game),clock=new ControlledClock();clock.time=expired?100000:90000;
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock});
  try{
   await h.testing!.restore(snapshot);await h.testing!.idle();
   if(expired)await clock.advance(0,()=>h.testing!.idle());
   if(!expired){expect((await h.testing!.snapshot(snapshot.id))!.deadlines).toEqual(snapshot.deadlines);await clock.advance(999,()=>h.testing!.idle());expect((await h.testing!.snapshot(snapshot.id))!.phase).toBe("MISSION_DRAFT");await clock.advance(1,()=>h.testing!.idle());}
   const g=(await h.testing!.snapshot(snapshot.id))!;expect(g.phase).toBe("PREPARATION");expect(g.deadlines!.window!.startedAt).toBe(expired?100000:91000);
   expect(Object.values(g.players).every(p=>p.private.missionDraft.timeoutSelection)).toBe(true);
  }finally{await h.close();}expect(clock.tasks.size).toBe(0);
 });
 it("stops retrying an impossible historical offer with a safe diagnostic",async()=>{
  const base=await setup(),snapshot=clone(base.game);snapshot.players["player-1"]!.private.missionDraft.offeredMissionIds=collective.map(m=>m.id);
  const clock=new ControlledClock(),log=vi.spyOn(console,"error").mockImplementation(()=>{}),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock});
  try{await h.testing!.restore(snapshot);await clock.advance(90000,()=>h.testing!.idle());
   expect(await h.testing!.snapshot(snapshot.id)).toEqual(snapshot);expect(h.schedulerDiagnostics()).toMatchObject({timers:0,errors:[{gameId:snapshot.id,code:"EXPIRATION_NO_ADMISSIBLE_MISSION_PAIR"}]});
   await clock.advance(900000,()=>h.testing!.idle());expect(log).toHaveBeenCalledTimes(1);
  }finally{await h.close();log.mockRestore();}
 });
 it("ignores an old draft callback after manual completion and restores locked events unchanged",async()=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock});let saved:GameState|undefined;
  try{const s=await h.createGame("isolated-browser-mission139-old-timer");await h.testing!.idle();const old=clock.callbacks[0]!;
   for(const c of s.credentials){const g=(await h.testing!.snapshot(s.gameId))!,pair=admissibleMissionPairs(g.players[c.playerId]!.private.missionDraft.offeredMissionIds,MISSIONS_V1)[0]!;
    expect((await h.testing!.execute({gameId:g.id,playerId:c.playerId,commandId:c.playerId,expectedGameVersion:g.version,command:{type:"SELECT_MISSIONS",payload:{missionIds:pair}}})).ok).toBe(true);}
   await h.testing!.idle();saved=(await h.testing!.snapshot(s.gameId))!;old();await h.testing!.idle();expect(await h.testing!.snapshot(s.gameId)).toEqual(saved);
  }finally{await h.close();}
  const timed=await setup();timed.clock.time=91000;await timed.expire("player-1");const g=clone(await timed.state()),restored=await setup(g);restored.clock.time=999999;
  expect(await restored.expire("player-1")).toMatchObject({status:"NOT_PENDING"});expect(await restored.state()).toEqual(g);expect(restored.random).not.toHaveBeenCalled();
 });
});
