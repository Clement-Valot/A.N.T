import React,{useEffect,useRef} from "react";
import {IMAGES} from "./images";
import {PlayerBadge} from "./PlayerBadge";
import {SoundSwitches} from "./HelpDialog";
import type {SoundPrefs} from "./sound";

function Sheet({id,title,onClose,children}:{id:string;title:string;onClose:()=>void;children:React.ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  return <dialog ref={dialog} className={`profile help home-sheet ${id}`} aria-labelledby={id} onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body"><header><div><h2 id={id}>{title}</h2></div><button type="button" className="profile-close" aria-label="Fermer" onClick={()=>dialog.current?.close()}>×</button></header>{children}</div>
  </dialog>;
}
export function SettingsDialog({prefs,onPrefs,onHelp,onClose}:{prefs:SoundPrefs;onPrefs:(prefs:SoundPrefs)=>void;onHelp:()=>void;onClose:()=>void}){
  return <Sheet id="settings" title="Réglages" onClose={onClose}><SoundSwitches prefs={prefs} onPrefs={onPrefs}/>
    <p className="muted">Ces réglages restent sur cet appareil.</p>
    <button type="button" className="secondary" onClick={onHelp}>Lire les règles du jeu</button></Sheet>;
}
/** Looks only. Nothing is for sale yet: no article, price or payment is invented here. */
export function ShopDialog({onClose}:{onClose:()=>void}){
  const owned:[string,React.ReactNode][]=[["Insigne",<PlayerBadge/>],["Portrait",<img src={IMAGES.soldier} alt=""/>],["Caisses",<img src={IMAGES.crateUnknown} alt=""/>]];
  return <Sheet id="shop" title="Boutique" onClose={onClose}>
    <p>Changez l’apparence de votre fourmi. C’est uniquement décoratif : aucun article ne rend plus fort.</p>
    <h3>Votre tenue</h3>
    <ul className="shop-list">{owned.map(([name,picture])=><li key={name}><span className="shop-picture">{picture}</span><strong>{name}</strong><span>D’origine</span></li>)}</ul>
    <p className="help-now">Aucun article en vente pour l’instant.</p></Sheet>;
}
