import React,{useContext,useEffect,useRef,useState} from "react";
import type {ArmyId,GameView,PlayerId} from "../../../packages/protocol/src/index";
import type {Saying,TalkView} from "../../../packages/protocol/src/talk";
import {DecisionClock} from "./StageDecisionPanel";
import {PlayerBadge} from "./PlayerBadge";
import {ARMY_ORDER} from "./map-geometry";
import {zoneLabel} from "./WorldMap";
import {WorldContext} from "./world";
import {playerName,readSeen,saveSeen,sentence,unread} from "./talk";

type Draft={kind:"MY_ARMY"}|{kind:"ATTACK"}|{kind:"THINK_ARMY";about?:PlayerId};
/** Two taps: who, then what. Some sentences ask for one more detail. */
export function TalkDialog({view,playerId,talk,connected,error,first,onSend,onClose}:{view:GameView;playerId:string;talk:readonly TalkView[];connected:boolean;error:string;first:PlayerId|null;onSend:(to:PlayerId|null,say:Saying)=>void;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),log=useRef<HTMLOListElement>(null),{board}=useContext(WorldContext);
  const [to,setTo]=useState<PlayerId|null>(first),[draft,setDraft]=useState<Draft|null>(null),name=playerName(view,playerId);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  useEffect(()=>{const list=log.current;if(list)list.scrollTop=list.scrollHeight;},[talk.length]);
  const send=(say:Saying)=>{setDraft(null);onSend(to,say);},everyone=to===null;
  const plain=(kind:"ALLIANCE"|"TRUCE"|"DOUBT"|"YES"|"NO")=><button type="button" disabled={!connected} onClick={()=>send({kind})}>{sentence({kind},everyone,name)}</button>;
  const armies=(pick:(army:ArmyId)=>void)=>ARMY_ORDER.map(a=><button key={a} type="button" className={`move-${a}`} disabled={!connected} onClick={()=>pick(a)}>{zoneLabel[a]}</button>);
  const others=view.players.filter(p=>p.id!==playerId),about=others.filter(p=>p.id!==to),ended=view.phase==="GAME_ENDED";
  return <dialog ref={dialog} className="profile talk" aria-labelledby="talk-title" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body">
      <header><div><h2 id="talk-title">Messages</h2><p>Chacun peut mentir.</p></div><DecisionClock view={view}/><button type="button" className="profile-close" aria-label="Fermer les messages" onClick={()=>dialog.current?.close()}>×</button></header>
      <ol ref={log} className="talk-log" aria-live="polite">{talk.length?talk.map(m=><li key={m.id} className={m.from===playerId?"talk-mine":""}>
        <p className="talk-who"><strong>{m.from===playerId?"Vous":name(m.from)}</strong> {m.to===null?"à tous":m.to===playerId?"à vous, en secret":`à ${name(m.to)}, en secret`}</p><p>{sentence(m.say,m.to===null,name)}</p>
        {m.from!==playerId&&!ended&&m.from!==to&&<button type="button" className="secondary" onClick={()=>{setTo(m.from);setDraft(null);}}>Répondre</button>}</li>):<li className="talk-none">Aucun message pour l’instant.</li>}</ol>
      {!ended&&<>
        <div className="talk-to" role="group" aria-label="À qui ?"><button type="button" aria-pressed={everyone} onClick={()=>{setTo(null);setDraft(null);}}><b aria-hidden="true">9</b>Tous</button>
          {others.map(p=><button key={p.id} type="button" aria-pressed={to===p.id} onClick={()=>{setTo(p.id);setDraft(null);}}><PlayerBadge armies={board[p.id]?.armies??[]}/>{p.displayName}</button>)}</div>
        <p className="talk-target">{everyone?"Tout le monde le lira.":`Seul ${name(to)} le lira.`}</p>
        <div className="talk-say" role="group" aria-label="Que dire ?">{!draft?<>
            <button type="button" disabled={!connected} onClick={()=>setDraft({kind:"MY_ARMY"})}>Je suis dans l’armée…</button>
            {plain("ALLIANCE")}{plain("TRUCE")}
            <button type="button" disabled={!connected} onClick={()=>setDraft({kind:"ATTACK"})}>Attaquons…</button>
            <button type="button" disabled={!connected} onClick={()=>setDraft({kind:"THINK_ARMY"})}>Je pense que… est dans l’armée…</button>
            {plain("DOUBT")}{plain("YES")}{plain("NO")}</>
          :<><p>{draft.kind==="MY_ARMY"?"Je suis dans l’armée…":draft.kind==="ATTACK"?"Attaquons…":draft.about?`Je pense que ${name(draft.about)} est dans l’armée…`:"Je pense que…"}</p>
            {draft.kind==="MY_ARMY"?armies(armyId=>send({kind:"MY_ARMY",armyId})):draft.kind==="THINK_ARMY"&&draft.about?armies(armyId=>send({kind:"THINK_ARMY",about:draft.about!,armyId}))
              :about.map(p=><button key={p.id} type="button" disabled={!connected} onClick={()=>draft.kind==="ATTACK"?send({kind:"ATTACK",about:p.id}):setDraft({kind:"THINK_ARMY",about:p.id})}>{p.displayName}</button>)}
            <button type="button" className="secondary" onClick={()=>setDraft(null)}>Autre message</button></>}</div>
        {error&&<p role="alert">{error}</p>}</>}
    </div>
  </dialog>;
}
/** The button with its count, and a note on screen when something has just arrived. */
export function TalkButton({view,playerId,talk,open,onOpen}:{view:GameView;playerId:string;talk:readonly TalkView[];open:boolean;onOpen:(to:PlayerId|null)=>void}){
  const game=`${view.gameId}:${playerId}`,[seen,setSeen]=useState(()=>readSeen(globalThis.localStorage,game)),[note,setNote]=useState<TalkView|null>(null);
  const last=talk.at(-1)?.id??0,fresh=unread(talk,playerId,seen),newest=fresh.at(-1);
  useEffect(()=>{if(open&&last>seen){setSeen(last);saveSeen(globalThis.localStorage,game,last);}},[open,last,seen,game]);
  useEffect(()=>{if(open||!newest){setNote(null);return;}setNote(newest);const timer=setTimeout(()=>setNote(null),6000);return()=>clearTimeout(timer);},[open,newest?.id]);
  const name=playerName(view,playerId);
  return <><button type="button" className="talk-open" aria-label={fresh.length?`Messages, ${fresh.length} non lu${fresh.length>1?"s":""}`:"Messages"} onClick={()=>onOpen(null)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a1.500 1.500 0 0 1 1.500 1.500v10A1.500 1.500 0 0 1 20 17h-8l-5 4v-4H4a1.500 1.500 0 0 1-1.500-1.500v-10A1.500 1.500 0 0 1 4 4z" fill="currentColor"/></svg>{fresh.length>0&&<b aria-hidden="true">{fresh.length>9?"9+":fresh.length}</b>}</button>
    {note&&<button type="button" className="talk-note" onClick={()=>onOpen(note.to===null?null:note.from)}><strong>{name(note.from)}{note.to===null?"":", en secret"}</strong>{sentence(note.say,note.to===null,name)}</button>}</>;
}
