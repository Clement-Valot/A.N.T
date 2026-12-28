import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import {projectGameView,submitAccusation,passAccusation} from "../../../packages/game-core/src/index";
import {accusationFixture} from "../../server/src/accusation141.fixture";
import {AccusationCommandGuard,isAccusationCommand,accusationError,type WindowCommand} from "./accusation";
import {AccusationPanel} from "./AccusationPanel";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
const actor="player-1";
const pass:WindowCommand={type:"PASS_ACCUSATION",payload:{}};
const accuse:WindowCommand={type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"player-3",accusationType:"BOTH",armyId:"NAVAL",roleId:"SPY"}};
const view=()=>projectGameView(accusationFixture(),actor);
describe("141V accusation recovery",()=>{
 it.each([pass,accuse])("captures exact %s intent before sending, blocks duplicate and recovers unchanged",command=>{
  const v=view(),r=new CommandRecovery(),guard=new AccusationCommandGuard(),sent:string[]=[];r.bindSession("fixture");
  const state={...initialClientState,session:{gameId:v.gameId,playerId:actor,sessionToken:"technical"},view:v};
  expect(isAccusationCommand(command)).toBe(true);expect(guard.claim(v,actor,"original",command)).toBe(true);
  sendRecoverableCommand({send:s=>sent.push(s)},state,"original",command,r);expect(guard.claim(v,actor,"other",command)).toBe(false);
  expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},state,"other",command,r)).toThrow("RECOVERY_ALREADY_PENDING");
  r.markUncertain();guard.reset();expect(r.recover({send:s=>sent.push(s)},v,actor)).toBe(true);expect(sent[1]).toBe(sent[0]);
 });
 it("keeps envelope when authoritative lock retires only the UI guard",()=>{
  const g=accusationFixture(),v=projectGameView(g,actor),r=new CommandRecovery(),guard=new AccusationCommandGuard();r.bindSession("fixture");guard.claim(v,actor,"original",accuse);
  sendRecoverableCommand({send:()=>{}},{...initialClientState,session:{gameId:g.id,playerId:actor,sessionToken:"technical"},view:v},"original",accuse,r);
  const accepted=projectGameView(submitAccusation(g,actor,"player-3","ARMY_AND_ROLE",{armyId:"NAVAL",roleId:"SPY"}),actor);
  expect(guard.observeAccusation(accepted,actor)).toBe(true);expect(guard.canSend(accepted,actor,pass)).toBe(false);expect(r.hasPending()).toBe(true);
  expect(r.settle({commandId:"original",ok:true,gameVersion:accepted.gameVersion,view:accepted})).toBe(true);expect(r.hasPending()).toBe(false);
 });
 it.each(["phase","round","player","game"])("retires obsolete UI pending on %s without discarding intent",kind=>{
  const v=view(),guard=new AccusationCommandGuard();guard.claim(v,actor,"old",pass);
  if(kind==="phase")v.phase="PREPARATION";if(kind==="round")v.round++;if(kind==="game")v.gameId="other";
  expect(guard.observeAccusation(v,kind==="player"?"player-3":actor)).toBe(true);
  const next=view();next.round++;expect(guard.canSend(next,actor,pass)).toBe(true);
 });
 it("does not retire or recover a Strategist intervention in this lot",()=>{
  const v=projectGameView(accusationFixture(),"player-5"),g=new AccusationCommandGuard(),c:WindowCommand={type:"STRATEGIST_PASS",payload:{}};
  expect(isAccusationCommand(c)).toBe(false);expect(g.claim(v,"player-5","strategy",c)).toBe(true);v.phase="PREPARATION";
  expect(g.observeAccusation(v,"player-5")).toBe(false);expect(g.settle("strategy",true)).toBe(true);
 });
 it("failed send retains identical envelope and refusal without view does not certify it",()=>{
  const v=view(),r=new CommandRecovery();r.bindSession("fixture");expect(()=>sendRecoverableCommand({send:()=>{throw Error("disconnected");}},{...initialClientState,session:{gameId:v.gameId,playerId:actor,sessionToken:"technical"},view:v},"original",accuse,r)).toThrow("disconnected");
  expect(r.isUncertain()).toBe(true);expect(r.settle({commandId:"original",ok:false,code:"DOMAIN_REJECTED",message:"INVALID_TARGET",gameVersion:v.gameVersion})).toBe(false);expect(r.hasPending()).toBe(true);
 });
 it("restores accusation and pass, with missing historical details explicit",()=>{
  const g=accusationFixture();for(const [state,text] of [[submitAccusation(g,actor,"player-3","ARMY",{armyId:"NAVAL"}),"NAVAL"],[passAccusation(g,actor),"passage"]] as const){
   const v=projectGameView(JSON.parse(JSON.stringify(state)),actor),h=renderToStaticMarkup(<AccusationPanel view={v} playerId={actor} connected pending={false} error="" canSend={()=>false} onSubmit={()=>{}}/>);
   expect(h).toContain("Décision verrouillée");expect(h).toContain(text);expect(h).not.toContain('id="accusation-target"');
  }
  const v=view();v.own!.accusation={submitted:true,decision:"ACCUSE"};expect(renderToStaticMarkup(<AccusationPanel view={v} playerId={actor} connected pending={false} error="" canSend={()=>false} onSubmit={()=>{}}/>)).toContain("Détail indisponible");
 });
 it("maps independent refusals without revealing target identity",()=>{for(const code of ["VERSION_CONFLICT","INVALID_TARGET","INVALID_PHASE","INSUFFICIENT_COINS_FOR_PENALTY","ACCUSATION_FINGERPRINT_ALREADY_USED"])expect(accusationError(code)).not.toMatch(/DOUBLE_AGENT|NAVAL|serverValue/);});
});
