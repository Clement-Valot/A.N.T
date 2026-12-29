import React,{useRef,useState} from "react";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";
import {AntMark} from "./art";
import {armyLabel,roleLabel} from "./labels";
import {knownAbout,type Board,type Picking} from "./world";

const ZONES:[ArmyId,string][]=[["AIR","Ciel"],["NAVAL","Mer"],["LAND","Terre"]];
const zoneName=(army:ArmyId|null)=>ZONES.find(([id])=>id===army)?.[1]??"Armée inconnue";

/** Sunset sky, sea and land: each part has the colour of its army. Stretches to any size. */
export function Landscape(){
  return <svg className="landscape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff6a2b"/><stop offset=".55" stopColor="#ffa03c"/><stop offset="1" stopColor="#ffe08a"/></linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5fe3f2"/><stop offset=".35" stopColor="#19b4e0"/><stop offset="1" stopColor="#0b6fc4"/></linearGradient>
      <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a4e35a"/><stop offset="1" stopColor="#2f9e3f"/></linearGradient>
    </defs>
    <path d="M0 0h100v46H0z" fill="url(#sky)"/>
    <ellipse cx="42" cy="43" rx="9" ry="11" fill="#fff3b8"/>
    <path d="M52 44 62 31l6 6 9-13 9 12 6-6 8 9v10H52z" fill="#c9527a"/><path d="M77 24l4 5.500-3 2-2-1.500-3 2zM62 31l3 3-2.500 1.500-2-1.500-1 .5z" fill="#ffe9d6"/>
    <path d="M0 43h100v57H0z" fill="url(#sea)"/>
    {[[42,45,16],[41,49,11],[43,53,13],[41.500,58,8],[43,63,9],[42,69,5]].map(([x,y,w])=><rect key={y} x={x!-w!/2} y={y} width={w} height="1.300" rx="1" fill="#fff3b8" opacity=".6"/>)}
    <path d="M52 42c10-3 30-3 48-1v59H45c5-8 0-14 5-21 4-6-3-10 0-17 2-6-2-11-1-20z" fill="#ffe6a1"/>
    <path d="M55 42c10-3 28-2 45-1v59H49c5-8 0-14 5-21 4-6-3-10 0-17 2-6-1-11 1-20z" fill="url(#land)"/>
    <path d="M58 58c10-7 26-6 42-2v14c-14-5-28-4-40 1-3-4-4-9-2-13z" fill="#7fd04a" opacity=".75"/>
    <path d="M56 86c12-8 28-9 44-6v20H52c0-5 1-10 4-14z" fill="#258a3a" opacity=".6"/>
  </svg>;
}
const CLOUD="M14 34a12 12 0 0 1 3-23 17 17 0 0 1 31-3 13 13 0 0 1 20 8 10 10 0 0 1 2 18z";
function Scenery(){
  return <div className="scenery" aria-hidden="true">
    <svg className="cloud" viewBox="0 0 84 36" style={{left:"6%",top:"5%"}}><path d={CLOUD}/></svg>
    <svg className="cloud" viewBox="0 0 84 36" style={{right:"5%",top:"9%",width:"13%"}}><path d={CLOUD}/></svg>
    <svg className="waves" viewBox="0 0 120 60" style={{left:"4%",top:"52%"}}><path d="M4 12q8-8 16 0t16 0M60 30q8-8 16 0t16 0M14 50q8-8 16 0t16 0"/></svg>
    <svg className="waves" viewBox="0 0 120 60" style={{left:"20%",top:"82%"}}><path d="M4 12q8-8 16 0t16 0M60 30q8-8 16 0t16 0"/></svg>
    {[[93,49,5],[88,52,4],[95,83,6],[61,90,5]].map(([x,y,w])=><svg key={x} className="tree" viewBox="0 0 40 52" style={{left:`${x}%`,top:`${y}%`,width:`${w}%`}}><path d="M17 38h6v13h-6z" fill="#7a4a24"/><path d="M20 0 36 24h-7l9 16H2l9-16H4z" fill="#14702f"/></svg>)}
  </div>;
}

