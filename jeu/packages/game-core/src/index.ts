import type { ArmyId, ArmyResultView, GameId, GamePhase, GameView, MissionId, OwnRoundResultView, PlayerId, RoleId } from "../../protocol/src/index";
import { PLAYER_COUNTS, collectiveGoals, REBALANCED, rebalancedTruthPm, militaryCost, missionRule, ARMIES, DEFAULT_SETTINGS, STRONGEST_ARMY_PM, MISSIONS_V1, RULESET_VERSION, PERSONAL_COVER_RULESET_VERSION, SERVER_IDENTITIES_RULESET_VERSION, PUBLIC_GENERAL_RULESET_VERSION, PRIVATE_SABOTAGE_RULESET_VERSION, usesPrivateSabotage, usesPublicGeneralOrder, usesGeneratedCover, usesGeneratedDisinformation, type RulesetVersion, SOLDIER_ROLE, SPECIAL_ROLES, MARKET_SLOTS_BY_ROUND, MILITARY_ACTIONS, truthPm, generalRolePm, type MissionDefinition, type CardDefinition, type CardTier, type Requirement } from "../../game-data/src/index";

import type {MarketRecipeView} from "../../protocol/src/index";
import type {DeadlineStateV1} from "./deadline-state";
import {recordMarketActivation,observeMarketPurchase,observeMarketPass,observeMarketRoundChange,projectOwnMarketPowers,marketPowerCardTarget,type MarketPowerHistory} from "./market-power-history";
import {admissibleMissionOffer,isDistinctMissionPair,missionPairError} from "./mission-offers";
export interface PrivateScore { cardsPM:number; missionsPM:number; rolePM:number; truthPM:number; /** Won attacks. Only in rebalanced games. */ combatPM?:number; /** Only in games with the army bonus, once scored. */ armyPM?:number; totalPM:number }
const isArmyValue=(value:unknown):value is ArmyId=>typeof value==="string"&&(ARMIES as readonly string[]).includes(value);
const isRoleValue=(value:unknown):value is RoleId=>typeof value==="string"&&(value===SOLDIER_ROLE||(SPECIAL_ROLES as readonly string[]).includes(value));
const isFalseIdentityDomain=(type:unknown,value:unknown)=>type==="ARMY"?isArmyValue(value):type==="ROLE"&&isRoleValue(value);
export interface Resources { coins:number; energy:number; committedEnergy:number; combatCoinDeltaThisRound:number }
export interface SecretIdentity { armyId:ArmyId; roleId:RoleId }
export interface MissionProgress {
  combatWins:number; combatLosses:number; attackWins:number; defenseWins:number; combatParticipations:number;
  receivedIntel:number; receivedIntelTypes:IntelType[]; intelAttempts:number;
  successfulAccusations:number; successfulCombinedAccusations:number;
  exercisesResolved:number; builtTiers:CardTier[]; heavyBuilt:number;
  chainProductionCompleted:boolean;
}
export interface MissionState { missionId:MissionId; completed:boolean; rewarded:boolean }
export interface MissionDraftState { offeredMissionIds:MissionId[]; selectedMissionIds:MissionId[]; locked:boolean; replacementUsed:boolean;
  /** Private internal one-shot timeout event. Never part of GameView. */
  timeoutSelection?:{id:string;windowId:string;draw:number};
}
export interface PreparationState { ready:boolean }
export interface RoleRuntimeState {
  soldierAttackBoostCharges:number; soldierBoostUsedThisRound:boolean;
  diplomatProtectionCharges:number; diplomatProtectedPlayerId?:PlayerId|undefined; diplomatIntelCoinGranted:boolean;
  // Per-game evidence: false is initialized only for a new game/player.
  // Absent in older snapshots means UNKNOWN, never "no allied attack".
  diplomatAttackedByAlly?:boolean;
  mechanicComponentDiscountsRemaining:number; mechanicBypassCharges:number;
  saboteurTokens:number; saboteurUsedThisRound:boolean;
  /** Accepted personal intent only; never the chosen stack or its repair state. */
  saboteurMilitaryDecision?:{round:number;targetPlayerId:PlayerId}|undefined;
  generalCommandPoints:number; generalOrderThisRound?:GeneralOrderType|undefined; generalCommandAwardedThisRound:boolean; saboteurChangedWin:boolean; strategistChangedWin:boolean;
}
export interface IntelRoleState {
  spyCounterIntelCharges:number; spyUsedThisRound:boolean; spyProtectedPlayerId?:PlayerId|undefined; spyProtectionConsumed:boolean;
  doubleAgentCoverCharges:number; doubleAgentCoverUsedThisRound:boolean; coverType?:"ARMY"|"ROLE"|undefined; coverValue?:ArmyId|RoleId|undefined; coverConsumed:boolean;
  doubleAgentDisinformationCharges:number; doubleAgentDisinformationUsed:boolean; disinformationTargetPlayerId?:PlayerId|undefined; disinformationType?:"ARMY"|"ROLE"|undefined; disinformationValue?:ArmyId|RoleId|undefined; disinformationConsumed:boolean;
  spyClandestineCharges:number; spyClandestineTargetPlayerIds:PlayerId[]; spyClandestinePlanned?:{targetPlayerId:PlayerId;type:IntelType}|undefined;
}
export interface MarketRoleState { strategistCharges:number; strategistUsedThisRound:boolean; plannedCardInstanceId?:string|undefined; saboteurMarketUses:number; saboteurUsedThisRound:boolean }
export type MilitaryActionType = "ATTACK"|"DEFENSE"|"JAMMER"|"INTEL_FORCE"|"INTEL_ROLE"|"INTEL_ARMY"|"EXERCISE";
export interface MilitaryActionState { type:MilitaryActionType; targetPlayerId?:PlayerId|undefined; energyCost:number; status:"PROGRAMMED"|"REVEALED"|"CANCELLED" }
export interface MilitaryProgrammingState { action?:MilitaryActionState|undefined; locked:boolean }
export type AccusationType = "ARMY"|"ROLE"|"ARMY_AND_ROLE";
export interface AccusationState { id:string; round:number; accuserId:PlayerId; targetId:PlayerId; type:AccusationType; armyGuess?:ArmyId|undefined; roleGuess?:RoleId|undefined; fingerprint:string; status:"LOCKED"|"RESOLVED"; success?:boolean; coinDelta?:number; /** After the 0..max purse limits; absent on older records. */ coinsApplied?:number }
export interface AccusationWindowState { submitted:boolean; accusationId?:string }
export interface StrategistInterventionState { charges:number; respondedThisRound:boolean; cancelledAttackPlayerId?:PlayerId|undefined }
export type IntelType = "FORCE"|"ROLE"|"ARMY";
export type GeneralOrderType = "ATTACK"|"DEFENSE"|"INTEL"|"EXERCISE";
const GENERAL_ORDER_ACTIVE_PHASES:readonly GamePhase[]=["PREPARATION","MARKET","MILITARY_PROGRAMMING","MILITARY_REVEAL","ACCUSATION_WINDOW","INTEL_RESOLUTION","COMBAT_VALIDATION","COMBAT_SNAPSHOT","COMBAT_RESOLUTION","TRANSFER_RESOLUTION","DEFERRED_EFFECTS","ACCUSATION_RESOLUTION","ROUND_CLOSING","INTEL_DELIVERY","ROUND_END"];
export interface IntelAttempt { id:string; round:number; sourcePlayerId:PlayerId; targetPlayerId:PlayerId; type:IntelType; status:"PENDING"|"BLOCKED"|"RESOLVED"; serverValue?:number|RoleId|ArmyId; resolutionSource?:"TRUTH"|"DOUBLE_AGENT_COVER"|"DOUBLE_AGENT_DISINFORMATION" }
export interface IntelDelivery { attemptId:string; round:number; targetPlayerId:PlayerId; type:IntelType; displayedValue:number|RoleId|ArmyId; constructedTiers?:CardTier[] }
export interface IntelRuntimeState { attempts:IntelAttempt[]; pendingDeliveries:IntelDelivery[] }
export interface CardInstance { id:string; definitionId:string }
export interface SabotageState { sourcePlayerId:PlayerId; forceModifier:-2 }
export interface CardStack { id:string; ownerId:PlayerId; cardInstanceIds:string[]; activeCardInstanceId:string; totalPM:number; sabotage?:SabotageState|undefined }
export interface MarketSlot { index:number; cardInstanceId?:string }
export interface MarketRow { tier:CardTier; locked:boolean; deck:string[]; slots:MarketSlot[] }
export interface MarketCardSabotage { sourcePlayerId:PlayerId }
export interface PlayerMarketSabotage { sourcePlayerId:PlayerId; targetPlayerId:PlayerId; round:number; consumed:boolean }
export interface MarketState { rows:MarketRow[]; activePlayerIndex:number; passedPlayerIds:PlayerId[]; cardSabotages:Record<string,MarketCardSabotage>; playerSabotages:PlayerMarketSabotage[]; /** Absent until the first purchase, and on games started earlier. */ purchases?:MarketPurchase[] }
export interface MarketPurchase { round:number; playerId:PlayerId; tier:CardTier }
export interface CardRuntimeState { definitions:Record<string,CardDefinition>; instances:Record<string,CardInstance> }
export interface PlayerState {
  id:PlayerId; displayName:string; isConnected:boolean; constructedCardCount:number;
  resources:Resources; stacks:CardStack[];
  private:{ identity:SecretIdentity|null; score:PrivateScore; missions:MissionState[]; missionProgress:MissionProgress; missionDraft:MissionDraftState; preparation:PreparationState; role:RoleRuntimeState; intelRole:IntelRoleState; marketRole:MarketRoleState; marketPowerHistory?:MarketPowerHistory; military:MilitaryProgrammingState; accusation:AccusationWindowState; strategistIntervention:StrategistInterventionState; intelNotebook:IntelDelivery[]; roundReports?:RoundReport[] };
}
/** This player's own combat outcomes, kept because combat state is replaced each round. */
export interface RoundReport { round:number; combats:Array<{side:"ATTACKER"|"DEFENDER";opponentId:PlayerId;result:"WIN"|"LOSS"|"DRAW"}>; coins:number; pm?:number; cancelledAttackTargetId?:PlayerId; action?:{type:string;targetPlayerId?:PlayerId;energy?:number;coins?:number} }
export interface TruthGuess { targetPlayerId:PlayerId; armyId:ArmyId; roleId:RoleId }
export interface TruthSubmission { playerId:PlayerId; guesses:TruthGuess[]; locked:boolean; timedOut:boolean }
export interface TruthEvaluation { playerId:PlayerId; rawScore:number; truthPM:number; correctArmies:number; correctRoles:number; exactBoth:number }
export interface FinalRankingEntry { rank:number; playerId:PlayerId; totalPM:number }
export interface DebriefPlayer { playerId:PlayerId; armyId:ArmyId; roleId:RoleId; score:PrivateScore; missions:MissionState[]; stacks:CardStack[] }
export interface TruthRuntimeState { submissions:Record<PlayerId,TruthSubmission>; evaluations:Record<PlayerId,TruthEvaluation>; ranking:FinalRankingEntry[]; armies?:ArmyResultView[]; debrief?:DebriefPlayer[] }
// Server-only cumulative evidence. For incomplete legacy history, the count is
// a proven lower bound, never an assertion that earlier rounds had no combats.
export interface CombatHistory { resolvedCombats:number; complete:boolean }
export interface GameState { id:GameId; version:number; rulesetVersion:RulesetVersion; phase:GamePhase; round:number; players:Record<PlayerId,PlayerState>; priorityOrder:PlayerId[]; processedCommands:string[]; market:MarketState; cards:CardRuntimeState; accusations:AccusationState[]; intel:IntelRuntimeState; combat?:CombatRuntimeState; combatHistory?:CombatHistory; truth:TruthRuntimeState; deadlines?:DeadlineStateV1; /** Seats played by the server, for trials. Absent: people only. */ autoPlayerIds?:PlayerId[]; /** Decided on 2026-12-30: rounds have no accusation step. Fixed at creation; absent on earlier games, which keep it. */ withoutAccusations?:true; /** Decided on 2026-12-30: the strongest army earns a final bonus. Fixed at creation; absent on earlier games. */ armyBonus?:true; /** Costs, rewards and thresholds of the list approved on 2026-12-30. Fixed at creation. */ rebalanced?:true; }
export type RandomSource = () => number;
const emptyScore=():PrivateScore=>({cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0});
const emptyDraft=():MissionDraftState=>({offeredMissionIds:[],selectedMissionIds:[],locked:false,replacementUsed:false});
const bump=(game:GameState,patch:Partial<GameState>):GameState=>({...game,...patch,version:game.version+1});
const shuffle=<T>(values:readonly T[],random:RandomSource):T[]=>{const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j]!,a[i]!];}return a;};
/** Missions that ask for accusations cannot be won without that step. */
const ACCUSATION_MISSIONS:ReadonlySet<string>=new Set(["M_INTEL_03","M_INTEL_04"]);
const missionsOf=(game:GameState):readonly MissionDefinition[]=>game.withoutAccusations?MISSIONS_V1.filter(m=>!ACCUSATION_MISSIONS.has(m.id)):MISSIONS_V1;
const missionById=(id:MissionId,rebalanced=false,players=9):MissionDefinition=>{const m=missionRule(id,rebalanced,players);if(!m)throw new Error("UNKNOWN_MISSION");return m;};
const playerOrThrow=(game:GameState,id:PlayerId)=>{const p=game.players[id];if(!p)throw new Error("PLAYER_NOT_IN_GAME");return p;};
const preparationPlayerOrThrow=(game:GameState,id:PlayerId)=>{
  const p=playerOrThrow(game,id);
  if(p.private.preparation.ready)throw new Error("PREPARATION_ALREADY_COMPLETED");
  return p;
};
const replacePlayer=(game:GameState,p:PlayerState)=>bump(game,{players:{...game.players,[p.id]:p}});

