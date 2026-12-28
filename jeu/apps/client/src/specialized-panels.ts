import type {GameView,RoleId} from "../../../packages/protocol/src/index";

// Presence only. Command eligibility remains exclusively in the existing guards.
export function preparationPanel(view:GameView,role:RoleId):view is GameView & {own:NonNullable<GameView["own"]>} {
 return view.phase==="PREPARATION"&&view.own?.roleId===role;
}
export const marketPowersPresent=(view:GameView)=>view.own?.roleId==="STRATEGIST"||view.own?.roleId==="SABOTEUR";
export const coverProjection=(view:GameView)=>view.own?.roleId==="DOUBLE_AGENT"?view.own.preparation.doubleAgentCover:undefined;
export const disinformationProjection=(view:GameView)=>view.own?.roleId==="DOUBLE_AGENT"&&view.own.preparation.doubleAgentDisinformation?.policy==="SERVER_GENERATED"?view.own.preparation.doubleAgentDisinformation:undefined;
export const generalOrderPresent=(view:GameView)=>view.generalOrder!==undefined||view.own?.commandPoints!==undefined;
export const strategistInterventionPresent=(view:GameView)=>view.phase==="ACCUSATION_WINDOW"&&view.own?.roleId==="STRATEGIST";

export function specializedDestinations(view:GameView){
 const items:{id:string;label:string;state:string}[]=[];
 const add=(id:string,label:string)=>items.push({id,label,state:"Consultation"});
 if(preparationPanel(view,"SABOTEUR"))add("military-sabotage-heading","Sabotage militaire");
 if(preparationPanel(view,"INTEL_OFFICER"))add("mission-replacement-heading","Remplacement de mission");
 if(preparationPanel(view,"SPY")){
  add("spy-clandestine-heading","Réseau clandestin");
  add("spy-counter-intel-heading","Contre-renseignement");
 }
 if(preparationPanel(view,"DIPLOMAT"))add("diplomat-heading","Protection du Diplomate");
 if(coverProjection(view))add("cover-heading","Couverture — Agent Double");
 if(disinformationProjection(view))add("disinformation-heading","Désinformation — Agent Double");
 if(generalOrderPresent(view))add("general-order-heading","Ordre public");
 if(marketPowersPresent(view))add("market-powers-heading",view.own?.roleId==="STRATEGIST"?"Planification du Stratège":"Sabotages du Marché");
 return items;
}
