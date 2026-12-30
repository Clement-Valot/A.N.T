import React from "react";
import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import type {GameView} from "../../../packages/protocol/src/index";
import {createLocalTestGame} from "../../server/src/local-test-game";
import {projectGameView} from "../../../packages/game-core/src/index";
import {AccusationPanel} from "./AccusationPanel";
import {arrivalBetween} from "./Arrival";
import {HELP_STEPS} from "./HelpDialog";
import {PhaseHeader} from "./PhaseHeader";
import {RoundTrack} from "./GameChrome";
import {RoundResultsPanel} from "./RoundResultsPanel";
import {TUTORIAL,tutorialSeen} from "./Tutorial";
import {FULL,frameFor,fromScreen,settle,toScreen} from "./map-geometry";

/** What Gauthier asked for after the first trial game, 2026-12-30. */
const view=(extra:Partial<GameView>={}):GameView=>({...projectGameView(createLocalTestGame("isolated-essai",{catalogue:"official",seed:1,random:()=>.4,accusations:false}),"player-1"),round:1,...extra});
describe("the wide map",()=>{
 it("shows more on both sides instead of pulling the picture",()=>{
  expect(frameFor(0,0,true)).toEqual(FULL);
  const wide=frameFor(1290,614,true);expect(wide.views).toBeCloseTo(2.007,2);expect(wide.span).toBe(1);
  expect(frameFor(390,420,true)).toEqual({views:1,top:0,span:1});expect(frameFor(390,200,true).views).toBeLessThan(1.4);
  expect(frameFor(1290,300,true).span).toBeLessThan(1);
 });
 it("puts a pawn back where it was, whatever the screen",()=>{
  for(const f of [FULL,frameFor(1290,614,true),frameFor(1290,380,true)]){const back=fromScreen(toScreen({x:.6,y:.6},f),f);expect(back.x).toBeCloseTo(.6);expect(back.y).toBeCloseTo(.6);}
  expect(settle(1.3,.8,["LAND"],[],2)).toMatchObject({armies:["LAND"],x:1.3});expect(settle(1.3,.8,["LAND"],[],1).x).toBeLessThan(.93);
 });
});
describe("no accusation in a round",()=>{
 it("names no such step",()=>{
  const track=renderToStaticMarkup(<RoundTrack view={view({phase:"ACCUSATION_WINDOW"})}/>);expect(track).not.toContain("Accusation");expect(track).toContain("Opérations");
  expect(JSON.stringify(HELP_STEPS.map(s=>[s.title,s.text]))).not.toMatch(/accus/i);expect(arrivalBetween(view({phase:"MILITARY_PROGRAMMING"}),view({phase:"ACCUSATION_WINDOW"}))).toEqual({kind:"STRATEGIST"});
 });
 it("only tells the others that the Strategist is choosing",()=>{
  const v=view({phase:"ACCUSATION_WINDOW"});v.own!.roleId="SPY";
  const html=renderToStaticMarkup(<><PhaseHeader view={v} connected pending={false}/><AccusationPanel view={v} playerId="player-1" connected pending={false} error="" canSend={()=>false} onSubmit={()=>{}}/></>);
  expect(html).toContain("Le Stratège peut annuler une attaque.");expect(html).not.toMatch(/accuser|Passer mon/i);
 });
 it("leaves accusations out of the results",()=>{const v=view();v.own!.roundResults=[{round:1,combats:[],combatCoins:0}];expect(renderToStaticMarkup(<RoundResultsPanel view={v}/>)).not.toMatch(/accus/i);});
});
describe("first explanation",()=>{
 it("is remembered on the device, and shown again when nothing can be read",()=>{
  expect(tutorialSeen({getItem:()=>null})).toBe(false);expect(tutorialSeen({getItem:()=>"vue"})).toBe(true);expect(tutorialSeen(undefined)).toBe(false);
  expect(tutorialSeen({getItem:()=>{throw new Error();}})).toBe(false);
 });
 it("stays short",()=>{expect(TUTORIAL).toHaveLength(5);for(const p of TUTORIAL)expect(p.text.join(" ").length).toBeLessThan(330);expect(JSON.stringify(TUTORIAL.map(p=>p.text))).not.toMatch(/accus/i);});
});
