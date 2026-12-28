import {decisionKey} from "./decision-key";
import {preparationPanel} from "./specialized-panels";
import React,{useEffect,useRef,useState} from "react";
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
 const [current,setCurrent]=useState(""),[replacement,setReplacement]=useState(""),[confirm,setConfirm]=useState(false),sent=useRef(false);
 useEffect(()=>{setCurrent("");setReplacement("");setConfirm(false);sent.current=false;},[view.gameId,view.round]);
 const key=decisionKey(view);
 useEffect(()=>{setConfirm(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 if(!preparationPanel(view,"INTEL_OFFICER"))return null;
 const own=view.own,menu=own.missionReplacement,used=own.missionDraft.replacementUsed;
 const option=menu?.options.find(x=>x.currentMissionId===current),chosen=option?.replacements.find(x=>x.id===replacement);
 const command=missionReplacementCommand(view,current,replacement),disabled=!connected||pending||!menu?.canReplace;
 const old=own.missionDraft.selected.find(x=>x.id===current);
 return <section className="replacement-panel military-panel" aria-label="Remplacement de mission" aria-busy={pending}>
  <h2 id="mission-replacement-heading" tabIndex={-1}>Remplacement de mission</h2><p>Une utilisation par partie, pendant la préparation. Remplacez une mission non terminée, sans coût en pièces ou énergie. Vos objectifs restent privés.</p>
  <p>Utilisation : {typeof used!=="boolean"?"Indisponible":used?"Déjà utilisée — remplacement verrouillé":"Non utilisée"}.</p>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse du serveur attendue. Aucun nouvel envoi autorisé.</p>}
  {used===true?<><p>Vos missions actuelles, enregistrées par le serveur :</p><ul>{own.missionDraft.selected.map(m=><li key={m.id}>{m.name} — {m.pmReward} PM{m.completed?" — terminée":""}</li>)}</ul></>:!menu||typeof used!=="boolean"?<p>Choix de remplacement indisponibles. Resynchronisez la connexion.</p>:own.preparation.ready?<p>Préparation terminée : aucun remplacement autorisé.</p>:!menu.canReplace||!menu.options.some(x=>x.replacements.length)?<p>Aucun remplacement disponible dans la vue actuelle.</p>:<>
   <fieldset disabled={disabled||confirm}><legend>Choisir vos missions</legend><label htmlFor="replacement-current">Mission à remplacer</label><select id="replacement-current" value={current} onChange={e=>{setCurrent(e.target.value);setReplacement("");}}><option value="">Choisir une mission</option>{menu.options.map(x=><option key={x.currentMissionId} value={x.currentMissionId}>{own.missionDraft.selected.find(m=>m.id===x.currentMissionId)?.name??"Mission indisponible"}</option>)}</select><label htmlFor="replacement-next">Nouvelle mission</label><select id="replacement-next" value={replacement} onChange={e=>setReplacement(e.target.value)}><option value="">Choisir un remplacement</option>{option?.replacements.map(m=><option key={m.id} value={m.id}>{m.name} — {m.scope==="COLLECTIVE"?"Collective":"Personnelle"} — {m.pmReward} PM</option>)}</select></fieldset>
   {chosen?.description&&<p>Objectif : {chosen.description}</p>}
   {confirm?<div className="military-confirmation" role="group" aria-label="Confirmation du remplacement"><p>Remplacer <strong>{old?.name}</strong> par <strong>{chosen?.name}</strong> ({chosen?.pmReward} PM) ? Cette décision consomme votre unique utilisation et est irréversible.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirm(false);onSubmit(command);}}}>Confirmer le remplacement</button><button className="secondary" type="button" disabled={pending} onClick={()=>setConfirm(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirm(true)}>Vérifier le remplacement</button>}
  </>}
 </section>;
}
