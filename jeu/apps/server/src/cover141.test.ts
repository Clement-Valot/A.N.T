import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {domainFixture} from "./domains141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {ARMIES,SPECIAL_ROLES,SOLDIER_ROLE,PRIVATE_SABOTAGE_RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION} from "../../../packages/game-data/src/index";
import type {ArmyId,RoleId,CommandEnvelope} from "../../../packages/protocol/src/index";
import {commandEnvelopeSchema} from "./transport";
import {restoreOrCreateLocalTestGame} from "./local-test-game";

describe("141I historical personal cover characterization",()=>{
 it.each(["ARMY","ROLE"] as const)("preserves manually chosen false %s, charges, private projection and restoration",async type=>{
  const game=domainFixture(),value=type==="ARMY"?"NAVAL" as const:"SPY" as const,repo=new InMemoryGameRepository();await repo.put(game);
  const service=new AuthoritativeGameService(repo,new ConnectionHub());
  const e={gameId:game.id,playerId:"player-1",commandId:`historical-${type}`,expectedGameVersion:game.version,command:{type:"DOUBLE_AGENT_COVER" as const,payload:{intelType:type,value}}};
  expect(await service.execute(e)).toMatchObject({ok:true,view:{own:{preparation:{doubleAgentCover:{type,value,chargesRemaining:1,consumed:false}}}}});
  const saved=JSON.parse(JSON.stringify(await repo.get(game.id))) as core.GameState;
  expect(saved.players["player-1"]!.private.intelRole).toMatchObject({coverValue:value,doubleAgentCoverUsedThisRound:true});
  expect(core.projectGameView(saved,"player-2").own!.preparation.doubleAgentCover).toBeUndefined();
  await repo.put(saved);expect(await service.execute(e)).toMatchObject({ok:true,duplicate:true});
  expect((await repo.get(game.id))!.players["player-1"]!.private.intelRole.doubleAgentCoverCharges).toBe(1);
  const messages:unknown[]=[];await service.reconnect(game.id,{playerId:"player-1",send:m=>messages.push(m)});
  expect(messages).toEqual([expect.objectContaining({view:expect.objectContaining({own:expect.objectContaining({preparation:expect.objectContaining({doubleAgentCover:expect.objectContaining({value})})})})})]);
 });
 it("rejects own known truth without mutation; this is not an adverse identity oracle",()=>{
  const game=domainFixture(),before=JSON.stringify(game);
  expect(()=>core.doubleAgentPrepareCover(game,"player-1","ARMY","AIR")).toThrow("COVER_MUST_BE_FALSE");
  expect(()=>core.doubleAgentPrepareCover(game,"player-1","ROLE","DOUBLE_AGENT")).toThrow("COVER_MUST_BE_FALSE");
  expect(JSON.stringify(game)).toBe(before);
 });
});

