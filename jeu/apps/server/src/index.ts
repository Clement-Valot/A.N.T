import type {TalkMessage} from "../../../packages/protocol/src/talk";
import type { CommandEnvelope,CommandResult,GameId,GameView,PlayerId,ServerMessage } from "../../../packages/protocol/src/index";
import { doubleAgentPrepareCover,doubleAgentPrepareDisinformation,diplomatProtectPlayer,generalIssueOrder,intelOfficerReplaceMission,passAccusation,passMarket,passPreparation,programMilitaryAction,programSoldierBoostedAttack,projectGameView,purchaseMarketCard,repairSabotagedStack,saboteurMarketCard,saboteurMarketPlayer,saboteurMilitarySabotage,selectMissionDraft,spyPlanClandestineIntel,spyPrepareCounterIntel,strategistIntervene,strategistPassIntervention,strategistPlanMarket,submitAccusation,submitTruth,setPlayerConnection,timeoutAccusation,timeoutMarket,timeoutMilitaryProgramming,timeoutPreparation,timeoutTruth,type AccusationType,type GameState,type GeneralOrderType,type IntelType,type MilitaryActionType } from "../../../packages/game-core/src/index";

import { resolveAutomaticMilitaryPhases } from "./automatic-phases";
import {selectTimedOutMissions} from "./mission-timeout";
import { checkedDeadlineState, decisionPending, defaultDeadlineRuntime, reconcileDeadlines, type DeadlineRuntime, type DeadlineExpiryResult } from "./deadlines";

export interface GameRepository {
  get(gameId:GameId):Promise<GameState|undefined>;
  put(game:GameState):Promise<void>;
  compareAndSwap(game:GameState,expectedVersion:number):Promise<boolean>;
}
export class InMemoryGameRepository implements GameRepository {
  private games=new Map<GameId,GameState>();
  /** Dispose only a repository owned by a dedicated ephemeral harness. */
  dispose(){this.games.clear();}
  async get(id:GameId){return this.games.get(id);}
  async put(game:GameState){this.games.set(game.id,game);}
  async compareAndSwap(game:GameState,expectedVersion:number){
    const current=this.games.get(game.id);
    if(!current||current.version!==expectedVersion)return false;
    this.games.set(game.id,game);return true;
  }
}
export interface Connection {playerId:PlayerId;send(message:ServerMessage):void;/** Messages between players. Absent: this connection does not show them. */talk?(message:TalkMessage):void}
export class ConnectionHub {
  private byGame=new Map<GameId,Map<PlayerId,Connection>>();
  connect(gameId:GameId,c:Connection){let m=this.byGame.get(gameId);if(!m){m=new Map();this.byGame.set(gameId,m);}m.set(c.playerId,c);}
  isActive(gameId:GameId,c:Connection){return this.byGame.get(gameId)?.get(c.playerId)===c;}
  hasConnection(gameId:GameId,playerId:PlayerId){return this.byGame.get(gameId)?.has(playerId)??false;}
  disconnect(gameId:GameId,c:Connection){
    if(!this.isActive(gameId,c))return false;
    const connections=this.byGame.get(gameId)!;connections.delete(c.playerId);
    if(!connections.size)this.byGame.delete(gameId);
    return true;
  }
  talk(gameId:GameId,playerId:PlayerId,message:TalkMessage){this.byGame.get(gameId)?.get(playerId)?.talk?.(message);}
  send(gameId:GameId,playerId:PlayerId,message:ServerMessage){this.byGame.get(gameId)?.get(playerId)?.send(message);}
  broadcastProjected(game:GameState){
    for(const [pid,c] of this.byGame.get(game.id)??[]){
      // Projection failures are not transport failures and must remain visible.
      const message:ServerMessage={type:"GAME_VIEW",gameId:game.id,gameVersion:game.version,view:projectGameView(game,pid)};
      try{c.send(message);}catch{
        // Delivery cannot undo a commit or prevent delivery to other players.
        // Keep lifecycle/presence with the existing identity-checked close path:
        // this reference may already have been replaced during the failed send.
        // Never log the exception: it may contain a private frame or credentials.
      }
    }
  }
}
const domainMessage=(e:unknown)=>e instanceof Error?e.message:"DOMAIN_REJECTED";

