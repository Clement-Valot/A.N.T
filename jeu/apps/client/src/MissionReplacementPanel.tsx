import React,{useState} from "react";
import {PowerCard,timesLeft} from "./PowerCard";
import {Choices} from "./Choices";
import {preparationPanel} from "./specialized-panels";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

export function missionReplacementCommand(view:GameView,currentMissionId:string,replacementMissionId:string):ClientCommand|null {
 const own=view.own;
 if(view.phase!=="PREPARATION"||own?.roleId!=="INTEL_OFFICER"||own.preparation.ready||own.missionDraft.replacementUsed!==false||!own.missionReplacement?.canReplace)return null;
 const option=own.missionReplacement.options.find(x=>x.currentMissionId===currentMissionId);
 if(!option?.replacements.some(x=>x.id===replacementMissionId))return null;
 return {type:"INTEL_OFFICER_REPLACE_MISSION",payload:{currentMissionId,replacementMissionId}};
}
export function missionReplacementError(code:string){
 switch(code){
 case "VERSION_CONFLICT":case "CONCURRENT_COMMAND_CONFLICT":return "La partie a évolué. Vérifiez la vue avant de confirmer à nouveau.";
 case "ABILITY_ALREADY_USED":return "Votre remplacement a déjà été utilisé pour cette partie.";
 case "MISSION_ALREADY_COMPLETED":return "Une mission terminée ne peut plus être remplacée.";
 case "MAX_ONE_COLLECTIVE_MISSION":return "Vous ne pouvez conserver qu’une mission collective.";
 case "INVALID_PHASE":case "PREPARATION_ALREADY_COMPLETED":return "La préparation est terminée. Vérifiez la vue actualisée.";
 default:return "Remplacement refusé. Vérifiez vos missions et les choix actualisés du serveur.";
 }
}
export function MissionReplacementPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(c:ClientCommand)=>void}){
 const [current,setCurrent]=useState(""),[replacement,setReplacement]=useState("");
 if(!preparationPanel(view,"INTEL_OFFICER"))return null;
 const own=view.own,menu=own.missionReplacement,used=own.missionDraft.replacementUsed;
 const option=menu?.options.find(x=>x.currentMissionId===current),chosen=option?.replacements.find(x=>x.id===replacement);
 const mission=(id:string)=>own.missionDraft.selected.find(m=>m.id===id)?.name??"Mission indisponible";
 const status=used===true?<p>Vos missions : <strong>{own.missionDraft.selected.map(m=>m.name).join(", ")}</strong>.</p>:!menu||typeof used!=="boolean"?<p>Informations indisponibles pour le moment.</p>
  :own.preparation.ready?<p>Préparation terminée.</p>:!menu.canReplace||!menu.options.some(x=>x.replacements.length)?<p>Aucun remplacement possible pour le moment.</p>:null;
 return <PowerCard id="mission-replacement-heading" title="Changer de mission" text="Remplacez une mission que vous n’avez pas encore accomplie." left={typeof used!=="boolean"?timesLeft(null):timesLeft(used?0:1)}
  connected={connected} pending={pending} message={message} status={status} command={missionReplacementCommand(view,current,replacement)}
  recap={`Remplacer « ${mission(current)} » par « ${chosen?.name??""} ».`} confirm="Confirmer le remplacement" onSubmit={onSubmit}>
  <p className="choice-title" id="replacement-current-title">Mission à abandonner</p>
  <Choices name="replacement-current" labelledBy="replacement-current-title" value={current} options={menu?.options.map(x=>[x.currentMissionId,mission(x.currentMissionId)] as const)??[]} onChange={v=>{setCurrent(v);setReplacement("");}}/>
  {option&&<><p className="choice-title" id="replacement-next-title">Nouvelle mission</p>
   <Choices name="replacement-next" labelledBy="replacement-next-title" value={replacement} options={option.replacements.map(m=>[m.id,`${m.name} · ${m.pmReward} PM`] as const)} onChange={setReplacement}/></>}
  {chosen?.description&&<p>{chosen.description}</p>}
 </PowerCard>;
}
