import React from "react";
import type {GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {Icon} from "./art";
import {roundStory} from "./round-story";

/** Left: the action. Right: its result. */
export function RoundStory({view,result}:{view:GameView;result:OwnRoundResultView}){
  const lines=roundStory(view,result);if(!lines.length)return null;
  return <span className="story" role="list">{lines.map(l=><span key={l.key} role="listitem" className={`story-line story-${l.tone}${l.mine?"":" story-theirs"}`}>
    <Icon name={l.icon}/><span className="story-what">{l.what}</span><b className="story-outcome">{l.outcome}</b></span>)}</span>;
}
