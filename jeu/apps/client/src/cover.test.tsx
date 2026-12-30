import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {WorldContext} from "./world";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {PERSONAL_COVER_RULESET_VERSION} from "../../../packages/game-data/src/index";
import {domainFixture} from "../../server/src/domains141.fixture";
import {CoverPanel} from "./CoverPanel";
import {coverCommand,coverValues,coverError} from "./cover";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
import type {GameView} from "../../../packages/protocol/src/index";

const view=(generated=true)=>core.projectGameView({...domainFixture(),...(generated?{rulesetVersion:PERSONAL_COVER_RULESET_VERSION}:{})},"player-1");
const render=(v:GameView,pending=false,connected=true)=>renderToStaticMarkup(<CoverPanel view={v} pending={pending} connected={connected} message="" onSubmit={()=>{}}/>);
const open=(id:string,node:React.ReactNode)=>renderToStaticMarkup(<WorldContext.Provider value={{board:{},view:null,playerId:"",power:id,setPower:()=>{}}}>{node}</WorldContext.Provider>);
const opened=(v:GameView)=>open("cover-heading",<CoverPanel view={v} pending={false} connected message="" onSubmit={()=>{}}/>);
describe("141I personal cover UI",()=>{
 it("new policy offers type only, explains hidden value and requires confirmation",()=>{
  const v=view(),html=opened(v);expect(html).toContain('name="cover-type"');expect(html).not.toContain('name="cover-value"');expect(html).toContain("Vous ne saurez pas quelle fausse réponse est donnée");expect(html).toContain("Confirmer la couverture");expect(render(v)).not.toContain("Confirmer la couverture");
  expect(coverCommand(v,"ARMY")).toEqual({type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY"}});expect(coverCommand(v,"ROLE")).toEqual({type:"DOUBLE_AGENT_COVER",payload:{intelType:"ROLE"}});
 });
 it("legacy and missing policy preserve manual false value selection",()=>{
  const v=view(false);expect(opened(v)).toContain('name="cover-value"');expect(coverCommand(v,"ARMY")).toBeNull();expect(coverCommand(v,"ARMY","AIR")).toBeNull();expect(coverCommand(v,"ROLE","DOUBLE_AGENT")).toBeNull();
  expect(coverCommand(v,"ARMY","NAVAL")).toEqual({type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY",value:"NAVAL"}});delete v.own!.preparation.doubleAgentCover!.policy;expect(opened(v)).toContain('name="cover-value"');expect(coverValues(v,"ARMY")).toEqual(["NAVAL","LAND"]);
 });
 it("pending, disconnected and completed preparation prevent a new send",()=>{
  const v=view();expect(render(v,true)).toContain('aria-busy="true"');expect(render(v,true)).toContain("disabled");expect(render(v,false,false)).toContain("disabled");
  v.own!.preparation.ready=true;expect(coverCommand(v,"ARMY")).toBeNull();expect(render(v)).toContain("Préparation terminée");
  expect(coverCommand({...view(),phase:"MARKET"},"ARMY")).toBeNull();expect(coverCommand({...view(),own:null},"ARMY")).toBeNull();
 });
 it("authoritative accepted/reconnected cover displays lock, charges and consumption without generated value",()=>{
  const g={...domainFixture(),rulesetVersion:PERSONAL_COVER_RULESET_VERSION},after=core.doubleAgentPrepareCover(g,"player-1","ROLE",undefined,()=>0.5),restored=JSON.parse(JSON.stringify(after));
  const v=core.projectGameView(restored,"player-1"),html=render(v);expect(html).toContain("Couverture prête : <strong>Rôle</strong>");expect(html).not.toContain("Fausse réponse :");expect(html).toContain("Encore 1 fois");expect(html).not.toContain("Utiliser");expect(coverCommand(v,"ROLE")).toBeNull();
  expect(render(core.projectGameView(restored,"player-2"))).toBe("");
  expect(render(core.projectGameView(core.doubleAgentPrepareCover(domainFixture(),"player-1","ROLE","SPY"),"player-1"))).toContain("Fausse réponse : Espion");
 });
 it("existing recovery retains exact type-only envelope and blocks duplicate intentions across reconnect",()=>{
  const v=view(),r=new CommandRecovery(),sent:string[]=[],state={...initialClientState,session:{gameId:v.gameId,playerId:"player-1",sessionToken:""},view:v};
  sendRecoverableCommand({send:s=>sent.push(s)},state,"cover-original",coverCommand(v,"ARMY")!,r);
  expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},state,"other-id",coverCommand(v,"ARMY")!,r)).toThrow("RECOVERY_ALREADY_PENDING");
  r.markUncertain();r.context(v,"player-1");expect(r.recover({send:s=>sent.push(s)},v,"player-1")).toBe(true);expect(sent[1]).toBe(sent[0]);
  expect(JSON.parse(sent[0]!).command.payload).toEqual({intelType:"ARMY"});
 });
 it("safe rejection labels disclose no generated identity or adverse truth",()=>{
  for(const m of ["COVER_CONTRACT_MISMATCH","NO_CHARGES","INVALID_PHASE","ABILITY_ALREADY_USED_THIS_ROUND","COVER_MUST_BE_FALSE","VERSION_CONFLICT","unexpected"]){expect(coverError(m)).not.toContain(m);expect(coverError(m)).not.toMatch(/NAVAL|SPY|LAND/);}
 });
});
