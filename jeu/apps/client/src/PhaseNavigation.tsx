import React from "react";
import type {GameView} from "../../../packages/protocol/src/index";
import {specializedDestinations,strategistInterventionPresent} from "./specialized-panels";

type Destination={id:string;label:string;state:string};
/** Destinations mirror rendered panels, not command eligibility. */
export function phaseDestinations(view:GameView,connected:boolean,pending:boolean):Destination[]{
 const items:Destination[]=[];
 const status=(confirmed:boolean|undefined)=>!connected?"Vue non actualisée":pending?"Demande en attente":confirmed===true?"Confirmée par le serveur":confirmed===false?"À consulter":"État indisponible";
 const add=(id:string,label:string,confirmed?:boolean)=>items.push({id,label,state:status(confirmed)});
 const own=view.own;
 if(own&&(view.phase==="MISSION_DRAFT"||view.phase==="PREPARATION"))add("stage-decision-heading",view.phase==="MISSION_DRAFT"?"Mes missions":"Fin de préparation",view.phase==="MISSION_DRAFT"?own.missionDraft.locked:own.preparation.ready);
 if(view.phase==="MARKET")items.push({id:"market-heading",label:"Marché",state:!connected?"Vue non actualisée":pending?"Demande en attente":"Voir les actions"});
 if(view.phase==="MILITARY_PROGRAMMING")add("military-heading","Programmation militaire",own?.military.locked);
 if(view.phase==="ACCUSATION_WINDOW"){
  add("own-accusation-heading","Mon accusation",own?.accusation?.submitted);
  if(strategistInterventionPresent(view))add("strategist-heading","Intervention du Stratège",own?.strategistIntervention?.respondedThisRound);
 }
 if(view.phase==="TRUTH_PHASE")add("truth-heading","Instant de Vérité",view.truth?.submitted);
 if(["FINAL_SCORING","DEBRIEF","GAME_ENDED"].includes(view.phase))items.push({id:"final-results-heading",label:"Résultats",state:"Consultation"});
 items.push(...specializedDestinations(view));
 if(view.own?.roundResults?.length)items.push({id:"round-results-heading",label:"Mes résultats",state:"Consultation"});
 // The notebook always renders, including its unavailable-data explanation.
 items.push({id:"intel-notebook-heading",label:"Carnet de renseignements",state:"Consultation"});
 return items;
}
export function focusNavigationTarget(id:string,find:(id:string)=>{focus:(options:{preventScroll:boolean})=>void}|null){
 find(id)?.focus({preventScroll:true});
}
export function PhaseNavigation({view,connected,pending}:{view:GameView;connected:boolean;pending:boolean}){
 return <nav className="phase-navigation" aria-label="Accès rapide aux panneaux">
  <ul>{phaseDestinations(view,connected,pending).map(item=><li key={item.id}>
   <a href={`#${item.id}`} onClick={()=>focusNavigationTarget(item.id,id=>document.getElementById(id))}>
    <span>{item.label}</span><small>{item.state}</small>
   </a>
  </li>)}</ul>
 </nav>;
}
