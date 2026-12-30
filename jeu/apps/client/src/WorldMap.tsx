import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";
import {HOME,ARMY_ORDER,armiesAt,FULL,frameFor,fromScreen,pictureBox,settle,sortArmies,toScreen,type Place} from "./map-geometry";
import {IMAGES} from "./images";
import {PlayerBadge} from "./PlayerBadge";
import {knownAbout,pawnsExcept,type Board} from "./world";
import {Icon} from "./art";

export const zoneLabel:Record<ArmyId,string>={AIR:"Air",NAVAL:"Mer",LAND:"Terre"};
const where=(armies:readonly ArmyId[])=>armies.length?armies.map(a=>zoneLabel[a]).join(" ou "):"Armée inconnue";
type Drag={id:string;x:number;y:number;armies:readonly ArmyId[]};

const BUILT_MS=5000;
/** Players whose number of constructions has just grown: public, and otherwise easy to miss. */
export function justBuilt(before:GameView|null,after:GameView):string[]{
  if(!before||before.gameId!==after.gameId)return [];
  return after.players.filter(p=>p.constructedCardCount>(before.players.find(x=>x.id===p.id)?.constructedCardCount??Infinity)).map(p=>p.id);
}
function useJustBuilt(view:GameView){
  const [ids,setIds]=useState<readonly string[]>([]),previous=useRef<GameView|null>(null),timers=useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(()=>{
    const fresh=justBuilt(previous.current,view);previous.current=view;if(!fresh.length)return;
    setIds(old=>[...new Set([...old,...fresh])]);
    const timer=setTimeout(()=>{timers.current.delete(timer);setIds(old=>old.filter(id=>!fresh.includes(id)));},BUILT_MS);timers.current.add(timer);
  },[view]);
  useEffect(()=>()=>{for(const t of timers.current)clearTimeout(t);},[]);
  return ids;
}
/** The staff map. A pawn stands where I think it belongs; between two armies when I hesitate. */
export function WorldMap({view,playerId,board,onMove,onOpen,picture=IMAGES.map,wide=false}:{view:GameView;playerId:string;board:Board;onMove:(id:string,where:Place|null)=>void;onOpen:(id:string)=>void;picture?:string;wide?:boolean}){
  const [drag,setDrag]=useState<Drag|null>(null),map=useRef<HTMLDivElement>(null),[frame,setFrame]=useState(FULL);
  useLayoutEffect(()=>{
    const element=map.current;if(!element)return;
    const measure=()=>setFrame(frameFor(element.clientWidth,element.clientHeight,wide));
    measure();const watch=new ResizeObserver(measure);watch.observe(element);return()=>watch.disconnect();
  },[wide]);
  const start=useRef<{x:number;y:number;gapX:number;gapY:number;moved:boolean}|null>(null),justDragged=useRef(false);
  const built=useJustBuilt(view);
  const active=view.phase==="MARKET"?view.market?.activePlayerId:null,own=view.own?.armyId;
  /** Null outside the picture: back to the tray of unknown players. */
  const spot=(e:React.PointerEvent)=>{
    const box=map.current?.getBoundingClientRect(),s=start.current;if(!box||!s)return null;
    const x=(e.clientX-s.gapX-box.x)/box.width,y=(e.clientY-s.gapY-box.y)/box.height;
    return y>1.03||y<-.1||x<-.1||x>1.02?null:fromScreen({x:Math.min(.95,Math.max(.05,x)),y},frame);
  };
  const pawn=(id:string)=>{
    const player=view.players.find(p=>p.id===id);if(!player)return null;
    const me=id===playerId,moving=drag?.id===id?drag:null;
    const at:Place|undefined=me?(own&&{armies:[own],...HOME[own]}):board[id],armies=moving?.armies??at?.armies??[];
    const force=me?view.own?.score.cardsPM:knownAbout(view,id).force,shown=at&&toScreen(at,frame),name=me?"Vous":player.displayName;
    return <button key={id} type="button" data-player={id} data-armies={armies.join(" ")||"NONE"}
      className={`token${me?" token-me":""}${id===active?" token-active":""}${player.isConnected?"":" token-away"}${moving?" token-dragging":""}`}
      style={{...(at&&shown?{left:`${shown.x*100}%`,top:`${shown.y*100}%`,zIndex:Math.round(at.y*100)}:{}),...(moving?{transform:`translate(${moving.x}px,${moving.y}px)`}:{})}}
      onPointerDown={e=>{if(e.button||me)return;const box=e.currentTarget.getBoundingClientRect();justDragged.current=false;
        start.current={x:e.clientX,y:e.clientY,gapX:e.clientX-box.x-box.width/2,gapY:e.clientY-box.y-62,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const s=start.current;if(!s)return;const x=e.clientX-s.x,y=e.clientY-s.y;
        if(!s.moved&&Math.hypot(x,y)<8)return;
        s.moved=true;const over=spot(e);setDrag({id,x,y,armies:over?armiesAt(over.x,over.y):[]});}}
      onPointerUp={e=>{const s=start.current,over=spot(e);start.current=null;setDrag(null);if(!s?.moved)return;
        justDragged.current=true;onMove(id,over&&settle(over.x,over.y,armiesAt(over.x,over.y),pawnsExcept(board,id,own),frame.views));}}
      onPointerCancel={()=>{start.current=null;setDrag(null);}}
      onClick={()=>{if(justDragged.current){justDragged.current=false;return;}onOpen(id);}}>
      <PlayerBadge armies={armies}/>
      <span className="token-name">{name}<b aria-hidden="true" className={force===undefined?"token-unknown":""}>{force??"?"}</b></span>
      <span className="sr-only">, {where(sortArmies(armies))}, puissance {force??"inconnue"}{id===active?", au marché":""}{player.isConnected?"":", absent"}</span>
      {!moving&&!me&&board[id]?.check&&<span className="token-check">à vérifier</span>}
      {moving?<span className="token-tip" aria-hidden="true">{where(armies)}</span>:built.includes(id)?<span className="token-news"><Icon name="arsenal"/><span className="sr-only">vient de construire</span></span>:id===active?<span className="token-news token-buying"><Icon name="coin"/></span>:null}
    </button>;
  };
  const others=view.players.filter(p=>p.id!==playerId).map(p=>p.id),unknown=others.filter(id=>!board[id]);
  return <section className="world" aria-label="Carte des armées">
    <div className="world-scene" ref={map} data-zone="MAP"><span className="world-crop"><img className="world-picture" style={pictureBox(frame,wide)} src={picture} alt="" draggable={false}/></span>
      {ARMY_ORDER.map(a=><span key={a} className={`zone-name zone-${a}`} aria-hidden="true">{zoneLabel[a]}</span>)}
      {own&&pawn(playerId)}{others.filter(id=>board[id]).map(pawn)}
    </div>
    <div className={`tray${unknown.length||drag?"":" tray-empty"}`} data-zone="NONE" role="group" aria-label="Armée inconnue"><span className="tray-name" aria-hidden="true">Armée inconnue</span>{unknown.map(pawn)}
    </div>
  </section>;
}
