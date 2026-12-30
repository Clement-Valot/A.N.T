import {useState} from "react";
import {IMAGES} from "./images";

/** The places where a game can be set. Same coasts everywhere, so the armies never move: looks only, seen by me alone. */
export const MAPS=[
  {id:"TREE",name:"Petit arbre",picture:IMAGES.map,wide:true},
  {id:"GARDEN",name:"Coin de jardin",picture:IMAGES.mapGarden,wide:false},
  {id:"STAFF",name:"État-major",picture:IMAGES.mapStaff,wide:false}
] as const;
export type MapId=typeof MAPS[number]["id"];
const KEY="ant-decor";
export function readMap(store:Pick<Storage,"getItem">|undefined):MapId{
  try{const saved=store?.getItem(KEY);return MAPS.find(m=>m.id===saved)?.id??"TREE";}catch{return "TREE";}
}
export const mapScene=(id:MapId)=>MAPS.find(m=>m.id===id)!;
export function useMapLook(){
  const [id,setId]=useState<MapId>(()=>readMap(globalThis.localStorage));
  return [id,(next:MapId)=>{setId(next);try{globalThis.localStorage?.setItem(KEY,next);}catch{/* Only this visit. */}}] as const;
}
