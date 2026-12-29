import {describe,it,expect,vi} from "vitest";
import type {ClientCommand,CommandEnvelope,CommandResult,GameView,ServerMessage} from "../../../packages/protocol/src/index";
import {CANONICAL_MARKET_CATALOGUE,PERSONAL_COVER_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {shuffleOfficialMarketDecks} from "../../../packages/game-core/src/official-market-stock";
import {initialClientState,reduceClient,makeEnvelope,type ClientState} from "../../client/src/index";
import {CommandRecovery,sendRecoverableCommand} from "../../client/src/command-recovery";
import {chooseMarketCard,emptyMarketDraft,toggleMarketStack,visibleMarketCards} from "../../client/src/market-draft";
import {purchaseMarketCommand} from "../../client/src/market-command";
import {createIsolatedServer} from "./isolated-server";
import {ControlledClock,schedulerEntropy,schedulerEnv} from "./scheduler-test.fixture";
import {admissibleMissionPairs} from "../../../packages/game-core/src/mission-offers";
import {MISSIONS_V1} from "../../../packages/game-data/src/index";
import {sabotageFixture} from "../../../packages/game-core/src/sabotage133.fixture";
import {repairFixture} from "./repair141.fixture";
import {domainFixture,invalidDomainValues} from "./domains141.fixture";
import {disinformationFixture} from "./disinformation141.fixture";
import {generalFixture} from "./general141.fixture";
import {accusationFixture} from "./accusation141.fixture";
import {strategistFixture,strategistId,strategistAttacker,strategistTarget,strategistThird} from "./strategist141.fixture";
import {diplomatFixture} from "./diplomat141.fixture";
import {soldierFixture,soldierId,soldierTarget} from "./soldier141.fixture";
import {officerFixture,officerId} from "./officer141.fixture";
import {projectGameView,createGame} from "../../../packages/game-core/src/index";
import {withDeadlineTracking,reconcileDeadlines} from "./deadlines";
import {MVP_DEADLINE_DURATIONS} from "./deadline-policy";
import {militarySabotageFixture} from "./military-sabotage141.fixture";
import {truthFixture,truthSubmission} from "./truth141.fixture";

// Any accidental runtime import of the PostgreSQL driver fails this test.
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
async function until(predicate:()=>boolean){
  const deadline=Date.now()+5000;
  while(!predicate()){
    if(Date.now()>deadline)throw new Error("ISOLATED_NETWORK_WAIT_TIMEOUT");
    await new Promise(resolve=>setTimeout(resolve,5));
  }
}
class NetworkPlayer {
  state:ClientState;
  socket:WebSocket;
  readonly receipts:CommandResult[]=[];
  readonly messages:ServerMessage[]=[];
  ignoredId:string|null=null;
  constructor(address:string,gameId:string,readonly playerId:string,token:string){
    this.state=reduceClient(initialClientState,{type:"CONNECTING",session:{gameId,playerId,sessionToken:token}});
    this.socket=new WebSocket(`${address.replace("http:","ws:")}/ws?token=${encodeURIComponent(token)}`);
    this.socket.addEventListener("error",()=>{});
    this.socket.addEventListener("message",event=>{
      const message=JSON.parse(String(event.data)) as ServerMessage;
      this.messages.push(message);
      if(message.type==="COMMAND_RESULT"){
        this.receipts.push(message.result);
        if(message.result.commandId===this.ignoredId)return; // loss at the client ACK handler
      }
      this.state=reduceClient(this.state,{type:"SERVER_MESSAGE",message});
    });
  }
  get view(){if(!this.state.view)throw new Error("NETWORK_VIEW_NOT_READY");return this.state.view;}
  async ready(){await until(()=>!!this.state.view&&!!this.state.view.players.find(p=>p.id===this.playerId)?.isConnected);}
  async receipt(id:string,after=0){
    await until(()=>this.receipts.slice(after).some(r=>r.commandId===id));
    return this.receipts.slice(after).find(r=>r.commandId===id)!;
  }
  async close(){
    if(this.socket.readyState===WebSocket.CLOSED)return;
    const closed=new Promise<void>(resolve=>this.socket.addEventListener("close",()=>resolve(),{once:true}));
    this.socket.close();await closed;
  }
}

describe("141Y real revoked-tab transport and recovery",()=>{
 it.each([false,true])("keeps three replacements private and recovers the original once (previously accepted=%s)",async accepted=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102),g=truthFixture();g.id+="-revoked-"+accepted;const sessions=await h.testing!.restore(g);
   const open=async(id="player-1")=>{const c=sessions.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,g.id,id,c.token);clients.push(p);await p.ready();return p;};
   const a=await open(),third=await open("player-3"),saved=(await h.testing!.snapshot(g.id))!;
   const original:CommandEnvelope={gameId:g.id,playerId:"player-1",expectedGameVersion:saved.version,commandId:"original-before-replacement",command:truthSubmission(g,"player-1")},recovery=new CommandRecovery();recovery.capture(original);
   if(accepted){a.ignoredId=original.commandId;a.socket.send(JSON.stringify(original));expect((await a.receipt(original.commandId)).ok).toBe(true);a.ignoredId=null;}
   const b=await open(),probe={...original,commandId:"A-revocation-probe"};a.socket.send(JSON.stringify(probe));const revoked=await a.receipt(probe.commandId);
   expect(revoked).toEqual({ok:false,commandId:probe.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"});expect(a.state.status).toBe("REPLACED");recovery.markUncertain();
   const c=await open();b.socket.send(JSON.stringify({...probe,commandId:"B-revocation-probe"}));expect(await b.receipt("B-revocation-probe")).toMatchObject({ok:false,code:"UNAUTHORIZED"});expect(b.state.status).toBe("REPLACED");
   const frozenA=a.messages.length,frozenB=b.messages.length;c.socket.send(JSON.stringify(original));const result=await c.receipt(original.commandId);expect(result.ok).toBe(true);if(!result.ok)throw Error("ACCEPTED_RESULT_REQUIRED");if(accepted)expect(result.duplicate).toBe(true);
   await until(()=>third.view.truth?.submitted===false&&third.view.gameVersion===result.gameVersion);
   // Barriers on revoked sockets certify no private broadcast preceded refusal.
   a.socket.send(JSON.stringify({...probe,commandId:"A-barrier"}));await a.receipt("A-barrier");b.socket.send(JSON.stringify({...probe,commandId:"B-barrier"}));await b.receipt("B-barrier");
   for(const [p,start] of [[a,frozenA],[b,frozenB]] as const){expect(p.messages.slice(start)).toHaveLength(1);expect(p.messages.slice(start)[0]).toMatchObject({type:"COMMAND_RESULT",result:{message:"CONNECTION_REPLACED"}});expect(p.state.status).toBe("REPLACED");}
   const d=await open();await a.close();await b.close();await c.close();const beforeRecovery=(await h.testing!.snapshot(g.id))!;recovery.context(d.view,"player-1");expect(recovery.recover(d.socket,d.view,"player-1")).toBe(true);const duplicate=await d.receipt(original.commandId);expect(duplicate).toMatchObject({ok:true,duplicate:true});expect(recovery.settle(duplicate)).toBe(true);
   expect(await h.testing!.snapshot(g.id)).toEqual(beforeRecovery);expect(beforeRecovery.processedCommands.filter(x=>x===original.commandId)).toHaveLength(1);expect(d.state.status).toBe("CONNECTED");expect(d.view.truth).toEqual({submitted:true});expect(third.view.truth).toEqual({submitted:false});expect(JSON.stringify(third.view)).not.toContain("guesses");
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141X real network Truth recovery",()=>{
 it("does not disclose guesses through ACKs, versions, message sequences or restored views",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(v:unknown)=>JSON.parse(JSON.stringify(v,(k,value)=>k==="gameId"?"equivalent-fiction":value));
  try{
   const address=await h.listen(3102);
   const run=async(correct:boolean)=>{
    const g=truthFixture();g.id+="-"+correct;const sessions=await h.testing!.restore(g);
    const open=async(id:string,s=sessions)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let owner=await open("player-1");const target=await open("player-2"),third=await open("player-3");const before=(await h.testing!.snapshot(g.id))!,start=third.messages.length;
    const e:CommandEnvelope={gameId:g.id,playerId:"player-1",expectedGameVersion:before.version,commandId:"original-truth",command:truthSubmission(g,"player-1",correct)};
    owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));const ack=await owner.receipt(e.commandId);expect(ack.ok).toBe(true);await until(()=>third.view.gameVersion===ack.gameVersion);const trace=third.messages.slice(start);expect(trace.map(m=>m.type)).toEqual(["GAME_VIEW"]);
    const old=owner;owner=await open("player-1");await old.close();expect(owner.view.truth).toEqual({submitted:true});owner.socket.send(JSON.stringify(e));const replay=await owner.receipt(e.commandId);expect(replay).toMatchObject({ok:true,duplicate:true});
    const saved=(await h.testing!.snapshot(g.id))!;expect(saved.processedCommands.filter(x=>x===e.commandId)).toHaveLength(1);expect(saved.players["player-1"]!.resources).toEqual(before.players["player-1"]!.resources);
    const snapshot=JSON.parse(JSON.stringify(saved));snapshot.id+="-restored";const rs=await h.testing!.restore(snapshot),restored=await open("player-1",rs);expect(restored.view.truth).toEqual({submitted:true});
    const result=normalize({ack,trace,replay,restored:restored.view,target:target.view,third:third.view});await Promise.all([owner,target,third,restored].map(p=>p.close()));return result;
   };expect(await run(true)).toEqual(await run(false));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
 it.each([false,true])("handles a lost request / accepted request (accepted=%s) crossing the real timeout",async accepted=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock}),clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102);let g=truthFixture();g.id+="-timeout-"+accepted;
   g=reconcileDeadlines(withDeadlineTracking(createGame(g.id)),g,{now:()=>clock.now(),windowId:()=>"truth-window",durations:MVP_DEADLINE_DURATIONS,random:()=>0});
   const sessions=await h.testing!.restore(g),open=async()=>{const c=sessions.credentials.find(c=>c.playerId==="player-1")!;const p=new NetworkPlayer(address,g.id,c.playerId,c.token);clients.push(p);await p.ready();return p;};
   let owner=await open();const before=(await h.testing!.snapshot(g.id))!,e:CommandEnvelope={gameId:g.id,playerId:"player-1",expectedGameVersion:before.version,commandId:"truth-timeout-original",command:truthSubmission(g,"player-1")};
   if(accepted){owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));expect((await owner.receipt(e.commandId)).ok).toBe(true);}
   await clock.advance(89999,()=>h.testing!.idle());expect((await h.testing!.snapshot(g.id))!.phase).toBe("TRUTH_PHASE");await clock.advance(1,()=>h.testing!.idle());
   const final=(await h.testing!.snapshot(g.id))!;expect(final.phase).toBe("GAME_ENDED");expect(final.truth.evaluations["player-1"]).toMatchObject({rawScore:accepted?16:-16,truthPM:accepted?5:0});
   const old=owner;owner=await open();await old.close();owner.socket.send(JSON.stringify(e));const r=await owner.receipt(e.commandId);expect(r).toMatchObject(accepted?{ok:true,duplicate:true}:{ok:false,code:"VERSION_CONFLICT"});expect(await h.testing!.snapshot(g.id)).toEqual(final);
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141S real network military sabotage",()=>{
 it("has identical full actor ACKs, versions and observer message sequences with and without an eligible stack",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(v:unknown)=>JSON.parse(JSON.stringify(v,(k,value)=>k==="gameId"?"equivalent-fiction":value));
  try{
   const address=await h.listen(3102);
   const run=async(noEffect:boolean)=>{
    const f=militarySabotageFixture(),g=f.game;g.id="isolated-browser-sabotage-eligibility-"+noEffect;
    if(noEffect)for(const s of g.players[f.buyer]!.stacks)s.sabotage={sourcePlayerId:f.saboteur,forceModifier:-2};
    const session=await h.testing!.restore(g),open=async(id:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open(f.saboteur);const third=await open(f.other);
    const probe=async(tag:string)=>{const saved=(await h.testing!.snapshot(g.id))!,commandId=tag+"-observer";third.socket.send(JSON.stringify({gameId:g.id,playerId:f.other,commandId,expectedGameVersion:saved.version,command:{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:f.other}}}));const r=await third.receipt(commandId);expect(r.ok).toBe(false);};
    await probe("initial");const beforeActor=actor.view,startActor=actor.messages.length,startThird=third.messages.length,saved=(await h.testing!.snapshot(g.id))!;
    const e:CommandEnvelope={gameId:g.id,playerId:f.saboteur,commandId:"same-private-attempt",expectedGameVersion:saved.version,command:{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:f.buyer}}};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.marketPowers!.saboteur!.tokensRemaining).toBe(2);
    await probe("accepted");const actorTrace=actor.messages.slice(startActor),thirdTrace=third.messages.slice(startThird);expect(actorTrace.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);expect(thirdTrace.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const old=actor;actor=await open(f.saboteur);await old.close();const afterReconnect=third.messages.length;actor.socket.send(JSON.stringify(e));const replay=await actor.receipt(e.commandId);expect(replay).toMatchObject({ok:true,duplicate:true});await probe("replayed");const replayTrace=third.messages.slice(afterReconnect);expect(replayTrace.map(m=>m.type)).toEqual(["COMMAND_RESULT"]);
    const committed=(await h.testing!.snapshot(g.id))!;expect(committed.processedCommands.filter(id=>id===e.commandId)).toHaveLength(1);expect(committed.players[f.saboteur]!.resources).toEqual(saved.players[f.saboteur]!.resources);
    const restored=JSON.parse(JSON.stringify(committed));restored.id+="-restored";const rs=await h.testing!.restore(restored),owner=await open(f.saboteur,rs),observer=await open(f.other,rs);owner.socket.send(JSON.stringify({...e,gameId:rs.gameId}));const restoredAck=await owner.receipt(e.commandId);expect(restoredAck).toMatchObject({ok:true,duplicate:true});
    const result=normalize({beforeActor,actorTrace,thirdTrace,replayTrace,replay,restoredAck,restoredThird:observer.view});await Promise.all([actor,third,owner,observer].map(p=>p.close()));return result;
   };expect(await run(false)).toEqual(await run(true));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
 it("keeps repair and selected stack private through lost ACK, reconnect, replay and restoration",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(v:unknown)=>JSON.parse(JSON.stringify(v,(k,value)=>k==="gameId"?"equivalent-fiction":value));
  try{
   const address=await h.listen(3102);
   const run=async(repair:boolean)=>{
    const f=militarySabotageFixture(),g=f.game;g.id="isolated-browser-military-sabotage-"+repair;const session=await h.testing!.restore(g);
    const open=async(id:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open(f.saboteur);const target=await open(f.buyer),third=await open(f.other);
    const probe=async(p:NetworkPlayer,tag:string)=>{const saved=(await h.testing!.snapshot(p.view.gameId))!,commandId=tag+"-"+p.playerId;p.socket.send(JSON.stringify({gameId:saved.id,playerId:p.playerId,commandId,expectedGameVersion:saved.version,command:{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:p.playerId}}}));const ack=await p.receipt(commandId);expect(ack.ok).toBe(false);return ack;};
    await probe(third,"initial");const saved=(await h.testing!.snapshot(g.id))!,start=third.messages.length;
    const e:CommandEnvelope={gameId:g.id,playerId:f.saboteur,commandId:"sabotage-original",expectedGameVersion:saved.version,command:{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:f.buyer}}};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.militarySabotage).toEqual({round:g.round,targetPlayerId:f.buyer});
    await probe(third,"accepted");const accepted=third.messages.slice(start);expect(accepted.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    let old=actor;actor=await open(f.saboteur);await old.close();expect(actor.view.own!.militarySabotage).toEqual(ack.view!.own!.militarySabotage);actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});
    // Only the target reads its own stacks to repair. The actor never receives them.
    await until(()=>target.view.gameVersion===ack.gameVersion);const stack=target.view.ownStacks!.find(s=>s.sabotaged)!;expect(stack).toBeTruthy();
    const barrier=(await h.testing!.snapshot(g.id))!,action:CommandEnvelope={gameId:g.id,playerId:f.buyer,commandId:"target-private-decision",expectedGameVersion:barrier.version,command:repair?{type:"REPAIR_SABOTAGE",payload:{stackId:stack.id}}:{type:"PASS_PREPARATION",payload:{}}},before=third.messages.length;
    target.socket.send(JSON.stringify(action));expect(await target.receipt(action.commandId)).toMatchObject({ok:true});await probe(third,"target-decided");const actionTrace=third.messages.slice(before);expect(actionTrace.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const after=(await h.testing!.snapshot(g.id))!;expect(after.players[f.buyer]!.stacks.some(s=>s.sabotage)).toBe(!repair);expect(after.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);expect(after.players[f.saboteur]!.resources).toEqual(saved.players[f.saboteur]!.resources);
    old=actor;actor=await open(f.saboteur);await old.close();const ownerView=actor.view;expect(ownerView.own!.militarySabotage).toEqual({round:g.round,targetPlayerId:f.buyer});actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:after.version});
    const ownRefused=await probe(actor,"repeat-refused");expect(ownRefused).toMatchObject({ok:false,message:"INVALID_TARGET"});expect((await h.testing!.snapshot(g.id))!.version).toBe(after.version);
    const restored=JSON.parse(JSON.stringify(after));restored.id+="-restored";const rs=await h.testing!.restore(restored),again=await open(f.saboteur,rs),observer=await open(f.other,rs);again.socket.send(JSON.stringify({...e,gameId:rs.gameId}));expect(await again.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
    for(const p of [target,third,observer])expect(p.view.own).not.toHaveProperty("militarySabotage");
    expect(Object.keys(again.view.own!.militarySabotage!).sort()).toEqual(["round","targetPlayerId"]);
    const result=normalize({accepted,actionTrace,ownerView,ownRefused,restoredOwner:again.view,restoredThird:observer.view,ledger:after.processedCommands});await Promise.all([actor,target,third,again,observer].map(p=>p.close()));return result;
   };expect(await run(true)).toEqual(await run(false));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141R real network mission replacement",()=>{
 it("keeps secret replacement packets indistinguishable and restores an ACK-lost command exactly once",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(value:unknown)=>JSON.parse(JSON.stringify(value,(k,v)=>k==="gameId"?"paired-fiction":v));
  try{
   const address=await h.listen(3102);
   const run=async(alternative:boolean)=>{
    const g=officerFixture();g.id+="-network-"+alternative;const id=officerId(g),option=projectGameView(g,id).own!.missionReplacement!.options[0]!,menu={current:option.currentMissionId,next:option.replacements[0]!.id,alternative:option.replacements[1]!.id},session=await h.testing!.restore(g);
    const open=async(pid:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===pid)!;const p=new NetworkPlayer(address,s.gameId,pid,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open(id);const observerIds=Object.keys(g.players).filter(p=>p!==id).slice(0,2),observers=await Promise.all(observerIds.map(p=>open(p)));
    const probe=async(p:NetworkPlayer,tag:string)=>{const saved=(await h.testing!.snapshot(p.view.gameId))!,commandId=tag+"-"+p.playerId;p.socket.send(JSON.stringify({gameId:saved.id,playerId:p.playerId,commandId,expectedGameVersion:saved.version,command:{type:"INTEL_OFFICER_REPLACE_MISSION",payload:{currentMissionId:menu.current,replacementMissionId:menu.next}}}));const ack=await p.receipt(commandId);expect(ack.ok).toBe(false);return ack;};
    for(const p of observers)await probe(p,"initial");const saved=(await h.testing!.snapshot(g.id))!,starts=observers.map(p=>p.messages.length);
    const invalid:CommandEnvelope={gameId:g.id,playerId:id,expectedGameVersion:saved.version,commandId:"invalid-replacement",command:{type:"INTEL_OFFICER_REPLACE_MISSION",payload:{currentMissionId:menu.current,replacementMissionId:"unknown-mission"}}};
    actor.socket.send(JSON.stringify(invalid));const invalidAck=await actor.receipt(invalid.commandId);expect(invalidAck).toMatchObject({ok:false,message:"UNKNOWN_MISSION"});expect(await h.testing!.snapshot(g.id)).toEqual(saved);
    const selected=alternative?menu.alternative:menu.next,e:CommandEnvelope={...invalid,commandId:"officer-original",command:{type:"INTEL_OFFICER_REPLACE_MISSION",payload:{currentMissionId:menu.current,replacementMissionId:selected}}};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.missionDraft.replacementUsed).toBe(true);expect(ack.view!.own!.missionDraft.selected.some(m=>m.id===selected)).toBe(true);
    for(const p of observers)await probe(p,"accepted");const accepted=observers.map((p,i)=>p.messages.slice(starts[i]));for(const trace of accepted)expect(trace.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const replayStarts=observers.map(p=>p.messages.length),old=actor;actor=await open(id);await old.close();expect(actor.view.own!.missionDraft).toEqual(ack.view!.own!.missionDraft);actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});
    for(const p of observers)await probe(p,"replayed");const replay=observers.map((p,i)=>p.messages.slice(replayStarts[i]));for(const trace of replay)expect(trace.map(m=>m.type)).toEqual(["COMMAND_RESULT"]);
    const persisted=(await h.testing!.snapshot(g.id))!;expect(persisted.players[id]!.resources).toEqual(saved.players[id]!.resources);expect(persisted.processedCommands.filter(x=>x===e.commandId)).toHaveLength(1);
    const restored=JSON.parse(JSON.stringify(persisted));restored.id+="-restored";const rs=await h.testing!.restore(restored),owner=await open(id,rs),third=await open(observerIds[0]!,rs);owner.socket.send(JSON.stringify({...e,gameId:rs.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});expect(owner.view.own!.missionDraft).toEqual(actor.view.own!.missionDraft);
    for(const p of [...observers,third]){expect(p.view.own).not.toHaveProperty("missionReplacement");expect(p.view.own!.missionDraft).toEqual(projectGameView(g,p.playerId).own!.missionDraft);}
    const result=normalize({invalidAck,accepted,replay,restored:third.view,version:ack.gameVersion,ledger:persisted.processedCommands});await Promise.all([actor,...observers,owner,third].map(p=>p.close()));return result;
   };expect(await run(false)).toEqual(await run(true));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141W intervention over real WebSocket",()=>{
 it("keeps counterfactuals private across owner ACK, observer traces, replacement and snapshot restore",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(v:unknown,attackerView=false)=>JSON.parse(JSON.stringify(v,(k,x)=>k==="gameId"?"paired-fiction":attackerView&&k==="own"&&x?{...x,armyId:"PREEXISTING_OWN_IDENTITY"}:x));
  try{
   const address=await h.listen(3102);
   const run=async(winning:boolean)=>{
    const g=strategistFixture(winning);g.id+="-network-"+winning;const session=await h.testing!.restore(g);
    const open=async(id:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open(strategistId);const observers=await Promise.all([strategistAttacker,strategistTarget,strategistThird].map(id=>open(id)));
    const probe=async(p:NetworkPlayer,tag:string)=>{const saved=(await h.testing!.snapshot(p.view.gameId))!,commandId=tag+"-"+p.playerId;p.socket.send(JSON.stringify({gameId:saved.id,playerId:p.playerId,expectedGameVersion:saved.version,commandId,command:{type:"STRATEGIST_PASS",payload:{}}}));expect((await p.receipt(commandId)).ok).toBe(false);};
    for(const p of observers)await probe(p,"initial");const starts=observers.map(p=>p.messages.length),actorStart=actor.messages.length,before=actor.view,saved=(await h.testing!.snapshot(g.id))!;
    const e:CommandEnvelope={gameId:g.id,playerId:strategistId,expectedGameVersion:saved.version,commandId:"strategy-original",command:{type:"STRATEGIST_INTERVENE",payload:{attackerId:strategistAttacker}}};actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.strategistIntervention).toMatchObject({chargesRemaining:0,respondedThisRound:true,decision:"INTERVENE",cancelledAttackPlayerId:strategistAttacker});expect(ack.view!.own!.score.rolePM).toBe(0);
    for(const p of observers)await probe(p,"accepted");const traces=observers.map((p,i)=>{const trace=p.messages.slice(starts[i]);expect(trace.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);return normalize(trace,p.playerId===strategistAttacker);});const actorTrace=actor.messages.slice(actorStart);expect(actorTrace.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const old=actor;actor=await open(strategistId);old.socket.send(JSON.stringify(e));expect(await old.receipt(e.commandId,1)).toEqual({ok:false,commandId:e.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"});await old.close();
    actor.socket.send(JSON.stringify(e));const replay=await actor.receipt(e.commandId);expect(replay).toMatchObject({ok:true,duplicate:true});const committed=(await h.testing!.snapshot(g.id))!;expect(committed.players[strategistId]!.private.strategistIntervention.charges).toBe(0);expect(committed.players[strategistId]!.private.role.strategistChangedWin).toBe(winning);expect(committed.processedCommands.filter(x=>x===e.commandId)).toHaveLength(1);expect(committed.players[strategistId]!.resources).toEqual(saved.players[strategistId]!.resources);
    const restored=JSON.parse(JSON.stringify(committed));restored.id+="-restored";const rs=await h.testing!.restore(restored),owner=await open(strategistId,rs),third=await open(strategistThird,rs);expect(owner.view.own!.strategistIntervention).toEqual(actor.view.own!.strategistIntervention);owner.socket.send(JSON.stringify({...e,gameId:rs.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
    for(const p of [...observers,third])expect(p.view.own).not.toHaveProperty("strategistIntervention");for(const p of [actor,...observers,owner,third])expect(JSON.stringify(p.view)).not.toMatch(/strategistChangedWin|attackerSnapshot|breakdown/);
    const result=normalize({before,actorTrace,traces,replay,restored:third.view});await Promise.all([actor,...observers,owner,third].map(p=>p.close()));return result;
   };expect(await run(true)).toEqual(await run(false));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
 it.each([false,true])("expires intervention with received=%s and recovers without another charge",async received=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock}),clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102);let g=strategistFixture();g.id+="-strategy-expiry-"+received;g=reconcileDeadlines(withDeadlineTracking(createGame(g.id)),g,{now:()=>clock.now(),windowId:()=>"strategy-window",durations:MVP_DEADLINE_DURATIONS,random:()=>0});
   const session=await h.testing!.restore(g),c=session.credentials.find(c=>c.playerId===strategistId)!,actor=new NetworkPlayer(address,g.id,c.playerId,c.token);clients.push(actor);await actor.ready();const saved=(await h.testing!.snapshot(g.id))!,e:CommandEnvelope={gameId:g.id,playerId:c.playerId,expectedGameVersion:saved.version,commandId:"strategy-timeout-original",command:{type:"STRATEGIST_INTERVENE",payload:{attackerId:strategistAttacker}}};
   if(received){actor.socket.send(JSON.stringify(e));expect((await actor.receipt(e.commandId)).ok).toBe(true);}
   await h.testing!.idle();await clock.advance(24999,()=>h.testing!.idle());expect((await h.testing!.snapshot(g.id))!.phase).toBe("ACCUSATION_WINDOW");await clock.advance(1,()=>h.testing!.idle());const after=(await h.testing!.snapshot(g.id))!;expect(after.phase).toBe("PREPARATION");expect(after.round).toBe(2);expect(after.players[strategistId]!.private.strategistIntervention.charges).toBe(received?0:1);
   const count=actor.receipts.length;actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId,count)).toMatchObject(received?{ok:true,duplicate:true}:{ok:false,code:"VERSION_CONFLICT"});expect(await h.testing!.snapshot(g.id)).toEqual(after);
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141V accusation expiry over real WebSocket",()=>{
 it.each([false,true])("recovers received=%s after authoritative timeout without a new accusation",async received=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock}),clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102);let g=accusationFixture();g.id+="-expiry-"+received;
   // New tracked fixture, not a historical snapshot with an invented deadline.
   g=reconcileDeadlines(withDeadlineTracking(createGame(g.id)),g,{now:()=>clock.now(),windowId:()=>"fixture-window",durations:MVP_DEADLINE_DURATIONS,random:()=>0});
   const session=await h.testing!.restore(g),credential=session.credentials.find(c=>c.playerId==="player-1")!;
   const actor=new NetworkPlayer(address,g.id,credential.playerId,credential.token);clients.push(actor);await actor.ready();
   const saved=(await h.testing!.snapshot(g.id))!,e:CommandEnvelope={gameId:g.id,playerId:credential.playerId,commandId:"expiry-original",expectedGameVersion:saved.version,command:{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"player-3",accusationType:"ARMY",armyId:"NAVAL"}}};
   if(received){actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true});}
   await h.testing!.idle();expect((await h.testing!.snapshot(g.id))!.deadlines!.window!.expiresAt).toBe(clock.now()+25000);
   await clock.advance(25000,()=>h.testing!.idle());const after=(await h.testing!.snapshot(g.id))!;expect(after.phase).toBe("PREPARATION");expect(after.round).toBe(2);expect(after.accusations).toHaveLength(received?1:0);
   const receipts=actor.receipts.length;actor.socket.send(JSON.stringify(e));const result=await actor.receipt(e.commandId,receipts);expect(result).toMatchObject(received?{ok:true,duplicate:true}:{ok:false,code:"VERSION_CONFLICT"});
   expect(await h.testing!.snapshot(g.id)).toEqual(after);
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141V real network accusations",()=>{
 it("preserves secret-choice packet equality, lost ACK recovery, CAS replay and restored privacy",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(value:unknown)=>JSON.parse(JSON.stringify(value,(k,v)=>k==="gameId"?"paired-fiction":v));
  try{
   const address=await h.listen(3102);
   const run=async(target:string)=>{
    const g=accusationFixture();g.id+="-accusation-"+target;const session=await h.testing!.restore(g);
    const open=async(id:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open("player-2");const observers=await Promise.all(["player-3","player-9"].map(id=>open(id)));
    const probe=async(p:NetworkPlayer,tag:string)=>{const saved=(await h.testing!.snapshot(p.view.gameId))!,id=tag+"-"+p.playerId;p.socket.send(JSON.stringify({gameId:saved.id,playerId:p.playerId,expectedGameVersion:saved.version,commandId:id,command:{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:p.playerId,accusationType:"ARMY",armyId:"AIR",}}}));const ack=await p.receipt(id);expect(ack.ok).toBe(false);return ack;};
    for(const p of observers)await probe(p,"initial");const start=observers.map(p=>p.messages.length),saved=(await h.testing!.snapshot(g.id))!;
    // An actual rejected owner request must not mutate resources or charges.
    const invalid:CommandEnvelope={gameId:g.id,playerId:"player-2",expectedGameVersion:saved.version,commandId:"invalid-target",command:{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"absent",accusationType:"ARMY",armyId:"AIR",}}};
    actor.socket.send(JSON.stringify(invalid));expect(await actor.receipt(invalid.commandId)).toMatchObject({ok:false,message:"PLAYER_NOT_IN_GAME"});expect(await h.testing!.snapshot(g.id)).toEqual(saved);
    const e:CommandEnvelope={...invalid,commandId:"original-secret",command:{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:target,accusationType:"ARMY",armyId:"AIR",}}};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.accusation).toMatchObject({submitted:true,decision:"ACCUSE",accusation:{targetPlayerId:target,accusationType:"ARMY",armyId:"AIR"}});
    for(const p of observers)await probe(p,"accepted");const accepted=observers.map((p,i)=>p.messages.slice(start[i]));for(const m of accepted)expect(m.map(x=>x.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const replayStart=observers.map(p=>p.messages.length),old=actor;actor=await open("player-2");await old.close();expect(actor.view.own!.accusation).toEqual(ack.view!.own!.accusation);
    actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});
    for(const p of observers)await probe(p,"replayed");const replay=observers.map((p,i)=>p.messages.slice(replayStart[i]));
    // Closing/reopening legitimately changes presence. Both worlds must have exactly the same sequence.
    const persisted=(await h.testing!.snapshot(g.id))!;expect(persisted.accusations).toHaveLength(1);expect(persisted.players["player-2"]!.resources).toEqual(saved.players["player-2"]!.resources);expect(persisted.processedCommands.filter(id=>id===e.commandId)).toHaveLength(1);
    const restored=JSON.parse(JSON.stringify(persisted));restored.id+="-restored";const rs=await h.testing!.restore(restored),owner=await open("player-2",rs),third=await open("player-9",rs);
    expect(owner.view.own!.accusation).toEqual(actor.view.own!.accusation);owner.socket.send(JSON.stringify({...e,gameId:rs.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
    for(const p of [...observers,third]){expect(p.view.own!.accusation).toEqual({submitted:false,decision:"PENDING",accusation:null});expect(p.view).not.toHaveProperty("accusations");}
    const result=normalize({accepted,replay,restored:third.view,version:ack.gameVersion,ledger:persisted.processedCommands});await Promise.all([actor,...observers,owner,third].map(p=>p.close()));return result;
   };expect(await run("player-3")).toEqual(await run("player-4"));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141U real network counter-intelligence",()=>{
 it("preserves secret-choice packet equality, lost ACK recovery, CAS replay and restored privacy",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(value:unknown)=>JSON.parse(JSON.stringify(value,(k,v)=>k==="gameId"?"paired-fiction":v));
  try{
   const address=await h.listen(3102);
   const run=async(target:string)=>{
    const g=generalFixture();g.id+="-counter-"+target;const session=await h.testing!.restore(g);
    const open=async(id:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open("player-2");const observers=await Promise.all(["player-3","player-9"].map(id=>open(id)));
    const probe=async(p:NetworkPlayer,tag:string)=>{const saved=(await h.testing!.snapshot(p.view.gameId))!,id=tag+"-"+p.playerId;p.socket.send(JSON.stringify({gameId:saved.id,playerId:p.playerId,expectedGameVersion:saved.version,commandId:id,command:{type:"SPY_COUNTER_INTEL",payload:{targetPlayerId:"player-1",}}}));const ack=await p.receipt(id);expect(ack.ok).toBe(false);return ack;};
    for(const p of observers)await probe(p,"initial");const start=observers.map(p=>p.messages.length),saved=(await h.testing!.snapshot(g.id))!;
    // An actual rejected owner request must not mutate resources or charges.
    const invalid:CommandEnvelope={gameId:g.id,playerId:"player-2",expectedGameVersion:saved.version,commandId:"invalid-target",command:{type:"SPY_COUNTER_INTEL",payload:{targetPlayerId:"absent",}}};
    actor.socket.send(JSON.stringify(invalid));expect(await actor.receipt(invalid.commandId)).toMatchObject({ok:false,message:"PLAYER_NOT_IN_GAME"});expect(await h.testing!.snapshot(g.id)).toEqual(saved);
    const e:CommandEnvelope={...invalid,commandId:"original-secret",command:{type:"SPY_COUNTER_INTEL",payload:{targetPlayerId:target,}}};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.spyCounterIntel).toMatchObject({chargesRemaining:0,usedThisRound:true,targetPlayerId:target});
    for(const p of observers)await probe(p,"accepted");const accepted=observers.map((p,i)=>p.messages.slice(start[i]));for(const m of accepted)expect(m.map(x=>x.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const replayStart=observers.map(p=>p.messages.length),old=actor;actor=await open("player-2");await old.close();expect(actor.view.own!.spyCounterIntel).toEqual(ack.view!.own!.spyCounterIntel);
    actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});
    for(const p of observers)await probe(p,"replayed");const replay=observers.map((p,i)=>p.messages.slice(replayStart[i]));
    // Closing/reopening legitimately changes presence. Both worlds must have exactly the same sequence.
    const persisted=(await h.testing!.snapshot(g.id))!;expect(persisted.players["player-2"]!.private.intelRole.spyCounterIntelCharges).toBe(0);expect(persisted.players["player-2"]!.resources).toEqual(saved.players["player-2"]!.resources);expect(persisted.processedCommands.filter(id=>id===e.commandId)).toHaveLength(1);
    const restored=JSON.parse(JSON.stringify(persisted));restored.id+="-restored";const rs=await h.testing!.restore(restored),owner=await open("player-2",rs),third=await open("player-9",rs);
    expect(owner.view.own!.spyCounterIntel).toEqual(actor.view.own!.spyCounterIntel);owner.socket.send(JSON.stringify({...e,gameId:rs.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
    for(const p of [...observers,third]){expect(p.view.own).not.toHaveProperty("spyCounterIntel");expect(JSON.stringify(p.view)).not.toContain("spyProtectedPlayerId");}
    const result=normalize({accepted,replay,restored:third.view,version:ack.gameVersion,ledger:persisted.processedCommands});await Promise.all([actor,...observers,owner,third].map(p=>p.close()));return result;
   };expect(await run("player-3")).toEqual(await run("player-4"));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141Q real network clandestine",()=>{
 it("preserves secret-choice packet equality, lost ACK recovery, CAS replay and restored privacy",async()=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
  const normalize=(value:unknown)=>JSON.parse(JSON.stringify(value,(k,v)=>k==="gameId"?"paired-fiction":v));
  try{
   const address=await h.listen(3102);
   const run=async(type:"ARMY"|"ROLE")=>{
    const g=generalFixture();g.id+="-clandestine-"+type;const session=await h.testing!.restore(g);
    const open=async(id:string,s=session)=>{const c=s.credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,s.gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open("player-2");const observers=await Promise.all(["player-3","player-9"].map(id=>open(id)));
    const probe=async(p:NetworkPlayer,tag:string)=>{const saved=(await h.testing!.snapshot(p.view.gameId))!,id=tag+"-"+p.playerId;p.socket.send(JSON.stringify({gameId:saved.id,playerId:p.playerId,expectedGameVersion:saved.version,commandId:id,command:{type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:"player-1",intelType:"ARMY"}}}));const ack=await p.receipt(id);expect(ack.ok).toBe(false);return ack;};
    for(const p of observers)await probe(p,"initial");const start=observers.map(p=>p.messages.length),saved=(await h.testing!.snapshot(g.id))!;
    // An actual rejected owner request must not mutate resources or charges.
    const invalid:CommandEnvelope={gameId:g.id,playerId:"player-2",expectedGameVersion:saved.version,commandId:"self-invalid",command:{type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:"player-2",intelType:type}}};
    actor.socket.send(JSON.stringify(invalid));expect(await actor.receipt(invalid.commandId)).toMatchObject({ok:false,message:"INVALID_TARGET"});expect(await h.testing!.snapshot(g.id)).toEqual(saved);
    const e:CommandEnvelope={...invalid,commandId:"original-secret",command:{type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:"player-3",intelType:type}}};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.spyClandestine).toMatchObject({chargesRemaining:1,usedTargetPlayerIds:["player-3"],programming:{targetPlayerId:"player-3",intelType:type}});
    for(const p of observers)await probe(p,"accepted");const accepted=observers.map((p,i)=>p.messages.slice(start[i]));for(const m of accepted)expect(m.map(x=>x.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const replayStart=observers.map(p=>p.messages.length),old=actor;actor=await open("player-2");await old.close();expect(actor.view.own!.spyClandestine).toEqual(ack.view!.own!.spyClandestine);
    actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});
    for(const p of observers)await probe(p,"replayed");const replay=observers.map((p,i)=>p.messages.slice(replayStart[i]));
    // Closing/reopening legitimately changes presence. Both worlds must have exactly the same sequence.
    const persisted=(await h.testing!.snapshot(g.id))!;expect(persisted.players["player-2"]!.private.intelRole.spyClandestineCharges).toBe(1);expect(persisted.players["player-2"]!.resources).toEqual(saved.players["player-2"]!.resources);expect(persisted.processedCommands.filter(id=>id===e.commandId)).toHaveLength(1);
    const restored=JSON.parse(JSON.stringify(persisted));restored.id+="-restored";const rs=await h.testing!.restore(restored),owner=await open("player-2",rs),third=await open("player-9",rs);
    expect(owner.view.own!.spyClandestine).toEqual(actor.view.own!.spyClandestine);owner.socket.send(JSON.stringify({...e,gameId:rs.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
    for(const p of [...observers,third]){expect(p.view.own).not.toHaveProperty("spyClandestine");expect(JSON.stringify(p.view)).not.toContain("spyClandestinePlanned");}
    const result=normalize({accepted,replay,restored:third.view,version:ack.gameVersion,ledger:persisted.processedCommands});await Promise.all([actor,...observers,owner,third].map(p=>p.close()));return result;
   };expect(await run("ARMY")).toEqual(await run("ROLE"));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
 });
});

describe("141P real network Soldier",()=>{
 it("has identical observer packets, ACK metadata and public message counts for normal and boosted ATTACK",async()=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});const clients:NetworkPlayer[]=[];
  const normalize=(value:unknown)=>JSON.parse(JSON.stringify(value,(key,v)=>key==="gameId"?"equivalent-fiction":v));
  try{
   const address=await h.listen(3102);
   const run=async(boost:boolean)=>{
    const g=soldierFixture();g.id+="-trace-"+(boost?"boost":"normal");const session=await h.testing!.restore(g);
    const open=async(id:string,credentials=session.credentials,gameId=session.gameId)=>{const c=credentials.find(c=>c.playerId===id)!;const p=new NetworkPlayer(address,gameId,id,c.token);clients.push(p);await p.ready();return p;};
    let actor=await open(soldierId);const observers=await Promise.all([soldierTarget,"player-3","player-8"].map(id=>open(id)));
    // A private rejected probe also drains the initial messages on each socket.
    const probe=async(p:NetworkPlayer,tag:string)=>{const s=(await h.testing!.snapshot(p.view.gameId))!,e={gameId:s.id,playerId:p.playerId,expectedGameVersion:s.version,commandId:tag+"-"+p.playerId,command:{type:"PROGRAM_MILITARY",payload:{actionType:"ATTACK",targetPlayerId:p.playerId}}};p.socket.send(JSON.stringify(e));const result=await p.receipt(e.commandId);expect(result.ok).toBe(false);return result;};
    for(const p of [actor,...observers])await probe(p,"initial");
    const start=observers.map(p=>p.messages.length),actorStart=actor.messages.length,saved=(await h.testing!.snapshot(g.id))!;
    const command:ClientCommand=boost?{type:"SOLDIER_BOOSTED_ATTACK",payload:{targetPlayerId:soldierTarget}}:{type:"PROGRAM_MILITARY",payload:{actionType:"ATTACK",targetPlayerId:soldierTarget}},e:CommandEnvelope={gameId:g.id,playerId:soldierId,expectedGameVersion:saved.version,commandId:"paired-secret-original",command};
    actor.ignoredId=e.commandId;actor.socket.send(JSON.stringify(e));const ack=await actor.receipt(e.commandId);expect(ack.ok).toBe(true);expect(ack.view!.own!.soldierAttack!.boostUsedThisRound).toBe(boost);expect(ack.view!.own!.soldierAttack!.chargesRemaining).toBe(boost?0:1);
    for(const p of observers)await probe(p,"after-accept");const accepted=observers.map((p,i)=>p.messages.slice(start[i]));for(const messages of accepted)expect(messages.map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    expect(actor.messages.slice(actorStart).map(m=>m.type)).toEqual(["GAME_VIEW","COMMAND_RESULT"]);
    const replayStart=observers.map(p=>p.messages.length),receiptStart=actor.receipts.length;actor.socket.send(JSON.stringify(e));const replay=await actor.receipt(e.commandId,receiptStart);expect(replay).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});for(const p of observers)await probe(p,"after-replay");const replayTrace=observers.map((p,i)=>p.messages.slice(replayStart[i]));for(const messages of replayTrace)expect(messages.map(m=>m.type)).toEqual(["COMMAND_RESULT"]);
    const reconnectStart=observers.map(p=>p.messages.length),old=actor;actor=await open(soldierId);await old.close();actor.socket.send(JSON.stringify(e));expect(await actor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});for(const p of observers)await probe(p,"after-reconnect");const reconnectTrace=observers.map((p,i)=>p.messages.slice(reconnectStart[i]));for(const messages of reconnectTrace)expect(messages.map(m=>m.type)).toEqual(["COMMAND_RESULT"]);
    const persisted=(await h.testing!.snapshot(g.id))!;expect(persisted.processedCommands.filter(id=>id===e.commandId)).toHaveLength(1);expect(persisted.players[soldierId]!.resources.energy).toBe(saved.players[soldierId]!.resources.energy);expect(persisted.players[soldierId]!.resources.committedEnergy).toBe(1);
    const restored=await h.testing!.restore({...JSON.parse(JSON.stringify(persisted)),id:g.id+"-restored"}),restoredObserver=await open("player-3",restored.credentials,restored.gameId),restoredActor=await open(soldierId,restored.credentials,restored.gameId);
    restoredActor.socket.send(JSON.stringify({...e,gameId:restored.gameId}));expect(await restoredActor.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,gameVersion:ack.gameVersion});await probe(restoredObserver,"restored");expect(restoredObserver.messages.map(m=>m.type)).not.toContain("EVENT");
    return normalize({accepted,replayTrace,reconnectTrace,restored:restoredObserver.messages,ack:{ok:ack.ok,commandId:ack.commandId,gameVersion:ack.gameVersion},ledger:persisted.processedCommands});
   };
   expect(await run(true)).toEqual(await run(false));
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();expect(clock.tasks.size).toBe(0);}
 });
 it("locks secretly, recovers the same ID, spends one energy at reveal and restores without duplication",async()=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});const clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102),session=await h.testing!.restore(soldierFixture());
   const open=async(playerId:string,credentials=session.credentials,gameId=session.gameId)=>{const c=credentials.find(c=>c.playerId===playerId)!;const p=new NetworkPlayer(address,gameId,playerId,c.token);clients.push(p);await p.ready();return p;};
   for(const c of session.credentials)await open(c.playerId);let owner=clients.find(p=>p.playerId===soldierId)!;const target=clients.find(p=>p.playerId===soldierTarget)!,third=clients.find(p=>p.playerId==="player-8")!;await until(()=>clients.every(p=>p.view.players.every(v=>v.isConnected)));
   let saved=(await h.testing!.snapshot(session.gameId))!;const energy=saved.players[soldierId]!.resources.energy,e:CommandEnvelope={gameId:session.gameId,playerId:soldierId,expectedGameVersion:saved.version,commandId:"soldier-network-original",command:{type:"SOLDIER_BOOSTED_ATTACK",payload:{targetPlayerId:soldierTarget}}};
   const invalid={...e,commandId:"soldier-network-invalid-target",command:{type:"SOLDIER_BOOSTED_ATTACK",payload:{targetPlayerId:soldierId}}};owner.socket.send(JSON.stringify(invalid));expect(await owner.receipt(invalid.commandId)).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message:"INVALID_TARGET"});expect(await h.testing!.snapshot(session.gameId)).toEqual(saved);
   owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,view:{own:{soldierAttack:{chargesRemaining:0,boostUsedThisRound:true,canProgram:false}}}});await owner.close();owner=await open(soldierId);expect(owner.view.own!.military.locked).toBe(true);expect(owner.view.own!.soldierAttack!.boostUsedThisRound).toBe(true);owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
   saved=(await h.testing!.snapshot(session.gameId))!;expect(saved.players[soldierId]!.resources.energy).toBe(energy);expect(saved.players[soldierId]!.resources.committedEnergy).toBe(1);
   const refused={...e,commandId:"ordinary-after-boost",expectedGameVersion:saved.version,command:{type:"PROGRAM_MILITARY" as const,payload:{actionType:"EXERCISE"}}};owner.socket.send(JSON.stringify(refused));expect(await owner.receipt(refused.commandId)).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message:"ACTION_ALREADY_LOCKED"});expect(await h.testing!.snapshot(session.gameId)).toEqual(saved);
   for(const p of clients.slice(0,9).filter(p=>p.playerId!==soldierId)){const g=(await h.testing!.snapshot(session.gameId))!;const command={gameId:g.id,playerId:p.playerId,expectedGameVersion:g.version,commandId:"exercise-"+p.playerId,command:{type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}}};p.socket.send(JSON.stringify(command));expect(await p.receipt(command.commandId)).toMatchObject({ok:true});}
   await until(()=>owner.view.phase==="ACCUSATION_WINDOW");saved=(await h.testing!.snapshot(session.gameId))!;expect(saved.players[soldierId]!.resources.energy).toBe(energy-1);expect(saved.players[soldierId]!.resources.committedEnergy).toBe(0);expect(saved.players[soldierId]!.private.role.soldierAttackBoostCharges).toBe(0);
   for(const p of [target,third])for(const m of p.messages){const v=m.type==="COMMAND_RESULT"?m.result.view:"view" in m?m.view:undefined;if(v){expect(v.players.every(p=>!("military" in p)&&!("soldierAttack" in p))).toBe(true);expect(JSON.stringify(v)).not.toContain("soldierBoostUsedThisRound");if(p===target)expect(v.own).not.toHaveProperty("soldierAttack");else expect(v.own!.soldierAttack!.boostUsedThisRound).toBe(false);}}
   const restored=await h.testing!.restore({...JSON.parse(JSON.stringify(saved)),id:"isolated-browser-soldier141-restored"});await owner.close();owner=await open(soldierId,restored.credentials,restored.gameId);owner.socket.send(JSON.stringify({...e,gameId:restored.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});expect(owner.view.own!.soldierAttack).toEqual({chargesRemaining:0,boostUsedThisRound:true,canProgram:false});expect(owner.view.own!.resources!.energy).toBe(energy-1);
  }finally{await Promise.all(clients.map(p=>p.close()));await h.close();expect(clock.tasks.size).toBe(0);}
 });
});

