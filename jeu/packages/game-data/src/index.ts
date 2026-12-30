import type { ArmyId, RoleId } from "../../protocol/src/index";

export const RULESET_VERSION = "ANT_MVP_1" as const;
// The existing persisted version remains the historical manual-cover contract.
export const PERSONAL_COVER_RULESET_VERSION = "ANT_MVP_1_SERVER_COVER" as const;
export const SERVER_IDENTITIES_RULESET_VERSION = "ANT_MVP_1_SERVER_IDENTITIES" as const;
export const PUBLIC_GENERAL_RULESET_VERSION = "ANT_MVP_1_PUBLIC_GENERAL" as const;
// 141S-R2: new games spend a valid military sabotage attempt even without a stack.
export const PRIVATE_SABOTAGE_RULESET_VERSION = "ANT_MVP_1_PRIVATE_SABOTAGE" as const;
export type RulesetVersion = typeof RULESET_VERSION | typeof PERSONAL_COVER_RULESET_VERSION | typeof SERVER_IDENTITIES_RULESET_VERSION | typeof PUBLIC_GENERAL_RULESET_VERSION | typeof PRIVATE_SABOTAGE_RULESET_VERSION;
export const usesPrivateSabotage=(version:RulesetVersion)=>version===PRIVATE_SABOTAGE_RULESET_VERSION;
export const usesPublicGeneralOrder=(version:RulesetVersion)=>version===PUBLIC_GENERAL_RULESET_VERSION||usesPrivateSabotage(version);
export const usesGeneratedDisinformation=(version:RulesetVersion)=>version===SERVER_IDENTITIES_RULESET_VERSION||usesPublicGeneralOrder(version);
export const usesGeneratedCover=(version:RulesetVersion)=>version===PERSONAL_COVER_RULESET_VERSION||usesGeneratedDisinformation(version);
/** Final bonus for each member of the strongest secret army (user decision, 2026-12-30). */
export const STRONGEST_ARMY_PM = 3;
/** Three armies of three, or of two for the smaller table (rebalanced games only). */
export const PLAYER_COUNTS = [6,9] as const;
export const DEFAULT_SETTINGS = {
  playerCount: 9, armyCount: 3, rounds: 9,
  initialCoins: 3, initialEnergy: 2, maxCoins: 8, maxEnergy: 5,
  roundCoinIncome: 1, roundEnergyIncome: 1,
} as const;

export const ARMIES: readonly ArmyId[] = ["AIR", "NAVAL", "LAND"];
export const SPECIAL_ROLES: readonly RoleId[] = ["DIPLOMAT","SPY","DOUBLE_AGENT","MECHANIC","STRATEGIST","GENERAL","SABOTEUR","INTEL_OFFICER"];
export const SOLDIER_ROLE: RoleId = "SOLDIER";

export const MILITARY_ACTIONS = {
  ATTACK:{energyCost:1}, DEFENSE:{energyCost:1},
  JAMMER:{energyCost:2,blocks:"ALL_TARGETING_INTEL",refundWhenUntargeted:false},
  INTEL_FORCE:{energyCost:1}, INTEL_ROLE:{energyCost:2}, INTEL_ARMY:{energyCost:3}, EXERCISE:{energyCost:0},
} as const;
/** Rules of the games created with `rebalanced` (list of improvements approved on 2026-12-30).
 * Earlier games keep the values above. */
