import {decisionKey} from "./decision-key";
import React,{useEffect,useState} from "react";
import type {ClientCommand,GameView,MarketPowerKind,MarketPowerHistoryEntry} from "../../../packages/protocol/src/index";
import {marketPowerCommand,powerAvailability,powerLabels,visiblePowerCards} from "./market-powers";
import {marketPowersPresent} from "./specialized-panels";

export function MarketPowersPanel({view,playerId,connected,pending,message,onSubmit}:{view:GameView;playerId:string;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
  const strategist=view.own?.roleId==="STRATEGIST",saboteur=view.own?.roleId==="SABOTEUR";
  const [kind,setKind]=useState<MarketPowerKind>(strategist?"STRATEGIST_PLAN_MARKET":"SABOTEUR_MARKET_CARD");
  const [target,setTarget]=useState("");const [confirming,setConfirming]=useState(false);
  const key=decisionKey(view);
  useEffect(()=>{setConfirming(false);},[key,pending,connected]);
  useEffect(()=>{setTarget("");setConfirming(false);setKind(strategist?"STRATEGIST_PLAN_MARKET":"SABOTEUR_MARKET_CARD");},[view.gameId,view.round,playerId,strategist]);
  useEffect(()=>{if(target&&(kind==="SABOTEUR_MARKET_PLAYER"?!view.players.some(p=>p.id===target&&p.id!==playerId):!visiblePowerCards(view).some(c=>c.instanceId===target))){setTarget("");setConfirming(false);}},[view,kind,target,playerId]);
  if(!marketPowersPresent(view))return null;
  const p=view.own?.marketPowers,s=strategist?p?.strategist:undefined,b=saboteur?p?.saboteur:undefined;
  const cards=visiblePowerCards(view),reason=powerAvailability(view,playerId),command=marketPowerCommand(view,playerId,kind,target);
  const disabled=!connected||pending||!!reason;
  const playerName=(id:string)=>view.players.find(p=>p.id===id)?.displayName??id;
  const cardName=(id:string)=>cards.find(c=>c.instanceId===id)?.name??id;
  const targetLabel=kind==="SABOTEUR_MARKET_PLAYER"?playerName(target):cardName(target);
  const count=(n:number|null|undefined)=>n??"Inconnu";
  const entry=(e:MarketPowerHistoryEntry)=><li key={e.id}>
    <strong>{powerLabels[e.kind]}</strong> · Manche {e.round} · {e.target.kind==="CARD"?e.target.name??e.target.cardInstanceId:playerName(e.target.targetPlayerId)}
    <p>{!e.result?"Programmation enregistrée — résultat en attente.":e.result.status==="APPLIED"?(e.kind==="STRATEGIST_PLAN_MARKET"?`Planification appliquée. Économie personnelle : ${e.result.coinsSaved??"indisponible"} pièce(s).`:"Sabotage déclenché lors d’un achat."):"Résolution sans effet."}
    {e.result&&<> Motif : {({PURCHASE:"Achat",PRICE_FLOOR:"Prix plancher",CARD_BOUGHT_BY_OTHER:"Carte achetée par un autre joueur",OTHER_CARD_BOUGHT:"Autre carte achetée",MARKET_PASSED:"Tour passé",TARGET_PASSED:"Cible ayant passé son tour",ROUND_CLOSED:"Manche terminée"} as const)[e.result.reason]} · Manche de résolution {e.result.round}.</>}</p>
  </li>;
  return <section className="market-powers military-panel" aria-label={strategist?"Pouvoir Marché du Stratège":"Pouvoirs Marché du Saboteur"} aria-busy={pending}>
    <h2 id="market-powers-heading" tabIndex={-1}>{strategist?"Planification du Stratège":"Sabotages du Marché"}</h2>
    {strategist?<p>Charges de planification restantes : {count(s?.chargesRemaining)}</p>:<><p>Jetons partagés restants : {count(b?.tokensRemaining)}</p><p>Usages Marché consommés : {count(b?.marketUses)} / 2</p></>}
    <p role="status">{pending?"Réponse authoritative attendue. Aucun nouvel envoi autorisé.":!connected?"Connexion indisponible. Resynchronisez avant toute programmation.":reason??"Pouvoir disponible."}</p>
    {message&&<p role="status">{message}</p>}
    {view.phase==="PREPARATION"&&<>
      <fieldset disabled={disabled||confirming}>
        <legend>Programmer mon pouvoir Marché</legend>
        {saboteur&&<><label htmlFor="market-power-kind">Type de sabotage</label><select id="market-power-kind" value={kind} onChange={e=>{setKind(e.target.value as MarketPowerKind);setTarget("");setConfirming(false);}}><option value="SABOTEUR_MARKET_CARD">Sabotage de carte</option><option value="SABOTEUR_MARKET_PLAYER">Sabotage de joueur</option></select></>}
        <label htmlFor="market-power-target">{kind==="SABOTEUR_MARKET_PLAYER"?"Joueur à saboter":"Carte visible ciblée"}</label>
        <select id="market-power-target" value={target} onChange={e=>setTarget(e.target.value)}>
          <option value="">Choisir une cible</option>
          {kind==="SABOTEUR_MARKET_PLAYER"?view.players.filter(p=>p.id!==playerId).map(p=><option key={p.id} value={p.id}>{p.displayName}</option>):cards.map(c=><option key={c.instanceId} value={c.instanceId}>{c.name} · {c.tier}</option>)}
        </select>
        {kind!=="SABOTEUR_MARKET_PLAYER"&&cards.length===0&&<p>Aucune carte visible disponible.</p>}
      </fieldset>
      {confirming?<div className="military-confirmation" role="group" aria-label="Confirmation du pouvoir Marché"><p>{powerLabels[kind]} : {targetLabel}. Une charge sera consommée après acceptation. Cette programmation sera verrouillée pour la manche.</p><div className="actions"><button disabled={disabled||!command} onClick={()=>{if(command&&!disabled){setConfirming(false);onSubmit(command);}}}>Confirmer mon pouvoir</button><button className="secondary" disabled={pending} onClick={()=>setConfirming(false)}>Revenir au choix</button></div></div>:<button disabled={disabled||!command} onClick={()=>setConfirming(true)}>Vérifier mon pouvoir</button>}
    </>}
    <h3>Programmations personnelles</h3>
    {p?.programming.length?<ul>{p.programming.map(entry)}</ul>:<p>Aucune programmation documentée.</p>}
    {s?.plannedCardInstanceId&&<p>Cible actuellement planifiée : {cardName(s.plannedCardInstanceId)}</p>}
    {b?.activeCardTargets.map(c=><p key={c.cardInstanceId}>Marqueur personnel de carte : {cardName(c.cardInstanceId)}</p>)}
    {b?.playerTargets.map((t,i)=><p key={i}>Sabotage personnel : {playerName(t.targetPlayerId)} · Manche {t.round} · {t.consumed?"Marqueur consommé":"Marqueur non consommé"}</p>)}
    <details><summary>Historique privé des pouvoirs</summary>
      <p>{p?.history.availability==="AVAILABLE"?"Historique disponible.":p?.history.availability==="PARTIAL"?"Historique partiel : les résultats anciens manquants sont indisponibles.":"Historique indisponible : aucun résultat ancien ne peut être déduit."}</p>
      {p?.history.entries.length?<ul>{p.history.entries.map(entry)}</ul>:<p>Aucun résultat documenté.</p>}
    </details>
  </section>;
}
