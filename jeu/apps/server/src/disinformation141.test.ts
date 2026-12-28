import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {disinformationFixture} from "./disinformation141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import type {CommandEnvelope} from "../../../packages/protocol/src/index";
import {ARMIES,SOLDIER_ROLE,SPECIAL_ROLES,RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {commandEnvelopeSchema} from "./transport";
import {restoreOrCreateLocalTestGame} from "./local-test-game";
import {domainFixture,invalidDomainValues} from "./domains141.fixture";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const envelope=(g:core.GameState,type:"ARMY"|"ROLE"="ARMY"):CommandEnvelope=>({gameId:g.id,playerId:"player-1",expectedGameVersion:g.version,commandId:"adverse-original",command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType:type}}});

describe("141J new adverse contract closes the admission oracle",()=>{
 it.each(["ARMY","ROLE"] as const)("admits type-only %s with indistinguishable receipts for different hidden truths",async intelType=>{
  const receipts=[];
  for(const equal of [true,false]){
   const g=disinformationFixture(intelType,equal),repo=new InMemoryGameRepository();await repo.put(g);
   const service=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>0.75});
   const envelope={gameId:g.id,playerId:"player-1",commandId:"new-adverse-original",expectedGameVersion:g.version,command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType}}} as CommandEnvelope;
   const result=await service.execute(envelope);expect(result.ok).toBe(true);receipts.push(result);
   const saved=(await repo.get(g.id))!;expect(saved.players["player-1"]!.private.intelRole.doubleAgentDisinformationCharges).toBe(0);
   expect(saved.players["player-1"]!.private.intelRole.disinformationValue).not.toBe(intelType==="ARMY"?g.players["player-2"]!.private.identity!.armyId:g.players["player-2"]!.private.identity!.roleId);
  }
  expect(receipts[0]).toEqual(receipts[1]);
 });
});