export function createGame(id:GameId,rulesetVersion:RulesetVersion=PRIVATE_SABOTAGE_RULESET_VERSION):GameState { return {id,version:0,rulesetVersion,phase:"LOBBY",round:0,players:{},priorityOrder:[],processedCommands:[],market:{rows:[],activePlayerIndex:0,passedPlayerIds:[],cardSabotages:{},playerSabotages:[]},cards:{definitions:{},instances:{}},accusations:[],intel:{attempts:[],pendingDeliveries:[]},combat:{combats:[],transferIntents:[]},combatHistory:{resolvedCombats:0,complete:true},truth:{submissions:{},evaluations:{},ranking:[]}}; }
export function addPlayer(game:GameState,player:{id:PlayerId;displayName:string}):GameState {
  if(game.phase!=="LOBBY")throw new Error("INVALID_PHASE"); if(game.players[player.id])throw new Error("PLAYER_ALREADY_EXISTS"); if(Object.keys(game.players).length>=DEFAULT_SETTINGS.playerCount)throw new Error("LOBBY_FULL");
  const next:PlayerState={id:player.id,displayName:player.displayName,isConnected:true,constructedCardCount:0,resources:{coins:DEFAULT_SETTINGS.initialCoins,energy:DEFAULT_SETTINGS.initialEnergy,committedEnergy:0,combatCoinDeltaThisRound:0},stacks:[],private:{identity:null,score:emptyScore(),missions:[],missionProgress:{combatWins:0,combatLosses:0,attackWins:0,defenseWins:0,combatParticipations:0,receivedIntel:0,receivedIntelTypes:[],intelAttempts:0,successfulAccusations:0,successfulCombinedAccusations:0,exercisesResolved:0,builtTiers:[],heavyBuilt:0,chainProductionCompleted:false},missionDraft:emptyDraft(),preparation:{ready:false},role:{soldierAttackBoostCharges:1,soldierBoostUsedThisRound:false,diplomatProtectionCharges:1,diplomatIntelCoinGranted:false,diplomatAttackedByAlly:false,mechanicComponentDiscountsRemaining:2,mechanicBypassCharges:1,saboteurTokens:3,saboteurUsedThisRound:false,generalCommandPoints:0,generalCommandAwardedThisRound:false,saboteurChangedWin:false,strategistChangedWin:false},intelRole:{spyCounterIntelCharges:1,spyUsedThisRound:false,spyProtectionConsumed:false,spyClandestineCharges:2,spyClandestineTargetPlayerIds:[],doubleAgentCoverCharges:2,doubleAgentCoverUsedThisRound:false,coverConsumed:false,doubleAgentDisinformationCharges:1,doubleAgentDisinformationUsed:false,disinformationConsumed:false},marketRole:{strategistCharges:3,strategistUsedThisRound:false,saboteurMarketUses:0,saboteurUsedThisRound:false},military:{locked:false},accusation:{submitted:false},strategistIntervention:{charges:1,respondedThisRound:false},intelNotebook:[]}};
  const initialized={...next,private:{...next.private,marketPowerHistory:{schemaVersion:1 as const,complete:true,entries:[]}}};
  return bump(game,{players:{...game.players,[player.id]:initialized},priorityOrder:[...game.priorityOrder,player.id]});
}
export function setPlayerConnection(game:GameState,playerId:PlayerId,isConnected:boolean):GameState {
  const p=playerOrThrow(game,playerId);if(p.isConnected===isConnected)return game;
  return replacePlayer(game,{...p,isConnected});
}
export function startGame(game:GameState,random:RandomSource=Math.random):GameState {
  if(game.phase!=="LOBBY")throw new Error("INVALID_PHASE"); const ids=Object.keys(game.players); if(!(game.rebalanced?PLAYER_COUNTS as readonly number[]:[DEFAULT_SETTINGS.playerCount]).includes(ids.length))throw new Error("INVALID_PLAYER_COUNT");
  const armies=shuffle(ARMIES.flatMap(a=>Array<ArmyId>(ids.length/3).fill(a)),random); const specials=shuffle(SPECIAL_ROLES,random).slice(0,ids.length*2/3); const roles=shuffle([...specials,...Array<RoleId>(ids.length/3).fill(SOLDIER_ROLE)],random); const players={...game.players};
  ids.forEach((id,i)=>{const p=players[id]!;players[id]={...p,private:{...p.private,identity:{armyId:armies[i]!,roleId:roles[i]!},...(game.rebalanced?{intelRole:{...p.private.intelRole,doubleAgentCoverCharges:REBALANCED.doubleAgentCovers}}:{})}};});
  return bump(game,{phase:"SECRET_BRIEFING",players,priorityOrder:shuffle(ids,random)});
}

/** Generates private mission offers. Standard players receive 3; Intel Officer receives 4. */
export function dealMissionDrafts(game:GameState,random:RandomSource=Math.random):GameState {
  if(game.phase!=="SECRET_BRIEFING")throw new Error("INVALID_PHASE");
  const players={...game.players};
  for(const id of Object.keys(players)){
    const p=players[id]!; const role=p.private.identity?.roleId; if(!role)throw new Error("IDENTITY_NOT_ASSIGNED");
    const count=role==="INTEL_OFFICER"?4:3;
    const offered=admissibleMissionOffer(shuffle(missionsOf(game),random),count,random);
    players[id]={...p,private:{...p.private,missionDraft:{offeredMissionIds:offered,selectedMissionIds:[],locked:false,replacementUsed:false}}};
  }
  return bump(game,{phase:"MISSION_DRAFT",players});
}

export function selectMissionDraft(game:GameState,playerId:PlayerId,missionIds:MissionId[]):GameState {
  if(game.phase!=="MISSION_DRAFT")throw new Error("INVALID_PHASE"); if(!isDistinctMissionPair(missionIds))throw new Error("MUST_SELECT_TWO_MISSIONS");
  const p=playerOrThrow(game,playerId); if(p.private.missionDraft.locked)throw new Error("MISSION_DRAFT_ALREADY_LOCKED");
  const pairError=missionPairError(p.private.missionDraft.offeredMissionIds,missionIds,MISSIONS_V1);if(pairError)throw new Error(pairError);
  const draft={...p.private.missionDraft,selectedMissionIds:[...missionIds],locked:true};
  const missions=missionIds.map(missionId=>({missionId,completed:false,rewarded:false}));
  const next={...p,private:{...p.private,missionDraft:draft,missions}};
  let g=replacePlayer(game,next);
  if(Object.values(g.players).every(x=>x.private.missionDraft.locked))g=bump(g,{phase:"ROUND_START"});
  return g;
}

/** Market order: drawn once, then the first player goes last at each new round. */
const rotatedOrder=(order:PlayerId[],round:number):PlayerId[]=>round>1?[...order.slice(1),...order.slice(0,1)]:order;
export function beginRound(game:GameState):GameState {
  if(game.phase!=="ROUND_START")throw new Error("INVALID_PHASE"); const round=game.round+1; if(round>DEFAULT_SETTINGS.rounds)throw new Error("ROUND_LIMIT_REACHED");
  const players=Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,{...p,resources:{...p.resources,coins:Math.min(DEFAULT_SETTINGS.maxCoins,p.resources.coins+DEFAULT_SETTINGS.roundCoinIncome),energy:Math.min(DEFAULT_SETTINGS.maxEnergy,p.resources.energy+DEFAULT_SETTINGS.roundEnergyIncome),committedEnergy:0,combatCoinDeltaThisRound:0},private:{...p.private,preparation:{ready:false},role:{...p.private.role,soldierBoostUsedThisRound:false,diplomatProtectedPlayerId:undefined,saboteurUsedThisRound:false,saboteurMilitaryDecision:undefined,generalOrderThisRound:undefined,generalCommandAwardedThisRound:false},intelRole:{...p.private.intelRole,spyUsedThisRound:false,spyProtectedPlayerId:undefined,spyProtectionConsumed:false,spyClandestinePlanned:undefined,doubleAgentCoverUsedThisRound:false,coverType:undefined,coverValue:undefined,coverConsumed:false,disinformationTargetPlayerId:undefined,disinformationType:undefined,disinformationValue:undefined,disinformationConsumed:false},marketRole:{...p.private.marketRole,strategistUsedThisRound:false,plannedCardInstanceId:undefined,saboteurUsedThisRound:false},military:{locked:false,action:undefined},accusation:{submitted:false},strategistIntervention:{...p.private.strategistIntervention,respondedThisRound:false,cancelledAttackPlayerId:undefined}}}]));
  const shape=MARKET_SLOTS_BY_ROUND(round); const rows=game.market.rows.map(r=>fillRow(game,r,shape[r.tier]));
  const opened=observeMarketRoundChange(game,bump(game,{phase:"PREPARATION",round,players,priorityOrder:rotatedOrder(game.priorityOrder,round),market:{...game.market,rows,activePlayerIndex:0,passedPlayerIds:[],playerSabotages:game.market.playerSabotages.filter(x=>!x.consumed&&x.round>=round)}}));
  if(!game.rebalanced)return opened;
  // Nobody waits for a step without any choice.
  const idle=Object.fromEntries(Object.entries(opened.players).map(([id,p])=>[id,nothingToPrepare(p)?{...p,private:{...p.private,preparation:{ready:true}}}:p]));
  return Object.values(idle).every(p=>p.private.preparation.ready)?enterMarket({...opened,players:idle}):{...opened,players:idle};
}

/** True when Preparation offers this player no choice at all: no power left, nothing to repair. */
export function nothingToPrepare(p:PlayerState):boolean {
  const {role,intelRole,marketRole,missionDraft,missions,identity}=p.private;
  if(p.resources.coins>=1&&p.stacks.some(s=>s.sabotage))return false;
  switch(identity?.roleId){
    case "SOLDIER":case "MECHANIC":return true;
    case "DIPLOMAT":return role.diplomatProtectionCharges<=0;
    case "SPY":return intelRole.spyCounterIntelCharges<=0&&intelRole.spyClandestineCharges<=0;
    case "DOUBLE_AGENT":return intelRole.doubleAgentCoverCharges<=0&&(intelRole.doubleAgentDisinformationCharges<=0||intelRole.doubleAgentDisinformationUsed);
    case "STRATEGIST":return marketRole.strategistCharges<=0;
    case "SABOTEUR":return role.saboteurTokens<=0;
    case "INTEL_OFFICER":return missionDraft.replacementUsed||missions.every(m=>m.completed);
    default:return false;
  }
}

/** Intel Officer: once per game, during Preparation, replace one uncompleted kept mission with a compatible mission. */
export function intelOfficerReplaceMission(game:GameState,playerId:PlayerId,currentMissionId:MissionId,replacementMissionId:MissionId):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId); if(p.private.identity?.roleId!=="INTEL_OFFICER")throw new Error("ROLE_NOT_ALLOWED"); if(p.private.missionDraft.replacementUsed)throw new Error("ABILITY_ALREADY_USED");
  const current=p.private.missions.find(m=>m.missionId===currentMissionId); if(!current)throw new Error("MISSION_NOT_OWNED"); if(current.completed)throw new Error("MISSION_ALREADY_COMPLETED"); if(!missionsOf(game).some(m=>m.id===replacementMissionId))throw new Error("UNKNOWN_MISSION"); if(p.private.missions.some(m=>m.missionId===replacementMissionId))throw new Error("MISSION_ALREADY_OWNED");
  const other=p.private.missions.find(m=>m.missionId!==currentMissionId); const replacement=missionById(replacementMissionId); if(other&&missionById(other.missionId).scope==="COLLECTIVE"&&replacement.scope==="COLLECTIVE")throw new Error("MAX_ONE_COLLECTIVE_MISSION");
  const missions=p.private.missions.map(m=>m.missionId===currentMissionId?{missionId:replacementMissionId,completed:false,rewarded:false}:m);
  return replacePlayer(game,{...p,private:{...p.private,missions,missionDraft:{...p.private.missionDraft,replacementUsed:true}}});
}


function visibleMarketCard(game:GameState,instanceId:string):boolean { return game.market.rows.some(r=>!r.locked&&r.slots.some(s=>s.cardInstanceId===instanceId)); }
export function strategistPlanMarket(game:GameState,playerId:PlayerId,cardInstanceId:string):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId); const m=p.private.marketRole;
  if(p.private.identity?.roleId!=="STRATEGIST")throw new Error("ROLE_NOT_ALLOWED"); if(m.strategistCharges<=0)throw new Error("NO_CHARGES"); if(m.strategistUsedThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND"); if(!visibleMarketCard(game,cardInstanceId))throw new Error("CARD_NOT_VISIBLE");
  const next=replacePlayer(game,{...p,private:{...p.private,marketRole:{...m,strategistCharges:m.strategistCharges-1,strategistUsedThisRound:true,plannedCardInstanceId:cardInstanceId}}});
  return recordMarketActivation(game,next,playerId,"STRATEGIST_PLAN_MARKET",marketPowerCardTarget(game,cardInstanceId));
}
export function saboteurMarketCard(game:GameState,playerId:PlayerId,cardInstanceId:string):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId),m=p.private.marketRole; if(p.private.identity?.roleId!=="SABOTEUR")throw new Error("ROLE_NOT_ALLOWED"); if(m.saboteurMarketUses>=2)throw new Error("MARKET_SABOTAGE_LIMIT"); if(p.private.role.saboteurTokens<=0)throw new Error("NO_CHARGES"); if(p.private.role.saboteurUsedThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND"); if(!visibleMarketCard(game,cardInstanceId))throw new Error("CARD_NOT_VISIBLE"); if(game.market.cardSabotages[cardInstanceId]?.sourcePlayerId===playerId)throw new Error("CARD_ALREADY_SABOTAGED_BY_PLAYER");
  const np={...p,private:{...p.private,role:{...p.private.role,saboteurTokens:p.private.role.saboteurTokens-1,saboteurUsedThisRound:true},marketRole:{...m,saboteurMarketUses:m.saboteurMarketUses+1,saboteurUsedThisRound:true}}};
  const next=bump(game,{players:{...game.players,[playerId]:np},market:{...game.market,cardSabotages:{...game.market.cardSabotages,[cardInstanceId]:{sourcePlayerId:playerId}}}});
  return recordMarketActivation(game,next,playerId,"SABOTEUR_MARKET_CARD",marketPowerCardTarget(game,cardInstanceId));
}
export function saboteurMarketPlayer(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId),m=p.private.marketRole; playerOrThrow(game,targetPlayerId); if(targetPlayerId===playerId)throw new Error("INVALID_TARGET"); if(p.private.identity?.roleId!=="SABOTEUR")throw new Error("ROLE_NOT_ALLOWED"); if(m.saboteurMarketUses>=2)throw new Error("MARKET_SABOTAGE_LIMIT"); if(p.private.role.saboteurTokens<=0)throw new Error("NO_CHARGES"); if(p.private.role.saboteurUsedThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND");
  const np={...p,private:{...p.private,role:{...p.private.role,saboteurTokens:p.private.role.saboteurTokens-1,saboteurUsedThisRound:true},marketRole:{...m,saboteurMarketUses:m.saboteurMarketUses+1,saboteurUsedThisRound:true}}};
  const next=bump(game,{players:{...game.players,[playerId]:np},market:{...game.market,playerSabotages:[...game.market.playerSabotages,{sourcePlayerId:playerId,targetPlayerId,round:game.round,consumed:false}]}});
  return recordMarketActivation(game,next,playerId,"SABOTEUR_MARKET_PLAYER",{kind:"PLAYER",targetPlayerId});
}

