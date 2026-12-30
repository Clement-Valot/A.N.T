import React,{useEffect,useState} from "react";
import type {ClientCommand,GameView,MarketPowerKind,MarketPowerHistoryEntry} from "../../../packages/protocol/src/index";
import {marketPowerCommand,powerAvailability,powerLabels,visiblePowerCards} from "./market-powers";
import {PowerCard,timesLeft} from "./PowerCard";
import {jetons} from "./MilitarySabotagePanel";
import {MarketCard} from "./MarketPanel";
import {Choices} from "./Choices";
import {marketPowersPresent} from "./specialized-panels";

const WHY={PURCHASE:"achat",PRICE_FLOOR:"la carte était déjà gratuite",CARD_BOUGHT_BY_OTHER:"un autre joueur l’a achetée",OTHER_CARD_BOUGHT:"vous avez acheté une autre carte",MARKET_PASSED:"vous avez passé votre tour",TARGET_PASSED:"ce joueur a passé son tour",ROUND_CLOSED:"la manche est finie"} as const;
export function MarketPowersPanel({view,playerId,connected,pending,message,onSubmit}:{view:GameView;playerId:string;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
  const strategist=view.own?.roleId==="STRATEGIST",saboteur=view.own?.roleId==="SABOTEUR";
  const [kind,setKind]=useState<MarketPowerKind>(strategist?"STRATEGIST_PLAN_MARKET":"SABOTEUR_MARKET_CARD");
  const [target,setTarget]=useState("");
  useEffect(()=>{if(target&&(kind==="SABOTEUR_MARKET_PLAYER"?!view.players.some(p=>p.id===target&&p.id!==playerId):!visiblePowerCards(view).some(c=>c.instanceId===target)))setTarget("");},[view,kind,target,playerId]);
  if(!marketPowersPresent(view))return null;
  const p=view.own?.marketPowers,s=strategist?p?.strategist:undefined,b=saboteur?p?.saboteur:undefined;
  const cards=visiblePowerCards(view),reason=powerAvailability(view,playerId),command=marketPowerCommand(view,playerId,kind,target);
  const playerName=(id:string)=>view.players.find(p=>p.id===id)?.displayName??id;
  const cardName=(id:string)=>cards.find(c=>c.instanceId===id)?.name??id;
  const onPlayer=kind==="SABOTEUR_MARKET_PLAYER",done=p?.programming??[],past=p?.history.entries.filter(e=>!done.some(d=>d.id===e.id))??[];
  const entry=(e:MarketPowerHistoryEntry)=><li key={e.id}>
    <strong>{powerLabels[e.kind]}</strong>, manche {e.round} : {e.target.kind==="CARD"?e.target.name??"carte inconnue":playerName(e.target.targetPlayerId)}.{" "}
    {!e.result?"Résultat en attente.":e.result.status!=="APPLIED"?`Sans effet : ${WHY[e.result.reason]}.`:e.kind==="STRATEGIST_PLAN_MARKET"?`Économie : ${e.result.coinsSaved??"montant inconnu"}${typeof e.result.coinsSaved==="number"?` pièce${e.result.coinsSaved>1?"s":""}`:""}.`:"Réussi : l’acheteur a payé plus cher."}
  </li>;
  const programmed=done.length?<ul className="power-log">{done.map(entry)}</ul>:null;
  const history=<details className="power-history"><summary>Mes résultats passés</summary>
    {p?.history.availability!=="AVAILABLE"&&<p>{p?.history.availability==="PARTIAL"?"Historique partiel : les plus anciens résultats manquent.":"Historique indisponible."}</p>}
    {past.length?<ul className="power-log">{past.map(entry)}</ul>:<p>Aucun pour l’instant.</p>}</details>;
  const status=programmed??(reason?<p>{reason}</p>:null);
  return <><PowerCard id="market-powers-heading" title={strategist?"Achat planifié":"Saboter le marché"}
    text={strategist?"Choisissez une carte visible : si vous l’achetez cette manche, elle vous coûte 1 pièce de moins.":onPlayer?"Votre cible paiera 1 pièce de plus sur son achat de cette manche.":"Une carte ou un joueur : l’achat coûtera 1 pièce de plus."}
    left={strategist?timesLeft(s?.chargesRemaining):`${jetons(b?.tokensRemaining)}${typeof b?.marketUses==="number"?`, ${Math.max(0,2-b.marketUses)} au marché`:""}`}
    connected={connected} pending={pending} message={message} status={status} {...(onPlayer?{pick:{target,onPick:setTarget}}:{})} command={command}
    recap={strategist?`Planifier l’achat de ${cardName(target)}.`:onPlayer?`Faire payer 1 pièce de plus à ${playerName(target)}.`:`Rendre ${cardName(target)} plus chère de 1 pièce, pour son prochain acheteur.`}
    confirm={strategist?"Confirmer l’achat planifié":"Confirmer le sabotage du marché"} onSubmit={onSubmit}>
    {saboteur&&<Choices name="market-power-kind" value={kind} options={[["SABOTEUR_MARKET_CARD","Une carte"],["SABOTEUR_MARKET_PLAYER","Un joueur"]]} onChange={v=>{setKind(v as MarketPowerKind);setTarget("");}}/>}
    {!onPlayer&&(cards.length?<div className="market-slots">{cards.map(c=><MarketCard key={c.instanceId} card={c} selected={target===c.instanceId} disabled={!connected||pending} coins={null} onChoose={()=>setTarget(c.instanceId)}/>)}</div>:<p>Aucune carte visible.</p>)}
  </PowerCard>{history}</>;
}
