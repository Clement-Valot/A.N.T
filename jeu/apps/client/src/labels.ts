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
