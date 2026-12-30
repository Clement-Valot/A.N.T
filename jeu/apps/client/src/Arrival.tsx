import React,{useEffect,useRef,useState} from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {CardArt} from "./art";
import {IMAGES} from "./images";
import type {Step} from "./steps";

export type ArrivalKind="POWER"|"PREPARATION"|"MARKET"|"BUILD"|"MILITARY"|"ACCUSATION"|"STRATEGIST"|"TRUTH";
/** The start of a step stays a little longer: there is a sentence to read. */
const STEP_KINDS:ReadonlySet<ArrivalKind>=new Set(["PREPARATION","MARKET","MILITARY","ACCUSATION","STRATEGIST","TRUTH"]);
const BUILD_SECONDS=2.4;
export const STEP_SECONDS=3.5;
type Card={name:string;tier:string;families:readonly string[]};
export type ArrivalEvent={kind:ArrivalKind;key:number;card?:Card};
const TITLE:Record<ArrivalKind,string>={POWER:"Pouvoir spécial",PREPARATION:"Préparation",MARKET:"Marché",BUILD:"Construction",MILITARY:"Opérations",ACCUSATION:"Qui accusez-vous ?",STRATEGIST:"Le Stratège",TRUTH:"Instant de Vérité"};

/** What has just started between two views. A first view, or a reload, announces nothing. */
export function arrivalBetween(before:GameView|null,after:GameView|null):{kind:ArrivalKind;card?:Card}|null{
  if(!before||!after||before.gameId!==after.gameId)return null;
  const had=new Set(before.ownStacks?.map(s=>s.activeCard.instanceId)),built=before.ownStacks&&before.phase==="MARKET"?after.ownStacks?.find(s=>!had.has(s.activeCard.instanceId)):undefined;
  if(built)return {kind:"BUILD",card:built.activeCard};
  if(before.phase===after.phase&&before.round===after.round)return null;
  return after.phase==="MARKET"?{kind:"MARKET"}:after.phase==="MILITARY_PROGRAMMING"?{kind:"MILITARY"}:after.phase==="ACCUSATION_WINDOW"?{kind:after.withoutAccusations?"STRATEGIST":"ACCUSATION"}:after.phase==="PREPARATION"?{kind:"PREPARATION"}:after.phase==="TRUTH_PHASE"?{kind:"TRUTH"}:null;
}
/** hold: the end of a round is on screen, so the next preparation is announced once it is closed. */
export function useArrival(view:GameView|null,hold=false){
  const [event,setEvent]=useState<ArrivalEvent|null>(null),previous=useRef<GameView|null>(null),count=useRef(0);
  const announce=(next:{kind:ArrivalKind;card?:Card})=>setEvent({...next,key:++count.current});
  useEffect(()=>{const before=previous.current,next=arrivalBetween(before,view);previous.current=view;
    // A step that is already over is not announced any longer.
    if(next)announce(next);else if(!view||before?.phase!==view.phase)setEvent(null);},[view]);
  const held=hold&&event?.kind==="PREPARATION";
  useEffect(()=>{if(!event||held)return;const timer=setTimeout(()=>setEvent(current=>current===event?null:current),STEP_KINDS.has(event.kind)?STEP_SECONDS*1000:BUILD_SECONDS*1000);return()=>clearTimeout(timer);},[event,held]);
  return [held?null:event,announce] as const;
}
/** Purely decorative: it never takes a tap, so nobody loses time to it. */
export function Arrival({event,step}:{event:ArrivalEvent|null;step?:Step|undefined}){
  if(!event)return null;
  return <div className={`arrival arrival-${event.kind}${STEP_KINDS.has(event.kind)?" arrival-step":""}`} key={event.key} aria-hidden="true">
    {event.kind==="ACCUSATION"||event.kind==="TRUTH"?<div className="arrival-beam"/>:<div className="arrival-veil"/>}
    {(event.kind==="POWER"||event.kind==="PREPARATION"||event.kind==="STRATEGIST")&&<><div className="arrival-ring"/><img className="arrival-soldier" src={IMAGES.soldier} alt=""/></>}
    {event.kind==="MARKET"&&(["COMPONENT","HEAVY_WEAPON","WEAPON"] as const).map(tier=><img key={tier} className="arrival-crate" src={IMAGES[tier]} alt=""/>)}
    {event.kind==="MILITARY"&&<><img className="arrival-tank" src={IMAGES.tank} alt=""/><img className="arrival-jet" src={IMAGES.jet} alt=""/></>}
    {event.kind==="BUILD"&&event.card&&<div className={`arrival-build tier-${event.card.tier}`}><CardArt {...event.card}/></div>}
    <strong>{event.card?.name??TITLE[event.kind]}{STEP_KINDS.has(event.kind)&&!!step?.hint&&<small>{step.hint}</small>}</strong>
  </div>;
}