export const REBALANCED={
  /** Energy. Spying was too expensive: about two pieces of information per player and per game. */
  intelCost:{INTEL_FORCE:1,INTEL_ROLE:1,INTEL_ARMY:2},
  /** A won attack is worth a point, a few times only. */
  attackWinPM:1,attackWinPMMax:3,
  /** Added price of every forbidden arsenal, in coins. */
  arsenalExtraCost:2,
  doubleAgentCovers:3,
} as const;
/** Truth: right answers only, from the first one. 16 answers at most, or 10 with six players; 5 PM at most. */
export const truthStep=(players:number):number=>players<=6?2:3;
export function rebalancedTruthPm(correct:number,players=9):number { if(!Number.isInteger(correct)||correct<0)throw new RangeError("correct must be a non-negative integer"); return Math.min(5,Math.ceil(correct/truthStep(players))); }
export const militaryCost=(type:keyof typeof MILITARY_ACTIONS,rebalanced:boolean):number=>rebalanced&&type in REBALANCED.intelCost?REBALANCED.intelCost[type as keyof typeof REBALANCED.intelCost]:MILITARY_ACTIONS[type].energyCost;
export function truthPm(rawScore:number):number { if(!Number.isInteger(rawScore)||rawScore < -16||rawScore>16) throw new RangeError("rawScore must be an integer from -16 to 16"); if(rawScore<=0)return 0; return Math.max(1,Math.floor(rawScore*5/16)); }
export function generalRolePm(commandPoints:number):number { if(!Number.isInteger(commandPoints)||commandPoints<0) throw new RangeError("commandPoints must be a non-negative integer"); return Math.min(Math.floor(commandPoints/2),3); }

export type MissionDefinition = {
  id:string; name:string; difficulty:"EASY"|"MEDIUM"|"HARD"; scope:"PERSONAL"|"COLLECTIVE";
  pmReward:2|3|4; evaluation:"EVENT_BASED"|"STATE_BASED"; completion:"ACHIEVE_ONCE"|"REQUIRE_AT_GAME_END";
  description:string;
};
const M=(id:string,name:string,difficulty:MissionDefinition["difficulty"],scope:MissionDefinition["scope"],description:string,evaluation:MissionDefinition["evaluation"]="EVENT_BASED",completion:MissionDefinition["completion"]="ACHIEVE_ONCE"):MissionDefinition=>({id,name,difficulty,scope,pmReward:difficulty==="EASY"?2:difficulty==="MEDIUM"?3:4,evaluation,completion,description});
export const MISSIONS_V1: readonly MissionDefinition[] = [
 M("M_BUILD_01","Chaîne de production","EASY","PERSONAL","Construire Composant → Arme → utiliser cette Arme pour une Arme lourde."),
 M("M_BUILD_02","Spécialisation militaire","MEDIUM","PERSONAL","Construire 3 Armes partageant au moins une famille."),
 M("M_BUILD_03","Doctrine polyvalente","MEDIUM","PERSONAL","Construire 3 Armes distinctes assignables respectivement Air, Naval et Terre."),
 M("M_BUILD_04","Industrie lourde","MEDIUM","PERSONAL","Construire 2 Armes lourdes."),
 M("M_BUILD_05","Programme interdit","HARD","PERSONAL","Construire 1 Arsenal interdit."),
 M("M_BUILD_06","Complexe militaro-industriel","HARD","PERSONAL","Avoir simultanément au moins 3 piles actives dont le sommet est Arme ou supérieur.","STATE_BASED"),
 M("M_COMBAT_01","Baptême du feu","EASY","PERSONAL","Gagner 1 combat."),
 M("M_COMBAT_02","Supériorité tactique","MEDIUM","PERSONAL","Gagner 2 combats."),
 M("M_COMBAT_03","Offensive réussie","MEDIUM","PERSONAL","Gagner 2 combats en tant qu'attaquant."),
 M("M_COMBAT_04","Position inexpugnable","MEDIUM","PERSONAL","Gagner 2 combats en tant que défenseur."),
 M("M_COMBAT_05","Campagne parfaite","HARD","PERSONAL","Atteindre 3 victoires avant une deuxième défaite."),
 M("M_INTEL_01","Collecte de renseignements","EASY","PERSONAL","Recevoir 2 renseignements non bloqués."),
 M("M_INTEL_02","Réseau d’analyse","MEDIUM","PERSONAL","Recevoir au moins 3 renseignements non bloqués comprenant au moins 2 types."),
 M("M_INTEL_03","Intuition","MEDIUM","PERSONAL","Réussir 1 accusation Armée + Rôle."),
 M("M_INTEL_04","Profilage","HARD","PERSONAL","Réussir 2 accusations."),
 M("M_ECO_01","Diversification industrielle","MEDIUM","PERSONAL","Construire au moins une carte de 3 tiers différents."),
 M("M_ECO_02","Réserves stratégiques","EASY","PERSONAL","Avoir simultanément au moins 7 pièces et 4 énergies.","STATE_BASED"),
 M("M_TEMPO_01","Préparation méthodique","EASY","PERSONAL","Résoudre 2 Exercices."),
 M("M_COLLECTIVE_01","Escalade militaire","MEDIUM","COLLECTIVE","Global : au moins 6 combats. Personnel : au moins 2 participations."),
 M("M_COLLECTIVE_02","Course aux armements","MEDIUM","COLLECTIVE","Global : au moins 5 Armes lourdes. Personnel : au moins 1 construite."),
 M("M_COLLECTIVE_03","Guerre de l’information","HARD","COLLECTIVE","Global : au moins 8 tentatives de renseignement. Personnel : au moins 2, bloquées incluses."),
] as const;
/** Same missions, new thresholds: some always succeeded, others almost never. */
const REBALANCED_MISSIONS:Readonly<Record<string,Partial<MissionDefinition>>>={
 M_TEMPO_01:{description:"Résoudre 3 Exercices."},
 M_ECO_02:{description:"Avoir simultanément au moins 5 pièces et 4 énergies."},
 M_BUILD_04:{difficulty:"HARD",pmReward:4},
 M_COLLECTIVE_03:{description:"Global : au moins 12 tentatives de renseignement. Personnel : au moins 3, bloquées incluses."},
 M_COLLECTIVE_01:{description:"Global : au moins 20 combats. Personnel : au moins 5 participations."},
};
/** What the whole table must do together, by table size. */
export const collectiveGoals=(players:number)=>players<=6?{combats:13,heavy:4,intel:8}:{combats:20,heavy:5,intel:12};
const SIX_MISSIONS:Readonly<Record<string,Partial<MissionDefinition>>>={
 M_COLLECTIVE_01:{description:"Global : au moins 13 combats. Personnel : au moins 5 participations."},
 M_COLLECTIVE_02:{description:"Global : au moins 4 Armes lourdes. Personnel : au moins 1 construite."},
 M_COLLECTIVE_03:{description:"Global : au moins 8 tentatives de renseignement. Personnel : au moins 3, bloquées incluses."},
};
export const missionRule=(id:string,rebalanced:boolean,players=9):MissionDefinition|undefined=>{const m=MISSIONS_V1.find(x=>x.id===id);return m&&rebalanced?{...m,...REBALANCED_MISSIONS[id],...(players<=6?SIX_MISSIONS[id]:{})}:m;};

