import {describe,it,expect} from "vitest";
import {initialClientState,reduceClient,type ClientState} from "./index";
import {projectGameView} from "../../../packages/game-core/src/index";
import {truthFixture} from "../../server/src/truth141.fixture";
import {CommandRecovery} from "./command-recovery";
import type {ServerMessage,CommandEnvelope} from "../../../packages/protocol/src/index";
const view=projectGameView(truthFixture(),"player-1");
const session={gameId:view.gameId,playerId:"player-1",sessionToken:"fiction-only"};
const state=():ClientState=>({...initialClientState,status:"CONNECTED",view,session,pendingCommandIds:["engaged-original"]});
const revoked:ServerMessage={type:"COMMAND_RESULT",result:{ok:false,commandId:"engaged-original",code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"}};
describe("141Y revoked connection status",()=>{
 it("marks the existing authoritative refusal as replaced, without treating it as a game rejection",()=>{
  const s=reduceClient(state(),{type:"SERVER_MESSAGE",message:revoked});expect(s.status).toBe("REPLACED");expect(s.view).toEqual(view);expect(s.pendingCommandIds).toEqual(["engaged-original"]);
 });
 it.each(["close","open","view","ack"])("does not revive a revoked transport on a late %s",kind=>{
  const s=reduceClient(state(),{type:"SERVER_MESSAGE",message:revoked});
  const next=kind==="close"?reduceClient(s,{type:"SOCKET_CLOSED"}):kind==="open"?reduceClient(s,{type:"SOCKET_OPEN"}):reduceClient(s,{type:"SERVER_MESSAGE",message:kind==="view"?{type:"GAME_VIEW",gameId:view.gameId,gameVersion:view.gameVersion+1,view:{...view,gameVersion:view.gameVersion+1}}:{type:"COMMAND_RESULT",result:{ok:true,commandId:"engaged-original",view,gameVersion:view.gameVersion}}});
  expect(next).toEqual(s);
 });
 it("resumes only after explicit CONNECTING, then authoritative synchronization",()=>{
  const revokedState=reduceClient(state(),{type:"SERVER_MESSAGE",message:revoked}),connecting=reduceClient(revokedState,{type:"CONNECTING",session});expect(connecting.status).toBe("CONNECTING");
  expect(reduceClient(connecting,{type:"SERVER_MESSAGE",message:{type:"RESYNC_REQUIRED",gameId:view.gameId,gameVersion:view.gameVersion,view}}).status).toBe("CONNECTED");
 });
 it("keeps ordinary network closure distinct and ignores a foreign session refusal",()=>{
  expect(reduceClient(state(),{type:"SOCKET_CLOSED",reason:"network"}).status).toBe("DISCONNECTED");expect(reduceClient(state(),{type:"SERVER_MESSAGE",message:revoked,sourceSession:{...session,playerId:"player-2"}})).toEqual(state());
  const mismatch:ServerMessage={type:"COMMAND_RESULT",result:{ok:false,commandId:"probe",code:"UNAUTHORIZED",message:"SESSION_COMMAND_MISMATCH"}};expect(reduceClient(state(),{type:"SERVER_MESSAGE",message:mismatch}).status).toBe("CONNECTED");
 });
 it("retains an accepted or unaccepted original envelope until a real matching result after explicit reconnect",()=>{
  const r=new CommandRecovery(),e:CommandEnvelope={gameId:view.gameId,playerId:session.playerId,expectedGameVersion:view.gameVersion,commandId:"engaged-original",command:{type:"PASS_PREPARATION",payload:{}}};r.capture(e);
  expect(r.settle(revoked.result!)).toBe(false);expect(r.isUncertain()).toBe(true);const frames:string[]=[];expect(r.recover({send:raw=>frames.push(raw)},view,session.playerId)).toBe(true);expect(frames).toEqual([JSON.stringify(e)]);
 });
});
