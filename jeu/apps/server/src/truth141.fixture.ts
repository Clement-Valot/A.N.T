import {generalFixture} from "./general141.fixture";
import type {GameState} from "../../../packages/game-core/src/index";
import type {ClientCommand} from "../../../packages/protocol/src/index";

/** Focused phase fixture, not a simulation of nine rounds or a browser campaign. */
export function truthFixture():GameState {
 const g=generalFixture();g.id="isolated-browser-truth141";g.round=9;g.phase="TRUTH_PHASE";return g;
}
export function truthSubmission(g:GameState,id:string,correct=true):Extract<ClientCommand,{type:"SUBMIT_TRUTH"}>{
 return {type:"SUBMIT_TRUTH",payload:{guesses:Object.values(g.players).filter(p=>p.id!==id).map(p=>{
  const identity=p.private.identity!;
  return {targetPlayerId:p.id,armyId:correct?identity.armyId:identity.armyId==="AIR"?"NAVAL":"AIR",roleId:correct?identity.roleId:identity.roleId==="SPY"?"SOLDIER":"SPY"};
 })}};
}
