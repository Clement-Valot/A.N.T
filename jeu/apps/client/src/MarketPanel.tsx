import React, {useState} from "react";
import type { CardTier, GameView, MarketCardView } from "../../../packages/protocol/src/index";
import { isOwnMarketTurn } from "./market";
import { recipeSummary } from "./MarketRecipe";
import {MarketPreparation} from "./MarketPreparation";
import {chooseMarketCard,emptyMarketDraft,reconcileMarketDraft,selectedMarketCard,toggleMarketStack} from "./market-draft";
import type {MarketDraft} from "./market-draft";
import {purchaseMarketCommand} from "./market-command";
import {MechanicStatus} from "./MechanicMarket";
import {CardArt,Icon} from "./art";
import {familyLabel} from "./labels";

const tierNames: Record<CardTier, string> = {
  COMPONENT: "Composants",
  WEAPON: "Armes",
  HEAVY_WEAPON: "Armes lourdes",
  FORBIDDEN_ARSENAL: "Arsenal interdit"
};
const shelfNames:Record<CardTier,string>={COMPONENT:"Composants",WEAPON:"Armes",HEAVY_WEAPON:"Lourdes",FORBIDDEN_ARSENAL:"Interdit"};
const opening:Partial<Record<CardTier,number>>={HEAVY_WEAPON:3,FORBIDDEN_ARSENAL:5};
const pieces=(n:number)=>`${n} pièce${n>1?"s":""}`;

/** One tap on the whole card prepares it. The price check is only a hint; the server decides. */
export function MarketCard({card,selected,disabled,coins,onChoose}:{card:MarketCardView;selected:boolean;disabled:boolean;coins:number|null|undefined;onChoose:()=>void}){
  const missing=typeof coins==="number"&&card.cost>coins?card.cost-coins:0;
  return <article className={`market-card tier-${card.tier} family-${card.families[0]??"UNIVERSAL"}${selected?" market-card-selected":""}${missing?" market-card-short":""}`} data-families={card.families.join(" ")}>
    <button type="button" className="market-select" aria-pressed={selected} disabled={disabled} onClick={onChoose}>
      <span className="market-art"><CardArt name={card.name} tier={card.tier} families={card.families}/>
        <span className="chip chip-cost">{Number.isFinite(card.cost)?<><Icon name="coin"/><b>{card.cost}</b><span className="sr-only">{card.cost>1?" pièces":" pièce"}</span></>:"Coût indisponible"}</span>
        <span className="chip chip-pm">{Number.isFinite(card.pm)?<b>{card.pm} PM</b>:"PM indisponibles"}</span></span>
      <span className="market-name">{card.name}</span>
      <span className="market-families sr-only">{card.families.map(f=><span key={f} className={`family-tag family-${f}`}>{familyLabel(f)}</span>)}</span>
      <span className="market-need sr-only">{recipeSummary(card.recipe)}</span>
      {missing>0&&<span className="market-missing sr-only">Il manque {pieces(missing)}</span>}
    </button>
  </article>;
}

