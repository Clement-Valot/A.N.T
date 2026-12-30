import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {MarketRecipe} from "./MarketRecipe";
import {selectedMarketCard,type MarketDraft} from "./market-draft";
import {MechanicChoice} from "./MechanicMarket";
import {familyLabel,tierLabel} from "./labels";

export function MarketPreparation({view,draft,disabled,onToggleStack,onCancel,onConfirm,canConfirm=false,pending=false,onMechanicChange}:{
  view:GameView;draft:MarketDraft;disabled:boolean;onToggleStack:(id:string)=>void;onCancel:()=>void;
  onConfirm?:()=>void;canConfirm?:boolean;pending?:boolean;
  onMechanicChange?:(index:number|undefined)=>void;
}){
  const card=selectedMarketCard(view,draft);
  if(!card)return draft.notice?<p className="market-notice" role="status">{draft.notice}</p>:null;
  return <section className="market-preparation" aria-labelledby="market-preparation-heading">
    {draft.notice&&<p className="market-notice" role="status">{draft.notice}</p>}
    <h3 id="market-preparation-heading">{card.name} <span className="market-price">{Number.isFinite(card.cost)?`${card.cost} pièce${card.cost>1?"s":""}`:"Coût indisponible"} · {Number.isFinite(card.pm)?`${card.pm} PM`:"PM indisponibles"}</span></h3>
    <MarketRecipe key={card.instanceId} recipe={card.recipe}/>
    {card.recipe!==null&&<fieldset disabled={disabled}>
      <legend className={view.ownStacks?.length===0?"sr-only":undefined}>Constructions à utiliser</legend>
      {!view.ownStacks?<p>Arsenal indisponible.</p>:view.ownStacks.length===0?<p>Votre arsenal est vide : cette carte demande d’abord une autre construction.</p>:
        <div className="stack-picker">{view.ownStacks.map(stack=><label className={`market-stack family-${stack.activeCard.families[0]??"UNIVERSAL"}`} key={stack.id}>
          <input type="checkbox" checked={draft.stacks.some(s=>s.id===stack.id)} onChange={()=>onToggleStack(stack.id)}/>
          <span><strong>{stack.activeCard.name}</strong><br/><span className="stack-kind">{tierLabel(stack.activeCard.tier)} · {stack.activeCard.families.map(familyLabel).join(" / ")} · </span>{stack.totalPM} PM{stack.sabotaged?" · Sabotée":""}</span>
        </label>)}</div>}
    </fieldset>}
    <MechanicChoice view={view} card={card} index={draft.mechanicBypassRequirementIndex} disabled={disabled} {...(onMechanicChange?{onChange:onMechanicChange}:{})}/>
    <div className="actions">
      <button type="button" disabled={disabled||!canConfirm||!onConfirm} onClick={onConfirm}>{pending?"Envoi en cours…":"Acheter cette carte"}</button>
      <button type="button" className="secondary" disabled={pending} onClick={onCancel}>Annuler</button></div>
  </section>;
}