export function spyPrepareCounterIntel(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId); playerOrThrow(game,targetPlayerId); const r=p.private.intelRole;
  if(p.private.identity?.roleId!=="SPY")throw new Error("ROLE_NOT_ALLOWED"); if(r.spyCounterIntelCharges<=0)throw new Error("NO_CHARGES"); if(r.spyUsedThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND");
  return replacePlayer(game,{...p,private:{...p.private,intelRole:{...r,spyCounterIntelCharges:r.spyCounterIntelCharges-1,spyUsedThisRound:true,spyProtectedPlayerId:targetPlayerId,spyProtectionConsumed:false}}});
}
export function generateFalseIdentity(type:"ARMY"|"ROLE",truth:ArmyId|RoleId,random:()=>number):ArmyId|RoleId {
  if(!isFalseIdentityDomain(type,truth))throw new Error("INVALID_COVER_VALUE");
  const admissible=(type==="ARMY"?ARMIES:[SOLDIER_ROLE,...SPECIAL_ROLES]).filter(v=>v!==truth);
  const draw=random();if(!Number.isFinite(draw)||draw<0||draw>=1)throw new Error("INVALID_RANDOM_DRAW");
  return admissible[Math.floor(draw*admissible.length)]!;
}
export function doubleAgentPrepareCover(game:GameState,playerId:PlayerId,type:"ARMY"|"ROLE",value?:ArmyId|RoleId,random:()=>number=()=>{throw new Error("COVER_RANDOM_SOURCE_REQUIRED");}):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId),r=p.private.intelRole,id=p.private.identity; if(id?.roleId!=="DOUBLE_AGENT")throw new Error("ROLE_NOT_ALLOWED"); if(r.doubleAgentCoverCharges<=0)throw new Error("NO_CHARGES"); if(r.doubleAgentCoverUsedThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND");
  if(usesGeneratedCover(game.rulesetVersion)){
    if(value!==undefined)throw new Error("COVER_CONTRACT_MISMATCH");
    value=generateFalseIdentity(type,type==="ARMY"?id.armyId:id.roleId,random);
  }else if(game.rulesetVersion!==RULESET_VERSION)throw new Error("UNSUPPORTED_RULESET");
  if(!isFalseIdentityDomain(type,value))throw new Error("INVALID_COVER_VALUE");
  if(type==="ARMY"){if(value===id.armyId)throw new Error("COVER_MUST_BE_FALSE");}else{if(value===id.roleId)throw new Error("COVER_MUST_BE_FALSE");}
  return replacePlayer(game,{...p,private:{...p.private,intelRole:{...r,doubleAgentCoverCharges:r.doubleAgentCoverCharges-1,doubleAgentCoverUsedThisRound:true,coverType:type,coverValue:value,coverConsumed:false}}});
}
export function doubleAgentPrepareDisinformation(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId,type:"ARMY"|"ROLE",value?:ArmyId|RoleId,random:()=>number=()=>{throw new Error("DISINFORMATION_RANDOM_SOURCE_REQUIRED");}):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId),r=p.private.intelRole; const target=playerOrThrow(game,targetPlayerId); if(p.private.identity?.roleId!=="DOUBLE_AGENT")throw new Error("ROLE_NOT_ALLOWED"); if(targetPlayerId===playerId)throw new Error("INVALID_TARGET"); if(r.doubleAgentDisinformationCharges<=0||r.doubleAgentDisinformationUsed)throw new Error("NO_CHARGES"); const tid=target.private.identity!;
  if(usesGeneratedDisinformation(game.rulesetVersion)){
    if(value!==undefined)throw new Error("DISINFORMATION_CONTRACT_MISMATCH");
    if(type!=="ARMY"&&type!=="ROLE")throw new Error("INVALID_DISINFORMATION_VALUE");
    value=generateFalseIdentity(type,type==="ARMY"?tid.armyId:tid.roleId,random);
  }else if(game.rulesetVersion===RULESET_VERSION||game.rulesetVersion===PERSONAL_COVER_RULESET_VERSION){
    if(!isFalseIdentityDomain(type,value))throw new Error("INVALID_DISINFORMATION_VALUE");
    if(type==="ARMY"){if(value===tid.armyId)throw new Error("DISINFORMATION_MUST_BE_FALSE");}else if(value===tid.roleId)throw new Error("DISINFORMATION_MUST_BE_FALSE");
  }else throw new Error("UNSUPPORTED_RULESET");
  return replacePlayer(game,{...p,private:{...p.private,intelRole:{...r,doubleAgentDisinformationCharges:r.doubleAgentDisinformationCharges-1,doubleAgentDisinformationUsed:true,disinformationTargetPlayerId:targetPlayerId,disinformationType:type,disinformationValue:value,disinformationConsumed:false}}});
}


// M2.8.1 â€” completed role contracts
export function spyPlanClandestineIntel(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId,type:IntelType):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE");
  const p=preparationPlayerOrThrow(game,playerId); playerOrThrow(game,targetPlayerId);
  if(p.private.identity?.roleId!=="SPY")throw new Error("ROLE_NOT_ALLOWED");
  const r=p.private.intelRole;
  if(r.spyClandestineCharges<=0)throw new Error("NO_CHARGES");
  if(r.spyClandestinePlanned)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND");
  if(targetPlayerId===playerId)throw new Error("INVALID_TARGET");
  if(r.spyClandestineTargetPlayerIds.includes(targetPlayerId))throw new Error("CLANDESTINE_TARGET_ALREADY_USED");
  return replacePlayer(game,{...p,private:{...p.private,intelRole:{...r,spyClandestineCharges:r.spyClandestineCharges-1,spyClandestineTargetPlayerIds:[...r.spyClandestineTargetPlayerIds,targetPlayerId],spyClandestinePlanned:{targetPlayerId,type}}}});
}
export function generalIssueOrder(game:GameState,playerId:PlayerId,order:GeneralOrderType):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE");
  const p=preparationPlayerOrThrow(game,playerId);
  if(p.private.identity?.roleId!=="GENERAL")throw new Error("ROLE_NOT_ALLOWED");
  if(p.private.role.generalOrderThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND");
  return replacePlayer(game,{...p,private:{...p.private,role:{...p.private.role,generalOrderThisRound:order}}});
}
export function generalRolePM(commandPoints:number):number { return Math.min(Math.floor(commandPoints/2),3); }
function militaryMatchesGeneralOrder(type:MilitaryActionType,order:GeneralOrderType):boolean {
  return order==="INTEL"?(type==="INTEL_FORCE"||type==="INTEL_ROLE"||type==="INTEL_ARMY"):type===order;
}
export function resolveGeneralOrders(game:GameState):GameState {
  if(game.phase!=="DEFERRED_EFFECTS")throw new Error("INVALID_PHASE");
  let players={...game.players};
  for(const general0 of Object.values(players)){
    const general=players[general0.id]!;
    const order=general.private.role.generalOrderThisRound;
    if(general.private.identity?.roleId!=="GENERAL"||!order||general.private.role.generalCommandAwardedThisRound)continue;
    const army=general.private.identity.armyId;
    const executed=Object.values(players).some(ally=>ally.id!==general.id&&ally.private.identity?.armyId===army&&!!ally.private.military.action&&ally.private.military.action.status==="REVEALED"&&militaryMatchesGeneralOrder(ally.private.military.action.type,order));
    if(executed)players[general.id]={...general,private:{...general.private,role:{...general.private.role,generalCommandPoints:general.private.role.generalCommandPoints+1,generalCommandAwardedThisRound:true}}};
  }
  return bump(game,{players});
}

// M2.8 â€” Role Engine (unambiguous V1 role effects)
export function diplomatProtectPlayer(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId); playerOrThrow(game,targetPlayerId); if(p.private.identity?.roleId!=="DIPLOMAT")throw new Error("ROLE_NOT_ALLOWED"); if(p.private.role.diplomatProtectionCharges<=0)throw new Error("NO_CHARGES");
  return replacePlayer(game,{...p,private:{...p.private,role:{...p.private.role,diplomatProtectionCharges:p.private.role.diplomatProtectionCharges-1,diplomatProtectedPlayerId:targetPlayerId}}});
}
export function saboteurMilitarySabotage(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId,random:RandomSource=Math.random):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId),target=playerOrThrow(game,targetPlayerId); if(p.private.identity?.roleId!=="SABOTEUR")throw new Error("ROLE_NOT_ALLOWED"); if(targetPlayerId===playerId)throw new Error("INVALID_TARGET"); if(p.private.role.saboteurTokens<=0)throw new Error("NO_CHARGES"); if(p.private.role.saboteurUsedThisRound)throw new Error("ABILITY_ALREADY_USED_THIS_ROUND");
  // Legacy games retain their original acceptance and charge contract. New games
  // commit the same private intent/charge/version regardless of hidden eligibility.
  const eligible=target.stacks.filter(st=>!st.sabotage);
  if(!eligible.length&&!usesPrivateSabotage(game.rulesetVersion))throw new Error("NO_ELIGIBLE_ACTIVE_CARD");
  const chosen=eligible.length?eligible[Math.floor(random()*eligible.length)]:undefined;
  const stacks=target.stacks.map(st=>st.id===chosen?.id?{...st,sabotage:{sourcePlayerId:playerId,forceModifier:-2 as const}}:st);
  const np={...p,private:{...p.private,role:{...p.private.role,saboteurTokens:p.private.role.saboteurTokens-1,saboteurUsedThisRound:true,saboteurMilitaryDecision:{round:game.round,targetPlayerId}}}}; return bump(game,{players:{...game.players,[playerId]:np,[targetPlayerId]:{...target,stacks}}});
}
export function repairSabotagedStack(game:GameState,playerId:PlayerId,stackId:string):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=preparationPlayerOrThrow(game,playerId),stack=p.stacks.find(x=>x.id===stackId); if(!stack?.sabotage)throw new Error("STACK_NOT_SABOTAGED"); if(p.resources.coins<1)throw new Error("INSUFFICIENT_COINS");
  return replacePlayer(game,{...p,resources:{...p.resources,coins:p.resources.coins-1},stacks:p.stacks.map(x=>x.id===stackId?{...x,sabotage:undefined}:x)});
}

/** Marks a player ready. Optional preparation powers are therefore passed. */
export function passPreparation(game:GameState,playerId:PlayerId):GameState {
  if(game.phase!=="PREPARATION")throw new Error("INVALID_PHASE"); const p=playerOrThrow(game,playerId); if(p.private.preparation.ready)throw new Error("ALREADY_READY");
  let g=replacePlayer(game,{...p,private:{...p.private,preparation:{ready:true}}}); if(Object.values(g.players).every(x=>x.private.preparation.ready))g=enterMarket(g); return g;
}

/** Timeout is equivalent to passing all remaining optional preparation actions. */
export function timeoutPreparation(game:GameState,playerId:PlayerId):GameState { return passPreparation(game,playerId); }

/** Compatibility shim for M2.1 callers. Draft can no longer be skipped. */
export function advanceSystemPhase(game:GameState):GameState {
  if(game.phase==="ROUND_START")return beginRound(game);
  throw new Error(game.phase==="SECRET_BRIEFING"?"MISSION_DRAFT_REQUIRES_DEAL":"PHASE_NOT_AUTOMATIC");
}

const missionViewOf=(game:GameState)=>(s:MissionState)=>{const d=missionById(s.missionId,!!game.rebalanced,Object.keys(game.players).length);return {id:d.id,name:d.name,difficulty:d.difficulty,scope:d.scope,pmReward:d.pmReward,completed:s.completed,description:d.description};};
const cardDef=(game:GameState,instanceId:string):CardDefinition=>{const i=game.cards.instances[instanceId];if(!i)throw new Error("UNKNOWN_CARD_INSTANCE");const d=game.cards.definitions[i.definitionId];if(!d)throw new Error("UNKNOWN_CARD_DEFINITION");return d;};
const activeDef=(game:GameState,stack:CardStack)=>cardDef(game,stack.activeCardInstanceId);
const familyMatches=(card:CardDefinition,family:string)=>card.families.includes(family as never)||card.families.includes("UNIVERSAL");

export function installCardCatalog(game:GameState,definitions:readonly CardDefinition[],decks:Record<CardTier,string[]>):GameState {
  if(game.phase!=="LOBBY"&&game.phase!=="SECRET_BRIEFING")throw new Error("CATALOG_INSTALL_TOO_LATE");
  const defs=Object.fromEntries(definitions.map(d=>[d.id,d])); const instances:Record<string,CardInstance>={}; const rows:MarketRow[]=[];
  for(const tier of ["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"] as CardTier[]){
    const ids=decks[tier]??[]; for(const iid of ids){const definitionId=iid.split("#")[0]!;if(!defs[definitionId])throw new Error("UNKNOWN_DECK_CARD_DEFINITION");instances[iid]={id:iid,definitionId};}
    rows.push({tier,locked:true,deck:[...ids],slots:[]});
  }
  return bump(game,{cards:{definitions:defs,instances},market:{rows,activePlayerIndex:0,passedPlayerIds:[],cardSabotages:{},playerSabotages:[]}});
}

/** Next card of a row. Rebalanced games avoid showing the same card twice while another one is left. */
function drawCard(game:GameState,deck:string[],slots:readonly {cardInstanceId?:string|undefined}[]):string|undefined {
  const shown=new Set(slots.flatMap(s=>s.cardInstanceId?[game.cards.instances[s.cardInstanceId]?.definitionId]:[]));
  const at=game.rebalanced?deck.findIndex(id=>!shown.has(game.cards.instances[id]?.definitionId)):0;
  return deck.splice(Math.max(0,at),1)[0];
}
function fillRow(game:GameState,row:MarketRow,count:number):MarketRow { const deck=[...row.deck],slots=[...row.slots]; while(slots.length<count){slots.push({index:slots.length});} for(let i=0;i<count;i++){if(!slots[i]!.cardInstanceId&&deck.length)slots[i]={index:i,cardInstanceId:drawCard(game,deck,slots)!};} return {...row,locked:count===0,deck,slots:count===0?[]:slots.slice(0,count)}; }
export function enterMarket(game:GameState):GameState {
  const shape=MARKET_SLOTS_BY_ROUND(game.round); const rows=game.market.rows.map(r=>fillRow(game,r,shape[r.tier]));
  // Preparation already charged these effects; consumption belongs to purchase.
  return bump(game,{phase:"MARKET",market:{...game.market,rows,activePlayerIndex:0,passedPlayerIds:[]}});
}
export function currentMarketPlayer(game:GameState):PlayerId|null { return game.phase==="MARKET"?(game.priorityOrder[game.market.activePlayerIndex]??null):null; }