export function MarketPanel({ view, playerId, canPass, pending, onPass, syncState = "ready",onPurchase,canPurchase=false }: {
  view: GameView;
  playerId: string;
  canPass: boolean;
  pending: boolean;
  onPass: () => void;
  syncState?: "ready" | "loading" | "offline";
  onPurchase?:(draft:MarketDraft)=>void;canPurchase?:boolean;
}) {
  const [draft,setDraft]=useState(()=>emptyMarketDraft(view,playerId)),[tier,setTier]=useState<CardTier|null>(null);
  const currentDraft=reconcileMarketDraft(draft,view,playerId);
  // Reconcile before rendering any selection; never show a stale draft for a frame.
  if(currentDraft!==draft)setDraft(currentDraft);
  if (view.phase !== "MARKET") return null;
  const selectionDisabled=syncState!=="ready"||pending||!view.own;
  const ownTurn = isOwnMarketTurn(view, playerId);
  const active = view.players.find(player => player.id === view.market?.activePlayerId);
  const chosen=selectedMarketCard(view,currentDraft);

  const rows=view.market?.rows??[];
  // One shelf at a time keeps the step readable; the others are one tap away.
  const shown=rows.find(row=>row.tier===tier&&!row.locked)??rows.find(row=>!row.locked&&row.slots.some(Boolean))??rows[0];

  return (
    <section className="market-panel" aria-labelledby="market-heading" aria-busy={syncState === "loading"}>
      <h2 id="market-heading" className="sr-only" tabIndex={-1}>Marché</h2>
      {syncState === "loading" && <p className="market-notice" role="status">Chargement du Marché…</p>}
      {syncState === "offline" && <p className="market-notice" role="status">Connexion coupée : voici la dernière vue reçue. Reconnectez-vous pour l’actualiser.</p>}
      <MechanicStatus view={view}/>
      {!view.market?.rows.length && <p className="muted">Aucune rangée disponible.</p>}
      {!view.market && <p className="market-notice" role="status">Données du Marché indisponibles.</p>}
      {view.market?.rows.length && !view.market.rows.some(row => !row.locked && row.slots.some(Boolean)) ? <p className="muted">Aucune carte visible.</p> : null}
      {rows.length>0&&<div className="shelves" role="group" aria-label="Rayons du marché">{rows.map(row=>row.locked?<span key={row.tier} className="shelf shelf-locked">{shelfNames[row.tier]}<span className="market-lock"><Icon name="lock"/>{opening[row.tier]?`Manche ${opening[row.tier]}`:"Fermé"}</span></span>
        :<button key={row.tier} type="button" className="shelf" aria-pressed={row===shown} onClick={()=>setTier(row.tier)}>{shelfNames[row.tier]}</button>)}</div>}
      {rows.map(row => (
        <section className={`market-row${row.locked?" market-row-locked":""}`} data-tier={row.tier} key={row.tier} hidden={row!==shown}
          aria-label={`${tierNames[row.tier]}${row.locked ? " — verrouillée" : ""}`}>
          <h3 className="sr-only">{row.locked&&<Icon name="lock"/>}{tierNames[row.tier]} {row.locked && <span className="market-lock">{opening[row.tier]?`Verrouillée jusqu’à la manche ${opening[row.tier]}`:"Verrouillée"}</span>}</h3>
          {!row.locked&&<div className="market-slots">
            {row.slots.length === 0 && <p className="muted">Aucun emplacement visible.</p>}
            {row.slots.map((card, index) => card ? <MarketCard key={`${index}:${card.instanceId}`} card={card} coins={view.own?.resources?.coins}
              selected={currentDraft.card?.instanceId===card.instanceId} disabled={selectionDisabled}
              onChoose={()=>setDraft(currentDraft.card?.instanceId===card.instanceId?emptyMarketDraft(view,playerId):chooseMarketCard(currentDraft,view,playerId,{instanceId:card.instanceId,tier:row.tier,slotIndex:index}))}/>
              : <div className="market-card market-empty" key={`empty:${index}`}>Emplacement {index + 1} — vide</div>)}
          </div>}
        </section>
      ))}
      <div className={`action-bar${ownTurn?" action-bar-own":""}`}>
        <p className={`market-turn${chosen&&ownTurn?" sr-only":""}`} role="status">{ownTurn?<strong>C’est votre tour.</strong>:<>En attente de votre tour. <strong>{active?.displayName??"Personne"}</strong> est au marché.</>}
          {!chosen&&(ownTurn?" Choisissez une carte, ou passez.":" Vous pouvez déjà préparer un achat.")}</p>
        <MarketPreparation view={view} draft={currentDraft} disabled={selectionDisabled}
          onMechanicChange={index=>setDraft({...currentDraft,mechanicBypassRequirementIndex:index,notice:""})}
          onToggleStack={id=>setDraft(toggleMarketStack(currentDraft,view,playerId,id))}
          onCancel={()=>setDraft(emptyMarketDraft(view,playerId))}
          {...(onPurchase?{onConfirm:()=>onPurchase(currentDraft)}:{})}
          canConfirm={canPurchase&&!!purchaseMarketCommand(view,playerId,currentDraft)} pending={pending}/>
        {(!chosen||pending)&&<div className="actions">
          <button type="button" className="secondary" disabled={syncState !== "ready" || !canPass || !ownTurn || pending} onClick={onPass}>
            {pending ? "Envoi en cours…" : "Passer mon tour"}
          </button>
        </div>}
      </div>
    </section>
  );
}
