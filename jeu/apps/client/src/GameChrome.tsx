import React from "react";
import type {GamePhase,GameView} from "../../../packages/protocol/src/index";
import {ArmyEmblem,CardArt,Icon} from "./art";
import {IMAGES} from "./images";
import {PlayerBadge} from "./PlayerBadge";
import {armyLabel,familyLabel,missionKind,rolePower,roleLabel,tierLabel} from "./labels";
import {RoleGuidePanel} from "./RoleDialog";
import {stepOf} from "./steps";

const STEPS:[string,GamePhase[]][]=[
  ["Préparation",["ROUND_START","PREPARATION"]],["Marché",["MARKET"]],["Opérations",["MILITARY_PROGRAMMING"]],
  ["Accusation",["MILITARY_REVEAL","ACCUSATION_WINDOW"]],
  ["Résultats",["INTEL_RESOLUTION","COMBAT_VALIDATION","COMBAT_SNAPSHOT","COMBAT_RESOLUTION","TRANSFER_RESOLUTION","DEFERRED_EFFECTS","ACCUSATION_RESOLUTION","ROUND_CLOSING","INTEL_DELIVERY","ROUND_END"]]
];

export function Brand(){
  return <img className="logo" src={IMAGES.logo} alt="A.N.T."/>;
}
/** Top left, with my resources: my identity, missions, arsenal and notebook are one tap away. */
export function ProfileButton({view,onOpen}:{view:GameView;onOpen:()=>void}){
  return <button type="button" className="my-profile" onClick={onOpen}><span className="sr-only">Mon profil</span><PlayerBadge armies={view.own?[view.own.armyId]:[]}/><Resources view={view}/></button>;
}
function Gauge({icon,label,value,max}:{icon:string;label:string;value:number|null|undefined;max?:number}){
  const known=typeof value==="number";
  return <span className={`gauge gauge-${icon}`} title={max?`${label}, ${max} au maximum`:label}>
    <Icon name={icon}/><strong>{known?value:"?"}</strong><span className="gauge-label">{label}</span>
  </span>;
}
export function Resources({view}:{view:GameView}){
  const own=view.own;
  return <span className="gauges">
    <Gauge icon="coin" label="Pièces" value={own?.resources?.coins} max={8}/>
    <Gauge icon="energy" label="Énergie" value={own?.resources?.energy} max={5}/>
    <Gauge icon="pm" label="PM" value={own?.score.totalPM}/>
  </span>;
}
/** Where we are: nine rounds, and the steps of a round. */
export function RoundTrack({view}:{view:GameView}){
  // Without accusations, the Strategist's short pause belongs to the end of the operations.
  const steps=view.withoutAccusations?STEPS.filter(([label])=>label!=="Accusation").map(([label,phases]):typeof STEPS[number]=>[label,label==="Opérations"?[...phases,"MILITARY_REVEAL","ACCUSATION_WINDOW"]:phases]):STEPS;
  const current=steps.findIndex(([,phases])=>phases.includes(view.phase));
  if(view.round<1||current<0)return null;
  return <div className="round-track">
    <p className="round-count"><strong className="step-name"><Icon name={stepOf(view).icon}/>{steps[current]![0]}</strong><span>Manche {view.round} sur 9</span></p>
    <ol>{steps.map(([label],i)=><li key={label} className={i<current?"step-done":i===current?"step-now":""} aria-current={i===current?"step":undefined}><span className="sr-only">{label}</span></li>)}</ol>
  </div>;
}
/** Who I am, in one line, when the game starts. */
export function IdentityStrip({view,onRole}:{view:GameView;onRole:()=>void}){
  const own=view.own;if(!own)return null;
  return <section className={`identity-strip family-${own.armyId}`} aria-label="Mon identité secrète"><PlayerBadge armies={[own.armyId]}/>
    <div><h2>{roleLabel(own.roleId)}, armée {own.armyId==="NAVAL"?"navale":own.armyId==="AIR"?"de l’Air":"de Terre"}</h2><p>{rolePower(own.roleId)}</p></div><button type="button" className="secondary" onClick={onRole}>Mon rôle en détail</button></section>;
}
/** Between the map and the actions: the name and colour of the step, always in the same place. */
export function StepTab({view,playerId}:{view:GameView;playerId:string}){
  const step=stepOf(view),mine=view.phase==="MARKET"&&view.market?.activePlayerId===playerId;
  return <p className={`step-tab${mine?" step-tab-mine":""}`} key={step.id}><Icon name={step.icon}/><strong>{step.label}</strong>{mine?<span>À vous d’acheter</span>:step.hint&&<span>{step.hint}</span>}</p>;
}
export function DossierPanel({view}:{view:GameView}){
  const own=view.own;
  return <aside className="panel dossier" aria-label="Mon dossier">
    <div className={`identity${own?` family-${own.armyId}`:""}`}>
      <p className="eyebrow">Identité secrète</p>
      {own&&<ArmyEmblem army={own.armyId}/>}
      <h2>{own?roleLabel(own.roleId):"Inconnu"}</h2>
      <p className="identity-army">{own?`${own.armyId==="NAVAL"?"Armée Navale":`Armée ${armyLabel(own.armyId)}`}`:"Armée inconnue"}</p>
      </div>
    {own&&<RoleGuidePanel role={own.roleId}/>}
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
      <ul className="arsenal-list">{stacks.map(s=><li key={s.id} className={`stack tier-${s.activeCard.tier} family-${s.activeCard.families[0]??"UNIVERSAL"}${s.sabotaged?" stack-sabotaged":""}`}>
        <CardArt name={s.activeCard.name} tier={s.activeCard.tier} families={s.activeCard.families}/>
        <div><strong>{s.activeCard.name}</strong>
          <span>{tierLabel(s.activeCard.tier)} · {s.activeCard.families.map(familyLabel).join(" / ")}</span>
          <span>{s.totalPM} PM{s.consumedCardCount?` · ${s.consumedCardCount} carte${s.consumedCardCount>1?"s":""} dessous`:""}{s.sabotaged?" · Sabotée":""}</span></div>
      </li>)}</ul>}
  </section>;
}
