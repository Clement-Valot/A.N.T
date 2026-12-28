import {describe,it,expect} from "vitest";
import {truthFixture,truthSubmission} from "../../server/src/truth141.fixture";
import {projectGameView} from "../../../packages/game-core/src/index";
import {TruthCommandGuard} from "./truth";
import {CommandRecovery} from "./command-recovery";

describe("141X truth original-envelope recovery",()=>{
 it.each(["locked","ended","round","player","game"])("retires obsolete UI pending on %s without losing the original request",kind=>{
  const g=truthFixture(),v=projectGameView(g,"player-1"),guard=new TruthCommandGuard(),recovery=new CommandRecovery();
  const e={gameId:g.id,playerId:"player-1",commandId:"truth-original",expectedGameVersion:g.version,command:truthSubmission(g,"player-1")};
  expect(guard.claim(v,e.playerId,e.commandId,e.command)).toBe(true);expect(guard.claim(v,e.playerId,"second",e.command)).toBe(false);recovery.capture(e);recovery.markUncertain();
  const next={...v,...(kind==="locked"?{truth:{submitted:true}}:kind==="ended"?{phase:"GAME_ENDED" as const}:kind==="round"?{round:8}:kind==="game"?{gameId:"isolated-other"}:{})};
  const player=kind==="player"?"player-2":e.playerId;expect(guard.observe(next,player)).toBe(true);expect(guard.settle(e.commandId,true)).toBe(false);
  recovery.context(next,player);
  if(kind==="player"||kind==="game"){expect(recovery.hasPending()).toBe(false);return;}
  const frames:string[]=[];expect(recovery.recover({send:raw=>frames.push(raw)},next,player)).toBe(true);expect(frames).toEqual([JSON.stringify(e)]);
 });
 it("keeps pending on unrelated views and ACKs; settles only the matching authoritative result",()=>{
  const g=truthFixture(),v=projectGameView(g,"player-1"),guard=new TruthCommandGuard(),r=new CommandRecovery(),command=truthSubmission(g,"player-1");
  const e={gameId:g.id,playerId:"player-1",commandId:"same-id",expectedGameVersion:g.version,command};guard.claim(v,e.playerId,e.commandId,command);r.capture(e);
  expect(guard.observe({...v,gameVersion:v.gameVersion+1},e.playerId)).toBe(false);
  expect(r.settle({ok:false,commandId:"late-other",code:"DOMAIN_REJECTED",message:"INVALID_PHASE",view:v,gameVersion:v.gameVersion})).toBe(false);expect(r.hasPending()).toBe(true);
  expect(r.settle({ok:false,commandId:e.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"})).toBe(false);expect(r.isUncertain()).toBe(true);
  const locked={...v,gameVersion:v.gameVersion+1,truth:{submitted:true}};expect(r.settle({ok:true,commandId:e.commandId,duplicate:true,view:locked,gameVersion:locked.gameVersion})).toBe(true);expect(r.hasPending()).toBe(false);
 });
});
