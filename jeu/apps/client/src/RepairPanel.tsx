import React,{useState} from "react";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {Choices} from "./Choices";
import {repairCommand} from "./repair";

/** Everyday choice: tap the construction, then one press. */
export function RepairPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
  const [chosen,setStackId]=useState("");
  if(view.phase!=="PREPARATION")return null;
  const stacks=view.ownStacks?.filter(s=>s.sabotaged),stackId=stacks?.length===1?stacks[0]!.id:chosen;
  const command=repairCommand(view,stackId),coins=view.own?.resources?.coins;
  const disabled=!connected||pending||!view.own||view.own.preparation.ready;
  return <section className="repair-panel power-card" aria-labelledby="repair-heading" aria-busy={pending}>
    <h2 id="repair-heading">Construction sabotée</h2>
    <p>−2 Force tant qu’elle n’est pas réparée. Réparer coûte 1 pièce.</p>
    {message&&<p role="status">{message}</p>}{pending&&<p role="status">Envoi en cours…</p>}
    {!view.own||stacks===undefined?<p>Informations indisponibles pour le moment.</p>:!stacks.length?<p>Rien à réparer.</p>:view.own.preparation.ready?<p>Préparation terminée.</p>:<>
      <Choices name="repair-stack" value={stackId} disabled={disabled} options={stacks.map(s=>[s.id,`${s.activeCard.name} · ${s.totalPM} PM`] as const)} onChange={setStackId}/>
      {coins===0&&<p>Il vous manque 1 pièce.</p>}
      <div className="actions"><button type="button" disabled={disabled||!command||coins===0} onClick={()=>{if(command&&!disabled)onSubmit(command);}}>Réparer pour 1 pièce</button></div></>}
  </section>;
}
