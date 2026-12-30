import React,{useEffect,useRef,useState} from "react";
import {DEFAULT_SETTINGS,STRONGEST_ARMY_PM} from "../../../packages/game-data/src/index";
import {ArmyCycle,cycleText} from "./ArmyCycle";
import {Icon} from "./art";
import {IMAGES} from "./images";
import {PlayerBadge} from "./PlayerBadge";

const KEY="ant-explication",S=DEFAULT_SETTINGS;
type Store=Pick<Storage,"getItem"|"setItem">;
/** Shown by itself only once per device. A browser without memory simply shows it again. */
export function tutorialSeen(store:Pick<Store,"getItem">|undefined):boolean{try{return store?.getItem(KEY)==="vue";}catch{return false;}}
export function useTutorial(automatic:boolean){
  const [open,setOpen]=useState(()=>automatic&&!tutorialSeen(globalThis.localStorage));
  return [open,()=>setOpen(true),()=>{setOpen(false);try{globalThis.localStorage?.setItem(KEY,"vue");}catch{/* Shown again next time. */}}] as const;
}
type Page={title:string;picture:React.ReactNode;text:readonly string[]};
/** Existing rules only, in the order a newcomer meets them. */
export const TUTORIAL:readonly Page[]=[
  {title:"Le but du jeu",picture:<><img src={IMAGES.logo} alt=""/></>,text:["Vous êtes six ou neuf fourmis soldats, réparties dans trois armées secrètes : Air, Mer et Terre.",`Chacun joue pour soi. Après ${S.rounds} manches, celui qui a le plus de points militaires (PM) gagne.`,`À la fin, l’armée la plus forte donne +${STRONGEST_ARMY_PM} PM à chacun de ses joueurs : trouvez vos alliés.`]},
  {title:"Votre secret",picture:<><span className="tuto-badge"><PlayerBadge armies={["LAND"]}/></span><span className="mission-item paper tuto-paper"><strong>Baptême du feu</strong><span className="stamp">Secret</span></span></>,text:["Vous recevez une armée et un rôle. Chaque rôle a son pouvoir. Personne d’autre ne les connaît.","Vous gardez aussi deux missions secrètes. Les accomplir rapporte des PM."]},
  {title:"Une manche, trois étapes",picture:<ol className="tuto-steps"><li><Icon name="energy"/>Préparation</li><li><Icon name="coin"/>Marché</li><li><Icon name="ATTACK"/>Opérations</li></ol>,text:["Préparation : vous pouvez utiliser le pouvoir de votre rôle.","Marché : chacun son tour, vous achetez une carte, ou vous passez. Vos cartes font votre puissance.","Opérations : en secret, vous attaquez, vous vous défendez ou vous espionnez un joueur."]},
  {title:"Qui gagne un combat ?",picture:<ArmyCycle/>,text:["La Force la plus haute gagne. Elle vient surtout de vos cartes ; se défendre donne +2.",cycleText,"Attaquer une armée que la vôtre bat est donc plus sûr. À vous de deviner laquelle est en face."]},
  {title:"La carte",picture:<span className="tuto-map" style={{backgroundImage:`url(${IMAGES.map})`}}>{([["AIR",50,48],["NAVAL",24,88],["LAND",80,86]] as const).map(([army,x,y])=><span key={army} style={{left:`${x}%`,top:`${y}%`}}><PlayerBadge armies={[army]}/></span>)}</span>,text:["Glissez chaque joueur vers l’armée que vous lui supposez. Vous seul voyez ce placement.","Touchez un joueur pour revoir ce que vous savez de lui."]},
  {title:"La fin de la partie",picture:<span className="tuto-truth"><PlayerBadge armies={[]}/><b>?</b></span>,text:["À la fin, c’est l’Instant de Vérité : vous devinez l’armée et le rôle de chaque adversaire. Chaque bonne réponse aide, une erreur ne coûte rien.","En partie, vos pièces et votre énergie sont en haut à gauche, le temps restant en haut à droite. Le bouton « ? » rouvre l’aide."]}
];
export function Tutorial({onClose}:{onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),[step,setStep]=useState(0),page=TUTORIAL[step]!,last=step===TUTORIAL.length-1;
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  return <dialog ref={dialog} className="profile tuto" aria-labelledby="tuto-title" onClose={onClose}>
    <div className="tuto-body">
      <p className="tuto-head"><span>Comment jouer</span><button type="button" className="secondary" onClick={()=>dialog.current?.close()}>Passer</button></p>
      <div className="tuto-picture" aria-hidden="true" key={step}>{page.picture}</div>
      <div className="tuto-text" aria-live="polite"><h2 id="tuto-title">{page.title}</h2>{page.text.map(t=><p key={t}>{t}</p>)}</div>
      <p className="tuto-dots"><span className="sr-only">Page {step+1} sur {TUTORIAL.length}</span>{TUTORIAL.map((p,i)=><i key={p.title} className={i===step?"on":""} aria-hidden="true"/>)}</p>
      <div className="actions"><button type="button" className="secondary" disabled={!step} onClick={()=>setStep(step-1)}>Retour</button><button type="button" onClick={()=>last?dialog.current?.close():setStep(step+1)}>{last?"C’est compris":"Suivant"}</button></div>
    </div>
  </dialog>;
}
