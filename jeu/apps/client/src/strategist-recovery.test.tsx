import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {strategistFixture,strategistId as id,strategistAttacker as attacker} from "../../server/src/strategist141.fixture";
import {AccusationCommandGuard,isStrategistCommand,type WindowCommand} from "./accusation";
import {AccusationPanel} from "./AccusationPanel";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
const pass:WindowCommand={type:"STRATEGIST_PASS",payload:{}},intervene:WindowCommand={type:"STRATEGIST_INTERVENE",payload:{attackerId:attacker}};
const view=()=>core.projectGameView(strategistFixture(),id);
describe("141W intervention client",()=>{
 it.each([pass,intervene])("keeps original %s envelope and blocks double claim",command=>{
  const v=view(),r=new CommandRecovery(),guard=new AccusationCommandGuard(),sent:string[]=[];r.bindSession("fiction");expect(isStrategistCommand(command)).toBe(true);expect(guard.claim(v,id,"original",command)).toBe(true);
  const state={...initialClientState,session:{gameId:v.gameId,playerId:id,sessionToken:"technical"},view:v};sendRecoverableCommand({send:s=>sent.push(s)},state,"original",command,r);
  expect(guard.claim(v,id,"other",command)).toBe(false);expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},state,"other",command,r)).toThrow("RECOVERY_ALREADY_PENDING");
  guard.reset();r.markUncertain();expect(r.recover({send:s=>sent.push(s)},v,id)).toBe(true);expect(sent[1]).toBe(sent[0]);
 });
 it.each(["phase","round","player","game","responded"])("retires only the UI lock for %s",kind=>{
  const v=view(),g=new AccusationCommandGuard();g.claim(v,id,"original",intervene);
  if(kind==="phase")v.phase="PREPARATION";if(kind==="round")v.round++;if(kind==="game")v.gameId="other";if(kind==="responded")v.own!.strategistIntervention!.respondedThisRound=true;
  expect(g.observeStrategist(v,kind==="player"?"player-3":id)).toBe(true);expect(g.settle("original",true)).toBe(false);
 });
 it("leaves the independent accusation pending intact",()=>{const v=view(),g=new AccusationCommandGuard(),c:WindowCommand={type:"PASS_ACCUSATION",payload:{}};expect(isStrategistCommand(c)).toBe(false);g.claim(v,id,"accusation",c);v.phase="PREPARATION";expect(g.observeStrategist(v,id)).toBe(false);expect(g.settle("accusation",true)).toBe(true);});
 it.each([false,true])("restores responded intervention=%s with private charges and no counterfactual",used=>{
  const base=strategistFixture(),g=used?core.strategistIntervene(base,id,attacker):core.strategistPassIntervention(base,id),v=core.projectGameView(JSON.parse(JSON.stringify(g)),id);
  const h=renderToStaticMarkup(<AccusationPanel view={v} playerId={id} connected pending={false} error="" canSend={()=>false} onSubmit={()=>{}}/>);
  expect(h).toContain(used?"Réponse verrouillée : intervention":"Réponse verrouillée : passage");expect(h).toContain(`Charges restantes : ${used?0:1}`);expect(h).not.toContain('id="strategist-attack"');expect(JSON.stringify(v)).not.toMatch(/strategistChangedWin|breakdown|attackerSnapshot/);
 });
 it("uses the exact attacker selection ID and does not expose the list to other roles",()=>{
  const v=view(),g=new AccusationCommandGuard();expect(v.own!.strategistIntervention!.eligibleAttacks).toEqual([{attackerId:attacker,targetPlayerId:"player-2"}]);
  expect(g.canSend(v,id,intervene)).toBe(true);expect(g.canSend(v,id,{type:"STRATEGIST_INTERVENE",payload:{attackerId:"combat:1:player-1"}})).toBe(false);
  expect(core.projectGameView(strategistFixture(),attacker).own).not.toHaveProperty("strategistIntervention");
 });
 it("preserves a failed send through phase exit until terminal ACK",()=>{const v=view(),r=new CommandRecovery();r.bindSession("fiction");expect(()=>sendRecoverableCommand({send:()=>{throw Error("lost");}},{...initialClientState,session:{gameId:v.gameId,playerId:id,sessionToken:"technical"},view:v},"original",pass,r)).toThrow("lost");v.phase="PREPARATION";const sent:string[]=[];expect(r.recover({send:s=>sent.push(s)},v,id)).toBe(true);expect(JSON.parse(sent[0]!).commandId).toBe("original");r.bindSession("other");expect(r.hasPending()).toBe(false);});
});
