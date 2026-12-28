import React from "react";
import type {GameView,MarketCardView} from "../../../packages/protocol/src/index";
import {mechanicChargeAvailable,mechanicPositions} from "./mechanic";
import {ingredientText} from "./MarketRecipe";

export function MechanicStatus({view}:{view:GameView}){
  if(view.own?.roleId!=="MECHANIC")return null;
  const counters=view.own.mechanic;
  const count=(value:number|null|undefined)=>typeof value==="number"?value:"Inconnu";
  return <section className="market-notice" aria-label="Pouvoir Marché du Mécanicien">
    <h3>Mécanicien</h3>
    {counters===undefined&&<p>Projection du pouvoir indisponible.</p>}
    <p>Charges de contournement restantes : <strong>{count(counters?.bypassCharges)}</strong></p>
    <p>Réductions de composants restantes : <strong>{count(counters?.componentDiscountsRemaining)}</strong></p>
    <p>Le serveur applique automatiquement la réduction des composants éligibles. Le prix affiché est déjà personnalisé.</p>
    {counters?.bypassCharges===0&&<p>Aucune charge de contournement restante.</p>}
  </section>;
}
export function MechanicChoice({view,card,index,disabled,onChange}:{view:GameView;card:MarketCardView;index:number|undefined;disabled:boolean;onChange?:(index:number|undefined)=>void}){
  if(view.own?.roleId!=="MECHANIC")return null;
  const positions=mechanicPositions(card),available=mechanicChargeAvailable(view)&&!!positions.length;
  return <fieldset disabled={disabled} className="market-mechanic">
    <legend>Mode d’achat</legend>
    <label><input type="radio" name="market-mode" checked={index===undefined} onChange={()=>onChange?.(undefined)}/> Achat normal</label>
    <label><input type="radio" name="market-mode" checked={index!==undefined} disabled={!available||!onChange} onChange={()=>onChange?.(positions[0])}/> Contournement Mécanicien</label>
    {!mechanicChargeAvailable(view)&&<p>Contournement indisponible : charge épuisée ou inconnue.</p>}
    {!positions.length&&<p>Aucune exigence contournable : la carte doit être une arme ou une arme lourde avec une branche contenant plusieurs exigences.</p>}
    {index!==undefined&&<>
      <label>Exigence à ignorer<select aria-label="Exigence à ignorer" value={index} onChange={e=>onChange?.(Number(e.target.value))}>{positions.map(position=><option key={position} value={position}>Position {position+1}</option>)}</select></label>
      <p>Ignorer l’exigence en position {index+1} dans une branche admissible :</p>
      <ul>{card.recipe?.branches.map((branch,i)=>branch.requirements.length>1&&branch.requirements[index]?<li key={i}>Branche {i+1} : {ingredientText(branch.requirements[index]!)}</li>:null)}</ul>
      <p>Une seule branche complète doit être satisfaite après ce retrait. Le serveur choisit une branche valide ; toutes ses autres exigences restent obligatoires.</p>
      <p>1 charge consommée uniquement après acceptation. Le prix transmis reste dû ; aucun coût d’énergie supplémentaire. Seules les piles proposées sont consommées, leurs PM sont conservés.</p>
    </>}
  </fieldset>;
}
