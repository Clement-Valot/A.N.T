import type {GameView,MarketCardView,OwnStackView} from "../../../packages/protocol/src/index";
import {chooseMarketCard,selectedMarketCard,toggleMarketStack,type MarketCardSelection,type MarketDraft} from "./market-draft";
import {familyLabel} from "./labels";

/** What the player's own constructions allow, read from the visible recipe only.
 * A help for the screen: the server still checks every purchase. */
type Slot={tier?:string|undefined;family?:string|undefined;same?:true};
type Recipe=MarketCardView["recipe"];
const FAMILIES=["AIR","NAVAL","LAND"] as const;
const fits=(stack:OwnStackView,slot:Slot)=>(!slot.tier||stack.activeCard.tier===slot.tier)&&(!slot.family||stack.activeCard.families.includes(slot.family)||stack.activeCard.families.includes("UNIVERSAL"));

/** Each list is one complete way to pay. Undefined: the recipe is not readable, so nothing is blocked. */
function waysToPay(recipe:Recipe,ignored?:number):Slot[][]|undefined{
  if(recipe===null)return [[]];
  if(!recipe||!Array.isArray(recipe.branches)||!recipe.branches.length)return undefined;
  const ways:Slot[][]=[];
  for(const branch of recipe.branches){
    if(!Array.isArray(branch?.requirements))return undefined;
    if(ignored!==undefined&&(branch.requirements.length<2||ignored>=branch.requirements.length))continue;
    let lists:Slot[][]=[[]];
    for(const req of branch.requirements.filter((_,i)=>i!==ignored)){
      const options:Slot[][]=req.kind==="ACTIVE_CARD"?[[{tier:req.tier,family:req.family}]]:
        req.kind==="EACH_ARMY_WEAPON"?[FAMILIES.map(family=>({tier:"WEAPON",family}))]:
        FAMILIES.map(family=>Array.from({length:req.count},()=>({tier:"WEAPON",family,same:true as const})));
      lists=lists.flatMap(list=>options.map(option=>[...list,...option]));
    }
    ways.push(...lists);
  }
  return ways;
}
/** Every set of constructions that pays for the card. */
export function payments(card:MarketCardView,stacks:readonly OwnStackView[]|undefined,ignored?:number):string[][]|undefined{
  const ways=waysToPay(card.recipe,ignored);if(!ways||!stacks)return undefined;
  const found=new Map<string,string[]>();
  const fill=(way:Slot[],used:string[]):void=>{
    const slot=way[used.length];
    if(!slot){const ids=[...used].sort();found.set(ids.join("\n"),ids);return;}
    for(const s of stacks)if(!used.includes(s.id)&&fits(s,slot))fill(way,[...used,s.id]);
  };
  for(const way of ways)fill(way,[]);
  return [...found.values()];
}
const NAMES:Record<string,[string,string,string]>={COMPONENT:["un","composant","composants"],WEAPON:["une","arme","armes"],HEAVY_WEAPON:["une","arme lourde","armes lourdes"],FORBIDDEN_ARSENAL:["un","arsenal interdit","arsenaux interdits"]};
/** What is missing for the closest way to pay, in plain words. Empty when nothing is. */
export function missingText(card:MarketCardView,stacks:readonly OwnStackView[]|undefined,ignored?:number):string{
  const ways=waysToPay(card.recipe,ignored);if(!ways?.length||!stacks||payments(card,stacks,ignored)?.length)return "";
  const lacking=(way:Slot[],at=0,used:string[]=[]):Slot[]=>{
    const slot=way[at];if(!slot)return [];
    let best=[slot,...lacking(way,at+1,used)];
    for(const s of stacks)if(!used.includes(s.id)&&fits(s,slot)){const next=lacking(way,at+1,[...used,s.id]);if(next.length<best.length)best=next;}
    return best;
  };
  const all=ways.map(way=>({way,lack:lacking(way)})),least=Math.min(...all.map(x=>x.lack.length));
  const texts=all.filter(x=>x.lack.length===least).map(({way,lack})=>{
    const groups=new Map<string,{slot:Slot;count:number}>();
    // Same-family weapons: the family only matters once one of them is owned.
    for(const slot of lack){const free=slot.same&&lack.length===way.length,key=`${slot.tier}|${free?"":slot.family}`,group=groups.get(key);if(group)group.count++;else groups.set(key,{slot:free?{tier:slot.tier,same:true}:slot,count:1});}
    return [...groups.values()].map(({slot,count})=>{
      const [article,one,many]=NAMES[slot.tier??""]??["une","construction","constructions"];
      return `${count>1?`${count} ${many}`:`${article} ${one}`}${slot.family?` ${familyLabel(slot.family)}`:slot.same&&count>1?" de même famille":""}`;
    }).join(" et ");
  });
  return `Il vous manque ${[...new Set(texts)].join(", ou ")}.`;
}
/** A lone possibility is chosen for the player; twins count as one possibility. */
export function withOnlyPayment(draft:MarketDraft,view:GameView,playerId:string):MarketDraft{
  const card=selectedMarketCard(view,draft);if(!card)return draft;
  const ways=payments(card,view.ownStacks,draft.mechanicBypassRequirementIndex);if(!ways?.length)return draft;
  const twin=(id:string)=>{const s=view.ownStacks!.find(x=>x.id===id)!;return [s.activeCard.definitionId,s.totalPM,s.sabotaged].join("|");};
  if(new Set(ways.map(ids=>ids.map(twin).sort().join("\n"))).size!==1)return draft;
  return ways[0]!.reduce<MarketDraft>((d,id)=>d.stacks.some(s=>s.id===id)?d:toggleMarketStack(d,view,playerId,id),{...draft,stacks:[]});
}
export function prepareMarketCard(draft:MarketDraft,view:GameView,playerId:string,selection:MarketCardSelection):MarketDraft{
  const next=chooseMarketCard(draft,view,playerId,selection);return next===draft?draft:withOnlyPayment(next,view,playerId);
}
/** Touching a second construction replaces the first when both cannot be used together. */
export function pickMarketStack(draft:MarketDraft,view:GameView,playerId:string,id:string):MarketDraft{
  const next=toggleMarketStack(draft,view,playerId,id),card=selectedMarketCard(view,next);
  if(!card||next.stacks.length<=draft.stacks.length)return next;
  const ways=payments(card,view.ownStacks,next.mechanicBypassRequirementIndex),ids=next.stacks.map(s=>s.id);
  if(!ways?.length||ways.some(way=>ids.every(x=>way.includes(x))))return next;
  const partner=ways.filter(way=>way.includes(id)).map(way=>ids.filter(x=>way.includes(x))).sort((a,b)=>b.length-a.length)[0]??[id];
  return {...next,stacks:next.stacks.filter(s=>partner.includes(s.id))};
}
/** Why the card cannot be bought now. Undefined: it can, or only the server knows. */
export function purchaseBlock(view:GameView,draft:MarketDraft):"coins"|"missing"|"choose"|undefined{
  const card=selectedMarketCard(view,draft);if(!card)return undefined;
  const ways=payments(card,view.ownStacks,draft.mechanicBypassRequirementIndex),coins=view.own?.resources?.coins,ids=draft.stacks.map(s=>s.id).sort().join("\n");
  if(ways&&!ways.length)return "missing";
  if(typeof coins==="number"&&card.cost>coins)return "coins";
  return ways&&!ways.some(way=>way.join("\n")===ids)?"choose":undefined;
}