export type CardTier = "COMPONENT" | "WEAPON" | "HEAVY_WEAPON" | "FORBIDDEN_ARSENAL";
export type CardFamily = ArmyId | "UNIVERSAL";
export type Requirement =
  | { kind:"ACTIVE_CARD"; tier?:CardTier; family?:CardFamily }
  | { kind:"SAME_FAMILY_WEAPONS"; count:number }
  | { kind:"EACH_ARMY_WEAPON" };
export type RecipeBranch = { requirements:Requirement[] };
export type Recipe = { branches:RecipeBranch[] };
export type CardDefinition = {
  id:string; name:string; tier:CardTier; families:readonly CardFamily[]; cost:number; pm:number; recipe?:Recipe;
};

/** Visible Market shape, independent from the canonical physical deck quantities. */
export const MARKET_SLOTS_BY_ROUND = (round:number):Record<CardTier,number> => ({
  COMPONENT:7,
  WEAPON:6,
  HEAVY_WEAPON:round>=3?3:0,
  FORBIDDEN_ARSENAL:round>=5?1:0,
});

export { CANONICAL_MARKET_CATALOGUE, CANONICAL_MARKET_SOURCE, buildMvp9MarketDeck } from "./market-catalogue";
export type { CanonicalMarketCardDefinition, MarketCardInstance, Mvp9MarketDeck } from "./market-catalogue";
