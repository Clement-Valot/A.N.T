import {decisionKey} from "./decision-key";
import {preparationPanel} from "./specialized-panels";
import React,{useEffect,useRef,useState} from "react";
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
 const [target,setTarget]=useState(""),[confirm,setConfirm]=useState(false),sent=useRef(false);
 useEffect(()=>{setTarget("");setConfirm(false);sent.current=false;},[view.gameId,view.round]);
 const key=decisionKey(view);
 useEffect(()=>{setConfirm(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 if(!preparationPanel(view,"DIPLOMAT"))return null;
 const power=view.own.diplomatProtection,command=diplomatCommand(view,target),disabled=!connected||pending||!power?.canProgram;
 return <section className="diplomat-panel military-panel" aria-label="Protection du Diplomate" aria-busy={pending}>
  <h2 id="diplomat-heading" tabIndex={-1}>Protection du Diplomate</h2><p>Une utilisation par partie, sans coût de pièce ou d’énergie. Pour cette manche, toutes les attaques contre le joueur protégé subissent −2 Force. Vous pouvez vous protéger.</p>
  <p>Charges restantes : {power?.chargesRemaining??"Indisponibles"}.</p>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse du serveur attendue. Aucun nouvel envoi autorisé.</p>}
  {!power?<p>Données de protection indisponibles. Resynchronisez la connexion.</p>:power.targetPlayerId?<p>Protection programmée pour cette manche : <strong>{view.players.find(p=>p.id===power.targetPlayerId)?.displayName??"Joueur indisponible"}</strong>. Décision enregistrée par le serveur.</p>:view.own.preparation.ready?<p>Préparation terminée : aucune nouvelle protection autorisée.</p>:!power.canProgram?<p>Protection indisponible ou déjà utilisée. Aucune cible de cette manche disponible.</p>:<>
   <fieldset disabled={disabled||confirm}><legend>Choisir le joueur à protéger</legend><label htmlFor="diplomat-target">Joueur</label><select id="diplomat-target" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choisir un joueur</option>{view.players.map(p=><option key={p.id} value={p.id}>{p.displayName}</option>)}</select></fieldset>
   {confirm?<div className="military-confirmation" role="group" aria-label="Confirmation de protection"><p>Protéger {view.players.find(p=>p.id===target)?.displayName} pour cette manche ? Cette utilisation est irréversible.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirm(false);onSubmit(command);}}}>Confirmer la protection</button><button className="secondary" type="button" disabled={pending} onClick={()=>setConfirm(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirm(true)}>Vérifier la protection</button>}
  </>}
 </section>;
}
