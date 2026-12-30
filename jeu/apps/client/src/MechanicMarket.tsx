import React from "react";
import type {GameView,MarketCardView} from "../../../packages/protocol/src/index";
import {mechanicChargeAvailable,mechanicPositions} from "./mechanic";
import {familyLabel,tierLabel} from "./labels";
import {payments} from "./recipe-match";

export function MechanicStatus({view}:{view:GameView}){
  if(view.own?.roleId!=="MECHANIC")return null;
  const counters=view.own.mechanic,bypass=counters?.bypassCharges,discount=counters?.componentDiscountsRemaining;
  if(!counters)return <section className="market-notice" aria-label="Pouvoir Marché du Mécanicien"><p>Pouvoir du Mécanicien indisponible.</p></section>;
  return <section className="market-notice" aria-label="Pouvoir Marché du Mécanicien">
    <p><strong>Mécanicien.</strong> {discount===1?"Votre prochain composant payant est à −1 pièce, déjà compté dans les prix.":discount?`Vos ${discount} prochains composants payants sont à −1 pièce, déjà compté dans les prix.`:discount===0?"Vos réductions sont utilisées.":"Réductions inconnues."} {bypass?"Une fois, vous pouvez vous passer d’une construction demandée.":bypass===0?"Vous avez déjà utilisé votre bricolage.":"Bricolage inconnu."}</p>
  </section>;
}
/** The requirement to go without: the one that makes the purchase possible with what I own. */
export function bypassPosition(view:GameView,card:MarketCardView):number|undefined{
  if(!mechanicChargeAvailable(view))return undefined;
  return mechanicPositions(card).find(i=>payments(card,view.ownStacks,i)?.length);
}
function skipped(card:MarketCardView,index:number):string{
  const names=new Set(card.recipe?.branches.flatMap(b=>{const need=b.requirements.length>1?b.requirements[index]:undefined;
    return need?.kind==="ACTIVE_CARD"&&need.tier?[`${need.tier==="COMPONENT"?"du":"de l’"}${need.tier==="COMPONENT"?" ":""}${tierLabel(need.tier).toLowerCase()}${need.family?` ${familyLabel(need.family)}`:""}`]:[];}));
  return names.size===1?[...names][0]!:"d’une construction demandée";
}
/** One button. It only appears when the power really helps with this card. */
export function MechanicChoice({view,card,index,disabled,onChange}:{view:GameView;card:MarketCardView;index:number|undefined;disabled:boolean;onChange?:(index:number|undefined)=>void}){
  if(view.own?.roleId!=="MECHANIC")return null;
  const useful=payments(card,view.ownStacks)?.length?undefined:bypassPosition(view,card),position=index??useful;
  if(position===undefined)return null;
  return <div className="market-mechanic">
    <button type="button" className="secondary" aria-pressed={index!==undefined} disabled={disabled||!onChange} onClick={()=>onChange?.(index===undefined?position:undefined)}>{index===undefined?`Me passer ${skipped(card,position)}`:"Ne plus m’en passer"}</button>
    <p>{index===undefined?"Pouvoir du Mécanicien, une seule fois dans la partie.":`Vous vous passez ${skipped(card,position)}. Le reste est utilisé, et votre pouvoir sera dépensé.`}</p>
  </div>;
}
