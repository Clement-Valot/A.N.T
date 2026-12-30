import React,{useEffect,useRef,useState,type FormEvent} from "react";
import type {LobbyEntry,LobbyView} from "../../../packages/protocol/src/lobby";
import {Brand} from "./GameChrome";
import {LobbyRequestError,inviteLink,invitedCode,startBlocker,type LobbyApi,type Seat,type SeatMemory} from "./lobby";

const POLL_MS=1500;
const text=(error:unknown)=>error instanceof LobbyRequestError?error.message:"Une erreur est survenue. Réessayez.";

export function LobbyHome({invited,last,busy,error,onCreate,onJoin,onResume,onToken,onSettings,onShop}:{invited:string;last:Seat|null;busy:boolean;error:string;onCreate:(name:string)=>void;onJoin:(code:string,name:string)=>void;onResume:()=>void;onToken:()=>void;onSettings:()=>void;onShop:()=>void}){
  const [name,setName]=useState(""),[code,setCode]=useState(invited);
  const submit=(event:FormEvent)=>{event.preventDefault();if(code.trim())onJoin(code.trim(),name);else onCreate(name);};
  return <><div className="home-hero"><h1><Brand/></h1><p>Six ou neuf fourmis, trois armées secrètes. Construisez, combattez, démasquez.</p></div>
  <div className="home-buttons"><button type="button" className="secondary" onClick={onSettings}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round"/><g fill="none" stroke="currentColor" strokeWidth="2.200"><circle cx="16" cy="7" r="2.800"/><circle cx="8" cy="17" r="2.800"/></g></svg>Réglages</button>
    <button type="button" className="secondary" onClick={onShop}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 12H4zM8.500 10V7a3.500 3.500 0 0 1 7 0v3" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" strokeLinecap="round"/></svg>Boutique</button></div>
  <section className="panel main lobby" aria-labelledby="lobby-title">
    <h2 id="lobby-title">{invited?"Vous êtes invité à une partie":"Jouer"}</h2>
    {last&&<div className="lobby-resume"><p>Vous avez une place dans la partie {last.code}, sous le nom de {last.name}.</p>
      <button type="button" disabled={busy} onClick={onResume}>Reprendre ma place</button></div>}
    <form onSubmit={submit}>
      <label htmlFor="lobby-name">Votre pseudo</label>
      <input id="lobby-name" value={name} maxLength={20} autoComplete="nickname" required onChange={e=>setName(e.target.value)}/>
      <label htmlFor="lobby-code">Code de la partie</label>
      <input id="lobby-code" className="lobby-code-input" value={code} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="lobby-code-help" onChange={e=>setCode(e.target.value.toUpperCase())}/>
      <p id="lobby-code-help" className="lobby-help">L’hôte vous donne ce code. Laissez vide pour créer une nouvelle partie.</p>
      {error&&<p role="alert" className="decision-error">{error}</p>}
      <div className="actions"><button type="submit" disabled={busy}>{code.trim()?"Rejoindre la partie":"Créer une partie"}</button></div>
    </form>
    <button type="button" className="lobby-link" onClick={onToken}>J’ai un jeton de session</button>
  </section></>;
}

