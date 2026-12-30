import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import type {GameView} from "../../../packages/protocol/src/index";
import {FinalReveal,revealSteps} from "./FinalReveal";
const ARMIES=["AIR","NAVAL","LAND"] as const;
const view=(phase="GAME_ENDED")=>({gameId:"g",phase,round:9,players:Array.from({length:9},(_,i)=>({id:`p${i}`,displayName:`Joueur ${i}`,isConnected:true,constructedCardCount:1})),
 armies:[{armyId:"LAND",power:30,bonusPM:3},{armyId:"AIR",power:20,bonusPM:0},{armyId:"NAVAL",power:10,bonusPM:0}],
 ranking:Array.from({length:9},(_,i)=>({rank:i===1?1:i+1,playerId:`p${i}`,totalPM:i===1?30:30-i})),
 debrief:Array.from({length:9},(_,i)=>({playerId:`p${i}`,armyId:ARMIES[i%3],roleId:"SPY",missionIds:[],score:{cardsPM:9,missionsPM:0,rolePM:3,truthPM:1,totalPM:30-i}}))}) as unknown as GameView;
describe("the end of the game, one secret at a time",()=>{
 it("goes from the weakest army to the winner, and both winners when tied",()=>{
  const steps=revealSteps(view(),"p2");expect(steps).toHaveLength(12);
  expect(steps.slice(0,3).map(s=>s.kind==="ARMY"&&s.result.armyId)).toEqual(["NAVAL","AIR","LAND"]);expect(steps[2]).toMatchObject({mine:true,members:["Vous","Joueur 5","Joueur 8"]});
  expect(steps.slice(3).map(s=>s.kind==="PLAYER"&&s.rank)).toEqual([9,8,7,6,5,4,3,1,1]);
  expect(steps.reduce((n,s)=>n+s.seconds,0)).toBeLessThan(60);
 });
 it("waits for the published results, and works for older games without armies",()=>{
  expect(revealSteps(view("DEBRIEF"),"p2")).toEqual([]);expect(revealSteps(null,"p2")).toEqual([]);
  const {armies:_a,...old}=view();expect(revealSteps(old,"p2")).toHaveLength(9);const {debrief:_d,...partial}=view();expect(revealSteps(partial,"p2")).toEqual([]);
 });
 it("starts with one army only, and can be skipped",()=>{
  const html=renderToStaticMarkup(<FinalReveal view={view()} playerId="p2" onClose={()=>{}} onCue={()=>{}}/>);
  expect(html).toContain("Armée navale");expect(html).not.toContain("Vainqueur");expect(html).not.toContain("Terre");expect(html).toContain("Passer");
 });
});
