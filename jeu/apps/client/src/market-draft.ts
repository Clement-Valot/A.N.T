import type {GameView,MarketCardView,CardTier,OwnStackView} from "../../../packages/protocol/src/index";
import {mechanicChargeAvailable,mechanicPositions} from "./mechanic";

export interface MarketCardSelection {instanceId:string;tier:CardTier;slotIndex:number}
export interface MarketDraft {
  scope:string;card:MarketCardSelection|null;
  stacks:{id:string;fingerprint:string}[];notice:string;
  mechanicBypassRequirementIndex?:number|undefined;
}
const scope=(view:GameView,playerId:string)=>JSON.stringify([view.gameId,view.round,view.phase,playerId]);
export const emptyMarketDraft=(view:GameView,playerId:string):MarketDraft=>({scope:scope(view,playerId),card:null,stacks:[],notice:""});
export function visibleMarketCards(view:GameView):{selection:MarketCardSelection;card:MarketCardView}[]{
  if(view.phase!=="MARKET")return [];
  return view.market?.rows.flatMap(row=>row.locked?[]:row.slots.flatMap((card,slotIndex)=>card?[{selection:{instanceId:card.instanceId,tier:row.tier,slotIndex},card}]:[]))??[];
}
export function selectedMarketCard(view:GameView,draft:MarketDraft){
  return visibleMarketCards(view).find(x=>x.selection.instanceId===draft.card?.instanceId&&x.selection.tier===draft.card.tier&&x.selection.slotIndex===draft.card.slotIndex)?.card;
}
const fingerprint=(stack:OwnStackView)=>JSON.stringify([stack.activeCard.instanceId,stack.consumedCardCount,stack.totalPM,stack.sabotaged]);
/** Reconcile identifiers, not recipe feasibility. No command/payload generation. */
export function reconcileMarketDraft(draft:MarketDraft,view:GameView,playerId:string):MarketDraft {
  if(draft.scope!==scope(view,playerId)||!view.own){
    return draft.card||draft.stacks.length?{...emptyMarketDraft(view,playerId),notice:"Préparation annulée : le contexte joueur ou partie a changé."}:draft.scope!==scope(view,playerId)?emptyMarketDraft(view,playerId):draft;
  }
  if(draft.card&&!selectedMarketCard(view,draft))return {...emptyMarketDraft(view,playerId),notice:"Préparation annulée : la carte n’est plus visible à cet emplacement."};
  if(draft.mechanicBypassRequirementIndex!==undefined&&(!mechanicChargeAvailable(view)||!mechanicPositions(selectedMarketCard(view,draft)).includes(draft.mechanicBypassRequirementIndex)))return {...draft,mechanicBypassRequirementIndex:undefined,notice:"Mode Mécanicien annulé : charge ou exigence indisponible. Vérifiez votre préparation."};
  const stacks=draft.stacks.filter(s=>view.ownStacks?.some(current=>current.id===s.id&&fingerprint(current)===s.fingerprint));
  return stacks.length===draft.stacks.length?draft:{...draft,stacks,notice:"Préparation mise à jour : une construction choisie a disparu ou a changé. Vérifiez votre choix."};
}
export function chooseMarketCard(draft:MarketDraft,view:GameView,playerId:string,selection:MarketCardSelection):MarketDraft {
  const current=reconcileMarketDraft(draft,view,playerId);
  if(!view.own||!visibleMarketCards(view).some(x=>x.selection.instanceId===selection.instanceId&&x.selection.tier===selection.tier&&x.selection.slotIndex===selection.slotIndex))return current;
  if(current.card?.instanceId===selection.instanceId&&current.card.tier===selection.tier&&current.card.slotIndex===selection.slotIndex)return current;
  return {...current,card:{...selection},stacks:[],notice:"",mechanicBypassRequirementIndex:undefined};
}
export function toggleMarketStack(draft:MarketDraft,view:GameView,playerId:string,id:string):MarketDraft {
  const current=reconcileMarketDraft(draft,view,playerId),card=selectedMarketCard(view,current);
  if(!card||card.recipe===null)return current;
  const stack=view.ownStacks?.find(s=>s.id===id);if(!stack)return current;
  return {...current,notice:"",stacks:current.stacks.some(s=>s.id===id)?current.stacks.filter(s=>s.id!==id):[...current.stacks,{id,fingerprint:fingerprint(stack)}]};
}
