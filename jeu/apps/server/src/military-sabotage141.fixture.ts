import * as core from "../../../packages/game-core/src/index";
import {sabotageFixture} from "../../../packages/game-core/src/sabotage133.fixture";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
/** Real isolated rounds and purchases; two target stacks, one alternative player. */
export function completeSabotageRound(g:core.GameState,buyers:string[]=[]){
 for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
 while(g.phase==="MARKET"){const id=core.currentMarketPlayer(g)!;g=buyers.includes(id)?core.purchaseMarketCard(g,id,"COMPONENT",0,[]):core.passMarket(g,id);}
 for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,"EXERCISE");
 g=resolveAutomaticMilitaryPhases(g);for(const id of Object.keys(g.players))g=core.passAccusation(g,id);
 const strategist=Object.values(g.players).find(p=>p.private.identity?.roleId==="STRATEGIST")!;
 if(g.phase==="ACCUSATION_WINDOW")g=core.strategistPassIntervention(g,strategist.id);
 return resolveAutomaticMilitaryPhases(g);
}
export function militarySabotageFixture(){
 const f=sabotageFixture(),other=Object.keys(f.game.players).find(id=>id!==f.buyer&&id!==f.saboteur&&id!==f.strategist)!;
 let g=completeSabotageRound(f.game,[f.buyer,other]);g=completeSabotageRound(g,[f.buyer]);
 return {...f,game:g,other};
}
