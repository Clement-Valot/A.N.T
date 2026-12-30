import {describe,expect,it} from "vitest";
import {createLocalTestGame} from "./local-test-game";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {autoDecision,chooseMissions,waysToBuild} from "./auto-brain";
import type {GameView,MarketCardView,OwnStackView} from "../../../packages/protocol/src/index";

const random=(seed:number)=>()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
async function game(seed:number,substitutes:string[]=[]){
 const id="isolated-robots",r=random(seed),repo=new InMemoryGameRepository(),service=new AuthoritativeGameService(repo,new ConnectionHub(),{random:r});
 await repo.put(createLocalTestGame(id,{catalogue:"official",seed,random:r,accusations:false,armyBonus:true,rebalanced:true}));
 const used:Record<string,Set<string>>={},refused:string[]=[];let n=0;
 for(let moved=true;moved;){moved=false;for(let i=1;i<=9;i++)for(let k=0;k<5;k++){
  const playerId=`player-${i}`,view=(await service.view(id,playerId))!,command=autoDecision(view,playerId,r,false,undefined,substitutes.includes(playerId));if(!command)break;
  const result=await service.execute({gameId:id,playerId,commandId:`c${n++}`,expectedGameVersion:view.gameVersion,command});
  if(!result.ok){refused.push(`${command.type} ${result.message}`);break;}
  moved=true;(used[playerId]??=new Set()).add(command.type);
 }}
 return {end:(await repo.get(id))!,used,refused};
}
describe("automatic players",()=>{
 it("play whole games without a single refused move, and use their role",async()=>{
  const all=new Set<string>();
  for(const seed of [11,29,47]){const {end,used,refused}=await game(seed);expect(refused).toEqual([]);expect(end).toMatchObject({phase:"GAME_ENDED",round:9});for(const s of Object.values(used))for(const c of s)all.add(c);
   const power=Object.values(end.players).map(p=>p.private.score.cardsPM);expect(Math.min(...power)).toBeGreaterThan(0);}
  for(const c of ["GENERAL_ORDER","SPY_CLANDESTINE_INTEL","STRATEGIST_PLAN_MARKET","DOUBLE_AGENT_COVER","SABOTEUR_MILITARY","SOLDIER_BOOSTED_ATTACK"])expect(all).toContain(c);
 });
 it("keep the powers of an absent person for their return",async()=>{
  const {used,refused}=await game(29,Array.from({length:9},(_,i)=>`player-${i+1}`));expect(refused).toEqual([]);
  expect([...new Set(Object.values(used).flatMap(s=>[...s]))].filter(c=>!["SELECT_MISSIONS","PASS_PREPARATION","REPAIR_SABOTAGE","PURCHASE_MARKET","PASS_MARKET","PROGRAM_MILITARY","STRATEGIST_PASS","SUBMIT_TRUTH"].includes(c))).toEqual([]);
 });
 it("choose one collective mission at most, and see every way to pay",()=>{
  const m=(id:string,scope:"PERSONAL"|"COLLECTIVE")=>({id,scope,name:id,difficulty:"EASY" as const,pmReward:1,completed:false});
  expect(chooseMissions([m("M_COLLECTIVE_01","COLLECTIVE"),m("M_COLLECTIVE_02","COLLECTIVE"),m("M_ECO_02","PERSONAL")])).toEqual(["M_COLLECTIVE_01","M_ECO_02"]);
  const stack=(id:string,family:string):OwnStackView=>({id,consumedCardCount:0,totalPM:1,sabotaged:false,activeCard:{instanceId:id,definitionId:id,name:id,tier:"WEAPON",families:[family],cost:1,pm:1}});
  const card=(requirements:object[])=>({recipe:{branches:[{requirements}]}} as unknown as MarketCardView),stacks=[stack("a","AIR"),stack("b","NAVAL"),stack("c","UNIVERSAL")];
  expect(waysToBuild(card([{kind:"EACH_ARMY_WEAPON"}]),stacks)).toEqual([["a","b","c"]]);expect(waysToBuild(card([{kind:"SAME_FAMILY_WEAPONS",count:3}]),stacks)).toEqual([]);
  expect(waysToBuild(card([{kind:"ACTIVE_CARD",tier:"WEAPON"},{kind:"ACTIVE_CARD",tier:"COMPONENT"}]),stacks,1)).toHaveLength(3);
 });
 it("neither attack a known ally nor a player they promised to spare",()=>{
  const players=Array.from({length:4},(_,i)=>({id:`p${i}`,displayName:"",constructedCardCount:i,isConnected:true}));
  const view={phase:"MILITARY_PROGRAMMING",round:4,rebalanced:true,players,ownStacks:[],own:{armyId:"AIR",roleId:"SOLDIER",resources:{coins:0,energy:1},military:{locked:false},missionDraft:{selected:[]},intelNotebook:[{targetPlayerId:"p1",type:"ARMY",displayedValue:"AIR"}]}} as unknown as GameView;
  const r=random(5);for(let i=0;i<200;i++){const c=autoDecision(view,"p0",()=>{const x=r();return x>.79&&x<.9?.7:x;},false,{spare:new Set()});if(c?.type==="PROGRAM_MILITARY"&&c.payload.actionType==="ATTACK")expect(c.payload.targetPlayerId).not.toBe("p1");}
 });
});
