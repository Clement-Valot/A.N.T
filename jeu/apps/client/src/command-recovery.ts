import type {CommandEnvelope,CommandResult,GameView,ClientCommand} from "../../../packages/protocol/src/index";
import {makeEnvelope,type ClientState,type SocketLike} from "./index";

/** Memory-only, session-bound immutable envelope. No credentials or snapshot.
 * Retransmission is explicit and keeps the original ID, payload AND version.
 */
export class CommandRecovery {
  private session="";
  private record:{raw:string;envelope:CommandEnvelope;state:"waiting"|"uncertain"}|null=null;
  bindSession(session:string){if(this.session!==session){this.session=session;this.record=null;}}
  hasPending(){return !!this.record;}
  isUncertain(){return this.record?.state==="uncertain";}
  action(){return this.record?.envelope.command.type??null;}
  capture(envelope:CommandEnvelope){
    if(this.record)throw new Error("RECOVERY_ALREADY_PENDING");
    const raw=JSON.stringify(envelope);
    this.record={raw,envelope:JSON.parse(raw) as CommandEnvelope,state:"waiting"};
  }
  markUncertain(){if(this.record)this.record.state="uncertain";}
  context(view:GameView,playerId:string){
    if(this.record&&(this.record.envelope.gameId!==view.gameId||this.record.envelope.playerId!==playerId))this.record=null;
  }
  canRecover(view:GameView|null,playerId:string){return !!this.record&&this.isUncertain()&&!!view?.own&&view.gameId===this.record.envelope.gameId&&playerId===this.record.envelope.playerId;}
  sendOriginal(socket:Pick<SocketLike,"send">){
    if(!this.record)throw new Error("NO_PENDING_COMMAND");
    this.record.state="waiting";
    try{socket.send(this.record.raw);}catch(error){this.markUncertain();throw error;}
  }
  recover(socket:Pick<SocketLike,"send">,view:GameView|null,playerId:string):boolean {
    if(!this.canRecover(view,playerId))return false;
    this.sendOriginal(socket);return true;
  }
  /** A matching authoritative ACK, not a resource/card inference, settles it.
   * A refusal without a usable view cannot certify the old game's outcome.
   */
  settle(result:CommandResult):boolean {
    const original=this.record?.envelope;
    if(!original||original.commandId!==result.commandId)return false;
    if(!result.view||result.view.gameId!==original.gameId||result.gameVersion!==result.view.gameVersion){this.markUncertain();return false;}
    if(!result.ok&&result.code!=="DOMAIN_REJECTED"&&result.code!=="VERSION_CONFLICT"){this.markUncertain();return false;}
    if(!result.ok&&result.code==="VERSION_CONFLICT"&&result.view.gameVersion<=original.expectedGameVersion){this.markUncertain();return false;}
    this.record=null;return true;
  }
}
export function sendRecoverableCommand(socket:Pick<SocketLike,"send">,state:ClientState,id:string,command:ClientCommand,recovery:CommandRecovery){
  const envelope=makeEnvelope(state,id,command);
  recovery.capture(envelope);recovery.sendOriginal(socket);return envelope;
}
