export type GameId = string;
import type {Recipe} from "../../game-data/src/index";
export type PlayerId = string;
export type CommandId = string;
export type MissionId = string;

export type ArmyId = "AIR" | "NAVAL" | "LAND";
export type RoleId = "SOLDIER" | "DIPLOMAT" | "SPY" | "DOUBLE_AGENT" | "MECHANIC" | "STRATEGIST" | "GENERAL" | "SABOTEUR" | "INTEL_OFFICER";
export type GeneralOrder = "ATTACK" | "DEFENSE" | "INTEL" | "EXERCISE";
export type MissionDifficulty = "EASY" | "MEDIUM" | "HARD";
export type MissionScope = "PERSONAL" | "COLLECTIVE";

export type GamePhase =
  | "LOBBY" | "GAME_SETUP" | "SECRET_BRIEFING" | "MISSION_DRAFT"
  | "ROUND_START" | "PREPARATION" | "MARKET" | "MILITARY_PROGRAMMING"
  | "MILITARY_REVEAL" | "ACCUSATION_WINDOW" | "INTEL_RESOLUTION"
  | "COMBAT_VALIDATION" | "COMBAT_SNAPSHOT" | "COMBAT_RESOLUTION"
  | "TRANSFER_RESOLUTION" | "DEFERRED_EFFECTS" | "ACCUSATION_RESOLUTION"
  | "ROUND_CLOSING" | "INTEL_DELIVERY" | "ROUND_END" | "TRUTH_PHASE"
  | "FINAL_SCORING" | "DEBRIEF" | "GAME_ENDED";

export interface PublicPlayerView { id:PlayerId; displayName:string; constructedCardCount:number; isConnected:boolean; }
export interface MissionView { id:MissionId; name:string; difficulty:MissionDifficulty; scope:MissionScope; pmReward:number; completed:boolean; /** Absent on older servers. */ description?:string; }
export interface MissionDraftView { offered:MissionView[]; selected:MissionView[]; locked:boolean; replacementUsed:boolean; }
export interface DoubleAgentCoverView {
  policy?: "MANUAL" | "SERVER_GENERATED";
  type: "ARMY" | "ROLE" | null;
  value: ArmyId | RoleId | null;
  consumed: boolean;
  chargesRemaining: number;
}

export interface PreparationView {
  generalOrder?:{order:GeneralOrder|null;canProgram:boolean};
  ready: boolean;
  availableActions: string[];
  doubleAgentCover?: DoubleAgentCoverView;
  // Own choices only. Never includes the generated identity or consumption.
  doubleAgentDisinformation?: {
    policy:"SERVER_GENERATED";
    chargesRemaining:number;
    used:boolean;
    programming:{targetPlayerId:PlayerId;intelType:"ARMY"|"ROLE"}|null;
  };
}
export interface OwnAccusationView {
  submitted:boolean;
  // Optional additions keep older clients and stored view fixtures compatible.
  decision?:"PENDING"|"PASS"|"ACCUSE";
  accusation?:{targetPlayerId:PlayerId;accusationType:"ARMY"|"ROLE"|"BOTH";armyId?:ArmyId;roleId?:RoleId}|null;
}
export interface OwnStrategistInterventionView {
  chargesRemaining:number;
  respondedThisRound:boolean;
  decision:"PENDING"|"PASS"|"INTERVENE";
  cancelledAttackPlayerId:PlayerId|null;
  // Private, only during an actionable ACCUSATION_WINDOW. attackerId is the
  // existing STRATEGIST_INTERVENE selection parameter, not a combat identifier.
  eligibleAttacks?:Array<{attackerId:PlayerId;targetPlayerId:PlayerId}>;
}
/** One finished round, seen by one player only. Never a Force, an army, a role
 * or the reason for a result; the other participant is only a public player id. */
