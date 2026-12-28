import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

export function disinformationCommand(view:GameView,playerId:string,targetPlayerId:string,intelType:"ARMY"|"ROLE"):ClientCommand|null{
 const own=view.own,power=own?.preparation.doubleAgentDisinformation;
 if(view.phase!=="PREPARATION"||own?.roleId!=="DOUBLE_AGENT"||own.preparation.ready||power?.policy!=="SERVER_GENERATED"||power.used||power.chargesRemaining<=0||!own.preparation.availableActions.includes("DOUBLE_AGENT_DISINFORMATION"))return null;
 if((intelType!=="ARMY"&&intelType!=="ROLE")||!view.players.some(p=>p.id===playerId)||targetPlayerId===playerId||!view.players.some(p=>p.id===targetPlayerId))return null;
 return {type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId,intelType}};
}
export function disinformationError(message:string){
 switch(message){
  case "NO_CHARGES":return "La désinformation a déjà été utilisée ou aucune charge n’est disponible.";
  case "INVALID_TARGET":case "PLAYER_NOT_FOUND":return "Choisissez un autre joueur présent dans la partie.";
  case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
  case "DISINFORMATION_CONTRACT_MISMATCH":return "Contrat de désinformation incompatible. Resynchronisez la partie.";
  case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
  default:return "Désinformation refusée par le serveur. Vérifiez la connexion et la vue actualisée.";
 }
}
