import {decisionKey} from "./decision-key";
import React,{useEffect,useRef,useState} from "react";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {missionKind} from "./labels";

export function stageCommand(view:GameView,ids:string[]):ClientCommand|null{
 if(!view.own)return null;
 if(view.phase==="PREPARATION")return view.own.preparation.ready?null:{type:"PASS_PREPARATION",payload:{}};
 if(view.phase!=="MISSION_DRAFT"||view.own.missionDraft.locked||ids.length!==2||new Set(ids).size!==2)return null;
 const missions=ids.map(id=>view.own!.missionDraft.offered.find(m=>m.id===id));
 if(missions.some(m=>!m)||missions.filter(m=>m?.scope==="COLLECTIVE").length>1)return null;
 return {type:"SELECT_MISSIONS",payload:{missionIds:[...ids]}};
}
export function stageError(message:string){
 if(message==="VERSION_CONFLICT"||message==="CONCURRENT_COMMAND_CONFLICT")return "La partie a évolué. Vérifiez la vue et confirmez à nouveau.";
 if(message==="MAX_ONE_COLLECTIVE_MISSION")return "Une seule mission collective peut être conservée.";
 return "Décision refusée. Vérifiez l’état authoritative et les choix proposés avant de confirmer à nouveau.";
}
export function deadlineRemaining(view:GameView,now:number):number|null{
 const d=view.decisionDeadline;
 if(!d||d.phase!==view.phase||d.round!==view.round)return null;
 const end=Date.parse(d.expiresAt);return Number.isFinite(end)?Math.max(0,Math.ceil((end-now)/1000)):null;
}
export function DecisionClock({view}:{view:GameView}){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[view.decisionDeadline?.expiresAt]);
 const remaining=deadlineRemaining(view,now);
 return <p className="muted">{remaining===null?"Échéance indisponible — aucun décompte estimé.":remaining===0?"Échéance atteinte — synchronisation serveur attendue.":`Temps restant indicatif : ${remaining} s. Horloge locale ; le serveur décide.`}</p>;
}
export function StageDecisionPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(c:ClientCommand)=>void}){
 const [ids,setIds]=useState<string[]>([]),[confirm,setConfirm]=useState(false),sent=useRef(false);
 useEffect(()=>{setIds([]);setConfirm(false);sent.current=false;},[view.gameId,view.round,view.phase]);
 const key=decisionKey(view);
 useEffect(()=>{setConfirm(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 if(!view.own||(view.phase!=="MISSION_DRAFT"&&view.phase!=="PREPARATION"))return null;
 const draft=view.phase==="MISSION_DRAFT",locked=draft?view.own.missionDraft.locked:view.own.preparation.ready,command=stageCommand(view,ids),disabled=!connected||pending||locked;
 const selected=locked?view.own.missionDraft.selected.map(m=>m.id):ids;
 return <section className="military-panel stage-decision" aria-label={draft?"Choix des missions":"Fin de préparation"} aria-busy={pending}>
  <h3 id="stage-decision-heading" tabIndex={-1}>{draft?"Choisir mes missions":"Terminer ma préparation"}</h3><DecisionClock view={view}/>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse authoritative attendue. Aucun nouvel envoi autorisé.</p>}
  {draft&&<><p>Conservez deux missions distinctes, dont au maximum une collective.</p><div className="mission-list">{view.own.missionDraft.offered.map(m=><button key={m.id} type="button" aria-pressed={selected.includes(m.id)} className={`mission-card ${selected.includes(m.id)?"mission-selected":""}`} disabled={disabled||confirm} onClick={()=>setIds(current=>current.includes(m.id)?current.filter(id=>id!==m.id):current.length<2?[...current,m.id]:current)}><strong>{m.name}</strong>{m.description&&<span>{m.description}</span>}<span>{missionKind(m)}</span></button>)}</div></>}
  {locked?<p>{draft?"Sélection verrouillée":"Préparation terminée"} — décision authoritative enregistrée. En attente des autres joueurs.</p>:confirm?<div className="military-confirmation" role="group" aria-label="Confirmation de la décision">
   {draft?<p>Conserver : {ids.map(id=>view.own!.missionDraft.offered.find(m=>m.id===id)?.name).join(" ; ")} ?</p>:<p>Clôturer votre préparation ? Les pouvoirs déjà programmés sont conservés ; aucune nouvelle programmation ne sera autorisée pour cette manche.</p>}
   <p>Cette décision est irréversible.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirm(false);onSubmit(command);}}}>{draft?"Confirmer mes missions":"Confirmer la fin de préparation"}</button><button type="button" disabled={pending} className="secondary" onClick={()=>setConfirm(false)}>Revenir au choix</button></div>
  </div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirm(true)}>{draft?"Vérifier mes missions":"Vérifier la fin de préparation"}</button>}
 </section>;
}