function matchRequirement(game:GameState,stacks:CardStack[],req:Requirement):boolean {
  const defs=stacks.map(s=>activeDef(game,s));
  if(req.kind==="ACTIVE_CARD") return stacks.length===1 && (!req.tier||defs[0]!.tier===req.tier) && (!req.family||familyMatches(defs[0]!,req.family));
  if(req.kind==="SAME_FAMILY_WEAPONS") { if(stacks.length!==req.count||defs.some(d=>d.tier!=="WEAPON"))return false; return (["AIR","NAVAL","LAND"] as const).some(f=>defs.every(d=>familyMatches(d,f))); }
  if(req.kind==="EACH_ARMY_WEAPON") { if(stacks.length!==3||defs.some(d=>d.tier!=="WEAPON"))return false; const perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]; const fam=["AIR","NAVAL","LAND"] as const; return perms.some(p=>p.every((si,fi)=>familyMatches(defs[si]!,fam[fi]!))); }
  return false;
}
function recipeSatisfied(game:GameState,player:PlayerState,card:CardDefinition,stackIds:string[]):boolean {
  if(!card.recipe)return stackIds.length===0; const selected=stackIds.map(id=>{const x=player.stacks.find(s=>s.id===id);if(!x)throw new Error("STACK_NOT_OWNED");return x;}); if(new Set(stackIds).size!==stackIds.length)throw new Error("DUPLICATE_STACK");
  // Distinct stack IDs must not conceal reuse of a physical card, including
  // already consumed cards whose PM/alignment are preserved by the merge.
  const physicalIds=selected.flatMap(stack=>stack.cardInstanceIds);
  if(new Set(physicalIds).size!==physicalIds.length)throw new Error("DUPLICATE_CARD_INSTANCE");
  return card.recipe.branches.some(branch=>{
    // A grouped requirement consumes several piles; only individual ACTIVE_CARD
    // requirements have a one-to-one cardinality with the selected piles.
    if(branch.requirements.some(r=>r.kind!=="ACTIVE_CARD"))return branch.requirements.length===1&&matchRequirement(game,selected,branch.requirements[0]!);
    if(branch.requirements.length!==selected.length)return false;
    const used=new Set<number>(); const search=(ri:number):boolean=>{if(ri===branch.requirements.length)return true;for(let i=0;i<selected.length;i++){if(used.has(i))continue;if(matchRequirement(game,[selected[i]!],branch.requirements[ri]!)){used.add(i);if(search(ri+1))return true;used.delete(i);}}return false;};
    return search(0);
  });
}
function advanceMarketTurn(game:GameState):GameState { const next=game.market.activePlayerIndex+1; return bump(game,{market:{...game.market,activePlayerIndex:next},...(next>=game.priorityOrder.length?{phase:"MILITARY_PROGRAMMING" as const}:{})}); }

export function marketPurchaseCost(game:GameState,playerId:PlayerId,cardInstanceId:string):number {
  const p=playerOrThrow(game,playerId),d=cardDef(game,cardInstanceId); const cardPenalty=game.market.cardSabotages[cardInstanceId]?1:0; const playerPenalty=game.market.playerSabotages.some(x=>x.targetPlayerId===playerId&&x.round===game.round&&!x.consumed)?1:0; const planning=p.private.identity?.roleId==="STRATEGIST"&&p.private.marketRole.plannedCardInstanceId===cardInstanceId?1:0; const mechanicDiscount=p.private.identity?.roleId==="MECHANIC"&&d.tier==="COMPONENT"&&d.cost>0&&p.private.role.mechanicComponentDiscountsRemaining>0?1:0; return Math.max(0,d.cost+(game.rebalanced&&d.tier==="FORBIDDEN_ARSENAL"?REBALANCED.arsenalExtraCost:0)+cardPenalty+playerPenalty-planning-mechanicDiscount);
}

export function purchaseMarketCard(game:GameState,playerId:PlayerId,tier:CardTier,slotIndex:number,prerequisiteStackIds:string[],mechanicBypassRequirementIndex?:number):GameState {
  if(game.phase!=="MARKET")throw new Error("INVALID_PHASE"); if(currentMarketPlayer(game)!==playerId)throw new Error("NOT_MARKET_TURN"); const p=playerOrThrow(game,playerId); const ri=game.market.rows.findIndex(r=>r.tier===tier); if(ri<0)throw new Error("UNKNOWN_MARKET_ROW"); const row=game.market.rows[ri]!; if(row.locked)throw new Error("MARKET_ROW_LOCKED"); const slot=row.slots[slotIndex]; if(!slot?.cardInstanceId)throw new Error("EMPTY_MARKET_SLOT"); const iid=slot.cardInstanceId,d=cardDef(game,iid),cost=marketPurchaseCost(game,playerId,iid); if(p.resources.coins<cost)throw new Error("INSUFFICIENT_COINS");
  const useBypass=mechanicBypassRequirementIndex!==undefined;
  if(useBypass){
    if(p.private.identity?.roleId!=="MECHANIC")throw new Error("ROLE_NOT_ALLOWED");
    if(p.private.role.mechanicBypassCharges<=0)throw new Error("NO_CHARGES");
    if(!(d.tier==="WEAPON"||d.tier==="HEAVY_WEAPON"))throw new Error("MECHANIC_BYPASS_TIER_NOT_ALLOWED");
    if(!d.recipe)throw new Error("NO_RECIPE_TO_BYPASS");
    const valid=d.recipe.branches.some(branch=>branch.requirements.length>1&&mechanicBypassRequirementIndex!>=0&&mechanicBypassRequirementIndex!<branch.requirements.length&&recipeSatisfied(game,p,{...d,recipe:{branches:[{requirements:branch.requirements.filter((_,i)=>i!==mechanicBypassRequirementIndex)}]}},prerequisiteStackIds));
    if(!valid)throw new Error("INVALID_RECIPE_WITH_BYPASS");
  } else if(!recipeSatisfied(game,p,d,prerequisiteStackIds))throw new Error("INVALID_RECIPE");
  const selected=p.stacks.filter(s=>prerequisiteStackIds.includes(s.id)),remaining=p.stacks.filter(s=>!prerequisiteStackIds.includes(s.id)),mergedIds=selected.flatMap(s=>s.cardInstanceIds),totalPM=selected.reduce((n,s)=>n+s.totalPM,0)+d.pm; const newStack:CardStack={id:`stack:${iid}`,ownerId:playerId,cardInstanceIds:[...mergedIds,iid],activeCardInstanceId:iid,totalPM}; const planned=p.private.marketRole.plannedCardInstanceId===iid; const mechanicDiscountUsed=p.private.identity?.roleId==="MECHANIC"&&d.tier==="COMPONENT"&&d.cost>0&&p.private.role.mechanicComponentDiscountsRemaining>0; const builtTiers=p.private.missionProgress.builtTiers.includes(d.tier)?p.private.missionProgress.builtTiers:[...p.private.missionProgress.builtTiers,d.tier];
  const chainNow=d.tier==="HEAVY_WEAPON"&&selected.some(st=>{const active=cardDef(game,st.activeCardInstanceId);return active.tier==="WEAPON"&&st.cardInstanceIds.some(cid=>cardDef(game,cid).tier==="COMPONENT");});
  const newP={...p,constructedCardCount:p.constructedCardCount+1,resources:{...p.resources,coins:p.resources.coins-cost},stacks:[...remaining,newStack],private:{...p.private,missionProgress:{...p.private.missionProgress,builtTiers,heavyBuilt:p.private.missionProgress.heavyBuilt+(d.tier==="HEAVY_WEAPON"?1:0),chainProductionCompleted:p.private.missionProgress.chainProductionCompleted||chainNow},role:{...p.private.role,mechanicComponentDiscountsRemaining:p.private.role.mechanicComponentDiscountsRemaining-(mechanicDiscountUsed?1:0),mechanicBypassCharges:p.private.role.mechanicBypassCharges-(useBypass?1:0)},marketRole:{...p.private.marketRole,plannedCardInstanceId:planned?undefined:p.private.marketRole.plannedCardInstanceId},score:{...p.private.score,cardsPM:p.private.score.cardsPM+d.pm,totalPM:p.private.score.totalPM+d.pm}}};
  const deck=[...row.deck],slots=[...row.slots]; slots[slotIndex]={index:slotIndex}; const replacement=drawCard(game,deck,slots); slots[slotIndex]=replacement?{index:slotIndex,cardInstanceId:replacement}:{index:slotIndex}; const rows=[...game.market.rows]; rows[ri]={...row,deck,slots}; const cardSabotages={...game.market.cardSabotages}; delete cardSabotages[iid]; const playerSabotages=game.market.playerSabotages.map(x=>x.targetPlayerId===playerId&&x.round===game.round&&!x.consumed?{...x,consumed:true}:x); let g=bump(game,{players:{...game.players,[playerId]:newP},market:{...game.market,rows,cardSabotages,playerSabotages,purchases:[...(game.market.purchases??[]),{round:game.round,playerId,tier:d.tier}]}});
  return observeMarketPurchase(game,advanceMarketTurn(g),playerId,iid,marketPurchaseCost);
}
export function passMarket(game:GameState,playerId:PlayerId):GameState { if(game.phase!=="MARKET")throw new Error("INVALID_PHASE");if(currentMarketPlayer(game)!==playerId)throw new Error("NOT_MARKET_TURN");let g=bump(game,{market:{...game.market,passedPlayerIds:[...game.market.passedPlayerIds,playerId]}});return observeMarketPass(game,advanceMarketTurn(g),playerId); }
export function timeoutMarket(game:GameState,playerId:PlayerId,random:RandomSource=Math.random):GameState {
  if(currentMarketPlayer(game)!==playerId)throw new Error("NOT_MARKET_TURN"); const row=game.market.rows.find(r=>r.tier==="COMPONENT"&&!r.locked); const eligible=(row?.slots??[]).filter(s=>s.cardInstanceId&&playerOrThrow(game,playerId).resources.coins>=marketPurchaseCost(game,playerId,s.cardInstanceId)); if(!eligible.length)return passMarket(game,playerId); const slot=eligible[Math.floor(random()*eligible.length)]!; return purchaseMarketCard(game,playerId,"COMPONENT",slot.index,[]);
}


const TARGETED_ACTIONS = new Set<MilitaryActionType>(["ATTACK","INTEL_FORCE","INTEL_ROLE","INTEL_ARMY"]);
export function programMilitaryAction(game:GameState,playerId:PlayerId,type:MilitaryActionType,targetPlayerId?:PlayerId):GameState {
  if(game.phase!=="MILITARY_PROGRAMMING")throw new Error("INVALID_PHASE"); const p=playerOrThrow(game,playerId); if(p.private.military.locked)throw new Error("ACTION_ALREADY_LOCKED"); if(!MILITARY_ACTIONS[type])throw new Error("UNKNOWN_ACTION"); const def={energyCost:militaryCost(type,!!game.rebalanced)}; const targeted=TARGETED_ACTIONS.has(type); if(targeted&&!targetPlayerId)throw new Error("TARGET_REQUIRED"); if(!targeted&&targetPlayerId)throw new Error("TARGET_NOT_ALLOWED"); if(targetPlayerId){playerOrThrow(game,targetPlayerId);if(targetPlayerId===playerId)throw new Error("INVALID_TARGET");} if(p.resources.energy-p.resources.committedEnergy<def.energyCost)throw new Error("INSUFFICIENT_ENERGY");
  const np={...p,resources:{...p.resources,committedEnergy:p.resources.committedEnergy+def.energyCost},private:{...p.private,military:{locked:true,action:{type,targetPlayerId,energyCost:def.energyCost,status:"PROGRAMMED" as const}}}}; let g=replacePlayer(game,np); if(Object.values(g.players).every(x=>x.private.military.locked))g=bump(g,{phase:"MILITARY_REVEAL"}); return g;
}
export function programSoldierBoostedAttack(game:GameState,playerId:PlayerId,targetPlayerId:PlayerId):GameState {
  const p=playerOrThrow(game,playerId); if(p.private.identity?.roleId!=="SOLDIER")throw new Error("ROLE_NOT_ALLOWED"); if(p.private.role.soldierAttackBoostCharges<=0)throw new Error("NO_CHARGES");
  // Programming already versions the candidate. Charge and boost belong to the
  // same command/CAS, not a second observable transition before reveal.
  const g=programMilitaryAction(game,playerId,"ATTACK",targetPlayerId),np=g.players[playerId]!;
  return {...g,players:{...g.players,[playerId]:{...np,private:{...np.private,role:{...np.private.role,soldierAttackBoostCharges:np.private.role.soldierAttackBoostCharges-1,soldierBoostUsedThisRound:true}}}}};
}
export function timeoutMilitaryProgramming(game:GameState,playerId:PlayerId):GameState { return programMilitaryAction(game,playerId,"EXERCISE"); }
export function revealMilitaryActions(game:GameState):GameState {
  if(game.phase!=="MILITARY_REVEAL")throw new Error("INVALID_PHASE"); const players=Object.fromEntries(Object.entries(game.players).map(([id,p])=>{const a=p.private.military.action;if(!a)throw new Error("MISSING_PROGRAMMED_ACTION");return [id,{...p,resources:{...p.resources,energy:p.resources.energy-a.energyCost,committedEnergy:0},private:{...p.private,military:{locked:true,action:{...a,status:"REVEALED" as const}}}}];})); 
  const next=bump(game,{players,phase:"ACCUSATION_WINDOW"});
  if(!game.withoutAccusations)return next;
  // Nobody accuses. The window only opens for a Strategist who still has an attack to cancel.
  const silent={...next,players:Object.fromEntries(Object.entries(next.players).map(([id,p])=>[id,{...p,private:{...p.private,accusation:{submitted:true}}}]))};
  return Object.values(silent.players).some(p=>p.private.military.action?.type==="ATTACK")?maybeCloseAccusationWindow(silent):{...silent,phase:"INTEL_RESOLUTION"};
}


const accusationFingerprint=(targetId:PlayerId,type:AccusationType,armyGuess?:ArmyId,roleGuess?:RoleId)=>[targetId,type,armyGuess??"",roleGuess??""].join("|");
const accusationMaxPenalty=(type:AccusationType)=>type==="ARMY_AND_ROLE"?2:1;
function accusationWindowComplete(game:GameState):boolean {
  const allPlayers=Object.values(game.players).every(p=>p.private.accusation.submitted);
  const strategist=Object.values(game.players).find(p=>p.private.identity?.roleId==="STRATEGIST");
  return allPlayers && (!strategist || strategist.private.strategistIntervention.respondedThisRound || strategist.private.strategistIntervention.charges===0);
}
function maybeCloseAccusationWindow(game:GameState):GameState { return accusationWindowComplete(game)?bump(game,{phase:"INTEL_RESOLUTION"}):game; }

