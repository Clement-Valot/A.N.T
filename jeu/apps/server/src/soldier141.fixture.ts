import * as core from "../../../packages/game-core/src/index";
import {generalFixture} from "./general141.fixture";
export const soldierId="player-7",soldierTarget="player-2";
export function toMilitary(g:core.GameState){for(const id of Object.keys(g.players))if(!g.players[id]!.private.preparation.ready)g=core.passPreparation(g,id);while(g.phase==="MARKET")g=core.passMarket(g,core.currentMarketPlayer(g)!);return g;}
export function soldierFixture(){const g=generalFixture();g.id="isolated-browser-soldier141";return toMilitary(g);}