export function LobbyRoom({lobby,link,busy,error,onReady,onRemove,onFill,onSize,onLeave,onStart}:{lobby:LobbyView;link:string;busy:boolean;error:string;onReady:(ready:boolean)=>void;onRemove:(playerId:string)=>void;onFill:()=>void;onSize:(size:6|9)=>void;onLeave:()=>void;onStart:()=>void}){
  const [copied,setCopied]=useState("");
  const me=lobby.members.find(m=>m.playerId===lobby.you),host=lobby.hostId===lobby.you,blocker=startBlocker(lobby),people=lobby.members.filter(m=>!m.auto).length;
  const copy=async()=>{try{await navigator.clipboard.writeText(link);setCopied("Lien copié.");}catch{setCopied(`Copie impossible. Voici le lien : ${link}`);}};
  const hostName=lobby.members.find(m=>m.playerId===lobby.hostId)?.name;
  return <section className="panel main lobby" aria-labelledby="lobby-title">
    <h1 id="lobby-title">Partie <span className="lobby-code">{lobby.code}</span></h1>
    <p>Envoyez ce code ou le lien aux autres joueurs.</p>
    <div className="actions"><button type="button" className="secondary" onClick={()=>void copy()}>Copier le lien d’invitation</button></div>
    <p role="status" className="lobby-help">{copied}</p>
    {host&&<div className="lobby-size" role="radiogroup" aria-label="Taille de la partie">{([[6,"Trois armées de deux. Plus rapide."],[9,"Trois armées de trois."]] as const).map(([size,note])=>
      <button key={size} type="button" role="radio" aria-checked={lobby.size===size} className="secondary" disabled={busy||people>size} onClick={()=>{if(lobby.size!==size)onSize(size);}}><strong>{size} joueurs</strong><span>{note}</span></button>)}</div>}
    <h2>Joueurs ({lobby.members.length} sur {lobby.size})</h2>
    <ul className="lobby-seats">
      {lobby.members.map(m=><li key={m.playerId}>
        <span className="lobby-name">{m.name}{m.playerId===lobby.you?" (vous)":""}</span>
        <span className={m.ready?"lobby-ready":"lobby-help"}>{m.auto?"Automatique":m.playerId===lobby.hostId?"Hôte":m.ready?"Prêt":"Pas encore prêt"}{m.present?"":", absent"}</span>
        {host&&m.playerId!==lobby.you&&<button type="button" className="secondary" disabled={busy} aria-label={`Retirer ${m.name}`} onClick={()=>onRemove(m.playerId)}>Retirer</button>}
      </li>)}
      {Array.from({length:Math.max(0,lobby.size-lobby.members.length)},(_,i)=><li key={`free-${i}`} className="lobby-free">Place libre</li>)}
    </ul>
    {host&&lobby.members.length<lobby.size&&<div className="lobby-fill"><button type="button" className="secondary" disabled={busy} onClick={onFill}>Compléter avec des joueurs automatiques</button>
      <p className="lobby-help">Les places libres sont jouées par des robots. Un ami qui rejoint ensuite prend la place d’un robot.</p></div>}
    {error&&<p role="alert" className="decision-error">{error}</p>}
    <p role="status">{host?blocker??"Tout le monde est prêt. Vous pouvez lancer.":blocker??`Tout le monde est prêt. ${hostName} peut lancer la partie.`}</p>
    <div className="actions">
      {host?<button type="button" disabled={busy||blocker!==null} onClick={onStart}>Lancer la partie</button>
        :<button type="button" disabled={busy} onClick={()=>onReady(!me?.ready)}>{me?.ready?"Je ne suis plus prêt":"Je suis prêt"}</button>}
      <button type="button" className="secondary" disabled={busy} onClick={onLeave}>Quitter</button>
    </div>
  </section>;
}

