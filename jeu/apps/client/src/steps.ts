import type {GameView,RoleId} from "../../../packages/protocol/src/index";

export type StepId="missions"|"powers"|"market"|"operations"|"strategist"|"results"|"truth"|"end";
export type Step={id:StepId;label:string;hint:string;icon:string};
const powerHint=(role:RoleId|undefined)=>role==="SOLDIER"?"Votre pouvoir servira aux opérations":role==="MECHANIC"?"Votre pouvoir servira au marché":"Utilisez le pouvoir de votre rôle, si vous le souhaitez";
/** What the player is living now: one colour (styles.css, data-step), one name and one short sentence for each. */
export function stepOf(view:GameView):Step{
  switch(view.phase){
    case "LOBBY":case "GAME_SETUP":case "SECRET_BRIEFING":case "MISSION_DRAFT":return {id:"missions",label:"Missions",hint:"Gardez deux missions secrètes",icon:"dossier"};
    case "ROUND_START":case "PREPARATION":return {id:"powers",label:"Préparation",hint:powerHint(view.own?.roleId),icon:"energy"};
    case "MARKET":return {id:"market",label:"Marché",hint:"Achetez une carte, ou passez votre tour",icon:"coin"};
    case "MILITARY_PROGRAMMING":return {id:"operations",label:"Opérations",hint:"Attaquez, défendez-vous ou espionnez",icon:"ATTACK"};
    case "MILITARY_REVEAL":case "ACCUSATION_WINDOW":return view.withoutAccusations?{id:"strategist",label:"Stratège",hint:view.own?.roleId==="STRATEGIST"?"Vous pouvez annuler une attaque":"Le Stratège peut annuler une attaque",icon:"DEFENSE"}:{id:"strategist",label:"Accusation",hint:"Accusez un joueur, ou passez",icon:"INTEL"};
    case "TRUTH_PHASE":return {id:"truth",label:"Instant de Vérité",hint:"Devinez l’armée et le rôle de chacun",icon:"INTEL"};
    case "FINAL_SCORING":case "DEBRIEF":case "GAME_ENDED":return {id:"end",label:"Fin de partie",hint:"",icon:"pm"};
    default:return {id:"results",label:"Résultats",hint:"Les actions de chacun se résolvent",icon:"pm"};
  }
}
