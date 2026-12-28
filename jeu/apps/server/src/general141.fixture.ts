import * as core from "../../../packages/game-core/src/index";
import type {RoleId} from "../../../packages/protocol/src/index";

// Isolated nine-player technical fixture: six unique special roles, three Soldiers.
export function generalFixture():core.GameState{
 let g=core.createGame("isolated-browser-general141");
 const roles:RoleId[]=["GENERAL","SPY","DOUBLE_AGENT","MECHANIC","STRATEGIST","SABOTEUR","SOLDIER","SOLDIER","SOLDIER"];
 for(let i=1;i<=9;i++)g=core.addPlayer(g,{id:`player-${i}`,displayName:`Fiction ${i}`});
 g=core.startGame(g,()=>0);
 for(let i=1;i<=9;i++)g.players[`player-${i}`]!.private.identity={armyId:i<=3?"AIR":i<=6?"NAVAL":"LAND",roleId:roles[i-1]!};
 return core.beginRound({...g,phase:"ROUND_START"});
}
