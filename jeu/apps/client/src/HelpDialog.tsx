import React,{useEffect,useRef} from "react";
import type {GamePhase,GameView,RoleId} from "../../../packages/protocol/src/index";
import {STRONGEST_ARMY_PM,DEFAULT_SETTINGS,SOLDIER_ROLE,SPECIAL_ROLES} from "../../../packages/game-data/src/index";
import {DecisionClock} from "./StageDecisionPanel";
import {rolePower,roleLabel} from "./labels";
import {choiceCost,choiceEffect,militaryChoices,type MilitaryChoice} from "./military";
import type {SoundPrefs} from "./sound";
import {TRACKS,trackOf} from "./music";
import {RoleGuidePanel} from "./RoleDialog";

type Step={title:string;phases:readonly GamePhase[];text:readonly string[]};
const S=DEFAULT_SETTINGS;
/** Reminders of rules that already exist in game-core: nothing is decided here. */
export const HELP_STEPS:readonly Step[]=[
  {title:"Missions",phases:["LOBBY","GAME_SETUP","SECRET_BRIEFING","MISSION_DRAFT"],text:["Gardez deux missions secrètes pour toute la partie, dont une seule collective au maximum.","Chaque mission accomplie rapporte des PM."]},
  {title:"Préparation",phases:["ROUND_START","PREPARATION"],text:[`Vous recevez ${S.roundCoinIncome} pièce et ${S.roundEnergyIncome} énergie. Maximum : ${S.maxCoins} pièces et ${S.maxEnergy} énergies.`,"Utilisez un pouvoir si vous le souhaitez, puis terminez votre préparation. Si vous n’avez rien à choisir, l’étape passe toute seule."]},
  {title:"Marché",phases:["MARKET"],text:["Chacun son tour, achetez une carte ou passez. L’ordre tourne : le premier d’une manche passe dernier à la suivante.","Une arme demande d’abord des composants. Les cartes utilisées passent dessous et gardent leurs PM.","Les armes lourdes arrivent à la manche 3, l’arsenal interdit à la manche 5."]},
  {title:"Opérations",phases:["MILITARY_PROGRAMMING"],text:["Choisissez une action secrète, puis votre cible dans la liste des joueurs s’il en faut une.","Tout le monde joue en même temps."]},
  {title:"Stratège",phases:["MILITARY_REVEAL","ACCUSATION_WINDOW"],text:["Une seule fois dans la partie, le Stratège peut annuler une attaque. Les autres joueurs attendent un instant."]},
  {title:"Résultats",phases:["INTEL_RESOLUTION","COMBAT_VALIDATION","COMBAT_SNAPSHOT","COMBAT_RESOLUTION","TRANSFER_RESOLUTION","DEFERRED_EFFECTS","ACCUSATION_RESOLUTION","ROUND_CLOSING","INTEL_DELIVERY","ROUND_END"],text:["Vous voyez vos combats et ce que vos espions ont appris."]},
  {title:"Instant de Vérité",phases:["TRUTH_PHASE","FINAL_SCORING","DEBRIEF","GAME_ENDED"],text:["Après la manche 9, devinez l’armée et le rôle de chaque adversaire.","Seules vos bonnes réponses comptent : 1 PM dès la première, puis 1 PM de plus toutes les trois (toutes les deux dans une partie à six), 5 PM au maximum. Une erreur ne coûte rien."]}
];
export const helpStep=(phase:GamePhase)=>HELP_STEPS.find(s=>s.phases.includes(phase))??HELP_STEPS[0]!;
const cost=(n:number)=>n?`${n} énergie${n>1?"s":""}`:"Gratuit";
const ROLES:readonly RoleId[]=[SOLDIER_ROLE,...SPECIAL_ROLES];

