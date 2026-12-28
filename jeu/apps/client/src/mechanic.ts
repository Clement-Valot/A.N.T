import type {GameView,MarketCardView} from "../../../packages/protocol/src/index";
/** Structural choices only. No ingredient matching, price or feasibility calculation. */
export function mechanicPositions(card:MarketCardView|null|undefined):number[]{
  if(!card||!(["WEAPON","HEAVY_WEAPON"] as string[]).includes(card.tier))return [];
  return [...new Set(card.recipe?.branches.flatMap(b=>b.requirements.length>1?b.requirements.map((_,i)=>i):[])??[])];
}
export function mechanicChargeAvailable(view:GameView){
  const count=view.own?.mechanic?.bypassCharges;
  return view.own?.roleId==="MECHANIC"&&typeof count==="number"&&Number.isInteger(count)&&count>0;
}
