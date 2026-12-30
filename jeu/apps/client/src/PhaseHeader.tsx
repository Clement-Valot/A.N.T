import React from "react";
import type {GamePhase,GameView} from "../../../packages/protocol/src/index";

const titles:Record<GamePhase,string>={
 LOBBY:"Salle d’attente",GAME_SETUP:"Mise en place",SECRET_BRIEFING:"Briefing secret",MISSION_DRAFT:"Choix des missions",
 ROUND_START:"Début de manche",PREPARATION:"Préparation",MARKET:"Marché",MILITARY_PROGRAMMING:"Opérations militaires",
 MILITARY_REVEAL:"Révélation militaire",ACCUSATION_WINDOW:"Accusations",INTEL_RESOLUTION:"Résolution du renseignement",
 COMBAT_VALIDATION:"Validation des combats",COMBAT_SNAPSHOT:"Préparation des combats",COMBAT_RESOLUTION:"Résolution des combats",
 TRANSFER_RESOLUTION:"Résolution des transferts",DEFERRED_EFFECTS:"Résolution des effets différés",ACCUSATION_RESOLUTION:"Résolution des accusations",
 ROUND_CLOSING:"Clôture de manche",INTEL_DELIVERY:"Transmission du renseignement",ROUND_END:"Manche terminée",
 TRUTH_PHASE:"Instant de Vérité",FINAL_SCORING:"Calcul des scores",DEBRIEF:"Finalisation des résultats",GAME_ENDED:"Partie terminée"
};
type Summary={label:string;detail:string;kind:"waiting"|"confirmed"|"decision"|"unknown"};
export function phaseSummary(view:GameView,connected:boolean,pending:boolean):Summary {
 if(!connected)return {kind:"unknown",label:"Vue non actualisée",detail:"Reconnectez-vous pour connaître l’état actuel de la partie. Les actions sont indisponibles."};
 if(pending)return {kind:"waiting",label:"Confirmation attendue",detail:"Votre demande est partie. Attendez sa réponse avant d’agir à nouveau."};
 if(view.phase==="GAME_ENDED")return {kind:"confirmed",label:"Partie terminée",detail:"Voici le classement et les identités de chacun."};
 if(view.phase==="ROUND_END")return {kind:"confirmed",label:"Manche terminée",detail:"La suivante commence dans un instant."};
 const own=view.own;
 let locked:boolean|undefined;
 let action:string|undefined;
 switch(view.phase){
  case "MISSION_DRAFT":locked=own?.missionDraft?.locked;action="Gardez deux missions pour toute la partie.";break;
  case "PREPARATION":locked=own?.preparation?.ready;action="Utilisez vos pouvoirs si vous le souhaitez, puis terminez votre préparation.";break;
  case "MILITARY_PROGRAMMING":locked=own?.military?.locked;action="Programmez une action pour cette manche.";break;
  case "TRUTH_PHASE":locked=own?view.truth?.submitted:undefined;action="Devinez l’armée et le rôle de chaque adversaire.";break;
  case "MARKET":return {kind:"decision",label:"Chacun son tour",detail:"Une carte par manche, ou rien."};
  case "ACCUSATION_WINDOW":if(view.withoutAccusations)return own?.roleId==="STRATEGIST"&&own.strategistIntervention?.respondedThisRound===false?{kind:"decision",label:"À vous",detail:"Vous pouvez annuler une attaque, une seule fois dans la partie."}:{kind:"waiting",label:"Un instant",detail:"Le Stratège peut annuler une attaque."};
   return {kind:"decision",label:"À vous de juger",detail:own?.roleId==="STRATEGIST"?"Accusez un joueur, ou passez. Vous pouvez aussi annuler une attaque.":"Accusez un joueur, ou passez."};
 }
 if(action){
  if(locked===true)return {kind:"confirmed",label:"Décision enregistrée",detail:"En attente des autres joueurs."};
  if(locked===false)return {kind:"decision",label:"À vous",detail:action};
  return {kind:"unknown",label:"État personnel indisponible",detail:"La vue reçue ne permet pas de déterminer votre décision. Aucune confirmation n’est déduite."};
 }
 return {kind:"waiting",label:"Résolution en cours",detail:"La suite arrive dans un instant."};
}
export function PhaseHeader({view,connected,pending}:{view:GameView;connected:boolean;pending:boolean}){
 const summary=phaseSummary(view,connected,pending);
 return <header className="phase-header">
  <p className="phase">Centre d’opérations · Manche {view.round}</p>
  <div className="phase-title"><h1>{view.withoutAccusations&&view.phase==="ACCUSATION_WINDOW"?"Intervention du Stratège":titles[view.phase]??"Phase indisponible"}</h1></div>
  <div className={`phase-summary phase-summary-${summary.kind}`} role="status" aria-live="polite" aria-atomic="true">
   <strong>{summary.label}</strong><p>{summary.detail}</p>
  </div>
 </header>;
}