describe("141O real network Diplomat",()=>{
 it("recovers lost ACK with one charge, preserves private views and restores the original decision",async()=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});const clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102),session=await h.testing!.restore(diplomatFixture());
   const open=async(playerId:string,credentials=session.credentials,gameId=session.gameId)=>{const c=credentials.find(c=>c.playerId===playerId)!;const p=new NetworkPlayer(address,gameId,playerId,c.token);clients.push(p);await p.ready();return p;};
   let owner=await open("player-1");const target=await open("player-2"),observer=await open("player-9");await until(()=>owner.view.players.find(p=>p.id==="player-9")!.isConnected);
   let g=(await h.testing!.snapshot(session.gameId))!;const e:CommandEnvelope={gameId:g.id,playerId:"player-1",expectedGameVersion:g.version,commandId:"diplomat-network-original",command:{type:"DIPLOMAT_PROTECT",payload:{targetPlayerId:"player-2"}}};const resources=g.players["player-1"]!.resources;
   owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,view:{own:{diplomatProtection:{chargesRemaining:0,targetPlayerId:"player-2",canProgram:false}}}});await owner.close();owner=await open("player-1");expect(owner.view.own!.diplomatProtection!.targetPlayerId).toBe("player-2");owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
   g=(await h.testing!.snapshot(session.gameId))!;expect(g.players["player-1"]!.resources).toEqual(resources);expect(g.players["player-1"]!.private.role.diplomatProtectionCharges).toBe(0);
   const rejected={...e,expectedGameVersion:g.version,commandId:"diplomat-repeat"};owner.socket.send(JSON.stringify(rejected));expect(await owner.receipt(rejected.commandId)).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message:"NO_CHARGES"});expect(await h.testing!.snapshot(session.gameId)).toEqual(g);
   for(const p of [target,observer])for(const m of p.messages){const v=m.type==="COMMAND_RESULT"?m.result.view:"view" in m?m.view:undefined;if(v){expect(v.own).not.toHaveProperty("diplomatProtection");expect(JSON.stringify(v)).not.toContain("diplomatProtectedPlayerId");}}
   const restored=await h.testing!.restore({...JSON.parse(JSON.stringify(g)),id:"isolated-browser-diplomat141-restored"});await owner.close();owner=await open("player-1",restored.credentials,restored.gameId);expect(owner.view.own!.diplomatProtection).toEqual({chargesRemaining:0,targetPlayerId:"player-2",canProgram:false});owner.socket.send(JSON.stringify({...e,gameId:restored.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
  }finally{await Promise.all(clients.map(c=>c.close()));await h.close();expect(clock.tasks.size).toBe(0);}
 });
});

