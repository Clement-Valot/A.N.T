import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "./general141.fixture";
import {toMilitary} from "./soldier141.fixture";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
export const strategistId="player-5",strategistAttacker="player-1",strategistTarget="player-2",strategistThird="player-9";
/** Same observable window, with a hidden army swap preserving 3/3/3 armies. */
export function strategistFixture(winning=false):core.GameState {
 let g=generalFixture();g.id="isolated-browser-strategist141";
 if(winning){g.players[strategistAttacker]!.private.identity!.armyId="NAVAL";g.players["player-4"]!.private.identity!.armyId="AIR";}
 g=toMilitary(g);
 for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,id===strategistAttacker?"ATTACK":"EXERCISE",id===strategistAttacker?strategistTarget:undefined);
 return resolveAutomaticMilitaryPhases(g);
}
