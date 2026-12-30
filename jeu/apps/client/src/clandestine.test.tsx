import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {WorldContext} from "./world";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "../../server/src/general141.fixture";
import {SpyClandestinePanel,spyClandestineCommand,spyClandestineError} from "./SpyClandestinePanel";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
const view=()=>core.projectGameView(generalFixture(),"player-2");
const html=(v=view(),pending=false)=>renderToStaticMarkup(<SpyClandestinePanel view={v} playerId="player-2" connected pending={pending} message="" onSubmit={()=>{}}/>);
const open=(id:string,node:React.ReactNode)=>renderToStaticMarkup(<WorldContext.Provider value={{board:{},setPicking:()=>{},power:id,setPower:()=>{}}}>{node}</WorldContext.Provider>);
describe("141Q clandestine client",()=>{
 it.each(["FORCE","ROLE","ARMY"])("uses the existing command for %s",type=>{expect(spyClandestineCommand(view(),"player-2","player-3",type)).toEqual({type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:"player-3",intelType:type}});});
 it.each(["self","missing","type","ready","phase","projection","charge","role","used"])("blocks %s",kind=>{
  const v=view();let t="player-3",type="ARMY";if(kind==="self")t="player-2";if(kind==="missing")t="missing";if(kind==="type")type="UNIVERSAL";if(kind==="ready")v.own!.preparation.ready=true;if(kind==="phase")v.phase="MARKET";if(kind==="projection")delete v.own!.spyClandestine;if(kind==="charge")v.own!.spyClandestine!.canProgram=false;if(kind==="role")v.own!.roleId="SOLDIER";if(kind==="used")v.own!.spyClandestine!.usedTargetPlayerIds=[t];expect(spyClandestineCommand(v,"player-2",t,type)).toBeNull();
 });
 it("shows charges, known cost and requires a selection before confirmation",()=>{const h=html();expect(h).toContain("Encore 2 fois");expect(h).toContain("gratuit");expect(h).toContain("Utiliser");expect(h).not.toContain("Confirmer l’espionnage");const o=open("spy-clandestine-heading",<SpyClandestinePanel view={view()} playerId="player-2" connected pending={false} message="" onSubmit={()=>{}}/>);for(const t of ["FORCE","ROLE","ARMY"])expect(o).toContain(`value="${t}"`);expect(o).toContain("Touchez votre cible sur la carte");expect(o).toMatch(/disabled=""[^>]*>Confirmer l’espionnage/);});
 it("restores accepted programming without pretending the intel was delivered",()=>{const g=core.spyPlanClandestineIntel(generalFixture(),"player-2","player-3","ROLE"),v=core.projectGameView(JSON.parse(JSON.stringify(g)),"player-2");expect(html(v)).toContain("Fiction 3, Rôle");expect(html(v)).toContain("Réponse en fin de manche");expect(html(v)).not.toContain("Utiliser");expect(v.own!.intelNotebook).toEqual([]);});
 it("excludes self and previously accepted targets in a later round",()=>{const v=view();v.own!.spyClandestine!.usedTargetPlayerIds=["player-3"];expect(open("spy-clandestine-heading",<SpyClandestinePanel view={v} playerId="player-2" connected pending={false} message="" onSubmit={()=>{}}/>)).toContain("Déjà espionné : Fiction 3");});
 it("does not invent historical zero charges or target history",()=>{const v=view();v.own!.spyClandestine={chargesRemaining:null,usedTargetPlayerIds:null,programming:null,canProgram:false};expect(html(v)).toContain("Nombre inconnu");expect(html(v)).toContain("Informations indisponibles");delete v.own!.spyClandestine;expect(html(v)).toContain("Informations indisponibles");});
 it("hides the panel from non-Spy and non-preparation views",()=>{const v=view();v.phase="MARKET";expect(html(v)).toBe("");expect(html(core.projectGameView(generalFixture(),"player-3"))).toBe("");});
 it("disables controls during pending and uses safe error messages",()=>{expect(html(view(),true)).toContain('aria-busy="true"');expect(html(view(),true)).toContain("Envoi en cours…");for(const c of ["NO_CHARGES","CLANDESTINE_TARGET_ALREADY_USED","VERSION_CONFLICT","INVALID_PHASE","SECRET"])expect(spyClandestineError(c)).not.toMatch(/NAVAL|DOUBLE_AGENT|resolutionSource/);});
 it("preserves the same envelope and blocks a second intention while uncertain",()=>{const v=view(),r=new CommandRecovery(),sent:string[]=[];r.bindSession("fiction");const state={...initialClientState,session:{gameId:v.gameId,playerId:"player-2",sessionToken:"technical"},view:v};const c=spyClandestineCommand(v,"player-2","player-3","ARMY")!;sendRecoverableCommand({send:s=>sent.push(s)},state,"original",c,r);expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},state,"new",c,r)).toThrow("RECOVERY_ALREADY_PENDING");r.markUncertain();expect(r.recover({send:s=>sent.push(s)},v,"player-2")).toBe(true);expect(sent[1]).toBe(sent[0]);r.bindSession("other");expect(r.hasPending()).toBe(false);});
});