function generatedCoverFixture():core.GameState{return {...domainFixture(),rulesetVersion:PERSONAL_COVER_RULESET_VERSION};}
const envelope=(g:core.GameState):CommandEnvelope=>({gameId:g.id,playerId:"player-1",commandId:"generated-cover-original",expectedGameVersion:g.version,command:{type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY"}}});
describe("141I generated personal cover",()=>{
 it.each(["ARMY","ROLE"] as const)("uniform false %s over every canonical truth using equal-width controlled bins",type=>{
  const domain=type==="ARMY"?ARMIES:[SOLDIER_ROLE,...SPECIAL_ROLES];
  for(const truth of domain){
   const allowed=domain.filter(x=>x!==truth),counts=new Map<string,number>();
   for(let bin=0;bin<allowed.length*100;bin++){
    const result=core.generateFalseIdentity(type,truth,()=>(bin+0.5)/(allowed.length*100));
    expect(result).not.toBe(truth);expect(allowed).toContain(result);counts.set(result,(counts.get(result)??0)+1);
   }
   expect([...counts.values()]).toEqual(allowed.map(()=>100));
  }
 });
 it.each(["AIR","NAVAL","LAND"] as ArmyId[])("activates for true army %s, stores false value and masks every owner/opponent projection",armyId=>{
  const g=generatedCoverFixture();g.players["player-1"]!.private.identity!.armyId=armyId;
  const before=JSON.stringify(g),after=core.doubleAgentPrepareCover(g,"player-1","ARMY",undefined,()=>0.99);
  const r=after.players["player-1"]!.private.intelRole;
  expect(r.coverValue).not.toBe(armyId);expect(r.doubleAgentCoverCharges).toBe(1);expect(JSON.stringify(g)).toBe(before);
  for(const p of Object.keys(after.players)){
   const view=core.projectGameView(after,p);
   if(p==="player-1")expect(view.own!.preparation.doubleAgentCover).toMatchObject({policy:"SERVER_GENERATED",value:null,type:"ARMY",chargesRemaining:1});
   else expect(view.own!.preparation.doubleAgentCover).toBeUndefined();
   expect(JSON.stringify(view)).not.toContain('"coverValue"');expect(JSON.stringify(view)).not.toContain('"resolutionSource"');
  }
 });
 it.each([-1,1,NaN,Infinity])("rejects invalid entropy %s without mutation",draw=>{
  const g=generatedCoverFixture(),before=JSON.stringify(g);expect(()=>core.doubleAgentPrepareCover(g,"player-1","ROLE",undefined,()=>draw)).toThrow("INVALID_RANDOM_DRAW");expect(JSON.stringify(g)).toBe(before);
 });
 it("uses explicit versions, rejects wrong contract and unknown versions without drawing",()=>{
  const g=generatedCoverFixture(),before=JSON.stringify(g);let draws=0;const random=()=>{draws++;return 0;};
  expect(core.createGame("new-fiction").rulesetVersion).toBe(PRIVATE_SABOTAGE_RULESET_VERSION);
  expect(core.createGame("identities-fiction",SERVER_IDENTITIES_RULESET_VERSION).rulesetVersion).toBe(SERVER_IDENTITIES_RULESET_VERSION);
  expect(core.createGame("personal-only-fiction",PERSONAL_COVER_RULESET_VERSION).rulesetVersion).toBe(PERSONAL_COVER_RULESET_VERSION);
  expect(core.createGame("old-fiction","ANT_MVP_1").rulesetVersion).toBe("ANT_MVP_1");
  expect(()=>core.doubleAgentPrepareCover(g,"player-1","ARMY","NAVAL",random)).toThrow("COVER_CONTRACT_MISMATCH");
  expect(()=>core.doubleAgentPrepareCover({...g,rulesetVersion:"UNKNOWN" as typeof g.rulesetVersion},"player-1","ARMY",undefined,random)).toThrow("UNSUPPORTED_RULESET");
  expect(()=>core.doubleAgentPrepareCover(domainFixture(),"player-1","ARMY",undefined,random)).toThrow("INVALID_COVER_VALUE");
  expect(draws).toBe(0);expect(JSON.stringify(g)).toBe(before);
 });
 it("transport admits both explicit forms, rejects supplied target, malformed type or value",()=>{
  const e=envelope(generatedCoverFixture());expect(commandEnvelopeSchema.safeParse(e).success).toBe(true);
  for(const payload of [{intelType:"ARMY",targetPlayerId:"player-2"},{intelType:"ARMY",value:null},{intelType:"UNIVERSAL"},{intelType:"ARMY",value:"SPY"}])expect(commandEnvelopeSchema.safeParse({...e,command:{type:"DOUBLE_AGENT_COVER",payload}}).success).toBe(false);
 });
 it("same-ID concurrency, lost ACK, reconnect and restored replay draw once and debit once",async()=>{
  const g=generatedCoverFixture(),repo=new InMemoryGameRepository();await repo.put(g);let draws=0;
  const service=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>{draws++;return 0.8;}}),e=envelope(g);
  const results=await Promise.all([service.execute(e),service.execute(e)]);
  expect(results.every(x=>x.ok)).toBe(true);expect(results.filter(x=>x.ok&&x.duplicate)).toHaveLength(1);expect(draws).toBe(1);
  const saved=JSON.parse(JSON.stringify(await repo.get(g.id))) as core.GameState;
  expect(saved.processedCommands).toEqual([e.commandId]);expect(saved.players["player-1"]!.private.intelRole.doubleAgentCoverCharges).toBe(1);
  for(const r of results)expect(r.view!.own!.preparation.doubleAgentCover!.value).toBeNull();
  await repo.put(saved);const restored=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>{throw new Error("REROLL_FORBIDDEN");}});
  expect((await restored.reconnect(g.id,{playerId:"player-1",send:m=>{if(m.type!=="COMMAND_RESULT")expect(m.view!.own!.preparation.doubleAgentCover!.value).toBeNull();}}))!.own!.preparation.doubleAgentCover!.value).toBeNull();
  expect(await restored.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toEqual(saved);
 });
 it("different-ID CAS race commits one effect; failed CAS leaves no stored cover or charge debit",async()=>{
  const g=generatedCoverFixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub(),{random:()=>0.5}),e=envelope(g);
  const results=await Promise.all([service.execute(e),service.execute({...e,commandId:"competitor"})]);
  expect(results.filter(r=>r.ok)).toHaveLength(1);expect(results.filter(r=>!r.ok&&r.code==="VERSION_CONFLICT")).toHaveLength(1);
  expect((await repo.get(g.id))!.players["player-1"]!.private.intelRole.doubleAgentCoverCharges).toBe(1);
  const rejecting=new InMemoryGameRepository();await rejecting.put(g);rejecting.compareAndSwap=async()=>false;
  expect(await new AuthoritativeGameService(rejecting,new ConnectionHub(),{random:()=>0}).execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await rejecting.get(g.id)).toEqual(g);
 });
 it.each(["ARMY","ROLE"] as const)("consumes only first matching nonblocked %s, delivering no falsification provenance",type=>{
  let g=core.doubleAgentPrepareCover(generatedCoverFixture(),"player-1",type,undefined,()=>0.9);
  const value=g.players["player-1"]!.private.intelRole.coverValue;
  for(const id of ["player-2","player-3"])g.players[id]!.private.military={locked:true,action:{type:type==="ARMY"?"INTEL_ARMY":"INTEL_ROLE",targetPlayerId:"player-1",energyCost:type==="ARMY"?3:2,status:"REVEALED"}};
  const resolved=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});
  expect(resolved.intel.attempts.map(a=>a.resolutionSource)).toEqual(["DOUBLE_AGENT_COVER","TRUTH"]);
  expect(resolved.intel.attempts[0]!.serverValue).toBe(value);expect(resolved.players["player-1"]!.private.intelRole.coverConsumed).toBe(true);
  expect(core.projectGameView(resolved,"player-1").own!.preparation.doubleAgentCover!.value).toBeNull();
  const delivered=core.deliverIntel({...resolved,phase:"INTEL_DELIVERY"}),recipient=core.projectGameView(delivered,"player-2");
  expect(recipient.own!.intelNotebook).toEqual([{attemptId:"intel:1:player-2",round:1,targetPlayerId:"player-1",type,displayedValue:value}]);
  expect(JSON.stringify(recipient)).not.toContain("DOUBLE_AGENT_COVER");expect(JSON.stringify(recipient)).not.toContain("resolutionSource");
  expect(core.projectGameView(delivered,"player-1").own!.preparation.doubleAgentCover!.value).toBeNull();
 });
 it.each(["phase","ready","role","charges","used"])("refuses %s before sampling and without mutation",kind=>{
  let g=generatedCoverFixture();const p=g.players["player-1"]!;
  if(kind==="phase")g={...g,phase:"MARKET"};if(kind==="ready")p.private.preparation.ready=true;
  if(kind==="role")p.private.identity!.roleId="SPY";if(kind==="charges")p.private.intelRole.doubleAgentCoverCharges=0;if(kind==="used")p.private.intelRole.doubleAgentCoverUsedThisRound=true;
  const before=JSON.stringify(g);let draws=0;expect(()=>core.doubleAgentPrepareCover(g,"player-1","ARMY",undefined,()=>{draws++;return 0;})).toThrow();expect(draws).toBe(0);expect(JSON.stringify(g)).toBe(before);
 });
 it("real restore branch preserves historical version, programmed value and accepted command IDs",()=>{
  const g=core.doubleAgentPrepareCover(domainFixture(),"player-1","ARMY","NAVAL");g.processedCommands=["old-cover-id"];
  const snapshot=JSON.parse(JSON.stringify(g)),result=restoreOrCreateLocalTestGame(g.id,snapshot,"official",()=>{throw new Error("RESEED_FORBIDDEN");});
  expect(result).toEqual({game:snapshot,created:false});expect(result.game).toBe(snapshot);expect(core.projectGameView(result.game,"player-1").own!.preparation.doubleAgentCover).toMatchObject({policy:"MANUAL",value:"NAVAL",chargesRemaining:1});
 });
 it("clandestine intel uses the same generated cover once, without revealing source to recipient",()=>{
  const g=core.doubleAgentPrepareCover(generatedCoverFixture(),"player-1","ROLE",undefined,()=>0);
  g.players["player-2"]!.private.identity!.roleId="SPY";
  g.players["player-2"]!.private.intelRole.spyClandestinePlanned={targetPlayerId:"player-1",type:"ROLE"};
  const resolved=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});expect(resolved.intel.attempts[0]).toMatchObject({id:"intel:1:player-2:clandestine",resolutionSource:"DOUBLE_AGENT_COVER",serverValue:"SOLDIER"});
  const delivered=core.deliverIntel({...resolved,phase:"INTEL_DELIVERY"});expect(core.projectGameView(delivered,"player-2").own!.intelNotebook![0]).toMatchObject({displayedValue:"SOLDIER",type:"ROLE"});expect(core.projectGameView(delivered,"player-1").own!.preparation.doubleAgentCover!.value).toBeNull();
 });
 it.each(["JAMMER","SPY","FORCE","NONE"])("%s does not consume cover; timeout preserves it; next round clears without refund",kind=>{
  let g=core.doubleAgentPrepareCover(generatedCoverFixture(),"player-1","ARMY",undefined,()=>0);
  g=core.timeoutPreparation(g,"player-1");expect(g.players["player-1"]!.private.intelRole.coverValue).toBe("NAVAL");
  if(kind!=="NONE")g.players["player-2"]!.private.military={locked:true,action:{type:kind==="FORCE"?"INTEL_FORCE":"INTEL_ARMY",targetPlayerId:"player-1",energyCost:1,status:"REVEALED"}};
  if(kind==="JAMMER")g.players["player-1"]!.private.military={locked:true,action:{type:"JAMMER",energyCost:2,status:"REVEALED"}};
  if(kind==="SPY"){g.players["player-3"]!.private.identity!.roleId="SPY";g.players["player-3"]!.private.intelRole.spyProtectedPlayerId="player-1";}
  const r=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});expect(r.players["player-1"]!.private.intelRole.coverConsumed).toBe(false);
  const next=core.beginRound({...r,phase:"ROUND_START",round:2});expect(next.players["player-1"]!.private.intelRole).toMatchObject({doubleAgentCoverCharges:1,coverConsumed:false,doubleAgentCoverUsedThisRound:false});expect(next.players["player-1"]!.private.intelRole.coverValue).toBeUndefined();expect(next.rulesetVersion).toBe(PERSONAL_COVER_RULESET_VERSION);
 });
});
