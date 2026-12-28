import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import type {MarketReceipt} from "./market-command";

export function MarketResult({view,playerId,message,receipt}:{view:GameView;playerId:string;message:string;receipt:MarketReceipt|null}){
  const ownReceipt=receipt?.gameId===view.gameId&&receipt.playerId===playerId?receipt:null;
  const acquired=ownReceipt?view.ownStacks?.find(s=>s.activeCard.instanceId===ownReceipt.instanceId):undefined;
  const consumed=acquired&&ownReceipt?.proposedStacks.every(s=>!view.ownStacks?.some(current=>current.id===s.id))?ownReceipt.proposedStacks:[];
  return message||ownReceipt?<section className="market-notice" role="status">
    {message&&<p>{message}</p>}
    {acquired&&<><p>Carte obtenue : <strong>{acquired.activeCard.name}</strong> · pile à {acquired.totalPM} PM.</p>
      {!!consumed.length&&<p>Piles consommées : {consumed.map(s=>`${s.name} (${s.id})`).join(" · ")}</p>}</>}
  </section>:null;
}
