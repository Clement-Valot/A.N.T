import React,{useState} from "react";
import {PowerCard,timesLeft} from "./PowerCard";
import {Choices} from "./Choices";
import {preparationPanel} from "./specialized-panels";
import {intelTypeLabel} from "./labels";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

const types=["FORCE","ROLE","ARMY"] as const;
export function spyClandestineCommand(view:GameView,playerId:string,target:string,intelType:string):ClientCommand|null {
 const own=view.own,p=own?.spyClandestine;
 if(view.phase!=="PREPARATION"||own?.roleId!=="SPY"||own.preparation.ready||!p?.canProgram||!p.usedTargetPlayerIds||target===playerId||!view.players.some(x=>x.id===target)||p.usedTargetPlayerIds.includes(target)||!types.some(t=>t===intelType))return null;
 return {type:"SPY_CLANDESTINE_INTEL",payload:{targetPlayerId:target,intelType:intelType as typeof types[number]}};
}
export function spyClandestineError(code:string){
 switch(code){
 case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
 case "CLANDESTINE_TARGET_ALREADY_USED":return "Cette cible a déjà été utilisée pour votre réseau clandestin.";
 case "NO_CHARGES":return "Aucune utilisation restante pour cette partie.";
 case "ABILITY_ALREADY_USED_THIS_ROUND":return "Un renseignement clandestin est déjà programmé pour cette manche.";
 case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
 default:return "Programmation refusée. Vérifiez les choix et la vue du serveur.";
 }
}
export function SpyClandestinePanel({view,playerId,connected,pending,message,onSubmit}:{view:GameView;playerId:string;connected:boolean;pending:boolean;message:string;onSubmit:(c:ClientCommand)=>void}){
 const [target,setTarget]=useState(""),[type,setType]=useState("");
 if(!preparationPanel(view,"SPY"))return null;
 const p=view.own.spyClandestine,used=p?.usedTargetPlayerIds??[];
 const name=(id:string)=>view.players.find(x=>x.id===id)?.displayName??"Joueur indisponible";
 const status=p?.programming?<p>Espionnage prévu : <strong>{name(p.programming.targetPlayerId)}, {intelTypeLabel(p.programming.intelType)}</strong>. Réponse en fin de manche.</p>
  :!p||p.chargesRemaining===null||p.usedTargetPlayerIds===null?<p>Informations indisponibles pour le moment.</p>:view.own.preparation.ready?<p>Préparation terminée.</p>:!p.canProgram?<p>Indisponible pour cette manche.</p>:null;
 return <PowerCard id="spy-clandestine-heading" title="Réseau clandestin" text="Un renseignement gratuit sur un adversaire, reçu en fin de manche. Jamais deux fois sur le même." left={timesLeft(p?.chargesRemaining)}
  connected={connected} pending={pending} message={message} status={status} pick={{target,onPick:setTarget,excluded:used}} command={spyClandestineCommand(view,playerId,target,type)}
  recap={`Espionner ${name(target)} : ${intelTypeLabel(type)}.`} confirm="Confirmer l’espionnage" onSubmit={onSubmit}>
  <Choices name="clandestine-type" value={type} options={types.map(t=>[t,intelTypeLabel(t)] as const)} onChange={setType}/>
  {used.length>0&&<p className="muted">Déjà espionné : {used.map(name).join(", ")}.</p>}
 </PowerCard>;
}
