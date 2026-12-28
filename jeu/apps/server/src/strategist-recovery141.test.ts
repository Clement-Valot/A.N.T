import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {strategistFixture,strategistId as id,strategistAttacker as attacker,strategistTarget as target,strategistThird as third} from "./strategist141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {RealtimeGateway} from "./transport";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION} from "../../../packages/game-data/src/index";
import type {ClientCommand,CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw Error("POSTGRES_IMPORT_FORBIDDEN");});
const intervene:ClientCommand={type:"STRATEGIST_INTERVENE",payload:{attackerId:attacker}},pass:ClientCommand={type:"STRATEGIST_PASS",payload:{}};
const env=(g:core.GameState,command:ClientCommand=intervene):CommandEnvelope=>({gameId:g.id,playerId:id,commandId:"intervention-original",expectedGameVersion:g.version,command});
async function setup(g=strategistFixture()){const repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);return {g,repo,hub,svc:new AuthoritativeGameService(repo,hub)};}
describe("141W authoritative intervention",()=>{
 it.each(["WIN","DRAW","LOSS"] as const)("uses real counterfactual %s, cancels once and awards final PM only when applicable",outcome=>{
  const winning=outcome==="WIN",g=strategistFixture(winning);if(outcome==="LOSS"){g.players[target]!.private.identity!.armyId="NAVAL";g.players["player-4"]!.private.identity!.armyId="AIR";}
  const normal=core.resolveCombats(core.snapshotCombats(core.validateCombats({...g,phase:"COMBAT_VALIDATION"}),{}));
  expect(normal.combat!.combats[0]!.outcome).toBe(winning?"ATTACKER_WIN":outcome==="DRAW"?"DRAW":"DEFENDER_WIN");
  let cancelled=core.strategistIntervene(g,id,attacker);expect(cancelled.players[id]!.private.role.strategistChangedWin).toBe(winning);expect(cancelled.players[id]!.private.strategistIntervention.charges).toBe(0);expect(cancelled.players[attacker]!.private.military.action!.status).toBe("CANCELLED");
  expect(core.projectGameView(cancelled,id).own!.score.rolePM).toBe(0);expect(JSON.stringify(core.projectGameView(cancelled,id))).not.toContain("strategistChangedWin");
  const combats=core.validateCombats({...cancelled,phase:"COMBAT_VALIDATION"});expect(combats.combat!.combats).toHaveLength(0);
  cancelled=core.beginRound({...cancelled,phase:"ROUND_START",round:2});expect(cancelled.players[id]!.private.role.strategistChangedWin).toBe(winning);expect(cancelled.players[id]!.private.strategistIntervention.charges).toBe(0);
  cancelled={...cancelled,phase:"TRUTH_PHASE"};for(const player of Object.keys(cancelled.players))cancelled=core.timeoutTruth(cancelled,player);
  expect(cancelled.phase).toBe("FINAL_SCORING");const final=core.resolveFinalScoring(cancelled);expect(final.players[id]!.private.score.rolePM).toBe(winning?3:0);
 });
 it("pass is free, leaves attack intact and cannot create a winning cancellation bonus",()=>{
  const g=strategistFixture(true),a=core.strategistPassIntervention(g,id);expect(a.players[id]!.private.strategistIntervention).toEqual({charges:1,respondedThisRound:true,cancelledAttackPlayerId:undefined});
  expect(a.players[attacker]!.private.military.action!.status).toBe("REVEALED");expect(a.players[id]!.private.role.strategistChangedWin).toBe(false);expect(a.players[id]!.resources).toEqual(g.players[id]!.resources);
 });
 it.each(["phase","role","charge","responded","absent","unrevealed","cancelled","notAttack"])("refuses %s without mutation",async kind=>{
  const g=strategistFixture();let actor=id,a=attacker;if(kind==="phase")g.phase="PREPARATION";if(kind==="role")actor=third;if(kind==="charge")g.players[id]!.private.strategistIntervention.charges=0;if(kind==="responded")g.players[id]!.private.strategistIntervention.respondedThisRound=true;if(kind==="absent")a="absent";
  if(kind==="unrevealed")g.players[attacker]!.private.military.action!.status="PROGRAMMED";if(kind==="cancelled")g.players[attacker]!.private.military.action!.status="CANCELLED";if(kind==="notAttack")a=target;
  const f=await setup(g),before=JSON.stringify(g),r=await f.svc.execute({...env(g),playerId:actor,command:{type:"STRATEGIST_INTERVENE",payload:{attackerId:a}}});expect(r.ok).toBe(false);expect(JSON.stringify(await f.repo.get(g.id))).toBe(before);
 });
 it.each([pass,intervene])("commits one %s and recovers its stable ID without additional charge",async command=>{
  const f=await setup(),e=env(f.g,command),cas=vi.spyOn(f.repo,"compareAndSwap"),ack=await f.svc.execute(e);expect(ack.ok).toBe(true);expect(cas).toHaveBeenCalledTimes(1);
  const saved=(await f.repo.get(f.g.id))!;expect(await f.svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(1);expect(await f.repo.get(f.g.id)).toEqual(saved);
 });
 it("has no counterfactual oracle in owner/target/third views, ACKs or messages",async()=>{
  const run=async(winning:boolean)=>{
   const f=await setup(strategistFixture(winning)),messages:ServerMessage[][]=[[],[],[]];for(const [i,p] of [id,target,third].entries())f.hub.connect(f.g.id,{playerId:p,send:m=>messages[i]!.push(m)});
   const before=[id,target,third].map(p=>core.projectGameView(f.g,p)),ack=await f.svc.execute(env(f.g));expect(ack.ok).toBe(true);expect(ack.gameVersion).toBe(f.g.version+1);
   const saved=(await f.repo.get(f.g.id))!;expect(saved.players[id]!.private.role.strategistChangedWin).toBe(winning);await f.svc.execute(env(f.g));
   for(const trace of messages)expect(trace.map(m=>m.type)).toEqual(["GAME_VIEW"]);
   const restored=JSON.parse(JSON.stringify(saved));await f.repo.put(restored);const views=[id,target,third].map(p=>core.projectGameView(restored,p));
   // Attacker knows his own differing army before intervention. Nothing beyond
   // that pre-existing private identity may differ after cancellation.
   const attackerView=core.projectGameView(restored,attacker);const {armyId:ownArmy,...own}=attackerView.own!;expect(ownArmy).toBe(winning?"NAVAL":"AIR");
   const refused=await f.svc.execute({...env(saved),playerId:third,commandId:"probe"});expect(refused.ok).toBe(false);
   return {before,messages,ack,views,attackerView:{...attackerView,own},refused,ledger:saved.processedCommands};
  };expect(await run(true)).toEqual(await run(false));
 });
 it("has one concurrent winner and no partial write on losing CAS",async()=>{
  const f=await setup(),e=env(f.g),results=await Promise.all([f.svc.execute(e),f.svc.execute({...e,commandId:"second"})]);expect(results.filter(x=>x.ok)).toHaveLength(1);expect((await f.repo.get(f.g.id))!.players[id]!.private.strategistIntervention.charges).toBe(0);
  await f.repo.put(f.g);f.repo.compareAndSwap=async()=>false;const messages:ServerMessage[]=[];f.hub.connect(f.g.id,{playerId:third,send:m=>messages.push(m)});expect(await f.svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await f.repo.get(f.g.id)).toEqual(f.g);expect(messages).toEqual([]);
 });
 it("keeps an engaged intervention atomic across replacement and redacts its late ACK",async()=>{
  const f=await setup(),gateway=new RealtimeGateway(f.svc,f.hub),principal={gameId:f.g.id,playerId:id},frames:string[]=[];const old=await gateway.connect(principal,{send:m=>frames.push(m)});if(!old)throw Error("CONNECTION_REQUIRED");
  let enter!:()=>void,release!:()=>void;const entered=new Promise<void>(r=>enter=r),gate=new Promise<void>(r=>release=r),cas=f.repo.compareAndSwap.bind(f.repo);f.repo.compareAndSwap=async(...args)=>{enter();await gate;return cas(...args);};
  const e=env((await f.repo.get(f.g.id))!),pending=gateway.receive(principal,JSON.stringify(e),old);await entered;const fresh=await gateway.connect(principal,{send:()=>{}});if(!fresh)throw Error("CONNECTION_REQUIRED");const n=frames.length;release();const result=await pending;expect(result.ok).toBe(true);gateway.sendResult(principal,old,result);
  expect(frames.slice(n).map(raw=>JSON.parse(raw))).toEqual([{type:"COMMAND_RESULT",result:{ok:false,commandId:e.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"}}]);
  expect(await gateway.receive(principal,JSON.stringify(e),fresh)).toMatchObject({ok:true,duplicate:true});expect(await gateway.receive(principal,JSON.stringify(e),old)).toMatchObject({ok:false,code:"UNAUTHORIZED"});await gateway.disconnect(principal,old);expect(gateway.isActive(principal,fresh)).toBe(true);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION])("restores own decision under policy %s",async rulesetVersion=>{
  const f=await setup({...strategistFixture(),rulesetVersion}),ack=await f.svc.execute(env(f.g));expect(ack.ok).toBe(true);const saved=(await f.repo.get(f.g.id))!,restored=JSON.parse(JSON.stringify(saved));expect(restored.rulesetVersion).toBe(rulesetVersion);expect(core.projectGameView(restored,id)).toEqual(ack.view);for(const p of [attacker,target,third])expect(core.projectGameView(restored,p).own).not.toHaveProperty("strategistIntervention");
 });
});
