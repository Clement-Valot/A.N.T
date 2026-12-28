import type {ArmyId,RoleId,ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {ARMIES,SOLDIER_ROLE,SPECIAL_ROLES} from "../../../packages/game-data/src/index";

export function coverValues(view:GameView,type:"ARMY"|"ROLE"){
  return (type==="ARMY"?ARMIES:[SOLDIER_ROLE,...SPECIAL_ROLES]).filter(v=>v!==(type==="ARMY"?view.own?.armyId:view.own?.roleId));
}
export function coverCommand(view:GameView,type:"ARMY"|"ROLE",value=""):ClientCommand|null{
  const own=view.own,cover=own?.preparation.doubleAgentCover;
  if(view.phase!=="PREPARATION"||own?.roleId!=="DOUBLE_AGENT"||own.preparation.ready||!own.preparation.availableActions.includes("DOUBLE_AGENT_COVER")||!cover)return null;
  if(type!=="ARMY"&&type!=="ROLE")return null;
  if(cover.policy==="SERVER_GENERATED")return {type:"DOUBLE_AGENT_COVER",payload:{intelType:type}};
  if(!coverValues(view,type).includes(value as ArmyId|RoleId))return null;
  return {type:"DOUBLE_AGENT_COVER",payload:{intelType:type,value:value as ArmyId|RoleId}};
}
export function coverError(message:string){
  switch(message){
    case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
    case "NO_CHARGES":return "Aucune charge de couverture disponible.";
    case "ABILITY_ALREADY_USED_THIS_ROUND":return "Une couverture a déjà été programmée pour cette manche.";
    case "COVER_CONTRACT_MISMATCH":return "Contrat de couverture incompatible. Resynchronisez la partie.";
    case "COVER_MUST_BE_FALSE":case "INVALID_COVER_VALUE":return "La fausse identité choisie est invalide pour votre couverture personnelle.";
    case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
    default:return "Couverture refusée par le serveur. Vérifiez la connexion et la vue actualisée.";
  }
}
