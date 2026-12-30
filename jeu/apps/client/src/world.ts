import {createContext,useContext,useEffect,useRef,useState} from "react";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";
import {ARMY_ORDER,HOME,sortArmies,spotFor,type Place} from "./map-geometry";

/** Where I think each opponent belongs. A private memo: it is never sent to the server and changes no rule. */
export type Board=Readonly<Record<string,Place>>;
type Store=Pick<Storage,"getItem"|"setItem">;
const storageKey=(gameId:string,playerId:string)=>`ant-carte:${gameId}:${playerId}`;
const isArmy=(value:unknown):value is ArmyId=>ARMY_ORDER.includes(value as ArmyId);
const inside=(value:unknown)=>typeof value==="number"&&value>=0&&value<=1;
/** The other pawns already on the map, me included. */
export function pawnsExcept(board:Board,id:string,own:ArmyId|undefined){
  return [...Object.entries(board).filter(([other])=>other!==id).map(([,p])=>p),...(own?[HOME[own]]:[])];
}
function readPlace(saved:unknown,board:Board,id:string,own:ArmyId|undefined):Place|null{
  // Earlier versions only remembered the army.
  if(isArmy(saved))return spotFor([saved],pawnsExcept(board,id,own));
  if(!saved||typeof saved!=="object")return null;
  const {armies,x,y}=saved as {armies?:unknown;x?:unknown;y?:unknown};
  if(!Array.isArray(armies)||armies.length<1||armies.length>2||!armies.every(isArmy)||!inside(x)||!inside(y))return null;
  return {armies:sortArmies(armies),x:x as number,y:y as number};
}
export function readBoard(store:Store|undefined,view:GameView,playerId:string):Board{
  try{
    const saved:unknown=JSON.parse(store?.getItem(storageKey(view.gameId,playerId))??"{}");
    if(!saved||typeof saved!=="object")return {};
    const board:Record<string,Place>={};
    for(const [id,value] of Object.entries(saved)){
      if(id===playerId||!view.players.some(p=>p.id===id))continue;
      const place=readPlace(value,board,id,view.own?.armyId);if(place)board[id]=place;
    }
    return board;
  }catch{return {};}
}
export function place(board:Board,id:string,where:Place|null):Board{
  const next:Record<string,Place>={...board};
  if(where)next[id]=where;else delete next[id];
  return next;
}
/** Only an army I am sure enough of: hesitating between two is not an answer. */
export const boardArmy=(board:Board,id:string):ArmyId|""=>board[id]?.armies.length===1?board[id].armies[0]!:"";
/** Kept on this device, so that it survives a reload. */
export function useBoard(view:GameView|null,playerId:string){
  const scope=view?storageKey(view.gameId,playerId):"";
  const [state,setState]=useState<{scope:string;board:Board}>({scope:"",board:{}});
  let board=state.board;
  if(view&&state.scope!==scope){board=readBoard(globalThis.localStorage,view,playerId);setState({scope,board});}
  const move=(id:string,where:Place|null)=>{
    if(!view||id===playerId)return;
    const next=place(board,id,where);setState({scope,board:next});
    try{globalThis.localStorage?.setItem(scope,JSON.stringify(next));}catch{/* The map still works, only without memory. */}
  };
  return [board,move] as const;
}
/** A step that needs a target borrows the map: one tap on a player chooses them. */
export type Picking={target:string;onPick:(id:string)=>void;/** A protection may be for myself. */self?:boolean;excluded?:readonly string[]};
/** power: the one role power being prepared, since several are on screen but only one may borrow the map. */
export const WorldContext=createContext<{board:Board;setPicking:(picking:Picking|null)=>void;power:string;setPower:(id:string)=>void}>({board:{},setPicking:()=>{},power:"",setPower:()=>{}});
export function useMapPicking(active:boolean,target:string,onPick:(id:string)=>void,self=false,excluded:readonly string[]=[]){
  const {board,setPicking}=useContext(WorldContext),pick=useRef(onPick),without=excluded.join(" ");
  pick.current=onPick;
  // Only the panel that borrowed the map gives it back: several panels are mounted at once.
  useEffect(()=>{
    if(!active)return;
    setPicking({target,onPick:id=>pick.current(id),self,excluded:without?without.split(" "):[]});
    return()=>setPicking(null);
  },[active,target,self,without,setPicking]);
  return board;
}

/** What my own notebook and results say about someone. Intelligence can be false: nothing is presented as certain. */
export function knownAbout(view:GameView,id:string){
  const entry=(type:string)=>view.own?.intelNotebook?.filter(e=>e.targetPlayerId===id&&e.type===type).at(-1),last=(type:string)=>entry(type)?.displayedValue;
  const fights=view.own?.roundResults?.flatMap(r=>r.combats??[]).filter(c=>c.opponentId===id)??[];
  return {army:last("ARMY"),role:last("ROLE"),force:last("FORCE"),tiers:entry("FORCE")?.constructedTiers??[],forceRound:entry("FORCE")?.round,won:fights.filter(c=>c.result==="WIN").length,lost:fights.filter(c=>c.result==="LOSS").length};
}