/** Lobby flow. `onPlay` hands the seat over to the game connection. */
export function LobbyScreen({api,memory,connecting,connectionError,onPlay,onToken,onSettings,onShop}:{api:LobbyApi;memory:SeatMemory;connecting:boolean;connectionError:string;onPlay:(seat:Seat)=>void;onToken:()=>void;onSettings:()=>void;onShop:()=>void}){
  const [seat,setSeat]=useState<Seat|null>(()=>memory.current());
  const [lobby,setLobby]=useState<LobbyView|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const [invited,setInvited]=useState(()=>invitedCode(window.location.hash));
  const play=useRef(onPlay);play.current=onPlay;

  const accept=(current:Seat,view:LobbyView)=>{
    setLobby(view);
    if(!view.gameId)return;
    const started={...current,started:true};memory.save(started);setSeat(started);play.current(started);
  };
  const lose=(message:string)=>{memory.clear(true);setSeat(null);setLobby(null);setError(message);};
  const latest=useRef({accept,lose});latest.current={accept,lose};

  useEffect(()=>{
    const changed=()=>setInvited(invitedCode(window.location.hash));
    window.addEventListener("hashchange",changed);return ()=>window.removeEventListener("hashchange",changed);
  },[]);
  useEffect(()=>{
    if(!seat||seat.started)return;
    let stopped=false,timer:ReturnType<typeof setTimeout>|undefined;
    const poll=async()=>{
      try{const view=await api.state(seat);if(stopped)return;setError(previous=>previous===OFFLINE?"":previous);latest.current.accept(seat,view);if(view.gameId)return;}
      catch(e){
        if(stopped)return;
        if(e instanceof LobbyRequestError&&e.lost){latest.current.lose(e.message);return;}
        setError(OFFLINE);
      }
      timer=setTimeout(()=>void poll(),POLL_MS);
    };
    void poll();
    return ()=>{stopped=true;clearTimeout(timer);};
  },[seat,api]);

  const run=async(job:()=>Promise<void>)=>{
    setBusy(true);setError("");
    try{await job();}catch(e){if(e instanceof LobbyRequestError&&e.code==="NOT_A_MEMBER")lose(e.message);else setError(text(e));}
    finally{setBusy(false);}
  };
  const enter=(entry:LobbyEntry)=>{
    const me=entry.lobby.members.find(m=>m.playerId===entry.lobby.you)!;
    const next={code:entry.lobby.code,token:entry.token,playerId:me.playerId,name:me.name,started:false};
    memory.save(next);setLobby(entry.lobby);setSeat(next);
    window.history.replaceState(null,"",window.location.pathname);setInvited("");
  };
  if(!seat)return <LobbyHome key={invited} invited={invited} last={memory.last()} busy={busy} error={error} onToken={onToken} onSettings={onSettings} onShop={onShop}
    onCreate={name=>void run(async()=>enter(await api.create(name)))}
    onJoin={(code,name)=>void run(async()=>enter(await api.join(code,name)))}
    onResume={()=>{const last=memory.last();if(!last)return;memory.save(last);setError("");setSeat(last);if(last.started)onPlay(last);}}/>;
  if(seat.started)return <section className="panel main lobby" aria-labelledby="lobby-title">
    <h1 id="lobby-title">Partie {seat.code}</h1>
    <p role="status">{connecting?"Connexion à la partie…":"La connexion à la partie est coupée. Votre place est gardée."}</p>
    {!connecting&&connectionError&&<p role="alert" className="decision-error">{connectionError}</p>}
    <div className="actions"><button type="button" disabled={connecting} onClick={()=>onPlay(seat)}>Rejoindre la partie</button>
      <button type="button" className="secondary" onClick={()=>{memory.clear(false);setSeat(null);setLobby(null);}}>Retour à l’accueil</button></div>
  </section>;
  if(!lobby)return <section className="panel main lobby"><h1>Partie {seat.code}</h1><p role="status">{error||"Chargement de la partie…"}</p>
    <div className="actions"><button type="button" className="secondary" onClick={()=>{memory.clear(false);setSeat(null);setError("");}}>Retour à l’accueil</button></div></section>;
  return <LobbyRoom lobby={lobby} link={inviteLink(window.location.origin,lobby.code)} busy={busy} error={error}
    onReady={ready=>void run(async()=>accept(seat,await api.ready(seat,ready)))}
    onRemove={id=>void run(async()=>accept(seat,await api.remove(seat,id)))}
    onFill={()=>void run(async()=>accept(seat,await api.fill(seat)))}
    onSize={size=>void run(async()=>accept(seat,await api.size(seat,size)))}
    onStart={()=>void run(async()=>accept(seat,await api.start(seat)))}
    onLeave={()=>void run(async()=>{await api.leave(seat);memory.clear(true);setSeat(null);setLobby(null);})}/>;
}
const OFFLINE="Connexion au serveur perdue. Nouvel essai en cours…";
