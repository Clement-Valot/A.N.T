import {decisionKey} from "./decision-key";
import {preparationPanel} from "./specialized-panels";
import React,{useEffect,useRef,useState} from "react";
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
 const [target,setTarget]=useState(""),[type,setType]=useState(""),[confirm,setConfirm]=useState(false),sent=useRef(false);
 useEffect(()=>{setTarget("");setType("");setConfirm(false);sent.current=false;},[view.gameId,view.round,playerId]);
 const key=decisionKey(view);
 useEffect(()=>{setConfirm(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 if(!preparationPanel(view,"SPY"))return null;
 const p=view.own.spyClandestine,command=spyClandestineCommand(view,playerId,target,type),disabled=!connected||pending||!p?.canProgram;
 const name=(id:string)=>view.players.find(x=>x.id===id)?.displayName??"Joueur indisponible";
 return <section className="clandestine-panel military-panel" aria-label="Réseau clandestin" aria-busy={pending}>
  <h2 id="spy-clandestine-heading" tabIndex={-1}>Réseau clandestin</h2><p>Deux utilisations par partie, une par manche, sur deux adversaires différents. Renseignement gratuit livré en fin de manche s’il n’est pas bloqué.</p>
  <p>Charges restantes : {p?.chargesRemaining??"Indisponibles"}.</p>
  <p>Cibles déjà utilisées : {p?.usedTargetPlayerIds===null||!p?"Indisponibles":p.usedTargetPlayerIds.length?p.usedTargetPlayerIds.map(name).join(", "):"Aucune"}.</p>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Envoi en cours…</p>}
  {p?.programming?<p>Renseignement clandestin programmé : <strong>{name(p.programming.targetPlayerId)} — {intelTypeLabel(p.programming.intelType)}</strong>. Décision enregistrée ; ce renseignement n’est pas encore un résultat reçu.</p>:!p||p.chargesRemaining===null||p.usedTargetPlayerIds===null?<p>Données du réseau indisponibles. Aucune charge ni cible passée n’est déduite du carnet.</p>:view.own.preparation.ready?<p>Préparation terminée : aucune nouvelle programmation autorisée.</p>:!p.canProgram?<p>Réseau indisponible pour cette manche.</p>:<>
   <fieldset disabled={disabled||confirm}><legend>Programmer un renseignement</legend><label htmlFor="clandestine-target">Adversaire</label><select id="clandestine-target" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choisir un joueur</option>{view.players.filter(x=>x.id!==playerId&&!p.usedTargetPlayerIds!.includes(x.id)).map(x=><option key={x.id} value={x.id}>{x.displayName}</option>)}</select><label htmlFor="clandestine-type">Type de renseignement</label><select id="clandestine-type" value={type} onChange={e=>setType(e.target.value)}><option value="">Choisir un type</option>{types.map(t=><option key={t} value={t}>{intelTypeLabel(t)}</option>)}</select></fieldset>
   {confirm?<div className="military-confirmation" role="group" aria-label="Confirmation clandestine"><p>Programmer un renseignement « {intelTypeLabel(type)} » sur {name(target)} ? Une utilisation sera consommée, sans coût en pièces ou énergie. Cette cible ne pourra plus être utilisée par votre réseau.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirm(false);onSubmit(command);}}}>Confirmer le renseignement</button><button type="button" className="secondary" disabled={pending} onClick={()=>setConfirm(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirm(true)}>Vérifier le renseignement</button>}
  </>}
 </section>;
}
