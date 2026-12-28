import {decisionKey} from "./decision-key";
import React,{useEffect,useState} from "react";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {repairCommand} from "./repair";

export function RepairPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
  const [stackId,setStackId]=useState(""),[confirming,setConfirming]=useState(false);
  const key=decisionKey(view);
  useEffect(()=>{setConfirming(false);},[key,connected,pending]);
  useEffect(()=>{setStackId("");setConfirming(false);},[view.gameId,view.round]);
  useEffect(()=>{if(stackId&&!view.ownStacks?.some(s=>s.id===stackId&&s.sabotaged)){setStackId("");setConfirming(false);}},[view,stackId]);
  if(view.phase!=="PREPARATION")return null;
  const stacks=view.ownStacks?.filter(s=>s.sabotaged),command=repairCommand(view,stackId);
  const disabled=!connected||pending||!view.own||view.own.preparation.ready;
  const selected=stacks?.find(s=>s.id===stackId);
  return <section className="repair-panel military-panel" aria-labelledby="repair-heading" aria-busy={pending}>
    <h2 id="repair-heading">Réparer une pile sabotée</h2>
    <p>Coût : 1 pièce par pile. Le serveur valide et débite la réparation ; les cartes et leurs PM sont conservés.</p>
    <p>Pièces disponibles : {view.own?.resources?.coins??"Indisponibles"}</p>
    {message&&<p role="status">{message}</p>}
    {pending&&<p role="status">Réponse authoritative attendue. Aucun nouvel envoi autorisé.</p>}
    {view.own?.preparation.ready&&<p>Préparation terminée : réparations verrouillées.</p>}
    {!view.own||stacks===undefined?<p>Données des piles indisponibles.</p>:!stacks.length?<p>Aucune pile sabotée à réparer.</p>:<>
      <fieldset disabled={disabled||confirming}><legend>Votre pile</legend>
        <label htmlFor="repair-stack">Pile à réparer</label>
        <select id="repair-stack" value={stackId} onChange={e=>setStackId(e.target.value)}><option value="">Choisir une pile</option>{stacks.map(s=><option key={s.id} value={s.id}>{s.activeCard.name} · {s.totalPM} PM · {s.id}</option>)}</select>
      </fieldset>
      {confirming?<div className="military-confirmation" role="group" aria-label="Confirmation de réparation"><p>Réparer {selected?.activeCard.name} pour 1 pièce ?</p><p>Le sabotage sera retiré uniquement après acceptation du serveur.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled){setConfirming(false);onSubmit(command);}}}>Confirmer la réparation</button><button type="button" className="secondary" disabled={pending} onClick={()=>setConfirming(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirming(true)}>Vérifier la réparation</button>}
    </>}
  </section>;
}
