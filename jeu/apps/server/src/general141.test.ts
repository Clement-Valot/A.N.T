import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "./general141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {commandEnvelopeSchema} from "./transport";
import {restoreOrCreateLocalTestGame} from "./local-test-game";
import type {CommandEnvelope} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const envelope=(g:core.GameState):CommandEnvelope=>({gameId:g.id,playerId:"player-1",expectedGameVersion:g.version,commandId:"general-original",command:{type:"GENERAL_ORDER",payload:{order:"EXERCISE"}}});
describe("141L General contract and publication",()=>{
 it.each(["ATTACK","DEFENSE","INTEL","EXERCISE"] as const)("accepts %s, without cost or revealing author, and locks once per round",order=>{
  const g=generalFixture(),before=JSON.stringify(g),next=core.generalIssueOrder(g,"player-1",order);
  expect(JSON.stringify(g)).toBe(before);expect(next.players["player-1"]!.resources).toEqual(g.players["player-1"]!.resources);expect(next.players["player-1"]!.private.role).toEqual({...g.players["player-1"]!.private.role,generalOrderThisRound:order});
  for(const id of Object.keys(g.players)){const v=core.projectGameView(next,id);expect(v.generalOrder).toEqual({round:1,order});expect(Object.keys(v.generalOrder!)).toEqual(["round","order"]);expect(v.own!.commandPoints).toBe(0);}
  expect(core.projectGameView(next,"player-1").own!.preparation.generalOrder).toEqual({order,canProgram:false});expect(()=>core.generalIssueOrder(next,"player-1",order)).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION])("preserves %s projection and restore, even with a stored order/counter",version=>{
  const g=core.generalIssueOrder({...generalFixture(),rulesetVersion:version},"player-1","DEFENSE");g.players["player-1"]!.private.role.generalCommandPoints=5;
  const copy=JSON.parse(JSON.stringify(g)),restored=restoreOrCreateLocalTestGame(g.id,copy);
  expect(restored).toEqual({game:copy,created:false});expect(restored.game).toBe(copy);
  for(const id of Object.keys(copy.players)){const v=core.projectGameView(restored.game,id);expect(v).not.toHaveProperty("generalOrder");expect(v.own).not.toHaveProperty("commandPoints");expect(v.own!.preparation).not.toHaveProperty("generalOrder");}
 });
 it("publishes only after CAS and keeps failed candidates completely private",async()=>{
  const g=generalFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);const messages:unknown[]=[];hub.connect(g.id,{playerId:"player-9",send:m=>messages.push(m)});
  const original=repo.compareAndSwap.bind(repo);repo.compareAndSwap=async(candidate,version)=>{expect(messages).toEqual([]);expect((await new AuthoritativeGameService(repo,hub).view(g.id,"player-9"))!.generalOrder).toBeNull();return original(candidate,version);};
  expect(await new AuthoritativeGameService(repo,hub).execute(envelope(g))).toMatchObject({ok:true,view:{generalOrder:{round:1,order:"EXERCISE"}}});expect(messages).toHaveLength(1);
  const noCommit=new InMemoryGameRepository(),noHub=new ConnectionHub();await noCommit.put(g);noCommit.compareAndSwap=async()=>false;const noMessages:unknown[]=[];noHub.connect(g.id,{playerId:"player-9",send:m=>noMessages.push(m)});
  expect(await new AuthoritativeGameService(noCommit,noHub).execute(envelope(g))).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await noCommit.get(g.id)).toEqual(g);expect(noMessages).toEqual([]);
 });
 it("swapping the General leaves an observer's complete view identical; counters are strictly own",()=>{
  const views=[];
  for(const actor of ["player-1","player-2"]){
   const g=generalFixture();if(actor==="player-2"){g.players["player-1"]!.private.identity!.roleId="SPY";g.players["player-2"]!.private.identity!.roleId="GENERAL";}
   g.players[actor]!.private.role.generalCommandPoints=5;g.players["player-9"]!.private.role.generalCommandPoints=2;
   const next=core.generalIssueOrder(g,actor,"INTEL"),v=core.projectGameView(next,"player-9");views.push(v);
   expect(v.own!.commandPoints).toBe(2);expect(v.players.every(p=>!("commandPoints" in p)&&!("roleId" in p)&&!("armyId" in p))).toBe(true);expect(JSON.stringify(v)).not.toContain("generalCommandAwardedThisRound");
   expect(core.projectGameView(next,actor).own!.commandPoints).toBe(5);
  }
  expect(views[0]).toEqual(views[1]);
 });
 it("unknown own total stays unknown rather than zero",()=>{
  const g=generalFixture();delete (g.players["player-9"]!.private.role as Partial<core.PlayerState["private"]["role"]>).generalCommandPoints;
  expect(core.projectGameView(g,"player-9").own!.commandPoints).toBeNull();
 });
 it.each(["phase","ready","role","repeat","stale"])("refuses %s without mutation",async kind=>{
  let g=generalFixture();if(kind==="phase")g={...g,phase:"MARKET"};if(kind==="ready")g=core.passPreparation(g,"player-1");if(kind==="role")g.players["player-1"]!.private.identity!.roleId="SOLDIER";if(kind==="repeat")g=core.generalIssueOrder(g,"player-1","ATTACK");
  const before=JSON.stringify(g),repo=new InMemoryGameRepository();await repo.put(g);const e=envelope(g);if(kind==="stale")e.expectedGameVersion--;
  expect((await new AuthoritativeGameService(repo,new ConnectionHub()).execute(e)).ok).toBe(false);expect(JSON.stringify(await repo.get(g.id))).toBe(before);
 });
 it("transport rejects unknown orders before core, while keeping all four valid payloads",()=>{
  const e=envelope(generalFixture());for(const order of ["ATTACK","DEFENSE","INTEL","EXERCISE"])expect(commandEnvelopeSchema.safeParse({...e,command:{type:"GENERAL_ORDER",payload:{order}}}).success).toBe(true);
  for(const order of ["BAN_ATTACK","",null,4,"INTEL_ARMY"])expect(commandEnvelopeSchema.safeParse({...e,command:{type:"GENERAL_ORDER",payload:{order}}}).success).toBe(false);
 });
 it.each(["ATTACK","DEFENSE","JAMMER","INTEL_FORCE","INTEL_ROLE","INTEL_ARMY","EXERCISE"] as const)("an EXERCISE order never forbids %s",type=>{
  const g=core.generalIssueOrder(generalFixture(),"player-1","EXERCISE"),target=type==="ATTACK"||type.startsWith("INTEL_")?"player-9":undefined;
  expect(()=>core.programMilitaryAction({...g,phase:"MILITARY_PROGRAMMING"},"player-2",type,target)).not.toThrow();
 });
 it("lost ACK, same-ID concurrency, restore and replay apply one order and never one more point",async()=>{
  const g=generalFixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub()),e=envelope(g);
  const results=await Promise.all([service.execute(e),service.execute(e)]);expect(results.every(r=>r.ok)).toBe(true);expect(results.filter(r=>r.ok&&r.duplicate)).toHaveLength(1);
  const saved=JSON.parse(JSON.stringify(await repo.get(g.id)));await repo.put(saved);const restored=new AuthoritativeGameService(repo,new ConnectionHub());
  expect((await restored.reconnect(g.id,{playerId:"player-9",send:()=>{}}))!.generalOrder).toEqual({round:1,order:"EXERCISE"});expect(await restored.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toEqual(saved);expect(saved.players["player-1"].private.role.generalCommandPoints).toBe(0);
 });
 it("new round clears the current order, keeps total, and Truth hides the last-round instruction",()=>{
  const g=core.generalIssueOrder(generalFixture(),"player-1","ATTACK");g.players["player-1"]!.private.role.generalCommandPoints=3;
  const next=core.beginRound({...g,phase:"ROUND_START"});expect(core.projectGameView(next,"player-9").generalOrder).toBeNull();expect(core.projectGameView(next,"player-1").own!.commandPoints).toBe(3);expect(next.rulesetVersion).toBe(PRIVATE_SABOTAGE_RULESET_VERSION);
  for(const phase of ["TRUTH_PHASE","FINAL_SCORING","DEBRIEF","GAME_ENDED"] as const)expect(core.projectGameView({...g,round:9,phase},"player-9").generalOrder).toBeNull();
 });
 it("keeps the same public instruction through preparation, Market and military reveal without early Commandment",()=>{
  let g=core.generalIssueOrder(generalFixture(),"player-1","EXERCISE");
  for(const id of Object.keys(g.players))g=core.passPreparation(g,id);expect(g.phase).toBe("MARKET");expect(core.projectGameView(g,"player-9").generalOrder).toEqual({round:1,order:"EXERCISE"});
  for(const id of g.priorityOrder)g=core.passMarket(g,id);expect(g.phase).toBe("MILITARY_PROGRAMMING");expect(core.projectGameView(g,"player-9").generalOrder).toEqual({round:1,order:"EXERCISE"});
  for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,"EXERCISE");g=core.revealMilitaryActions(g);expect(g.phase).toBe("ACCUSATION_WINDOW");expect(core.projectGameView(g,"player-9").generalOrder).toEqual({round:1,order:"EXERCISE"});expect(core.projectGameView(g,"player-1").own!.commandPoints).toBe(0);
 });
 it.each([
  ["ATTACK","ATTACK",true],["DEFENSE","DEFENSE",true],["INTEL","INTEL_FORCE",true],["INTEL","INTEL_ROLE",true],["INTEL","INTEL_ARMY",true],["EXERCISE","EXERCISE",true],["INTEL","JAMMER",false],["ATTACK","DEFENSE",false]
 ] as const)("order %s / ally %s awards %s once, with unchanged score rule",(order,type,awards)=>{
  let g=core.generalIssueOrder(generalFixture(),"player-1",order);g={...g,phase:"MILITARY_PROGRAMMING"};
  for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,id==="player-2"?type:"EXERCISE",id==="player-2"&&(type==="ATTACK"||type.startsWith("INTEL_"))?"player-9":undefined);
  g=core.revealMilitaryActions(g);for(const id of Object.keys(g.players))g=core.passAccusation(g,id);if(g.phase==="ACCUSATION_WINDOW")g=core.strategistPassIntervention(g,"player-5");
  g=core.resolveCombatTransfers(core.resolveCombats(core.snapshotCombats(core.validateCombats(core.resolveIntel(g)),{})));
  const after=core.resolveDeferredEffects(g);expect(after.players["player-1"]!.private.role.generalCommandPoints).toBe(awards?1:0);
  const repeated=core.resolveGeneralOrders({...after,phase:"DEFERRED_EFFECTS"});expect(repeated.players["player-1"]!.private.role.generalCommandPoints).toBe(awards?1:0);expect(core.generalRolePM(6)).toBe(3);
 });
 it.each(["no-ally","self-only","cancelled","blocked-intel","clandestine-only"])("preserves the existing matcher for %s",kind=>{
  const order=kind==="blocked-intel"||kind==="clandestine-only"?"INTEL":"ATTACK";
  let g=core.generalIssueOrder(generalFixture(),"player-1",order);
  if(kind==="self-only")g.players["player-1"]!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"player-9",energyCost:1,status:"REVEALED"}};
  if(kind!=="self-only"&&kind!=="clandestine-only")g.players["player-2"]!.private.military={locked:true,action:{type:kind==="blocked-intel"?"INTEL_ARMY":"ATTACK",targetPlayerId:"player-9",energyCost:1,status:kind==="cancelled"?"CANCELLED" as never:"REVEALED"}};
  if(kind==="no-ally")g.players["player-2"]!.private.identity!.armyId="NAVAL";
  if(kind==="blocked-intel")g.players["player-9"]!.private.military={locked:true,action:{type:"JAMMER",energyCost:2,status:"REVEALED"}};
  if(kind==="clandestine-only")g=core.spyPlanClandestineIntel(g,"player-2","player-9","ARMY");
  if(kind==="blocked-intel"||kind==="clandestine-only")g=core.resolveIntel({...g,phase:"INTEL_RESOLUTION"});
  const after=core.resolveGeneralOrders({...g,phase:"DEFERRED_EFFECTS"});expect(after.players["player-1"]!.private.role.generalCommandPoints).toBe(kind==="blocked-intel"?1:0);
 });
 it("manual order and timeout race leaves only the CAS winner, preserving an accepted order",async()=>{
  const g=generalFixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub()),e=envelope(g);
  await Promise.all([service.execute(e),service.applyTimeout(g.id,"player-1")]);const saved=(await repo.get(g.id))!;
  expect(saved.version).toBe(g.version+1);if(saved.players["player-1"]!.private.role.generalOrderThisRound){const passed=core.timeoutPreparation(saved,"player-1");expect(passed.players["player-1"]!.private.role.generalOrderThisRound).toBe("EXERCISE");}
  else expect(saved.players["player-1"]!.private.preparation.ready).toBe(true);
 });
});
