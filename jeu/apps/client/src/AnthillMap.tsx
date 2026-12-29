import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {Icon} from "./art";
import {familyLabel,roleLabel} from "./labels";
import {generalOrderLabels} from "./general-order";

/** Places of the chambers, in percent of the map: mine in the middle, the others around it. */
const HOME={x:50,y:52};
const PLACES=[{x:18,y:16},{x:50,y:14},{x:82,y:16},{x:84,y:51},{x:81,y:84},{x:50,y:86},{x:19,y:84},{x:16,y:50}];
const tunnel=(p:{x:number;y:number})=>`M${HOME.x} ${HOME.y}Q${(HOME.x+p.x)/2+(p.y-HOME.y)*.16} ${(HOME.y+p.y)/2-(p.x-HOME.x)*.16} ${p.x} ${p.y}`;

/** What my own notebook and results say about someone. Intelligence can be false: nothing is presented as certain. */
export function knownAbout(view:GameView,id:string){
  const last=(type:string)=>view.own?.intelNotebook?.filter(e=>e.targetPlayerId===id&&e.type===type).at(-1)?.displayedValue;
  const fights=view.own?.roundResults?.flatMap(r=>r.combats??[]).filter(c=>c.opponentId===id)??[];
  return {army:last("ARMY"),role:last("ROLE"),force:last("FORCE"),won:fights.filter(c=>c.result==="WIN").length,lost:fights.filter(c=>c.result==="LOSS").length};
}
type Picking={target:string;onPick:(id:string)=>void;disabled:boolean;active:boolean};

export function AnthillMap({view,playerId,picking}:{view:GameView;playerId:string;picking?:Picking}){
  const others=view.players.filter(p=>p.id!==playerId),me=view.players.find(p=>p.id===playerId);
  const active=view.phase==="MARKET"?view.market?.activePlayerId:null;
  const place=(i:number)=>PLACES[i%PLACES.length]!;
  return <div className={`anthill${picking?" anthill-picking":""}${picking&&!picking.active?" anthill-idle":""}`} {...(picking?{role:"radiogroup","aria-label":"Joueur ciblé"}:{})}>
    <svg className="tunnels" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {others.map((p,i)=><path key={p.id} d={tunnel(place(i))}/>)}
      {others.map((p,i)=>picking?.active&&picking.target===p.id&&<path key={`to-${p.id}`} className="tunnel-lit" d={tunnel(place(i))}/>)}
    </svg>
    {me&&<div className={`chamber chamber-home${view.own?` family-${view.own.armyId}`:""}${me.id===active?" chamber-active":""}`} style={{left:`${HOME.x}%`,top:`${HOME.y}%`}}>
      <strong>{me.displayName}</strong><span className="chamber-cards">Vous · {me.constructedCardCount}<Icon name="arsenal"/></span>
      {me.id===active&&<span className="chamber-note">Au marché</span>}
    </div>}
    {others.map((p,i)=>{
      const known=knownAbout(view,p.id),chosen=picking?.active&&picking.target===p.id,style={left:`${place(i).x}%`,top:`${place(i).y}%`};
      const inside=<><strong>{p.displayName}</strong>
        <span className="chamber-cards" title="Cartes construites">{p.constructedCardCount}<Icon name="arsenal"/><span className="sr-only"> cartes construites</span></span>
        {(known.army!==undefined||known.role!==undefined||known.force!==undefined)&&<span className="chamber-known">{known.army!==undefined&&<span className={`family-tag family-${known.army}`}>{familyLabel(String(known.army))} ?</span>}{known.role!==undefined&&<span>{roleLabel(String(known.role))} ?</span>}{known.force!==undefined&&<span>Force {known.force} ?</span>}</span>}
        {!picking&&known.won+known.lost>0&&<span className="chamber-note">{known.won>0&&`${known.won} gagné${known.won>1?"s":""}`}{known.won>0&&known.lost>0&&" "}{known.lost>0&&`${known.lost} perdu${known.lost>1?"s":""}`}</span>}
        {p.id===active&&<span className="chamber-note">Au marché</span>}{!p.isConnected&&<span className="chamber-note">Absent</span>}</>;
      const className=`chamber${known.army!==undefined?` family-${known.army}`:""}${chosen?" chamber-target":""}${p.id===active?" chamber-active":""}${p.isConnected?"":" chamber-away"}`;
      return picking?<label key={p.id} className={className} style={style}><input type="radio" name="military-target" value={p.id} checked={!!chosen} disabled={picking.disabled||!picking.active} onChange={()=>picking.onPick(p.id)}/>{inside}</label>
        :<div key={p.id} className={className} style={style}>{inside}</div>;
    })}
  </div>;
}

/** The overview: everyone at a glance, with public facts and my own notes only. */
export function OverviewPanel({view,playerId}:{view:GameView;playerId:string}){
  const total=view.players.reduce((n,p)=>n+p.constructedCardCount,0),active=view.players.find(p=>p.id===view.market?.activePlayerId);
  return <section className="overview" aria-labelledby="overview-heading">
    <h2 id="overview-heading">Carte de la fourmilière</h2>
    <p className="overview-facts"><span><strong>{total}</strong> construction{total>1?"s":""} en tout</span>
      <span>{view.generalOrder?<>Ordre public : <strong>{generalOrderLabels[view.generalOrder.order]}</strong></>:"Aucun ordre public"}</span>
      {view.phase==="MARKET"&&active&&<span>Au marché : <strong>{active.displayName}</strong></span>}</p>
    <AnthillMap view={view} playerId={playerId}/>
    <p className="muted overview-legend">Un point d’interrogation signale un renseignement de votre carnet : il peut être faux. Vous seul voyez ces notes.</p>
  </section>;
}
