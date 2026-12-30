import type {ArmyId,MissionView,RoleId} from "../../../packages/protocol/src/index";

const ARMY:Record<ArmyId,string>={AIR:"Air",NAVAL:"Naval",LAND:"Terre"};
const ROLE:Record<RoleId,string>={SOLDIER:"Soldat",DIPLOMAT:"Diplomate",SPY:"Espion",DOUBLE_AGENT:"Agent Double",MECHANIC:"Mécanicien",STRATEGIST:"Stratège",GENERAL:"Général",SABOTEUR:"Saboteur",INTEL_OFFICER:"Officier du renseignement"};
const INTEL:Record<string,string>={ARMY:"Armée",ROLE:"Rôle",FORCE:"Force"};
const DIFFICULTY:Record<MissionView["difficulty"],string>={EASY:"Facile",MEDIUM:"Moyenne",HARD:"Difficile"};
const ACTION:Record<string,string>={INTEL_OFFICER_REPLACE_MISSION:"Remplacer une mission",STRATEGIST_PLAN_MARKET:"Planifier un achat au Marché",SABOTEUR_MARKET_CARD:"Saboter une carte du Marché",SABOTEUR_MARKET_PLAYER:"Saboter un acheteur du Marché",SPY_COUNTER_INTEL:"Protéger un joueur du renseignement",DOUBLE_AGENT_COVER:"Préparer une couverture",DOUBLE_AGENT_DISINFORMATION:"Lancer une désinformation",PASS:"Terminer la préparation"};
const pick=(table:Record<string,string>,value:string)=>Object.hasOwn(table,value)?table[value]!:value;

export const armyLabel=(id:string)=>pick(ARMY,id);
export const actionLabel=(id:string)=>pick(ACTION,id);
export const roleLabel=(id:string)=>pick(ROLE,id);
export const intelTypeLabel=(type:string)=>pick(INTEL,type);
/** A delivered value is a Force number, an army or a role. */
export const intelValueLabel=(value:number|string)=>typeof value==="number"?String(value):value in ARMY?armyLabel(value):roleLabel(value);
export const missionKind=(m:MissionView)=>`${m.scope==="COLLECTIVE"?"Collective":"Personnelle"} · ${pick(DIFFICULTY,m.difficulty)} · ${m.pmReward} PM`;

const FAMILY:Record<string,string>={...ARMY,UNIVERSAL:"Universel"};
export const familyLabel=(id:string)=>pick(FAMILY,id);
const TIER:Record<string,string>={COMPONENT:"Composant",WEAPON:"Arme",HEAVY_WEAPON:"Arme lourde",FORBIDDEN_ARSENAL:"Arsenal interdit"};
export const tierLabel=(id:string)=>pick(TIER,id);
const POWER:Record<RoleId,string>={
  SOLDIER:"+1 Force en permanence. Une fois par partie, +2 Force sur une attaque.",
  DIPLOMAT:"Une fois par partie, protégez un joueur : −2 Force aux attaques contre lui.",
  SPY:"Deux renseignements gratuits, et une protection contre le premier renseignement visant un joueur.",
  DOUBLE_AGENT:"Trois fausses identités pour vous, et une désinformation sur un autre joueur.",
  MECHANIC:"Vos deux premiers composants payants coûtent 1 pièce de moins. Une fois, ignorez un prérequis.",
  STRATEGIST:"Trois achats planifiés à −1 pièce. Une fois, annulez une attaque révélée.",
  GENERAL:"Donnez un ordre public par manche. Vous gagnez des Commandements si un allié le suit.",
  SABOTEUR:"Trois jetons de sabotage, un par manche au maximum : au Marché ou contre une arme.",
  INTEL_OFFICER:"Quatre missions proposées au lieu de trois. Une fois, remplacez une mission."
};
export const rolePower=(id:RoleId)=>POWER[id];
