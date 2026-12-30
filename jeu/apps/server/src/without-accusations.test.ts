import {describe,expect,it} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
import {createLocalTestGame} from "./local-test-game";

/** Everyone reaches the end of the operations; `attacker` attacks, or nobody. */
function played(accusations:boolean|undefined,attack:boolean,charges=1){
 let g=createLocalTestGame("isolated-sans-accusation",{catalogue:"official",seed:1,random:()=>.4,...(accusations===undefined?{}:{accusations})});
 const ids=Object.keys(g.players);
 for(const id of ids){const offered=g.players[id]!.private.missionDraft.offeredMissionIds;
  for(const pair of offered.flatMap((a,i)=>offered.slice(i+1).map(b=>[a,b])))try{g=core.selectMissionDraft(g,id,pair);break;}catch{/* two collective missions */}}
 g=resolveAutomaticMilitaryPhases(g);
 for(const id of ids)g=core.passPreparation(g,id);
 while(g.phase==="MARKET")g=core.passMarket(g,core.currentMarketPlayer(g)!);
 const strategist=ids.find(id=>g.players[id]!.private.identity!.roleId==="STRATEGIST")!,[a,b]=ids.filter(id=>id!==strategist) as [string,string];
 const s=g.players[strategist]!;g={...g,players:{...g.players,[strategist]:{...s,private:{...s.private,strategistIntervention:{...s.private.strategistIntervention,charges}}}}};
 for(const id of ids)g=attack&&id===a?core.programMilitaryAction(g,id,"ATTACK",b):core.programMilitaryAction(g,id,"EXERCISE");
 return {g:resolveAutomaticMilitaryPhases(g),strategist,a,b};
}
describe("rounds without accusations",()=>{
 it("goes straight to the next round when nobody attacks",()=>{expect(played(false,false).g).toMatchObject({phase:"PREPARATION",round:2,accusations:[]});});
 it("stops only for the Strategist, whose power still cancels an attack",()=>{
  const {g,strategist,a,b}=played(false,true);
  expect(g).toMatchObject({phase:"ACCUSATION_WINDOW",round:1});
  expect(()=>core.passAccusation(g,b)).toThrow("ACCUSATION_ALREADY_SUBMITTED");
  expect(core.projectGameView(g,strategist).own!.strategistIntervention!.eligibleAttacks).toEqual([{attackerId:a,targetPlayerId:b}]);
  expect(core.projectGameView(g,b).own!.strategistIntervention).toBeUndefined();
  const next=resolveAutomaticMilitaryPhases(core.strategistIntervene(g,strategist,a));
  expect(next).toMatchObject({phase:"PREPARATION",round:2});expect(core.projectGameView(next,a).own!.roundResults![0]).toMatchObject({combats:[],cancelledAttackTargetId:b});
 });
 it("does not wait for a Strategist who has already used that power",()=>{expect(played(false,true,0).g).toMatchObject({phase:"PREPARATION",round:2});});
 it("never offers the two missions that ask for accusations",()=>{
  for(let seed=1;seed<60;seed++){
   let n=seed;const random=()=>{n=(n*16807)%2147483647;return n/2147483647;};
   const g=createLocalTestGame("isolated-missions",{catalogue:"official",seed:1,random,accusations:false});
   expect(Object.values(g.players).flatMap(p=>p.private.missionDraft.offeredMissionIds).filter(id=>id==="M_INTEL_03"||id==="M_INTEL_04")).toEqual([]);
  }
 });
 it("tells the screens, and leaves earlier games as they were",()=>{
  expect(core.projectGameView(played(false,false).g,"player-1").withoutAccusations).toBe(true);
  const {g}=played(undefined,false);expect(g.phase).toBe("ACCUSATION_WINDOW");expect("withoutAccusations" in core.projectGameView(g,"player-1")).toBe(false);
 });
});
