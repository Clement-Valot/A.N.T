import * as core from "../../../packages/game-core/src/index";
import {domainFixture} from "./domains141.fixture";
import {SERVER_IDENTITIES_RULESET_VERSION} from "../../../packages/game-data/src/index";

// Fictitious nine-player worlds, never imported by a production launcher.
export function disinformationFixture(type:"ARMY"|"ROLE"="ARMY",equal=true):core.GameState{
 const g={...domainFixture(),rulesetVersion:SERVER_IDENTITIES_RULESET_VERSION};
 if(type==="ARMY")g.players["player-2"]!.private.identity!.armyId=equal?"LAND":"NAVAL";
 else g.players["player-2"]!.private.identity!.roleId=equal?"SOLDIER":"SPY";
 return g;
}
