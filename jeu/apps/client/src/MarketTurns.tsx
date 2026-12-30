import React,{useEffect,useRef,useState} from "react";
import type {CardTier,GameView,MarketCardView} from "../../../packages/protocol/src/index";
import {ONE} from "./Inventory";
import {tierLabel} from "./labels";

/** How long before my turn, in plain words. Empty when the order is unknown or my turn is over. */
export function waitText(view:GameView,playerId:string):string{
  const turns=view.market?.turns,mine=turns?.findIndex(t=>t.playerId===playerId)??-1,now=turns?.findIndex(t=>t.state==="ACTIVE")??-1;
  if(!turns||mine<0||now<0||mine===now)return "";
  if(mine<now)return "Votre tour est passé.";
  return mine-now===1?"C’est à vous juste après.":`Encore ${mine-now} joueurs avant vous.`;
}
const STATE={BUILT:"a construit",PASSED:"a passé son tour",ACTIVE:"au marché",WAITING:"à venir"} as const;
/** The whole order of the round, from the first to the last. */
export function MarketTurns({view,playerId}:{view:GameView;playerId:string}){
  const turns=view.market?.turns;if(!turns?.length)return null;
  return <ol className="market-order" aria-label="Ordre du marché">{turns.map(t=>{const name=t.playerId===playerId?"Vous":view.players.find(p=>p.id===t.playerId)?.displayName??"?";
    const bought=t.state==="BUILT"?view.market?.purchases?.find(p=>p.playerId===t.playerId&&p.round===view.round)?.tier:undefined;
    return <li key={t.playerId} className={`turn-${t.state.toLowerCase()}${t.playerId===playerId?" turn-me":""}${bought?` tier-${bought}`:""}`} aria-current={t.state==="ACTIVE"?"step":undefined}><span>{name}</span><span className="sr-only">, {STATE[t.state]}</span>{bought&&<small>{tierLabel(bought)}</small>}{t.state==="PASSED"&&<small aria-hidden="true">passe</small>}</li>;})}</ol>;
}
/** A card that has just left the shelf in front of everybody. */
export type Taken={playerId:string;tier:CardTier;index:number;card:MarketCardView};
export function takenBetween(before:GameView|null,after:GameView):Taken|null{
  if(!before||before.gameId!==after.gameId||before.round!==after.round||before.phase!=="MARKET")return null;
  const old=before.market?.purchases?.length??0,buy=after.market?.purchases?.at(-1);if(!buy||after.market!.purchases!.length!==old+1)return null;
  const was=before.market?.rows.find(r=>r.tier===buy.tier)?.slots??[],now=new Set(after.market!.rows.find(r=>r.tier===buy.tier)?.slots.map(c=>c?.instanceId)),index=was.findIndex(c=>c&&!now.has(c.instanceId));
  return index<0?null:{playerId:buy.playerId,tier:buy.tier,index,card:was[index]!};
}
export const TAKEN_MS=2600;
/** The card stays in its place, stamped with the buyer's name, before the next one appears. */
export function useTaken(view:GameView):Taken|null{
  const [taken,setTaken]=useState<Taken|null>(null),previous=useRef<GameView|null>(null);
  useEffect(()=>{const next=takenBetween(previous.current,view);previous.current=view;if(next)setTaken(next);},[view]);
  useEffect(()=>{if(!taken)return;const timer=setTimeout(()=>setTaken(null),TAKEN_MS);return()=>clearTimeout(timer);},[taken]);
  return taken;
}
/** The last purchase of the round, in words. */
export function LastPurchase({view,playerId}:{view:GameView;playerId:string}){
  const last=view.market?.purchases?.at(-1);if(!last||last.round!==view.round)return null;
  return <p className="market-last" role="status"><strong>{last.playerId===playerId?"Vous":view.players.find(p=>p.id===last.playerId)?.displayName??"Un joueur"}</strong> {last.playerId===playerId?"avez":"a"} pris {ONE[last.tier]}.</p>;
}