describe("141N real network phase decisions",()=>{
 it("keeps common dates through lost ACK and reconnect, then expires missing players without double effects",async()=>{
  const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});const clients:NetworkPlayer[]=[];
  try{
   const address=await h.listen(3102),session=await h.createGame("isolated-browser-stage141-network");
   for(const c of session.credentials){const p=new NetworkPlayer(address,session.gameId,c.playerId,c.token);clients.push(p);await p.ready();}
   await until(()=>clients.every(c=>c.view.players.every(p=>p.isConnected)));await h.testing!.idle();
   let owner=clients[0]!,saved=(await h.testing!.snapshot(session.gameId))!,date=owner.view.decisionDeadline!.expiresAt;
   expect(clients.every(c=>c.view.decisionDeadline!.expiresAt===date)).toBe(true);
   const ids=admissibleMissionPairs(saved.players[owner.playerId]!.private.missionDraft.offeredMissionIds,MISSIONS_V1)[0]!;
   const envelope:CommandEnvelope={gameId:session.gameId,playerId:owner.playerId,commandId:"stage-draft-original",expectedGameVersion:saved.version,command:{type:"SELECT_MISSIONS",payload:{missionIds:ids}}};
   owner.ignoredId=envelope.commandId;owner.socket.send(JSON.stringify(envelope));expect(await owner.receipt(envelope.commandId)).toMatchObject({ok:true});await owner.close();
   const credential=session.credentials[0]!;owner=new NetworkPlayer(address,session.gameId,credential.playerId,credential.token);clients.push(owner);await owner.ready();expect(owner.view.decisionDeadline!.expiresAt).toBe(date);expect(owner.view.own!.missionDraft.locked).toBe(true);
   owner.socket.send(JSON.stringify(envelope));expect(await owner.receipt(envelope.commandId)).toMatchObject({ok:true,duplicate:true});
   await clock.advance(90000,()=>h.testing!.idle());await until(()=>owner.view.phase==="PREPARATION");saved=(await h.testing!.snapshot(session.gameId))!;
   expect(Object.values(saved.players).every(p=>p.private.missionDraft.locked)).toBe(true);expect(saved.players[owner.playerId]!.private.missionDraft.selectedMissionIds).toEqual(ids);
   const prepDate=owner.view.decisionDeadline!.expiresAt,coins=saved.players[owner.playerId]!.resources.coins;
   const pass:CommandEnvelope={...envelope,commandId:"stage-prep-original",expectedGameVersion:saved.version,command:{type:"PASS_PREPARATION",payload:{}}};owner.socket.send(JSON.stringify(pass));expect(await owner.receipt(pass.commandId)).toMatchObject({ok:true});
   expect(owner.view.decisionDeadline!.expiresAt).toBe(prepDate);owner.socket.send(JSON.stringify(pass));expect(await owner.receipt(pass.commandId,owner.receipts.length-1)).toMatchObject({ok:true});
   await clock.advance(30000,()=>h.testing!.idle());await until(()=>owner.view.phase==="MARKET");const after=(await h.testing!.snapshot(session.gameId))!;expect(after.players[owner.playerId]!.resources.coins).toBe(coins);expect(after.players[owner.playerId]!.private.preparation.ready).toBe(true);expect(owner.view.decisionDeadline).toMatchObject({phase:"MARKET",round:1});
   for(const c of clients)for(const m of c.messages){const v=m.type==="COMMAND_RESULT"?m.result.view:"view" in m?m.view:undefined;if(v){expect(v).not.toHaveProperty("deadlines");expect(v.players.every(p=>!("missionDraft" in p)&&!("private" in p))).toBe(true);}}
  }finally{await Promise.all(clients.map(c=>c.close()));await h.close();expect(clock.tasks.size).toBe(0);}
 });
});

