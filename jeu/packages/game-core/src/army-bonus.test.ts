import {describe,expect,it} from "vitest";
import {addPlayer,createGame,projectGameView,resolveFinalScoring,revealDebrief} from "./index";
import type {GameState} from "./index";
const ARMY=["AIR","AIR","AIR","NAVAL","NAVAL","NAVAL","LAND","LAND","LAND"] as const;
function ready(cards:number[],armyBonus=true):GameState{
  let g=createGame("army");for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i+1}`,displayName:`P${i+1}`});
  Object.values(g.players).forEach((p,i)=>{p.private.identity={armyId:ARMY[i]!,roleId:"SOLDIER"};p.private.score={cardsPM:cards[i]!,missionsPM:0,rolePM:0,truthPM:0,totalPM:cards[i]!};
    g.truth.submissions[p.id]={playerId:p.id,guesses:[],locked:true,timedOut:true};});
  return {...g,round:9,phase:"FINAL_SCORING",...(armyBonus?{armyBonus:true as const}:{})};
}
const totals=(g:GameState)=>Object.values(g.players).map(p=>p.private.score.totalPM);
describe("bonus of the strongest army",()=>{
  it("adds 3 PM to each of its three members and can change the individual winner",()=>{
    const g=revealDebrief(resolveFinalScoring(ready([10,9,8, 11,2,2, 1,1,1])));
    expect(totals(g)).toEqual([13,12,11, 11,2,2, 1,1,1]);expect(g.truth.ranking[0]).toMatchObject({rank:1,playerId:"p1",totalPM:13});
    const v=projectGameView(g,"p9");expect(v.armies).toEqual([{armyId:"AIR",power:27,bonusPM:3},{armyId:"NAVAL",power:15,bonusPM:0},{armyId:"LAND",power:3,bonusPM:0}]);
    expect(v.debrief!.find(p=>p.playerId==="p1")!.score).toMatchObject({cardsPM:10,armyPM:3,totalPM:13});
  });
  it("rewards every army tied at the top",()=>{
    expect(totals(resolveFinalScoring(ready([5,5,5, 7,7,1, 0,0,0])))).toEqual([8,8,8, 10,10,4, 0,0,0]);
  });
  it("stays hidden until the end, and never touches a game created before the rule",()=>{
    const during=projectGameView(ready([1,1,1,1,1,1,1,1,1]),"p1");expect(during.armyBonus).toBe(true);expect(during).not.toHaveProperty("armies");
    const scored=resolveFinalScoring(ready([9,9,9,1,1,1,1,1,1]));expect(scored.phase).toBe("DEBRIEF");expect(projectGameView(scored,"p1")).not.toHaveProperty("armies");
    const old=revealDebrief(resolveFinalScoring(ready([9,9,9,1,1,1,1,1,1],false)));
    expect(totals(old)).toEqual([9,9,9,1,1,1,1,1,1]);expect(projectGameView(old,"p1")).not.toHaveProperty("armies");expect(old.players.p1!.private.score).not.toHaveProperty("armyPM");
  });
});