export interface OwnRoundResultView {
  round:number;
  /** Null: played before results were recorded. */
  combats:Array<{side:"ATTACKER"|"DEFENDER";opponentId:PlayerId;result:"WIN"|"LOSS"|"DRAW"}>|null;
  /** Coins really moved by all combats of the round, caps included. */
  combatCoins:number|null;
  /** PM earned by won attacks this round. Absent: none. */
  combatPM?:number;
  cancelledAttackTargetId?:PlayerId;
  /** My own operation. Absent: played before it was recorded. energy, coins: what an Exercise brought. */
  action?:{type:string;targetPlayerId?:PlayerId;energy?:number;coins?:number};
  /** My own spying of the round. Not received: stopped, without saying by whom or how. */
  intel?:Array<{attemptId:string;targetPlayerId:PlayerId;type:string;received:boolean}>;
  accusation?:{targetPlayerId:PlayerId;accusationType:"ARMY"|"ROLE"|"BOTH";armyId?:ArmyId;roleId?:RoleId;success:boolean;coins:number|null};
}
export interface OwnPrivateView {
  /** Finished rounds, oldest first. Absent on older servers. */
  roundResults?:OwnRoundResultView[];
  /** Spy owner only; no interception outcome is exposed. */
  spyCounterIntel?:{chargesRemaining:number|null;usedThisRound:boolean|null;targetPlayerId:PlayerId|null;canProgram:boolean};
  /** Saboteur's accepted target this round, independent of the target's stacks. */
  militarySabotage?:{round:number;targetPlayerId:PlayerId};
  /** Owner-only options derived from the canonical missions, never other offers. */
  missionReplacement?:{canReplace:boolean;options:Array<{currentMissionId:MissionId;replacements:MissionView[]}>};
  /** Spy owner only. Null counters/list mean historical information unavailable. */
  spyClandestine?:{chargesRemaining:number|null;usedTargetPlayerIds:PlayerId[]|null;programming:{targetPlayerId:PlayerId;intelType:"FORCE"|"ROLE"|"ARMY"}|null;canProgram:boolean};
  /** Soldier's own charge and round choice, never an opponent's Force. */
  soldierAttack?:{chargesRemaining:number|null;boostUsedThisRound:boolean|null;canProgram:boolean};
  /** Owner-only Diplomate choice. Absent on old views; null means unavailable. */
  diplomatProtection?:{chargesRemaining:number|null;targetPlayerId:PlayerId|null;canProgram:boolean};
  /** Own authoritative total only. Absent on historical policies; null is unknown. */
  commandPoints?:number|null;
  /** Owner-only Market powers. Absent in older projections. */
  marketPowers?: OwnMarketPowersView;
  /** Absent on older views; null balance means unavailable. */
  resources?:{coins:number|null;energy:number|null};
  /** Private to MECHANIC. Absent on old views; null counter means unknown. */
  mechanic?:{bypassCharges:number|null;componentDiscountsRemaining:number|null};
  armyId:ArmyId; roleId:RoleId;
  score:{cardsPM:number;missionsPM:number;rolePM:number;truthPM:number;combatPM?:number;totalPM:number};
  missionDraft:MissionDraftView;
  preparation:PreparationView;
  military:{locked:boolean;action:{type:string;targetPlayerId?:PlayerId|undefined;energyCost:number;status:string}|null};
  accusation?:OwnAccusationView;
  strategistIntervention?:OwnStrategistInterventionView;
  /** constructedTiers: Force only. Categories of the cards built when it was gathered, never their names. */
  intelNotebook?:Array<{attemptId:string;round:number;targetPlayerId:PlayerId;type:string;displayedValue:number|RoleId|ArmyId;constructedTiers?:readonly CardTier[]}>;
}
export type MarketPowerKind = "STRATEGIST_PLAN_MARKET" | "SABOTEUR_MARKET_CARD" | "SABOTEUR_MARKET_PLAYER";
export type MarketPowerTarget = { kind:"CARD";cardInstanceId:string;name:string|null } | { kind:"PLAYER";targetPlayerId:PlayerId };
export interface MarketPowerResult {
  id:string;round:number;status:"APPLIED"|"NO_EFFECT";
  reason:"PURCHASE"|"PRICE_FLOOR"|"CARD_BOUGHT_BY_OTHER"|"OTHER_CARD_BOUGHT"|"MARKET_PASSED"|"TARGET_PASSED"|"ROUND_CLOSED";
  /** Only for the owner's own Strategist purchase, never an opponent's price. */
  coinsSaved?:number;
}
export interface MarketPowerHistoryEntry { id:string;kind:MarketPowerKind;round:number;target:MarketPowerTarget;result:MarketPowerResult|null }
export interface OwnMarketPowersView {
  strategist?:{chargesRemaining:number|null;usedThisRound:boolean|null;plannedCardInstanceId:string|null;programmingStatus:MarketPowerProgrammingStatus};
  saboteur?:{
    tokensRemaining:number|null;marketUses:number|null;marketUsedThisRound:boolean|null;anySabotageUsedThisRound:boolean|null;programmingStatus:MarketPowerProgrammingStatus;
    activeCardTargets:Array<{cardInstanceId:string}>;
    playerTargets:Array<{targetPlayerId:PlayerId;round:number;consumed:boolean}>;
  };
  /** Known activations this round, plus unresolved activations from earlier rounds. */
  programming:Array<MarketPowerHistoryEntry & {status:"PROGRAMMED"|"APPLIED"|"NO_EFFECT"}>;
  /** Empty UNAVAILABLE/PARTIAL is never proof that no past power was used. */
  history:{availability:"AVAILABLE"|"PARTIAL"|"UNAVAILABLE";entries:MarketPowerHistoryEntry[]};
}
export type MarketPowerProgrammingStatus="NOT_USED"|"PROGRAMMED"|"APPLIED"|"NO_EFFECT"|"UNAVAILABLE";
export interface TruthStatusView { submitted:boolean; }
/** Added power of an army: the card PM of its members. Tied armies all receive the bonus. */
export interface ArmyResultView { armyId:ArmyId; power:number; bonusPM:number }
export interface FinalRankingView { rank:number; playerId:PlayerId; totalPM:number }
export interface DebriefPlayerView { playerId:PlayerId; armyId:ArmyId; roleId:RoleId; score:{cardsPM:number;missionsPM:number;rolePM:number;truthPM:number;combatPM?:number;armyPM?:number;totalPM:number}; missionIds:MissionId[]; missions?:MissionView[] }
/** One shared date per step (per turn at the Market), identical for every player. */
export interface DecisionDeadlineView { decisionDeadline?:{phase:"MISSION_DRAFT"|"PREPARATION"|"MARKET"|"MILITARY_PROGRAMMING"|"ACCUSATION_WINDOW"|"TRUTH_PHASE";round:number;expiresAt:string}; }
export interface GameView extends DecisionDeadlineView { /** Rounds without an accusation step. */ withoutAccusations?:true; /** The strongest army earns a final bonus. */ armyBonus?:true; /** Costs and rewards of the list approved on 2026-12-30. */ rebalanced?:true; armies?:ArmyResultView[]; generalOrder?:{round:number;order:GeneralOrder}|null; gameId:GameId; gameVersion:number; round:number; phase:GamePhase; players:PublicPlayerView[]; own:OwnPrivateView|null; truth?:TruthStatusView; ranking?:FinalRankingView[]; debrief?:DebriefPlayerView[]; market?:MarketView; ownStacks?:OwnStackView[]; }