export function WorldMap({view,playerId,board,onMove,picking}:{view:GameView;playerId:string;board:Board;onMove:(id:string,army:ArmyId|null)=>void;picking?:Picking|null}){
  const [open,setOpen]=useState(""),[drag,setDrag]=useState<{id:string;x:number;y:number;over:string}|null>(null);
  const start=useRef<{id:string;x:number;y:number;moved:boolean}|null>(null),justDragged=useRef(false);
  const active=view.phase==="MARKET"?view.market?.activePlayerId:null,own=view.own?.armyId??null;
  const chosen=picking?null:view.players.find(p=>p.id===open);
  const zoneAt=(x:number,y:number)=>document.elementsFromPoint(x,y).map(e=>e.closest<HTMLElement>("[data-zone]")?.dataset.zone).find(Boolean)??"";
  const token=(id:string)=>{
    const p=view.players.find(q=>q.id===id)!,me=id===playerId,dragging=drag?.id===id,target=picking?.target===id;
    const className=`token${me?" token-me":""}${target?" token-target":""}${id===active?" token-active":""}${p.isConnected?"":" token-away"}${dragging?" token-dragging":""}${!picking&&open===id?" token-open":""}`;
    const inside=<><span className="token-face"><AntMark className="token-ant"/></span><span className="token-name">{me?"Vous":p.displayName}</span>{id===active&&<span className="sr-only">, au marché</span>}{!p.isConnected&&<span className="sr-only">, absent</span>}</>;
    if(me)return <span key={id} className={className}>{inside}</span>;
    return <button key={id} type="button" className={className} data-player={id} aria-pressed={picking?target:open===id}
      style={dragging?{transform:`translate(${drag.x}px,${drag.y}px)`}:undefined}
      onPointerDown={e=>{if(e.button)return;justDragged.current=false;start.current={id,x:e.clientX,y:e.clientY,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const s=start.current;if(!s)return;const x=e.clientX-s.x,y=e.clientY-s.y;
        if(!s.moved&&Math.hypot(x,y)<8)return;
        s.moved=true;setDrag({id,x,y,over:zoneAt(e.clientX,e.clientY)});}}
      onPointerUp={e=>{const s=start.current;start.current=null;setDrag(null);if(!s?.moved)return;
        justDragged.current=true;const zone=zoneAt(e.clientX,e.clientY);if(zone)onMove(id,zone==="NONE"?null:zone as ArmyId);}}
      onPointerCancel={()=>{start.current=null;setDrag(null);}}
      onClick={()=>{if(justDragged.current){justDragged.current=false;return;}if(picking)picking.onPick(id);else setOpen(open===id?"":id);}}>{inside}</button>;
  };
  const zone=(army:ArmyId|null,players:string[])=><div className={`zone zone-${army??"NONE"}${drag?.over===(army??"NONE")?" zone-over":""}`} data-zone={army??"NONE"} role="group" aria-label={zoneName(army)}>
    <span className="zone-name" aria-hidden="true">{zoneName(army)}</span><div className="zone-tokens">{players.map(token)}</div></div>;
  const others=view.players.filter(p=>p.id!==playerId),unknown=others.filter(p=>!board[p.id]).map(p=>p.id);
  const known=chosen&&knownAbout(view,chosen.id);
  const facts=known?[known.army!==undefined&&`Armée ${armyLabel(String(known.army))} ?`,known.role!==undefined&&`${roleLabel(String(known.role))} ?`,known.force!==undefined&&`Force ${known.force} ?`,
    known.won>0&&`${known.won} combat${known.won>1?"s":""} gagné${known.won>1?"s":""}`,known.lost>0&&`${known.lost} combat${known.lost>1?"s":""} perdu${known.lost>1?"s":""}`].filter(Boolean):[];
  return <section className={`world${picking?" world-picking":""}${drag?" world-dragging":""}`} aria-label="Carte des armées">
    <div className="world-scene"><Landscape/><Scenery/>
      {ZONES.map(([army])=><React.Fragment key={army}>{zone(army,[...(own===army?[playerId]:[]),...others.filter(p=>board[p.id]===army).map(p=>p.id)])}</React.Fragment>)}
      {picking&&<p className="world-hint" role="status">{picking.target?`Cible : ${view.players.find(p=>p.id===picking.target)?.displayName}`:"Touchez votre cible"}</p>}
    </div>
    {(unknown.length>0||drag)&&zone(null,unknown)}
    {chosen&&<div className="token-sheet" role="group" aria-label={`Placer ${chosen.displayName}`}>
      <p><strong>{chosen.displayName}</strong> <span>{facts.length?`Votre carnet : ${facts.join(", ")}`:"Rien dans votre carnet."}</span></p>
      <div className="token-moves">{ZONES.map(([army,label])=><button key={army} type="button" className={`move-${army}`} aria-pressed={board[chosen.id]===army} onClick={()=>{onMove(chosen.id,army);setOpen("");}}>{label}</button>)}
        <button type="button" className="secondary" aria-pressed={!board[chosen.id]} onClick={()=>{onMove(chosen.id,null);setOpen("");}}>Inconnue</button></div>
    </div>}
  </section>;
}
