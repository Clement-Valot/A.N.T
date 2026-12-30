import React from "react";
import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import type {GamePhase,GameView,RoleId} from "../../../packages/protocol/src/index";
import {SOLDIER_ROLE,SPECIAL_ROLES} from "../../../packages/game-data/src/index";
import {createLocalTestGame} from "../../server/src/local-test-game";
import {projectGameView} from "../../../packages/game-core/src/index";
import {arrivalBetween} from "./Arrival";
import {StepTab} from "./GameChrome";
import {RoleDialog,roleSeen} from "./RoleDialog";
import {ROLE_GUIDES} from "./role-guide";
import {stepOf} from "./steps";

/** Asked by Gauthier on 2026-12-30: powers told in full at the start, and a visible change at each step. */
const game=createLocalTestGame("isolated-roles",{catalogue:"official",seed:1,random:()=>.4,accusations:false,rebalanced:true});
const view=(extra:Partial<GameView>={}):GameView=>({...projectGameView(game,"player-1"),round:1,...extra});
describe("my role, in full",()=>{
 const roles:readonly RoleId[]=[SOLDIER_ROLE,...SPECIAL_ROLES];
 it("explains when, how often and what for, for the nine roles",()=>{
  expect(Object.keys(ROLE_GUIDES).sort()).toEqual([...roles].sort());
  for(const g of Object.values(ROLE_GUIDES)){expect(g.powers.length).toBeGreaterThan(0);expect(g.bonus).toMatch(/^\+\d PM/);for(const p of g.powers){expect(p.times).not.toBe("");expect(p.text.join(" ").length).toBeGreaterThan(40);}}
 });
 it("follows the charges of the engine",()=>{
  const p=game.players["player-1"]!.private,times=(role:RoleId,power:string)=>ROLE_GUIDES[role].powers.find(x=>x.name===power)!.times;
  expect(times("SOLDIER","Attaque renforcée")).toContain(String(p.role.soldierAttackBoostCharges));expect(times("DIPLOMAT","Protection")).toContain(String(p.role.diplomatProtectionCharges));
  expect(times("SPY","Réseau clandestin")).toContain(String(p.intelRole.spyClandestineCharges));expect(times("SPY","Contre-renseignement")).toContain(String(p.intelRole.spyCounterIntelCharges));
  expect(times("DOUBLE_AGENT","Couverture")).toContain(String(p.intelRole.doubleAgentCoverCharges));expect(times("DOUBLE_AGENT","Désinformation")).toContain(String(p.intelRole.doubleAgentDisinformationCharges));
  expect(times("MECHANIC","Récupération")).toContain(String(p.role.mechanicComponentDiscountsRemaining));expect(times("MECHANIC","Bricolage")).toContain(String(p.role.mechanicBypassCharges));
  expect(times("STRATEGIST","Achat planifié")).toContain(String(p.marketRole.strategistCharges));expect(times("STRATEGIST","Annulation")).toContain(String(p.strategistIntervention.charges));
  expect(times("SABOTEUR","Saboter une construction")).toContain(String(p.role.saboteurTokens));
 });
 it("shows only my own role, and once per game",()=>{
  const v=view();v.own!.roleId="SPY";const html=renderToStaticMarkup(<RoleDialog view={v} onClose={()=>{}}/>);
  expect(html).toContain("Espion");expect(html).toContain("Réseau clandestin");expect(html).toContain("Bonus de fin de partie");expect(html).not.toContain("Ordre public");
  expect(roleSeen({getItem:()=>"g:p"},"g:p")).toBe(true);expect(roleSeen({getItem:()=>"g:p"},"h:p")).toBe(false);
 });
});
describe("each step looks different",()=>{
 it("gives a name, a sentence and an announcement to every decision",()=>{
  const phases:GamePhase[]=["PREPARATION","MARKET","MILITARY_PROGRAMMING","ACCUSATION_WINDOW","TRUTH_PHASE"];
  expect(new Set(phases.map(phase=>stepOf(view({phase})).id)).size).toBe(5);
  for(const phase of phases){expect(stepOf(view({phase})).hint).not.toBe("");expect(arrivalBetween(view({phase:"ROUND_START"}),view({phase}))).not.toBeNull();}
 });
 it("says when it is my turn to buy",()=>{
  const tab=(activePlayerId:string)=>renderToStaticMarkup(<StepTab playerId="player-1" view={view({phase:"MARKET",market:{rows:[],activePlayerId}})}/>);
  expect(tab("player-1")).toContain("À vous d’acheter");expect(tab("player-2")).not.toContain("À vous d’acheter");
 });
});
