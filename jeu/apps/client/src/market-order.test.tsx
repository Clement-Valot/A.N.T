import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {createLocalTestGame} from "../../server/src/local-test-game";
import {enterMarket,passMarket,projectGameView,purchaseMarketCard,type GameState} from "../../../packages/game-core/src/index";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";
import {MarketPanel} from "./MarketPanel";
import {MarketTurns,waitText} from "./MarketTurns";
import {justBuilt} from "./WorldMap";
import {boardArmy,place,placeSpied} from "./world";
import {spotFor} from "./map-geometry";

const start=():GameState=>{const g=createLocalTestGame("isolated-order",{catalogue:"official",seed:4,random:()=>.4,accusations:false,rebalanced:true});return enterMarket({...g,phase:"PREPARATION",round:1});};
const free=(g:GameState)=>{const slot=g.market.rows[0]!.slots.findIndex(s=>g.cards.definitions[g.cards.instances[s.cardInstanceId!]!.definitionId]!.cost<=g.players[g.priorityOrder[0]!]!.resources.coins);return purchaseMarketCard(g,g.priorityOrder[0]!,"COMPONENT",slot,[]);};
describe("the order of the market",()=>{
 it("shows everybody who has built, who passed and who comes next, and nothing outside the market",()=>{
  let g=free(start());g=passMarket(g,g.priorityOrder[1]!);const v=projectGameView(g,g.priorityOrder[4]!);
  expect(v.market!.turns!.map(t=>t.state)).toEqual(["BUILT","PASSED","ACTIVE",...Array(6).fill("WAITING")]);expect(v.market!.turns!.map(t=>t.playerId)).toEqual(g.priorityOrder);
  expect(waitText(v,g.priorityOrder[4]!)).toBe("Encore 2 joueurs avant vous.");expect(waitText(v,g.priorityOrder[3]!)).toBe("C’est à vous juste après.");expect(waitText(v,g.priorityOrder[0]!)).toBe("Votre tour est passé.");expect(waitText(v,g.priorityOrder[2]!)).toBe("");
  const html=renderToStaticMarkup(<MarketTurns view={v} playerId={g.priorityOrder[4]!}/>);expect(html.split("<li")).toHaveLength(10);expect(html).toContain("Vous");
  expect(projectGameView({...g,phase:"PREPARATION"},g.priorityOrder[4]!).market?.turns).toBeUndefined();
 });
 it("offers to choose before one’s turn, and not after it",()=>{
  let g=start();const panel=(i:number)=>renderToStaticMarkup(<MarketPanel view={projectGameView(g,g.priorityOrder[i]!)} playerId={g.priorityOrder[i]!} canPass={i===0} pending={false} onPass={()=>{}}/>);
  expect(panel(3)).toContain("Passer dès mon tour");expect(panel(0)).toContain("Passer mon tour");g=passMarket(g,g.priorityOrder[0]!);expect(panel(0)).not.toContain("dès mon tour");
 });
 it("tells who has just built, from public counts only",()=>{
  const before=start(),after=free(before),me=before.priorityOrder[5]!;
  expect(justBuilt(projectGameView(before,me),projectGameView(after,me))).toEqual([before.priorityOrder[0]]);expect(justBuilt(null,projectGameView(after,me))).toEqual([]);
 });
});
describe("a spied player on my map",()=>{
 const view=(...reports:[string,string,ArmyId][])=>({gameId:"g",players:[],own:{armyId:"AIR",intelNotebook:reports.map(([attemptId,targetPlayerId,displayedValue])=>({attemptId,targetPlayerId,displayedValue,round:1,type:"ARMY"}))}} as unknown as GameView);
 it("is placed once, marked to be checked, and stays where I move it afterwards",()=>{
  const first=placeSpied({},view(["a","p2","LAND"]),"p1",[]);
  expect(boardArmy(first.board,"p2")).toBe("LAND");expect(first.board.p2!.check).toBe(true);expect(first.seen).toEqual(["a"]);
  const moved=place(first.board,"p2",spotFor(["NAVAL"],[]));expect(moved.p2!.check).toBeUndefined();
  expect(placeSpied(moved,view(["a","p2","LAND"]),"p1",first.seen).board).toBe(moved);
  expect(boardArmy(placeSpied(moved,view(["a","p2","LAND"],["b","p2","AIR"]),"p1",first.seen).board,"p2")).toBe("AIR");
 });
 it("does not undo a choice made before this help existed",()=>{
  const mine=place({},"p2",spotFor(["NAVAL"],[]));expect(placeSpied(mine,view(["a","p2","LAND"]),"p1",null).board).toBe(mine);
 });
});
