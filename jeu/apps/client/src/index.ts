import type {ClientCommand,CommandEnvelope,CommandResult,GameView,PlayerId,ServerMessage} from "../../../packages/protocol/src/index";

import { checkAuthoritativeView } from "./view-sync";
export interface ClientSession {gameId:string;playerId:PlayerId;sessionToken:string}
export interface ClientState {
 status:"DISCONNECTED"|"CONNECTING"|"WAITING_VIEW"|"CONNECTED"|"ERROR"|"REPLACED";
 session:ClientSession|null;view:GameView|null;lastError:string|null;pendingCommandIds:string[];
}
export const initialClientState:ClientState={status:"DISCONNECTED",session:null,view:null,lastError:null,pendingCommandIds:[]};

export type ClientEvent=
 | {type:"CONNECTING";session:ClientSession}
 | {type:"SOCKET_OPEN"}
 | {type:"SOCKET_CLOSED";reason?:string}
 | {type:"SERVER_MESSAGE";message:ServerMessage;sourceSession?:ClientSession}
 | {type:"COMMAND_SENT";commandId:string};

/** Existing transport refusal, never a verdict on an already engaged action. */
export function isConnectionReplaced(message:ServerMessage):boolean {
 return message.type==="COMMAND_RESULT"&&!message.result.ok&&message.result.code==="UNAUTHORIZED"&&message.result.message==="CONNECTION_REPLACED";
}

export function reduceClient(state:ClientState,event:ClientEvent):ClientState{
 // Only an explicit new connection may revive this transport. Late frames and
 // its eventual close must not erase the reason or settle an uncertain action.
 if(state.status==="REPLACED"&&event.type!=="CONNECTING")return state;
 switch(event.type){
  case "CONNECTING":{
   const same=state.session?.gameId===event.session.gameId&&state.session?.playerId===event.session.playerId&&state.session?.sessionToken===event.session.sessionToken;
   return {...state,status:"CONNECTING",session:event.session,view:same?state.view:null,lastError:null,pendingCommandIds:[]};
  }
  case "SOCKET_OPEN":return state.status==="CONNECTING"?{...state,status:"WAITING_VIEW",lastError:null}:state;
  case "SOCKET_CLOSED":return {...state,status:"DISCONNECTED",lastError:event.reason??null,pendingCommandIds:[]};
  case "COMMAND_SENT":return {...state,pendingCommandIds:[...state.pendingCommandIds,event.commandId]};
  case "SERVER_MESSAGE":{
   const m=event.message;
   const source=event.sourceSession;
   if(source&&(!state.session||source.gameId!==state.session.gameId||source.playerId!==state.session.playerId||source.sessionToken!==state.session.sessionToken))return state;
   if(isConnectionReplaced(m))return {...state,status:"REPLACED",lastError:"CONNECTION_REPLACED"};
   const incoming=m.type==="COMMAND_RESULT"?m.result.view:m.view;
   if(m.type!=="COMMAND_RESULT"&&m.gameId!==m.view.gameId)return state;
   const acceptance=incoming?checkAuthoritativeView(state.view,incoming,state.session?.gameId):"no-view";
   if(acceptance==="foreign"||acceptance==="invalid")return state;
   if(m.type==="GAME_VIEW"||m.type==="RESYNC_REQUIRED")return acceptance==="accepted"?{...state,status:"CONNECTED",view:m.view,lastError:null}:state;
   const r=m.result;const pending=state.pendingCommandIds.filter(id=>id!==r.commandId);
   // An old acknowledgement may release its pending ID, but never regress the
   // view or display a refusal referring to an obsolete phase/round.
   if(acceptance==="stale")return {...state,pendingCommandIds:pending};
   const status=acceptance==="accepted"?"CONNECTED":state.status;
   return r.ok?{...state,status,view:r.view,pendingCommandIds:pending,lastError:null}:{...state,status,...(r.view?{view:r.view}:{}),pendingCommandIds:pending,lastError:r.message};
  }
 }
}
export interface SocketLike {send(data:string):void;close():void}
export function makeEnvelope(state:ClientState,commandId:string,command:ClientCommand):CommandEnvelope{
 if(!state.session||!state.view)throw new Error("CLIENT_NOT_READY");
 return {commandId,gameId:state.session.gameId,playerId:state.session.playerId,expectedGameVersion:state.view.gameVersion,command};
}
export function sendCommand(socket:SocketLike,state:ClientState,commandId:string,command:ClientCommand):CommandEnvelope{
 const envelope=makeEnvelope(state,commandId,command);socket.send(JSON.stringify(envelope));return envelope;
}

export interface PlayerPanelVM {id:PlayerId;name:string;connected:boolean;constructedCards:number;isSelf:boolean}
export interface GameScreenVM {
 phase:string;round:number;version:number;identity:null|{army:string;role:string};score:number|null;
 players:PlayerPanelVM[];marketVisible:boolean;canAct:boolean;pending:boolean;
}
export function toGameScreen(view:GameView,pendingCommandIds:string[]=[]):GameScreenVM{
 return {phase:view.phase,round:view.round,version:view.gameVersion,
  identity:view.own?{army:view.own.armyId,role:view.own.roleId}:null,score:view.own?.score.totalPM??null,
  players:view.players.map(p=>({id:p.id,name:p.displayName,connected:p.isConnected,constructedCards:p.constructedCardCount,isSelf:false})),
  marketVisible:!!view.market,canAct:!!view.own,pending:pendingCommandIds.length>0};
}
export const CLIENT_BOOTSTRAP_STATUS="M4_1_THIN_CLIENT_READY" as const;
