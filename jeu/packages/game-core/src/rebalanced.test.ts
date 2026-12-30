import {describe,expect,it} from "vitest";
import {createLocalTestGame} from "../../../apps/server/src/local-test-game";
import {rebalancedTruthPm,militaryCost,missionRule} from "../../game-data/src/index";
import {beginRound,enterMarket,marketPurchaseCost,nothingToPrepare,passMarket,passPreparation,currentMarketPlayer,programMilitaryAction,projectGameView,resolveFinalScoring,type GameState} from "./index";
import {resolveAutomaticMilitaryPhases} from "../../../apps/server/src/automatic-phases";
import type {RoleId} from "../../protocol/src/index";

const game=(rebalanced=true):GameState=>({...createLocalTestGame("rules",{catalogue:"official",seed:3,random:()=>.4,accusations:false,rebalanced}),phase:"ROUND_START",round:0});
const roles=(g:GameState,list:RoleId[]):GameState=>({...g,players:Object.fromEntries(Object.values(g.players).map((p,i)=>[p.id,{...p,private:{...p.private,identity:{...p.private.identity!,roleId:list[i%list.length]!}}}]))});
const ids=(g:GameState)=>Object.keys(g.players);
const military=(g:GameState)=>{for(const id of ids(g))if(g.phase==="PREPARATION"&&!g.players[id]!.private.preparation.ready)g=passPreparation(g,id);while(g.phase==="MARKET")g=passMarket(g,currentMarketPlayer(g)!);return g;};
/** One attack from player-1 on player-2, everyone else trains. Strength is given to player-1. */
const attackRound=(g:GameState,winner="player-1")=>{
 g=military(g);g={...g,players:{...g.players,[winner]:{...g.players[winner]!,private:{...g.players[winner]!.private},stacks:[{...stackOf(g,winner)}]},}};
 for(const id of ids(g))g=programMilitaryAction(g,id,id==="player-1"?"ATTACK":"EXERCISE",id==="player-1"?"player-2":undefined);
 if(g.phase==="MILITARY_REVEAL")g=resolveAutomaticMilitaryPhases(g);
 return g;
};
const stackOf=(g:GameState,ownerId:string)=>{const card=g.market.rows[0]!.deck[0]!;return {id:"strong",ownerId,cardInstanceIds:[card],activeCardInstanceId:card,totalPM:9};};
const foes=(g:GameState):GameState=>({...g,players:{...g.players,"player-1":{...g.players["player-1"]!,private:{...g.players["player-1"]!.private,identity:{armyId:"AIR",roleId:"MECHANIC"}}},"player-2":{...g.players["player-2"]!,private:{...g.players["player-2"]!.private,identity:{armyId:"LAND",roleId:"MECHANIC"}}}}});

