import React from "react";
import type {ArmyId} from "../../../packages/protocol/src/index";

const CHEVRON="M-3 -1H103V96L50 129L-3 96Z",scaled=(s:number)=>`translate(50 63) scale(${s}) translate(-50 -63)`;
const tint=(army:ArmyId|undefined)=>army?`var(--${army.toLowerCase()})`:"var(--unknown)";
/** The same stencilled ant for everybody. Only the edge changes: the army, or the two armies, where I put this player. */
export function PlayerBadge({armies=[]}:{armies?:readonly ArmyId[]}){
  return <svg className="badge" viewBox="-6 -5 112 136" aria-hidden="true" focusable="false">
    <path d={CHEVRON} style={{fill:tint(armies[0])}}/><path d={CHEVRON} style={{fill:tint(armies.at(-1)),clipPath:"inset(0 0 0 50%)"}}/>
    <path d={CHEVRON} fill="#13201f" transform={scaled(.86)}/><path d={CHEVRON} fill="#f3e4c3" transform={scaled(.8)}/>
    <path d="M8 86L50 112L92 86V79L50 105L8 79Z" fill="#13201f"/>
    <g fill="#13201f" transform="translate(13 5) scale(.74)">
      <path d="M50 36C58 31 76 34 80 48C84 62 71 74 62 82H38C29 74 16 62 20 48C24 34 42 31 50 36Z"/>
      <path d="M26 51C33 45 43 52 44 65C34 69 25 61 26 51ZM74 51C67 45 57 52 56 65C66 69 75 61 74 51Z" fill="#f3e4c3"/>
      <path d="M37 86H48V94C42 95 40 100 42 108C31 103 29 93 37 86ZM63 86H52V94C58 95 60 100 58 108C69 103 71 93 63 86Z"/>
      <path d="M45 30L36 12L13 6L11.500 13.500L31 18.500L38 32ZM55 30L64 12L87 6L88.500 13.500L69 18.500L62 32Z"/>
    </g>
  </svg>;
}
