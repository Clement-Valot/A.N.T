import React, {useEffect, useState} from "react";
import type { CardTier, GameView, MarketCardView } from "../../../packages/protocol/src/index";
import { isOwnMarketTurn } from "./market";
import { recipeSummary } from "./MarketRecipe";
import {MarketPreparation} from "./MarketPreparation";
import {emptyMarketDraft,reconcileMarketDraft,selectedMarketCard} from "./market-draft";
import {payments,pickMarketStack,prepareMarketCard,purchaseBlock,withOnlyPayment} from "./recipe-match";
import type {MarketDraft} from "./market-draft";
import {purchaseMarketCommand} from "./market-command";
import {MechanicStatus} from "./MechanicMarket";
import {LastPurchase,MarketTurns,useTaken,waitText} from "./MarketTurns";
import {InventoryButton} from "./Inventory";
import {CardArt,Icon} from "./art";
import {familyLabel} from "./labels";

const tierNames: Record<CardTier, string> = {
  COMPONENT: "Composants",
  WEAPON: "Armes",
  HEAVY_WEAPON: "Armes lourdes",
  FORBIDDEN_ARSENAL: "Arsenal interdit"
};
const opening:Partial<Record<CardTier,number>>={HEAVY_WEAPON:3,FORBIDDEN_ARSENAL:5};

