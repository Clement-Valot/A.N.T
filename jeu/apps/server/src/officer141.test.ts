import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {MISSIONS_V1,RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {officerFixture,officerId} from "./officer141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import type {CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
function choice(g:core.GameState){const id=officerId(g),v=core.projectGameView(g,id),o=v.own!.missionReplacement!.options[0]!;return {id,current:o.currentMissionId,next:o.replacements[0]!.id,alternative:o.replacements[1]!.id};}
function envelope(g:core.GameState):CommandEnvelope{const c=choice(g);return {gameId:g.id,playerId:c.id,commandId:"officer-original",expectedGameVersion:g.version,command:{type:"INTEL_OFFICER_REPLACE_MISSION",payload:{currentMissionId:c.current,replacementMissionId:c.next}}};}
describe("141R private authoritative mission replacement",()=>{
 it("projects exactly all choices accepted by the existing command, independent of initial offers",()=>{
  const g=officerFixture(),id=officerId(g),menu=core.projectGameView(g,id).own!.missionReplacement!;
  expect(menu.canReplace).toBe(true);expect(menu.options).toHaveLength(2);
  for(const current of g.players[id]!.private.missions)for(const def of MISSIONS_V1){
   const before=JSON.stringify(g);let accepted=true;try{core.intelOfficerReplaceMission(g,id,current.missionId,def.id);}catch{accepted=false;}
   expect(menu.options.find(o=>o.currentMissionId===current.missionId)!.replacements.some(m=>m.id===def.id)).toBe(accepted);expect(JSON.stringify(g)).toBe(before);
  }
  expect(menu.options[0]!.replacements.some(m=>!g.players[id]!.private.missionDraft.offeredMissionIds.includes(m.id))).toBe(true);
 });
 it("excludes completed current missions and second collective options exactly as validation does",()=>{
  const g=officerFixture(),id=officerId(g),personal=MISSIONS_V1.find(m=>m.scope==="PERSONAL")!,collective=MISSIONS_V1.find(m=>m.scope==="COLLECTIVE")!;
  g.players[id]!.private.missions=[{missionId:personal.id,completed:false,rewarded:false},{missionId:collective.id,completed:false,rewarded:false}];
  const menu=core.projectGameView(g,id).own!.missionReplacement!;
  expect(menu.options.find(o=>o.currentMissionId===personal.id)!.replacements.every(m=>m.scope==="PERSONAL")).toBe(true);
  expect(menu.options.find(o=>o.currentMissionId===collective.id)!.replacements.some(m=>m.scope==="COLLECTIVE")).toBe(true);
  const another=MISSIONS_V1.find(m=>m.scope==="COLLECTIVE"&&m.id!==collective.id)!;
  expect(()=>core.intelOfficerReplaceMission(g,id,personal.id,another.id)).toThrow("MAX_ONE_COLLECTIVE_MISSION");
  g.players[id]!.private.missions[0]!.completed=true;
  expect(core.projectGameView(g,id).own!.missionReplacement!.options.map(o=>o.currentMissionId)).not.toContain(personal.id);
 });
 it("replaces once without cost, preserves progress and restores the authoritative result",()=>{
  const g=officerFixture(),c=choice(g),p=g.players[c.id]!,next=core.intelOfficerReplaceMission(g,c.id,c.current,c.next),copy=JSON.parse(JSON.stringify(next));
  expect(next.players[c.id]!.resources).toEqual(p.resources);expect(next.players[c.id]!.private.missionProgress).toEqual(p.private.missionProgress);
  expect(copy.players[c.id].private.missions.find((m:{missionId:string})=>m.missionId===c.next)).toMatchObject({completed:false,rewarded:false});
  expect(core.projectGameView(copy,c.id).own!.missionReplacement).toEqual({canReplace:false,options:[]});expect(core.projectGameView(copy,c.id).own!.missionDraft.replacementUsed).toBe(true);
  expect(()=>core.intelOfficerReplaceMission(next,c.id,c.next,c.alternative)).toThrow("ABILITY_ALREADY_USED");
 });
 it.each(["phase","ready","role","not-owned","completed","unknown","already-owned","used"])("refuses %s without mutation",kind=>{
  let g=officerFixture();const c=choice(g);let id=c.id,current=c.current,next=c.next;
  if(kind==="phase")g.phase="MARKET";if(kind==="ready")g=core.passPreparation(g,id);if(kind==="role")id=Object.keys(g.players).find(x=>x!==id)!;if(kind==="not-owned")current="missing";if(kind==="completed")g.players[id]!.private.missions.find(m=>m.missionId===current)!.completed=true;if(kind==="unknown")next="missing";if(kind==="already-owned")next=current;if(kind==="used")g.players[id]!.private.missionDraft.replacementUsed=true;
  const before=JSON.stringify(g);expect(()=>core.intelOfficerReplaceMission(g,id,current,next)).toThrow();expect(JSON.stringify(g)).toBe(before);
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION,PUBLIC_GENERAL_RULESET_VERSION])("preserves policy %s and never reveals an opponent offer",rulesetVersion=>{
  const g={...officerFixture(),rulesetVersion},c=choice(g),n=JSON.parse(JSON.stringify(core.intelOfficerReplaceMission(g,c.id,c.current,c.next)));
  for(const id of Object.keys(g.players))if(id!==c.id){expect(core.projectGameView(n,id).own).not.toHaveProperty("missionReplacement");expect(core.projectGameView(n,id).own!.missionDraft).toEqual(core.projectGameView(g,id).own!.missionDraft);}
  expect(n.rulesetVersion).toBe(rulesetVersion);
 });
 it("has no menu before PREPARATION, after ready/consumption or with unknown historical usage",()=>{
  const g=officerFixture(),id=officerId(g);for(const phase of ["MISSION_DRAFT","MARKET","GAME_ENDED"] as const)expect(core.projectGameView({...g,phase},id).own!.missionReplacement).toEqual({canReplace:false,options:[]});
  const copy=JSON.parse(JSON.stringify(g));delete copy.players[id].private.missionDraft.replacementUsed;
  expect(core.projectGameView(copy,id).own!.missionReplacement).toEqual({canReplace:false,options:[]});
  expect(core.projectGameView(core.passPreparation(g,id),id).own!.missionReplacement!.canReplace).toBe(false);
 });
 it("does not expose another player's mission choices through accept/refuse or menu",()=>{
  const a=officerFixture(),b=JSON.parse(JSON.stringify(a)),c=choice(a),other=Object.keys(a.players).find(x=>x!==c.id)!;
  b.players[other].private.missions=[{missionId:c.next,completed:false,rewarded:false}];b.players[other].private.missionDraft.offeredMissionIds=[c.next];
  expect(core.projectGameView(a,c.id)).toEqual(core.projectGameView(b,c.id));
  expect(core.projectGameView(core.intelOfficerReplaceMission(a,c.id,c.current,c.next),c.id)).toEqual(core.projectGameView(core.intelOfficerReplaceMission(b,c.id,c.current,c.next),c.id));
 });
 it("timeout passes without replacing and does not replay an accepted replacement",()=>{
  const g=officerFixture(),c=choice(g),absent=core.timeoutPreparation(g,c.id);expect(absent.players[c.id]!.private.missions).toEqual(g.players[c.id]!.private.missions);expect(absent.players[c.id]!.private.missionDraft.replacementUsed).toBe(false);
  const n=core.intelOfficerReplaceMission(g,c.id,c.current,c.next),timed=core.timeoutPreparation(n,c.id);expect(timed.players[c.id]!.private.missions).toEqual(n.players[c.id]!.private.missions);expect(timed.players[c.id]!.private.missionDraft.replacementUsed).toBe(true);
 });
 it("uses one CAS and identical observer versions/messages/refused ACKs across secret choices",async()=>{
  const run=async(alternative:boolean)=>{const g=officerFixture(),c=choice(g),observer=Object.keys(g.players).find(id=>id!==c.id)!,repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages:ServerMessage[]=[];await repo.put(g);hub.connect(g.id,{playerId:observer,send:m=>messages.push(m)});const svc=new AuthoritativeGameService(repo,hub),cas=vi.spyOn(repo,"compareAndSwap"),e=envelope(g);if(alternative)e.command={type:"INTEL_OFFICER_REPLACE_MISSION",payload:{currentMissionId:c.current,replacementMissionId:c.alternative}};
   const ack=await svc.execute(e);expect(ack.ok).toBe(true);expect(cas).toHaveBeenCalledTimes(1);expect(messages.map(m=>m.type)).toEqual(["GAME_VIEW"]);
   expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(1);expect(messages).toHaveLength(1);
   const saved=(await repo.get(g.id))!;await repo.put(JSON.parse(JSON.stringify(saved)));const reconnect:ServerMessage[]=[];await svc.reconnect(g.id,{playerId:observer,send:m=>reconnect.push(m)});
   const refused=await svc.execute({...e,playerId:observer,commandId:"observer-invalid",expectedGameVersion:saved.version});expect(refused.ok).toBe(false);return {messages,reconnect,refused,version:ack.gameVersion,ledger:saved.processedCommands};
  };expect(await run(false)).toEqual(await run(true));
 });
 it("concurrent requests commit once; losing CAS cannot save or broadcast a partial replacement",async()=>{
  const g=officerFixture(),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub),e=envelope(g),results=await Promise.all([svc.execute(e),svc.execute({...e,commandId:"competitor"})]);expect(results.filter(r=>r.ok)).toHaveLength(1);expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});
  await repo.put(g);repo.compareAndSwap=async()=>false;const messages:ServerMessage[]=[];hub.connect(g.id,{playerId:officerId(g),send:m=>messages.push(m)});expect(await svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});expect(await repo.get(g.id)).toEqual(g);expect(messages).toEqual([]);
 });
});
