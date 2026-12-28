import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "../../server/src/general141.fixture";
import {GeneralOrderPanel} from "./GeneralOrderPanel";
import {generalOrderCommand,generalOrderError} from "./general-order";
import {RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
import type {GameView} from "../../../packages/protocol/src/index";
const render=(view:GameView,pending=false,connected=true)=>renderToStaticMarkup(<GeneralOrderPanel view={view} pending={pending} connected={connected} message="" onSubmit={()=>{}}/>);
describe("141L General React",()=>{
 it("offers four orders, confirmation and own counter; no artificial charges or target",()=>{
  const v=core.projectGameView(generalFixture(),"player-1"),html=render(v);expect(html).toContain('id="general-order"');expect(html).toContain("Vérifier l’ordre");expect(html).not.toContain("Confirmer l’ordre");expect(html).toContain("Vos Commandements : 0");expect(html).toContain("aucune action n’est interdite");
  for(const order of ["ATTACK","DEFENSE","INTEL","EXERCISE"] as const)expect(generalOrderCommand(v,order)).toEqual({type:"GENERAL_ORDER",payload:{order}});
 });
 it("shows public order to observer but never General controls, identity or points",()=>{
  const g=generalFixture();g.players["player-1"]!.private.role.generalCommandPoints=5;const v=core.projectGameView(core.generalIssueOrder(g,"player-1","INTEL"),"player-9"),html=render(v);
  expect(html).toContain("Renseignement");expect(html).toContain("Vos Commandements : 0");expect(html).not.toContain("Fiction 1");expect(html).not.toContain("Commandements : 5");expect(html).not.toContain('id="general-order"');expect(generalOrderCommand(v,"ATTACK")).toBeNull();
 });
 it("pending, disconnected and ready disable programming; server lock restores after refresh",()=>{
  let g=generalFixture();const v=core.projectGameView(g,"player-1");expect(render(v,true)).toContain('aria-busy="true"');expect(render(v,true)).toContain("disabled");expect(render(v,false,false)).toContain("disabled");
  g=core.generalIssueOrder(g,"player-1","DEFENSE");const restored=JSON.parse(JSON.stringify(g)),fresh=core.projectGameView(restored,"player-1");expect(render(fresh)).toContain("Votre ordre est verrouillé : Défense");expect(render(fresh)).not.toContain('id="general-order"');expect(generalOrderCommand(fresh,"EXERCISE")).toBeNull();
  const ready=core.projectGameView(core.passPreparation(generalFixture(),"player-1"),"player-1");expect(generalOrderCommand(ready,"ATTACK")).toBeNull();expect(render(ready)).toContain("programmation verrouillée");
 });
 it.each([RULESET_VERSION,PERSONAL_COVER_RULESET_VERSION,SERVER_IDENTITIES_RULESET_VERSION])("preserves %s UI without inventing unavailable counts",version=>{
  const v=core.projectGameView({...generalFixture(),rulesetVersion:version},"player-1");expect(render(v)).toBe("");expect(generalOrderCommand(v,"ATTACK")).toBeNull();
 });
 it("distinguishes unknown own counter from zero and never substitutes a public total",()=>{
  const v=core.projectGameView(generalFixture(),"player-9");v.own!.commandPoints=null;expect(render(v)).toContain("Vos Commandements : Indisponibles");
  expect(render({...v,own:null})).not.toContain("Vos Commandements");expect(generalOrderCommand({...v,phase:"MARKET"},"ATTACK")).toBeNull();
 });
 it("existing recovery keeps same ID/payload/version and blocks duplicate intentions",()=>{
  const v=core.projectGameView(generalFixture(),"player-1"),r=new CommandRecovery(),sent:string[]=[],state={...initialClientState,session:{gameId:v.gameId,playerId:"player-1",sessionToken:""},view:v};
  sendRecoverableCommand({send:s=>sent.push(s)},state,"general-original",generalOrderCommand(v,"ATTACK")!,r);expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},state,"second",generalOrderCommand(v,"INTEL")!,r)).toThrow("RECOVERY_ALREADY_PENDING");r.markUncertain();expect(r.recover({send:s=>sent.push(s)},v,"player-1")).toBe(true);expect(sent[1]).toBe(sent[0]);
  r.context({...v,gameId:"other-fiction"},"player-1");expect(r.hasPending()).toBe(false);
 });
 it("public refusal labels contain no secret role or ally result",()=>{
  for(const code of ["ABILITY_ALREADY_USED_THIS_ROUND","INVALID_PHASE","VERSION_CONFLICT","ROLE_NOT_ALLOWED"]){expect(generalOrderError(code)).not.toContain(code);expect(generalOrderError(code)).not.toMatch(/AIR|NAVAL|LAND|Fiction/);}
 });
});