export type CardTier = "COMPONENT" | "WEAPON" | "HEAVY_WEAPON" | "FORBIDDEN_ARSENAL";
/** Canonical type-only structure; no runtime catalogue dependency. */
export type MarketRecipeView = Recipe & {distinctActiveCards:true;universalMatches:readonly ArmyId[]};
export interface MarketCardView {
  instanceId:string; definitionId:string; name:string; tier:CardTier; families:string[]; cost:number; pm:number;
  /** Absent: unavailable/old view. Null: authoritative no prerequisites.
   * Only supplied for visible Market cards, not own constructed stacks. */
  recipe?:MarketRecipeView|null;
}
export interface MarketRowView { tier:CardTier; locked:boolean; slots:(MarketCardView|null)[]; }
export interface OwnStackView { id:string; activeCard:MarketCardView; consumedCardCount:number; totalPM:number; sabotaged:boolean; }
/** Public: everybody sees who has already played at the market, and who comes next. */
export interface MarketTurnView { playerId:PlayerId; state:"BUILT"|"PASSED"|"ACTIVE"|"WAITING" }
/** Public: who bought, when, and only the category. The slot emptied in front of everybody. */
export interface MarketPurchaseView { round:number; playerId:PlayerId; tier:CardTier }
export interface MarketView { /** Oldest first. Absent on games started before it was recorded. */ purchases?:MarketPurchaseView[]; rows:MarketRowView[]; activePlayerId:PlayerId|null; /** In order. Absent outside the market and on older servers. */ turns?:MarketTurnView[]; }


