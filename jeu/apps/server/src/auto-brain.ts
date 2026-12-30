/** How automatic players decide. They only read their own GameView and answer with the
 * same commands as people: they cannot see a secret nor bypass a rule. */
import type {ClientCommand,GameView,MarketCardView,MissionView,OwnStackView,PlayerId,RoleId} from "../../../packages/protocol/src/index";
import {ARMIES,DEFAULT_SETTINGS,SOLDIER_ROLE,SPECIAL_ROLES,militaryCost,type CardFamily} from "../../../packages/game-data/src/index";

export type Random=()=>number;
export const pick=<T>(values:readonly T[],random:Random):T=>values[Math.min(values.length-1,Math.floor(random()*values.length))]!;
/** What a robot has agreed to: players it said it would leave alone, and one to attack. */
export type RobotWord={spare:Set<PlayerId>;hunt?:PlayerId};
const KEEPS_WORD=.8;

type Slot={tier?:string|undefined;family?:CardFamily|undefined};
const fits=(s:OwnStackView,slot:Slot)=>(!slot.tier||s.activeCard.tier===slot.tier)&&(!slot.family||s.activeCard.families.includes(slot.family)||s.activeCard.families.includes("UNIVERSAL"));
/** Ways to pay for a card with my own constructions, a few at most. `ignored`: the requirement a Mechanic goes without. */
export function waysToBuild(card:MarketCardView,stacks:readonly OwnStackView[],ignored?:number):string[][]{
 if(card.recipe===null)return ignored===undefined?[[]]:[];
 const found:string[][]=[];
 const fill=(slots:readonly Slot[],used:string[]):void=>{
  const slot=slots[used.length];
  if(!slot){found.push(used);return;}
  for(const s of stacks)if(found.length<8&&!used.includes(s.id)&&fits(s,slot))fill(slots,[...used,s.id]);
 };
 for(const branch of card.recipe?.branches??[]){
  if(ignored!==undefined&&branch.requirements.length<2)continue;
  let lists:Slot[][]=[[]];
  branch.requirements.forEach((need,i)=>{
   if(i===ignored)return;
   const options:Slot[][]=need.kind==="ACTIVE_CARD"?[[{tier:need.tier,family:need.family}]]:need.kind==="EACH_ARMY_WEAPON"?[ARMIES.map(family=>({tier:"WEAPON",family}))]:ARMIES.map(family=>Array.from({length:need.count},()=>({tier:"WEAPON",family})));
   lists=lists.flatMap(list=>options.map(o=>[...list,...o]));
  });
  for(const list of lists)fill(list,[]);
 }
 return found;
}

