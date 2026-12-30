import React,{useState} from "react";
import {PowerCard,timesLeft} from "./PowerCard";
import {preparationPanel} from "./specialized-panels";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

export function diplomatCommand(view:GameView,targetPlayerId:string):ClientCommand|null{
 if(view.phase!=="PREPARATION"||view.own?.roleId!=="DIPLOMAT"||view.own.preparation.ready||!view.own.diplomatProtection?.canProgram||!view.players.some(p=>p.id===targetPlayerId))return null;
 return {type:"DIPLOMAT_PROTECT",payload:{targetPlayerId}};
}
export function diplomatError(message:string){
 switch(message){
  case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
  case "NO_CHARGES":return "Aucune protection restante pour cette partie.";
  case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
  default:return "Protection refusée. Vérifiez les choix et la vue actualisée du serveur.";
 }
}
export function DiplomatPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(c:ClientCommand)=>void}){
 const [target,setTarget]=useState("");
 if(!preparationPanel(view,"DIPLOMAT"))return null;
 const power=view.own.diplomatProtection,name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??"Joueur indisponible";
 const status=!power?<p>Informations indisponibles pour le moment.</p>:power.targetPlayerId?<p><strong>{name(power.targetPlayerId)}</strong> est protégé pour cette manche.</p>
  :view.own.preparation.ready?<p>Préparation terminée.</p>:!power.canProgram?<p>Protection indisponible ou déjà utilisée.</p>:null;
 return <PowerCard id="diplomat-heading" title="Protection" text="Protégez un joueur, ou vous-même : −2 Force à toutes les attaques contre lui pendant cette manche." left={timesLeft(power?.chargesRemaining)}
  connected={connected} pending={pending} message={message} status={status} pick={{target,onPick:setTarget,self:true}} command={diplomatCommand(view,target)}
  recap={`Protéger ${name(target)} pendant cette manche.`} confirm="Confirmer la protection" onSubmit={onSubmit}/>;
}
