import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {CardTier,GameView,MarketPurchaseView} from "../../../packages/protocol/src/index";
import {IMAGES} from "./images";
import {knownAbout} from "./world";
import {DecisionClock} from "./StageDecisionPanel";

/** Public purchases: who, when and which category. Never the name of the card. */
export const TIERS:readonly CardTier[]=["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"];
const WORD:Record<CardTier,readonly [string,string]>={COMPONENT:["composant","composants"],WEAPON:["arme","armes"],HEAVY_WEAPON:["arme lourde","armes lourdes"],FORBIDDEN_ARSENAL:["arsenal interdit","arsenaux interdits"]};
export const ONE:Record<CardTier,string>={COMPONENT:"un composant",WEAPON:"une arme",HEAVY_WEAPON:"une arme lourde",FORBIDDEN_ARSENAL:"un arsenal interdit"};
export const purchasesOf=(view:GameView,id:string):readonly MarketPurchaseView[]=>view.market?.purchases?.filter(p=>p.playerId===id)??[];
const count=(list:readonly MarketPurchaseView[],tier:CardTier)=>list.filter(p=>p.tier===tier).length;
export const builtText=(list:readonly MarketPurchaseView[])=>TIERS.filter(t=>count(list,t)).map(t=>`${count(list,t)} ${WORD[t][count(list,t)>1?1:0]}`).join(", ");
/** Everybody's constructions on one page. */
export function InventorySheet({view,playerId,onClose}:{view:GameView;playerId:string;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  const players=[...view.players].sort((a,b)=>Number(b.id===playerId)-Number(a.id===playerId));
  return <dialog ref={dialog} className="profile inventory" aria-labelledby="inventory-title" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body"><header><div><h2 id="inventory-title">Qui a quoi ?</h2></div><DecisionClock view={view}/><button type="button" className="profile-close" aria-label="Fermer" onClick={()=>dialog.current?.close()}>×</button></header>
      <table><thead><tr><th scope="col">Joueur</th>{TIERS.map(t=><th key={t} scope="col"><img src={IMAGES[t]} alt=""/>{WORD[t][1]}</th>)}</tr></thead>
        <tbody>{players.map(p=>{const list=purchasesOf(view,p.id),last=list.at(-1),force=p.id===playerId?view.own?.score.cardsPM:knownAbout(view,p.id).force;
          return <tr key={p.id} className={p.id===playerId?"inventory-me":""}><th scope="row">{p.id===playerId?"Vous":p.displayName}{force!==undefined&&<small>Puissance {force}</small>}</th>
            {TIERS.map(t=><td key={t} className={`tier-${t}${last?.tier===t&&last.round===view.round?" inventory-new":""}`}>{count(list,t)||<span className="muted">–</span>}</td>)}</tr>;})}</tbody></table>
      <p className="muted">Case jaune : achat de cette manche. Pour connaître la puissance exacte d’un joueur, espionnez sa Force.</p></div>
  </dialog>;
}
export function InventoryButton({view,playerId}:{view:GameView;playerId:string}){
  const [open,setOpen]=useState(false);if(!view.market?.purchases?.length)return null;
  return <><button type="button" className="secondary inventory-open" onClick={()=>setOpen(true)}>Qui a quoi ?</button>{open&&createPortal(<InventorySheet view={view} playerId={playerId} onClose={()=>setOpen(false)}/>,document.body)}</>;
}
