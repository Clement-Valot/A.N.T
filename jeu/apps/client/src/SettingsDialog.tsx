import React,{useEffect,useRef} from "react";
import {IMAGES} from "./images";
import {MAPS,type MapId} from "./looks";
import {SoundSwitches} from "./HelpDialog";
import type {SoundPrefs} from "./sound";

function Sheet({id,title,onClose,children}:{id:string;title:string;onClose:()=>void;children:React.ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  return <dialog ref={dialog} className={`profile help home-sheet ${id}`} aria-labelledby={id} onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body"><header><div><h2 id={id}>{title}</h2></div><button type="button" className="profile-close" aria-label="Fermer" onClick={()=>dialog.current?.close()}>×</button></header>{children}</div>
  </dialog>;
}
export function SettingsDialog({prefs,onPrefs,onHelp,onTutorial,onClose}:{prefs:SoundPrefs;onPrefs:(prefs:SoundPrefs)=>void;onHelp:()=>void;onTutorial:()=>void;onClose:()=>void}){
  return <Sheet id="settings" title="Réglages" onClose={onClose}><SoundSwitches prefs={prefs} onPrefs={onPrefs} playing={false}/>
    <p className="muted">Ces réglages restent sur cet appareil.</p>
    <button type="button" className="secondary" onClick={onTutorial}>Revoir l’explication du début</button>
    <button type="button" className="secondary" onClick={onHelp}>Lire les règles du jeu</button></Sheet>;
}
/** During a game: go on, or go back to the main menu. The seat is kept until the end of the game. */
export function MenuDialog({over,prefs,onPrefs,onLeave,onClose}:{over:boolean;prefs:SoundPrefs;onPrefs:(prefs:SoundPrefs)=>void;onLeave?:()=>void;onClose:()=>void}){
  return <Sheet id="menu" title="Menu" onClose={onClose}>
    {onLeave&&<div className="menu-leave"><button type="button" onClick={onLeave}>Revenir au menu général</button>
      <p>{over?"Cette partie est terminée.":"La partie continue sans vous. Votre place est gardée : au menu, touchez « Reprendre ma place »."}</p></div>}
    <SoundSwitches prefs={prefs} onPrefs={onPrefs} playing/></Sheet>;
}
/** Looks only. No price or payment exists yet: the maps can be tried freely, the rest is announced. */
export function ShopDialog({map,onMap,onClose}:{map:MapId;onMap:(map:MapId)=>void;onClose:()=>void}){
  return <Sheet id="shop" title="Boutique" onClose={onClose}>
    <p>Uniquement de l’apparence : aucun article ne rend plus fort.</p>
    <section aria-labelledby="shop-maps"><h3 id="shop-maps">Cartes</h3><p className="muted">Le lieu de vos parties. Vous seul voyez ce choix.</p>
      <ul className="shop-maps">{MAPS.map(m=><li key={m.id}><button type="button" aria-pressed={m.id===map} onClick={()=>onMap(m.id)}><img src={m.picture} alt=""/><strong>{m.name}</strong><span>{m.id===map?"Utilisée":"Essayer"}</span></button></li>)}</ul></section>
    <section aria-labelledby="shop-skins"><h3 id="shop-skins">Skins</h3><p className="muted">Votre fourmi, telle que les autres la voient en ouvrant votre profil.</p>
      <ul className="shop-list"><li><span className="shop-picture"><img src={IMAGES.soldier} alt=""/></span><strong>Soldat</strong><span>D’origine</span></li><li className="shop-soon"><span className="shop-picture">?</span><strong>À venir</strong></li><li className="shop-soon"><span className="shop-picture">?</span><strong>À venir</strong></li></ul></section>
    <section aria-labelledby="shop-modes"><h3 id="shop-modes">Modes de jeu</h3><p className="help-now">D’autres modes arriveront plus tard.</p></section></Sheet>;
}
