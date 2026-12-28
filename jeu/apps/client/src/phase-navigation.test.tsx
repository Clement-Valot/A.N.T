import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import type {GameView,GamePhase} from "../../../packages/protocol/src/index";
import {PhaseNavigation,phaseDestinations,focusNavigationTarget} from "./PhaseNavigation";

function fixture(phase:GamePhase="PREPARATION"):GameView {
 return {gameId:"private-game",gameVersion:1,round:2,phase,players:[],own:{armyId:"AIR",roleId:"SOLDIER",
  score:{cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0},
  missionDraft:{offered:[],selected:[],locked:false,replacementUsed:false},
  preparation:{ready:false,availableActions:[]},military:{locked:false,action:null}},truth:{submitted:false}};
}
const destinations=(v:GameView)=>phaseDestinations(v,true,false);
function destinationAt(items:ReturnType<typeof phaseDestinations>,index:number){
 const item=items[index];
 if(item===undefined)throw new Error(`Destination attendue absente à l’indice ${index}`);
 return item;
}
describe("144E contextual navigation — prepared, not executed",()=>{
 it("links only the main panel of each decision phase and the always rendered notebook",()=>{
  const cases:[GamePhase,string][]=[["MISSION_DRAFT","stage-decision-heading"],["PREPARATION","stage-decision-heading"],["MARKET","market-heading"],["MILITARY_PROGRAMMING","military-heading"],["ACCUSATION_WINDOW","own-accusation-heading"],["TRUTH_PHASE","truth-heading"],["FINAL_SCORING","final-results-heading"],["DEBRIEF","final-results-heading"],["GAME_ENDED","final-results-heading"]];
  for(const [phase,id] of cases)expect(destinations(fixture(phase)).map(x=>x.id)).toEqual([id,"intel-notebook-heading"]);
 });
 it("omits the absent stage panel but retains panels rendering unavailable-data explanations",()=>{
  const v=fixture();v.own=null;
  expect(destinations(v).map(x=>x.id)).toEqual(["intel-notebook-heading"]);
  v.phase="MILITARY_PROGRAMMING";
  expect(destinations(v)[0]).toMatchObject({id:"military-heading",state:"État indisponible"});
  v.phase="TRUTH_PHASE";delete v.truth;
  expect(destinationAt(destinations(v),0).state).toBe("État indisponible");
 });
 it("removes old destinations when the phase changes",()=>{
  const v=fixture("MARKET");expect(destinationAt(destinations(v),0).id).toBe("market-heading");
  v.phase="COMBAT_RESOLUTION";expect(destinations(v).map(x=>x.id)).toEqual(["intel-notebook-heading"]);
 });
 it("separates pending, authoritative confirmation and stale view",()=>{
  const v=fixture();expect(destinationAt(destinations(v),0).state).toBe("À consulter");
  expect(destinationAt(phaseDestinations(v,true,true),0).state).toBe("Demande en attente");
  v.own!.preparation.ready=true;expect(destinationAt(destinations(v),0).state).toBe("Confirmée par le serveur");
  expect(destinationAt(phaseDestinations(v,false,false),0).state).toBe("Vue non actualisée");
 });
 it("keeps the Strategist destination independent of accusation confirmation",()=>{
  const v=fixture("ACCUSATION_WINDOW");v.own!.roleId="STRATEGIST";v.own!.accusation={submitted:true};
  expect(destinations(v).slice(0,2)).toEqual([
   {id:"own-accusation-heading",label:"Mon accusation",state:"Confirmée par le serveur"},
   {id:"strategist-heading",label:"Intervention du Stratège",state:"État indisponible"}
  ]);
  v.own!.strategistIntervention={chargesRemaining:1,respondedThisRound:false,decision:"PENDING",cancelledAttackPlayerId:null};
  expect(destinationAt(destinations(v),1).state).toBe("À consulter");
  v.own!.strategistIntervention.respondedThisRound=true;v.own!.strategistIntervention.decision="PASS";
  expect(destinationAt(destinations(v),1).state).toBe("Confirmée par le serveur");
  v.own!.roleId="SPY";expect(destinations(v).some(x=>x.id==="strategist-heading")).toBe(false);
 });
 it("uses native keyboard-operable links without a second submission control",()=>{
  const html=renderToStaticMarkup(<PhaseNavigation view={fixture()} connected pending={false}/>);
  expect(html).toContain('<nav');expect(html).toContain('href="#stage-decision-heading"');
  expect(html).not.toContain("<button");expect(html).not.toContain('tabindex="-1"');
 });
 it("focuses the target through a double and tolerates a removed target",()=>{
  const calls:unknown[]=[];
  focusNavigationTarget("stage-decision-heading",id=>{calls.push(id);return {focus:options=>calls.push(options)};});
  expect(calls).toEqual(["stage-decision-heading",{preventScroll:true}]);
  expect(()=>focusNavigationTarget("removed",()=>null)).not.toThrow();
 });
 it("does not render identities, private missions or game identifiers",()=>{
  const v=fixture();v.players=[{id:"secret-target",displayName:"hidden-name",constructedCardCount:4,isConnected:true}];
  v.own!.missionDraft.offered=[{id:"secret-mission",name:"hidden-mission",difficulty:"HARD",scope:"PERSONAL",pmReward:9,completed:false}];
  const html=renderToStaticMarkup(<PhaseNavigation view={v} connected pending={false}/>);
  for(const value of ["private-game","secret-target","hidden-name","secret-mission","hidden-mission","SPY","AIR"])expect(html).not.toContain(value);
 });
});
