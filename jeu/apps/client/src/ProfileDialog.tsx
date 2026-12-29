import React,{useEffect,useRef} from "react";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";
import {DecisionClock} from "./StageDecisionPanel";
import {ArsenalPanel,DossierPanel} from "./GameChrome";
import {IMAGES} from "./images";
import {IntelNotebookPanel} from "./IntelNotebookPanel";
import {ARMY_ORDER,spotFor,type Place} from "./map-geometry";
import {armyLabel,roleLabel} from "./labels";
import {knownAbout,pawnsExcept,type Board} from "./world";
import {zoneLabel} from "./WorldMap";

const plural=(n:number,word:string)=>`${n} ${word}${n>1?"s":""}`;

/** One closed crate for each construction: only their number is public. */
function Crates({count}:{count:number}){
  return count?<ul className="crates" aria-label={plural(count,"construction")}>{Array.from({length:count},(_,i)=><li key={i}><img src={IMAGES.crateUnknown} alt="Construction inconnue"/></li>)}</ul>
    :<p className="muted crates-none">Aucune construction pour l’instant.</p>;
}
function Opponent({view,id,board,onMove}:{view:GameView;id:string;board:Board;onMove:(id:string,where:Place|null)=>void}){
  const player=view.players.find(p=>p.id===id)!,known=knownAbout(view,id),mine=board[id]?.armies??[];
  const facts=[known.army!==undefined&&`Armée ${armyLabel(String(known.army))}`,known.role!==undefined&&`Rôle ${roleLabel(String(known.role))}`].filter(Boolean);
  const toggle=(army:ArmyId)=>{
    const next=mine.includes(army)?mine.filter(a=>a!==army):[...mine,army].slice(-2);
    onMove(id,next.length?spotFor(next,pawnsExcept(board,id,view.own?.armyId)):null);
  };
  return <>
    <Crates count={player.constructedCardCount}/>
    {facts.length>0&&<p className="profile-facts"><strong>{facts.join(", ")}</strong>, d’après vos renseignements. Ils peuvent être faux.</p>}
    {(known.won>0||known.lost>0)&&<p className="profile-facts">Contre ce joueur : {plural(known.won,"victoire")}, {plural(known.lost,"défaite")}.</p>}
    <div className="profile-army"><p id="profile-army">À votre avis, son armée ? Touchez-en deux si vous hésitez.</p>
      <div role="group" aria-labelledby="profile-army">{ARMY_ORDER.map(army=><button key={army} type="button" className={`move-${army}`} aria-pressed={mine.includes(army)} onClick={()=>toggle(army)}>{zoneLabel[army]}</button>)}</div>
    </div>
  </>;
}

/** A player seen face to face. Mine shows everything I own; the others only what is public or in my notebook. */
export function ProfileDialog({view,playerId,id,board,onMove,onClose,onLeave}:{view:GameView;playerId:string;id:string;board:Board;onMove:(id:string,where:Place|null)=>void;onClose:()=>void;onLeave?:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),me=id===playerId,player=view.players.find(p=>p.id===id);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  if(!player)return null;
  const force=me?view.own?.score.cardsPM:knownAbout(view,id).force;
  return <dialog ref={dialog} className={`profile${me?" profile-me":""}`} aria-labelledby="profile-name" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body">
      <header><div><h2 id="profile-name">{me?"Vous":player.displayName}</h2>
        <p>{force===undefined?"Puissance inconnue":`Puissance ${force}${me?"":", d’après votre espion"}`}{!player.isConnected&&" · Absent"}</p></div>
        <DecisionClock view={view}/>
        <button type="button" className="profile-close" aria-label="Fermer" onClick={()=>dialog.current?.close()}>×</button></header>
      <img className="profile-picture" src={IMAGES.soldier} alt=""/>
      {me?<><DossierPanel view={view}/><ArsenalPanel view={view}/><section className="panel"><IntelNotebookPanel view={view}/></section>{onLeave&&<button type="button" className="secondary" onClick={onLeave}>Revenir à l’accueil</button>}</>
        :<Opponent view={view} id={id} board={board} onMove={onMove}/>}
    </div>
  </dialog>;
}
