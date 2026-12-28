import {decisionKey} from "./decision-key";
import React,{useEffect,useRef,useState} from "react";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {coverCommand,coverValues} from "./cover";
import {coverProjection} from "./specialized-panels";

export function CoverPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
  const [type,setType]=useState<"ARMY"|"ROLE">("ARMY"),[value,setValue]=useState(""),[confirming,setConfirming]=useState(false),sent=useRef(false);
  const key=decisionKey(view);
  useEffect(()=>{setConfirming(false);},[key,connected,pending]);
  useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
  useEffect(()=>{setType("ARMY");setValue("");setConfirming(false);sent.current=false;},[view.gameId,view.round,view.own?.armyId,view.own?.roleId]);
  const cover=coverProjection(view);
  if(!cover)return null;
  const own=view.own!;
  const generated=cover.policy==="SERVER_GENERATED",command=coverCommand(view,type,value),available=own.preparation.availableActions.includes("DOUBLE_AGENT_COVER");
  const disabled=!connected||pending||own.preparation.ready;
  return <section className="cover-panel military-panel" aria-labelledby="cover-heading" aria-busy={pending}>
    <h2 id="cover-heading" tabIndex={-1}>Couverture — Agent Double</h2>
    <p>Charges restantes : {cover.chargesRemaining} / 2. Une programmation par manche.</p>
    <p>Le premier renseignement correspondant non bloqué utilise la couverture. Une charge est consommée à la programmation, même sans renseignement reçu.</p>
    {generated&&<p>La fausse identité est générée par le serveur et reste secrète, y compris pour vous.</p>}
    {message&&<p role="status">{message}</p>}
    {pending&&<p role="status">Réponse authoritative attendue. Aucun nouvel envoi autorisé.</p>}
    {cover.type&&<div className="military-confirmation"><p>Couverture programmée : {cover.type==="ARMY"?"Armée":"Rôle"}.</p>
      {generated?<p>Fausse identité : secrète.</p>:<p>Fausse identité : {cover.value??"Indisponible"}.</p>}
      <p>{cover.consumed?"Couverture utilisée":"En attente d’un renseignement"}</p></div>}
    {view.phase==="PREPARATION"&&available&&!own.preparation.ready&&<>
      <fieldset disabled={disabled||confirming}><legend>Information à falsifier</legend>
        <label htmlFor="cover-type">Type de couverture</label><select id="cover-type" value={type} onChange={e=>{setType(e.target.value as "ARMY"|"ROLE");setValue("");}}><option value="ARMY">Armée</option><option value="ROLE">Rôle</option></select>
        {!generated&&<><label htmlFor="cover-value">Fausse identité</label><select id="cover-value" value={value} onChange={e=>setValue(e.target.value)}><option value="">Choisir une fausse identité</option>{coverValues(view,type).map(v=><option key={v} value={v}>{v}</option>)}</select></>}
      </fieldset>
      {confirming?<div className="military-confirmation" role="group" aria-label="Confirmation de couverture"><p>Programmer la couverture {type==="ARMY"?"Armée":"Rôle"} et consommer une charge ?</p><p>Cette décision est irréversible pour la manche.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirming(false);onSubmit(command);}}}>Confirmer la couverture</button><button type="button" className="secondary" disabled={pending} onClick={()=>setConfirming(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirming(true)}>Vérifier la couverture</button>}
    </>}
    {view.phase==="PREPARATION"&&own.preparation.ready&&<p>Préparation terminée : couverture verrouillée.</p>}
  </section>;
}
