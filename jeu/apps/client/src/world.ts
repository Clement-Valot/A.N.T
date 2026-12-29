import {createContext,useContext,useEffect,useRef,useState} from "react";
import type {ArmyId,GameView} from "../../../packages/protocol/src/index";

/** Where I think each opponent belongs. A private memo: it is never sent to the server and changes no rule. */
export type Board=Readonly<Record<string,ArmyId>>;
const ARMIES:readonly string[]=["AIR","NAVAL","LAND"];
type Store=Pick<Storage,"getItem"|"setItem">;
const storageKey=(gameId:string,playerId:string)=>`ant-carte:${gameId}:${playerId}`;

export function readBoard(store:Store|undefined,view:GameView,playerId:string):Board{
  try{
    const saved:unknown=JSON.parse(store?.getItem(storageKey(view.gameId,playerId))??"{}");
    if(!saved||typeof saved!=="object")return {};
    return Object.fromEntries(Object.entries(saved).filter(([id,army])=>id!==playerId&&ARMIES.includes(army as string)&&view.players.some(p=>p.id===id))) as Board;
  }catch{return {};}
}
export function place(board:Board,id:string,army:ArmyId|null):Board{
  const next:Record<string,ArmyId>={...board};
  if(army)next[id]=army;else delete next[id];
  return next;
}
/** Kept on this device, so that it survives a reload. */
export function useBoard(view:GameView|null,playerId:string){
  const scope=view?storageKey(view.gameId,playerId):"";
  const [state,setState]=useState<{scope:string;board:Board}>({scope:"",board:{}});
  let board=state.board;
  if(view&&state.scope!==scope){board=readBoard(globalThis.localStorage,view,playerId);setState({scope,board});}
  const move=(id:string,army:ArmyId|null)=>{
    if(!view||id===playerId)return;
    const next=place(board,id,army);setState({scope,board:next});
    try{globalThis.localStorage?.setItem(scope,JSON.stringify(next));}catch{/* The map still works, only without memory. */}
  };
  return [board,move] as const;
}

/** A step that needs a target borrows the map: one tap on a player chooses them. */
export type Picking={target:string;onPick:(id:string)=>void};
export const WorldContext=createContext<{board:Board;setPicking:(picking:Picking|null)=>void}>({board:{},setPicking:()=>{}});
export function useMapPicking(active:boolean,target:string,onPick:(id:string)=>void){
  const {board,setPicking}=useContext(WorldContext),pick=useRef(onPick);
  pick.current=onPick;
  // Only the panel that borrowed the map gives it back: several panels are mounted at once.
  useEffect(()=>{
    if(!active)return;
    setPicking({target,onPick:id=>pick.current(id)});
    return()=>setPicking(null);
  },[active,target,setPicking]);
  return board;
}

/** What my own notebook and results say about someone. Intelligence can be false: nothing is presented as certain. */
export function knownAbout(view:GameView,id:string){
  const last=(type:string)=>view.own?.intelNotebook?.filter(e=>e.targetPlayerId===id&&e.type===type).at(-1)?.displayedValue;
  const fights=view.own?.roundResults?.flatMap(r=>r.combats??[]).filter(c=>c.opponentId===id)??[];
  return {army:last("ARMY"),role:last("ROLE"),force:last("FORCE"),won:fights.filter(c=>c.result==="WIN").length,lost:fights.filter(c=>c.result==="LOSS").length};
}