export class AuthoritativeGameService {
  private readonly deadlineRuntime:DeadlineRuntime;
  // Only speculative entropy is shared; decisions and commits remain CAS-owned.
  private readonly expiryDraws=new Map<string,{draw:number|undefined;users:number}>();
  private readonly coverDraws=new Map<string,{draw:number|undefined;users:number}>();
  constructor(private readonly repo:GameRepository,private readonly hub:ConnectionHub,runtime:Partial<DeadlineRuntime>={}){
    this.deadlineRuntime={...defaultDeadlineRuntime,...runtime,durations:Object.freeze({...defaultDeadlineRuntime.durations,...runtime.durations})};
  }
  async view(gameId:GameId,playerId:PlayerId):Promise<GameView|undefined>{const g=await this.repo.get(gameId);if(!g||!g.players[playerId])return undefined;return projectGameView(g,playerId);}
  async reconnect(gameId:GameId,connection:Connection):Promise<GameView|undefined>{
    const g=await this.repo.get(gameId);if(!g||!g.players[connection.playerId])return undefined;
    this.hub.connect(gameId,connection);const view=projectGameView(g,connection.playerId);
    connection.send({type:"RESYNC_REQUIRED",gameId,gameVersion:g.version,view});return view;
  }
  async execute(envelope:CommandEnvelope):Promise<CommandResult>{
    if(envelope.command.type!=="DOUBLE_AGENT_COVER"&&envelope.command.type!=="DOUBLE_AGENT_DISINFORMATION")return this.executeCandidate(envelope);
    const command=envelope.command;
    const key=JSON.stringify([envelope.gameId,envelope.playerId,envelope.commandId,envelope.expectedGameVersion,command.type,command.payload.intelType,"targetPlayerId" in command.payload?command.payload.targetPlayerId:null,command.payload.value??null]);
    const sample=this.coverDraws.get(key)??{draw:undefined,users:0};this.coverDraws.set(key,sample);sample.users++;
    try{return await this.executeCandidate(envelope,()=>sample.draw??(sample.draw=this.deadlineRuntime.random()));}
    finally{if(--sample.users===0)this.coverDraws.delete(key);}
  }
  private async executeCandidate(envelope:CommandEnvelope,coverRandom=this.deadlineRuntime.random):Promise<CommandResult>{
    const game=await this.repo.get(envelope.gameId);
    if(!game)return {ok:false,commandId:envelope.commandId,code:"GAME_NOT_FOUND",message:"GAME_NOT_FOUND"};
    if(!game.players[envelope.playerId])return {ok:false,commandId:envelope.commandId,code:"PLAYER_NOT_IN_GAME",message:"PLAYER_NOT_IN_GAME",gameVersion:game.version};
    // Idempotency precedes optimistic-version rejection: a retry of an accepted command is safe.
    if(game.processedCommands.includes(envelope.commandId))return {ok:true,commandId:envelope.commandId,gameVersion:game.version,view:projectGameView(game,envelope.playerId),duplicate:true};
    if(envelope.expectedGameVersion!==game.version)return {ok:false,commandId:envelope.commandId,code:"VERSION_CONFLICT",message:"VERSION_CONFLICT",gameVersion:game.version,view:projectGameView(game,envelope.playerId)};
    let next:GameState;
    try {
  next = this.apply(game, envelope,coverRandom);
  next = resolveAutomaticMilitaryPhases(next);
  next = reconcileDeadlines(game,next,this.deadlineRuntime);

} catch (e) {
  return {
    ok: false,
    commandId: envelope.commandId,
    code: "DOMAIN_REJECTED",
    message: domainMessage(e),
    gameVersion: game.version,
    view: projectGameView(game, envelope.playerId)
  };
}
    // Record command atomically with the accepted state. Repository adapters must CAS on the pre-command version in production.
    next={...next,processedCommands:[...next.processedCommands,envelope.commandId]};
    const committed=await this.repo.compareAndSwap(next,game.version);
    if(!committed){
      const fresh=await this.repo.get(envelope.gameId);
      if(!fresh) return {ok:false,commandId:envelope.commandId,code:"GAME_NOT_FOUND",message:"GAME_NOT_FOUND"};
      // Another copy of this same ID may have committed while we awaited CAS.
      // All command effects and the ID are in that single winning snapshot.
      if(fresh.processedCommands.includes(envelope.commandId))return {ok:true,commandId:envelope.commandId,gameVersion:fresh.version,view:projectGameView(fresh,envelope.playerId),duplicate:true};
      return {ok:false,commandId:envelope.commandId,code:"VERSION_CONFLICT",message:"CONCURRENT_COMMAND_CONFLICT",gameVersion:fresh.version,view:projectGameView(fresh,envelope.playerId)};
    }
    this.hub.broadcastProjected(next);
    return {ok:true,commandId:envelope.commandId,gameVersion:next.version,view:projectGameView(next,envelope.playerId)};
  }
  async setConnected(gameId:GameId,playerId:PlayerId,isConnected:boolean):Promise<GameState|undefined>{
    const game=await this.repo.get(gameId);if(!game||!game.players[playerId])return undefined;
    const next=setPlayerConnection(game,playerId,isConnected);if(next===game)return game;
    if(!await this.repo.compareAndSwap(next,game.version))return this.repo.get(gameId);
    this.hub.broadcastProjected(next);return next;
  }
  async applyTimeout(gameId:GameId,playerId:PlayerId,expected?:{phase:GameState["phase"];round:number},remainingRetries=2):Promise<GameState|undefined>{
    const game=await this.repo.get(gameId);if(!game||!game.players[playerId])return undefined;
    // Legacy internal fallback remains compatible for existing tests/tools.
    // Tracked games MUST use expireDeadline: no bypass of time/window guards.
    if(game.deadlines!==undefined)return game;
    if(expected&&(game.phase!==expected.phase||game.round!==expected.round))return game;
    let next:GameState;
    try{
      switch(game.phase){
        case "PREPARATION":next=timeoutPreparation(game,playerId);break;
        case "MARKET":next=timeoutMarket(game,playerId);break;
        case "MILITARY_PROGRAMMING":next=timeoutMilitaryProgramming(game,playerId);break;
        case "ACCUSATION_WINDOW":{
          next=game;
          if(!next.players[playerId]!.private.accusation.submitted)next=timeoutAccusation(next,playerId);
          if(next.phase==="ACCUSATION_WINDOW"){
            const player=next.players[playerId]!;
            if(player.private.identity?.roleId==="STRATEGIST"&&player.private.strategistIntervention.charges>0&&!player.private.strategistIntervention.respondedThisRound)next=strategistPassIntervention(next,playerId);
          }
          if(next===game)return game;
          break;
        }
        case "TRUTH_PHASE":next=timeoutTruth(game,playerId);break;
        default:return game;
      }
      next=resolveAutomaticMilitaryPhases(next);
    }catch{return game;}
    if(!await this.repo.compareAndSwap(next,game.version)){
      const fresh=await this.repo.get(gameId);
      // Retry only outstanding decisions in this same window after a manual
      // command wins CAS; never apply an old timer to a subsequent phase/round.
      if(game.phase==="ACCUSATION_WINDOW"&&fresh?.phase===game.phase&&fresh.round===game.round&&remainingRetries>0)return this.applyTimeout(gameId,playerId,{phase:game.phase,round:game.round},remainingRetries-1);
      return fresh;
    }
    this.hub.broadcastProjected(next);return next;
  }
  /** Safe, explicit expiration entry point for persisted windows. No timer is
   * started here or in any launcher. Decision IDs come from server metadata. */
  async expireDeadline(gameId:GameId,windowId:string,decisionId:string):Promise<DeadlineExpiryResult>{
    const key=JSON.stringify([gameId,windowId,decisionId]);
    const sample=this.expiryDraws.get(key)??{draw:undefined,users:0};
    this.expiryDraws.set(key,sample);sample.users++;
    try{return await this.expireDeadlineCandidate(gameId,windowId,decisionId,sample);}
    finally{if(--sample.users===0)this.expiryDraws.delete(key);}
  }
  private async expireDeadlineCandidate(gameId:GameId,windowId:string,decisionId:string,sample:{draw:number|undefined}):Promise<DeadlineExpiryResult>{
    // Covers the nine players plus the independent Strategist decision;
    // bounded under sustained presence/command contention.
    for(let attempt=0;attempt<16;attempt++){
      const game=await this.repo.get(gameId);
      if(!game)return {status:"NOT_FOUND"};
      let next:GameState;
      try{
        const state=checkedDeadlineState(game);
        if(!state)return {status:"INELIGIBLE",game};
        const window=state.window;
        if(!window||window.id!==windowId)return {status:"STALE",game};
        const decision=window.decisions.find(d=>d.id===decisionId);
        if(!decision)return {status:"STALE",game};
        const now=this.deadlineRuntime.now();
        if(!Number.isSafeInteger(now)||now<0)return {status:"ERROR",game};
        if(now<window.expiresAt)return {status:"NOT_DUE",game};
        if(!decisionPending(game,decision))return {status:"NOT_PENDING",game};
        switch(decision.kind){
          case "MISSION_DRAFT":next=selectTimedOutMissions(game,decision.playerId,windowId,decisionId,()=>sample.draw??(sample.draw=this.deadlineRuntime.random()));break;
          case "PREPARATION":next=timeoutPreparation(game,decision.playerId);break;
          case "MARKET":next=timeoutMarket(game,decision.playerId,this.deadlineRuntime.random);break;
          case "MILITARY":next=timeoutMilitaryProgramming(game,decision.playerId);break;
          case "ACCUSATION":next=timeoutAccusation(game,decision.playerId);break;
          case "STRATEGIST":next=strategistPassIntervention(game,decision.playerId);break;
          case "TRUTH":next=timeoutTruth(game,decision.playerId);break;
        }
        next=resolveAutomaticMilitaryPhases(next);
        next=reconcileDeadlines(game,next,this.deadlineRuntime);
      }catch(error){return {status:"ERROR",game,...(error instanceof Error&&error.message==="NO_ADMISSIBLE_MISSION_PAIR"?{code:"NO_ADMISSIBLE_MISSION_PAIR" as const}:{})};}
      if(!await this.repo.compareAndSwap(next,game.version))continue;
      this.hub.broadcastProjected(next);
      return {status:"APPLIED",game:next};
    }
    // Caller can retry the SAME identity. Never invent a fresh full delay.
    const fresh=await this.repo.get(gameId);
    return fresh?{status:"CONFLICT",game:fresh}:{status:"NOT_FOUND"};
  }
  private apply(game:GameState,e:CommandEnvelope,coverRandom:()=>number):GameState{
    const p=e.playerId,c=e.command;
    switch(c.type){
      case "SELECT_MISSIONS": return selectMissionDraft(game,p,c.payload.missionIds);
      case "INTEL_OFFICER_REPLACE_MISSION": return intelOfficerReplaceMission(game,p,c.payload.currentMissionId,c.payload.replacementMissionId);
      case "STRATEGIST_PLAN_MARKET": return strategistPlanMarket(game,p,c.payload.cardInstanceId);
      case "SABOTEUR_MARKET_CARD": return saboteurMarketCard(game,p,c.payload.cardInstanceId);
      case "SABOTEUR_MARKET_PLAYER": return saboteurMarketPlayer(game,p,c.payload.targetPlayerId);
      case "SPY_COUNTER_INTEL": return spyPrepareCounterIntel(game,p,c.payload.targetPlayerId);
      case "DOUBLE_AGENT_COVER": return doubleAgentPrepareCover(game,p,c.payload.intelType,c.payload.value,coverRandom);
      case "DOUBLE_AGENT_DISINFORMATION": return doubleAgentPrepareDisinformation(game,p,c.payload.targetPlayerId,c.payload.intelType,c.payload.value,coverRandom);
      case "SPY_CLANDESTINE_INTEL": return spyPlanClandestineIntel(game,p,c.payload.targetPlayerId,c.payload.intelType as IntelType);
      case "GENERAL_ORDER": return generalIssueOrder(game,p,c.payload.order as GeneralOrderType);
      case "DIPLOMAT_PROTECT": return diplomatProtectPlayer(game,p,c.payload.targetPlayerId);
      case "SABOTEUR_MILITARY": return saboteurMilitarySabotage(game,p,c.payload.targetPlayerId);
      case "REPAIR_SABOTAGE": return repairSabotagedStack(game,p,c.payload.stackId);
      case "PASS_PREPARATION": return passPreparation(game,p);
      case "PURCHASE_MARKET": return purchaseMarketCard(game,p,c.payload.tier,c.payload.slotIndex,c.payload.prerequisiteStackIds,c.payload.mechanicBypassRequirementIndex);
      case "PASS_MARKET": return passMarket(game,p);
      case "PROGRAM_MILITARY": return programMilitaryAction(game,p,c.payload.actionType as MilitaryActionType,c.payload.targetPlayerId);
      case "SOLDIER_BOOSTED_ATTACK": return programSoldierBoostedAttack(game,p,c.payload.targetPlayerId);
      case "SUBMIT_ACCUSATION": return submitAccusation(game,p,c.payload.targetPlayerId,c.payload.accusationType==="BOTH"?"ARMY_AND_ROLE":c.payload.accusationType,{...(c.payload.armyId?{armyId:c.payload.armyId}:{}),...(c.payload.roleId?{roleId:c.payload.roleId}:{})});
      case "PASS_ACCUSATION": return passAccusation(game,p);
      case "STRATEGIST_INTERVENE": return strategistIntervene(game,p,c.payload.attackerId);
      case "STRATEGIST_PASS": return strategistPassIntervention(game,p);
      case "SUBMIT_TRUTH": return submitTruth(game,p,c.payload.guesses);
      default: {const neverCommand:never=c;throw new Error(`INVALID_COMMAND:${String(neverCommand)}`);}
    }
  }
}
export const SERVER_BOOTSTRAP_STATUS="M3_1_AUTHORITATIVE_RUNTIME_READY" as const;

