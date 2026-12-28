// Technical state only, never imported by a production launcher.
import * as core from "../../../packages/game-core/src/index";
export function domainFixture(){
 let g=core.createGame("isolated-browser-domains141","ANT_MVP_1");
 for(let i=1;i<=9;i++){g=core.addPlayer(g,{id:`player-${i}`,displayName:`Fiction ${i}`});g.players[`player-${i}`]!.private.identity={armyId:i===1?"AIR":"LAND",roleId:i===1?"DOUBLE_AGENT":"SOLDIER"};}
 return {...g,phase:"PREPARATION" as const,round:1};
}
export const invalidDomainValues=["SPACE","PILOT","UNIVERSAL","","naval","NAVAL ",null,17,true,{},[]] as const;