/** One tap on the whole card prepares it. The price check is only a hint; the server decides. */
export function MarketCard({card,selected,disabled,coins,lacking=false,onChoose}:{card:MarketCardView;selected:boolean;disabled:boolean;coins:number|null|undefined;lacking?:boolean;onChoose:()=>void}){
  const short=typeof coins==="number"&&card.cost>coins;
  return <article className={`market-card tier-${card.tier} family-${card.families[0]??"UNIVERSAL"}${selected?" market-card-selected":""}${short||lacking?" market-card-short":""}`} data-families={card.families.join(" ")}>
    <button type="button" className="market-select" aria-pressed={selected} disabled={disabled} onClick={onChoose}>
      <span className="market-art"><CardArt name={card.name} tier={card.tier} families={card.families}/>
        <span className="chip chip-cost">{Number.isFinite(card.cost)?<><Icon name="coin"/><b>{card.cost}</b><span className="sr-only">{card.cost>1?" pièces":" pièce"}</span></>:"Coût indisponible"}</span>
        <span className="chip chip-pm">{Number.isFinite(card.pm)?<b>{card.pm} PM</b>:"PM indisponibles"}</span></span>
      <span className={`market-name${card.name.trim().length>17?" market-name-long":""}`} lang="fr">{card.name}</span>
      <span className="market-families sr-only">{card.families.map(f=><span key={f} className={`family-tag family-${f}`}>{familyLabel(f)}</span>)}</span>
      <span className="market-need sr-only">{recipeSummary(card.recipe)}</span>
      {short&&<span className="market-missing sr-only">Trop chère</span>}
      {lacking&&<span className="market-missing sr-only">Construction manquante</span>}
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
  const [draft,setDraft]=useState(()=>emptyMarketDraft(view,playerId));
  // Once my turn is over there is nothing left to prepare: my own purchase is not a card I lost.
  const over=view.market?.turns?.some(t=>t.playerId===playerId&&(t.state==="BUILT"||t.state==="PASSED")),checked=reconcileMarketDraft(draft,view,playerId);
  const currentDraft=over&&checked.notice&&!checked.card?{...checked,notice:""}:checked;
  // Reconcile before rendering any selection; never show a stale draft for a frame.
  if(currentDraft!==draft)setDraft(currentDraft);
  const taken=useTaken(view);
  const [early,setEarly]=useState<{kind:"BUY"|"PASS";round:number}|null>(null);
  const ownTurn = isOwnMarketTurn(view, playerId),chosen=selectedMarketCard(view,currentDraft);
  // A choice made in advance lasts one round, and only while the same card is still there.
  const ordered=early&&early.round===view.round&&view.phase==="MARKET"&&(early.kind==="PASS"?!chosen:!!chosen&&!purchaseBlock(view,currentDraft))?early.kind:null;
  useEffect(()=>{
    if(!early)return;
    if(!ordered){setEarly(null);return;}
    if(!ownTurn||pending||syncState!=="ready")return;
    if(ordered==="PASS"&&canPass){setEarly(null);onPass();}
    if(ordered==="BUY"&&canPurchase&&onPurchase&&purchaseMarketCommand(view,playerId,currentDraft)){setEarly(null);onPurchase(currentDraft);}
  });
  if (view.phase !== "MARKET") return null;
  const later=!ownTurn&&(view.market?.turns?.some(t=>t.playerId===playerId&&t.state==="WAITING")??false);
  const selectionDisabled=syncState!=="ready"||pending||!view.own;
  const active = view.players.find(player => player.id === view.market?.activePlayerId);
  const rows=view.market?.rows??[];

  return (
    <section className="market-panel" aria-labelledby="market-heading" aria-busy={syncState === "loading"}>
      <h2 id="market-heading" className="sr-only" tabIndex={-1}>Marché</h2>
      {syncState === "loading" && <p className="market-notice" role="status">Chargement du Marché…</p>}
      {syncState === "offline" && <p className="market-notice" role="status">Connexion coupée : voici la dernière vue reçue. Reconnectez-vous pour l’actualiser.</p>}
      <MechanicStatus view={view}/>
      {!view.market?.rows.length && <p className="muted">Aucune rangée disponible.</p>}
      {!view.market && <p className="market-notice" role="status">Données du Marché indisponibles.</p>}
      {view.market?.rows.length && !view.market.rows.some(row => !row.locked && row.slots.some(Boolean)) ? <p className="muted">Aucune carte visible.</p> : null}
      <div className="market-news"><MarketTurns view={view} playerId={playerId}/><LastPurchase view={view} playerId={playerId}/><InventoryButton view={view} playerId={playerId}/></div>
      {/* Everything on sale at once: no shelf to open, nothing to scroll. */}
      {rows.length>0&&<div className="market-tiers">{rows.map(row => (
        <section className={`market-row${row.locked?" market-row-locked":""}`} data-tier={row.tier} key={row.tier}
          aria-label={`${tierNames[row.tier]}${row.locked ? " — verrouillée" : ""}`}>
          <h3>{row.locked&&<Icon name="lock"/>}{tierNames[row.tier]} {row.locked && <span className="market-lock"><span className="sr-only">Verrouillée. </span>{opening[row.tier]?`Manche ${opening[row.tier]}`:"Fermé"}</span>}</h3>
          {!row.locked&&<div className="market-slots">
            {row.slots.length === 0 && <p className="muted">Aucun emplacement visible.</p>}
            {row.slots.map((card, index) => taken?.tier===row.tier&&taken.index===index ? <div key={`taken:${taken.card.instanceId}`} className={`market-card market-taken tier-${taken.tier} family-${taken.card.families[0]??"UNIVERSAL"}`} aria-hidden="true"><span className="market-select"><span className="market-art"><CardArt name={taken.card.name} tier={taken.card.tier} families={taken.card.families}/></span><span className="market-name">{taken.card.name}</span></span><b className="taken-stamp">{taken.playerId===playerId?"Vous":view.players.find(p=>p.id===taken.playerId)?.displayName}</b></div> : card ? <MarketCard key={`${index}:${card.instanceId}`} card={card} coins={view.own?.resources?.coins} lacking={payments(card,view.ownStacks)?.length===0}
              selected={currentDraft.card?.instanceId===card.instanceId} disabled={selectionDisabled}
              onChoose={()=>setDraft(currentDraft.card?.instanceId===card.instanceId?emptyMarketDraft(view,playerId):prepareMarketCard(currentDraft,view,playerId,{instanceId:card.instanceId,tier:row.tier,slotIndex:index}))}/>
              : <div className="market-card market-empty" key={`empty:${index}`}><span className="sr-only">Emplacement {index + 1} — vide</span></div>)}
          </div>}
        </section>
      ))}</div>}
      <div className={`action-bar${ownTurn?" action-bar-own":""}`}>
        <p className={`market-turn${chosen?" sr-only":""}`} role="status">{ownTurn?<strong>C’est votre tour.</strong>:<><strong>{active?.displayName??"Personne"}</strong> est au marché. {waitText(view,playerId)}</>}
          {!chosen&&(ownTurn?" Choisissez une carte, ou passez.":later?" Choisissez dès maintenant : votre achat partira tout seul.":"")}</p>
        <MarketPreparation view={view} draft={currentDraft} disabled={selectionDisabled}
          onMechanicChange={index=>setDraft(withOnlyPayment({...currentDraft,stacks:[],mechanicBypassRequirementIndex:index,notice:""},view,playerId))}
          onToggleStack={id=>setDraft(pickMarketStack(currentDraft,view,playerId,id))}
          onCancel={()=>setDraft(emptyMarketDraft(view,playerId))}
          {...(onPurchase?{onConfirm:()=>onPurchase(currentDraft)}:{})}
          {...(later&&!purchaseBlock(view,currentDraft)&&onPurchase?{early:ordered==="BUY",onEarly:()=>setEarly(ordered==="BUY"?null:{kind:"BUY",round:view.round})}:{})}
          canConfirm={canPurchase&&!purchaseBlock(view,currentDraft)&&!!purchaseMarketCommand(view,playerId,currentDraft)} pending={pending}/>
        {(!chosen||pending)&&<div className="actions">
          {later&&!pending?<button type="button" className="secondary" aria-pressed={ordered==="PASS"} disabled={selectionDisabled} onClick={()=>setEarly(ordered==="PASS"?null:{kind:"PASS",round:view.round})}>{ordered==="PASS"?"Vous passerez. Annuler ?":"Passer dès mon tour"}</button>:<button type="button" className="secondary" disabled={syncState !== "ready" || !canPass || !ownTurn || pending} onClick={onPass}>
            {pending ? "Envoi en cours…" : "Passer mon tour"}
          </button>}
        </div>}
      </div>
    </section>
  );
}
