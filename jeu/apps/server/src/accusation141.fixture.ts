import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "./general141.fixture";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";

/** Nine-player memory fixture reaching the window through real phase functions. */
export function accusationFixture():core.GameState {
 let g=generalFixture();g.id="isolated-browser-accusation141";
 for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
 while(g.phase==="MARKET")g=core.passMarket(g,core.currentMarketPlayer(g)!);
 for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,"EXERCISE");
 return resolveAutomaticMilitaryPhases(g);
}
