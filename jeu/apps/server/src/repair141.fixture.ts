// Fictitious test-only state produced by real purchases, phases and sabotage.
import * as core from "../../../packages/game-core/src/index";
import {sabotageFixture,finishPreparation,toBuyer} from "../../../packages/game-core/src/sabotage133.fixture";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
export function repairFixture(){
 const f=sabotageFixture();let g=toBuyer(finishPreparation(f.game),f.buyer);
 g=core.purchaseMarketCard(g,f.buyer,"COMPONENT",0,[]);
 while(g.phase==="MARKET")g=core.passMarket(g,core.currentMarketPlayer(g)!);
 for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,"EXERCISE");
 g=resolveAutomaticMilitaryPhases(g);for(const id of Object.keys(g.players))g=core.passAccusation(g,id);
 if(g.phase==="ACCUSATION_WINDOW")g=core.strategistPassIntervention(g,f.strategist);
 g=resolveAutomaticMilitaryPhases(g);g=core.saboteurMilitarySabotage(g,f.saboteur,f.buyer,()=>0);
 return {...f,game:g,stackId:g.players[f.buyer]!.stacks[0]!.id};
}
