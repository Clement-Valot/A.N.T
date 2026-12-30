import React,{useRef,useState} from "react";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";
import {HOME,ARMY_ORDER,armiesAt,settle,sortArmies,type Place} from "./map-geometry";
import {IMAGES} from "./images";
import {PlayerBadge} from "./PlayerBadge";
import {knownAbout,pawnsExcept,type Board,type Picking} from "./world";

export const zoneLabel:Record<ArmyId,string>={AIR:"Air",NAVAL:"Mer",LAND:"Terre"};
const where=(armies:readonly ArmyId[])=>armies.length?armies.map(a=>zoneLabel[a]).join(" ou "):"Armée inconnue";
type Drag={id:string;x:number;y:number;armies:readonly ArmyId[]};

/** The staff map. A pawn stands where I think it belongs; between two armies when I hesitate. */
export function WorldMap({view,playerId,board,onMove,onOpen,picking}:{view:GameView;playerId:string;board:Board;onMove:(id:string,where:Place|null)=>void;onOpen:(id:string)=>void;picking?:Picking|null}){
  const [drag,setDrag]=useState<Drag|null>(null),map=useRef<HTMLDivElement>(null);
  const start=useRef<{x:number;y:number;gapX:number;gapY:number;moved:boolean}|null>(null),justDragged=useRef(false);
  const active=view.phase==="MARKET"?view.market?.activePlayerId:null,own=view.own?.armyId;
  /** Null outside the picture: back to the tray of unknown players. */
  const spot=(e:React.PointerEvent)=>{
    const box=map.current?.getBoundingClientRect(),s=start.current;if(!box||!s)return null;
    const x=(e.clientX-s.gapX-box.x)/box.width,y=(e.clientY-s.gapY-box.y)/box.height;
    return y>1.03||y<-.1||x<-.1||x>1.1?null:{x:Math.min(.92,Math.max(.09,x)),y:Math.min(.95,Math.max(.17,y))};
  };
  const pawn=(id:string)=>{
    const player=view.players.find(p=>p.id===id);if(!player)return null;
    const me=id===playerId,moving=drag?.id===id?drag:null,target=picking?.target===id,barred=!!picking&&(me?!picking.self:!!picking.excluded?.includes(id));
    const at:Place|undefined=me?(own&&{armies:[own],...HOME[own]}):board[id],armies=moving?.armies??at?.armies??[];
    const force=me?view.own?.score.cardsPM:knownAbout(view,id).force,name=me?"Vous":player.displayName;
    return <button key={id} type="button" data-player={id} data-armies={armies.join(" ")||"NONE"} aria-pressed={picking&&!barred?target:undefined} disabled={barred}
      className={`token${me?" token-me":""}${picking&&!barred?" token-pick":""}${target?" token-target":""}${id===active?" token-active":""}${player.isConnected?"":" token-away"}${moving?" token-dragging":""}`}
      style={{...(at?{left:`${at.x*100}%`,top:`${at.y*100}%`,zIndex:Math.round(at.y*100)}:{}),...(moving?{transform:`translate(${moving.x}px,${moving.y}px)`}:{})}}
      onPointerDown={e=>{if(e.button||me)return;const box=e.currentTarget.getBoundingClientRect();justDragged.current=false;
        start.current={x:e.clientX,y:e.clientY,gapX:e.clientX-box.x-box.width/2,gapY:e.clientY-box.y-62,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const s=start.current;if(!s)return;const x=e.clientX-s.x,y=e.clientY-s.y;
        if(!s.moved&&Math.hypot(x,y)<8)return;
        s.moved=true;const over=spot(e);setDrag({id,x,y,armies:over?armiesAt(over.x,over.y):[]});}}
      onPointerUp={e=>{const s=start.current,over=spot(e);start.current=null;setDrag(null);if(!s?.moved)return;
        justDragged.current=true;onMove(id,over&&settle(over.x,over.y,armiesAt(over.x,over.y),pawnsExcept(board,id,own)));}}
      onPointerCancel={()=>{start.current=null;setDrag(null);}}
      onClick={()=>{if(justDragged.current){justDragged.current=false;return;}if(picking)picking.onPick(id);else onOpen(id);}}>
      <PlayerBadge armies={armies}/>
      <span className="token-name">{name}<b aria-hidden="true" className={force===undefined?"token-unknown":""}>{force??"?"}</b></span>
      <span className="sr-only">, {where(sortArmies(armies))}, puissance {force??"inconnue"}{id===active?", au marché":""}{player.isConnected?"":", absent"}</span>
      {moving&&<span className="token-tip" aria-hidden="true">{where(armies)}</span>}
    </button>;
  };
  const others=view.players.filter(p=>p.id!==playerId).map(p=>p.id),unknown=others.filter(id=>!board[id]);
  const targetName=picking?.target===playerId?"vous":view.players.find(p=>p.id===picking?.target)?.displayName;
  return <section className={`world${picking?" world-picking":""}`} aria-label="Carte des armées">
    <div className="world-scene" ref={map} data-zone="MAP"><img className="world-picture" src={IMAGES.map} alt="" draggable={false}/>
      {ARMY_ORDER.map(a=><span key={a} className={`zone-name zone-${a}`} aria-hidden="true">{zoneLabel[a]}</span>)}
      {own&&pawn(playerId)}{others.filter(id=>board[id]).map(pawn)}
    </div>
    <div className={`tray${unknown.length||drag?"":" tray-empty"}`} data-zone="NONE" role="group" aria-label="Armée inconnue"><span className="tray-name" aria-hidden="true">Armée inconnue</span>{unknown.map(pawn)}
      {picking&&(targetName?<button type="button" className="world-hint" onClick={()=>onOpen(picking.target)}>Cible : {targetName}. <u>Son profil</u></button>
        :<p className="world-hint" role="status">Touchez {picking.self?"un joueur, ou vous":"votre cible"}</p>)}
    </div>
  </section>;
}
