import React from "react";
import type {GamePhase,GameView} from "../../../packages/protocol/src/index";

const titles:Record<GamePhase,string>={
 LOBBY:"Salle d’attente",GAME_SETUP:"Mise en place",SECRET_BRIEFING:"Briefing secret",MISSION_DRAFT:"Choix des missions",
 ROUND_START:"Début de manche",PREPARATION:"Préparation",MARKET:"Marché",MILITARY_PROGRAMMING:"Programmation militaire",
 MILITARY_REVEAL:"Révélation militaire",ACCUSATION_WINDOW:"Accusations et intervention",INTEL_RESOLUTION:"Résolution du renseignement",
 COMBAT_VALIDATION:"Validation des combats",COMBAT_SNAPSHOT:"Préparation des combats",COMBAT_RESOLUTION:"Résolution des combats",
 TRANSFER_RESOLUTION:"Résolution des transferts",DEFERRED_EFFECTS:"Résolution des effets différés",ACCUSATION_RESOLUTION:"Résolution des accusations",
 ROUND_CLOSING:"Clôture de manche",INTEL_DELIVERY:"Transmission du renseignement",ROUND_END:"Manche terminée",
 TRUTH_PHASE:"Instant de Vérité",FINAL_SCORING:"Calcul des scores",DEBRIEF:"Finalisation des résultats",GAME_ENDED:"Partie terminée"
};
type Summary={label:string;detail:string;kind:"waiting"|"confirmed"|"decision"|"unknown"};
export function phaseSummary(view:GameView,connected:boolean,pending:boolean):Summary {
 if(!connected)return {kind:"unknown",label:"Vue non actualisée",detail:"Reconnectez-vous pour connaître l’état actuel de la partie. Les actions sont indisponibles."};
 if(pending)return {kind:"waiting",label:"Confirmation attendue",detail:"Une demande reste en attente de son résultat serveur. Aucune nouvelle action ne peut être envoyée."};
 if(view.phase==="GAME_ENDED")return {kind:"confirmed",label:"Partie terminée",detail:"Consultez le classement et le débrief reçus du serveur ci-dessous."};
 if(view.phase==="ROUND_END")return {kind:"confirmed",label:"Manche terminée",detail:"En attente de la prochaine phase transmise par le serveur."};
 const own=view.own;
 let locked:boolean|undefined;
 let action:string|undefined;
 switch(view.phase){
  case "MISSION_DRAFT":locked=own?.missionDraft?.locked;action="Choisissez vos missions dans le panneau ci-dessous, puis confirmez votre sélection.";break;
  case "PREPARATION":locked=own?.preparation?.ready;action="Consultez vos pouvoirs proposés ci-dessous, puis confirmez la fin de votre préparation.";break;
  case "MILITARY_PROGRAMMING":locked=own?.military?.locked;action="Consultez les actions militaires proposées ci-dessous et confirmez votre programmation.";break;
  case "TRUTH_PHASE":locked=own?view.truth?.submitted:undefined;action="Préparez puis confirmez votre réponse dans le panneau Instant de Vérité.";break;
  case "MARKET":return {kind:"decision",label:"Marché en cours",detail:"Le panneau Marché indique le joueur actif, les cartes visibles et les actions autorisées."};
  case "ACCUSATION_WINDOW":return {kind:"decision",label:"Décisions d’accusation",detail:"Consultez vos décisions et, si elle vous est proposée, l’intervention du Stratège dans le panneau ci-dessous."};
 }
 if(action){
  if(locked===true)return {kind:"confirmed",label:"Décision enregistrée",detail:"Votre décision pour cette phase est confirmée dans la vue du serveur. En attente de la suite de la phase."};
  if(locked===false)return {kind:"decision",label:"Décision à préparer",detail:action};
  return {kind:"unknown",label:"État personnel indisponible",detail:"La vue reçue ne permet pas de déterminer votre décision. Aucune confirmation n’est déduite."};
 }
 return {kind:"waiting",label:"En attente du serveur",detail:"Cette étape est pilotée par le serveur. La prochaine vue indiquera la suite ; aucune transition n’est calculée ici."};
}
export function PhaseHeader({view,connected,pending}:{view:GameView;connected:boolean;pending:boolean}){
 const summary=phaseSummary(view,connected,pending);
 return <header className="phase-header">
  <p className="phase">Centre d’opérations · Manche {view.round}</p>
  <h1>{titles[view.phase]??"Phase indisponible"}</h1>
  <div className={`phase-summary phase-summary-${summary.kind}`} role="status" aria-live="polite" aria-atomic="true">
   <strong>{summary.label}</strong><p>{summary.detail}</p>
  </div>
 </header>;
}