export function submitAccusation(game:GameState,accuserId:PlayerId,targetId:PlayerId,type:AccusationType,guess:{armyId?:ArmyId;roleId?:RoleId}):GameState {
  if(game.phase!=="ACCUSATION_WINDOW")throw new Error("INVALID_PHASE"); const p=playerOrThrow(game,accuserId); playerOrThrow(game,targetId); if(accuserId===targetId)throw new Error("INVALID_TARGET"); if(p.private.accusation.submitted)throw new Error("ACCUSATION_ALREADY_SUBMITTED");
  if((type==="ARMY"||type==="ARMY_AND_ROLE")&&!guess.armyId)throw new Error("ARMY_GUESS_REQUIRED"); if((type==="ROLE"||type==="ARMY_AND_ROLE")&&!guess.roleId)throw new Error("ROLE_GUESS_REQUIRED"); if(type==="ARMY"&&guess.roleId)throw new Error("ROLE_GUESS_NOT_ALLOWED"); if(type==="ROLE"&&guess.armyId)throw new Error("ARMY_GUESS_NOT_ALLOWED");
  if(guess.armyId!==undefined&&!isArmyValue(guess.armyId))throw new Error("INVALID_ARMY");
  if(guess.roleId!==undefined&&!isRoleValue(guess.roleId))throw new Error("INVALID_ROLE");
  if(p.resources.coins<accusationMaxPenalty(type))throw new Error("INSUFFICIENT_COINS_FOR_PENALTY"); const fingerprint=accusationFingerprint(targetId,type,guess.armyId,guess.roleId); if(game.accusations.some(a=>a.accuserId===accuserId&&a.fingerprint===fingerprint))throw new Error("ACCUSATION_FINGERPRINT_ALREADY_USED");
  const id=`acc:${game.round}:${accuserId}`; const accusation:AccusationState={id,round:game.round,accuserId,targetId,type,armyGuess:guess.armyId,roleGuess:guess.roleId,fingerprint,status:"LOCKED"}; const np={...p,private:{...p.private,accusation:{submitted:true,accusationId:id}}}; return maybeCloseAccusationWindow(bump(game,{players:{...game.players,[accuserId]:np},accusations:[...game.accusations,accusation]}));
}
export function passAccusation(game:GameState,playerId:PlayerId):GameState { if(game.phase!=="ACCUSATION_WINDOW")throw new Error("INVALID_PHASE");const p=playerOrThrow(game,playerId);if(p.private.accusation.submitted)throw new Error("ACCUSATION_ALREADY_SUBMITTED");return maybeCloseAccusationWindow(replacePlayer(game,{...p,private:{...p.private,accusation:{submitted:true}}})); }
export function timeoutAccusation(game:GameState,playerId:PlayerId):GameState { return passAccusation(game,playerId); }

function wouldCancelledAttackWin(game:GameState,attackerId:PlayerId,resolver:CombatForceResolver={}):boolean {
  const attacker=playerOrThrow(game,attackerId),targetId=attacker.private.military.action?.targetPlayerId;
  if(!targetId)return false;
  const defender=playerOrThrow(game,targetId);
  const diplomatPenalty=Object.values(game.players).some(p=>p.private.identity?.roleId==="DIPLOMAT"&&p.private.role.diplomatProtectedPlayerId===targetId)?-2:0;
  const soldierBoost=attacker.private.identity?.roleId==="SOLDIER"&&attacker.private.role.soldierBoostUsedThisRound?2:0;
  const a=makeCombatSnapshot(game,attacker,resolver,diplomatPenalty+soldierBoost),d=makeCombatSnapshot(game,defender,resolver,0);
  if(a.breakdown.total>d.breakdown.total)return true;
  if(a.breakdown.total<d.breakdown.total)return false;
  return armyTieWinner(a.armyId,d.armyId)==="A";
}
export function strategistIntervene(game:GameState,strategistId:PlayerId,attackerId:PlayerId):GameState {
  if(game.phase!=="ACCUSATION_WINDOW")throw new Error("INVALID_PHASE"); const s=playerOrThrow(game,strategistId); const st=s.private.strategistIntervention; if(s.private.identity?.roleId!=="STRATEGIST")throw new Error("ROLE_NOT_ALLOWED"); if(st.charges<=0)throw new Error("NO_CHARGES"); if(st.respondedThisRound)throw new Error("STRATEGIST_ALREADY_RESPONDED"); const attacker=playerOrThrow(game,attackerId); const action=attacker.private.military.action; if(!action||action.status!=="REVEALED"||action.type!=="ATTACK")throw new Error("ATTACK_NOT_CANCELLABLE");
  const changedWin=wouldCancelledAttackWin(game,attackerId);
  const ns={...s,private:{...s.private,role:{...s.private.role,strategistChangedWin:s.private.role.strategistChangedWin||changedWin},strategistIntervention:{charges:st.charges-1,respondedThisRound:true,cancelledAttackPlayerId:attackerId}}}; const na={...attacker,private:{...attacker.private,military:{...attacker.private.military,action:{...action,status:"CANCELLED" as any}}}}; return maybeCloseAccusationWindow(bump(game,{players:{...game.players,[strategistId]:ns,[attackerId]:na}}));
}
export function strategistPassIntervention(game:GameState,strategistId:PlayerId):GameState { if(game.phase!=="ACCUSATION_WINDOW")throw new Error("INVALID_PHASE");const s=playerOrThrow(game,strategistId);const st=s.private.strategistIntervention;if(s.private.identity?.roleId!=="STRATEGIST")throw new Error("ROLE_NOT_ALLOWED");if(st.respondedThisRound)throw new Error("STRATEGIST_ALREADY_RESPONDED");return maybeCloseAccusationWindow(replacePlayer(game,{...s,private:{...s.private,strategistIntervention:{...st,respondedThisRound:true}}})); }

export function resolveAccusations(game:GameState):GameState {
  if(game.phase!=="ACCUSATION_RESOLUTION")throw new Error("INVALID_PHASE"); let players={...game.players}; const accusations=game.accusations.map(a=>{if(a.status==="RESOLVED")return a;const target=players[a.targetId]!,identity=target.private.identity!;const armyOk=a.armyGuess===undefined||a.armyGuess===identity.armyId;const roleOk=a.roleGuess===undefined||a.roleGuess===identity.roleId;const success=armyOk&&roleOk;const delta=a.type==="ARMY_AND_ROLE"?(success?2:-2):(success?1:-1);const accuser=players[a.accuserId]!,coins=Math.max(0,Math.min(DEFAULT_SETTINGS.maxCoins,accuser.resources.coins+delta));players[a.accuserId]={...accuser,resources:{...accuser.resources,coins},private:{...accuser.private,missionProgress:{...accuser.private.missionProgress,successfulAccusations:accuser.private.missionProgress.successfulAccusations+(success?1:0),successfulCombinedAccusations:accuser.private.missionProgress.successfulCombinedAccusations+(success&&a.type==="ARMY_AND_ROLE"?1:0)}}};return {...a,status:"RESOLVED" as const,success,coinDelta:delta,coinsApplied:coins-accuser.resources.coins};});return bump(game,{players,accusations,phase:"ROUND_CLOSING"});
}

function rawConstructedForce(p:PlayerState):number { return p.stacks.reduce((n,s)=>n+s.totalPM,0); }
const TIER_ORDER:readonly CardTier[]=["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"];
/** One entry per constructed card, sorted by tier: neither names, stacks nor building order can be read from it. */
function constructedTiers(game:GameState,p:PlayerState):CardTier[] { const tiers=p.stacks.flatMap(s=>s.cardInstanceIds.map(id=>cardDef(game,id).tier));return TIER_ORDER.flatMap(tier=>tiers.filter(t=>t===tier)); }
export function resolveIntel(game:GameState):GameState {
  if(game.phase!=="INTEL_RESOLUTION")throw new Error("INVALID_PHASE"); const attempts:IntelAttempt[]=[]; const deliveries:IntelDelivery[]=[]; let players={...game.players};
  for(const job of Object.values(players).flatMap(source=>{const jobs:{sourcePlayerId:PlayerId;targetPlayerId:PlayerId;type:IntelType;id:string}[]=[];const action=source.private.military.action;if(action&&(action.type==="INTEL_FORCE"||action.type==="INTEL_ROLE"||action.type==="INTEL_ARMY")&&action.targetPlayerId)jobs.push({sourcePlayerId:source.id,targetPlayerId:action.targetPlayerId,type:action.type==="INTEL_FORCE"?"FORCE":action.type==="INTEL_ROLE"?"ROLE":"ARMY",id:`intel:${game.round}:${source.id}`});const c=source.private.intelRole.spyClandestinePlanned;if(c)jobs.push({sourcePlayerId:source.id,targetPlayerId:c.targetPlayerId,type:c.type,id:`intel:${game.round}:${source.id}:clandestine`});return jobs;})){const source=players[job.sourcePlayerId]!;const target=players[job.targetPlayerId]!;const type=job.type;const id=job.id;
    if(target.private.military.action?.type==="JAMMER"){attempts.push({id,round:game.round,sourcePlayerId:source.id,targetPlayerId:target.id,type,status:"BLOCKED"});continue;}
    const spy=Object.values(players).find(p=>p.private.identity?.roleId==="SPY"&&p.private.intelRole.spyProtectedPlayerId===target.id&&!p.private.intelRole.spyProtectionConsumed); if(spy){players[spy.id]={...spy,private:{...spy.private,intelRole:{...spy.private.intelRole,spyProtectionConsumed:true}}};attempts.push({id,round:game.round,sourcePlayerId:source.id,targetPlayerId:target.id,type,status:"BLOCKED"});continue;}
    let value:number|RoleId|ArmyId; let resolutionSource:IntelAttempt["resolutionSource"]="TRUTH"; const daTarget=players[target.id]!; const dr=daTarget.private.intelRole;
    if((type==="ARMY"||type==="ROLE")&&daTarget.private.identity?.roleId==="DOUBLE_AGENT"&&!dr.coverConsumed&&dr.coverType===type&&dr.coverValue!==undefined){value=dr.coverValue;resolutionSource="DOUBLE_AGENT_COVER";players[target.id]={...daTarget,private:{...daTarget.private,intelRole:{...dr,coverConsumed:true}}};}
    else {const da=Object.values(players).find(p=>p.private.identity?.roleId==="DOUBLE_AGENT"&&!p.private.intelRole.disinformationConsumed&&p.private.intelRole.disinformationTargetPlayerId===target.id&&p.private.intelRole.disinformationType===type&&p.private.intelRole.disinformationValue!==undefined);if(da){value=da.private.intelRole.disinformationValue!;resolutionSource="DOUBLE_AGENT_DISINFORMATION";players[da.id]={...da,private:{...da.private,intelRole:{...da.private.intelRole,disinformationConsumed:true}}};}else if(type==="FORCE")value=rawConstructedForce(target);else if(type==="ROLE")value=target.private.identity!.roleId;else value=target.private.identity!.armyId;}
    attempts.push({id,round:game.round,sourcePlayerId:source.id,targetPlayerId:target.id,type,status:"RESOLVED",serverValue:value,resolutionSource});deliveries.push({attemptId:id,round:game.round,targetPlayerId:target.id,type,displayedValue:value,...(type==="FORCE"?{constructedTiers:constructedTiers(game,target)}:{})});
  }
  for(const a of attempts){const p=players[a.sourcePlayerId]!;players[a.sourcePlayerId]={...p,private:{...p.private,missionProgress:{...p.private.missionProgress,intelAttempts:p.private.missionProgress.intelAttempts+1}}};}
  return bump(game,{players,intel:{attempts:[...game.intel.attempts,...attempts],pendingDeliveries:[...game.intel.pendingDeliveries,...deliveries]},phase:"COMBAT_VALIDATION"});
}

function allConstructedDefs(game:GameState,p:PlayerState):CardDefinition[] { return p.stacks.flatMap(st=>st.cardInstanceIds.map(id=>cardDef(game,id))); }
function hasThreeSameFamilyWeapons(defs:CardDefinition[]):boolean {
  const weapons=defs.filter(d=>d.tier==="WEAPON"); return ARMIES.some(a=>weapons.filter(w=>w.families.includes(a)).length>=3);
}
function hasAirNavalLandWeapons(defs:CardDefinition[]):boolean {
  const weapons=defs.filter(d=>d.tier==="WEAPON");
  for(let i=0;i<weapons.length;i++)for(let j=0;j<weapons.length;j++)for(let k=0;k<weapons.length;k++)if(new Set([i,j,k]).size===3&&weapons[i]!.families.includes("AIR")&&weapons[j]!.families.includes("NAVAL")&&weapons[k]!.families.includes("LAND"))return true;
  return false;
}
function activeMilitaryStackCount(game:GameState,p:PlayerState):number { return p.stacks.filter(st=>{const t=cardDef(game,st.activeCardInstanceId).tier;return t==="WEAPON"||t==="HEAVY_WEAPON"||t==="FORBIDDEN_ARSENAL";}).length; }
function combatHistoryOrUnknown(game:GameState):CombatHistory {
  if(!game.combatHistory)return {resolvedCombats:0,complete:false};
  const history=game.combatHistory;
  if(!Number.isSafeInteger(history.resolvedCombats)||history.resolvedCombats<0||typeof history.complete!=="boolean")throw new Error("INVALID_COMBAT_HISTORY");
  return history;
}
function missionSatisfied(game:GameState,p:PlayerState,id:MissionId):boolean {
  const m=p.private.missionProgress,defs=allConstructedDefs(game,p),
    globalHeavy=Object.values(game.players).reduce((n,x)=>n+allConstructedDefs(game,x).filter(d=>d.tier==="HEAVY_WEAPON").length,0),
    globalIntel=game.intel.attempts.length,goals=collectiveGoals(Object.keys(game.players).length);
  switch(id){
    case "M_BUILD_01":return m.chainProductionCompleted;
    case "M_BUILD_02":return hasThreeSameFamilyWeapons(defs);
    case "M_BUILD_03":return hasAirNavalLandWeapons(defs);
    case "M_BUILD_04":return m.heavyBuilt>=2;
    case "M_BUILD_05":return defs.some(d=>d.tier==="FORBIDDEN_ARSENAL");
    case "M_BUILD_06":return activeMilitaryStackCount(game,p)>=3;
    case "M_COMBAT_01":return m.combatWins>=1;
    case "M_COMBAT_02":return m.combatWins>=2;
    case "M_COMBAT_03":return m.attackWins>=2;
    case "M_COMBAT_04":return m.defenseWins>=2;
    case "M_COMBAT_05":return m.combatWins>=3&&m.combatLosses<2;
    case "M_INTEL_01":return m.receivedIntel>=2;
    case "M_INTEL_02":return m.receivedIntel>=3&&m.receivedIntelTypes.length>=2;
    case "M_INTEL_03":return m.successfulCombinedAccusations>=1;
    case "M_INTEL_04":return m.successfulAccusations>=2;
    case "M_ECO_01":return m.builtTiers.length>=3;
    case "M_ECO_02":return p.resources.coins>=(game.rebalanced?5:7)&&p.resources.energy>=4;
    case "M_TEMPO_01":return m.exercisesResolved>=(game.rebalanced?3:2);
    case "M_COLLECTIVE_01":{
      if(m.combatParticipations<(game.rebalanced?5:2))return false;
      const history=combatHistoryOrUnknown(game);
      if(history.resolvedCombats>=(game.rebalanced?goals.combats:6))return true;
      if(!history.complete)throw new Error("COMBAT_HISTORY_UNKNOWN");
      return false;
    }
    case "M_COLLECTIVE_02":return globalHeavy>=(game.rebalanced?goals.heavy:5)&&m.heavyBuilt>=1;
    case "M_COLLECTIVE_03":return game.rebalanced?globalIntel>=goals.intel&&m.intelAttempts>=3:globalIntel>=8&&m.intelAttempts>=2;
    default:return false;
  }
}
function evaluateAndRewardMissions(game:GameState):GameState {
  let players={...game.players};
  for(const p0 of Object.values(players)){let p=players[p0.id]!,award=0;const missions=p.private.missions.map(ms=>{if(ms.completed)return ms;if(!missionSatisfied(game,p,ms.missionId))return ms;const def=missionById(ms.missionId,!!game.rebalanced,Object.keys(game.players).length);award+=def.pmReward;return {...ms,completed:true,rewarded:true};});if(award){p={...p,private:{...p.private,missions,score:{...p.private.score,missionsPM:p.private.score.missionsPM+award,totalPM:p.private.score.totalPM+award}}};players[p.id]=p;}else if(missions.some((x,i)=>x!==p.private.missions[i])){players[p.id]={...p,private:{...p.private,missions}};}}
  return bump(game,{players});
}
/** Step 11: resolve deferred Exercise and General effects, then move to accusations. */
export function resolveDeferredEffects(game:GameState):GameState {
  if(game.phase!=="DEFERRED_EFFECTS")throw new Error("INVALID_PHASE");
  let players={...game.players};
  for(const [id,p] of Object.entries(players)){const a=p.private.military.action;if(a?.type==="EXERCISE"&&a.status==="REVEALED"){const atCap=p.resources.energy>=DEFAULT_SETTINGS.maxEnergy,energy=atCap?p.resources.energy:Math.min(DEFAULT_SETTINGS.maxEnergy,p.resources.energy+2),coins=atCap?Math.min(DEFAULT_SETTINGS.maxCoins,p.resources.coins+1):p.resources.coins,roundReports=p.private.roundReports?.map(r=>r.round===game.round&&r.action?{...r,action:{...r.action,energy:energy-p.resources.energy,coins:coins-p.resources.coins}}:r);players[id]={...p,resources:{...p.resources,energy,coins},private:{...p.private,...(roundReports?{roundReports}:{}),missionProgress:{...p.private.missionProgress,exercisesResolved:p.private.missionProgress.exercisesResolved+1}}};}}
  let g=bump(game,{players}); g=resolveGeneralOrders(g); return bump(g,{phase:"ACCUSATION_RESOLUTION"});
}
/** Step 13: close missions/stats after accusations; Intel is deliberately still undelivered. */
export function closeRound(game:GameState):GameState {
  if(game.phase!=="ROUND_CLOSING")throw new Error("INVALID_PHASE");
  const g=evaluateAndRewardMissions(game);
  return bump(g,{phase:"INTEL_DELIVERY"});
}

