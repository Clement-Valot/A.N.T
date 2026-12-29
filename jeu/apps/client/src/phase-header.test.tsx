import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import type {GameView,GamePhase} from "../../../packages/protocol/src/index";
import {PhaseHeader,phaseSummary} from "./PhaseHeader";

function fixture(phase:GamePhase="PREPARATION"):GameView {
 return {gameId:"private-game",gameVersion:1,round:2,phase,players:[],own:{armyId:"AIR",roleId:"SPY",
  score:{cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0},
  missionDraft:{offered:[],selected:[],locked:false,replacementUsed:false},
  preparation:{ready:false,availableActions:[]},military:{locked:false,action:null}},truth:{submitted:false}};
}
const html=(view:GameView,connected=true,pending=false)=>renderToStaticMarkup(<PhaseHeader view={view} connected={connected} pending={pending}/>);
describe("144D authoritative phase header",()=>{
 it("names decision phases and points to existing controls without creating buttons",()=>{
  for(const phase of ["MISSION_DRAFT","PREPARATION","MILITARY_PROGRAMMING","TRUTH_PHASE"] as const){
   const v=fixture(phase);expect(phaseSummary(v,true,false).kind).toBe("decision");
   expect(html(v)).not.toContain(phase);expect(html(v)).not.toContain("<button");
  }
 });
 it("distinguishes a local pending command from an authoritative lock",()=>{
  const v=fixture();v.own!.preparation.ready=true;
  expect(phaseSummary(v,true,true).label).toBe("Confirmation attendue");
  expect(phaseSummary(v,true,false).label).toBe("Décision enregistrée");
 });
 it("recognizes only the lock belonging to the current decision phase",()=>{
  const v=fixture();v.own!.preparation.ready=true;
  expect(phaseSummary(v,true,false).kind).toBe("confirmed");
  v.phase="MILITARY_PROGRAMMING";expect(phaseSummary(v,true,false).kind).toBe("decision");
  v.own!.military.locked=true;expect(phaseSummary(v,true,false).kind).toBe("confirmed");
  v.phase="TRUTH_PHASE";expect(phaseSummary(v,true,false).kind).toBe("decision");
  v.truth!.submitted=true;expect(phaseSummary(v,true,false).kind).toBe("confirmed");
 });
 it("does not infer a decision from incomplete or disconnected views",()=>{
  const v=fixture();v.own=null;expect(phaseSummary(v,true,false).kind).toBe("unknown");
  const truth=fixture("TRUTH_PHASE");delete truth.truth;expect(phaseSummary(truth,true,false).kind).toBe("unknown");
  const locked=fixture();locked.own!.preparation.ready=true;
  expect(phaseSummary(locked,false,false).label).toBe("Vue non actualisée");
 });
 it("explains server transitions and identifies actual round and game end",()=>{
  const v=fixture("COMBAT_RESOLUTION");expect(phaseSummary(v,true,false).label).toBe("Résolution en cours");
  v.phase="ROUND_CLOSING";expect(phaseSummary(v,true,false).kind).toBe("waiting");
  v.phase="ROUND_END";expect(phaseSummary(v,true,false).label).toBe("Manche terminée");
  v.phase="FINAL_SCORING";expect(phaseSummary(v,true,false).kind).toBe("waiting");
  v.phase="GAME_ENDED";expect(phaseSummary(v,true,false).label).toBe("Partie terminée");
 });
 it("does not equate an accusation with completion of an independent intervention",()=>{
  const v=fixture("ACCUSATION_WINDOW");v.own!.roleId="STRATEGIST";v.own!.accusation={submitted:true};
  expect(phaseSummary(v,true,false).kind).toBe("decision");
  expect(phaseSummary(v,true,false).detail).toContain("annuler une attaque");
 });
 it("shows no clock without a server date and invents no market availability",()=>{
  const v=fixture("MARKET");expect(phaseSummary(v,true,false).detail).toContain("Une carte par manche");
  expect(html(v)).not.toContain("votre tour");expect(html(v)).not.toContain("Temps restant");
 });
 it("renders only the phase summary, without identities, offers or private fields",()=>{
  const v=fixture();v.players=[{id:"secret-target",displayName:"hidden-name",constructedCardCount:4,isConnected:true}];
  v.own!.missionDraft.offered=[{id:"secret-mission",name:"hidden-mission",difficulty:"HARD",scope:"PERSONAL",pmReward:9,completed:false}];
  const result=html(v);
  for(const value of ["private-game","secret-target","hidden-name","secret-mission","hidden-mission","SPY","AIR"])expect(result).not.toContain(value);
  expect(result).toContain('role="status"');expect(result).toContain("À vous");
 });
});
