import React,{useState} from "react";
import {PowerCard,timesLeft} from "./PowerCard";
import {preparationPanel} from "./specialized-panels";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

export function spyCounterIntelCommand(view:GameView,target:string):ClientCommand|null {
 const own=view.own,p=own?.spyCounterIntel;
 if(view.phase!=="PREPARATION"||own?.roleId!=="SPY"||own.preparation.ready||!p?.canProgram||!view.players.some(x=>x.id===target))return null;
 return {type:"SPY_COUNTER_INTEL",payload:{targetPlayerId:target}};
}
export function spyCounterIntelError(code:string){
 switch(code){
 case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
 case "NO_CHARGES":return "Aucune charge restante pour cette partie.";
 case "ABILITY_ALREADY_USED_THIS_ROUND":return "Votre protection est déjà programmée pour cette manche.";
 case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
 case "PLAYER_NOT_IN_GAME":case "INVALID_TARGET":return "Ce joueur n’est pas une cible disponible.";
 default:return "Protection refusée. Vérifiez la vue du serveur.";
 }
}
export function SpyCounterIntelPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(c:ClientCommand)=>void}){
 const [target,setTarget]=useState("");
 if(!preparationPanel(view,"SPY"))return null;
 const p=view.own.spyCounterIntel;
 const name=(id:string)=>view.players.find(x=>x.id===id)?.displayName??"Joueur indisponible";
 const status=p?.usedThisRound&&p.targetPlayerId?<p><strong>{name(p.targetPlayerId)}</strong> est protégé pour cette manche.</p>
  :!p||p.chargesRemaining===null||p.usedThisRound===null?<p>Informations indisponibles pour le moment.</p>:view.own.preparation.ready?<p>Préparation terminée.</p>:!p.canProgram?<p>Indisponible pour cette manche.</p>:null;
 return <PowerCard id="spy-counter-intel-heading" title="Contre-renseignement" text="Protégez un joueur, ou vous-même : le premier espionnage contre lui échoue pendant cette manche." left={timesLeft(p?.chargesRemaining)}
  connected={connected} pending={pending} message={message} status={status} pick={{target,onPick:setTarget,self:true}} command={spyCounterIntelCommand(view,target)}
  recap={`Protéger ${name(target)}. Utilisé même si personne ne l’espionne.`} confirm="Confirmer la protection" onSubmit={onSubmit}/>;
}
