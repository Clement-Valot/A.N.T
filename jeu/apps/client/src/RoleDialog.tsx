import React,{useEffect,useRef,useState} from "react";
import type {GameView,RoleId} from "../../../packages/protocol/src/index";
import {DecisionClock} from "./StageDecisionPanel";
import {PlayerBadge} from "./PlayerBadge";
import {IMAGES} from "./images";
import {roleLabel} from "./labels";
import {ROLE_GUIDES} from "./role-guide";
import {STRONGEST_ARMY_PM} from "../../../packages/game-data/src/index";

/** Every power of a role, in full: when, how many times, what it does, and what it is worth at the end. */
export function RoleGuidePanel({role}:{role:RoleId}){
  const guide=ROLE_GUIDES[role];
  return <div className="role-guide">
    {guide.powers.map(p=><section key={p.name} className="role-power">
      <h3>{p.name}</h3><p className="role-tags"><span>{p.when}</span><span>{p.times}</span></p>
      {p.text.map(t=><p key={t}>{t}</p>)}
    </section>)}
    <section className="role-power role-bonus"><h3>Bonus de fin de partie</h3><p>{guide.bonus}</p></section>
  </div>;
}
const KEY="ant-role-vu";
type Store=Pick<Storage,"getItem"|"setItem">;
export function roleSeen(store:Pick<Store,"getItem">|undefined,game:string):boolean{try{return store?.getItem(KEY)===game;}catch{return false;}}
/** Opens by itself once in each game, before the missions are chosen; afterwards only when asked. */
export function useRoleDialog(view:GameView|null,playerId:string){
  const [asked,setAsked]=useState(false),[closed,setClosed]=useState(""),game=view?.own?`${view.gameId}:${playerId}`:"";
  const first=!!game&&view!.phase==="MISSION_DRAFT"&&!view!.own!.missionDraft.locked&&closed!==game&&!roleSeen(globalThis.localStorage,game);
  const close=()=>{setAsked(false);setClosed(game);try{globalThis.localStorage?.setItem(KEY,game);}catch{/* Shown again after a reload. */}};
  return [!!game&&(first||asked),()=>setAsked(true),close] as const;
}
export function RoleDialog({view,onClose}:{view:GameView;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),own=view.own;
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  if(!own)return null;
  return <dialog ref={dialog} className="profile role-dialog" aria-labelledby="role-title" onClose={onClose}>
    <div className={`role-body family-${own.armyId}`}>
      <header><img src={IMAGES.soldier} alt=""/><div><p className="role-secret">Votre rôle secret</p><h2 id="role-title">{roleLabel(own.roleId)}</h2>
        <p className="role-army"><PlayerBadge armies={[own.armyId]}/>Armée {own.armyId==="NAVAL"?"navale":own.armyId==="AIR"?"de l’Air":"de Terre"}</p></div><DecisionClock view={view}/></header>
      <p className="role-brief">{ROLE_GUIDES[own.roleId].brief}</p>
      {view.armyBonus&&<section className="role-power role-allies"><h3>{view.players.length===6?"Votre allié":"Vos deux alliés"}</h3><p>{view.players.length===6?"Un autre joueur est dans votre armée. À vous de le trouver.":"Deux autres joueurs sont dans votre armée. À vous de les trouver."}</p><p>À la fin, l’armée qui a le plus de puissance donne +{STRONGEST_ARMY_PM} PM à chacun de ses joueurs. Un seul joueur gagne la partie.</p></section>}
      <RoleGuidePanel role={own.roleId}/>
      <div className="actions"><button type="button" onClick={()=>dialog.current?.close()}>{view.phase==="MISSION_DRAFT"&&!own.missionDraft.locked?"Choisir mes missions":"Fermer"}</button></div>
    </div>
  </dialog>;
}
