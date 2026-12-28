import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

export function repairCommand(view:GameView,stackId:string):ClientCommand|null {
  if(view.phase!=="PREPARATION"||!view.own||view.own.preparation.ready||!view.ownStacks?.some(s=>s.id===stackId&&s.sabotaged))return null;
  return {type:"REPAIR_SABOTAGE",payload:{stackId}};
}
export function repairError(message:string):string {
  switch(message){
    case "INSUFFICIENT_COINS":return "Pièces insuffisantes : une réparation coûte 1 pièce.";
    case "STACK_NOT_SABOTAGED":return "Pile inconnue, étrangère ou déjà non sabotée. Vérifiez la vue actualisée.";
    case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée : réparation indisponible.";
    case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
    default:return "Réparation refusée par le serveur. Vérifiez la vue et la connexion.";
  }
}
