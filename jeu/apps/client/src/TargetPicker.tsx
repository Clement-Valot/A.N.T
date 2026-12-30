import React,{useContext,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {GameView} from "../../../packages/protocol/src/index";
import {DecisionClock} from "./StageDecisionPanel";
import {PlayerBadge} from "./PlayerBadge";
import {zoneLabel} from "./WorldMap";
import {ArmyCycle,tieHint} from "./ArmyCycle";
import {builtText,purchasesOf} from "./Inventory";
import {WorldContext,knownAbout,type Board} from "./world";

export type Pick={target:string;onPick:(id:string)=>void;/** A protection may be for myself. */self?:boolean;/** An attack: recall which army wins a level fight. */fight?:boolean;excluded?:readonly string[]};
/** All players at once, one tap chooses. Shown over the game, so the target never has to be found on the map. */
export function TargetSheet({view,playerId,board,title,pick,onClose}:{view:GameView;playerId:string;board:Board;title:string;pick:Pick;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  const players=view.players.filter(p=>p.id!==playerId||pick.self).sort((a,b)=>Number(b.id===playerId)-Number(a.id===playerId));
  return <dialog ref={dialog} className="profile targets" aria-labelledby="targets-title" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body">
      <header><div><h2 id="targets-title">{title}</h2><p>Touchez un joueur</p></div><DecisionClock view={view}/>
        <button type="button" className="profile-close" aria-label="Fermer sans choisir" onClick={()=>dialog.current?.close()}>×</button></header>
      {pick.fight&&<ArmyCycle mine={view.own?.armyId}/>}
      <div className="targets-grid">{players.map(p=>{
        const me=p.id===playerId,own=view.own?.armyId,armies=me?(own?[own]:[]):board[p.id]?.armies??[],force=me?undefined:knownAbout(view,p.id).force,barred=!!pick.excluded?.includes(p.id),hint=pick.fight?tieHint(view.own?.armyId,armies):null,built=me?"":builtText(purchasesOf(view,p.id));
        return <button key={p.id} type="button" data-target={p.id} disabled={barred} aria-pressed={pick.target===p.id} onClick={()=>{pick.onPick(p.id);dialog.current?.close();}}>
          <PlayerBadge armies={armies}/><strong>{me?"Vous":p.displayName}</strong>
          <span>{barred?"Déjà visé":me?"Moi-même":armies.length?`${armies.map(a=>zoneLabel[a]).join(" ou ")}, selon vous`:"Armée inconnue"}</span>
          {force!==undefined&&<span>Puissance {force}</span>}
          {built&&<span>{built}</span>}
          {hint&&<span className={`outcome-${hint.tone}`}>{hint.text}</span>}
        </button>;})}</div>
    </div>
  </dialog>;
}
/** The button that opens the list. `ask` changes each time the list should open by itself. */
export function TargetButton({title,pick,disabled=false,ask,className=""}:{title:string;pick:Pick;disabled?:boolean;ask?:string|number;className?:string}){
  const {view,playerId,board}=useContext(WorldContext),[open,setOpen]=useState(false);
  useEffect(()=>{if(ask)setOpen(true);},[ask]);
  return <><button type="button" className={`target-open ${pick.target?"secondary":""} ${className}`} disabled={disabled} onClick={()=>setOpen(true)}>{pick.target?"Changer de joueur":"Choisir un joueur"}</button>
    {/* Out of the panel, which would otherwise dress its buttons. */}
    {open&&!disabled&&view&&createPortal(<TargetSheet view={view} playerId={playerId} board={board} title={title} pick={pick} onClose={()=>setOpen(false)}/>,document.body)}</>;
}
