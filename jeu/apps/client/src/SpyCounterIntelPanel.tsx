import {decisionKey} from "./decision-key";
import {preparationPanel} from "./specialized-panels";
import React,{useEffect,useRef,useState} from "react";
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
 const [target,setTarget]=useState(""),[confirm,setConfirm]=useState(false),sent=useRef(false);
 useEffect(()=>{setTarget("");setConfirm(false);sent.current=false;},[view.gameId,view.round,view.own?.roleId]);
 const key=decisionKey(view);
 useEffect(()=>{setConfirm(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 if(!preparationPanel(view,"SPY"))return null;
 const p=view.own.spyCounterIntel,command=spyCounterIntelCommand(view,target),disabled=!connected||pending||!p?.canProgram;
 const name=(id:string)=>view.players.find(x=>x.id===id)?.displayName??"Joueur indisponible";
 return <section className="counter-intel-panel military-panel" aria-label="Contre-renseignement" aria-busy={pending}>
  <h2 id="spy-counter-intel-heading" tabIndex={-1}>Contre-renseignement</h2><p>Une utilisation par partie, sans coût en pièces ou énergie. Protégez un joueur, vous-même compris, contre le premier renseignement non bloqué par JAMMER pendant cette manche. La charge n’est pas remboursée si aucun renseignement ne survient.</p>
  <p>Charges restantes : {p?.chargesRemaining??"Indisponibles"}.</p>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse du serveur attendue. Aucun nouvel envoi autorisé.</p>}
  {p?.usedThisRound&&p.targetPlayerId?<p>Protection programmée : <strong>{name(p.targetPlayerId)}</strong>. Décision enregistrée pour cette manche ; aucun résultat d’interception n’est communiqué.</p>:!p||p.chargesRemaining===null||p.usedThisRound===null?<p>Données de protection indisponibles. Aucune charge ni cible n’est déduite du carnet.</p>:view.own.preparation.ready?<p>Préparation terminée : aucune nouvelle programmation autorisée.</p>:!p.canProgram?<p>Protection indisponible pour cette manche.</p>:<>
   <fieldset disabled={disabled||confirm}><legend>Programmer la protection</legend><label htmlFor="counter-intel-target">Joueur à protéger</label><select id="counter-intel-target" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choisir un joueur</option>{view.players.map(x=><option key={x.id} value={x.id}>{x.displayName}</option>)}</select></fieldset>
   {confirm?<div className="military-confirmation" role="group" aria-label="Confirmation de protection"><p>Protéger {name(target)} ? Une charge sera consommée immédiatement, sans remboursement.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirm(false);onSubmit(command);}}}>Confirmer la protection</button><button type="button" className="secondary" disabled={pending} onClick={()=>setConfirm(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirm(true)}>Vérifier la protection</button>}
  </>}
 </section>;
}