// Only select an initial shuffle seed, never replace the stock or ingredients.
function usefulSeed(){
  const definitions=new Map(CANONICAL_MARKET_CATALOGUE.map(d=>[d.id,d]));
  const definition=(id:string)=>definitions.get(id.split("#")[0]!)!;
  for(let seed=0;seed<10000;seed++){
    const decks=shuffleOfficialMarketDecks(seed);
    if((["AIR","NAVAL","LAND"] as const).every(f=>
      decks.COMPONENT.slice(0,7).some(id=>definition(id).families.includes(f))&&
      decks.WEAPON.slice(0,6).some(id=>definition(id).families.includes(f)&&definition(id).recipe?.branches.some(b=>
        b.requirements.length===1&&b.requirements[0]!.kind==="ACTIVE_CARD"&&b.requirements[0]!.tier==="COMPONENT"&&b.requirements[0]!.family===f))
    ))return seed;
  }
  throw new Error("NO_LEGITIMATE_MARKET_SCENARIO");
}

describe("Step 128.A — official Market on a real isolated network WebSocket",()=>{
  it("141L publishes committed order anonymously, keeps own totals private, races, reconnects and restores",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock}),clients:NetworkPlayer[]=[];
    try{
      const g=generalFixture();g.round=5;g.players["player-1"]!.private.role.generalCommandPoints=2;
      const s=await h.testing!.restore(g),address=await h.listen(),c=s.credentials[0]!,o=s.credentials[8]!,owner=new NetworkPlayer(address,g.id,c.playerId,c.token),observer=new NetworkPlayer(address,g.id,o.playerId,o.token);clients.push(owner,observer);await Promise.all([owner.ready(),observer.ready()]);await h.testing!.idle();
      const before=(await h.testing!.snapshot(g.id))!;expect(observer.view.generalOrder).toBeNull();expect(observer.view.own!.commandPoints).toBe(0);
      const e:CommandEnvelope={gameId:g.id,playerId:c.playerId,expectedGameVersion:before.version,commandId:"general-network-original",command:{type:"GENERAL_ORDER",payload:{order:"EXERCISE"}}};
      owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));owner.socket.send(JSON.stringify({...e,commandId:"general-competitor",command:{type:"GENERAL_ORDER",payload:{order:"ATTACK"}}}));
      expect(await owner.receipt(e.commandId)).toMatchObject({ok:true});expect(await owner.receipt("general-competitor")).toMatchObject({ok:false,code:"VERSION_CONFLICT"});await until(()=>observer.view.generalOrder?.order==="EXERCISE");
      expect(observer.view.generalOrder).toEqual({round:5,order:"EXERCISE"});expect(observer.view.players.every(p=>!("commandPoints" in p)&&!("roleId" in p)&&!("armyId" in p))).toBe(true);expect(observer.messages.every(m=>m.type!=="COMMAND_RESULT")).toBe(true);
      const saved=(await h.testing!.snapshot(g.id))!;expect(saved.players[c.playerId]!.private.role.generalCommandPoints).toBe(2);
      await owner.close();const reconnected=new NetworkPlayer(address,g.id,c.playerId,c.token);clients.push(reconnected);await reconnected.ready();reconnected.socket.send(JSON.stringify(e));expect(await reconnected.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true,view:{own:{commandPoints:2}}});
      const snapshot=(await h.testing!.snapshot(g.id))!,restored=await h.testing!.restore({...JSON.parse(JSON.stringify(snapshot)),id:g.id+"-restored"}),rc=restored.credentials.find(x=>x.playerId===c.playerId)!,fresh=new NetworkPlayer(address,restored.gameId,c.playerId,rc.token);clients.push(fresh);await fresh.ready();fresh.socket.send(JSON.stringify({...e,gameId:restored.gameId}));expect(await fresh.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});expect(fresh.view.generalOrder).toEqual({round:5,order:"EXERCISE"});expect(fresh.view.own!.commandPoints).toBe(2);
      for(const m of observer.messages){const raw=JSON.stringify(m);expect(raw).not.toContain("generalCommandPoints");expect(raw).not.toContain("generalCommandAwardedThisRound");const v=m.type==="COMMAND_RESULT"?m.result.view:m.view;if(v?.generalOrder)expect(Object.keys(v.generalOrder)).toEqual(["round","order"]);}
    }finally{await Promise.all(clients.map(c=>c.close()));await h.close();expect(clock.tasks.size).toBe(0);}
  });
  it.each(["ARMY","ROLE"] as const)("141J hides adverse %s truth on real sockets, replays lost ACK and restores generated value",async intelType=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock}),clients:NetworkPlayer[]=[];
    try{
      const address=await h.listen(),receipts=[],reconnectViews=[];
      for(const equal of [true,false]){
        const g=disinformationFixture(intelType,equal);g.id=`isolated-browser-generated-adverse141J-${intelType}-${equal}`;
        const session=await h.testing!.restore(g),c=session.credentials[0]!,o=session.credentials[1]!,p=new NetworkPlayer(address,g.id,c.playerId,c.token),other=new NetworkPlayer(address,g.id,o.playerId,o.token);clients.push(p,other);await Promise.all([p.ready(),other.ready()]);await h.testing!.idle();
        const before=(await h.testing!.snapshot(g.id))!;
        // Even a well-formed proposed value must never be compared with the secret in this policy.
        const probe:CommandEnvelope={gameId:g.id,playerId:c.playerId,expectedGameVersion:before.version,commandId:"old-contract-probe",command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType,value:intelType==="ARMY"?"LAND":"SOLDIER"}}};
        p.socket.send(JSON.stringify(probe));expect(await p.receipt(probe.commandId)).toMatchObject({ok:false,message:"DISINFORMATION_CONTRACT_MISMATCH"});expect(await h.testing!.snapshot(g.id)).toEqual(before);
        const e:CommandEnvelope={...probe,commandId:"generated-adverse-network",command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType}}};
        p.ignoredId=e.commandId;p.socket.send(JSON.stringify(e));const accepted=await p.receipt(e.commandId);expect(accepted.ok).toBe(true);receipts.push({...accepted,view:{...accepted.view!,gameId:"same-context"}});
        const saved=(await h.testing!.snapshot(g.id))!,r=saved.players[c.playerId]!.private.intelRole;
        expect(r.doubleAgentDisinformationCharges).toBe(0);expect(r.disinformationValue).not.toBe(intelType==="ARMY"?g.players["player-2"]!.private.identity!.armyId:g.players["player-2"]!.private.identity!.roleId);
        await p.close();
        // Compare two equivalent completed disconnect/reconnect lifecycles,
        // not a scheduling-dependent overlap that can coalesce presence writes.
        await until(()=>other.view.players.find(player=>player.id===c.playerId)?.isConnected===false);
        const reconnected=new NetworkPlayer(address,g.id,c.playerId,c.token);clients.push(reconnected);await reconnected.ready();reconnected.socket.send(JSON.stringify(e));expect(await reconnected.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});reconnectViews.push({...reconnected.view,gameId:"same-context"});
        expect(other.view.own!.preparation.doubleAgentDisinformation).toBeUndefined();
        const snapshot=(await h.testing!.snapshot(g.id))!,restored=await h.testing!.restore({...JSON.parse(JSON.stringify(snapshot)),id:g.id+"-restored"});
        const rc=restored.credentials.find(x=>x.playerId===c.playerId)!,fresh=new NetworkPlayer(address,restored.gameId,c.playerId,rc.token);clients.push(fresh);await fresh.ready();fresh.socket.send(JSON.stringify({...e,gameId:restored.gameId}));expect(await fresh.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});expect((await h.testing!.snapshot(restored.gameId))!.players[c.playerId]!.private.intelRole).toEqual(r);
      }
      expect(receipts[0]).toEqual(receipts[1]);expect(reconnectViews[0]).toEqual(reconnectViews[1]);
      for(const p of clients)for(const m of p.messages){expect(JSON.stringify(m)).not.toContain('"disinformationValue"');expect(JSON.stringify(m)).not.toContain('"disinformationConsumed"');expect(JSON.stringify(m)).not.toContain('"resolutionSource"');}
    }finally{await Promise.all(clients.map(p=>p.close()));await h.close();expect(clock.tasks.size).toBe(0);}
  });
  it.each((["ARMY","ROLE"] as const).flatMap(intelType=>(["ANT_MVP_1",PERSONAL_COVER_RULESET_VERSION] as const).map(version=>({intelType,version}))))("141J reproduces historical $intelType/$version oracle over real WebSockets",async({intelType,version})=>{
    const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()}),clients:NetworkPlayer[]=[];
    try{
      const address=await h.listen(),beforeViews=[],receipts=[];
      for(const equal of [true,false]){
        const g={...domainFixture(),rulesetVersion:version};g.id=`isolated-browser-legacy-oracle141J-${intelType}-${equal}`;
        if(intelType==="ARMY")g.players["player-2"]!.private.identity!.armyId=equal?"LAND":"NAVAL";else g.players["player-2"]!.private.identity!.roleId=equal?"SOLDIER":"SPY";
        const session=await h.testing!.restore(g),c=session.credentials[0]!,p=new NetworkPlayer(address,g.id,c.playerId,c.token);clients.push(p);await p.ready();await h.testing!.idle();
        const saved=(await h.testing!.snapshot(g.id))!;beforeViews.push({...p.view,gameId:"normalized"});
        const e:CommandEnvelope={gameId:g.id,playerId:c.playerId,commandId:"legacy-oracle-probe",expectedGameVersion:saved.version,command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType,value:intelType==="ARMY"?"LAND":"SOLDIER"}}};
        p.socket.send(JSON.stringify(e));const result=await p.receipt(e.commandId);receipts.push(result.ok);
        if(equal){expect(result).toMatchObject({ok:false,message:"DISINFORMATION_MUST_BE_FALSE"});expect(await h.testing!.snapshot(g.id)).toEqual(saved);}else{expect(result.ok).toBe(true);expect((await h.testing!.snapshot(g.id))!.players[c.playerId]!.private.intelRole.doubleAgentDisinformationCharges).toBe(0);}
      }
      expect(beforeViews[0]).toEqual(beforeViews[1]);expect(receipts).toEqual([false,true]);
    }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
  });
  it("141I generated cover uses real transport, hides value across ACK loss/reconnect, restores without reroll",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});let owner:NetworkPlayer|undefined,other:NetworkPlayer|undefined;
    try{
      const legacy=domainFixture(),g={...legacy,id:"isolated-browser-cover141-network",rulesetVersion:PERSONAL_COVER_RULESET_VERSION};
      const session=await h.testing!.restore(g),address=await h.listen(),c=session.credentials[0]!,o=session.credentials[1]!;
      owner=new NetworkPlayer(address,session.gameId,c.playerId,c.token);other=new NetworkPlayer(address,session.gameId,o.playerId,o.token);await Promise.all([owner.ready(),other.ready()]);await h.testing!.idle();
      const before=(await h.testing!.snapshot(session.gameId))!;
      // A client must not silently retain the historical selected-value contract.
      const wrong={gameId:session.gameId,playerId:c.playerId,commandId:"cover-wrong-contract",expectedGameVersion:before.version,command:{type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY",value:"NAVAL"}}};
      owner.socket.send(JSON.stringify(wrong));expect(await owner.receipt(wrong.commandId)).toMatchObject({ok:false,message:"COVER_CONTRACT_MISMATCH"});expect(await h.testing!.snapshot(session.gameId)).toEqual(before);
      const e:CommandEnvelope={...wrong,commandId:"cover-network-original",command:{type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY"}}};
      owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,view:{own:{preparation:{doubleAgentCover:{value:null,policy:"SERVER_GENERATED",chargesRemaining:1}}}}});
      const accepted=(await h.testing!.snapshot(session.gameId))!;expect(accepted.players[c.playerId]!.private.intelRole.coverValue).toBeDefined();expect(accepted.players[c.playerId]!.private.intelRole.coverValue).not.toBe("AIR");
      await owner.close();owner=new NetworkPlayer(address,session.gameId,c.playerId,c.token);await owner.ready();owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
      expect(owner.view.own!.preparation.doubleAgentCover!.value).toBeNull();expect(other.view.own!.preparation.doubleAgentCover).toBeUndefined();
      for(const m of [...owner.messages,...other.messages]){expect(JSON.stringify(m)).not.toContain('"coverValue"');expect(JSON.stringify(m)).not.toContain('"resolutionSource"');}
      const saved=(await h.testing!.snapshot(session.gameId))!;
      const restored=await h.testing!.restore({...JSON.parse(JSON.stringify(saved)),id:"isolated-browser-cover141-restored"});
      await owner.close();const rc=restored.credentials.find(x=>x.playerId===c.playerId)!;owner=new NetworkPlayer(address,restored.gameId,c.playerId,rc.token);await owner.ready();
      owner.socket.send(JSON.stringify({...e,gameId:restored.gameId}));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
      const after=(await h.testing!.snapshot(restored.gameId))!;expect(after.rulesetVersion).toBe(PERSONAL_COVER_RULESET_VERSION);expect(after.players[c.playerId]!.private.intelRole).toEqual(saved.players[c.playerId]!.private.intelRole);expect(owner.view.own!.preparation.doubleAgentCover!.value).toBeNull();
    }finally{await owner?.close();await other?.close();await h.close();expect(clock.tasks.size).toBe(0);}
  });
  it("141F rejects malformed domains on real WebSockets, preserves valid commands and private views",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});let client:NetworkPlayer|undefined;
    try{
      const session=await h.testing!.restore(domainFixture()),address=await h.listen(),c=session.credentials[0]!;
      client=new NetworkPlayer(address,session.gameId,c.playerId,c.token);await client.ready();let n=0;
      const invalid=async(type:string,intelType:unknown,value:unknown)=>{
        const before=(await h.testing!.snapshot(session.gameId))!;const commandId=`domain-invalid-${++n}`;
        client!.socket.send(JSON.stringify({gameId:session.gameId,playerId:c.playerId,expectedGameVersion:before.version,commandId,command:{type,payload:{intelType,value,...(type==="DOUBLE_AGENT_DISINFORMATION"?{targetPlayerId:"player-2"}:{})}}}));
        await until(()=>client!.receipts.length>=n);expect(client!.receipts.at(-1)).toMatchObject({ok:false,code:"INVALID_COMMAND"});expect(await h.testing!.snapshot(session.gameId)).toEqual(before);
      };
      for(const type of ["DOUBLE_AGENT_COVER","DOUBLE_AGENT_DISINFORMATION"])for(const intelType of ["ROLE","ARMY"])for(const value of [...invalidDomainValues,intelType==="ARMY"?"SPY":"NAVAL"])await invalid(type,intelType,value);
      for(const intelType of ["FORCE",null,4])await invalid("DOUBLE_AGENT_COVER",intelType,"SPY");
      // The valid-domain false-answer refusals are deliberately unchanged.
      for(const [type,value,message] of [["DOUBLE_AGENT_COVER","AIR","COVER_MUST_BE_FALSE"],["DOUBLE_AGENT_DISINFORMATION","LAND","DISINFORMATION_MUST_BE_FALSE"]]){
        const before=(await h.testing!.snapshot(session.gameId))!,commandId=`domain-true-${type}`;
        client.socket.send(JSON.stringify({gameId:session.gameId,playerId:c.playerId,expectedGameVersion:before.version,commandId,command:{type,payload:{intelType:"ARMY",value,...(type==="DOUBLE_AGENT_DISINFORMATION"?{targetPlayerId:"player-2"}:{})}}}));
        expect(await client.receipt(commandId)).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message});expect(await h.testing!.snapshot(session.gameId)).toEqual(before);
      }
      for(const [index,type] of ["DOUBLE_AGENT_COVER","DOUBLE_AGENT_DISINFORMATION"].entries()){
        const before=(await h.testing!.snapshot(session.gameId))!;const e={gameId:session.gameId,playerId:c.playerId,expectedGameVersion:before.version,commandId:`domain-valid-${index}`,command:{type,payload:{intelType:index?"ROLE":"ARMY",value:index?"SPY":"NAVAL",...(index?{targetPlayerId:"player-2"}:{})}}};
        client.socket.send(JSON.stringify(e));expect((await client.receipt(e.commandId)).ok).toBe(true);
        const after=(await h.testing!.snapshot(session.gameId))!;const count=client.receipts.length;client.socket.send(JSON.stringify(e));expect(await client.receipt(e.commandId,count)).toMatchObject({ok:true,duplicate:true});expect(await h.testing!.snapshot(session.gameId)).toEqual(after);
        expect(after.players[c.playerId]!.resources).toEqual(before.players[c.playerId]!.resources);
        const other=(await h.view(session.gameId,"player-2"))!;expect(other.own!.preparation).not.toHaveProperty("doubleAgentCover");expect(other.players.every(p=>!("private" in p)&&!("intelRole" in p))).toBe(true);
      }
    }finally{await client?.close();await h.close();}
  },20000);
  it("141D repairs over a real socket, restores after lost ACK and deduplicates without another coin",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});let owner:NetworkPlayer|undefined,opponent:NetworkPlayer|undefined;
    try{
      const f=repairFixture();f.game.id="isolated-browser-repair141-network";
      const session=await h.testing!.restore(JSON.parse(JSON.stringify(f.game))),address=await h.listen();
      const c=session.credentials.find(c=>c.playerId===f.buyer)!,other=session.credentials.find(c=>c.playerId===f.saboteur)!;
      owner=new NetworkPlayer(address,session.gameId,c.playerId,c.token);opponent=new NetworkPlayer(address,session.gameId,other.playerId,other.token);await owner.ready();await opponent.ready();
      const v=(await h.view(session.gameId,c.playerId))!;await until(()=>owner!.view.gameVersion>=v.gameVersion);
      const e:CommandEnvelope={gameId:session.gameId,playerId:c.playerId,commandId:"repair141-network",expectedGameVersion:owner.view.gameVersion,command:{type:"REPAIR_SABOTAGE",payload:{stackId:f.stackId}}};
      const coins=owner.view.own!.resources!.coins!;owner.ignoredId=e.commandId;owner.socket.send(JSON.stringify(e));
      expect((await owner.receipt(e.commandId)).ok).toBe(true);await owner.close();
      owner=new NetworkPlayer(address,session.gameId,c.playerId,c.token);await owner.ready();expect(owner.view.ownStacks![0]!.sabotaged).toBe(false);
      owner.socket.send(JSON.stringify(e));expect(await owner.receipt(e.commandId)).toMatchObject({ok:true,duplicate:true});
      const after=(await h.testing!.snapshot(session.gameId))!;expect(after.players[c.playerId]!.resources.coins).toBe(coins-1);
      expect(after.players[c.playerId]!.stacks[0]!.cardInstanceIds).toEqual(f.game.players[c.playerId]!.stacks[0]!.cardInstanceIds);
      const enemy=(await h.view(session.gameId,other.playerId))!;expect(enemy.ownStacks!.some(s=>s.id===f.stackId)).toBe(false);expect(enemy.players.every(p=>!("private" in p)&&!("stacks" in p)&&!("resources" in p))).toBe(true);
    }finally{await owner?.close();await opponent?.close();await h.close();}expect(clock.tasks.size).toBe(0);
  },20000);
  it("141B programs all seven military actions on real sockets, reveals once and replays a lost receipt",async()=>{
    const h=await createIsolatedServer({ANT_ISOLATED:"1"},schedulerEntropy());const clients:NetworkPlayer[]=[];let n=0;
    try{
      const session=await h.createGame("isolated-browser-military141-network"),address=await h.listen();
      for(const c of session.credentials){const p=new NetworkPlayer(address,session.gameId,c.playerId,c.token);clients.push(p);await p.ready();}
      const send=async(p:NetworkPlayer,command:ClientCommand)=>{
        const v=(await h.view(session.gameId,p.playerId))!;await until(()=>p.view.gameVersion>=v.gameVersion);
        const e={gameId:session.gameId,playerId:p.playerId,commandId:`military141-${++n}`,expectedGameVersion:p.view.gameVersion,command};
        p.socket.send(JSON.stringify(e));const r=await p.receipt(e.commandId);expect(r.ok).toBe(true);return e;
      };
      for(const p of clients){const offers=p.view.own!.missionDraft.offered;const pair=admissibleMissionPairs(offers.map(m=>m.id),MISSIONS_V1)[0]!;await send(p,{type:"SELECT_MISSIONS",payload:{missionIds:pair}});}
      for(const p of clients)await send(p,{type:"PASS_PREPARATION",payload:{}});
      while((await h.view(session.gameId,clients[0]!.playerId))!.phase==="MARKET"){
        const v=(await h.view(session.gameId,clients[0]!.playerId))!;await send(clients.find(p=>p.playerId===v.market!.activePlayerId)!,{type:"PASS_MARKET",payload:{}});
      }
      const actions=["ATTACK","DEFENSE","JAMMER","INTEL_FORCE","INTEL_ROLE","INTEL_ARMY","EXERCISE"];
      let original:CommandEnvelope|undefined;
      for(let i=0;i<7;i++){
        const p=clients[i]!,action=actions[i]!,targeted=action==="ATTACK"||action.startsWith("INTEL_");
        const e=await send(p,{type:"PROGRAM_MILITARY",payload:{actionType:action,...(targeted?{targetPlayerId:clients[8]!.playerId}:{})}});if(i===0)original=e;
        const v=(await h.view(session.gameId,p.playerId))!;
        expect(v.own!.military).toMatchObject({locked:true,action:{type:action,status:"PROGRAMMED"}});
        expect(v.own!.resources!.energy).toBe(3); // engagement, not reveal debit
        const other=(await h.view(session.gameId,clients[8]!.playerId))!;expect(other.own!.military.locked).toBe(false);
        expect(other.players.every(p=>!("private" in p)&&!("military" in p))).toBe(true);
      }
      await clients[0]!.close();const c=session.credentials[0]!;
      clients[0]=new NetworkPlayer(address,session.gameId,c.playerId,c.token);await clients[0]!.ready();
      expect(clients[0]!.view.own!.military.action!.type).toBe("ATTACK");
      clients[0]!.socket.send(JSON.stringify(original));expect(await clients[0]!.receipt(original!.commandId)).toMatchObject({ok:true,duplicate:true});
      await send(clients[7]!,{type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}});await send(clients[8]!,{type:"PROGRAM_MILITARY",payload:{actionType:"DEFENSE"}});
      for(let i=0;i<7;i++){const v=(await h.view(session.gameId,clients[i]!.playerId))!;expect(v.phase).toBe("ACCUSATION_WINDOW");expect(v.own!.military.action!.status).toBe("REVEALED");expect(v.own!.resources!.energy).toBe(3-v.own!.military.action!.energyCost);}
    }finally{await Promise.all(clients.map(p=>p.close()));await h.close();}
  },20000);
  it("139.C retains a physical sabotage through a full unsold round, reconnects and buys once with surcharge",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});
    const clients=new Map<string,NetworkPlayer>();let sequence=0;
    try{
      const f=sabotageFixture();f.game.id="isolated-browser-sabotage139c-network";
      // Restore a fictitious pre-deadline snapshot; no retroactive timer or real saved game.
      const restored=await h.testing!.restore(JSON.parse(JSON.stringify(f.game))),address=await h.listen();
      for(const c of restored.credentials){const p=new NetworkPlayer(address,restored.gameId,c.playerId,c.token);clients.set(c.playerId,p);await p.ready();}
      const send=async(id:string,command:ClientCommand)=>{
        const p=clients.get(id)!,view=(await h.view(restored.gameId,id))!;
        await until(()=>p.view.gameVersion>=view.gameVersion);
        const e={gameId:restored.gameId,playerId:id,expectedGameVersion:p.view.gameVersion,commandId:`s139c-net-${++sequence}`,command};
        p.socket.send(JSON.stringify(e));expect((await p.receipt(e.commandId)).ok).toBe(true);return e;
      };
      await send(f.saboteur,{type:"SABOTEUR_MARKET_CARD",payload:{cardInstanceId:f.cardId}});
      for(const id of clients.keys())await send(id,{type:"PASS_PREPARATION",payload:{}});
      while((await h.view(restored.gameId,f.buyer))!.phase==="MARKET"){
        const view=(await h.view(restored.gameId,f.buyer))!;await send(view.market!.activePlayerId!,{type:"PASS_MARKET",payload:{}});
      }
      for(const id of clients.keys())await send(id,{type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}});
      for(const id of clients.keys())await send(id,{type:"PASS_ACCUSATION",payload:{}});
      if((await h.view(restored.gameId,f.buyer))!.phase==="ACCUSATION_WINDOW")await send(f.strategist,{type:"STRATEGIST_PASS",payload:{}});
      const round2=(await h.testing!.snapshot(restored.gameId))!;
      expect(round2).toMatchObject({round:2,phase:"PREPARATION"});expect(round2.market.cardSabotages[f.cardId]).toEqual({sourcePlayerId:f.saboteur});
      const c=restored.credentials.find(c=>c.playerId===f.saboteur)!;await clients.get(c.playerId)!.close();
      const reconnected=new NetworkPlayer(address,restored.gameId,c.playerId,c.token);clients.set(c.playerId,reconnected);await reconnected.ready();
      expect(reconnected.view.own!.marketPowers!.programming[0]).toMatchObject({round:1,result:null,status:"PROGRAMMED"});
      for(const id of clients.keys())await send(id,{type:"PASS_PREPARATION",payload:{}});
      while((await h.view(restored.gameId,f.buyer))!.market!.activePlayerId!==f.buyer){
        const v=(await h.view(restored.gameId,f.buyer))!;await send(v.market!.activePlayerId!,{type:"PASS_MARKET",payload:{}});
      }
      const before=(await h.view(restored.gameId,f.buyer))!;
      expect(before.market!.rows[0]!.slots[0]).toMatchObject({instanceId:f.cardId,cost:3});
      const e=await send(f.buyer,{type:"PURCHASE_MARKET",payload:{tier:"COMPONENT",slotIndex:0,prerequisiteStackIds:[]}});
      const after=(await h.testing!.snapshot(restored.gameId))!;
      expect(after.players[f.buyer]!.resources.coins).toBe(before.own!.resources!.coins!-3);
      expect(after.market.cardSabotages[f.cardId]).toBeUndefined();
      expect((await h.view(restored.gameId,f.saboteur))!.own!.marketPowers!.history.entries[0]!.result).toMatchObject({round:2,status:"APPLIED",reason:"PURCHASE"});
      const buyer=clients.get(f.buyer)!,count=buyer.receipts.length;buyer.socket.send(JSON.stringify(e));
      expect(await buyer.receipt(e.commandId,count)).toMatchObject({ok:true,duplicate:true});
      expect(await h.testing!.snapshot(restored.gameId)).toEqual(after);
      for(const [id,p] of clients)for(const frame of p.messages){const v=frame.type==="COMMAND_RESULT"?frame.result.view:frame.view;if(!v)continue;
        expect(v.market).not.toHaveProperty("cardSabotages");
        if(id!==f.saboteur)expect(JSON.stringify(v.own?.marketPowers??{})).not.toContain(f.cardId);
      }
    }finally{await Promise.all([...clients.values()].map(p=>p.close()));await h.close();}
    expect(clock.tasks.size).toBe(0);
  },20000);
  it("buys, constructs, passes and recovers identical envelopes after reconnect without duplicate effects",async()=>{
    const crypto=await vi.importActual<{randomUUID():string;randomBytes(size:number):{toString(encoding:string):string}}>("node:crypto");
    const gameId=`isolated-browser-functional128-${crypto.randomUUID()}`;
    const h=await createIsolatedServer({ANT_ISOLATED:"1",ANT_ISOLATED_CATALOGUE:"official"},{
      seed:usefulSeed,token:()=>crypto.randomBytes(24).toString("hex")
    });
    const clients=new Map<string,NetworkPlayer>();let sequence=0;let address="";
    try{
      expect(h.config.storage).toBe("memory");expect(h.config.createGame).toBe(false);
      const created=await h.createGame(gameId);expect(created.credentials).toHaveLength(9);
      address=await h.listen();expect(new URL(address).port).toBe("3102");
      for(const credential of created.credentials){
        const client=new NetworkPlayer(address,gameId,credential.playerId,credential.token);
        clients.set(credential.playerId,client);await client.ready();
      }
      // Synchronization barrier reads only this harness's individual projection.
      // All tested commands and acknowledgements still travel over real TCP/WS.
      const sync=async(p:NetworkPlayer)=>{
        const projected=await h.view(gameId,p.playerId);
        await until(()=>!!projected&&p.view.gameVersion>=projected.gameVersion);
      };
      const execute=async(p:NetworkPlayer,command:ClientCommand)=>{
        await sync(p);const envelope=makeEnvelope(p.state,`network128-${++sequence}`,command);
        p.socket.send(JSON.stringify(envelope));const result=await p.receipt(envelope.commandId);
        expect(result.ok,result.ok?"accepted":result.message).toBe(true);
        await sync(p);return result;
      };
      let first=clients.get("player-1")!;
      expect(first.view).toMatchObject({gameId,phase:"MISSION_DRAFT"});
      for(const p of clients.values()){
        const offers=p.view.own!.missionDraft.offered;
        const personal=offers.filter(m=>m.scope!=="COLLECTIVE");
        const selected=personal.length>=2?personal.slice(0,2):[personal[0]!,offers.find(m=>m.id!==personal[0]!.id)!];
        await execute(p,{type:"SELECT_MISSIONS",payload:{missionIds:selected.map(m=>m.id)}});
      }
      await sync(first);expect(first.view).toMatchObject({phase:"PREPARATION",round:1});
      const openMarket=async()=>{
        for(const p of clients.values())await execute(p,{type:"PASS_PREPARATION",payload:{}});
        await sync(first);expect(first.view.phase).toBe("MARKET");
      };
      await openMarket();
      let buyer=clients.get(first.view.market!.activePlayerId!)!;
      // No Mechanic purchase or bypass is part of this scenario.
      if(buyer.view.own!.roleId==="MECHANIC"){
        await execute(buyer,{type:"PASS_MARKET",payload:{}});await sync(first);
        buyer=clients.get(first.view.market!.activePlayerId!)!;
      }
      await sync(buyer);expect(buyer.view.own!.roleId).not.toBe("MECHANIC");
      if(first===buyer){first=[...clients.values()].find(p=>p!==buyer)!;await sync(first);}
      expect(buyer.view.market!.rows.map(r=>r.slots.length)).toEqual([7,6,0,0]);
      expect(buyer.view.own!.resources?.coins).toEqual(expect.any(Number));
      expect(buyer.view.own!.resources?.energy).toEqual(expect.any(Number));
      expect(visibleMarketCards(buyer.view).every(x=>x.card.recipe!==undefined)).toBe(true);
      const army=buyer.view.own!.armyId;
      let componentPM=0;let ingredientId="";let oldStackId="";

      const purchaseAndRecover=async(round:1|2)=>{
        await sync(buyer);const before=buyer.view;
        const candidate=visibleMarketCards(before).find(({card})=>
          card.tier===(round===1?"COMPONENT":"WEAPON")&&card.families.includes(army)&&
          (round===1||card.recipe?.branches.some(b=>b.requirements.length===1&&b.requirements[0]!.kind==="ACTIVE_CARD"&&b.requirements[0]!.tier==="COMPONENT"&&b.requirements[0]!.family===army))
        );
        expect(candidate).toBeDefined();const {card,selection}=candidate!;
        expect(CANONICAL_MARKET_CATALOGUE.find(d=>d.id===card.definitionId)?.name).toBe(card.name);
        if(round===2){
          // A real authoritative refusal, before submitting the valid ingredient.
          const invalid=makeEnvelope(buyer.state,`network128-${++sequence}`,{type:"PURCHASE_MARKET",payload:{tier:"WEAPON",slotIndex:selection.slotIndex,prerequisiteStackIds:[]}});
          buyer.socket.send(JSON.stringify(invalid));const refused=await buyer.receipt(invalid.commandId);
          expect(refused).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message:"INVALID_RECIPE"});
          await sync(buyer);
          expect(buyer.view.gameVersion).toBe(before.gameVersion);
          expect(buyer.view.own!.resources).toEqual(before.own!.resources);
          expect(buyer.view.ownStacks).toEqual(before.ownStacks);
          expect(buyer.view.market).toEqual(before.market);
        }
        let draft=chooseMarketCard(emptyMarketDraft(before,buyer.playerId),before,buyer.playerId,selection);
        if(round===2)draft=toggleMarketStack(draft,before,buyer.playerId,oldStackId);
        const command=purchaseMarketCommand(before,buyer.playerId,draft);
        expect(command?.type).toBe("PURCHASE_MARKET");
        expect(command!.payload).not.toHaveProperty("mechanicBypassRequirementIndex");
        const recovery=new CommandRecovery();recovery.bindSession(`${gameId}/${buyer.playerId}`);
        const id=`network128-${++sequence}`;buyer.ignoredId=id;
        const envelope=sendRecoverableCommand(buyer.socket,buyer.state,id,command!,recovery);
        const raw=JSON.stringify(envelope);const lost=await buyer.receipt(id);
        expect(lost.ok).toBe(true);expect(recovery.hasPending()).toBe(true);
        await sync(buyer);const committed=buyer.view;
        expect(committed.own!.resources!.coins).toBe(before.own!.resources!.coins!-card.cost);
        expect(committed.own!.resources!.energy).toBe(before.own!.resources!.energy);
        expect(committed.ownStacks).toHaveLength(1);
        const stack=committed.ownStacks![0]!;
        expect(stack.activeCard.instanceId).toBe(card.instanceId);
        expect(stack.totalPM).toBe(componentPM+card.pm);
        expect(stack.consumedCardCount).toBe(round===1?0:1);
        if(round===1){componentPM=card.pm;ingredientId=card.instanceId;oldStackId=stack.id;}
        else expect(stack.activeCard.instanceId).not.toBe(ingredientId);
        const rowBefore=before.market!.rows.find(r=>r.tier===card.tier)!;
        const rowAfter=committed.market!.rows.find(r=>r.tier===card.tier)!;
        expect(rowAfter.slots[selection.slotIndex]?.instanceId).not.toBe(card.instanceId);
        expect(rowAfter.slots.filter((_,i)=>i!==selection.slotIndex)).toEqual(rowBefore.slots.filter((_,i)=>i!==selection.slotIndex));

        recovery.markUncertain();await buyer.close();
        // The local close event alone does not acknowledge server-side removal.
        // Wait for another real socket to observe the disconnect before opening
        // its replacement; this scenario deliberately excludes overlapping sessions.
        await until(()=>first.view.players.find(p=>p.id===buyer.playerId)?.isConnected===false);
        const credential=created.credentials.find(c=>c.playerId===buyer.playerId)!;
        buyer=new NetworkPlayer(address,gameId,credential.playerId,credential.token);clients.set(buyer.playerId,buyer);
        await buyer.ready();await sync(buyer);
        expect(buyer.messages.some(m=>m.type==="RESYNC_REQUIRED")).toBe(true);
        expect(buyer.view.ownStacks).toEqual(committed.ownStacks);
        const resent:string[]=[];
        const transport={send:(data:string)=>{resent.push(data);buyer.socket.send(data);}};
        expect(recovery.recover(transport,buyer.view,buyer.playerId)).toBe(true);
        expect(recovery.recover(transport,buyer.view,buyer.playerId)).toBe(false);
        expect(resent).toEqual([raw]);
        const duplicate=await buyer.receipt(id);
        expect(duplicate).toMatchObject({ok:true,duplicate:true});
        expect(recovery.settle(duplicate)).toBe(true);await sync(buyer);
        expect(buyer.view.ownStacks).toEqual(committed.ownStacks);
        expect(buyer.view.own!.resources).toEqual(committed.own!.resources);
        expect(buyer.view.own!.score).toEqual(committed.own!.score);
        const version=buyer.view.gameVersion;
        // Deliver the originally ignored ACK late through the real client reducer.
        buyer.state=reduceClient(buyer.state,{type:"SERVER_MESSAGE",message:{type:"COMMAND_RESULT",result:lost}});
        expect(buyer.view.gameVersion).toBe(version);
        expect(recovery.settle(lost)).toBe(false);
        expect(recovery.hasPending()).toBe(false);
      };
      await purchaseAndRecover(1);
      const finishMarket=async()=>{
        await sync(first);
        while(first.view.phase==="MARKET"){
          await execute(clients.get(first.view.market!.activePlayerId!)!,{type:"PASS_MARKET",payload:{}});await sync(first);
        }
        expect(first.view.phase).toBe("MILITARY_PROGRAMMING");
      };
      await finishMarket();
      for(const p of clients.values())await execute(p,{type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}});
      for(const p of clients.values())await execute(p,{type:"PASS_ACCUSATION",payload:{}});
      await sync(first);
      if(first.view.phase==="ACCUSATION_WINDOW"){
        const strategist=[...clients.values()].find(p=>p.view.own!.roleId==="STRATEGIST")!;
        await execute(strategist,{type:"STRATEGIST_PASS",payload:{}});
      }
      await sync(first);expect(first.view).toMatchObject({round:2,phase:"PREPARATION"});
      await openMarket();await sync(first);
      while(first.view.market!.activePlayerId!==buyer.playerId){
        await execute(clients.get(first.view.market!.activePlayerId!)!,{type:"PASS_MARKET",payload:{}});await sync(first);
      }
      await purchaseAndRecover(2);await finishMarket();
      for(const p of clients.values()){
        await sync(p);const view=p.view,json=JSON.stringify(view);
        const visibleIds=view.market!.rows.flatMap(r=>r.slots.flatMap(c=>c?[c.instanceId]:[]));
        const ownedIds=view.ownStacks!.map(s=>s.activeCard.instanceId);
        expect(new Set([...visibleIds,...ownedIds]).size).toBe(visibleIds.length+ownedIds.length);
        expect(view.players.every(other=>!("resources" in other)&&!("identity" in other)&&!("private" in other))).toBe(true);
        for(const key of ["deck","seed","definitions","pendingDeliveries"])expect(json).not.toContain(`"${key}"`);
        if(p.playerId!==buyer.playerId)expect(view.ownStacks).toEqual([]);
      }
    }finally{
      await Promise.all([...clients.values()].map(p=>p.close()));await h.close();
    }
    expect(await h.view(gameId,"player-1")).toBeUndefined();
    await expect(fetch(`${address}/health`)).rejects.toThrow();
  },30000);
});

