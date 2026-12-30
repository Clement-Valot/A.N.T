import React,{useEffect,useRef,useState} from "react";
import type {ArmyId,ArmyResultView,DebriefPlayerView,GameView} from "../../../packages/protocol/src/index";
import {IMAGES} from "./images";
import {roleLabel} from "./labels";
import {PlayerBadge} from "./PlayerBadge";
import type {Cue} from "./sound";

type Step={kind:"ARMY";seconds:number;result:ArmyResultView;members:string[];mine:boolean}|{kind:"PLAYER";seconds:number;rank:number;name:string;me:boolean;totalPM:number;detail?:DebriefPlayerView;last:boolean};
const ARMY:Record<ArmyId,string>={AIR:"Armée de l’Air",NAVAL:"Armée navale",LAND:"Armée de Terre"};
/** From the least to the most awaited: the weakest army first, the winner last. Only what the server has published. */
export function revealSteps(view:GameView|null,playerId:string):Step[]{
  if(view?.phase!=="GAME_ENDED"||!view.ranking?.length||!view.debrief?.length)return [];
  const name=(id:string)=>id===playerId?"Vous":view.players.find(p=>p.id===id)?.displayName??id;
  const armies=[...view.armies??[]].sort((a,b)=>a.power-b.power).map((result,i,all):Step=>{
    const members=view.debrief!.filter(p=>p.armyId===result.armyId);
    return {kind:"ARMY",seconds:i===all.length-1?5:3.5,result,members:members.map(p=>name(p.playerId)),mine:members.some(p=>p.playerId===playerId)};
  });
  const players=[...view.ranking].sort((a,b)=>b.rank-a.rank||a.totalPM-b.totalPM).map((r,i,all):Step=>{
    const detail=view.debrief!.find(p=>p.playerId===r.playerId);
    return {kind:"PLAYER",seconds:r.rank===1?9:r.rank<=3?4:2.6,rank:r.rank,name:name(r.playerId),me:r.playerId===playerId,totalPM:r.totalPM,...(detail?{detail}:{}),last:i===all.length-1};
  });
  return [...armies,...players];
}
const KEY="ant-fin-vue";
const seen=(game:string)=>{try{return globalThis.localStorage?.getItem(KEY)===game;}catch{return false;}};
/** Opens once by itself when a game ends, then only when asked. */
export function useFinalReveal(view:GameView|null,playerId:string){
  const [asked,setAsked]=useState(false),[closed,setClosed]=useState(""),game=view?`${view.gameId}:${playerId}`:"";
  const ready=revealSteps(view,playerId).length>0,open=ready&&(asked||closed!==game&&!seen(game));
  return [open,()=>setAsked(true),()=>{setAsked(false);setClosed(game);try{globalThis.localStorage?.setItem(KEY,game);}catch{/* Shown again after a reload. */}}] as const;
}
const parts=(d:DebriefPlayerView)=>([["cartes",d.score.cardsPM],["missions",d.score.missionsPM],["combats",d.score.combatPM??0],["rôle",d.score.rolePM],["Vérité",d.score.truthPM],["armée",d.score.armyPM??0]] as const).filter(([,n])=>n>0);
/** One secret at a time. A tap goes faster; the full table stays underneath. */
export function FinalReveal({view,playerId,onClose,onCue}:{view:GameView;playerId:string;onClose:()=>void;onCue:(cue:Cue)=>void}){
  const steps=revealSteps(view,playerId),[at,setAt]=useState(0),step=steps[at],button=useRef<HTMLButtonElement>(null),actions=useRef({onClose,onCue});actions.current={onClose,onCue};
  const next=()=>at>=steps.length-1?onClose():setAt(at+1);
  useEffect(()=>{button.current?.focus({preventScroll:true});},[]);
  useEffect(()=>{
    if(!step)return;
    actions.current.onCue(step.kind==="ARMY"?step.result.bonusPM?"WIN":"POWER":step.rank===1?"WIN":step.rank<=3?"DRAW":"POWER");
    const timer=setTimeout(()=>at>=steps.length-1?actions.current.onClose():setAt(at+1),step.seconds*1000);return()=>clearTimeout(timer);
  },[at,steps.length]);
  if(!step)return null;
  const best=step.kind==="ARMY"?step.result.bonusPM>0:step.rank===1;
  return <div className={`moment reveal ${best?"moment-WIN":"moment-DRAW"}`} role="dialog" aria-label="Fin de la partie" style={{"--moment":`${step.seconds}s`} as React.CSSProperties}>
    <button ref={button} type="button" className="reveal-next" key={at} onClick={next} aria-live="polite">
      {step.kind==="ARMY"?<>
        <span className="moment-round">{!best?"Les armées secrètes":view.armies!.filter(a=>a.bonusPM).length>1?"À égalité en tête":"L’armée la plus forte"}</span>
        <span className="reveal-badge"><PlayerBadge armies={[step.result.armyId]}/></span>
        <strong>{ARMY[step.result.armyId]}</strong>
        <span className="reveal-members">{step.members.map(m=><b key={m}>{m}</b>)}</span>
        <span className="moment-lines"><span>Puissance {step.result.power}{best?` : +${step.result.bonusPM} PM pour chacun`:""}</span>{step.mine&&<span>C’est votre armée.</span>}</span>
      </>:<>
        <span className="moment-round">{step.rank===1?"Vainqueur":`${step.rank}e place`}</span>
        <span className={`reveal-who${step.rank<=3?" reveal-late":""}`}>
          {step.rank===1?<img src={IMAGES.soldier} alt=""/>:<span className="reveal-badge"><PlayerBadge armies={step.detail?[step.detail.armyId]:[]}/></span>}
          <strong>{step.name}</strong>
          {step.detail&&<span className="reveal-role">{roleLabel(step.detail.roleId)}, {ARMY[step.detail.armyId].toLowerCase().replace("l’air","l’Air").replace("terre","Terre")}</span>}
        </span>
        <span className="moment-coins">{step.totalPM} PM</span>
        {step.detail&&<span className="reveal-parts">{parts(step.detail).map(([label,n])=><span key={label}>{label} <b>{n}</b></span>)}</span>}
      </>}
      <span className="moment-close">{at>=steps.length-1?"Touchez pour voir le classement":"Touchez pour continuer"}</span><span className="moment-bar" aria-hidden="true"/>
    </button>
    {at<steps.length-1&&<button type="button" className="secondary reveal-skip" onClick={onClose}>Passer</button>}
  </div>;
}
