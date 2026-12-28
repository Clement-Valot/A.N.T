import {decisionKey} from "./decision-key";
import React,{useEffect,useRef,useState} from "react";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {disinformationCommand} from "./disinformation";
import {disinformationProjection} from "./specialized-panels";

export function DisinformationPanel({view,playerId,connected,pending,message,onSubmit}:{view:GameView;playerId:string;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
 const [target,setTarget]=useState(""),[type,setType]=useState<"ARMY"|"ROLE">("ARMY"),[confirming,setConfirming]=useState(false),sent=useRef(false);
 const key=decisionKey(view);
 useEffect(()=>{setConfirming(false);},[key,connected,pending]);
 useEffect(()=>{sent.current=false;},[view.gameVersion,connected,pending]);
 useEffect(()=>{setTarget("");setType("ARMY");setConfirming(false);sent.current=false;},[view.gameId,view.round,playerId]);
 const power=disinformationProjection(view);
 if(!power)return null;
 const own=view.own!;
 const disabled=!connected||pending||own.preparation.ready,command=disinformationCommand(view,playerId,target,type),program=power.programming;
 const name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??id;
 return <section className="disinformation-panel military-panel" aria-labelledby="disinformation-heading" aria-busy={pending}>
  <h2 id="disinformation-heading" tabIndex={-1}>Désinformation adverse — Agent Double</h2>
  <p>Charges restantes : {power.chargesRemaining} / 1. Une utilisation par partie.</p>
  <p>Choisissez un autre joueur et le type de renseignement. Le serveur génère une fausse identité qui reste secrète, y compris pour vous.</p>
  <p>La charge est consommée à la programmation. Le premier renseignement correspondant non bloqué utilise cette désinformation si aucune couverture prioritaire ne s’applique.</p>
  {message&&<p role="status">{message}</p>}{pending&&<p role="status">Réponse authoritative attendue. Aucun nouvel envoi autorisé.</p>}
  {program&&<div className="military-confirmation"><p>Désinformation programmée : {name(program.targetPlayerId)} · {program.intelType==="ARMY"?"Armée":"Rôle"}.</p><p>Fausse identité : secrète. Aucun résultat de renseignement adverse n’est communiqué ici.</p></div>}
  {power.used&&!program&&<p>Désinformation déjà utilisée. Les paramètres de la manche précédente ne sont plus disponibles.</p>}
  {view.phase==="PREPARATION"&&!power.used&&power.chargesRemaining>0&&own.preparation.availableActions.includes("DOUBLE_AGENT_DISINFORMATION")&&!own.preparation.ready&&<>
   <fieldset disabled={disabled||confirming}><legend>Programmer la désinformation</legend>
    <label htmlFor="disinformation-target">Joueur ciblé</label><select id="disinformation-target" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choisir un autre joueur</option>{view.players.filter(p=>p.id!==playerId).map(p=><option key={p.id} value={p.id}>{p.displayName}</option>)}</select>
    <label htmlFor="disinformation-type">Type de renseignement</label><select id="disinformation-type" value={type} onChange={e=>setType(e.target.value as "ARMY"|"ROLE")}><option value="ARMY">Armée</option><option value="ROLE">Rôle</option></select>
   </fieldset>
   {confirming?<div className="military-confirmation" role="group" aria-label="Confirmation de désinformation"><p>Cibler {name(target)} pour {type==="ARMY"?"Armée":"Rôle"} et consommer votre charge de désinformation ?</p><p>Cette décision est irréversible.</p><div className="actions"><button type="button" disabled={disabled||!command} onClick={()=>{if(command&&!disabled&&!sent.current){sent.current=true;setConfirming(false);onSubmit(command);}}}>Confirmer la désinformation</button><button type="button" className="secondary" disabled={pending} onClick={()=>setConfirming(false)}>Revenir au choix</button></div></div>:<button type="button" disabled={disabled||!command} onClick={()=>setConfirming(true)}>Vérifier la désinformation</button>}
  </>}
  {view.phase==="PREPARATION"&&own.preparation.ready&&!power.used&&<p>Préparation terminée : désinformation verrouillée.</p>}
 </section>;
}
