import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "./general141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import type {CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION} from "../../../packages/game-data/src/index";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const spy="player-2",target="player-3";
const env=(g:core.GameState,t=target):CommandEnvelope=>({gameId:g.id,playerId:spy,commandId:"counter-original",expectedGameVersion:g.version,command:{type:"SPY_COUNTER_INTEL",payload:{targetPlayerId:t}}});
function resolve(g:core.GameState,jammer=false,two=true){
 for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
 while(g.phase==="MARKET")g=core.passMarket(g,core.currentMarketPlayer(g)!);
 for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,id===target&&jammer?"JAMMER":id==="player-1"||id==="player-4"&&two?"INTEL_ARMY":"EXERCISE",id==="player-1"||id==="player-4"&&two?target:undefined);
 g=core.revealMilitaryActions(g);g={...g,phase:"INTEL_RESOLUTION"};return core.resolveIntel(g);
}
describe("141U counter-intelligence",()=>{
 it.each([spy,target])("accepts target %s, spends immediately without monetary cost and persists",t=>{
  const g=generalFixture(),a=core.spyPrepareCounterIntel(g,spy,t),copy=JSON.parse(JSON.stringify(a));
  expect(a.version).toBe(g.version+1);expect(a.players[spy]!.resources).toEqual(g.players[spy]!.resources);
  expect(core.projectGameView(copy,spy).own!.spyCounterIntel).toEqual({chargesRemaining:0,usedThisRound:true,targetPlayerId:t,canProgram:false});
  for(const id of [target,"player-9"])expect(core.projectGameView(copy,id).own).not.toHaveProperty("spyCounterIntel");
 });
 it("blocks only first Intel, before cover, without exposing interception",()=>{
  let g=core.spyPrepareCounterIntel(generalFixture(),spy,target);g=core.doubleAgentPrepareCover(g,target,"ARMY",undefined,()=>0);
  const a=resolve(g);expect(a.intel.attempts.map(x=>x.status)).toEqual(["BLOCKED","RESOLVED"]);
  expect(a.intel.attempts[1]!.resolutionSource).toBe("DOUBLE_AGENT_COVER");expect(a.players[spy]!.private.intelRole.spyProtectionConsumed).toBe(true);
  expect(core.projectGameView(a,spy).own!.spyCounterIntel).toEqual(core.projectGameView(g,spy).own!.spyCounterIntel);
  expect(core.projectGameView(a,spy).own!.intelNotebook).toEqual([]);
 });
 it("JAMMER precedes protection and clandestine uses the same first-attempt guard",()=>{
  const a=resolve(core.spyPrepareCounterIntel(generalFixture(),spy,target),true);
  expect(a.intel.attempts.every(x=>x.status==="BLOCKED")).toBe(true);expect(a.players[spy]!.private.intelRole.spyProtectionConsumed).toBe(false);
  let g=core.spyPrepareCounterIntel(generalFixture(),spy,target);g=core.spyPlanClandestineIntel(g,spy,target,"ROLE");
  const b=resolve(g,false,false);expect(b.intel.attempts).toHaveLength(2);expect(b.intel.attempts[0]!.status).toBe("BLOCKED");expect(b.intel.attempts[1]!.status).toBe("RESOLVED");
 });
 it("expires without refund or invented activation at timeout",()=>{
  const g=generalFixture(),empty=core.timeoutPreparation(g,spy);expect(empty.players[spy]!.private.intelRole.spyCounterIntelCharges).toBe(1);
  const a=core.spyPrepareCounterIntel(g,spy,target),timed=core.timeoutPreparation(a,spy);expect(timed.players[spy]!.private.intelRole).toEqual(a.players[spy]!.private.intelRole);
  const noIntel=core.resolveIntel({...timed,phase:"INTEL_RESOLUTION"});expect(noIntel.intel.attempts).toEqual([]);expect(noIntel.intel.pendingDeliveries).toEqual([]);expect(noIntel.players[spy]!.private.intelRole.spyProtectionConsumed).toBe(false);
  const b=core.beginRound({...noIntel,phase:"ROUND_START",round:2});expect(core.projectGameView(b,spy).own!.spyCounterIntel).toEqual({chargesRemaining:0,usedThisRound:false,targetPlayerId:null,canProgram:false});
 });
 it.each(["phase","ready","role","target","charge","repeat"])("rejects %s without mutation",kind=>{
  let g=generalFixture(),actor=spy,t=target;if(kind==="phase")g.phase="MARKET";if(kind==="ready")g=core.passPreparation(g,spy);if(kind==="role")actor="player-1";if(kind==="target")t="absent";if(kind==="charge")g.players[spy]!.private.intelRole.spyCounterIntelCharges=0;if(kind==="repeat")g=core.spyPrepareCounterIntel(g,spy,t);
  const before=JSON.stringify(g);expect(()=>core.spyPrepareCounterIntel(g,actor,t)).toThrow();expect(JSON.stringify(g)).toBe(before);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION])("restores historical facts without changing policy %s",rulesetVersion=>{
  const g=core.spyPrepareCounterIntel({...generalFixture(),rulesetVersion},spy,target),copy=JSON.parse(JSON.stringify(g));expect(core.projectGameView(copy,spy)).toEqual(core.projectGameView(g,spy));expect(copy.rulesetVersion).toBe(rulesetVersion);
 });
 it("reports missing historical counters as unknown, never zero",()=>{
  const g=generalFixture(),r=g.players[spy]!.private.intelRole;delete (r as Partial<typeof r>).spyCounterIntelCharges;delete (r as Partial<typeof r>).spyUsedThisRound;
  expect(core.projectGameView(g,spy).own!.spyCounterIntel).toEqual({chargesRemaining:null,usedThisRound:null,targetPlayerId:null,canProgram:false});
 });
 it("keeps observer views, ACK refusals, messages and reconnect identical between private targets",async()=>{
  const run=async(t:string)=>{
   const g=generalFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);const messages:ServerMessage[]=[];hub.connect(g.id,{playerId:"player-9",send:m=>messages.push(m)});
   const svc=new AuthoritativeGameService(repo,hub),cas=vi.spyOn(repo,"compareAndSwap"),e=env(g,t),ack=await svc.execute(e);expect(ack.ok).toBe(true);expect(cas).toHaveBeenCalledTimes(1);
   expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(1);expect(messages.map(m=>m.type)).toEqual(["GAME_VIEW"]);
   const saved=(await repo.get(g.id))!,reconnect:ServerMessage[]=[];await repo.put(JSON.parse(JSON.stringify(saved)));await svc.reconnect(g.id,{playerId:"player-9",send:m=>reconnect.push(m)});
   const refused=await svc.execute({...env(saved),playerId:"player-9",commandId:"refusal"});expect(refused.ok).toBe(false);
   expect(saved.processedCommands).toEqual([e.commandId]);
   return {messages,reconnect,refused,version:ack.gameVersion,ledger:saved.processedCommands};
  };expect(await run(target)).toEqual(await run("player-4"));
 });
 it("has one concurrent winner and no partial mutation or broadcast on CAS failure",async()=>{
  const g=generalFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub),e=env(g);
  const results=await Promise.all([svc.execute(e),svc.execute({...e,commandId:"other"})]);expect(results.filter(x=>x.ok)).toHaveLength(1);expect((await repo.get(g.id))!.players[spy]!.private.intelRole.spyCounterIntelCharges).toBe(0);
  await repo.put(g);repo.compareAndSwap=async()=>false;const messages:ServerMessage[]=[];hub.connect(g.id,{playerId:target,send:m=>messages.push(m)});expect(await svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await repo.get(g.id)).toEqual(g);expect(messages).toEqual([]);
 });
});