describe("rules of the list approved on 2026-12-30",()=>{
 it("pays the Truth from the first right answer, and never takes for a mistake",()=>{
  expect([0,1,3,4,7,10,13,16].map(n=>rebalancedTruthPm(n))).toEqual([0,1,1,2,3,4,5,5]);
  let g=game();const answers=(right:number)=>ids(g).filter(id=>id!=="player-1").map((id,i)=>{const real=g.players[id]!.private.identity!;return {targetPlayerId:id,armyId:i<right?real.armyId:real.armyId==="AIR"?"LAND" as const:"AIR" as const,roleId:"GENERAL" as RoleId};});
  g=roles(g,["SOLDIER"]);const played=(guesses:ReturnType<typeof answers>)=>resolveFinalScoring({...g,phase:"FINAL_SCORING",round:9,truth:{...g.truth,submissions:{"player-1":{playerId:"player-1",guesses,locked:true,timedOut:!guesses.length}}}}).players["player-1"]!.private.score.truthPM;
  expect(played(answers(1))).toBe(1);expect(played(answers(8))).toBe(3);expect(played([])).toBe(0);
 });
 it("makes spying cheaper and arsenals dearer, in new games only",()=>{
  expect(["INTEL_FORCE","INTEL_ROLE","INTEL_ARMY","ATTACK"].map(a=>militaryCost(a as "ATTACK",true))).toEqual([1,1,2,1]);expect(militaryCost("INTEL_ARMY",false)).toBe(3);
  for(const rebalanced of [true,false]){
   const g=game(rebalanced),arsenal=Object.values(g.cards.instances).find(i=>g.cards.definitions[i.definitionId]!.tier==="FORBIDDEN_ARSENAL")!;
   expect(marketPurchaseCost(g,"player-1",arsenal.id)-g.cards.definitions[arsenal.definitionId]!.cost).toBe(rebalanced?2:0);
   expect(projectGameView(g,"player-1").rebalanced).toBe(rebalanced||undefined);
  }
 });
 it("gives a point for a won attack, three times at most, and tells it round by round",()=>{
  let g=foes(game());const told:(number|undefined)[]=[];
  for(let i=0;i<4;i++){g=attackRound(beginRound({...g,phase:"ROUND_START"}));told.push(projectGameView(g,"player-1").own!.roundResults!.at(-1)!.combatPM);g={...g,phase:"ROUND_START",round:i+1};}
  expect(told).toEqual([1,1,1,undefined]);expect(g.players["player-1"]!.private.score.combatPM).toBe(3);expect(g.players["player-2"]!.private.score.combatPM).toBeUndefined();
  let old=attackRound(beginRound(foes(game(false))));expect(old.players["player-1"]!.private.score.combatPM).toBeUndefined();
  const defended=attackRound(beginRound(foes(game())),"player-2");expect(defended.players["player-2"]!.private.score.combatPM).toBeUndefined();
 });
 it("skips Preparation for whoever has nothing to choose, and for all when nobody has",()=>{
  let g=beginRound(roles(game(),["SOLDIER","GENERAL","MECHANIC"]));
  expect(g.phase).toBe("PREPARATION");expect(Object.values(g.players).map(p=>p.private.preparation.ready).slice(0,3)).toEqual([true,false,true]);
  g=beginRound(roles(game(),["SOLDIER","MECHANIC"]));expect(g.phase).toBe("MARKET");expect(currentMarketPlayer(g)).toBe(g.priorityOrder[0]);
  const p=g.players["player-1"]!,hurt={...p,stacks:[{...stackOf(g,p.id),sabotage:{sourcePlayerId:"player-2",forceModifier:-2} as never}]};
  expect(nothingToPrepare(hurt)).toBe(false);expect(nothingToPrepare({...hurt,resources:{...hurt.resources,coins:0}})).toBe(true);
  expect(beginRound(roles(game(false),["SOLDIER"])).phase).toBe("PREPARATION");
 });
 it("never shows the same card twice while another one is left",()=>{
  let g=game();for(let round=1;round<=9;round++){
   g=enterMarket({...g,round,phase:"PREPARATION"});
   for(const row of g.market.rows){const shown=row.slots.flatMap(s=>s.cardInstanceId?[g.cards.instances[s.cardInstanceId]!.definitionId]:[]),left=new Set(row.deck.map(id=>g.cards.instances[id]!.definitionId));
    if([...left].some(d=>!shown.includes(d)))expect(new Set(shown).size).toBe(shown.length);}
  }
 });
 it("plays with six: three armies of two, four special roles, and goals to match",()=>{
  const table=(n:number,rebalanced=true)=>createLocalTestGame("six",{catalogue:"official",seed:3,rebalanced,players:Array.from({length:n},(_,i)=>({id:`player-${i+1}`,displayName:`J${i+1}`}))});
  const g=table(6),identities=Object.values(g.players).map(p=>p.private.identity!);
  for(const army of ["AIR","NAVAL","LAND"])expect(identities.filter(i=>i.armyId===army)).toHaveLength(2);
  expect(identities.filter(i=>i.roleId==="SOLDIER")).toHaveLength(2);expect(new Set(identities.map(i=>i.roleId)).size).toBe(5);
  for(const n of [5,7,8])expect(()=>table(n)).toThrow("INVALID_PLAYER_COUNT");expect(()=>table(6,false)).toThrow("INVALID_PLAYER_COUNT");
  expect([0,1,2,3,9,10].map(n=>rebalancedTruthPm(n,6))).toEqual([0,1,1,2,5,5]);
  expect(missionRule("M_COLLECTIVE_03",true,6)!.description).toContain("8 tentatives");expect(missionRule("M_COLLECTIVE_03",true)!.description).toContain("12 tentatives");
 });
 it("tells the new thresholds of the missions, and lets the Double Agent earn a bonus with half of the guesses wrong",()=>{
  expect(missionRule("M_TEMPO_01",true)!.description).toContain("3");expect(missionRule("M_BUILD_04",true)).toMatchObject({difficulty:"HARD",pmReward:4});expect(missionRule("M_BUILD_04",false)!.pmReward).not.toBe(4);
  const base=roles(game(),["SOLDIER"]),agent=base.players["player-1"]!;agent.private.identity={armyId:"AIR",roleId:"DOUBLE_AGENT"};
  const scored=(found:number)=>resolveFinalScoring({...base,phase:"FINAL_SCORING",round:9,truth:{...base.truth,submissions:Object.fromEntries(ids(base).filter(id=>id!=="player-1").map((id,i)=>[id,{playerId:id,locked:true,timedOut:false,guesses:[{targetPlayerId:"player-1",armyId:i<found?"AIR" as const:"LAND" as const,roleId:"SOLDIER" as RoleId}]}]).concat([["player-1",{playerId:"player-1",guesses:[],locked:true,timedOut:true}]]))}}).players["player-1"]!.private.score.rolePM;
  expect([0,4,5].map(scored)).toEqual([3,3,0]);
 });
});