// Kept in the existing 3102 test file: fixed-port network scenarios run
// sequentially, rather than racing another Vitest file for this listener.
describe("135.C B1 — authoritative scheduler over real isolated WebSockets",()=>{
  it("progresses nine rounds with eight disconnected players, reconnects, races a command and finalizes Truth",async()=>{
    const clock=new ControlledClock();
    const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});
    const clients=new Map<string,NetworkPlayer>();let address="";let observer:NetworkPlayer|undefined;
    try{
      const session=await h.createGame("isolated-browser-scheduler-network","official");
      expect(h.schedulerDiagnostics()!.active).toBe(false);
      address=await h.listen();expect(new URL(address).port).toBe("3102");
      expect(h.schedulerDiagnostics()!.active).toBe(true);
      await expect(h.listen()).rejects.toThrow("ISOLATED_SCHEDULER_ALREADY_LISTENING");
      expect((await fetch(`${address}/health`)).ok).toBe(true);
      for(const c of session.credentials){
        const p=new NetworkPlayer(address,session.gameId,c.playerId,c.token);clients.set(c.playerId,p);await p.ready();
      }
      let sequence=0;
      const send=async(p:NetworkPlayer,command:ClientCommand)=>{
        const id=`scheduler-ws-${++sequence}`;
        p.socket.send(JSON.stringify({commandId:id,gameId:session.gameId,playerId:p.playerId,expectedGameVersion:p.view.gameVersion,command}));
        return p.receipt(id);
      };
      for(const p of clients.values()){
        expect((await send(p,{type:"SELECT_MISSIONS",payload:{missionIds:p.view.own!.missionDraft.offered.slice(0,2).map(m=>m.id)}})).ok).toBe(true);
      }
      await h.testing!.idle();
      const prep=(await h.testing!.snapshot(session.gameId))!;
      expect(prep.phase).toBe("PREPARATION");
      observer=clients.get(prep.priorityOrder[0]!)!;
      await Promise.all([...clients.values()].filter(p=>p!==observer).map(p=>p.close()));
      await clock.advance(10000,()=>h.testing!.idle());
      const recorded=(await h.testing!.snapshot(session.gameId))!.deadlines;
      await observer.close();
      const credential=session.credentials.find(c=>c.playerId===observer!.playerId)!;
      observer=new NetworkPlayer(address,session.gameId,credential.playerId,credential.token);clients.set(credential.playerId,observer);await observer.ready();
      expect((await h.testing!.snapshot(session.gameId))!.deadlines).toEqual(recorded);
      await clock.advance(19999,()=>h.testing!.idle());expect((await h.view(session.gameId,observer.playerId))!.phase).toBe("PREPARATION");
      await clock.advance(1,()=>h.testing!.idle());await until(()=>observer!.view.phase==="MARKET");
      const market=(await h.testing!.snapshot(session.gameId))!;
      expect(market.market.activePlayerIndex).toBe(0);
      const [manual]=await Promise.all([send(observer,{type:"PASS_MARKET",payload:{}}),clock.advance(20000,()=>h.testing!.idle())]);
      expect(manual.ok||(!manual.ok&&(manual.code==="VERSION_CONFLICT"||manual.code==="DOMAIN_REJECTED"))).toBe(true);
      await h.testing!.idle();
      const afterRace=(await h.testing!.snapshot(session.gameId))!;
      expect(afterRace.market.activePlayerIndex).toBe(1);
      expect(afterRace.players[observer.playerId]!.stacks.length).toBeLessThanOrEqual(1);
      await clock.advance(8*20000,()=>h.testing!.idle());
      expect((await h.testing!.snapshot(session.gameId))!.phase).toBe("MILITARY_PROGRAMMING");
      await clock.advance(30000,()=>h.testing!.idle());
      const accusation=(await h.testing!.snapshot(session.gameId))!;
      expect(accusation.phase).toBe("ACCUSATION_WINDOW");
      expect(Object.values(accusation.players).every(p=>p.private.military.action!.type==="EXERCISE")).toBe(true);
      const strategist=Object.values(accusation.players).find(p=>p.private.identity!.roleId==="STRATEGIST")!;
      const charges=strategist.private.strategistIntervention.charges;
      await clock.advance(25000,()=>h.testing!.idle());
      const next=(await h.testing!.snapshot(session.gameId))!;
      expect(next).toMatchObject({phase:"PREPARATION",round:2});
      expect(next.players[strategist.id]!.private.strategistIntervention.charges).toBe(charges);
      await clock.advance(4_000_000,()=>h.testing!.idle());await until(()=>observer!.view.phase==="GAME_ENDED");
      const final=(await h.testing!.snapshot(session.gameId))!;
      expect(final.round).toBe(9);expect(Object.values(final.truth.submissions)).toHaveLength(9);
      expect(Object.values(final.truth.submissions).every(s=>s.timedOut&&s.guesses.length===0)).toBe(true);
      expect(h.schedulerDiagnostics()).toMatchObject({timers:0,errors:[]});
      for(const message of observer.messages){
        if(message.type==="COMMAND_RESULT")continue;
        expect(message.view).not.toHaveProperty("deadlines");
        expect(message.view.players.every(p=>!("private" in p)&&!("resources" in p))).toBe(true);
        if(message.view.phase!=="GAME_ENDED")expect(message.view).not.toHaveProperty("debrief");
      }
    }finally{await Promise.all([...clients.values()].map(p=>p.close()));await h.close();}
    expect(clock.tasks.size).toBe(0);await expect(fetch(`${address}/health`)).rejects.toThrow();
  },20000);

  it("139.B starts the draft timer at creation and progresses eight absent players over real WebSockets",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock});let observer:NetworkPlayer|undefined;
    try{
      const session=await h.createGame("isolated-browser-mission139-network");const address=await h.listen();
      const credential=session.credentials[0]!;observer=new NetworkPlayer(address,session.gameId,credential.playerId,credential.token);await observer.ready();
      const initial=(await h.testing!.snapshot(session.gameId))!,window=initial.deadlines!.window!;
      expect(window).toMatchObject({phase:"MISSION_DRAFT",startedAt:1000,expiresAt:91000});
      const pair=admissibleMissionPairs(observer.view.own!.missionDraft.offered.map(m=>m.id),MISSIONS_V1)[0]!;
      observer.socket.send(JSON.stringify({gameId:session.gameId,playerId:credential.playerId,commandId:"manual-draft139-network",expectedGameVersion:observer.view.gameVersion,command:{type:"SELECT_MISSIONS",payload:{missionIds:pair}}}));
      expect((await observer.receipt("manual-draft139-network")).ok).toBe(true);
      await clock.advance(40000,()=>h.testing!.idle());await observer.close();
      observer=new NetworkPlayer(address,session.gameId,credential.playerId,credential.token);await observer.ready();
      expect((await h.testing!.snapshot(session.gameId))!.deadlines!.window).toEqual(window);
      await clock.advance(49999,()=>h.testing!.idle());expect((await h.testing!.snapshot(session.gameId))!.phase).toBe("MISSION_DRAFT");
      await clock.advance(1,()=>h.testing!.idle());await until(()=>observer!.view.phase==="PREPARATION");
      const after=(await h.testing!.snapshot(session.gameId))!;
      expect(after.round).toBe(1);expect(after.deadlines!.window).toMatchObject({phase:"PREPARATION",startedAt:91000,expiresAt:121000});
      expect(Object.values(after.players).filter(p=>p.private.missionDraft.timeoutSelection)).toHaveLength(8);
      expect(after.players[credential.playerId]!.private.missionDraft).not.toHaveProperty("timeoutSelection");
      expect(after.players[credential.playerId]!.private.missionDraft.selectedMissionIds).toEqual(pair);
      for(const frame of observer.messages){const view=frame.type==="COMMAND_RESULT"?frame.result.view:frame.view;if(!view)continue;
        for(const key of ["timeoutSelection","draw","windowId","deadlines"])expect(JSON.stringify(view)).not.toContain('"'+key+'"');
        expect(view.players.every(p=>!("private" in p))).toBe(true);
      }
      expect(h.schedulerDiagnostics()!.errors).toEqual([]);
    }finally{await observer?.close();await h.close();}expect(clock.tasks.size).toBe(0);
  },20000);

  it("starts the dedicated child process with explicit isolation, then stops it by its existing IPC shutdown",async()=>{
    const process=await vi.importActual<{execPath:string;env:Record<string,string|undefined>;cwd():string}>("node:process");
    type Child={send(message:unknown):void;kill():void;stdout:{on(event:string,fn:(data:unknown)=>void):void};stderr:{on(event:string,fn:(data:unknown)=>void):void};on(event:string,fn:(value:unknown)=>void):void;once(event:string,fn:(value:unknown)=>void):void;exitCode:number|null};
    const cp=await vi.importActual<{fork(path:string,args:string[],options:unknown):Child}>("node:child_process");
    const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith("PG")&&!key.startsWith("ANT_")&&key!=="DATABASE_URL"));
    const child=cp.fork("scripts/isolated-server.mjs",[],{cwd:process.cwd(),execPath:process.execPath,execArgv:["--import","tsx"],env:{...safeEnv,...schedulerEnv,ANT_ISOLATED_CREATE_GAME:"0"},stdio:["ignore","pipe","pipe","ipc"],windowsHide:true});
    child.stdout.on("data",()=>{});child.stderr.on("data",()=>{}); // Never forward launcher output.
    let exited=false;
    const exit=new Promise<void>(resolve=>child.once("exit",()=>{exited=true;resolve();}));
    try{
      await new Promise<void>((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error("ISOLATED_CHILD_START_TIMEOUT")),10000);
        child.on("message",message=>{if((message as {type?:string})?.type==="ANT_ISOLATED_READY"){clearTimeout(timer);resolve();}});
        child.once("exit",()=>{clearTimeout(timer);reject(new Error("ISOLATED_CHILD_START_REFUSED"));});
        child.once("error",()=>{clearTimeout(timer);reject(new Error("ISOLATED_CHILD_START_FAILED"));});
      });
      expect((await fetch("http://127.0.0.1:3102/health")).ok).toBe(true);
      child.send({type:"ANT_ISOLATED_STOP"});
      await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error("ISOLATED_CHILD_STOP_TIMEOUT")),5000);void exit.then(()=>{clearTimeout(timer);resolve();});});
      expect(child.exitCode).toBe(0);await expect(fetch("http://127.0.0.1:3102/health")).rejects.toThrow();
    }finally{if(!exited){child.kill();await exit;}}
  },20000);
});
