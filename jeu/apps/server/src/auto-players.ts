/** Automatic players: they only see their own GameView and use the same commands
 * as people, so they can neither cheat nor bypass a rule. Simple play, for trials. */
import type {CardTier,ClientCommand,GameId,GameView,MarketCardView,OwnStackView,PlayerId} from "../../../packages/protocol/src/index";
import {ARMIES,SOLDIER_ROLE,SPECIAL_ROLES} from "../../../packages/game-data/src/index";
import type {AuthoritativeGameService,GameRepository} from "./index";
import type {Clock} from "./timeouts";

type Random=()=>number;
const pick=<T>(values:readonly T[],random:Random):T=>values[Math.min(values.length-1,Math.floor(random()*values.length))]!;

/** Stacks to give for a recipe, or null when this simple player does not see how. */
function prerequisites(card:MarketCardView,stacks:readonly OwnStackView[]):string[]|null{
 if(card.recipe===null)return [];
 for(const branch of card.recipe?.branches??[]){
  const used:string[]=[];
  for(const need of branch.requirements){
   const stack=need.kind==="ACTIVE_CARD"?stacks.find(s=>!used.includes(s.id)&&(!need.tier||s.activeCard.tier===need.tier)&&(!need.family||s.activeCard.families.some(f=>f===need.family||f==="UNIVERSAL"))):undefined;
   if(!stack)break;
   used.push(stack.id);
  }
  if(used.length===branch.requirements.length)return used;
 }
 return null;
}

/** The next move, or null when nothing is expected from this player.
 * `safe` gives the plainest legal move, used when a first choice was refused. */
export function autoDecision(view:GameView,me:PlayerId,random:Random,safe=false):ClientCommand|null{
 const own=view.own;if(!own)return null;
 const others=view.players.filter(p=>p.id!==me).map(p=>p.id),coins=own.resources?.coins??0,energy=own.resources?.energy??0;
 switch(view.phase){
  case "MISSION_DRAFT":{
   if(own.missionDraft.locked)return null;
   const sorted=[...own.missionDraft.offered].sort((a,b)=>Number(a.scope==="COLLECTIVE")-Number(b.scope==="COLLECTIVE"));
   return {type:"SELECT_MISSIONS",payload:{missionIds:sorted.slice(0,2).map(m=>m.id)}};
  }
  case "PREPARATION":return own.preparation.ready?null:{type:"PASS_PREPARATION",payload:{}};
  case "MARKET":{
   if(view.market?.activePlayerId!==me)return null;
   if(!safe){
    const offers=view.market.rows.flatMap(row=>row.locked?[]:row.slots.flatMap((card,slotIndex)=>{
     const stacks=card&&card.cost<=coins?prerequisites(card,view.ownStacks??[]):null;
     return card&&stacks?[{tier:row.tier as CardTier,slotIndex,stacks,pm:card.pm}]:[];
    }));
    const best=Math.max(...offers.map(o=>o.pm)),offer=offers.length?pick(offers.filter(o=>o.pm===best),random):undefined;
    if(offer)return {type:"PURCHASE_MARKET",payload:{tier:offer.tier,slotIndex:offer.slotIndex,prerequisiteStackIds:offer.stacks}};
   }
   return {type:"PASS_MARKET",payload:{}};
  }
  case "MILITARY_PROGRAMMING":{
   if(own.military.locked)return null;
   const choices=["EXERCISE",...(energy>=1?["ATTACK","ATTACK","DEFENSE"]:[]),...(energy>=2?["INTEL_ROLE"]:[]),...(energy>=3?["INTEL_ARMY"]:[])];
   const actionType=safe?"EXERCISE":pick(choices,random);
   return {type:"PROGRAM_MILITARY",payload:{actionType,...(actionType==="EXERCISE"||actionType==="DEFENSE"?{}:{targetPlayerId:pick(others,random)})}};
  }
  case "ACCUSATION_WINDOW":{
   if(!own.accusation?.submitted){
    const tried=own.roundResults?.flatMap(r=>r.accusation?[r.accusation]:[])??[];
    const clue=safe||coins<1?undefined:own.intelNotebook?.find(n=>(n.type==="ARMY"||n.type==="ROLE")&&!tried.some(a=>a.targetPlayerId===n.targetPlayerId&&a.accusationType===n.type));
    if(clue?.type==="ARMY")return {type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:clue.targetPlayerId,accusationType:"ARMY",armyId:clue.displayedValue as typeof ARMIES[number]}};
    if(clue)return {type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:clue.targetPlayerId,accusationType:"ROLE",roleId:clue.displayedValue as typeof SPECIAL_ROLES[number]}};
    return {type:"PASS_ACCUSATION",payload:{}};
   }
   const s=own.strategistIntervention;
   return s&&!s.respondedThisRound&&s.chargesRemaining>0?{type:"STRATEGIST_PASS",payload:{}}:null;
  }
  case "TRUTH_PHASE":{
   if(view.truth?.submitted!==false)return null;
   const known=(target:PlayerId,type:string)=>own.intelNotebook?.find(n=>n.targetPlayerId===target&&n.type===type)?.displayedValue;
   return {type:"SUBMIT_TRUTH",payload:{guesses:others.map(id=>({targetPlayerId:id,
    armyId:(known(id,"ARMY")??pick(ARMIES,random)) as typeof ARMIES[number],
    roleId:(known(id,"ROLE")??pick([SOLDIER_ROLE,...SPECIAL_ROLES],random)) as typeof SPECIAL_ROLES[number]}))}};
  }
  default:return null;
 }
}

