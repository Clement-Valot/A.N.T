import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {MarketRecipe} from "./MarketRecipe";
import {selectedMarketCard,type MarketDraft} from "./market-draft";
import {MechanicChoice} from "./MechanicMarket";
import {familyLabel,tierLabel} from "./labels";
import {missingText,payments,purchaseBlock} from "./recipe-match";

export function MarketPreparation({view,draft,disabled,onToggleStack,onCancel,onConfirm,canConfirm=false,pending=false,onMechanicChange,early,onEarly}:{
  view:GameView;draft:MarketDraft;disabled:boolean;onToggleStack:(id:string)=>void;onCancel:()=>void;
  onConfirm?:()=>void;canConfirm?:boolean;pending?:boolean;
  /** Before my turn: buy as soon as it comes. */
  early?:boolean;onEarly?:()=>void;
  onMechanicChange?:(index:number|undefined)=>void;
}){
  const card=selectedMarketCard(view,draft);
  if(!card)return draft.notice?<p className="market-notice" role="status">{draft.notice}</p>:null;
  const ignored=draft.mechanicBypassRequirementIndex,block=purchaseBlock(view,draft),ways=payments(card,view.ownStacks,ignored);
  // Only the constructions that can pay for this card, plus anything already ticked.
  const usable=view.ownStacks?.filter(s=>!ways||ways.some(way=>way.includes(s.id))||draft.stacks.some(x=>x.id===s.id))??[];
  const advice=block==="missing"?missingText(card,view.ownStacks,ignored):block==="coins"?"Vous n’avez pas assez de pièces.":block==="choose"?"Choisissez ce que vous utilisez.":"";
  return <section className="market-preparation" aria-labelledby="market-preparation-heading">
    {draft.notice&&<p className="market-notice" role="status">{draft.notice}</p>}
    <h3 id="market-preparation-heading">{card.name} <span className="market-price">{Number.isFinite(card.cost)?`${card.cost} pièce${card.cost>1?"s":""}`:"Coût indisponible"} · {Number.isFinite(card.pm)?`${card.pm} PM`:"PM indisponibles"}</span></h3>
    {advice&&<p className="market-advice" role="status">{advice}</p>}
    <MarketRecipe key={card.instanceId} recipe={card.recipe}/>
    {card.recipe!==null&&(!view.ownStacks||usable.length>0)&&<fieldset disabled={disabled}>
      <legend>Constructions à utiliser</legend>
      {!view.ownStacks?<p>Arsenal indisponible.</p>:
        <div className="stack-picker">{usable.map(stack=><label className={`market-stack family-${stack.activeCard.families[0]??"UNIVERSAL"}`} key={stack.id}>
          <input type="checkbox" checked={draft.stacks.some(s=>s.id===stack.id)} onChange={()=>onToggleStack(stack.id)}/>
          <span><strong>{stack.activeCard.name}</strong><br/><span className="stack-kind">{tierLabel(stack.activeCard.tier)} · {stack.activeCard.families.map(familyLabel).join(" / ")} · </span>{stack.totalPM} PM{stack.sabotaged?" · Sabotée":""}</span>
        </label>)}</div>}
    </fieldset>}
    <MechanicChoice view={view} card={card} index={draft.mechanicBypassRequirementIndex} disabled={disabled} {...(onMechanicChange?{onChange:onMechanicChange}:{})}/>
    <div className="actions">
      {onEarly?<button type="button" aria-pressed={!!early} disabled={disabled} onClick={onEarly}>{early?"Achat prévu. Annuler ?":"Acheter dès mon tour"}</button>:<button type="button" disabled={disabled||!canConfirm||!onConfirm} onClick={onConfirm}>{pending?"Envoi en cours…":"Acheter cette carte"}</button>}
      <button type="button" className="secondary" disabled={pending} onClick={onCancel}>{onEarly?"Autre carte":"Annuler"}</button></div>
  </section>;
}
