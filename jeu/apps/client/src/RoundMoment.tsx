import React,{useEffect,useRef,useState} from "react";
import type {GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {IMAGES} from "./images";
import {armyLabel,intelTypeLabel,intelValueLabel,roleLabel} from "./labels";
import type {Cue} from "./sound";

export const MOMENT_SECONDS=9;
/** The round that has just ended between two views. A first view, or a reload, shows nothing. */
export function endedRound(before:GameView|null,after:GameView|null):number|null{
  if(!before||!after||before.gameId!==after.gameId)return null;
  const last=after.own?.roundResults?.at(-1)?.round;
  return last===undefined||before.own?.roundResults?.at(-1)?.round===last?null:last;
}
const count=(result:OwnRoundResultView,kind:"WIN"|"LOSS"|"DRAW")=>result.combats?.filter(c=>c.result===kind).length??0;
/** One word when it says it all, a count otherwise. */
export function momentTitle(result:OwnRoundResultView):{text:string;tone:Cue}{
  const won=count(result,"WIN"),lost=count(result,"LOSS"),drawn=count(result,"DRAW"),total=won+lost+drawn;
  if(!total)return {text:result.cancelledAttackTargetId?"Attaque annulée":"Aucun combat",tone:"DRAW"};
  if(total===1)return won?{text:"Victoire",tone:"WIN"}:lost?{text:"Défaite",tone:"LOSS"}:{text:"Égalité",tone:"DRAW"};
  const parts=[won&&`${won} victoire${won>1?"s":""}`,lost&&`${lost} défaite${lost>1?"s":""}`,drawn&&`${drawn} égalité${drawn>1?"s":""}`].filter(Boolean);
  return {text:parts.join(", "),tone:won>lost?"WIN":lost>won?"LOSS":"DRAW"};
}
export function useRoundMoment(view:GameView|null,onStart:(tone:Cue)=>void){
  const [round,setRound]=useState<number|null>(null),previous=useRef<GameView|null>(null),start=useRef(onStart);start.current=onStart;
  useEffect(()=>{
    const ended=endedRound(previous.current,view);previous.current=view;
    if(!view){setRound(null);return;}
    if(ended===null)return;
    setRound(ended);
    const result=view.own?.roundResults?.find(r=>r.round===ended),title=result&&momentTitle(result);
    if(result?.combats?.length&&title)start.current(title.tone);
  },[view]);
  useEffect(()=>{if(round===null)return;const timer=setTimeout(()=>setRound(null),MOMENT_SECONDS*1000);return()=>clearTimeout(timer);},[round]);
  return [round,()=>setRound(null)] as const;
}
const signed=(n:number)=>`${n>0?"+":"−"}${Math.abs(n)} pièce${Math.abs(n)>1?"s":""}`;
/** The end of a round, in large. The clock above keeps running and stays visible; one tap closes it. */
export function RoundMoment({view,round,onClose}:{view:GameView;round:number|null;onClose:()=>void}){
  const button=useRef<HTMLButtonElement>(null),result=view.own?.roundResults?.find(r=>r.round===round);
  useEffect(()=>{if(result)button.current?.focus({preventScroll:true});},[!!result]);
  if(!result)return null;
  const name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??"Un joueur",title=momentTitle(result),a=result.accusation;
  const intel=view.own?.intelNotebook?.filter(e=>e.round===round)??[],coins=(result.combatCoins??0)+(a?.coins??0);
  return <button ref={button} type="button" className={`moment moment-${title.tone}`} onClick={onClose} style={{"--moment":`${MOMENT_SECONDS}s`} as React.CSSProperties}>
    <span className="moment-round">Fin de la manche {round}</span>
    <img src={IMAGES.soldier} alt=""/>
    <strong>{title.text}</strong>
    <span className="moment-lines">
      {result.combats?.map((c,i)=><span key={i}>{c.side==="ATTACKER"?`Vous avez attaqué ${name(c.opponentId)}`:`${name(c.opponentId)} vous a attaqué`}{result.combats!.length>1?` : ${c.result==="WIN"?"gagné":c.result==="LOSS"?"perdu":"égalité"}`:""}</span>)}
      {result.cancelledAttackTargetId&&<span>Le Stratège a arrêté votre attaque contre {name(result.cancelledAttackTargetId)}</span>}
      {a&&<span>Accusation {a.success?"juste":"fausse"} : {name(a.targetPlayerId)}, {[a.armyId&&`armée ${armyLabel(a.armyId)}`,a.roleId&&roleLabel(a.roleId)].filter(Boolean).join(", ")}</span>}
      {intel.map((e,i)=><span key={`intel${i}`}>Espionnage de {name(e.targetPlayerId)} : {e.type==="FORCE"?"puissance":intelTypeLabel(e.type).toLowerCase()} {intelValueLabel(e.displayedValue)}{e.type==="FORCE"?"":", à vérifier"}</span>)}
    </span>
    {!!result.combatPM&&<span className="moment-coins outcome-win">+{result.combatPM} PM</span>}
    {coins!==0&&<span className={`moment-coins ${coins>0?"outcome-win":"outcome-loss"}`}>{signed(coins)}</span>}
    <span className="moment-close">Touchez pour continuer</span><span className="moment-bar" aria-hidden="true"/>
  </button>;
}