const open=(view:GameView)=>view.own!.missionDraft.selected.filter(m=>!m.completed).map(m=>m.id);
/** What a card brings to my missions, in PM. */
function missionValue(id:string,card:MarketCardView,tops:readonly OwnStackView[]):number{
 const weapon=card.tier==="WEAPON",heavy=card.tier==="HEAVY_WEAPON";
 switch(id){
  case "M_BUILD_01":return heavy?1.5:.3;
  case "M_BUILD_02":case "M_BUILD_03":case "M_BUILD_06":return weapon?1.2:0;
  case "M_BUILD_04":case "M_COLLECTIVE_02":return heavy?2:0;
  case "M_BUILD_05":return card.tier==="FORBIDDEN_ARSENAL"?4:0;
  case "M_ECO_01":return tops.some(s=>s.activeCard.tier===card.tier)?0:1;
  case "M_ECO_02":return -card.cost*.3;
  default:return 0;
 }
}
export type Offer={card:MarketCardView;slotIndex:number;stacks:string[];value:number;bypass?:number};
/** Everything I could buy, the best first: PM now, what the card opens later, my army, my missions, and what it costs me. */
export function offers(view:GameView,random:Random,coins:number):Offer[]{
 const own=view.own!,stacks=view.ownStacks??[],left=DEFAULT_SETTINGS.rounds-view.round,missions=open(view);
 const count=(tier:string)=>stacks.filter(s=>s.activeCard.tier===tier).length;
 const all:Offer[]=[];
 for(const row of view.market?.rows??[])if(!row.locked)row.slots.forEach((card,slotIndex)=>{
  if(!card||card.cost>coins)return;
  let base=card.pm+(card.families.includes(own.armyId)?.5:0)-(left?card.cost*.55:0);
  if(left>0)base+=card.tier==="COMPONENT"?(count("COMPONENT")>=2?.2:1.6):card.tier==="WEAPON"?(count("WEAPON")>=3?.4:1.8):card.tier==="HEAVY_WEAPON"?1:0;
  for(const id of missions)base+=missionValue(id,card,stacks);
  const add=(ids:string[],bypass?:number)=>{
   const used=stacks.filter(s=>ids.includes(s.id)),spent=used.reduce((n,s)=>n+(s.activeCard.tier==="WEAPON"?(card.pm>=8?.3:1.2):s.activeCard.tier==="HEAVY_WEAPON"?.3:0),0);
   all.push({card,slotIndex,stacks:ids,value:base-spent-(bypass===undefined?0:view.round<6?1.5:.3)+random()*.4,...(bypass===undefined?{}:{bypass})});
  };
  const ways=waysToBuild(card,stacks);ways.slice(0,4).forEach(ids=>add(ids));
  if(!ways.length&&own.roleId==="MECHANIC"&&(own.mechanic?.bypassCharges??0)>0&&(card.tier==="WEAPON"||card.tier==="HEAVY_WEAPON"))
   for(const i of [0,1])waysToBuild(card,stacks,i).slice(0,1).forEach(ids=>add(ids,i));
 });
 return all.sort((a,b)=>b.value-a.value);
}

/** Reachable goals first; a robot keeps one collective mission at most, as the rule asks. */
const WISHED=["M_COMBAT_01","M_INTEL_01","M_TEMPO_01","M_BUILD_01","M_ECO_01","M_BUILD_06","M_COMBAT_02","M_COLLECTIVE_01","M_COLLECTIVE_02","M_COLLECTIVE_03","M_COMBAT_03","M_BUILD_03","M_BUILD_04","M_COMBAT_04","M_INTEL_02","M_COMBAT_05","M_BUILD_05","M_BUILD_02","M_ECO_02"];
export function chooseMissions(offered:readonly MissionView[]):string[]{
 const rank=(m:MissionView)=>{const i=WISHED.indexOf(m.id);return i<0?WISHED.length:i;};
 const sorted=[...offered].sort((a,b)=>rank(a)-rank(b)),first=sorted[0]!;
 const second=sorted.slice(1).find(m=>!(m.scope==="COLLECTIVE"&&first.scope==="COLLECTIVE"))??sorted[1]!;
 return [first.id,second.id];
}

const clue=(view:GameView,target:PlayerId,type:string)=>view.own?.intelNotebook?.filter(n=>n.targetPlayerId===target&&n.type===type).at(-1)?.displayedValue;
/** The power worth using now, if any. The rounds differ from one seat to the next, so that robots do not all act together. */
function power(view:GameView,me:PlayerId,random:Random):ClientCommand|null{
 const own=view.own!,prep=own.preparation,others=view.players.filter(p=>p.id!==me),seat=view.players.findIndex(p=>p.id===me);
 const turn=(every:number,from:number)=>view.round>=from&&((view.round+seat)%every===0||view.round>=DEFAULT_SETTINGS.rounds-1);
 const richest=[...others].sort((a,b)=>b.constructedCardCount-a.constructedCardCount);
 switch(own.roleId){
  case "DIPLOMAT":return own.diplomatProtection?.canProgram&&turn(4,3)?{type:"DIPLOMAT_PROTECT",payload:{targetPlayerId:me}}:null;
  case "GENERAL":return prep.generalOrder?.canProgram?{type:"GENERAL_ORDER",payload:{order:pick(["ATTACK","ATTACK","EXERCISE","INTEL"] as const,random)}}:null;
  case "SPY":{
   const used=own.spyClandestine?.usedTargetPlayerIds??[],free=others.filter(p=>!used.includes(p.id)&&clue(view,p.id,"ARMY")===undefined);
   if(own.spyClandestine?.canProgram&&!own.spyClandestine.programming&&turn(3,2)&&free.length)return {type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:pick(free,random).id,intelType:"ARMY"}};
   return own.spyCounterIntel?.canProgram&&turn(3,4)?{type:"SPY_COUNTER_INTEL",payload:{targetPlayerId:me}}:null;
  }
  case "DOUBLE_AGENT":return prep.availableActions.includes("DOUBLE_AGENT_COVER")&&turn(2,3)?{type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY"}}:null;
  case "SABOTEUR":{
   const s=own.marketPowers?.saboteur;
   return s&&(s.tokensRemaining??0)>0&&s.anySabotageUsedThisRound===false&&turn(2,4)&&richest[0]!.constructedCardCount>0?{type:"SABOTEUR_MILITARY",payload:{targetPlayerId:richest[0]!.id}}:null;
  }
  case "STRATEGIST":{
   if(!prep.availableActions.includes("STRATEGIST_PLAN_MARKET")||!turn(2,2))return null;
   const best=offers(view,random,(own.resources?.coins??0)+1).find(o=>o.card.cost>0);
   return best?{type:"STRATEGIST_PLAN_MARKET",payload:{cardInstanceId:best.card.instanceId}}:null;
  }
  default:return null;
 }
}