function Switch({label,detail,on,onChange}:{label:string;detail:string;on:boolean;onChange:(on:boolean)=>void}){
  return <label className="switch"><span><strong>{label}</strong>{detail}</span><input type="checkbox" role="switch" checked={on} onChange={e=>onChange(e.target.checked)}/></label>;
}
export function SoundSwitches({prefs,onPrefs}:{prefs:SoundPrefs;onPrefs:(prefs:SoundPrefs)=>void}){
  return <section className="help-sound" aria-label="Son"><Switch label="Ambiance et effets" detail="Vent, insectes, annonces" on={prefs.sounds} onChange={sounds=>onPrefs({...prefs,sounds})}/>
    <Switch label="Musique" detail="Discrète, en boucle" on={prefs.music} onChange={music=>onPrefs({...prefs,music})}/>
    <div className="tracks" role="radiogroup" aria-label="Choix de la musique">{TRACKS.map(t=><button key={t.id} type="button" role="radio" className="secondary" aria-checked={prefs.music&&trackOf(prefs.track)===t.id} onClick={()=>onPrefs({...prefs,music:true,track:t.id})}><strong>{t.name}</strong><span>{t.note}</span></button>)}</div></section>;
}
/** Always at hand. The current step comes first; the rest stays folded. */
export function HelpDialog({view,prefs,onPrefs,onClose}:{view:GameView|null;prefs:SoundPrefs;onPrefs:(prefs:SoundPrefs)=>void;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),now=view&&helpStep(view.phase),role=view?.own?.roleId;
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal();},[]);
  return <dialog ref={dialog} className="profile help" aria-labelledby="help-title" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div className="profile-body">
      <header><div><h2 id="help-title">{view?"Aide":"Règles du jeu"}</h2></div>{view&&<DecisionClock view={view}/>}<button type="button" className="profile-close" aria-label="Fermer l’aide" onClick={()=>dialog.current?.close()}>×</button></header>
      {now&&<section className="help-now" aria-labelledby="help-now"><p className="help-tag">En ce moment</p><h3 id="help-now">{now.title}</h3>{now.text.map(t=><p key={t}>{t}</p>)}</section>}
      {role&&<section className="help-now help-role"><p className="help-tag">Votre rôle</p><h3>{roleLabel(role)}</h3><RoleGuidePanel role={role}/></section>}
      <details><summary>Comment gagner</summary><p>Vous jouez pour vous-même : le plus grand total de PM gagne après {S.rounds} manches.</p><p>Les PM viennent de vos cartes, de vos missions, de vos attaques gagnées, de votre rôle et de l’Instant de Vérité.</p><p>Il y a trois armées secrètes, de trois joueurs chacune à neuf, de deux à six. Un allié garde ses PM pour lui.</p>{(!view||view.armyBonus)&&<p>À la fin, on additionne la puissance des trois joueurs de chaque armée. Ceux de l’armée la plus forte gagnent chacun +{STRONGEST_ARMY_PM} PM.</p>}</details>
      <details><summary>Une manche, étape par étape</summary><dl>{HELP_STEPS.slice(1,-1).map(s=><React.Fragment key={s.title}><dt>{s.title}</dt><dd>{s.text.join(" ")}</dd></React.Fragment>)}</dl></details>
      <details><summary>Les sept opérations</summary><dl>{(Object.keys(militaryChoices) as MilitaryChoice[]).map(a=><React.Fragment key={a}><dt>{militaryChoices[a].label}<span>{cost(choiceCost(view,a))}</span></dt><dd>{choiceEffect(view,a)}</dd></React.Fragment>)}</dl></details>
      <details><summary>Qui gagne un combat</summary><p>La Force la plus haute gagne. Elle part de votre puissance, c’est-à-dire des PM de vos cartes.</p><p>S’y ajoutent +1 pour chaque carte construite de votre armée, +2 en défense, et les effets des rôles.</p><p>À égalité, la Mer bat l’Air, l’Air bat la Terre et la Terre bat la Mer. Entre deux joueurs de la même armée, personne ne gagne.</p></details>
      <details><summary>Parler aux autres</summary><p>Touchez la bulle en haut à droite, choisissez un joueur ou tout le monde, puis une phrase.</p><p>Un message à un seul joueur reste secret. Le jeu ne dit jamais si un message est vrai : on peut mentir, promettre et trahir.</p></details>
      <details><summary>Si un joueur part</summary><p>Après une minute d’absence, un robot joue à sa place, sans utiliser ses pouvoirs. Le joueur reprend dès qu’il revient.</p></details>
      <details><summary>La carte</summary><p>Touchez un joueur pour voir ce que vous savez de lui.</p><p>Glissez-le vers l’armée que vous lui supposez, ou entre deux si vous hésitez. Vous seul voyez ce classement.</p></details>
      <details><summary>Les neuf rôles</summary><dl>{ROLES.map(r=><React.Fragment key={r}><dt>{roleLabel(r)}</dt><dd>{rolePower(r)}</dd></React.Fragment>)}</dl></details>
      {view&&<SoundSwitches prefs={prefs} onPrefs={onPrefs}/>}
    </div>
  </dialog>;
}
/** Messages, help and menu, always in the same corner. The sound is in the menu. */
export function Tools({onHelp,onMenu,children}:{onHelp:()=>void;onMenu:()=>void;children?:React.ReactNode}){
  return <div className="tools">
    {children}
    <button type="button" aria-label="Aide du jeu" onClick={onHelp}>?</button>
    <button type="button" aria-label="Menu" onClick={onMenu}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round"/></svg></button>
  </div>;
}
