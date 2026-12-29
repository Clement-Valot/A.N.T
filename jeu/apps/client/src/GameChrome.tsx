import React from "react";
import type {GamePhase,GameView} from "../../../packages/protocol/src/index";
import {AntMark,ArmyEmblem,CardArt,Icon} from "./art";
import {IntelNotebookPanel} from "./IntelNotebookPanel";
import {armyLabel,familyLabel,missionKind,rolePower,roleLabel,tierLabel} from "./labels";

export type GameTab="action"|"carte"|"arsenal"|"dossier"|"renseignement";
const STEPS:[string,GamePhase[]][]=[
  ["Préparation",["ROUND_START","PREPARATION"]],["Marché",["MARKET"]],["Action",["MILITARY_PROGRAMMING"]],
  ["Accusation",["MILITARY_REVEAL","ACCUSATION_WINDOW"]],
  ["Résultats",["INTEL_RESOLUTION","COMBAT_VALIDATION","COMBAT_SNAPSHOT","COMBAT_RESOLUTION","TRANSFER_RESOLUTION","DEFERRED_EFFECTS","ACCUSATION_RESOLUTION","ROUND_CLOSING","INTEL_DELIVERY","ROUND_END"]]
];

export function Brand(){
  return <div className="brand-block"><AntMark/><span className="brand">A.N.T.</span></div>;
}
function Gauge({icon,label,value,max}:{icon:string;label:string;value:number|null|undefined;max?:number}){
  const known=typeof value==="number";
  return <div className={`gauge gauge-${icon}`} title={max?`${label}, ${max} au maximum`:label}>
    <Icon name={icon}/><strong>{known?value:"?"}</strong><span className="gauge-label">{label}</span>
  </div>;
}
export function Resources({view}:{view:GameView}){
  const own=view.own;
  return <div className="gauges" role="group" aria-label="Mes ressources">
    <Gauge icon="coin" label="Pièces" value={own?.resources?.coins} max={8}/>
    <Gauge icon="energy" label="Énergie" value={own?.resources?.energy} max={5}/>
    <Gauge icon="pm" label="PM" value={own?.score.totalPM}/>
  </div>;
}
/** Where we are: nine rounds, and the five steps of a round. */
export function RoundTrack({view}:{view:GameView}){
  const current=STEPS.findIndex(([,phases])=>phases.includes(view.phase));
  if(view.round<1||current<0)return null;
  return <div className="round-track">
    <p className="round-count">Manche <strong>{view.round}</strong> sur 9</p>
    <ol>{STEPS.map(([label],i)=><li key={label} className={i<current?"step-done":i===current?"step-now":""} aria-current={i===current?"step":undefined}><span className="sr-only">{label}</span></li>)}</ol>
  </div>;
}
export function GameTabs({tab,onTab,stacks}:{tab:GameTab;onTab:(tab:GameTab)=>void;stacks:number}){
  const item=(id:GameTab,icon:string,label:string)=><button type="button" className="tab" data-tab-id={id} aria-pressed={tab===id} onClick={()=>onTab(id)}><Icon name={icon}/><span>{label}</span></button>;
  return <nav className="tabs" aria-label="Parties de l’écran">
    {item("action","action","Jouer")}{item("carte","map","Carte")}{item("dossier","dossier","Missions")}{item("arsenal","arsenal",stacks?`Arsenal (${stacks})`:"Arsenal")}{item("renseignement","INTEL","Carnet")}
  </nav>;
}
export function DossierPanel({view}:{view:GameView}){
  const own=view.own;
  return <aside className="panel dossier" aria-label="Mon dossier">
    <div className={`identity${own?` family-${own.armyId}`:""}`}>
      <p className="eyebrow">Identité secrète</p>
      {own&&<ArmyEmblem army={own.armyId}/>}
      <h2>{own?roleLabel(own.roleId):"Inconnu"}</h2>
      <p className="identity-army">{own?`${own.armyId==="NAVAL"?"Armée Navale":`Armée ${armyLabel(own.armyId)}`}`:"Armée inconnue"}</p>
      {own&&<p className="identity-power">{rolePower(own.roleId)}</p>}
    </div>
    {view.phase!=="MISSION_DRAFT"&&!!own?.missionDraft.selected.length&&<section className="my-missions" aria-labelledby="my-missions-heading">
      <h2 id="my-missions-heading">Mes missions</h2>
      {own.missionDraft.selected.map(m=><div className={`mission-item paper${m.completed?" mission-done":""}`} key={m.id}>
        <p><strong>{m.name}</strong></p><p className="stamp mission-state">{m.completed?"Accomplie":"En cours"}</p>
        {m.description&&<p>{m.description}</p>}<p className="muted">{missionKind(m)}</p>
      </div>)}
    </section>}
  </aside>;
}
export function ArsenalPanel({view}:{view:GameView}){
  const stacks=view.ownStacks;
  return <section className="panel arsenal" aria-labelledby="arsenal-heading">
    <h2 id="arsenal-heading">Mon arsenal</h2>
    {!stacks?.length?<p className="muted">{stacks?"Vide pour l’instant. Vos constructions apparaîtront ici.":"Arsenal indisponible."}</p>:
      <ul className="arsenal-list">{stacks.map(s=><li key={s.id} className={`stack family-${s.activeCard.families[0]??"UNIVERSAL"}${s.sabotaged?" stack-sabotaged":""}`}>
        <CardArt name={s.activeCard.name} tier={s.activeCard.tier} families={s.activeCard.families}/>
        <div><strong>{s.activeCard.name}</strong>
          <span>{tierLabel(s.activeCard.tier)} · {s.activeCard.families.map(familyLabel).join(" / ")}</span>
          <span>{s.totalPM} PM{s.consumedCardCount?` · ${s.consumedCardCount} carte${s.consumedCardCount>1?"s":""} dessous`:""}{s.sabotaged?" · Sabotée":""}</span></div>
      </li>)}</ul>}
  </section>;
}
export function PlayersPanel({view,playerId}:{view:GameView;playerId:string}){
  const active=view.phase==="MARKET"?view.market?.activePlayerId:null;
  return <aside className="panel roster" aria-label="Joueurs et renseignements">
    <IntelNotebookPanel view={view}/>
    <h2 id="players-heading">Joueurs</h2>
    <ul className="players">{view.players.map(p=><li className={`player${p.id===active?" player-active":""}${p.isConnected?"":" player-away"}`} key={p.id}>
      <span className="player-initial" aria-hidden="true">{p.displayName.slice(0,1).toUpperCase()}</span>
      <span className="player-name">{p.displayName}{p.id===playerId?" (vous)":""}{!p.isConnected&&<small>Absent</small>}{p.id===active&&<small>Au marché</small>}</span>
      <span className="player-cards" title="Cartes construites">{p.constructedCardCount}<Icon name="arsenal"/></span>
    </li>)}</ul>
    <p className="muted game-version">Version de partie : {view.gameVersion}</p>
  </aside>;
}
