import React,{useState} from "react";
import {PowerCard,timesLeft} from "./PowerCard";
import {Choices} from "./Choices";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {disinformationCommand} from "./disinformation";
import {disinformationProjection} from "./specialized-panels";

export function DisinformationPanel({view,playerId,connected,pending,message,onSubmit}:{view:GameView;playerId:string;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
 const [target,setTarget]=useState(""),[type,setType]=useState<"ARMY"|"ROLE">("ARMY");
 const power=disinformationProjection(view);
 if(!power)return null;
 const own=view.own!,program=power.programming,name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??id;
 const status=program?<p>Désinformation prête sur <strong>{name(program.targetPlayerId)}</strong> : {program.intelType==="ARMY"?"Armée":"Rôle"}.</p>:power.used||power.chargesRemaining<=0?<p>Vous avez déjà utilisé ce pouvoir.</p>
  :view.phase!=="PREPARATION"||own.preparation.ready?<p>Préparation terminée.</p>:!own.preparation.availableActions.includes("DOUBLE_AGENT_DISINFORMATION")?<p>Indisponible pour cette manche.</p>:null;
 return <PowerCard id="disinformation-heading" title="Désinformation" text="Le premier joueur qui espionne l’armée, ou le rôle, de votre cible reçoit une fausse réponse pendant cette manche." left={timesLeft(power.chargesRemaining)}
  connected={connected} pending={pending} message={message} status={status} pick={{target,onPick:setTarget}} command={disinformationCommand(view,playerId,target,type)}
  recap={`Fausser ${type==="ARMY"?"l’armée":"le rôle"} de ${name(target)}. Vous ne saurez pas quelle fausse réponse est donnée.`} confirm="Confirmer la désinformation" onSubmit={onSubmit}>
  <Choices name="disinformation-type" value={type} options={[["ARMY","Son armée"],["ROLE","Son rôle"]]} onChange={v=>setType(v as typeof type)}/>
 </PowerCard>;
}
