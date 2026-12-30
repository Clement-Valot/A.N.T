import React,{useContext,useEffect,useRef} from "react";
import type {ClientCommand} from "../../../packages/protocol/src/index";
import {WorldContext,useMapPicking} from "./world";

/** "Encore 2 fois", and never a number when the server did not give one. */
export const timesLeft=(n:number|null|undefined)=>typeof n!=="number"?"Nombre inconnu":n<=0?"Déjà utilisé":n===1?"Encore 1 fois":`Encore ${n} fois`;

/** One role power: a short sentence, then a tap on the map. The first press opens it, the second commits it.
 * status replaces the choice when nothing can be decided: already programmed, over, or unknown. */
export function PowerCard({id,title,text,left,connected,pending,message,status,children,pick,recap,confirm,command,onSubmit}:{
  id:string;title:string;text:string;left:string;connected:boolean;pending:boolean;message:string;status?:React.ReactNode;children?:React.ReactNode;
  pick?:{target:string;onPick:(id:string)=>void;self?:boolean;excluded?:readonly string[]};
  recap:string;confirm:string;command:ClientCommand|null;onSubmit:(command:ClientCommand)=>void;
}){
  const {power,setPower}=useContext(WorldContext),sent=useRef(false),ready=connected&&!pending,open=power===id&&!status;
  useMapPicking(open&&ready&&!!pick,pick?.target??"",target=>pick?.onPick(target),pick?.self,pick?.excluded);
  useEffect(()=>{sent.current=false;},[open,connected,pending]);
  // The map is where the target is tapped: bring it back into view.
  const mapped=!!pick;
  useEffect(()=>{if(open&&mapped)scrollTo({top:0,behavior:"smooth"});},[open,mapped]);
  return <section className={`power-card${open?" power-card-open":""}`} aria-labelledby={id} aria-busy={pending}>
    <div className="power-head"><div><h2 id={id} tabIndex={-1}>{title}</h2><p className="power-left">{left}</p></div>
      {!status&&!open&&<button type="button" disabled={!ready} aria-label={`Utiliser : ${title}`} onClick={()=>setPower(id)}>Utiliser</button>}</div>
    <p>{text}</p>
    {message&&<p role="status">{message}</p>}{pending&&<p role="status">Envoi en cours…</p>}
    {status&&<div className="power-status">{status}</div>}
    {open&&<>{children}
      <p className="power-recap" role="status">{command?recap:pick&&!pick.target?`Touchez ${pick.self?"un joueur sur la carte, ou vous-même":"votre cible sur la carte"}.`:"Faites votre choix."}</p>
      <div className="actions"><button type="button" disabled={!ready||!command} onClick={()=>{if(command&&ready&&!sent.current){sent.current=true;setPower("");onSubmit(command);}}}>{confirm}</button>
        <button type="button" className="secondary" onClick={()=>setPower("")}>Annuler</button></div></>}
  </section>;
}
