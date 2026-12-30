import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";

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
    return <li key={t.playerId} className={`turn-${t.state.toLowerCase()}${t.playerId===playerId?" turn-me":""}`} aria-current={t.state==="ACTIVE"?"step":undefined}><span>{name}</span><span className="sr-only">, {STATE[t.state]}</span></li>;})}</ol>;
}