/** The next move, or null when nothing is expected from this player.
 * `safe` gives the plainest legal move, used when a first choice was refused.
 * `substitute`: playing for an absent person, whose powers used once are kept for their return. */
export function autoDecision(view:GameView,me:PlayerId,random:Random,safe=false,word?:RobotWord,substitute=false):ClientCommand|null{
 const own=view.own;if(!own)return null;
 const others=view.players.filter(p=>p.id!==me).map(p=>p.id),coins=own.resources?.coins??0,energy=own.resources?.energy??0,missions=open(view);
 switch(view.phase){
  case "MISSION_DRAFT":return own.missionDraft.locked?null:{type:"SELECT_MISSIONS",payload:{missionIds:chooseMissions(own.missionDraft.offered)}};
  case "PREPARATION":{
   if(own.preparation.ready)return null;
   if(!safe){
    const broken=view.ownStacks?.find(s=>s.sabotaged);
    if(broken&&coins>=4)return {type:"REPAIR_SABOTAGE",payload:{stackId:broken.id}};
    const use=substitute?null:power(view,me,random);if(use)return use;
   }
   return {type:"PASS_PREPARATION",payload:{}};
  }
  case "MARKET":{
   if(view.market?.activePlayerId!==me)return null;
   if(!safe){
    const list=offers(view,random,coins).filter(o=>!substitute||o.bypass===undefined);
    // Now and then the second best, or people would guess every purchase.
    const offer=list[1]&&random()<.12?list[1]:list[0];
    if(offer&&offer.value>.3)return {type:"PURCHASE_MARKET",payload:{tier:offer.card.tier,slotIndex:offer.slotIndex,prerequisiteStackIds:offer.stacks,...(offer.bypass===undefined?{}:{mechanicBypassRequirementIndex:offer.bypass})}};
   }
   return {type:"PASS_MARKET",payload:{}};
  }
  case "MILITARY_PROGRAMMING":{
   if(own.military.locked)return null;
   const order=(actionType:string,targetPlayerId?:PlayerId):ClientCommand=>({type:"PROGRAM_MILITARY",payload:{actionType,...(targetPlayerId?{targetPlayerId}:{})}});
   if(safe||energy<1)return order("EXERCISE");
   if(missions.includes("M_TEMPO_01")&&random()<.45)return order("EXERCISE");
   if(missions.includes("M_COMBAT_04")&&random()<.5)return order("DEFENSE");
   const price=(type:"INTEL_ROLE"|"INTEL_ARMY")=>militaryCost(type,!!view.rebalanced),wants=missions.some(id=>id.startsWith("M_INTEL")||id==="M_COLLECTIVE_03")?.6:.38,x=random();
   if(x<wants)for(const [type,kind] of [["INTEL_ARMY","ARMY"],["INTEL_ROLE","ROLE"]] as const){
    const unknown=others.filter(id=>clue(view,id,kind)===undefined);
    if(energy>=price(type)&&unknown.length)return order(type,pick(unknown,random));
   }
   if(x>=.9)return order("DEFENSE");if(x>=.8)return order("EXERCISE");
   // A promise is usually kept, never certainly. Then those who built least, never a known ally.
   const keeps=random()<KEEPS_WORD,built=(id:PlayerId)=>view.players.find(p=>p.id===id)!.constructedCardCount;
   const foes=others.filter(id=>clue(view,id,"ARMY")!==own.armyId&&!(keeps&&word?.spare.has(id)));
   const weak=[...(foes.length?foes:others)].map(id=>({id,n:built(id)+random()*.9})).sort((a,b)=>a.n-b.n).slice(0,3).map(p=>p.id);
   const target=keeps&&word?.hunt&&!word.spare.has(word.hunt)&&others.includes(word.hunt)?word.hunt:pick(weak,random);
   if(!substitute&&own.soldierAttack?.canProgram&&view.round>=3&&random()<.4)return {type:"SOLDIER_BOOSTED_ATTACK",payload:{targetPlayerId:target}};
   return order("ATTACK",target);
  }
  case "ACCUSATION_WINDOW":{
   if(!own.accusation?.submitted){
    const tried=own.roundResults?.flatMap(r=>r.accusation?[r.accusation]:[])??[];
    const found=safe||coins<1?undefined:own.intelNotebook?.find(n=>(n.type==="ARMY"||n.type==="ROLE")&&!tried.some(a=>a.targetPlayerId===n.targetPlayerId&&a.accusationType===n.type));
    if(found?.type==="ARMY")return {type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:found.targetPlayerId,accusationType:"ARMY",armyId:found.displayedValue as typeof ARMIES[number]}};
    if(found)return {type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:found.targetPlayerId,accusationType:"ROLE",roleId:found.displayedValue as RoleId}};
    return {type:"PASS_ACCUSATION",payload:{}};
   }
   const s=own.strategistIntervention;if(!s||s.respondedThisRound||s.chargesRemaining<=0)return null;
   if(!safe&&!substitute){
    const built=(id:PlayerId)=>view.players.find(p=>p.id===id)?.constructedCardCount??0;
    // The bonus asks for an attack that would have been won: the attacker built more than the target.
    const winning=(s.eligibleAttacks??[]).filter(a=>a.attackerId!==me&&built(a.attackerId)>built(a.targetPlayerId)+(a.targetPlayerId===me?-1:view.round>=7?0:2));
    const chosen=winning.find(a=>a.targetPlayerId===me)??winning[0];
    if(chosen&&view.round>=3)return {type:"STRATEGIST_INTERVENE",payload:{attackerId:chosen.attackerId}};
   }
   return {type:"STRATEGIST_PASS",payload:{}};
  }
  case "TRUTH_PHASE":{
   if(view.truth?.submitted!==false)return null;
   // Three players per army: what is already known narrows the rest.
   const size=(view.players.length)/ARMIES.length,room=new Map<string,number>(ARMIES.map(a=>[a,size-(a===own.armyId?1:0)]));
   for(const id of others){const a=clue(view,id,"ARMY");if(typeof a==="string")room.set(a,(room.get(a)??0)-1);}
   const guessArmy=()=>{const best=[...ARMIES].map(a=>({a,n:(room.get(a)??0)+random()*.9})).sort((x,y)=>y.n-x.n)[0]!.a;room.set(best,(room.get(best)??0)-1);return best;};
   const seen=new Set([own.roleId,...others.map(id=>clue(view,id,"ROLE"))]),free=SPECIAL_ROLES.filter(r=>!seen.has(r));
   return {type:"SUBMIT_TRUTH",payload:{guesses:others.map(id=>({targetPlayerId:id,armyId:(clue(view,id,"ARMY")??guessArmy()) as typeof ARMIES[number],
    roleId:(clue(view,id,"ROLE")??(random()<.6||!free.length?SOLDIER_ROLE:pick(free,random))) as RoleId}))}};
  }
  default:return null;
 }
}