export function deliverIntel(game:GameState):GameState { if(game.phase!=="INTEL_DELIVERY")throw new Error("INVALID_PHASE");const players={...game.players};for(const d of game.intel.pendingDeliveries.filter(x=>x.round===game.round)){const attempt=game.intel.attempts.find(a=>a.id===d.attemptId)!;const recipient=players[attempt.sourcePlayerId]!;const diplomatBonus=recipient.private.identity?.roleId==="DIPLOMAT"&&!recipient.private.role.diplomatIntelCoinGranted;
players[attempt.sourcePlayerId]={...recipient,resources:{...recipient.resources,coins:diplomatBonus?Math.min(DEFAULT_SETTINGS.maxCoins,recipient.resources.coins+1):recipient.resources.coins},private:{...recipient.private,role:{...recipient.private.role,diplomatIntelCoinGranted:recipient.private.role.diplomatIntelCoinGranted||diplomatBonus},intelNotebook:[...recipient.private.intelNotebook,d],missionProgress:{...recipient.private.missionProgress,receivedIntel:recipient.private.missionProgress.receivedIntel+1,receivedIntelTypes:recipient.private.missionProgress.receivedIntelTypes.includes(d.type)?recipient.private.missionProgress.receivedIntelTypes:[...recipient.private.missionProgress.receivedIntelTypes,d.type]}}};}let g=bump(game,{players,intel:{...game.intel,pendingDeliveries:game.intel.pendingDeliveries.filter(x=>x.round!==game.round)}});g=evaluateAndRewardMissions(g);return bump(g,{phase:"ROUND_END"}); }


export function advanceRoundEnd(game:GameState):GameState {
  if(game.phase!=="ROUND_END")throw new Error("INVALID_PHASE");
  return bump(game,{phase:game.round>=DEFAULT_SETTINGS.rounds?"TRUTH_PHASE":"ROUND_START"});
}
function validateTruthGuesses(game:GameState,playerId:PlayerId,guesses:TruthGuess[]):void {
  const opponents=Object.keys(game.players).filter(id=>id!==playerId);
  if(guesses.length!==opponents.length)throw new Error("TRUTH_ALL_OPPONENTS_REQUIRED");
  const ids=guesses.map(g=>g.targetPlayerId);
  if(new Set(ids).size!==ids.length||opponents.some(id=>!ids.includes(id)))throw new Error("TRUTH_TARGET_SET_INVALID");
  for(const g of guesses){if(g.targetPlayerId===playerId)throw new Error("INVALID_TARGET");if(!ARMIES.includes(g.armyId))throw new Error("INVALID_ARMY");if(![...SPECIAL_ROLES,SOLDIER_ROLE].includes(g.roleId))throw new Error("INVALID_ROLE");}
}
function maybeEnterFinalScoring(game:GameState):GameState { return Object.keys(game.truth.submissions).length===Object.keys(game.players).length?bump(game,{phase:"FINAL_SCORING"}):game; }
export function submitTruth(game:GameState,playerId:PlayerId,guesses:TruthGuess[]):GameState {
  if(game.phase!=="TRUTH_PHASE")throw new Error("INVALID_PHASE"); playerOrThrow(game,playerId);
  if(game.truth.submissions[playerId])throw new Error("TRUTH_ALREADY_SUBMITTED"); validateTruthGuesses(game,playerId,guesses);
  const submission:TruthSubmission={playerId,guesses:guesses.map(x=>({...x})),locked:true,timedOut:false};
  return maybeEnterFinalScoring(bump(game,{truth:{...game.truth,submissions:{...game.truth.submissions,[playerId]:submission}}}));
}
export function timeoutTruth(game:GameState,playerId:PlayerId):GameState {
  if(game.phase!=="TRUTH_PHASE")throw new Error("INVALID_PHASE"); playerOrThrow(game,playerId);
  if(game.truth.submissions[playerId])throw new Error("TRUTH_ALREADY_SUBMITTED");
  const submission:TruthSubmission={playerId,guesses:[],locked:true,timedOut:true};
  return maybeEnterFinalScoring(bump(game,{truth:{...game.truth,submissions:{...game.truth.submissions,[playerId]:submission}}}));
}
function evaluateTruthFor(game:GameState,sub:TruthSubmission):TruthEvaluation {
  let correctArmies=0,correctRoles=0,exactBoth=0;
  for(const g of sub.guesses){const id=playerOrThrow(game,g.targetPlayerId).private.identity!;const a=g.armyId===id.armyId,r=g.roleId===id.roleId;if(a)correctArmies++;if(r)correctRoles++;if(a&&r)exactBoth++;}
  const expected=Math.max(0,Object.keys(game.players).length-1); const wrongArmies=expected-correctArmies,wrongRoles=expected-correctRoles;
  const rawScore=correctArmies+correctRoles-wrongArmies-wrongRoles;
  return {playerId:sub.playerId,rawScore,truthPM:game.rebalanced?(sub.guesses.length?rebalancedTruthPm(correctArmies+correctRoles,Object.keys(game.players).length):0):truthPm(rawScore),correctArmies,correctRoles,exactBoth};
}
/** M2.10 role scoring only applies rules whose end-state predicate is already authoritative in the core. */
function finalRolePM(game:GameState,p:PlayerState):number {
  const role=p.private.identity!.roleId;
  if(role==="GENERAL")return generalRolePm(p.private.role.generalCommandPoints);
  if(role==="INTEL_OFFICER")return p.private.missions.filter(m=>m.completed).length>=2?3:0;
  if(role==="MECHANIC"){const defs=allConstructedDefs(game,p).filter(d=>d.tier==="WEAPON");return hasThreeSameFamilyWeapons(defs)||hasAirNavalLandWeapons(defs)?3:0;}
  if(role==="SPY"){const found=Object.values(game.truth.submissions).filter(sub=>sub.guesses.some(g=>g.targetPlayerId===p.id&&g.roleId==="SPY")).length;return found<=1?3:0;}
  if(role==="DOUBLE_AGENT"){const guesses=Object.values(game.truth.submissions).map(sub=>sub.guesses.find(g=>g.targetPlayerId===p.id)).filter((g):g is TruthGuess=>!!g);const found=guesses.filter(g=>g.armyId===p.private.identity!.armyId).length;if(game.rebalanced)return found<=guesses.length/2?3:0;return (found<guesses.length/2?2:0)+(found===0?1:0);}
  if(role==="DIPLOMAT"){
    if(p.private.role.diplomatAttackedByAlly===true||hasAlliedAttackEvidence(game,p))return 0;
    if(p.private.role.diplomatAttackedByAlly===false)return 3;
    throw new Error("DIPLOMAT_HISTORY_UNKNOWN");
  }
  if(role==="SABOTEUR")return p.private.role.saboteurChangedWin?3:0;
  if(role==="STRATEGIST")return p.private.role.strategistChangedWin?3:0;
  if(role==="SOLDIER")return p.private.missionProgress.combatWins>=2&&p.private.missionProgress.combatLosses<=1?3:0;
  return p.private.score.rolePM;
}
/** Strongest army = highest sum of its members' card PM. Tied armies all receive the bonus. */
function armyResults(game:GameState):ArmyResultView[] {
  const power=ARMIES.map(armyId=>({armyId,power:Object.values(game.players).filter(p=>p.private.identity?.armyId===armyId).reduce((n,p)=>n+p.private.score.cardsPM,0)}));
  const best=Math.max(...power.map(a=>a.power));
  return power.map(a=>({...a,bonusPM:a.power===best?STRONGEST_ARMY_PM:0})).sort((a,b)=>b.power-a.power);
}
export function resolveFinalScoring(game:GameState):GameState {
  if(game.phase!=="FINAL_SCORING")throw new Error("INVALID_PHASE");
  const evaluations:Record<PlayerId,TruthEvaluation>={}; let players={...game.players};const armies=game.armyBonus?armyResults(game):undefined;
  for(const sub of Object.values(game.truth.submissions)){const ev=evaluateTruthFor(game,sub);evaluations[sub.playerId]=ev;const p=players[sub.playerId]!;const rolePM=finalRolePM(game,p),armyPM=armies?.find(a=>a.armyId===p.private.identity!.armyId)?.bonusPM;const totalPM=p.private.score.cardsPM+p.private.score.missionsPM+rolePM+ev.truthPM+(armyPM??0)+(p.private.score.combatPM??0);players[p.id]={...p,private:{...p.private,score:{...p.private.score,rolePM,truthPM:ev.truthPM,...(armyPM!==undefined?{armyPM}:{}),totalPM}}};}
  const ordered=Object.values(players).sort((a,b)=>b.private.score.totalPM-a.private.score.totalPM||a.id.localeCompare(b.id));let lastScore:number|undefined,lastRank=0;
  const ranking=ordered.map((p,i)=>{if(lastScore!==p.private.score.totalPM){lastScore=p.private.score.totalPM;lastRank=i+1;}return {rank:lastRank,playerId:p.id,totalPM:p.private.score.totalPM};});
  return bump(game,{players,truth:{...game.truth,evaluations,ranking,...(armies?{armies}:{})},phase:"DEBRIEF"});
}
export function revealDebrief(game:GameState):GameState {
  if(game.phase!=="DEBRIEF")throw new Error("INVALID_PHASE");
  const debrief=Object.values(game.players).map(p=>({playerId:p.id,armyId:p.private.identity!.armyId,roleId:p.private.identity!.roleId,score:{...p.private.score},missions:p.private.missions.map(x=>({...x})),stacks:p.stacks.map(x=>({...x,cardInstanceIds:[...x.cardInstanceIds]}))}));
  return bump(game,{truth:{...game.truth,debrief},phase:"GAME_ENDED"});
}

/** Projection only; whitelist fields and detach snapshot recipe arrays. */
function projectVisibleRecipe(recipe:CardDefinition["recipe"]):MarketRecipeView|null|undefined {
  if(recipe===undefined)return null;
  if(!recipe||!Array.isArray(recipe.branches)||recipe.branches.length===0)return undefined;
  const branches:MarketRecipeView["branches"]=[];
  for(const branch of recipe.branches){
    if(!branch||!Array.isArray(branch.requirements))return undefined;
    const requirements:Requirement[]=[];
    for(const req of branch.requirements){
      if(!req)return undefined;
      if(req.kind==="ACTIVE_CARD"){
        if(req.tier!==undefined&&!(["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"] as readonly string[]).includes(req.tier))return undefined;
        if(req.family!==undefined&&!(["AIR","NAVAL","LAND","UNIVERSAL"] as readonly string[]).includes(req.family))return undefined;
        requirements.push({kind:"ACTIVE_CARD",...(req.tier!==undefined?{tier:req.tier}:{}),...(req.family!==undefined?{family:req.family}:{})});
      }else if(req.kind==="SAME_FAMILY_WEAPONS"){
        if(!Number.isInteger(req.count)||req.count<1)return undefined;
        requirements.push({kind:req.kind,count:req.count});
      }else if(req.kind==="EACH_ARMY_WEAPON")requirements.push({kind:req.kind});
      else return undefined;
    }
    branches.push({requirements});
  }
  return {branches,distinctActiveCards:true,universalMatches:[...ARMIES]};
}

