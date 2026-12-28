import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "./general141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION} from "../../../packages/game-data/src/index";
import type {CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const spy="player-2",target="player-3";
const env=(g:core.GameState):CommandEnvelope=>({gameId:g.id,playerId:spy,commandId:"clandestine-original",expectedGameVersion:g.version,command:{type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:target,intelType:"ARMY"}}});
function round(g:core.GameState,blocked=false){
 for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
 while(g.phase==="MARKET")g=core.passMarket(g,core.currentMarketPlayer(g)!);
 for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,blocked&&id===target?"JAMMER":"EXERCISE");
 g=resolveAutomaticMilitaryPhases(g);
 for(const id of Object.keys(g.players))g=core.passAccusation(g,id);
 if(g.phase==="ACCUSATION_WINDOW")g=core.strategistPassIntervention(g,"player-5");
 return resolveAutomaticMilitaryPhases(g);
}
describe("141Q clandestine authoritative/private contract",()=>{
 it("keeps complete third-party views and versions identical between secret alternatives",()=>{
  const g=generalFixture(),a=core.spyPlanClandestineIntel(g,spy,target,"ARMY"),b=core.spyPlanClandestineIntel(g,spy,"player-4","ROLE");
  for(const id of [target,"player-4","player-9"])expect(core.projectGameView(a,id)).toEqual(core.projectGameView(b,id));
  expect(a.version).toBe(g.version+1);
 });
 it.each(["FORCE","ROLE","ARMY"] as const)("programs free %s, persists accepted target and delivers only at end of round",type=>{
  const g=generalFixture(),a=core.spyPlanClandestineIntel(g,spy,target,type);
  expect(a.players[spy]!.resources).toEqual(g.players[spy]!.resources);
  expect(core.projectGameView(a,spy).own!.spyClandestine).toEqual({chargesRemaining:1,usedTargetPlayerIds:[target],programming:{targetPlayerId:target,intelType:type},canProgram:false});
  expect(a.players[spy]!.private.intelNotebook).toEqual([]);
  const next=round(a);expect(next.phase).toBe("PREPARATION");expect(next.round).toBe(2);
  const notebook=next.players[spy]!.private.intelNotebook;expect(notebook).toHaveLength(1);expect(notebook[0]).toMatchObject({round:1,targetPlayerId:target,type});
  expect(core.projectGameView(next,spy).own!.spyClandestine).toEqual({chargesRemaining:1,usedTargetPlayerIds:[target],programming:null,canProgram:true});
 });
 it("allows second distinct target, rejects reused target and third use without mutation",()=>{
  let g=round(core.spyPlanClandestineIntel(generalFixture(),spy,target,"ARMY"));const before=JSON.stringify(g);
  expect(()=>core.spyPlanClandestineIntel(g,spy,target,"ROLE")).toThrow("CLANDESTINE_TARGET_ALREADY_USED");expect(JSON.stringify(g)).toBe(before);
  g=round(core.spyPlanClandestineIntel(g,spy,"player-4","FORCE"));expect(g.players[spy]!.private.intelNotebook).toHaveLength(2);
  const saved=JSON.stringify(g);expect(()=>core.spyPlanClandestineIntel(g,spy,"player-9","ROLE")).toThrow("NO_CHARGES");expect(JSON.stringify(g)).toBe(saved);
 });
 it("Jammer blocks delivery without restoring the charge or allowing reuse of the accepted target",()=>{
  const next=round(core.spyPlanClandestineIntel(generalFixture(),spy,target,"ROLE"),true);
  expect(next.players[spy]!.private.intelNotebook).toHaveLength(0);
  expect(next.players[spy]!.private.intelRole.spyClandestineCharges).toBe(1);
  expect(()=>core.spyPlanClandestineIntel(next,spy,target,"ARMY")).toThrow("CLANDESTINE_TARGET_ALREADY_USED");
 });
 it("Spy counter-intelligence blocks the clandestine attempt and is consumed once",()=>{
  let g=core.spyPrepareCounterIntel(generalFixture(),spy,target);g=round(core.spyPlanClandestineIntel(g,spy,target,"ARMY"));
  expect(g.players[spy]!.private.intelNotebook).toHaveLength(0);expect(g.players[spy]!.private.intelRole.spyCounterIntelCharges).toBe(0);
 });
 it.each(["phase","ready","role","self","missing","charge","locked"])("rejects %s without mutation",kind=>{
  let g=generalFixture(),actor=spy,t=target;if(kind==="phase")g.phase="MARKET";if(kind==="ready")g=core.passPreparation(g,spy);if(kind==="role")actor="player-1";if(kind==="self")t=spy;if(kind==="missing")t="absent";if(kind==="charge")g.players[spy]!.private.intelRole.spyClandestineCharges=0;if(kind==="locked")g=core.spyPlanClandestineIntel(g,spy,target,"ARMY");
  const saved=JSON.stringify(g);expect(()=>core.spyPlanClandestineIntel(g,actor,t,"ARMY")).toThrow();expect(JSON.stringify(g)).toBe(saved);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION])("restores own facts for historical policy %s without changing it",rulesetVersion=>{
  const g=core.spyPlanClandestineIntel({...generalFixture(),rulesetVersion},spy,target,"ARMY"),copy=JSON.parse(JSON.stringify(g));
  expect(core.projectGameView(copy,spy).own!.spyClandestine).toEqual(core.projectGameView(g,spy).own!.spyClandestine);
  for(const id of [target,"player-9"])expect(core.projectGameView(copy,id).own).not.toHaveProperty("spyClandestine");expect(copy.rulesetVersion).toBe(rulesetVersion);
 });
 it("does not invent historical counters or target history and clones the projected list",()=>{
  const g=generalFixture(),r=g.players[spy]!.private.intelRole;
  const v=core.projectGameView(g,spy);v.own!.spyClandestine!.usedTargetPlayerIds!.push(target);expect(r.spyClandestineTargetPlayerIds).toEqual([]);
  delete (r as Partial<typeof r>).spyClandestineCharges;delete (r as Partial<typeof r>).spyClandestineTargetPlayerIds;
  expect(core.projectGameView(g,spy).own!.spyClandestine).toEqual({chargesRemaining:null,usedTargetPlayerIds:null,programming:null,canProgram:false});
 });
 it("preparation timeout does not invent or repeat clandestine programming",()=>{
  const g=generalFixture(),absent=core.timeoutPreparation(g,spy);
  expect(absent.players[spy]!.private.intelRole.spyClandestineCharges).toBe(2);
  expect(absent.players[spy]!.private.intelRole.spyClandestinePlanned).toBeUndefined();
  const programmed=core.spyPlanClandestineIntel(g,spy,target,"ARMY"),timed=core.timeoutPreparation(programmed,spy);
  expect(timed.players[spy]!.private.intelRole).toEqual(programmed.players[spy]!.private.intelRole);
  const saved=JSON.stringify(timed);expect(()=>core.timeoutPreparation(timed,spy)).toThrow("ALREADY_READY");expect(JSON.stringify(timed)).toBe(saved);
 });
 it("has one CAS, stable replay, identical third-party messages/ACK and reconnect for secret alternatives",async()=>{
  const run=async(type:"ROLE"|"ARMY")=>{
   const g=generalFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages:ServerMessage[]=[];await repo.put(g);hub.connect(g.id,{playerId:"player-9",send:m=>messages.push(m)});
   const cas=vi.spyOn(repo,"compareAndSwap"),svc=new AuthoritativeGameService(repo,hub),e=env(g);e.command={type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:target,intelType:type}};
   const ack=await svc.execute(e);expect(ack.ok).toBe(true);expect(cas).toHaveBeenCalledTimes(1);expect(messages.map(m=>m.type)).toEqual(["GAME_VIEW"]);
   expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});expect(cas).toHaveBeenCalledTimes(1);expect(messages).toHaveLength(1);
   const saved=(await repo.get(g.id))!;await repo.put(JSON.parse(JSON.stringify(saved)));const reconnect:ServerMessage[]=[];await svc.reconnect(g.id,{playerId:"player-9",send:m=>reconnect.push(m)});
   const refused=await svc.execute({...env(saved),playerId:"player-9",commandId:"observer-refusal"});expect(refused.ok).toBe(false);
   return {messages,reconnect,refused,version:ack.gameVersion,ledger:saved.processedCommands};
  };expect(await run("ARMY")).toEqual(await run("ROLE"));
 });
 it("concurrent commands have one winner and a CAS failure publishes no partial mutation",async()=>{
  const g=generalFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages:ServerMessage[]=[];await repo.put(g);const svc=new AuthoritativeGameService(repo,hub),e=env(g);
  const results=await Promise.all([svc.execute(e),svc.execute({...e,commandId:"competitor"})]);expect(results.filter(x=>x.ok)).toHaveLength(1);expect((await repo.get(g.id))!.players[spy]!.private.intelRole.spyClandestineCharges).toBe(1);
  await repo.put(g);repo.compareAndSwap=async()=>false;hub.connect(g.id,{playerId:target,send:m=>messages.push(m)});expect(await svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await repo.get(g.id)).toEqual(g);expect(messages).toEqual([]);
 });
});
