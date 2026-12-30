import React,{useState} from "react";
import {PowerCard,timesLeft} from "./PowerCard";
import {Choices} from "./Choices";
import {armyLabel,roleLabel} from "./labels";
import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {coverCommand,coverValues} from "./cover";
import {coverProjection} from "./specialized-panels";

const label=(type:"ARMY"|"ROLE",value:string)=>type==="ARMY"?armyLabel(value):roleLabel(value);
export function CoverPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
  const [type,setType]=useState<"ARMY"|"ROLE">("ARMY"),[value,setValue]=useState("");
  const cover=coverProjection(view);
  if(!cover)return null;
  const own=view.own!,generated=cover.policy==="SERVER_GENERATED",what=type==="ARMY"?"votre armée":"votre rôle";
  const status=cover.type?<p>Couverture prête : <strong>{cover.type==="ARMY"?"Armée":"Rôle"}</strong>. {cover.consumed?"Elle a servi.":"Elle n’a pas encore servi."}{!generated&&cover.value?` Fausse réponse : ${label(cover.type,cover.value)}.`:""}</p>
    :view.phase!=="PREPARATION"||own.preparation.ready?<p>Préparation terminée.</p>:!own.preparation.availableActions.includes("DOUBLE_AGENT_COVER")?<p>Indisponible pour cette manche.</p>:null;
  return <PowerCard id="cover-heading" title="Couverture" text="Le premier joueur qui espionne votre armée, ou votre rôle, reçoit une fausse réponse pendant cette manche." left={timesLeft(cover.chargesRemaining)}
    connected={connected} pending={pending} message={message} status={status} command={coverCommand(view,type,value)}
    recap={`Cacher ${what} pendant cette manche.${generated?" Vous ne saurez pas quelle fausse réponse est donnée.":""}`} confirm="Confirmer la couverture" onSubmit={onSubmit}>
    <Choices name="cover-type" value={type} options={[["ARMY","Cacher mon armée"],["ROLE","Cacher mon rôle"]]} onChange={v=>{setType(v as typeof type);setValue("");}}/>
    {!generated&&<><p className="choice-title" id="cover-value-title">Fausse réponse</p><Choices name="cover-value" labelledBy="cover-value-title" value={value} options={coverValues(view,type).map(v=>[v,label(type,v)] as const)} onChange={setValue}/></>}
  </PowerCard>;
}
