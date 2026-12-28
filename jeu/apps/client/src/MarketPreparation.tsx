import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {MarketRecipe} from "./MarketRecipe";
import {selectedMarketCard,type MarketDraft} from "./market-draft";
import {MechanicChoice} from "./MechanicMarket";

export function MarketPreparation({view,draft,disabled,onToggleStack,onCancel,onConfirm,canConfirm=false,pending=false,onMechanicChange}:{
  view:GameView;draft:MarketDraft;disabled:boolean;onToggleStack:(id:string)=>void;onCancel:()=>void;
  onConfirm?:()=>void;canConfirm?:boolean;pending?:boolean;
  onMechanicChange?:(index:number|undefined)=>void;
}){
  const card=selectedMarketCard(view,draft);
  return <section className="market-preparation" aria-labelledby="market-preparation-heading">
    <h3 id="market-preparation-heading">Préparation locale</h3>
    {draft.notice&&<p className="market-notice" role="status">{draft.notice}</p>}
    {!card?<p className="muted">Choisissez une carte visible pour préparer votre achat.</p>:<>
      <h4>{card.name}</h4>
      <p>Prix transmis : <strong>{Number.isFinite(card.cost)?`${card.cost} pièces`:"Coût indisponible"}</strong> · <strong>{Number.isFinite(card.pm)?`${card.pm} PM`:"PM indisponibles"}</strong></p>
      <MarketRecipe key={card.instanceId} recipe={card.recipe}/>
      {card.recipe!==null&&<fieldset disabled={disabled}>
        <legend>Mes piles personnelles</legend>
        <p className="muted">Choisissez les piles que vous souhaitez proposer. Leur compatibilité doit être vérifiée par le serveur.</p>
        {!view.ownStacks?<p>Piles personnelles indisponibles.</p>:view.ownStacks.length===0?<p>Aucune pile personnelle.</p>:
          view.ownStacks.map(stack=><label className="market-stack" key={stack.id}>
            <input type="checkbox" checked={draft.stacks.some(s=>s.id===stack.id)} onChange={()=>onToggleStack(stack.id)}/>
            <span><strong>{stack.activeCard.name}</strong> · {stack.activeCard.families.join(" · ")}<br/>
              Pile {stack.id} · {stack.totalPM} PM conservés · {stack.consumedCardCount} carte(s) sous le sommet{stack.sabotaged?" · Sabotée":""}
            </span>
          </label>)}
      </fieldset>}
      <h4>Piles sélectionnées</h4>
      {draft.stacks.length?<ul>{draft.stacks.map(s=>{
        const stack=view.ownStacks?.find(x=>x.id===s.id);
        return stack?<li key={s.id}>{stack.activeCard.name} — pile {stack.id}</li>:null;
      })}</ul>:<p>Aucune pile sélectionnée.</p>}
      <MechanicChoice view={view} card={card} index={draft.mechanicBypassRequirementIndex} disabled={disabled} {...(onMechanicChange?{onChange:onMechanicChange}:{})}/>
      <p className="market-notice">{onConfirm?"La confirmation envoie l’achat au serveur et termine votre tour s’il est accepté. La recette et le débit seront vérifiés par le serveur.":"Construction non validée. Aucun achat envoyé et aucune ressource déduite."}</p>
      <div className="actions"><button type="button" disabled={pending} onClick={onCancel}>Annuler la préparation</button>
        <button type="button" disabled={disabled||!canConfirm||!onConfirm} onClick={onConfirm}>{pending?"Action Marché en cours…":onConfirm?"Confirmer l’achat et la construction":"Confirmation indisponible"}</button></div>
    </>}
  </section>;
}
