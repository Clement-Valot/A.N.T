import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {truthPm,RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {truthFixture,truthSubmission} from "./truth141.fixture";
import {AuthoritativeGameService,InMemoryGameRepository,ConnectionHub} from "./index";
import {RealtimeGateway} from "./transport";
import type {CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw Error("POSTGRES_IMPORT_FORBIDDEN");});
const envelope=(g:core.GameState,id="player-1"):CommandEnvelope=>({gameId:g.id,playerId:id,expectedGameVersion:g.version,commandId:"truth-"+id,command:truthSubmission(g,id)});
async function setup(g=truthFixture()){const repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);return {g,repo,hub,svc:new AuthoritativeGameService(repo,hub)};}
describe("141X authoritative truth",()=>{
 it.each([[-16,0],[0,0],[2,1],[4,1],[8,2],[12,3],[16,5]])("141X-R1 preserves %s raw -> %s PM",(raw,pm)=>expect(truthPm(raw!)).toBe(pm));
 it("keeps the first eight private, finalizes once on ninth, and restores/replays the final state",async()=>{
  const f=await setup(),cas=vi.spyOn(f.repo,"compareAndSwap");let last!:CommandEnvelope;
  for(const [i,id] of Object.keys(f.g.players).entries()){
   const before=(await f.repo.get(f.g.id))!;last=envelope(before,id);expect((await f.svc.execute(last)).ok).toBe(true);const saved=(await f.repo.get(f.g.id))!;
   expect(saved.phase).toBe(i===8?"GAME_ENDED":"TRUTH_PHASE");
   if(i<8)for(const p of Object.keys(saved.players)){const v=core.projectGameView(saved,p);expect(v).not.toHaveProperty("debrief");expect(v).not.toHaveProperty("ranking");expect(JSON.stringify(v)).not.toMatch(/guesses|rawScore|evaluations/);}
  }
  expect(cas).toHaveBeenCalledTimes(9);const final=(await f.repo.get(f.g.id))!;for(const p of Object.keys(final.players)){expect(final.truth.evaluations[p]).toMatchObject({rawScore:16,truthPM:5,correctArmies:8,correctRoles:8});}
  expect(await f.svc.execute(last)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(9);expect(await f.repo.get(f.g.id)).toEqual(final);
  await f.repo.put(JSON.parse(JSON.stringify(final)));expect(await f.svc.view(final.id,last.playerId)).toEqual(core.projectGameView(final,last.playerId));
 });
 it("has identical ACKs, versions and observer messages for different secret guesses before finalization",async()=>{
  const run=async(correct:boolean)=>{const f=await setup(),messages:ServerMessage[]=[];f.hub.connect(f.g.id,{playerId:"player-3",send:m=>messages.push(m)});const e=envelope(f.g);e.command=truthSubmission(f.g,e.playerId,correct);const ack=await f.svc.execute(e);expect(ack.ok).toBe(true);expect(ack.gameVersion).toBe(f.g.version+1);expect(messages.map(m=>m.type)).toEqual(["GAME_VIEW"]);const saved=(await f.repo.get(f.g.id))!;await f.repo.put(JSON.parse(JSON.stringify(saved)));return {ack,messages,owner:await f.svc.view(f.g.id,e.playerId),target:await f.svc.view(f.g.id,"player-2"),replay:await f.svc.execute(e)};};
  expect(await run(true)).toEqual(await run(false));
 });
 it.each(["missing","self","duplicate","phase","locked"])("refuses %s without mutation",async kind=>{
  const g=truthFixture();if(kind==="phase")g.phase="PREPARATION";if(kind==="locked")g.truth.submissions["player-1"]={playerId:"player-1",guesses:[],locked:true,timedOut:true};
  const f=await setup(g),e=envelope(g);if(e.command.type!=="SUBMIT_TRUTH")throw Error("TYPE");if(kind==="missing")e.command.payload.guesses.pop();if(kind==="self")e.command.payload.guesses[0]!.targetPlayerId=e.playerId;if(kind==="duplicate")e.command.payload.guesses[1]!.targetPlayerId=e.command.payload.guesses[0]!.targetPlayerId;
  expect((await f.svc.execute(e)).ok).toBe(false);expect(await f.repo.get(g.id)).toEqual(g);
 });
 it("has a single concurrent winner and no partial state or broadcast after a failed CAS",async()=>{
  const f=await setup(),e=envelope(f.g),r=await Promise.all([f.svc.execute(e),f.svc.execute({...e,commandId:"other"})]);expect(r.filter(x=>x.ok)).toHaveLength(1);expect(Object.keys((await f.repo.get(f.g.id))!.truth.submissions)).toEqual([e.playerId]);
  await f.repo.put(f.g);f.repo.compareAndSwap=async()=>false;const frames:ServerMessage[]=[];f.hub.connect(f.g.id,{playerId:"player-3",send:m=>frames.push(m)});expect(await f.svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await f.repo.get(f.g.id)).toEqual(f.g);expect(frames).toEqual([]);
 });
 it("preserves an engaged submission across replacement and redacts its late ACK",async()=>{
  const f=await setup(),gateway=new RealtimeGateway(f.svc,f.hub),principal={gameId:f.g.id,playerId:"player-1"},frames:string[]=[];
  const old=await gateway.connect(principal,{send:m=>frames.push(m)});if(!old)throw Error("CONNECTION_REQUIRED");
  let enter!:()=>void,release!:()=>void;const entered=new Promise<void>(r=>enter=r),gate=new Promise<void>(r=>release=r),cas=f.repo.compareAndSwap.bind(f.repo);
  f.repo.compareAndSwap=async(...args)=>{enter();await gate;return cas(...args);};const e=envelope((await f.repo.get(f.g.id))!),pending=gateway.receive(principal,JSON.stringify(e),old);await entered;
  const fresh=await gateway.connect(principal,{send:()=>{}});if(!fresh)throw Error("CONNECTION_REQUIRED");const n=frames.length;release();const result=await pending;expect(result.ok).toBe(true);gateway.sendResult(principal,old,result);
  expect(frames.slice(n).map(raw=>JSON.parse(raw))).toEqual([{type:"COMMAND_RESULT",result:{ok:false,commandId:e.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"}}]);
  expect(await gateway.receive(principal,JSON.stringify(e),fresh)).toMatchObject({ok:true,duplicate:true});expect(await gateway.receive(principal,JSON.stringify(e),old)).toMatchObject({ok:false,code:"UNAUTHORIZED"});await gateway.disconnect(principal,old);expect(gateway.isActive(principal,fresh)).toBe(true);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,PRIVATE_SABOTAGE_RULESET_VERSION])("preserves historical policy %s and restores only own lock",async rulesetVersion=>{
  const f=await setup({...truthFixture(),rulesetVersion}),e=envelope(f.g);expect((await f.svc.execute(e)).ok).toBe(true);const saved=JSON.parse(JSON.stringify(await f.repo.get(f.g.id))) as core.GameState;await f.repo.put(saved);expect(saved.rulesetVersion).toBe(rulesetVersion);expect((await f.svc.view(saved.id,e.playerId))!.truth).toEqual({submitted:true});expect((await f.svc.view(saved.id,"player-2"))!.truth).toEqual({submitted:false});
 });
});
