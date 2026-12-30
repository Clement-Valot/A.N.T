import type {ClientCommand,GameView,MarketPowerKind} from "../../../packages/protocol/src/index";

export const powerLabels:Record<MarketPowerKind,string>={STRATEGIST_PLAN_MARKET:"Achat planifié",SABOTEUR_MARKET_CARD:"Sabotage de carte",SABOTEUR_MARKET_PLAYER:"Sabotage de joueur"};
export const isMarketPower=(command:ClientCommand)=>command.type in powerLabels;
export const visiblePowerCards=(view:GameView)=>view.market?.rows.filter(row=>!row.locked).flatMap(row=>row.slots.flatMap(card=>card?[card]:[]))??[];
export function powerAvailability(view:GameView,playerId:string):string|null {
  const own=view.own,p=own?.marketPowers;
  if(!own||!p||!playerId||!view.players.some(player=>player.id===playerId))return "Données privées indisponibles.";
  if(view.phase!=="PREPARATION")return "À utiliser pendant la préparation.";
  if(own.preparation.ready)return "Préparation terminée.";
  if(own.roleId==="STRATEGIST"&&p.strategist){
    const s=p.strategist;
    if(s.usedThisRound===true)return "Pouvoir déjà utilisé cette manche.";
    if(s.chargesRemaining===0)return "Aucune charge restante.";
    if(s.usedThisRound!==false||s.chargesRemaining===null)return "Informations indisponibles pour le moment.";
    return null;
  }
  if(own.roleId==="SABOTEUR"&&p.saboteur){
    const s=p.saboteur;
    if(s.anySabotageUsedThisRound===true||s.marketUsedThisRound===true)return "Pouvoir déjà utilisé cette manche.";
    if(s.tokensRemaining===0)return "Aucun jeton disponible.";
    if(s.marketUses!==null&&s.marketUses>=2)return "Limite atteinte : deux sabotages du marché par partie.";
    if(s.tokensRemaining===null||s.marketUses===null||s.anySabotageUsedThisRound!==false||s.marketUsedThisRound!==false)return "Informations indisponibles pour le moment.";
    return null;
  }
  return "Informations indisponibles pour le moment.";
}
export function marketPowerCommand(view:GameView,playerId:string,kind:MarketPowerKind,target:string):ClientCommand|null {
  if(powerAvailability(view,playerId)||!target)return null;
  if(kind==="STRATEGIST_PLAN_MARKET"?view.own?.roleId!=="STRATEGIST":view.own?.roleId!=="SABOTEUR")return null;
  if(kind==="SABOTEUR_MARKET_PLAYER")return target!==playerId&&view.players.some(p=>p.id===target)?{type:kind,payload:{targetPlayerId:target}}:null;
  if(!visiblePowerCards(view).some(c=>c.instanceId===target))return null;
  if(kind==="SABOTEUR_MARKET_CARD"&&view.own?.marketPowers?.saboteur?.activeCardTargets.some(c=>c.cardInstanceId===target))return null;
  return {type:kind,payload:{cardInstanceId:target}};
}
export function powerError(message:string){
  switch(message){
    case "NO_CHARGES":return "Aucune charge disponible. Vérifiez les compteurs actualisés.";
    case "ABILITY_ALREADY_USED_THIS_ROUND":return "Pouvoir déjà utilisé cette manche.";
    case "MARKET_SABOTAGE_LIMIT":return "Limite des usages Marché atteinte.";
    case "CARD_NOT_VISIBLE":case "CARD_ALREADY_SABOTAGED_BY_PLAYER":return "Carte indisponible pour ce pouvoir. Choisissez une cible actualisée.";
    case "INVALID_TARGET":case "PLAYER_NOT_IN_GAME":return "Joueur ciblé invalide.";
    case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La programmation est fermée.";
    case "VERSION_CONFLICT":return "La partie a évolué. Vérifiez la vue actualisée avant de confirmer à nouveau.";
    default:return "Pouvoir refusé par le serveur. Vérifiez la vue et votre connexion.";
  }
}
