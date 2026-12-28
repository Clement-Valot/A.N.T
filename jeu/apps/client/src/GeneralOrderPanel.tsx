import {decisionKey} from "./decision-key";
import React,{useEffect,useRef,useState} from "react";
import type {ClientCommand,GameView,GeneralOrder} from "../../../packages/protocol/src/index";
import {generalOrderCommand,generalOrderLabels} from "./general-order";
import {generalOrderPresent} from "./specialized-panels";
export function GeneralOrderPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
 const [order,setOrder]=useState<GeneralOrder>("ATTACK"),[confirming,setConfirming]=useState(false),sent=useRef(false);
 const key=decisionKey(view);
 useEffect(()=>{setConfirming(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 useEffect(()=>{setOrder("ATTACK");setConfirming(false);sent.current=false;},[view.gameId,view.round,view.own?.roleId]);
 if(!generalOrderPresent(view))return null;
 const own=view.own,power=own?.preparation.generalOrder,active=view.generalOrder,command=generalOrderCommand(view,order),disabled=!connected||pending||!power?.canProgram;
 return <section className="general-order-panel military-panel" aria-labelledby="general-order-heading" aria-busy={pending}>
  <h2 id="general-order-heading" tabIndex={-1}>Ordre public</h2>
  <p>Consigne incitative : aucune action n’est interdite.</p>
  {active?<div className="military-confirmation"><p>Ordre actif · manche {active.round} : <strong>{generalOrderLabels[active.order]}</strong>.</p><p>Si un autre joueur de la véritable armée du Général exécute cette action, le Général gagne au plus un Commandement pour la manche.</p>{active.order==="INTEL"&&<p>Renseignement : FORCE, RÔLE ou ARMÉE par l’action militaire ; le réseau clandestin ne satisfait pas cet ordre.</p>}</div>:<p>Aucun ordre public actif.</p>}
  {own?.commandPoints!==undefined&&<p className="own-command-points">Vos Commandements : {own.commandPoints??"Indisponibles"}. Compteur privé.</p>}
  {own?.roleId==="GENERAL"&&power&&<>
   {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse authoritative attendue. Aucun nouvel envoi autorisé.</p>}
   {view.phase==="PREPARATION"&&<><p>Un ordre par manche, sans coût de pièce ou d’énergie ni réserve de charges.</p>
    {power.order?<p>Votre ordre est verrouillé : {generalOrderLabels[power.order]}.</p>:own.preparation.ready?<p>Préparation terminée : programmation verrouillée.</p>:<>
     <fieldset disabled={disabled||confirming}><legend>Programmer un ordre</legend><label htmlFor="general-order">Consigne</label><select id="general-order" value={order} onChange={e=>setOrder(e.target.value as GeneralOrder)}>{(Object.keys(generalOrderLabels) as GeneralOrder[]).map(value=><option key={value} value={value}>{generalOrderLabels[value]}</option>)}</select></fieldset>
     {confirming?<div className="military-confirmation" role="group" aria-label="Confirmation de l’ordre"><p>Publier « {generalOrderLabels[order]} » pour cette manche, sans auteur ?</p><p>Cette programmation est irréversible pour la manche.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirming(false);onSubmit(command);}}}>Confirmer l’ordre</button><button type="button" className="secondary" disabled={pending} onClick={()=>setConfirming(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirming(true)}>Vérifier l’ordre</button>}
    </>}</>}
  </>}
 </section>;
}
