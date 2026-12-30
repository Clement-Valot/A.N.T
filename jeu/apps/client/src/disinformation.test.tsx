import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {WorldContext} from "./world";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {disinformationFixture} from "../../server/src/disinformation141.fixture";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION} from "../../../packages/game-data/src/index";
import type {GameView} from "../../../packages/protocol/src/index";
import {DisinformationPanel} from "./DisinformationPanel";
import {disinformationCommand,disinformationError} from "./disinformation";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
const view=()=>core.projectGameView(disinformationFixture(),"player-1");
const render=(v:GameView,pending=false,connected=true)=>renderToStaticMarkup(<DisinformationPanel view={v} playerId="player-1" pending={pending} connected={connected} message="" onSubmit={()=>{}}/>);
const open=(id:string,node:React.ReactNode)=>renderToStaticMarkup(<WorldContext.Provider value={{board:{},setPicking:()=>{},power:id,setPower:()=>{}}}>{node}</WorldContext.Provider>);
describe("141J adverse UI uses own authoritative capability",()=>{
 it("offers other players and type, never an identity guess, and requires confirmation",()=>{
  const v=view(),html=open("disinformation-heading",<DisinformationPanel view={v} playerId="player-1" pending={false} connected message="" onSubmit={()=>{}}/>);expect(html).toContain("Touchez votre cible sur la carte");expect(html).toContain('name="disinformation-type"');expect(html).not.toContain('disinformation-value');expect(html).toMatch(/disabled=""[^>]*>Confirmer la désinformation/);expect(render(v)).not.toContain("Confirmer la désinformation");
  expect(disinformationCommand(v,"player-1","player-2","ARMY")).toEqual({type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType:"ARMY"}});expect(disinformationCommand(v,"player-1","player-2","ROLE")!.type).toBe("DOUBLE_AGENT_DISINFORMATION");
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION])("keeps %s UI unchanged and never silently sends the new contract",version=>{
  const g={...disinformationFixture(),rulesetVersion:version},v=core.projectGameView(g,"player-1");expect(render(v)).toBe("");expect(disinformationCommand(v,"player-1","player-2","ARMY")).toBeNull();
 });
 it("rejects self, absent target, missing capability, wrong phase and locked preparation",()=>{
  const v=view();for(const target of ["","player-1","other"])expect(disinformationCommand(v,"player-1",target,"ARMY")).toBeNull();
  expect(disinformationCommand({...v,own:null},"player-1","player-2","ARMY")).toBeNull();expect(disinformationCommand({...v,phase:"MARKET"},"player-1","player-2","ARMY")).toBeNull();
  v.own!.preparation.ready=true;expect(disinformationCommand(v,"player-1","player-2","ARMY")).toBeNull();expect(render(v)).toContain("Préparation terminée");
 });
 it("pending and disconnection disable controls without claiming success",()=>{
  const v=view();expect(render(v,true)).toContain('aria-busy="true"');expect(render(v,true)).toContain("disabled");expect(render(v,false,false)).toContain("disabled");expect(render(v,true)).not.toContain("Désinformation prête");
 });
 it("restores target and type but never generated value or consumption; hides other players' programming",()=>{
  const g=core.doubleAgentPrepareDisinformation(disinformationFixture(),"player-1","player-2","ROLE",undefined,()=>0.5),saved=JSON.parse(JSON.stringify(g)),v=core.projectGameView(saved,"player-1"),html=render(v);
  expect(html).toContain("Désinformation prête sur <strong>Fiction 2</strong>");expect(html).toContain("Rôle");expect(html).not.toMatch(/Fausse réponse :/);expect(html).toContain("Déjà utilisé");expect(html).not.toContain("Utiliser");expect(disinformationCommand(v,"player-1","player-3","ARMY")).toBeNull();expect(render(core.projectGameView(saved,"player-2"))).toBe("");
  const next=core.beginRound({...saved,phase:"ROUND_START",round:2});expect(render(core.projectGameView(next,"player-1"))).toContain("Vous avez déjà utilisé ce pouvoir");
 });
 it("retains exact recoverable envelope and blocks a second intention; session change clears it",()=>{
  const v=view(),r=new CommandRecovery(),sent:string[]=[],state={...initialClientState,session:{gameId:v.gameId,playerId:"player-1",sessionToken:""},view:v},c=disinformationCommand(v,"player-1","player-2","ARMY")!;
  sendRecoverableCommand({send:s=>sent.push(s)},state,"adverse-original",c,r);expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},state,"new-id",c,r)).toThrow("RECOVERY_ALREADY_PENDING");
  r.markUncertain();expect(r.recover({send:s=>sent.push(s)},v,"player-1")).toBe(true);expect(sent[1]).toBe(sent[0]);expect(JSON.parse(sent[0]!).command.payload).toEqual({targetPlayerId:"player-2",intelType:"ARMY"});
  r.context({...v,gameId:"another-fiction"},"player-1");expect(r.hasPending()).toBe(false);
 });
 it("explains public refusals without secret values or equality diagnosis",()=>{
  for(const message of ["NO_CHARGES","INVALID_TARGET","INVALID_PHASE","DISINFORMATION_CONTRACT_MISMATCH","VERSION_CONFLICT","DISINFORMATION_MUST_BE_FALSE"]){expect(disinformationError(message)).not.toContain(message);expect(disinformationError(message)).not.toMatch(/NAVAL|SOLDIER|vérité/);}
 });
});
