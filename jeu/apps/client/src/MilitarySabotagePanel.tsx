import React,{useState} from "react";
import {PowerCard} from "./PowerCard";
import {preparationPanel} from "./specialized-panels";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

/** The three sabotages share the same tokens. */
export const jetons=(n:number|null|undefined)=>typeof n!=="number"?"Nombre de jetons inconnu":`${n} jeton${n>1?"s":""} de sabotage`;
export function militarySabotageCommand(view:GameView,playerId:string,targetPlayerId:string):ClientCommand|null {
 const own=view.own,p=own?.marketPowers?.saboteur;
 if(view.phase!=="PREPARATION"||own?.roleId!=="SABOTEUR"||own.preparation.ready||typeof p?.tokensRemaining!=="number"||p.tokensRemaining<=0||p.anySabotageUsedThisRound!==false||targetPlayerId===playerId||!view.players.some(x=>x.id===targetPlayerId))return null;
 return {type:"SABOTEUR_MILITARY",payload:{targetPlayerId}};
}
export function militarySabotageError(code:string){
 switch(code){
 case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
 case "NO_CHARGES":return "Aucun jeton de sabotage restant.";
 case "ABILITY_ALREADY_USED_THIS_ROUND":return "Un sabotage a déjà été utilisé pendant cette manche.";
 case "NO_ELIGIBLE_ACTIVE_CARD":return "Le serveur refuse cette cible : aucune pile admissible.";
 case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
 default:return "Sabotage refusé. Vérifiez la cible et la vue actualisée du serveur.";
 }
}
export function MilitarySabotagePanel({view,playerId,connected,pending,message,onSubmit}:{view:GameView;playerId:string;connected:boolean;pending:boolean;message:string;onSubmit:(c:ClientCommand)=>void}){
 const [target,setTarget]=useState("");
 if(!preparationPanel(view,"SABOTEUR"))return null;
 const p=view.own.marketPowers?.saboteur,decision=view.own.militarySabotage?.round===view.round?view.own.militarySabotage:null;
 const known=typeof p?.tokensRemaining==="number"&&typeof p.anySabotageUsedThisRound==="boolean";
 const name=(id:string)=>view.players.find(x=>x.id===id)?.displayName??"Joueur indisponible";
 const status=decision?<p>Sabotage lancé contre <strong>{name(decision.targetPlayerId)}</strong>. Son effet reste secret, même pour vous.</p>
  :p?.anySabotageUsedThisRound===true?<p>Un seul sabotage par manche : le vôtre est déjà lancé.</p>
  :!known?<p>Informations indisponibles pour le moment.</p>:view.own.preparation.ready?<p>Préparation terminée.</p>:p!.tokensRemaining!<=0?<p>Vous n’avez plus de jeton.</p>:null;
 return <PowerCard id="military-sabotage-heading" title="Saboter une construction" text="−2 Force sur une construction de l’adversaire, tirée au hasard, tant qu’il ne la répare pas." left={jetons(p?.tokensRemaining)}
  connected={connected} pending={pending} message={message} status={status} pick={{target,onPick:setTarget}} command={militarySabotageCommand(view,playerId,target)}
  recap={`Saboter ${name(target)}. Le jeton est dépensé, même sans effet.`} confirm="Confirmer le sabotage" onSubmit={onSubmit}/>;
}
