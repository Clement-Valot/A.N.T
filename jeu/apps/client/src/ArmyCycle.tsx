import React from "react";
import type {ArmyId} from "../../../packages/protocol/src/index";
import {ArmyEmblem} from "./art";

/** Only decides between equal Forces; the engine applies the same cycle. */
export const BEATS:Record<ArmyId,ArmyId>={NAVAL:"AIR",AIR:"LAND",LAND:"NAVAL"};
const THE:Record<ArmyId,string>={AIR:"l’Air",NAVAL:"la Mer",LAND:"la Terre"},SHORT:Record<ArmyId,string>={AIR:"Air",NAVAL:"Mer",LAND:"Terre"};
export const cycleText="À Force égale, la Mer bat l’Air, l’Air bat la Terre et la Terre bat la Mer.";
/** What an equal fight would give against the army I suppose. Empty while I have no single idea. */
export function tieHint(mine:ArmyId|undefined,theirs:readonly ArmyId[]):{text:string;tone:"win"|"loss"|"draw"}|null{
  if(!mine||theirs.length!==1)return null;
  const army=theirs[0]!;
  return army===mine?{text:"Même armée : égalité",tone:"draw"}:BEATS[mine]===army?{text:"À Force égale : vous gagnez",tone:"win"}:{text:"À Force égale : vous perdez",tone:"loss"};
}
/** Sea beats Air beats Land beats Sea, with my own army marked. */
export function ArmyCycle({mine}:{mine?:ArmyId|undefined}){
  return <div className="cycle"><p><strong>À Force égale</strong>{mine&&<>, vous battez {THE[BEATS[mine]]}</>}</p>
    <ol aria-label={cycleText}>{(["NAVAL","AIR","LAND","NAVAL"] as const).map((a,i)=><li key={i} aria-hidden="true" className={`family-${a}${a===mine?" cycle-mine":""}`}><ArmyEmblem army={a}/><b>{SHORT[a]}</b>{i<3&&<i>bat</i>}</li>)}</ol></div>;
}
