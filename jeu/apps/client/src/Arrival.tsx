import React,{useEffect,useRef,useState} from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {CardArt} from "./art";
import {IMAGES} from "./images";

export type ArrivalKind="POWER"|"MARKET"|"BUILD"|"MILITARY"|"ACCUSATION";
type Card={name:string;tier:string;families:readonly string[]};
export type ArrivalEvent={kind:ArrivalKind;key:number;card?:Card};
const TITLE:Record<ArrivalKind,string>={POWER:"Pouvoir spécial",MARKET:"Le marché ouvre",BUILD:"Construction",MILITARY:"Aux armes",ACCUSATION:"Qui accusez-vous ?"};

/** What has just started between two views. A first view, or a reload, announces nothing. */
export function arrivalBetween(before:GameView|null,after:GameView|null):{kind:ArrivalKind;card?:Card}|null{
  if(!before||!after||before.gameId!==after.gameId)return null;
  const had=new Set(before.ownStacks?.map(s=>s.activeCard.instanceId)),built=before.ownStacks&&before.phase==="MARKET"?after.ownStacks?.find(s=>!had.has(s.activeCard.instanceId)):undefined;
  if(built)return {kind:"BUILD",card:built.activeCard};
  if(before.phase===after.phase&&before.round===after.round)return null;
  return after.phase==="MARKET"?{kind:"MARKET"}:after.phase==="MILITARY_PROGRAMMING"?{kind:"MILITARY"}:after.phase==="ACCUSATION_WINDOW"&&!after.withoutAccusations?{kind:"ACCUSATION"}:null;
}
export function useArrival(view:GameView|null){
  const [event,setEvent]=useState<ArrivalEvent|null>(null),previous=useRef<GameView|null>(null),count=useRef(0);
  const announce=(next:{kind:ArrivalKind;card?:Card})=>setEvent({...next,key:++count.current});
  useEffect(()=>{const before=previous.current,next=arrivalBetween(before,view);previous.current=view;
    // A step that is already over is not announced any longer.
    if(next)announce(next);else if(!view||before?.phase!==view.phase)setEvent(null);},[view]);
  useEffect(()=>{if(!event)return;const timer=setTimeout(()=>setEvent(current=>current===event?null:current),1500);return()=>clearTimeout(timer);},[event]);
  return [event,announce] as const;
}
/** Purely decorative: it never takes a tap, so nobody loses time to it. */
export function Arrival({event}:{event:ArrivalEvent|null}){
  if(!event)return null;
  return <div className={`arrival arrival-${event.kind}`} key={event.key} aria-hidden="true">
    {event.kind==="ACCUSATION"?<div className="arrival-beam"/>:<div className="arrival-veil"/>}
    {event.kind==="POWER"&&<><div className="arrival-ring"/><img className="arrival-soldier" src={IMAGES.soldier} alt=""/></>}
    {event.kind==="MARKET"&&(["COMPONENT","HEAVY_WEAPON","WEAPON"] as const).map(tier=><img key={tier} className="arrival-crate" src={IMAGES[tier]} alt=""/>)}
    {event.kind==="MILITARY"&&<><img className="arrival-tank" src={IMAGES.tank} alt=""/><img className="arrival-jet" src={IMAGES.jet} alt=""/></>}
    {event.kind==="BUILD"&&event.card&&<div className={`arrival-build tier-${event.card.tier}`}><CardArt {...event.card}/></div>}
    <strong>{event.card?.name??TITLE[event.kind]}</strong>
  </div>;
}
