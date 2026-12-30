import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "../../server/src/general141.fixture";
import {soldierFixture,soldierId} from "../../server/src/soldier141.fixture";
import type {GamePhase,GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {HELP_STEPS,HelpDialog,Tools,helpStep} from "./HelpDialog";
import {RoundMoment,endedRound,momentTitle} from "./RoundMoment";
import {LOOP,readPrefs,silent} from "./sound";
import {MilitaryPanel} from "./MilitaryPanel";
import {StageDecisionPanel} from "./StageDecisionPanel";
import {WorldMap} from "./WorldMap";
import type {Picking} from "./world";

const view=()=>core.projectGameView(generalFixture(),"player-2");
const result=(over:Partial<OwnRoundResultView>={}):OwnRoundResultView=>({round:1,combats:[],combatCoins:0,...over});
const withResults=(...results:OwnRoundResultView[])=>{const v=view();v.own!.roundResults=results;return v;};
const fight=(kind:"WIN"|"LOSS"|"DRAW")=>({side:"ATTACKER" as const,opponentId:"player-3",result:kind});

describe("decisions of the UX review",()=>{
 it("ends the preparation with one press",()=>{
  const html=renderToStaticMarkup(<StageDecisionPanel view={view()} connected pending={false} message="" onSubmit={()=>{}}/>);
  expect(html).toContain("Terminer ma préparation");expect(html).not.toContain("Vérifier");
 });
 it("validates an operation with one press, and says that the boosted attack exists",()=>{
  const html=renderToStaticMarkup(<MilitaryPanel view={core.projectGameView(soldierFixture(),soldierId)} playerId={soldierId} canProgram pending={false} error="" onSubmit={()=>{}}/>);
  expect(html).toContain("Valider mon action");expect(html).toContain('id="soldier-boost"');expect(html).not.toContain("Confirmer l’attaque renforcée");
 });
 it("lets a protection fall on myself, but never an excluded or a self-forbidden target",()=>{
  const map=(picking:Picking)=>renderToStaticMarkup(<WorldMap view={view()} playerId="player-2" board={{}} onMove={()=>{}} onOpen={()=>{}} picking={picking}/>);
  const pawn=(html:string,id:string)=>html.match(new RegExp(`<button[^>]*data-player="${id}"[^>]*>`))![0];
  const onPick=()=>{};
  expect(pawn(map({target:"",onPick,self:true}),"player-2")).not.toContain("disabled");
  expect(pawn(map({target:"",onPick}),"player-2")).toContain("disabled");
  const used=map({target:"",onPick,excluded:["player-3"]});expect(pawn(used,"player-3")).toContain("disabled");expect(pawn(used,"player-4")).not.toContain("disabled");
 });
});
describe("the end of a round",()=>{
 it("is announced once, never on a first view, a reload or another game",()=>{
  const before=withResults(),after=withResults(result());
  expect(endedRound(before,after)).toBe(1);expect(endedRound(after,after)).toBeNull();expect(endedRound(null,after)).toBeNull();
  expect(endedRound({...before,gameId:"autre"},after)).toBeNull();expect(endedRound(after,withResults(result(),result({round:2})))).toBe(2);
 });
 it("says it in one word when one word is enough",()=>{
  expect(momentTitle(result({combats:[fight("WIN")]}))).toEqual({text:"Victoire",tone:"WIN"});
  expect(momentTitle(result({combats:[fight("LOSS")]})).text).toBe("Défaite");
  expect(momentTitle(result({combats:[fight("WIN"),fight("LOSS"),fight("LOSS")]}))).toEqual({text:"1 victoire, 2 défaites",tone:"LOSS"});
  expect(momentTitle(result()).text).toBe("Aucun combat");expect(momentTitle(result({cancelledAttackTargetId:"player-3"})).text).toBe("Attaque annulée");
 });
 it("shows only my own results, with doubtful intelligence marked as such",()=>{
  const v=withResults(result({combats:[fight("WIN")],combatCoins:1,accusation:{targetPlayerId:"player-4",accusationType:"ARMY",armyId:"LAND",success:false,coins:-1}}));
  v.own!.intelNotebook=[{attemptId:"a",round:1,targetPlayerId:"player-5",type:"ARMY",displayedValue:"AIR"},{attemptId:"b",round:0,targetPlayerId:"player-6",type:"FORCE",displayedValue:3}];
  const html=renderToStaticMarkup(<RoundMoment view={v} round={1} onClose={()=>{}}/>);
  for(const text of ["Victoire","Vous avez attaqué Fiction 3","Accusation fausse : Fiction 4","Espionnage de Fiction 5 : armée Air, à vérifier","Touchez pour continuer"])expect(html).toContain(text);
  expect(html).not.toContain("Fiction 6");expect(renderToStaticMarkup(<RoundMoment view={v} round={null} onClose={()=>{}}/>)).toBe("");
 });
});
describe("help",()=>{
 const phases:GamePhase[]=["MISSION_DRAFT","PREPARATION","MARKET","MILITARY_PROGRAMMING","ACCUSATION_WINDOW","ROUND_END","TRUTH_PHASE","GAME_ENDED"];
 it("has one short reminder for each step",()=>{for(const phase of phases)expect(HELP_STEPS.filter(s=>s.phases.includes(phase))).toHaveLength(1);expect(helpStep("MARKET").title).toBe("Marché");});
 it("starts with the current step and my role, then all operations and roles, without anybody else's secret",()=>{
  const v:GameView={...view(),phase:"MARKET"},html=renderToStaticMarkup(<HelpDialog view={v} prefs={{sounds:true,music:false}} onPrefs={()=>{}} onClose={()=>{}}/>);
  expect(html.indexOf("Marché")).toBeLessThan(html.indexOf("Comment gagner"));expect(html).toContain("Votre rôle");
  for(const text of ["Espion","Brouilleur","Officier du renseignement","Musique"])expect(html).toContain(text);expect(html).not.toMatch(/Fiction|player-/);
 });
});
describe("sound",()=>{
 const store=(value:string|null)=>({getItem:()=>value,setItem:()=>{}});
 it("is on by default and remembers what was cut",()=>{
  expect(readPrefs(store(null))).toEqual({sounds:true,music:true});expect(readPrefs(store('{"music":false}'))).toEqual({sounds:true,music:false});
  expect(readPrefs(store("cassé"))).toEqual({sounds:true,music:true});expect(silent({sounds:false,music:false})).toBe(true);expect(LOOP.music).toBeGreaterThan(20);
 });
 it("can be cut and put back from the same button",()=>{
  const tools=(on:boolean)=>renderToStaticMarkup(<Tools prefs={{sounds:on,music:on}} onPrefs={()=>{}} onHelp={()=>{}}/>);
  expect(tools(true)).toContain("Couper le son");expect(tools(false)).toContain("Remettre le son");expect(tools(true)).toContain("Aide du jeu");
 });
});
