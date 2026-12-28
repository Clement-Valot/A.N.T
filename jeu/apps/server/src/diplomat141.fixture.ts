import {generalFixture} from "./general141.fixture";
/** Six different specials plus three Soldiers, three players per army. */
export function diplomatFixture(){const g=generalFixture();g.id="isolated-browser-diplomat141";g.players["player-1"]!.private.identity!.roleId="DIPLOMAT";return g;}
