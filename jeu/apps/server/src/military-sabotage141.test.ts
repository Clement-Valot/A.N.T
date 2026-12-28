import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {militarySabotageFixture,completeSabotageRound} from "./military-sabotage141.fixture";
import {sabotageFixture} from "../../../packages/game-core/src/sabotage133.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION,usesGeneratedCover,usesGeneratedDisinformation,usesPublicGeneralOrder} from "../../../packages/game-data/src/index";
import {restoreOrCreateLocalTestGame} from "./local-test-game";
import type {CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const envelope=(f:ReturnType<typeof militarySabotageFixture>):CommandEnvelope=>({gameId:f.game.id,playerId:f.saboteur,commandId:"sabotage-original",expectedGameVersion:f.game.version,command:{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:f.buyer}}});
describe("141S military sabotage private intent",()=>{
 it("creates only new games with the private policy and restores all historical policies unchanged",()=>{
  expect(core.createGame("isolated-new-policy").rulesetVersion).toBe(PRIVATE_SABOTAGE_RULESET_VERSION);
  for(const version of [RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION]){
   const old=core.createGame("isolated-old-policy",version),before=JSON.stringify(old),entropy=vi.fn();
   const restored=restoreOrCreateLocalTestGame(old.id,old,"official",entropy);expect(restored).toEqual({game:old,created:false});expect(restored.game).toBe(old);expect(JSON.stringify(old)).toBe(before);expect(entropy).not.toHaveBeenCalled();
  }
  expect(restoreOrCreateLocalTestGame("isolated-factory-policy",undefined).game.rulesetVersion).toBe(PRIVATE_SABOTAGE_RULESET_VERSION);
  expect(usesGeneratedCover(PRIVATE_SABOTAGE_RULESET_VERSION)).toBe(true);expect(usesGeneratedDisinformation(PRIVATE_SABOTAGE_RULESET_VERSION)).toBe(true);expect(usesPublicGeneralOrder(PRIVATE_SABOTAGE_RULESET_VERSION)).toBe(true);
 });
 it.each(["empty","all-sabotaged"])("accepts the new %s attempt with one private charge/lock/intent, no effect or extra draw",kind=>{
  const f=militarySabotageFixture(),g=f.game;if(kind==="empty")g.players[f.buyer]!.stacks=[];else for(const s of g.players[f.buyer]!.stacks)s.sabotage={sourcePlayerId:f.saboteur,forceModifier:-2};
  const before=JSON.stringify(g),stacks=JSON.stringify(g.players[f.buyer]!.stacks),draw=vi.fn(()=>0),n=core.saboteurMilitarySabotage(g,f.saboteur,f.buyer,draw);
  expect(draw).not.toHaveBeenCalled();expect(JSON.stringify(g)).toBe(before);expect(JSON.stringify(n.players[f.buyer]!.stacks)).toBe(stacks);expect(n.version).toBe(g.version+1);
  expect(n.players[f.saboteur]!.private.role).toMatchObject({saboteurTokens:2,saboteurUsedThisRound:true,saboteurMilitaryDecision:{round:g.round,targetPlayerId:f.buyer}});expect(n.players[f.saboteur]!.resources).toEqual(g.players[f.saboteur]!.resources);
  expect(()=>core.saboteurMilitarySabotage(n,f.saboteur,f.other)).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION])("retains legacy refusal and unchanged resources/state for %s",version=>{
  const f=militarySabotageFixture();for(const empty of [true,false]){const g=JSON.parse(JSON.stringify({...f.game,rulesetVersion:version})) as core.GameState;if(empty)g.players[f.buyer]!.stacks=[];else for(const s of g.players[f.buyer]!.stacks)s.sabotage={sourcePlayerId:f.saboteur,forceModifier:-2};const before=JSON.stringify(g);expect(()=>core.saboteurMilitarySabotage(g,f.saboteur,f.buyer)).toThrow("NO_ELIGIBLE_ACTIVE_CARD");expect(JSON.stringify(g)).toBe(before);}
 });
 it("has identical complete owner ACKs and third traces when hidden eligibility differs",async()=>{
  const run=async(blocked:boolean)=>{const f=militarySabotageFixture(),g=f.game;if(blocked)for(const s of g.players[f.buyer]!.stacks)s.sabotage={sourcePlayerId:f.saboteur,forceModifier:-2};const repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages:ServerMessage[]=[];await repo.put(g);hub.connect(g.id,{playerId:f.other,send:m=>messages.push(m)});const cas=vi.spyOn(repo,"compareAndSwap"),svc=new AuthoritativeGameService(repo,hub),ack=await svc.execute(envelope(f));expect(ack.ok).toBe(true);expect(cas).toHaveBeenCalledTimes(1);expect(messages.map(m=>m.type)).toEqual(["GAME_VIEW"]);const saved=(await repo.get(g.id))!;await repo.put(JSON.parse(JSON.stringify(saved)));const reconnect:ServerMessage[]=[];await svc.reconnect(g.id,{playerId:f.saboteur,send:m=>reconnect.push(m)});const replay=await svc.execute(envelope(f));expect(replay).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(1);expect(saved.players[f.saboteur]!.private.role.saboteurChangedWin).toBe(g.players[f.saboteur]!.private.role.saboteurChangedWin);return {ack,messages,reconnect,replay,ledger:saved.processedCommands};};
  expect(await run(true)).toEqual(await run(false));
 });
 it("never retries a no-effect accepted attempt after a later repair, including restore and original-envelope replay",async()=>{
  const f=militarySabotageFixture(),g=f.game;for(const s of g.players[f.buyer]!.stacks)s.sabotage={sourcePlayerId:f.saboteur,forceModifier:-2};const repo=new InMemoryGameRepository();await repo.put(g);const svc=new AuthoritativeGameService(repo,new ConnectionHub()),e=envelope(f);expect(await svc.execute(e)).toMatchObject({ok:true});let n=(await repo.get(g.id))!;n=core.repairSabotagedStack(n,f.buyer,n.players[f.buyer]!.stacks[0]!.id);await repo.put(JSON.parse(JSON.stringify(n)));const before=JSON.stringify(await repo.get(g.id));expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(JSON.stringify(await repo.get(g.id))).toBe(before);expect((await repo.get(g.id))!.players[f.buyer]!.stacks[0]!.sabotage).toBeUndefined();
 });
 it("keeps the selected stack secret in complete owner/third views, versions and history",()=>{
  const f=militarySabotageFixture(),a=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer,()=>0),b=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer,()=>0.9999);
  expect(a.players[f.buyer]!.stacks.find(s=>s.sabotage)!.id).not.toBe(b.players[f.buyer]!.stacks.find(s=>s.sabotage)!.id);
  for(const id of [f.saboteur,f.other])expect(core.projectGameView(a,id)).toEqual(core.projectGameView(b,id));
  expect(core.projectGameView(a,f.saboteur).own!.militarySabotage).toEqual({round:f.game.round,targetPlayerId:f.buyer});
  expect(a.version).toBe(f.game.version+1);expect(a.players[f.saboteur]!.private.marketPowerHistory).toEqual(f.game.players[f.saboteur]!.private.marketPowerHistory);
 });
 it("records only round/target with the single charge, preserving all existing effects",()=>{
  const f=militarySabotageFixture(),before=JSON.stringify(f.game),n=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer,()=>0);
  expect(JSON.stringify(f.game)).toBe(before);expect(n.players[f.saboteur]!.private.role.saboteurMilitaryDecision).toEqual({round:f.game.round,targetPlayerId:f.buyer});expect(n.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
  expect(n.players[f.buyer]!.stacks.filter(s=>s.sabotage)).toHaveLength(1);expect(n.players[f.buyer]!.stacks.find(s=>s.sabotage)!.sabotage).toEqual({sourcePlayerId:f.saboteur,forceModifier:-2});expect(n.players[f.saboteur]!.resources).toEqual(f.game.players[f.saboteur]!.resources);
 });
 it("repair removes only the marker and the private accepted decision remains restored",()=>{
  const f=militarySabotageFixture(),a=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer,()=>0),stack=a.players[f.buyer]!.stacks.find(s=>s.sabotage)!,b=core.repairSabotagedStack(a,f.buyer,stack.id),restored=JSON.parse(JSON.stringify(b));
  expect(restored.players[f.buyer].stacks.every((s:{sabotage?:unknown})=>!s.sabotage)).toBe(true);expect(b.players[f.buyer]!.resources.coins).toBe(a.players[f.buyer]!.resources.coins-1);
  expect(core.projectGameView(restored,f.saboteur).own!.militarySabotage).toEqual(core.projectGameView(a,f.saboteur).own!.militarySabotage);
  expect(b.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
 });
 it("cannot distinguish repair from another equivalent private commit using the owner's complete view",()=>{
  const f=militarySabotageFixture(),a=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer,()=>0),stack=a.players[f.buyer]!.stacks.find(s=>s.sabotage)!,repaired=core.repairSabotagedStack(a,f.buyer,stack.id),passed=core.passPreparation(a,f.buyer);
  for(const id of [f.saboteur,f.other])expect(core.projectGameView(repaired,id)).toEqual(core.projectGameView(passed,id));
  // Same own invalid command cannot probe whether the target repaired.
  for(const g of [repaired,passed])expect(()=>core.saboteurMilitarySabotage(g,f.saboteur,f.buyer)).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");
 });
 it("does not reveal a hidden repair through acceptance/refusal after the round lock resets",async()=>{
  const f=sabotageFixture(),other=Object.keys(f.game.players).find(id=>id!==f.saboteur&&id!==f.buyer&&id!==f.strategist)!;
  let g=completeSabotageRound(f.game,[f.buyer,other]);
  g=core.saboteurMilitarySabotage(g,f.saboteur,other,()=>0);g=completeSabotageRound(g);
  g=core.saboteurMilitarySabotage(g,f.saboteur,f.buyer,()=>0);
  const buyerStack=g.players[f.buyer]!.stacks[0]!,otherStack=g.players[other]!.stacks[0]!;
  // Two legal worlds: each repairs exactly one private stack in the same round.
  const a=completeSabotageRound(core.repairSabotagedStack(g,f.buyer,buyerStack.id)),b=completeSabotageRound(core.repairSabotagedStack(g,other,otherStack.id));
  expect(a.round).toBe(b.round);expect(a.version).toBe(b.version);expect(core.projectGameView(a,f.saboteur)).toEqual(core.projectGameView(b,f.saboteur));
  const run=async(state:core.GameState)=>{const repo=new InMemoryGameRepository();await repo.put(state);return new AuthoritativeGameService(repo,new ConnectionHub()).execute({gameId:state.id,playerId:f.saboteur,commandId:"repair-privacy-probe",expectedGameVersion:state.version,command:{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:f.buyer}}});};
  const accepted=await run(a),refused=await run(b);
  expect({ok:accepted.ok,version:accepted.gameVersion,message:accepted.ok?null:accepted.message}).toEqual({ok:refused.ok,version:refused.gameVersion,message:refused.ok?null:refused.message});
 });
 it.each(["phase","ready","role","self","missing","charge","used","empty","all-sabotaged"])("refuses %s without recording intent or changing resources",kind=>{
  const f=militarySabotageFixture();let g=f.game,id=f.saboteur,target=f.buyer;if(kind==="phase")g={...g,phase:"MARKET"};if(kind==="ready")g=core.passPreparation(g,id);if(kind==="role")id=f.other;if(kind==="self")target=id;if(kind==="missing")target="missing";if(kind==="charge")g.players[id]!.private.role.saboteurTokens=0;if(kind==="used")g.players[id]!.private.role.saboteurUsedThisRound=true;if(kind==="empty"||kind==="all-sabotaged")g={...g,rulesetVersion:PUBLIC_GENERAL_RULESET_VERSION};if(kind==="empty")g.players[target]!.stacks=[];if(kind==="all-sabotaged")for(const s of g.players[target]!.stacks)s.sabotage={sourcePlayerId:f.other,forceModifier:-2};
  const before=JSON.stringify(g);expect(()=>core.saboteurMilitarySabotage(g,id,target)).toThrow();expect(JSON.stringify(g)).toBe(before);expect(g.players[id]!.private.role.saboteurMilitaryDecision).toBeUndefined();
 });
 it("does not apply the Market-specific two-use limit to military sabotage",()=>{const f=militarySabotageFixture();f.game.players[f.saboteur]!.private.marketRole.saboteurMarketUses=2;expect(core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer).players[f.saboteur]!.private.role.saboteurTokens).toBe(2);});
 it("clears the personal decision at the actual next-round boundary, without changing the sabotage or charge",()=>{
  const f=militarySabotageFixture(),a=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer,()=>0),next=completeSabotageRound(a);expect(next.round).toBe(a.round+1);expect(next.players[f.saboteur]!.private.role.saboteurMilitaryDecision).toBeUndefined();expect(core.projectGameView(next,f.saboteur).own).not.toHaveProperty("militarySabotage");expect(next.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);expect(next.players[f.buyer]!.stacks.some(s=>s.sabotage)).toBe(true);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION])("preserves policy %s and does not reconstruct an absent old decision from opponent stacks",rulesetVersion=>{
  const f=militarySabotageFixture(),a=core.saboteurMilitarySabotage({...f.game,rulesetVersion},f.saboteur,f.buyer,()=>0),copy=JSON.parse(JSON.stringify(a));delete copy.players[f.saboteur].private.role.saboteurMilitaryDecision;
  expect(core.projectGameView(copy,f.saboteur).own).not.toHaveProperty("militarySabotage");expect(core.projectGameView(copy,f.saboteur).own!.marketPowers!.saboteur!.anySabotageUsedThisRound).toBe(true);expect(copy.rulesetVersion).toBe(rulesetVersion);
  for(const id of [f.buyer,f.other])expect(core.projectGameView(a,id).own).not.toHaveProperty("militarySabotage");
  expect(core.projectGameView({...a,round:a.round+1},f.saboteur).own).not.toHaveProperty("militarySabotage");
 });
 it("timeout passes without inventing or repeating an accepted sabotage",()=>{const f=militarySabotageFixture(),absent=core.timeoutPreparation(f.game,f.saboteur);expect(absent.players[f.saboteur]!.private.role.saboteurTokens).toBe(3);expect(absent.players[f.saboteur]!.private.role.saboteurMilitaryDecision).toBeUndefined();const a=core.saboteurMilitarySabotage(f.game,f.saboteur,f.buyer);expect(core.timeoutPreparation(a,f.saboteur).players[f.saboteur]!.private.role).toEqual(a.players[f.saboteur]!.private.role);});
 it("commits intent, charge, effect and ID once in a single CAS, including concurrent replay",async()=>{
  const f=militarySabotageFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(f.game);const cas=vi.spyOn(repo,"compareAndSwap"),svc=new AuthoritativeGameService(repo,hub),e=envelope(f),r=await Promise.all([svc.execute(e),svc.execute({...e,commandId:"competitor"})]);expect(r.filter(x=>x.ok)).toHaveLength(1);expect(cas).toHaveBeenCalledTimes(2);const saved=(await repo.get(f.game.id))!;expect(saved.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);expect(saved.players[f.saboteur]!.private.role.saboteurMilitaryDecision).toEqual({round:f.game.round,targetPlayerId:f.buyer});expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(2);
  await repo.put(JSON.parse(JSON.stringify(saved)));expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});
 });
 it("losing CAS never persists or publishes the candidate decision",async()=>{const f=militarySabotageFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages:ServerMessage[]=[];await repo.put(f.game);repo.compareAndSwap=async()=>false;hub.connect(f.game.id,{playerId:f.saboteur,send:m=>messages.push(m)});expect(await new AuthoritativeGameService(repo,hub).execute(envelope(f))).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await repo.get(f.game.id)).toEqual(f.game);expect(messages).toEqual([]);});
});
