import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {accusationFixture} from "./accusation141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {RealtimeGateway} from "./transport";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION} from "../../../packages/game-data/src/index";
import type {ClientCommand,CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw Error("POSTGRES_IMPORT_FORBIDDEN");});
const actor="player-1",target="player-3";
const accuse:ClientCommand={type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:target,accusationType:"BOTH",armyId:"NAVAL",roleId:"SPY"}};
const pass:ClientCommand={type:"PASS_ACCUSATION",payload:{}};
const envelope=(g:core.GameState,command:ClientCommand=accuse):CommandEnvelope=>({gameId:g.id,playerId:actor,expectedGameVersion:g.version,commandId:"accusation-original",command});
async function setup(g=accusationFixture()) {const repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);return {g,repo,hub,svc:new AuthoritativeGameService(repo,hub)};}
describe("141V authoritative accusation recovery",()=>{
 it.each(["ARMY","ROLE","BOTH"] as const)("locks %s privately, without immediate economic resolution",async type=>{
  const f=await setup(),command:ClientCommand={type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:target,accusationType:type,...(type!=="ROLE"?{armyId:"NAVAL" as const}:{}),...(type!=="ARMY"?{roleId:"SPY" as const}:{})}},e=envelope(f.g,command),cas=vi.spyOn(f.repo,"compareAndSwap");
  const ack=await f.svc.execute(e);expect(ack.ok).toBe(true);expect(ack.view!.own!.accusation).toMatchObject({submitted:true,decision:"ACCUSE",accusation:command.payload});expect(cas).toHaveBeenCalledTimes(1);
  expect((await f.repo.get(f.g.id))!.players[actor]!.resources).toEqual(f.g.players[actor]!.resources);
  expect(await f.svc.execute(e)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});expect(cas).toHaveBeenCalledTimes(1);
 });
 it.each(["phase","self","missing","army","role","coins","locked","fingerprint"])("refuses %s without mutation",async kind=>{
  let g=accusationFixture(),command=structuredClone(accuse);if(command.type!=="SUBMIT_ACCUSATION")throw Error("fixture");
  if(kind==="phase")g.phase="PREPARATION";if(kind==="self")command.payload.targetPlayerId=actor;if(kind==="missing")command.payload.targetPlayerId="absent";
  if(kind==="army")command.payload.armyId="UNIVERSAL" as never;if(kind==="role")command.payload.roleId="NAVAL" as never;if(kind==="coins")g.players[actor]!.resources.coins=0;
  if(kind==="locked")g=core.passAccusation(g,actor);
  if(kind==="fingerprint"){g=core.submitAccusation(g,actor,target,"ARMY_AND_ROLE",{armyId:"NAVAL",roleId:"SPY"});g.players[actor]!.private.accusation={submitted:false};g.round=2;}
  const f=await setup(g),before=JSON.stringify(await f.repo.get(g.id));expect((await f.svc.execute(envelope(g,command))).ok).toBe(false);expect(JSON.stringify(await f.repo.get(g.id))).toBe(before);
 });
 it("keeps full observer messages, refusal ACKs, versions and restored views equal for different private guesses",async()=>{
  const run=async(armyId:"AIR"|"NAVAL")=>{
   const f=await setup(),messages:ServerMessage[][]=[[],[]];for(const [i,id] of [target,"player-9"].entries())f.hub.connect(f.g.id,{playerId:id,send:m=>messages[i]!.push(m)});
   const command:ClientCommand={type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:target,accusationType:"ARMY",armyId}},e=envelope(f.g,command),ack=await f.svc.execute(e);expect(ack.ok).toBe(true);expect(ack.gameVersion).toBe(f.g.version+1);
   await f.svc.execute(e);for(const trace of messages)expect(trace.map(m=>m.type)).toEqual(["GAME_VIEW"]);
   const saved=(await f.repo.get(f.g.id))!,restored=JSON.parse(JSON.stringify(saved));await f.repo.put(restored);
   const views=[core.projectGameView(restored,target),core.projectGameView(restored,"player-9")],refused=await f.svc.execute({...envelope(saved),playerId:target,commandId:"probe",command:{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:target,accusationType:"ARMY",armyId:"AIR"}}});
   return {messages,views,refused,version:ack.gameVersion,ledger:saved.processedCommands};
  };expect(await run("AIR")).toEqual(await run("NAVAL"));
 });
 it("has one winner under CAS and no partial save or message on CAS loss",async()=>{
  const f=await setup(),e=envelope(f.g),results=await Promise.all([f.svc.execute(e),f.svc.execute({...e,commandId:"second"})]);expect(results.filter(r=>r.ok)).toHaveLength(1);expect((await f.repo.get(f.g.id))!.accusations).toHaveLength(1);
  await f.repo.put(f.g);f.repo.compareAndSwap=async()=>false;const messages:ServerMessage[]=[];f.hub.connect(f.g.id,{playerId:target,send:m=>messages.push(m)});expect(await f.svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await f.repo.get(f.g.id)).toEqual(f.g);expect(messages).toEqual([]);
 });
 it("accepted in-flight accusation survives replacement; old socket has no ACK or command rights",async()=>{
  const f=await setup(),gateway=new RealtimeGateway(f.svc,f.hub),principal={gameId:f.g.id,playerId:actor},oldMessages:string[]=[],newMessages:string[]=[];
  const old=await gateway.connect(principal,{send:m=>oldMessages.push(m)});if(!old)throw Error("CONNECTION_REQUIRED");let enter!:()=>void,release!:()=>void;const entered=new Promise<void>(r=>enter=r),gate=new Promise<void>(r=>release=r),cas=f.repo.compareAndSwap.bind(f.repo);
  f.repo.compareAndSwap=async(...args)=>{enter();await gate;return cas(...args);};
  const current=(await f.repo.get(f.g.id))!,e=envelope(current),pending=gateway.receive(principal,JSON.stringify(e),old);await entered;
  const fresh=await gateway.connect(principal,{send:m=>newMessages.push(m)});if(!fresh)throw Error("CONNECTION_REQUIRED");const count=oldMessages.length;release();const result=await pending;expect(result).toMatchObject({ok:true});
  gateway.sendResult(principal,old,result);expect(oldMessages.slice(count).map(raw=>JSON.parse(raw))).toEqual([{type:"COMMAND_RESULT",result:{ok:false,commandId:e.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"}}]);
  expect(await gateway.receive(principal,JSON.stringify({...e,commandId:"revoked"}),old)).toMatchObject({ok:false});
  expect(await gateway.receive(principal,JSON.stringify(e),fresh)).toMatchObject({ok:true,duplicate:true});expect((await f.repo.get(f.g.id))!.accusations).toHaveLength(1);
  await gateway.disconnect(principal,old);expect(gateway.isActive(principal,fresh)).toBe(true);
 });
 it.each([false,true])("timeout preserves locked=%s decision and replay after phase exit has no second effect",async locked=>{
  let g=accusationFixture();if(locked)g=core.submitAccusation(g,actor,target,"ARMY",{armyId:"NAVAL"});
  const before=g.players[actor]!.resources;if(!locked)g=core.timeoutAccusation(g,actor);
  expect(g.players[actor]!.private.accusation.submitted).toBe(true);expect(g.players[actor]!.resources).toEqual(before);
  if(locked){expect(()=>core.timeoutAccusation(g,actor)).toThrow("ACCUSATION_ALREADY_SUBMITTED");expect(g.accusations).toHaveLength(1);}
  const f=await setup(),e=envelope(f.g,pass);expect((await f.svc.execute(e)).ok).toBe(true);
  for(const id of Object.keys(f.g.players).filter(x=>x!==actor)){const saved=(await f.repo.get(f.g.id))!;expect((await f.svc.execute({...envelope(saved,pass),playerId:id,commandId:"pass-"+id})).ok).toBe(true);}
  let saved=(await f.repo.get(f.g.id))!;expect((await f.svc.execute({...envelope(saved,{type:"STRATEGIST_PASS",payload:{}}),playerId:"player-5",commandId:"strategy"})).ok).toBe(true);
  saved=(await f.repo.get(f.g.id))!;expect(saved.phase).toBe("PREPARATION");expect(saved.round).toBe(2);expect(await f.svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await f.repo.get(f.g.id)).toEqual(saved);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION])("restores existing policy %s",async rulesetVersion=>{
  const f=await setup({...accusationFixture(),rulesetVersion}),ack=await f.svc.execute(envelope(f.g));expect(ack.ok).toBe(true);const saved=(await f.repo.get(f.g.id))!,copy=JSON.parse(JSON.stringify(saved));expect(core.projectGameView(copy,actor)).toEqual(ack.view);expect(copy.rulesetVersion).toBe(rulesetVersion);
 });
});