export function projectGameView(game:GameState,viewerId:PlayerId):GameView {
  const view=projectBaseGameView(game,viewerId),marketPowers=projectOwnMarketPowers(game,viewerId);
  return view.own&&marketPowers?{...view,own:{...view.own,marketPowers}}:view;
}
function projectBaseGameView(game:GameState,viewerId:PlayerId):GameView {
  const ownAccusationState=playerOrThrow(game,viewerId).private.accusation;
  // Resolve only this viewer's current-round accusation; never spread server records.
  const ownAccusation=ownAccusationState.submitted&&ownAccusationState.accusationId
    ?game.accusations.find(a=>a.id===ownAccusationState.accusationId&&a.accuserId===viewerId&&a.round===game.round)
    :undefined;
  // LOCKED visibility: only revealed ATTACK identities, privately to an eligible
  // Strategist. No programmed actions, force snapshots or secret identities.
  const strategistCanChoose=game.phase==="ACCUSATION_WINDOW"&&game.players[viewerId]!.private.identity?.roleId==="STRATEGIST"&&game.players[viewerId]!.private.strategistIntervention.charges>0&&!game.players[viewerId]!.private.strategistIntervention.respondedThisRound;
  const eligibleAttacks=Object.values(game.players).flatMap(p=>{
    const action=p.private.military.action;
    return strategistCanChoose&&action?.type==="ATTACK"&&action.status==="REVEALED"&&action.targetPlayerId&&game.players[action.targetPlayerId]
      ?[{attackerId:p.id,targetPlayerId:action.targetPlayerId}]:[];
  });
  const missionView=missionViewOf(game); const viewer=playerOrThrow(game,viewerId); const identity=viewer.private.identity; const draft=viewer.private.missionDraft; const toCard=(iid:string)=>{const d=cardDef(game,iid);return {instanceId:iid,definitionId:d.id,name:d.name,tier:d.tier,families:[...d.families],cost:d.cost,pm:d.pm};};
  // The replacement command accepts canonical missions, not only initial offers.
  // Keep this owner-only menu aligned with its validation; acceptance revalidates.
  const canReplaceMission=identity?.roleId==="INTEL_OFFICER"&&game.phase==="PREPARATION"&&!viewer.private.preparation.ready&&draft.replacementUsed===false;
  const missionReplacement=identity?.roleId==="INTEL_OFFICER"?{canReplace:canReplaceMission,options:canReplaceMission?viewer.private.missions.filter(m=>!m.completed).map(current=>{
    const other=viewer.private.missions.find(m=>m.missionId!==current.missionId);
    return {currentMissionId:current.missionId,replacements:missionsOf(game).filter(m=>!viewer.private.missions.some(owned=>owned.missionId===m.id)&&!(other&&missionById(other.missionId).scope==="COLLECTIVE"&&m.scope==="COLLECTIVE")).map(m=>missionView({missionId:m.id,completed:false,rewarded:false}))};
  }):[]}:undefined;
  const market=(game.phase==="MARKET"||game.market.rows.length>0)?{rows:game.market.rows.map(r=>({tier:r.tier,locked:r.locked,slots:r.locked?[]:r.slots.map(s=>{
    if(!s.cardInstanceId)return null;
    const recipe=projectVisibleRecipe(cardDef(game,s.cardInstanceId).recipe);
    return {...toCard(s.cardInstanceId),cost:marketPurchaseCost(game,viewerId,s.cardInstanceId),...(recipe!==undefined?{recipe}:{})};
  })})),...(game.market.purchases?{purchases:game.market.purchases.map(x=>({round:x.round,playerId:x.playerId,tier:x.tier}))}:{}),activePlayerId:currentMarketPlayer(game),...(game.phase==="MARKET"?{turns:game.priorityOrder.map((id,i)=>({playerId:id,state:i===game.market.activePlayerIndex?"ACTIVE" as const:i>game.market.activePlayerIndex?"WAITING" as const:game.market.passedPlayerIds.includes(id)?"PASSED" as const:"BUILT" as const}))}:{})}:undefined;
  const ownStacks=viewer.stacks.map(s=>({id:s.id,activeCard:toCard(s.activeCardInstanceId),consumedCardCount:s.cardInstanceIds.length-1,totalPM:s.totalPM,sabotaged:!!s.sabotage}));
  const knownCounter=(value:unknown)=>typeof value==="number"&&Number.isInteger(value)&&value>=0?value:null;
  const generalVisibility=usesPublicGeneralOrder(game.rulesetVersion);
  const orderedGeneral=generalVisibility&&game.round>=1&&game.round<=DEFAULT_SETTINGS.rounds&&GENERAL_ORDER_ACTIVE_PHASES.includes(game.phase)?Object.values(game.players).find(p=>p.private.identity?.roleId==="GENERAL"&&p.private.role.generalOrderThisRound):undefined;
  const publicGeneralOrder=orderedGeneral?{round:game.round,order:orderedGeneral.private.role.generalOrderThisRound!}:null;
  const w=game.deadlines?.window;
  const decisionDeadline=identity&&w&&(game.phase==="MISSION_DRAFT"||game.phase==="PREPARATION"||game.phase==="MARKET"||game.phase==="MILITARY_PROGRAMMING"||game.phase==="ACCUSATION_WINDOW"||game.phase==="TRUTH_PHASE")&&w.phase===game.phase&&w.gameId===game.id&&w.round===game.round&&(game.phase==="MARKET"?w.scope==="TURN"&&w.activePlayerId===currentMarketPlayer(game):w.scope==="PHASE")&&Number.isSafeInteger(w.startedAt)&&Number.isSafeInteger(w.durationMs)&&w.durationMs>0&&Number.isSafeInteger(w.expiresAt)&&w.expiresAt===w.startedAt+w.durationMs&&w.expiresAt>=0&&w.expiresAt<=8640000000000000?{phase:game.phase,round:game.round,expiresAt:new Date(w.expiresAt).toISOString()}:undefined;
  return {gameId:game.id,gameVersion:game.version,round:game.round,phase:game.phase,...(game.withoutAccusations?{withoutAccusations:true as const}:{}),...(game.armyBonus?{armyBonus:true as const}:{}),...(game.rebalanced?{rebalanced:true as const}:{}),...(decisionDeadline?{decisionDeadline}:{}),...(generalVisibility?{generalOrder:publicGeneralOrder}:{}),players:Object.values(game.players).map(p=>({id:p.id,displayName:p.displayName,constructedCardCount:p.constructedCardCount,isConnected:p.isConnected})),own:identity?{...(identity.roleId==="SABOTEUR"&&viewer.private.role.saboteurMilitaryDecision?.round===game.round?{militarySabotage:{round:viewer.private.role.saboteurMilitaryDecision.round,targetPlayerId:viewer.private.role.saboteurMilitaryDecision.targetPlayerId}}:{}),...(missionReplacement?{missionReplacement}:{}),...(identity.roleId==="SPY"?{spyCounterIntel:{chargesRemaining:knownCounter(viewer.private.intelRole.spyCounterIntelCharges),usedThisRound:typeof viewer.private.intelRole.spyUsedThisRound==="boolean"?viewer.private.intelRole.spyUsedThisRound:null,targetPlayerId:viewer.private.intelRole.spyProtectedPlayerId??null,canProgram:game.phase==="PREPARATION"&&!viewer.private.preparation.ready&&knownCounter(viewer.private.intelRole.spyCounterIntelCharges)!==null&&viewer.private.intelRole.spyCounterIntelCharges>0&&viewer.private.intelRole.spyUsedThisRound===false}}:{}),...(identity.roleId==="SPY"?{spyClandestine:{chargesRemaining:knownCounter(viewer.private.intelRole.spyClandestineCharges),usedTargetPlayerIds:Array.isArray(viewer.private.intelRole.spyClandestineTargetPlayerIds)?[...viewer.private.intelRole.spyClandestineTargetPlayerIds]:null,programming:viewer.private.intelRole.spyClandestinePlanned?{targetPlayerId:viewer.private.intelRole.spyClandestinePlanned.targetPlayerId,intelType:viewer.private.intelRole.spyClandestinePlanned.type}:null,canProgram:game.phase==="PREPARATION"&&!viewer.private.preparation.ready&&knownCounter(viewer.private.intelRole.spyClandestineCharges)!==null&&viewer.private.intelRole.spyClandestineCharges>0&&Array.isArray(viewer.private.intelRole.spyClandestineTargetPlayerIds)&&!viewer.private.intelRole.spyClandestinePlanned}}:{}),...(identity.roleId==="SOLDIER"?{soldierAttack:{chargesRemaining:knownCounter(viewer.private.role.soldierAttackBoostCharges),boostUsedThisRound:typeof viewer.private.role.soldierBoostUsedThisRound==="boolean"?viewer.private.role.soldierBoostUsedThisRound:null,canProgram:game.phase==="MILITARY_PROGRAMMING"&&!viewer.private.military.locked&&Number.isFinite(viewer.private.role.soldierAttackBoostCharges)&&viewer.private.role.soldierAttackBoostCharges>0&&viewer.private.role.soldierBoostUsedThisRound===false}}:{}),...(identity.roleId==="DIPLOMAT"?{diplomatProtection:{chargesRemaining:knownCounter(viewer.private.role.diplomatProtectionCharges),targetPlayerId:viewer.private.role.diplomatProtectedPlayerId??null,canProgram:game.phase==="PREPARATION"&&!viewer.private.preparation.ready&&Number.isFinite(viewer.private.role.diplomatProtectionCharges)&&viewer.private.role.diplomatProtectionCharges>0}}:{}),...(generalVisibility?{commandPoints:knownCounter(viewer.private.role.generalCommandPoints)}:{}),resources:{coins:Number.isFinite(viewer.resources?.coins)?viewer.resources.coins:null,energy:Number.isFinite(viewer.resources?.energy)?viewer.resources.energy:null},armyId:identity.armyId,roleId:identity.roleId,...(identity.roleId==="MECHANIC"?{mechanic:{bypassCharges:knownCounter(viewer.private.role.mechanicBypassCharges),componentDiscountsRemaining:knownCounter(viewer.private.role.mechanicComponentDiscountsRemaining)}}:{}),score:{...viewer.private.score},missionDraft:{offered:draft.offeredMissionIds.map(id=>missionView({missionId:id,completed:false,rewarded:false})),selected:viewer.private.missions.map(missionView),locked:draft.locked,replacementUsed:draft.replacementUsed},preparation:{
  ready:viewer.private.preparation.ready,
  ...(generalVisibility&&identity.roleId==="GENERAL"?{generalOrder:{order:viewer.private.role.generalOrderThisRound??null,canProgram:game.phase==="PREPARATION"&&!viewer.private.preparation.ready&&!viewer.private.role.generalOrderThisRound}}:{}),
  ...(identity.roleId==="DOUBLE_AGENT"?{
    doubleAgentCover:{
      type:viewer.private.intelRole.coverType??null,
      policy:usesGeneratedCover(game.rulesetVersion)?"SERVER_GENERATED":"MANUAL",
      value:usesGeneratedCover(game.rulesetVersion)?null:viewer.private.intelRole.coverValue??null,
      consumed:viewer.private.intelRole.coverConsumed,
      chargesRemaining:viewer.private.intelRole.doubleAgentCoverCharges
    },
    ...(usesGeneratedDisinformation(game.rulesetVersion)?{doubleAgentDisinformation:{
      policy:"SERVER_GENERATED" as const,
      chargesRemaining:viewer.private.intelRole.doubleAgentDisinformationCharges,
      used:viewer.private.intelRole.doubleAgentDisinformationUsed,
      programming:viewer.private.intelRole.disinformationTargetPlayerId&&viewer.private.intelRole.disinformationType?{targetPlayerId:viewer.private.intelRole.disinformationTargetPlayerId,intelType:viewer.private.intelRole.disinformationType}:null
    }}:{})
  }:{}),
  availableActions:game.phase==="PREPARATION"&&!viewer.private.preparation.ready?[...(identity.roleId==="INTEL_OFFICER"&&!draft.replacementUsed?["INTEL_OFFICER_REPLACE_MISSION"]:[]),...(identity.roleId==="STRATEGIST"&&viewer.private.marketRole.strategistCharges>0&&!viewer.private.marketRole.strategistUsedThisRound?["STRATEGIST_PLAN_MARKET"]:[]),...(identity.roleId==="SABOTEUR"&&viewer.private.marketRole.saboteurMarketUses<2&&!viewer.private.marketRole.saboteurUsedThisRound?["SABOTEUR_MARKET_CARD","SABOTEUR_MARKET_PLAYER"]:[]),...(identity.roleId==="SPY"&&viewer.private.intelRole.spyCounterIntelCharges>0&&!viewer.private.intelRole.spyUsedThisRound?["SPY_COUNTER_INTEL"]:[]),...(identity.roleId==="DOUBLE_AGENT"&&viewer.private.intelRole.doubleAgentCoverCharges>0&&!viewer.private.intelRole.doubleAgentCoverUsedThisRound?["DOUBLE_AGENT_COVER"]:[]),...(identity.roleId==="DOUBLE_AGENT"&&viewer.private.intelRole.doubleAgentDisinformationCharges>0&&!viewer.private.intelRole.doubleAgentDisinformationUsed?["DOUBLE_AGENT_DISINFORMATION"]:[]),"PASS"]:[]},military:{locked:viewer.private.military.locked,action:viewer.private.military.action?{...viewer.private.military.action}:null},accusation:{submitted:ownAccusationState.submitted,decision:!ownAccusationState.submitted?"PENDING":ownAccusationState.accusationId?"ACCUSE":"PASS",accusation:ownAccusation?{targetPlayerId:ownAccusation.targetId,accusationType:ownAccusation.type==="ARMY_AND_ROLE"?"BOTH":ownAccusation.type,...(ownAccusation.armyGuess!==undefined?{armyId:ownAccusation.armyGuess}:{}),...(ownAccusation.roleGuess!==undefined?{roleId:ownAccusation.roleGuess}:{})}:null},...(identity.roleId==="STRATEGIST"?{strategistIntervention:{chargesRemaining:viewer.private.strategistIntervention.charges,respondedThisRound:viewer.private.strategistIntervention.respondedThisRound,decision:!viewer.private.strategistIntervention.respondedThisRound?"PENDING":viewer.private.strategistIntervention.cancelledAttackPlayerId?"INTERVENE":"PASS",cancelledAttackPlayerId:viewer.private.strategistIntervention.cancelledAttackPlayerId??null,...(strategistCanChoose?{eligibleAttacks}:{})}}:{}),intelNotebook:viewer.private.intelNotebook.map(x=>({...x})),roundResults:projectRoundResults(game,viewer)}:null,...(market?{market}:{}),ownStacks,
    ...(game.phase==="TRUTH_PHASE"||game.phase==="FINAL_SCORING"?{truth:{submitted:!!game.truth.submissions[viewerId]}}:{}),
    ...((game.phase==="DEBRIEF"||game.phase==="GAME_ENDED")?{ranking:game.truth.ranking.map(x=>({...x}))}:{}),
    ...(game.phase==="GAME_ENDED"&&game.truth.armies?{armies:game.truth.armies.map(a=>({...a}))}:{}),
    ...(game.phase==="GAME_ENDED"&&game.truth.debrief?{debrief:game.truth.debrief.map(x=>({playerId:x.playerId,armyId:x.armyId,roleId:x.roleId,score:{...x.score},missionIds:x.missions.map(m=>m.missionId),missions:x.missions.map(missionView)}))}:{})
  };
}

