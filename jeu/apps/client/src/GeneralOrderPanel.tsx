import React,{useState} from "react";
import {PowerCard} from "./PowerCard";
import {Choices} from "./Choices";
import type {ClientCommand,GameView,GeneralOrder} from "../../../packages/protocol/src/index";
import {generalOrderCommand,generalOrderLabels} from "./general-order";
import {generalOrderPresent} from "./specialized-panels";
const ORDERS=Object.keys(generalOrderLabels) as GeneralOrder[];
export function GeneralOrderPanel({view,connected,pending,message,onSubmit}:{view:GameView;connected:boolean;pending:boolean;message:string;onSubmit:(command:ClientCommand)=>void}){
 const [order,setOrder]=useState<GeneralOrder|"">("");
 if(!generalOrderPresent(view))return null;
 const own=view.own,power=own?.preparation.generalOrder,active=view.generalOrder;
 const points=own?.commandPoints===undefined?"":own.commandPoints===null?"Commandements inconnus":`${own.commandPoints} Commandement${own.commandPoints>1?"s":""}`;
 if(own?.roleId!=="GENERAL"||!power||view.phase!=="PREPARATION")return <section className="general-order-panel power-card" aria-labelledby="general-order-heading">
  <h2 id="general-order-heading" tabIndex={-1}>Ordre public</h2>
  {active?<p>Le Général demande : <strong>{generalOrderLabels[active.order]}</strong>. Vous êtes libre de le suivre ou non.</p>:<p>Aucun ordre pour cette manche.</p>}
  {own?.roleId==="GENERAL"&&points&&<p className="power-left">{points}</p>}
 </section>;
 const status=power.order?<p>Votre ordre : <strong>{generalOrderLabels[power.order]}</strong>. Il est visible de tous, sans votre nom.</p>:own.preparation.ready?<p>Préparation terminée.</p>:!power.canProgram?<p>Indisponible pour cette manche.</p>:null;
 return <PowerCard id="general-order-heading" title="Ordre public" text="Donnez une consigne à tous, sans votre nom. Si un joueur de votre armée la suit, vous gagnez 1 Commandement." left={points||"Une fois par manche"}
  connected={connected} pending={pending} message={message} status={status} command={order?generalOrderCommand(view,order):null}
  recap={`Ordonner : ${order?generalOrderLabels[order]:""}.`} confirm="Donner l’ordre" onSubmit={onSubmit}>
  <Choices name="general-order" value={order} options={ORDERS.map(o=>[o,generalOrderLabels[o]] as const)} onChange={v=>setOrder(v as GeneralOrder)}/>
 </PowerCard>;
}
