import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "../../server/src/general141.fixture";
import {soldierFixture,soldierId} from "../../server/src/soldier141.fixture";
import type {GamePhase,GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {HELP_STEPS,HelpDialog,Tools,helpStep} from "./HelpDialog";
import {RoundMoment,endedRound,momentTitle} from "./RoundMoment";
import {audible,readPrefs} from "./sound";
import {ARCADE_TUNE,MUSIC} from "./music";
import {MenuDialog} from "./SettingsDialog";
import {MilitaryPanel} from "./MilitaryPanel";
import {StageDecisionPanel} from "./StageDecisionPanel";
import {TargetSheet,type Pick} from "./TargetPicker";
import {TruthPanel} from "./TruthPanel";
import {readMap} from "./looks";
import {ShopDialog} from "./SettingsDialog";
import {spotFor} from "./map-geometry";
import {WorldContext} from "./world";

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
  expect(html).toContain("Valider mon action");expect(html).toContain("Votre attaque renforcée est disponible");expect(html).not.toContain("Confirmer l’attaque renforcée");
 });
 it("lists every opponent at once, myself only for a protection, and never lets an excluded one be chosen",()=>{
  const sheet=(pick:Pick)=>renderToStaticMarkup(<TargetSheet view={view()} playerId="player-2" board={{"player-3":spotFor(["NAVAL"],[])}} title="Attaque" pick={pick} onClose={()=>{}}/>);
  const tile=(html:string,id:string)=>html.split("<button").find(part=>part.includes(`data-target="${id}"`)),pick={target:"",onPick:()=>{}};
  const html=sheet(pick);expect(html.match(/data-target=/g)).toHaveLength(8);expect(tile(html,"player-2")).toBeUndefined();
  expect(tile(html,"player-3")).toContain("Mer, selon vous");expect(tile(html,"player-4")).toContain("Armée inconnue");
  expect(sheet({...pick,self:true}).match(/data-target=/g)).toHaveLength(9);
  const used=sheet({...pick,excluded:["player-3"]});expect(tile(used,"player-3")).toContain("disabled");expect(tile(used,"player-4")).not.toContain("disabled");
 });
 it("takes the Truth one player at a time, with the army of my map already ticked",()=>{
  const v:GameView={...view(),phase:"TRUTH_PHASE",round:9,truth:{submitted:false}},first=v.players.find(p=>p.id!=="player-2")!;
  const html=renderToStaticMarkup(<WorldContext.Provider value={{board:{[first.id]:spotFor(["NAVAL"],[])},view:v,playerId:"player-2",power:"",setPower:()=>{}}}><TruthPanel view={v} playerId="player-2" canSubmit pending={false} error="" onSubmit={()=>{}}/></WorldContext.Provider>);
  expect(html).toContain("Armée reprise de votre carte");expect(html.match(/checked=""/g)).toHaveLength(1);expect(html.match(/<article/g)).toHaveLength(1);
 });
 it("offers maps, skins and later modes, without any price, and keeps only a map that exists",()=>{
  const html=renderToStaticMarkup(<ShopDialog map="GARDEN" onMap={()=>{}} onClose={()=>{}}/>);
  for(const text of ["Cartes","Skins","Modes de jeu","aucun article ne rend plus fort"])expect(html).toContain(text);
  expect(html).not.toContain("€");expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(readMap({getItem:()=>"GARDEN"})).toBe("GARDEN");for(const bad of [null,"LUNE"])expect(readMap({getItem:()=>bad})).toBe("TREE");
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
  for(const text of ["Victoire","Vous avez attaqué Fiction 3","Vous avez accusé Fiction 4 : armée Terre","Fausse","Vous avez espionné Fiction 5","Air, à vérifier","Touchez pour continuer"])expect(html).toContain(text);
  expect(html).not.toContain("Fiction 6");expect(renderToStaticMarkup(<RoundMoment view={v} round={null} onClose={()=>{}}/>)).toBe("");
 });
});
describe("help",()=>{
 const phases:GamePhase[]=["MISSION_DRAFT","PREPARATION","MARKET","MILITARY_PROGRAMMING","ACCUSATION_WINDOW","ROUND_END","TRUTH_PHASE","GAME_ENDED"];
 it("has one short reminder for each step",()=>{for(const phase of phases)expect(HELP_STEPS.filter(s=>s.phases.includes(phase))).toHaveLength(1);expect(helpStep("MARKET").title).toBe("Marché");});
 it("starts with the current step and my role, then all operations and roles, without anybody else's secret",()=>{
  const v:GameView={...view(),phase:"MARKET"},html=renderToStaticMarkup(<HelpDialog view={v} prefs={{sounds:true,music:false}} onPrefs={()=>{}} onClose={()=>{}}/>);
  expect(html.indexOf("Marché")).toBeLessThan(html.indexOf("Comment gagner"));expect(html).toContain("Votre rôle");
  for(const text of ["Espion","Brouilleur","Officier du renseignement","Bruits"])expect(html).toContain(text);expect(html).not.toMatch(/Fiction|player-/);
 });
});
describe("sound",()=>{
 const store=(value:string|null)=>({getItem:()=>value,setItem:()=>{}});
 it("is on by default and remembers what was cut",()=>{
  expect(readPrefs(store(null))).toEqual({sounds:true,music:true});expect(readPrefs(store('{"music":false}'))).toEqual({sounds:true,music:false});
  expect(readPrefs(store("cassé"))).toEqual({sounds:true,music:true});expect(readPrefs(store('{"track":"VEILLE"}'))).toEqual({sounds:true,music:true});
 });
 it("plays music on the start screen only, and only the animations' sounds during a game",()=>{
  expect(audible({sounds:false,music:true},false)).toBe(true);expect(audible({sounds:false,music:true},true)).toBe(false);
  expect(audible({sounds:true,music:false},false)).toBe(false);expect(audible({sounds:true,music:false},true)).toBe(true);
  expect(MUSIC.bar*MUSIC.bars).toBeGreaterThan(20);let beat=0;for(const [,length] of ARCADE_TUNE){expect(Math.floor(beat/4)).toBe(Math.floor((beat+length-.01)/4));beat+=length;}expect(beat).toBe(64);
 });
 it("puts the way back to the main menu and the sound behind one button",()=>{
  const menu=(over:boolean)=>renderToStaticMarkup(<MenuDialog over={over} prefs={{sounds:true,music:true}} onPrefs={()=>{}} onLeave={()=>{}} onClose={()=>{}}/>);
  expect(renderToStaticMarkup(<Tools onHelp={()=>{}} onMenu={()=>{}}/>)).toMatch(/Aide du jeu.*Menu/);
  expect(menu(false)).toContain("Revenir au menu général");expect(menu(false)).toContain("Votre place est gardée");expect(menu(true)).not.toContain("Votre place est gardée");
  expect(menu(false)).toContain("Bruits");expect(menu(false)).not.toContain("Musique");
 });
});