// M3.1 authoritative command envelope. Payload remains discriminated and transport-safe.
export type ClientCommand =
  | {type:"SELECT_MISSIONS";payload:{missionIds:MissionId[]}}
  | {type:"INTEL_OFFICER_REPLACE_MISSION";payload:{currentMissionId:MissionId;replacementMissionId:MissionId}}
  | {type:"STRATEGIST_PLAN_MARKET";payload:{cardInstanceId:string}}
  | {type:"SABOTEUR_MARKET_CARD";payload:{cardInstanceId:string}}
  | {type:"SABOTEUR_MARKET_PLAYER";payload:{targetPlayerId:PlayerId}}
  | {type:"SPY_COUNTER_INTEL";payload:{targetPlayerId:PlayerId}}
  | {type:"DOUBLE_AGENT_COVER";payload:{intelType:"ARMY"|"ROLE";value?:ArmyId|RoleId}}
  | {type:"DOUBLE_AGENT_DISINFORMATION";payload:{targetPlayerId:PlayerId;intelType:"ARMY"|"ROLE";value?:ArmyId|RoleId}}
  | {type:"SPY_CLANDESTINE_INTEL";payload:{targetPlayerId:PlayerId;intelType:"FORCE"|"ROLE"|"ARMY"}}
  | {type:"GENERAL_ORDER";payload:{order:"ATTACK"|"DEFENSE"|"INTEL"|"EXERCISE"}}
  | {type:"DIPLOMAT_PROTECT";payload:{targetPlayerId:PlayerId}}
  | {type:"SABOTEUR_MILITARY";payload:{targetPlayerId:PlayerId}}
  | {type:"REPAIR_SABOTAGE";payload:{stackId:string}}
  | {type:"PASS_PREPARATION";payload:{}}
  | {type:"PURCHASE_MARKET";payload:{tier:CardTier;slotIndex:number;prerequisiteStackIds:string[];mechanicBypassRequirementIndex?:number}}
  | {type:"PASS_MARKET";payload:{}}
  | {type:"PROGRAM_MILITARY";payload:{actionType:string;targetPlayerId?:PlayerId}}
  | {type:"SOLDIER_BOOSTED_ATTACK";payload:{targetPlayerId:PlayerId}}
  | {type:"SUBMIT_ACCUSATION";payload:{targetPlayerId:PlayerId;accusationType:"ARMY"|"ROLE"|"BOTH";armyId?:ArmyId;roleId?:RoleId}}
  | {type:"PASS_ACCUSATION";payload:{}}
  | {type:"STRATEGIST_INTERVENE";payload:{attackerId:PlayerId}}
  | {type:"STRATEGIST_PASS";payload:{}}
  | {type:"SUBMIT_TRUTH";payload:{guesses:Array<{targetPlayerId:PlayerId;armyId:ArmyId;roleId:RoleId}>}};
export interface CommandEnvelope { commandId:CommandId; gameId:GameId; playerId:PlayerId; expectedGameVersion:number; command:ClientCommand }
export type CommandErrorCode =
  | "GAME_NOT_FOUND"|"PLAYER_NOT_IN_GAME"|"VERSION_CONFLICT"|"DUPLICATE_COMMAND"
  | "INVALID_COMMAND"|"DOMAIN_REJECTED"|"UNAUTHORIZED";
export type CommandResult =
  | {ok:true;commandId:CommandId;gameVersion:number;view:GameView;duplicate?:boolean}
  | {ok:false;commandId:CommandId;code:CommandErrorCode;message:string;gameVersion?:number;view?:GameView};
export type ServerMessage =
  | {type:"GAME_VIEW";gameId:GameId;gameVersion:number;view:GameView}
  | {type:"COMMAND_RESULT";result:CommandResult}
  | {type:"RESYNC_REQUIRED";gameId:GameId;gameVersion:number;view:GameView};

