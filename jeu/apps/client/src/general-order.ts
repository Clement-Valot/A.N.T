import type {ClientCommand,GameView,GeneralOrder} from "../../../packages/protocol/src/index";
export const generalOrderLabels:Record<GeneralOrder,string>={ATTACK:"Attaque",DEFENSE:"Défense",INTEL:"Renseignement",EXERCISE:"Exercice"};
export function generalOrderCommand(view:GameView,order:GeneralOrder):ClientCommand|null{
 if(view.phase!=="PREPARATION"||view.own?.roleId!=="GENERAL"||view.own.preparation.ready||!view.own.preparation.generalOrder?.canProgram||!Object.hasOwn(generalOrderLabels,order))return null;
 return {type:"GENERAL_ORDER",payload:{order}};
}
export function generalOrderError(message:string){
 switch(message){
  case "ABILITY_ALREADY_USED_THIS_ROUND":return "Un ordre a déjà été programmé pour cette manche.";
  case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
  case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
  default:return "Ordre refusé par le serveur. Vérifiez la connexion et la vue actualisée.";
 }
}