/** People must see Market turns go by; elsewhere all robots answer at once, early,
 * so that they do not move the game while somebody is confirming a choice. */
const STEP_MS=500,MARKET_MS=1_500,RETRY_MS=5_000;

export class AutoPlayers {
 private stopping=false;
 private readonly games=new Map<GameId,readonly PlayerId[]>();
 private readonly timers=new Map<GameId,unknown>();
 private readonly jobs=new Map<GameId,Promise<void>>();
 private readonly changed=new Set<GameId>();
 constructor(private readonly repo:Pick<GameRepository,"get">,private readonly service:AuthoritativeGameService,
  private readonly clock:Clock,private readonly random:Random,private readonly newId:()=>string){}

 track(gameId:GameId,players:readonly PlayerId[]){if(players.length){this.games.set(gameId,players);this.wake(gameId);}}
 /** Call after every commit. */
 wake(gameId:GameId){
  if(!this.games.has(gameId)||this.stopping)return;
  if(this.jobs.has(gameId))this.changed.add(gameId);
  else if(!this.timers.has(gameId))this.schedule(gameId,STEP_MS);
 }
 private schedule(gameId:GameId,ms:number){
  this.timers.set(gameId,this.clock.setTimeout(()=>{
   this.timers.delete(gameId);this.changed.delete(gameId);
   const job=this.play(gameId).catch(()=>RETRY_MS).then(next=>{
    this.jobs.delete(gameId);
    // Someone else may have committed while this pass was running.
    const wait=next??(this.changed.has(gameId)?STEP_MS:undefined);
    if(wait!==undefined&&!this.stopping&&this.games.has(gameId))this.schedule(gameId,wait);
   });
   this.jobs.set(gameId,job);
  },ms));
 }
 /** Returns the delay before looking again, or undefined to wait for a commit. */
 private async play(gameId:GameId):Promise<number|undefined>{
  let moved=false;
  for(const playerId of this.games.get(gameId)??[]){
   for(let attempt=0,refused=false;attempt<4;attempt++){
    if(this.stopping)return;
    const view=await this.service.view(gameId,playerId);
    if(!view||view.phase==="GAME_ENDED"){this.games.delete(gameId);return;}
    const command=autoDecision(view,playerId,this.random,refused);
    if(!command)break;
    const result=await this.service.execute({gameId,playerId,commandId:this.newId(),expectedGameVersion:view.gameVersion,command});
    if(!result.ok){if(result.code==="DOMAIN_REJECTED"){if(refused)break;refused=true;}continue;}
    moved=true;
    if(view.phase==="MARKET"||result.view.phase!==view.phase)return result.view.phase==="MARKET"?MARKET_MS:STEP_MS;
   }
  }
  return moved?STEP_MS:undefined;
 }
 async idle(){while(this.jobs.size)await Promise.all(this.jobs.values());}
 async stop(){
  this.stopping=true;
  for(const handle of this.timers.values())this.clock.clearTimeout(handle);
  this.timers.clear();await this.idle();
 }
}
