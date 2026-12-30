import React,{useEffect,useRef} from "react";
import type {ArmyId,CardTier,GameView} from "../../../packages/protocol/src/index";
import {DecisionClock} from "./StageDecisionPanel";
import {ArsenalPanel,DossierPanel} from "./GameChrome";
import {IMAGES} from "./images";
import {purchasesOf} from "./Inventory";
import {IntelNotebookPanel} from "./IntelNotebookPanel";
import {ARMY_ORDER,spotFor,type Place} from "./map-geometry";
import {armyLabel,roleLabel,tierLabel} from "./labels";
import {knownAbout,pawnsExcept,type Board} from "./world";
import {zoneLabel} from "./WorldMap";

const plural=(n:number,word:string)=>`${n} ${word}${n>1?"s":""}`;

/** One crate for each construction. Those seen by a successful Force intelligence show their category; later ones stay closed. */
function Crates({count,tiers,rounds}:{count:number;tiers:readonly CardTier[];rounds?:readonly number[]}){
  if(!count)return <p className="muted crates-none">Aucune construction pour l’instant.</p>;
  return <ul className="crates" aria-label={plural(count,"construction")}>{Array.from({length:count},(_,i)=>{const tier=tiers[i];
    return <li key={i}><img src={tier?IMAGES[tier]:IMAGES.crateUnknown} alt=""/><span>{tier?tierLabel(tier):"Inconnue"}{rounds&&<><br/>manche {rounds[i]}</>}</span></li>;})}</ul>;
}
function Opponent({view,id,board,onMove}:{view:GameView;id:string;board:Board;onMove:(id:string,where:Place|null)=>void}){
  const player=view.players.find(p=>p.id===id)!,known=knownAbout(view,id),bought=purchasesOf(view,id),mine=board[id]?.armies??[];
  const facts=[known.army!==undefined&&`Armée ${armyLabel(String(known.army))}`,known.role!==undefined&&`Rôle ${roleLabel(String(known.role))}`].filter(Boolean);
  const toggle=(army:ArmyId)=>{
    const next=mine.includes(army)?mine.filter(a=>a!==army):[...mine,army].slice(-2);
    onMove(id,next.length?spotFor(next,pawnsExcept(board,id,view.own?.armyId)):null);
  };
  return <>
    {bought.length===player.constructedCardCount?<Crates count={bought.length} tiers={bought.map(p=>p.tier)} rounds={bought.map(p=>p.round)}/>:<Crates count={player.constructedCardCount} tiers={known.tiers}/>}
    {facts.length>0&&<p className="profile-facts"><strong>{facts.join(", ")}</strong>, d’après vos renseignements. Ils peuvent être faux.</p>}
    {(known.won>0||known.lost>0)&&<p className="profile-facts">Contre ce joueur : {plural(known.won,"victoire")}, {plural(known.lost,"défaite")}.</p>}
    <div className="profile-army">{board[id]?.check&&<p className="profile-check">Placé tout seul après votre espionnage. À vérifier : le renseignement peut être faux.</p>}<p id="profile-army">À votre avis, son armée ? Touchez-en deux si vous hésitez.</p>
      <div role="group" aria-labelledby="profile-army">{ARMY_ORDER.map(army=><button key={army} type="button" className={`move-${army}`} aria-pressed={mine.includes(army)} onClick={()=>toggle(army)}>{zoneLabel[army]}</button>)}</div>
    </div>
  </>;
}

/** A player seen face to face. Mine shows everything I own; the others only what is public or in my notebook. */
export function ProfileDialog({view,playerId,id,board,onMove,onClose,onTalk}:{view:GameView;playerId:string;id:string;board:Board;onMove:(id:string,where:Place|null)=>void;onClose:()=>void;onTalk?:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),me=id===playerId,player=view.players.find(p=>p.id===id);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  if(!player)return null;
  const known=knownAbout(view,id),force=me?view.own?.score.cardsPM:known.force;
  return <dialog ref={dialog} className={`profile${me?" profile-me":""}`} aria-labelledby="profile-name" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body">
      <header><div><h2 id="profile-name">{me?"Vous":player.displayName}</h2>
        <p>{force===undefined?"Puissance inconnue":`Puissance ${force}${me?"":` à la manche ${known.forceRound}, d’après votre espion`}`}{!player.isConnected&&" · Absent"}</p></div>
        <DecisionClock view={view}/>
        <button type="button" className="profile-close" aria-label="Fermer" onClick={()=>dialog.current?.close()}>×</button></header>
      <img className="profile-picture" src={IMAGES.soldier} alt=""/>
      {me?<><DossierPanel view={view}/><ArsenalPanel view={view}/><section className="panel"><IntelNotebookPanel view={view}/></section></>
        :<><Opponent view={view} id={id} board={board} onMove={onMove}/>{onTalk&&<button type="button" className="secondary" onClick={onTalk}>Lui parler</button>}</>}
    </div>
  </dialog>;
}
