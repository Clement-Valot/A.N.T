import {decisionKey} from "./decision-key";
import {preparationPanel} from "./specialized-panels";
import React,{useEffect,useRef,useState} from "react";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";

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
 const [target,setTarget]=useState(""),[confirm,setConfirm]=useState(false),sent=useRef(false);
 useEffect(()=>{setTarget("");setConfirm(false);sent.current=false;},[view.gameId,view.round,playerId]);
 const key=decisionKey(view);
 useEffect(()=>{setConfirm(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 if(!preparationPanel(view,"SABOTEUR"))return null;
 const p=view.own.marketPowers?.saboteur,decision=view.own.militarySabotage?.round===view.round?view.own.militarySabotage:null;
 const known=typeof p?.tokensRemaining==="number"&&typeof p.anySabotageUsedThisRound==="boolean",command=militarySabotageCommand(view,playerId,target),disabled=!connected||pending||!known||p?.anySabotageUsedThisRound!==false||!(p.tokensRemaining!>0);
 const name=(id:string)=>view.players.find(x=>x.id===id)?.displayName??"Joueur indisponible";
 return <section className="military-sabotage-panel military-panel" aria-label="Sabotage militaire" aria-busy={pending}>
  <h2 id="military-sabotage-heading" tabIndex={-1}>Sabotage militaire</h2><p>Un jeton partagé avec les sabotages du Marché. Un seul sabotage par manche. Le serveur résout secrètement la tentative : −2 Force si une pile admissible existe. Une acceptation consomme le jeton sans confirmer un effet. Aucun coût en pièces ou énergie.</p>
  <p>Jetons partagés restants : {p?.tokensRemaining??"Indisponibles"}.</p>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse du serveur attendue. Aucun nouvel envoi autorisé.</p>}
  {decision?<p>Tentative de sabotage acceptée en manche {decision.round} contre <strong>{name(decision.targetPlayerId)}</strong>. Décision enregistrée. La pile choisie et son état ne sont pas communiqués.</p>:p?.anySabotageUsedThisRound===true?<p>Un sabotage est déjà verrouillé pour cette manche. Cible militaire indisponible ; aucun résultat n’est reconstitué.</p>:!known?<p>Données du pouvoir indisponibles. Aucune charge n’est inventée.</p>:view.own.preparation.ready?<p>Préparation terminée : aucun nouveau sabotage autorisé.</p>:p!.tokensRemaining!<=0?<p>Aucun jeton disponible.</p>:<>
   <fieldset disabled={disabled||confirm}><legend>Choisir un adversaire</legend><label htmlFor="military-sabotage-target">Joueur ciblé</label><select id="military-sabotage-target" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choisir un joueur</option>{view.players.filter(x=>x.id!==playerId).map(x=><option key={x.id} value={x.id}>{x.displayName}</option>)}</select></fieldset>
   {confirm?<div className="military-confirmation" role="group" aria-label="Confirmation du sabotage militaire"><p>Tenter un sabotage contre {name(target)} ? Un jeton sera consommé à l’acceptation, même si aucun effet ne peut être appliqué. Vous ne choisissez pas la pile et le résultat reste secret. Cette utilisation est irréversible.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirm(false);onSubmit(command);}}}>Confirmer le sabotage</button><button className="secondary" type="button" disabled={pending} onClick={()=>setConfirm(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirm(true)}>Vérifier le sabotage</button>}
  </>}
 </section>;
}