// M2.7 â€” Combat Engine
export interface CombatForceBreakdown { cardPM:number; alignment:number; defense:number; role:number; sabotage:number; temporary:number; total:number }
export interface CombatSnapshot { playerId:PlayerId; armyId:ArmyId; breakdown:CombatForceBreakdown; defenseActive:boolean }
export interface CombatState { id:string; round:number; attackerId:PlayerId; defenderId:PlayerId; status:"VALID"|"SNAPSHOTTED"|"RESOLVED"; attackerSnapshot?:CombatSnapshot|undefined; defenderSnapshot?:CombatSnapshot|undefined; winnerId?:PlayerId|undefined; loserId?:PlayerId|undefined; outcome?:"ATTACKER_WIN"|"DEFENDER_WIN"|"DRAW"|undefined; tieBrokenByArmy?:boolean }
export interface CombatTransferIntent { combatId:string; fromPlayerId:PlayerId; toPlayerId:PlayerId; amount:1 }
export interface CombatRuntimeState { combats:CombatState[]; transferIntents:CombatTransferIntent[] }
export interface CombatForceResolver {
  /** Extension hooks only. Locked alignment and Defense bonuses are computed authoritatively by Game Core. */
  roleBonus?(game:GameState, player:PlayerState):number;
  temporaryModifier?(game:GameState, player:PlayerState):number;
}
export const DEFENSE_FORCE_BONUS=2 as const;
export function alignmentForceBonus(game:GameState,player:PlayerState):number {
  const army=player.private.identity?.armyId;if(!army)return 0;
  let bonus=0;
  for(const stack of player.stacks)for(const iid of stack.cardInstanceIds){
    const def=cardDef(game,iid);
    if(def.families.includes(army))bonus+=1;
  }
  return bonus;
}
const emptyCombatRuntime=():CombatRuntimeState=>({combats:[],transferIntents:[]});
function combatRuntime(game:GameState):CombatRuntimeState { return game.combat??emptyCombatRuntime(); }
function validAttackAction(p:PlayerState):MilitaryActionState|undefined { const a=p.private.military.action; return a?.type==="ATTACK"&&a.status==="REVEALED"?a:undefined; }

function hasAlliedAttackEvidence(game:GameState,player:PlayerState):boolean {
  return (game.combat?.combats??[]).some(c=>c.defenderId===player.id&&c.attackerId!==player.id&&
    game.players[c.attackerId]?.private.identity?.armyId===player.private.identity?.armyId);
}

/** Step 8: cancelled attacks are omitted and therefore never become wins/losses. */
export function validateCombats(game:GameState):GameState {
  if(game.phase!=="COMBAT_VALIDATION")throw new Error("INVALID_PHASE");
  const combats:CombatState[]=[];
  let players=game.players;
  const recordAlliedAttack=(defender:PlayerState)=>{
    if(defender.private.role.diplomatAttackedByAlly===true)return;
    players={...players,[defender.id]:{...defender,private:{...defender.private,role:{...defender.private.role,diplomatAttackedByAlly:true}}}};
  };
  // Preserve positive evidence from a legacy snapshot before replacing the
  // current combat collection. Missing historical evidence stays unknown.
  for(const player of Object.values(players))if(player.private.identity?.roleId==="DIPLOMAT"&&hasAlliedAttackEvidence(game,player))recordAlliedAttack(player);
  for(const attacker of Object.values(game.players)){
    const action=validAttackAction(attacker); if(!action?.targetPlayerId)continue;
    const defender=players[playerOrThrow(game,action.targetPlayerId).id]!;
    if(defender.id!==attacker.id&&defender.private.identity?.roleId==="DIPLOMAT"&&defender.private.identity.armyId===attacker.private.identity?.armyId)recordAlliedAttack(defender);
    combats.push({id:`combat:${game.round}:${attacker.id}`,round:game.round,attackerId:attacker.id,defenderId:action.targetPlayerId,status:"VALID"});
  }
  return bump(game,{players,combat:{...combatRuntime(game),combats,transferIntents:[]},phase:"COMBAT_SNAPSHOT"});
}
function sabotageModifier(p:PlayerState):number { return p.stacks.reduce((n,s)=>n+(s.sabotage?.forceModifier??0),0); }
function makeCombatSnapshot(game:GameState,p:PlayerState,resolver:CombatForceResolver,combatTemporary=0):CombatSnapshot {
  const cardPM=rawConstructedForce(p), alignment=alignmentForceBonus(game,p), defenseActive=p.private.military.action?.type==="DEFENSE"&&p.private.military.action.status==="REVEALED", defense=defenseActive?DEFENSE_FORCE_BONUS:0, role=(p.private.identity?.roleId==="SOLDIER"?1:0)+(resolver.roleBonus?.(game,p)??0), sabotage=sabotageModifier(p), temporary=(resolver.temporaryModifier?.(game,p)??0)+combatTemporary;
  for(const value of [cardPM,alignment,defense,role,sabotage,temporary])if(!Number.isFinite(value))throw new Error("INVALID_FORCE_MODIFIER");
  return {playerId:p.id,armyId:p.private.identity!.armyId,defenseActive,breakdown:{cardPM,alignment,defense,role,sabotage,temporary,total:cardPM+alignment+defense+role+sabotage+temporary}};
}
/** Step 9a: all participant Forces are frozen before any combat result is resolved. */
export function snapshotCombats(game:GameState,resolver:CombatForceResolver):GameState {
  if(game.phase!=="COMBAT_SNAPSHOT")throw new Error("INVALID_PHASE"); const rt=combatRuntime(game);
  const combats=rt.combats.map(c=>{const attacker=playerOrThrow(game,c.attackerId),defender=playerOrThrow(game,c.defenderId); const diplomatPenalty=Object.values(game.players).some(p=>p.private.identity?.roleId==="DIPLOMAT"&&p.private.role.diplomatProtectedPlayerId===c.defenderId)?-2:0; const soldierBoost=attacker.private.identity?.roleId==="SOLDIER"&&attacker.private.role.soldierBoostUsedThisRound?2:0; return {...c,status:"SNAPSHOTTED" as const,attackerSnapshot:makeCombatSnapshot(game,attacker,resolver,diplomatPenalty+soldierBoost),defenderSnapshot:makeCombatSnapshot(game,defender,resolver)};});
  return bump(game,{combat:{...rt,combats},phase:"COMBAT_RESOLUTION"});
}
export function armyTieWinner(a:ArmyId,b:ArmyId):"A"|"B"|"DRAW" { if(a===b)return "DRAW"; if((a==="NAVAL"&&b==="AIR")||(a==="AIR"&&b==="LAND")||(a==="LAND"&&b==="NAVAL"))return "A"; return "B"; }
/** Step 9b: independent resolution from immutable snapshots. Exact opposing Force remains server-only. */
export function resolveCombats(game:GameState):GameState {
  if(game.phase!=="COMBAT_RESOLUTION")throw new Error("INVALID_PHASE"); const rt=combatRuntime(game); const intents:CombatTransferIntent[]=[];
  const history=combatHistoryOrUnknown(game);
  const combats=rt.combats.map(c=>{const a=c.attackerSnapshot,d=c.defenderSnapshot;if(!a||!d)throw new Error("MISSING_COMBAT_SNAPSHOT");let winnerId:PlayerId|undefined,loserId:PlayerId|undefined,outcome:CombatState["outcome"],tieBrokenByArmy=false;
    if(a.breakdown.total>d.breakdown.total){winnerId=c.attackerId;loserId=c.defenderId;outcome="ATTACKER_WIN";}else if(d.breakdown.total>a.breakdown.total){winnerId=c.defenderId;loserId=c.attackerId;outcome="DEFENDER_WIN";}else {const t=armyTieWinner(a.armyId,d.armyId);if(t==="A"){winnerId=c.attackerId;loserId=c.defenderId;outcome="ATTACKER_WIN";tieBrokenByArmy=true;}else if(t==="B"){winnerId=c.defenderId;loserId=c.attackerId;outcome="DEFENDER_WIN";tieBrokenByArmy=true;}else outcome="DRAW";}
    if(winnerId&&loserId)intents.push({combatId:c.id,fromPlayerId:loserId,toPlayerId:winnerId,amount:1}); return {...c,status:"RESOLVED" as const,winnerId,loserId,outcome,tieBrokenByArmy};
  });
  let players={...game.players};
  // Saboteur role evidence: if removing the -2 sabotage would make the sabotaged player win,
  // while the actual result is not a win, the sabotage changed an opponent win to a non-win.
  for(const c of combats){
    if(c.status!=="RESOLVED"||!c.attackerSnapshot||!c.defenderSnapshot)continue;
    for(const [pid,own,opp] of [[c.attackerId,c.attackerSnapshot,c.defenderSnapshot],[c.defenderId,c.defenderSnapshot,c.attackerSnapshot]] as const){
      if(own.breakdown.sabotage>=0)continue;
      const sources=[...new Set(game.players[pid]!.stacks.map(st=>st.sabotage?.sourcePlayerId).filter((x):x is PlayerId=>!!x))];
      const counterTotal=own.breakdown.total-own.breakdown.sabotage;
      const counterWins=counterTotal>opp.breakdown.total||(counterTotal===opp.breakdown.total&&armyTieWinner(own.armyId,opp.armyId)==="A");
      const actualWins=c.winnerId===pid;
      if(counterWins&&!actualWins)for(const sid of sources){const sab=players[sid];if(sab?.private.identity?.roleId==="SABOTEUR")players[sid]={...sab,private:{...sab.private,role:{...sab.private.role,saboteurChangedWin:true}}};}
    }
  }
  for(const c of combats){if(c.status!=="RESOLVED")continue;for(const id of [c.attackerId,c.defenderId]){const p=players[id]!;const won=c.winnerId===id,lost=c.loserId===id;players[id]={...p,private:{...p.private,missionProgress:{...p.private.missionProgress,combatParticipations:p.private.missionProgress.combatParticipations+1,combatWins:p.private.missionProgress.combatWins+(won?1:0),combatLosses:p.private.missionProgress.combatLosses+(lost?1:0),attackWins:p.private.missionProgress.attackWins+(won&&id===c.attackerId?1:0),defenseWins:p.private.missionProgress.defenseWins+(won&&id===c.defenderId?1:0)}}};}}
  if(game.rebalanced)for(const c of combats)if(c.outcome==="ATTACKER_WIN"){
    const p=players[c.attackerId]!,had=p.private.score.combatPM??0,pm=Math.min(REBALANCED.attackWinPM,REBALANCED.attackWinPMMax-had);
    if(pm>0)players[p.id]={...p,private:{...p.private,score:{...p.private.score,combatPM:had+pm,totalPM:p.private.score.totalPM+pm}}};
  }
  // The phase advances with this count in the same immutable state. Retrying
  // the command is protected by phase validation and the server's atomic CAS.
  const resolvedCombats=history.resolvedCombats+combats.filter(c=>c.status==="RESOLVED").length;
  return bump(game,{players,combat:{combats,transferIntents:intents},combatHistory:{resolvedCombats,complete:history.complete},phase:"TRANSFER_RESOLUTION"});
}
function roundReport(game:GameState,p:PlayerState,coins:number):RoundReport {
  const action=p.private.military.action;
  const combats=combatRuntime(game).combats.filter(c=>c.status==="RESOLVED"&&(c.attackerId===p.id||c.defenderId===p.id)).map(c=>{
    const attacking=c.attackerId===p.id;
    return {side:attacking?"ATTACKER" as const:"DEFENDER" as const,opponentId:attacking?c.defenderId:c.attackerId,
      result:!c.winnerId?"DRAW" as const:c.winnerId===p.id?"WIN" as const:"LOSS" as const};
  });
  // Points already told in earlier reports are taken off, so that each round only tells its own.
  const pm=(p.private.score.combatPM??0)-(p.private.roundReports??[]).reduce((n,r)=>n+(r.pm??0),0);
  return {round:game.round,combats,coins,...(pm?{pm}:{}),...(action?.type==="ATTACK"&&action.status==="CANCELLED"&&action.targetPlayerId?{cancelledAttackTargetId:action.targetPlayerId}:{}),...(action?{action:{type:action.type,...(action.targetPlayerId?{targetPlayerId:action.targetPlayerId}:{})}}:{})};
}
/** Only what the viewer took part in: own combats and own resolved accusations. */
function projectRoundResults(game:GameState,viewer:PlayerState):OwnRoundResultView[] {
  const reports=viewer.private.roundReports??[],accusations=game.accusations.filter(a=>a.accuserId===viewer.id&&a.status==="RESOLVED"&&typeof a.success==="boolean");
  const intel=game.intel.attempts.filter(x=>x.sourcePlayerId===viewer.id&&(x.round<game.round||game.phase==="ROUND_END"||game.phase==="TRUTH_PHASE"||game.phase==="FINAL_SCORING"||game.phase==="DEBRIEF"||game.phase==="GAME_ENDED"));
  return [...new Set([...reports.map(r=>r.round),...accusations.map(a=>a.round)])].sort((a,b)=>a-b).map(round=>{
    const report=reports.find(r=>r.round===round),a=accusations.find(x=>x.round===round);
    return {round,combats:report?report.combats.map(c=>({side:c.side,opponentId:c.opponentId,result:c.result})):null,combatCoins:report?report.coins:null,...(report?.pm?{combatPM:report.pm}:{}),
      ...(report?.cancelledAttackTargetId?{cancelledAttackTargetId:report.cancelledAttackTargetId}:{}),...(report?.action?{action:{...report.action}}:{}),
      // Told once the round is over, when the notebook has received the others.
      ...(intel.some(x=>x.round===round)&&report?.action?{intel:intel.filter(x=>x.round===round).map(x=>({attemptId:x.id,targetPlayerId:x.targetPlayerId,type:x.type,received:x.status==="RESOLVED"}))}:{}),
      ...(a?{accusation:{targetPlayerId:a.targetId,accusationType:a.type==="ARMY_AND_ROLE"?"BOTH" as const:a.type,...(a.armyGuess!==undefined?{armyId:a.armyGuess}:{}),...(a.roleGuess!==undefined?{roleId:a.roleGuess}:{}),success:a.success!,coins:a.coinsApplied??null}}:{})};
  });
}
/** Step 10: aggregate simultaneous combat coin deltas, then apply per-round caps. Defense caps combat loss at -1. */
export function resolveCombatTransfers(game:GameState):GameState {
  if(game.phase!=="TRANSFER_RESOLUTION")throw new Error("INVALID_PHASE");
  const rt=combatRuntime(game),players={...game.players};
  const delta:Record<PlayerId,number>={}; for(const id of Object.keys(players))delta[id]=0;
  const intents=[...rt.transferIntents].sort((a,b)=>a.combatId.localeCompare(b.combatId));
  for(const t of intents){
    const from=players[t.fromPlayerId]!,to=players[t.toPlayerId]!;
    const defended=from.private.military.action?.type==="DEFENSE"&&from.private.military.action.status==="REVEALED";
    const lossFloor=defended?-1:-2;
    const payerCap=Math.max(0,from.resources.coins+(delta[from.id]??0));
    const payerRoundCap=Math.max(0,(delta[from.id]??0)-lossFloor);
    const receiverCap=Math.max(0,DEFAULT_SETTINGS.maxCoins-(to.resources.coins+(delta[to.id]??0)));
    const receiverRoundCap=Math.max(0,2-(delta[to.id]??0));
    const amount=Math.min(t.amount,payerCap,payerRoundCap,receiverCap,receiverRoundCap);
    if(amount<=0)continue;
    delta[from.id]=(delta[from.id]??0)-amount; delta[to.id]=(delta[to.id]??0)+amount;
  }
  for(const [id,p] of Object.entries(players)){const d=delta[id]??0;players[id]={...p,resources:{...p.resources,coins:p.resources.coins+d,combatCoinDeltaThisRound:d},private:{...p.private,roundReports:[...(p.private.roundReports??[]),roundReport(game,p,d)]}};}
  return bump(game,{players,phase:"DEFERRED_EFFECTS"});
}


