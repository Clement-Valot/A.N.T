import React, {useState} from "react";
import type { CardTier, GameView } from "../../../packages/protocol/src/index";
import { isOwnMarketTurn } from "./market";
import { MarketRecipe } from "./MarketRecipe";
import {MarketPreparation} from "./MarketPreparation";
import {chooseMarketCard,emptyMarketDraft,reconcileMarketDraft,toggleMarketStack} from "./market-draft";
import type {MarketDraft} from "./market-draft";
import {purchaseMarketCommand} from "./market-command";
import {MechanicStatus} from "./MechanicMarket";

const tierNames: Record<CardTier, string> = {
  COMPONENT: "Composants",
  WEAPON: "Armes",
  HEAVY_WEAPON: "Armes lourdes",
  FORBIDDEN_ARSENAL: "Arsenal interdit"
};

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
  const currentDraft=reconcileMarketDraft(draft,view,playerId);
  // Reconcile before rendering any selection; never show a stale draft for a frame.
  if(currentDraft!==draft)setDraft(currentDraft);
  if (view.phase !== "MARKET") return null;
  const selectionDisabled=syncState!=="ready"||pending||!view.own;
  const ownTurn = isOwnMarketTurn(view, playerId);
  const active = view.players.find(player => player.id === view.market?.activePlayerId);
  const resources=view.own?.resources;
  const balance=(value:number|null|undefined)=>typeof value==="number"&&Number.isFinite(value)?value:"Solde indisponible";

  return (
    <section className="market-panel" aria-labelledby="market-heading" aria-busy={syncState === "loading"}>
      <h2 id="market-heading" tabIndex={-1}>Marché</h2>
      <p className="muted">{onPurchase?"Préparez votre achat, puis confirmez pour le faire vérifier par le serveur.":"Préparez un choix local. Aucun achat ni construction ne sera envoyé."}</p>
      {syncState === "loading" && <p className="market-notice" role="status">Chargement du Marché… En attente de la vue du serveur.</p>}
      {syncState === "offline" && <p className="market-notice" role="status">Désynchronisation temporaire : la dernière vue reçue est affichée. Reconnectez-vous pour actualiser les données.</p>}
      <section className="market-resources" aria-labelledby="market-resources-heading">
        <h3 id="market-resources-heading">Mes ressources</h3>
        <dl>
          <div><dt>Pièces disponibles</dt><dd>{balance(resources?.coins)}</dd></div>
          <div><dt>Énergie disponible</dt><dd>{balance(resources?.energy)}</dd></div>
        </dl>
        {!view.own?<p className="muted">Les données privées du joueur ne sont pas disponibles.</p>:!resources?<p className="muted">Les soldes personnels ne sont pas disponibles dans la vue reçue.</p>:null}
      </section>
      <MechanicStatus view={view}/>
      <p className={`market-turn ${ownTurn ? "market-turn-own" : ""}`} role="status">
        {ownTurn ? "C’est votre tour." : "En attente de votre tour."}
        {" "}Joueur actif : <strong>{active?.displayName ?? view.market?.activePlayerId ?? "Aucun"}</strong>
      </p>
      {!view.market?.rows.length && <p className="muted">Aucune rangée disponible.</p>}
      {!view.market && <p className="market-notice" role="status">Données du Marché indisponibles. En attente d’une vue du serveur.</p>}
      {view.market?.rows.length && !view.market.rows.some(row => !row.locked && row.slots.some(Boolean)) ? <p className="muted">Aucune carte visible.</p> : null}
      {view.market?.rows.map(row => (
        <section className="market-row" data-tier={row.tier} key={row.tier}
          aria-label={`${tierNames[row.tier]}${row.locked ? " — verrouillée" : ""}`}>
          <h3>{tierNames[row.tier]} {row.locked && <span className="market-lock">Verrouillée</span>}</h3>
          {row.locked && <p className="muted">Cette rangée n’est pas encore accessible.</p>}
          <div className="market-slots">
            {!row.locked && row.slots.length === 0 && <p className="muted">Aucun emplacement visible.</p>}
            {!row.locked && row.slots.map((card, index) => card ? (
              <article className={`market-card${currentDraft.card?.instanceId===card.instanceId?" market-card-selected":""}`} data-families={card.families.join(" ")}
                key={`${index}:${card.instanceId}`}>
                <h4>{card.name}</h4>
                <p className="market-availability">{onPurchase?"Carte visible":"Visible · lecture seule"}</p>
                <p>Catégorie : {tierNames[card.tier]}</p>
                <p>Familles : {card.families.join(" · ") || "Aucune"}</p>
                {card.families.includes("UNIVERSAL") && <p className="muted">UNIVERSAL : famille polyvalente. Ce n’est pas une quatrième armée.</p>}
                <p>Votre prix : <strong>{Number.isFinite(card.cost) ? `${card.cost} pièces` : "Coût indisponible"}</strong></p>
                <p><strong>{Number.isFinite(card.pm) ? `${card.pm} PM` : "PM indisponibles"}</strong></p>
                <MarketRecipe recipe={card.recipe}/>
                <button type="button" className="market-select" aria-pressed={currentDraft.card?.instanceId===card.instanceId} disabled={selectionDisabled}
                  onClick={()=>setDraft(chooseMarketCard(currentDraft,view,playerId,{instanceId:card.instanceId,tier:row.tier,slotIndex:index}))}>
                  {currentDraft.card?.instanceId===card.instanceId?"Carte sélectionnée":"Préparer cette carte"}
                </button>
              </article>
            ) : (
              <div className="market-card market-empty" key={`empty:${index}`}>
                Emplacement {index + 1} — vide
              </div>
            ))}
          </div>
        </section>
      ))}
      <MarketPreparation view={view} draft={currentDraft} disabled={selectionDisabled}
        onMechanicChange={index=>setDraft({...currentDraft,mechanicBypassRequirementIndex:index,notice:""})}
        onToggleStack={id=>setDraft(toggleMarketStack(currentDraft,view,playerId,id))}
        onCancel={()=>setDraft(emptyMarketDraft(view,playerId))}
        {...(onPurchase?{onConfirm:()=>onPurchase(currentDraft)}:{})}
        canConfirm={canPurchase&&!!purchaseMarketCommand(view,playerId,currentDraft)} pending={pending}/>
      <div className="actions">
        <button type="button" disabled={syncState !== "ready" || !canPass || !ownTurn || pending} onClick={onPass}>
          {pending ? onPurchase?"Action Marché en cours…":"Passage en cours…" : "Passer mon tour"}
        </button>
      </div>
      {!onPurchase&&<p className="muted">Les achats seront disponibles dans un prochain incrément.</p>}
      <p className="muted">Chaque ingrédient d’une recette doit être une carte active distincte.</p>
    </section>
  );
}