describe("141J generation, privacy and compatibility",()=>{
 for(const type of ["ARMY","ROLE"] as const)it.each(type==="ARMY"?ARMIES:[SOLDIER_ROLE,...SPECIAL_ROLES])(`generates uniformly for each true ${type}: %s`,truth=>{
  const g=disinformationFixture();if(type==="ARMY")g.players["player-2"]!.private.identity!.armyId=truth as typeof ARMIES[number];else g.players["player-2"]!.private.identity!.roleId=truth as typeof SPECIAL_ROLES[number];
  const allowed=(type==="ARMY"?ARMIES:[SOLDIER_ROLE,...SPECIAL_ROLES]).filter(v=>v!==truth),counts=new Map<string,number>(),before=JSON.stringify(g);
  for(let bin=0;bin<allowed.length*20;bin++){
   const next=core.doubleAgentPrepareDisinformation(g,"player-1","player-2",type,undefined,()=>(bin+0.5)/(allowed.length*20)),r=next.players["player-1"]!.private.intelRole;
   expect(r.disinformationValue).not.toBe(truth);expect(allowed).toContain(r.disinformationValue);counts.set(r.disinformationValue!,(counts.get(r.disinformationValue!)??0)+1);
   expect(r).toMatchObject({doubleAgentDisinformationCharges:0,doubleAgentDisinformationUsed:true,disinformationConsumed:false});expect(next.players["player-1"]!.resources).toEqual(g.players["player-1"]!.resources);
   const view=core.projectGameView(next,"player-1");expect(view.own!.preparation.doubleAgentDisinformation).toEqual({policy:"SERVER_GENERATED",chargesRemaining:0,used:true,programming:{targetPlayerId:"player-2",intelType:type}});
   expect(core.projectGameView(next,"player-2").own).toEqual(core.projectGameView(g,"player-2").own);
  }
  expect([...counts.values()]).toEqual(allowed.map(()=>20));expect(JSON.stringify(g)).toBe(before);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION])("preserves manual contract and legacy oracle in %s",version=>{
  const g={...domainFixture(),rulesetVersion:version},before=JSON.stringify(g);
  expect(()=>core.doubleAgentPrepareDisinformation(g,"player-1","player-2","ARMY","LAND")).toThrow("DISINFORMATION_MUST_BE_FALSE");expect(JSON.stringify(g)).toBe(before);
  const accepted=core.doubleAgentPrepareDisinformation(g,"player-1","player-2","ARMY","NAVAL");expect(accepted.players["player-1"]!.private.intelRole.disinformationValue).toBe("NAVAL");
  const snapshot=JSON.parse(JSON.stringify(accepted)),restored=restoreOrCreateLocalTestGame(g.id,snapshot,"official",()=>{throw new Error("RESEED_FORBIDDEN");});
  expect(restored.game).toBe(snapshot);expect(restored.created).toBe(false);expect(restored.game.rulesetVersion).toBe(version);expect(core.projectGameView(restored.game,"player-1").own!.preparation.doubleAgentDisinformation).toBeUndefined();
 });
 it.each(["phase","ready","role","self","missing","used","charges","manual","type","random","version"])("refuses %s without mutation or committed command",async kind=>{
  let g=disinformationFixture();const p=g.players["player-1"]!,e=envelope(g);let draw=0.5;
  if(kind==="phase")g={...g,phase:"MARKET"};if(kind==="ready")p.private.preparation.ready=true;if(kind==="role")p.private.identity!.roleId="SPY";
  if(kind==="self"||kind==="missing")e.command={type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:kind==="self"?"player-1":"unknown",intelType:"ARMY"}};
  if(kind==="used")p.private.intelRole.doubleAgentDisinformationUsed=true;if(kind==="charges")p.private.intelRole.doubleAgentDisinformationCharges=0;
  if(kind==="manual")e.command={type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType:"ARMY",value:"NAVAL"}};
  if(kind==="type")e.command={type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType:"FORCE" as "ARMY"}};
  if(kind==="random")draw=1;if(kind==="version")g={...g,rulesetVersion:"UNKNOWN" as core.GameState["rulesetVersion"]};
  const before=JSON.stringify(g),repo=new InMemoryGameRepository();await repo.put(g);const r=await new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>draw}).execute(e);
  expect(r.ok).toBe(false);expect(JSON.stringify(await repo.get(g.id))).toBe(before);expect(r).not.toHaveProperty("disinformationValue");
 });
 it("rejects malformed wire domains and extra fields without stripping a proposed manual value",()=>{
  const e=envelope(disinformationFixture());expect(commandEnvelopeSchema.safeParse(e).success).toBe(true);
  for(const value of invalidDomainValues)expect(commandEnvelopeSchema.safeParse({...e,command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType:"ARMY",value}}}).success).toBe(false);
  for(const payload of [{targetPlayerId:"player-2",intelType:"UNIVERSAL"},{intelType:"ARMY"},{targetPlayerId:"player-2",intelType:"ARMY",value:"SPY"},{targetPlayerId:"player-2",intelType:"ARMY",unexpected:true}])expect(commandEnvelopeSchema.safeParse({...e,command:{type:"DOUBLE_AGENT_DISINFORMATION",payload}}).success).toBe(false);
  expect(commandEnvelopeSchema.parse({...e,command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType:"ARMY",value:"NAVAL"}}}).command).toHaveProperty("payload.value","NAVAL");
 });
 it("shares same-ID speculative entropy, survives lost ACK, reconnect and restored duplicate without reroll",async()=>{
  const g=disinformationFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);let draws=0;const messages:unknown[]=[];hub.connect(g.id,{playerId:"player-1",send:m=>messages.push(m)});
  const service=new AuthoritativeGameService(repo,hub,{random:()=>{draws++;return 0.1;}}),e=envelope(g),results=await Promise.all([service.execute(e),service.execute(e)]);
  expect(results.every(r=>r.ok)).toBe(true);expect(results.filter(r=>r.ok&&r.duplicate)).toHaveLength(1);expect(draws).toBe(1);
  const saved=JSON.parse(JSON.stringify(await repo.get(g.id))) as core.GameState;expect(saved.processedCommands).toEqual([e.commandId]);expect(saved.players["player-1"]!.private.intelRole.doubleAgentDisinformationCharges).toBe(0);
  await repo.put(saved);const restored=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>{throw new Error("REROLL_FORBIDDEN");}});
  const view=await restored.reconnect(g.id,{playerId:"player-1",send:m=>messages.push(m)});expect(view).toEqual(results[0]!.view);
  expect(await restored.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toEqual(saved);
  for(const m of messages){expect(JSON.stringify(m)).not.toContain('"disinformationValue"');expect(JSON.stringify(m)).not.toContain('"disinformationConsumed"');expect(JSON.stringify(m)).not.toContain('"resolutionSource"');}
 });
 it("different IDs and pass/timeout races commit only one candidate, with no partial save on CAS refusal",async()=>{
  for(const kind of ["different-id","pass","timeout","failed-cas"]){
   const g=disinformationFixture(),repo=new InMemoryGameRepository();await repo.put(g);if(kind==="failed-cas")repo.compareAndSwap=async()=>false;
   const service=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>0.4}),e=envelope(g);
   const results=await Promise.all([service.execute(e),kind==="timeout"?service.applyTimeout(g.id,"player-1"):service.execute(kind==="pass"?{...e,commandId:"pass",command:{type:"PASS_PREPARATION",payload:{}}}:{...e,commandId:"competitor"})]);
   const saved=(await repo.get(g.id))!;if(kind==="failed-cas"){expect(saved).toEqual(g);expect(results[0]).toMatchObject({ok:false});}else{
    expect(saved.version).toBe(g.version+1);expect(saved.players["player-1"]!.private.intelRole.doubleAgentDisinformationCharges).toBe(saved.players["player-1"]!.private.intelRole.doubleAgentDisinformationUsed?0:1);
    if(kind!=="timeout")expect(results.filter(r=>r&&"ok" in r&&r.ok)).toHaveLength(1);
   }
  }
 });
 it("never shares speculative entropy across different intentions reusing one ID; the existing ledger still commits only the winner",async()=>{
  const g=disinformationFixture(),repo=new InMemoryGameRepository();await repo.put(g);let draws=0;
  const service=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>{draws++;return 0.25;}}),e=envelope(g);
  const results=await Promise.all([service.execute(e),service.execute({...e,command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-3",intelType:"ROLE"}}})]);
  expect(draws).toBe(2);expect(results.every(r=>r.ok)).toBe(true);expect(results.filter(r=>r.ok&&r.duplicate)).toHaveLength(1);
  const saved=(await repo.get(g.id))!;expect(saved.processedCommands).toEqual([e.commandId]);expect(saved.players["player-1"]!.private.intelRole.doubleAgentDisinformationCharges).toBe(0);
 });
 it.each(["ARMY","ROLE"] as const)("delivers %s once at the proper window without revealing provenance or result to programmer",type=>{
  const ownerViews=[];
  for(const equal of [true,false]){
   const g=core.doubleAgentPrepareDisinformation(disinformationFixture(type,equal),"player-1","player-2",type,undefined,()=>0.75),falseValue=g.players["player-1"]!.private.intelRole.disinformationValue;
   for(const id of ["player-3","player-4"])g.players[id]!.private.military={locked:true,action:{type:type==="ARMY"?"INTEL_ARMY":"INTEL_ROLE",targetPlayerId:"player-2",energyCost:type==="ARMY"?3:2,status:"REVEALED"}};
   expect(core.projectGameView(g,"player-3").own!.intelNotebook).toEqual([]);
   const resolved=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});expect(resolved.intel.attempts.map(a=>a.resolutionSource)).toEqual(["DOUBLE_AGENT_DISINFORMATION","TRUTH"]);expect(resolved.intel.attempts[0]!.serverValue).toBe(falseValue);
   expect(core.projectGameView(resolved,"player-3").own!.intelNotebook).toEqual([]);
   const delivered=core.deliverIntel({...resolved,phase:"INTEL_DELIVERY"}),again=core.deliverIntel({...delivered,phase:"INTEL_DELIVERY"});
   const recipient=core.projectGameView(delivered,"player-3");expect(recipient.own!.intelNotebook).toEqual([{attemptId:"intel:1:player-3",round:1,targetPlayerId:"player-2",type,displayedValue:falseValue}]);expect(core.projectGameView(again,"player-3").own!.intelNotebook).toEqual(recipient.own!.intelNotebook);
   expect(JSON.stringify(recipient)).not.toContain("resolutionSource");expect(JSON.stringify(recipient)).not.toContain("DOUBLE_AGENT_DISINFORMATION");
   const owner=core.projectGameView(delivered,"player-1");ownerViews.push(owner);expect(owner.own!.intelNotebook).toEqual([]);expect(owner.own!.preparation.doubleAgentDisinformation).not.toHaveProperty("consumed");
  }
  expect(ownerViews[0]).toEqual(ownerViews[1]);
 });
 it.each(["JAMMER","SPY","WRONG_TYPE","NONE"])("%s preserves unconsumed marker; round reset clears it without refund",kind=>{
  const g=core.doubleAgentPrepareDisinformation(disinformationFixture(),"player-1","player-2","ARMY",undefined,()=>0);
  if(kind!=="NONE")g.players["player-3"]!.private.military={locked:true,action:{type:kind==="WRONG_TYPE"?"INTEL_ROLE":"INTEL_ARMY",targetPlayerId:"player-2",energyCost:3,status:"REVEALED"}};
  if(kind==="JAMMER")g.players["player-2"]!.private.military={locked:true,action:{type:"JAMMER",energyCost:2,status:"REVEALED"}};
  if(kind==="SPY"){g.players["player-4"]!.private.identity!.roleId="SPY";g.players["player-4"]!.private.intelRole.spyProtectedPlayerId="player-2";}
  const r=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});expect(r.players["player-1"]!.private.intelRole.disinformationConsumed).toBe(false);
  const passed=core.timeoutPreparation({...r,phase:"PREPARATION"},"player-1");expect(passed.players["player-1"]!.private.intelRole.disinformationValue).toBeDefined();
  const next=core.beginRound({...r,phase:"ROUND_START",round:2}),role=next.players["player-1"]!.private.intelRole;
  expect(role).toMatchObject({doubleAgentDisinformationCharges:0,doubleAgentDisinformationUsed:true});expect(role.disinformationValue).toBeUndefined();expect(next.rulesetVersion).toBe(SERVER_IDENTITIES_RULESET_VERSION);expect(core.projectGameView(next,"player-1").own!.preparation.doubleAgentDisinformation!.programming).toBeNull();
 });
 it("keeps clandestine Intel on the existing resolution/delivery chain",()=>{
  const g=core.doubleAgentPrepareDisinformation(disinformationFixture(),"player-1","player-2","ROLE",undefined,()=>0);
  g.players["player-3"]!.private.identity!.roleId="SPY";g.players["player-3"]!.private.intelRole.spyClandestinePlanned={targetPlayerId:"player-2",type:"ROLE"};
  const resolved=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});expect(resolved.intel.attempts[0]).toMatchObject({id:"intel:1:player-3:clandestine",resolutionSource:"DOUBLE_AGENT_DISINFORMATION",serverValue:"DIPLOMAT"});
  const delivered=core.deliverIntel({...resolved,phase:"INTEL_DELIVERY"});expect(core.projectGameView(delivered,"player-3").own!.intelNotebook![0]).toMatchObject({type:"ROLE",displayedValue:"DIPLOMAT"});expect(core.projectGameView(delivered,"player-1").own!.intelNotebook).toEqual([]);
 });
});
