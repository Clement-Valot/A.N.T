import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import type {GameView,ServerMessage} from "../../../packages/protocol/src/index";
import {initialClientState,reduceClient,makeEnvelope} from "./index";
import {AuthoritativeViewSync} from "./view-sync";
import {CommandRecovery} from "./command-recovery";
import {ConnectionWaitingPanel,connectionStatusLabel} from "./ConnectionWaitingPanel";

const session={gameId:"waiting-fixture",playerId:"player-1",sessionToken:"fiction-secret"};
const view:GameView={gameId:session.gameId,gameVersion:3,round:1,phase:"PREPARATION",players:[],own:null};
const message:ServerMessage={type:"GAME_VIEW",gameId:view.gameId,gameVersion:view.gameVersion,view};
const connecting=()=>reduceClient(initialClientState,{type:"CONNECTING",session});
const waiting=()=>reduceClient(connecting(),{type:"SOCKET_OPEN"});

describe("144B first authoritative projection",()=>{
  it("does not make an open transport ready or invent a view",()=>{
    const state=waiting();
    expect(state.status).toBe("WAITING_VIEW");expect(state.view).toBeNull();
    expect(()=>makeEnvelope(state,"blocked",{type:"PASS_PREPARATION",payload:{}})).toThrow("CLIENT_NOT_READY");
    expect(connectionStatusLabel(state.status)).toContain("synchronisation en attente");
  });
  it.each(["GAME_VIEW","RESYNC_REQUIRED","COMMAND_RESULT"] as const)("becomes ready after a valid %s projection",type=>{
    const incoming:ServerMessage=type==="COMMAND_RESULT"?{type,result:{ok:true,commandId:"original",gameVersion:view.gameVersion,view}}:{...message,type};
    const ready=reduceClient(waiting(),{type:"SERVER_MESSAGE",message:incoming,sourceSession:session});
    expect(ready.status).toBe("CONNECTED");expect(ready.view).toBe(view);
    expect(reduceClient(ready,{type:"SOCKET_OPEN"})).toBe(ready);
  });
  it("keeps waiting on a no-view refusal, foreign game or invalid version",()=>{
    const state=waiting();
    const refusal:ServerMessage={type:"COMMAND_RESULT",result:{ok:false,commandId:"missing",code:"GAME_NOT_FOUND",message:"GAME_NOT_FOUND"}};
    expect(reduceClient(state,{type:"SERVER_MESSAGE",message:refusal}).status).toBe("WAITING_VIEW");
    for(const bad of [{...view,gameId:"other"},{...view,gameVersion:-1}]){
      expect(reduceClient(state,{type:"SERVER_MESSAGE",message:{type:"GAME_VIEW",gameId:bad.gameId,gameVersion:bad.gameVersion,view:bad}})).toBe(state);
    }
  });
  it("ignores old epoch views and close events during an explicit reconnect",()=>{
    const sync=new AuthoritativeViewSync(),old=sync.begin(session.playerId,"fixture-endpoint");
    const current=sync.begin(session.playerId,"fixture-endpoint");
    expect(sync.isActive(old)).toBe(false);
    expect(sync.receive(old,message)).toEqual({status:"foreign"});
    sync.end(old);expect(sync.isActive(current)).toBe(true);
    expect(sync.receive(current,message).view).toBe(view);
  });
  it("allows explicit reconnect after closure before the first projection",()=>{
    const closed=reduceClient(waiting(),{type:"SOCKET_CLOSED"});
    expect(closed.status).toBe("DISCONNECTED");expect(closed.view).toBeNull();
    expect(reduceClient(closed,{type:"SOCKET_OPEN"})).toBe(closed);
    expect(reduceClient(reduceClient(closed,{type:"CONNECTING",session}),{type:"SOCKET_OPEN"}).status).toBe("WAITING_VIEW");
  });
  it("retains the uncertain original without sending on reconnect or projection arrival",()=>{
    const recovery=new CommandRecovery(),sync=new AuthoritativeViewSync();
    const key=JSON.stringify([session.playerId,"fixture-endpoint"]);
    recovery.bindSession(key);
    const envelope={gameId:view.gameId,playerId:session.playerId,expectedGameVersion:2,commandId:"original",command:{type:"PASS_PREPARATION" as const,payload:{}}};
    recovery.capture(envelope);recovery.markUncertain();recovery.bindSession(key);
    const epoch=sync.begin(session.playerId,"fixture-endpoint");
    const received=sync.receive(epoch,message);recovery.context(received.view!,session.playerId);
    expect(recovery.hasPending()).toBe(true);expect(recovery.isUncertain()).toBe(true);
    const sent:string[]=[];expect(sent).toEqual([]);
    recovery.sendOriginal({send:raw=>sent.push(raw)});expect(sent).toEqual([JSON.stringify(envelope)]);
  });
  it("renders an explicit retry and pending notice without credentials or private game data",()=>{
    let retries=0;
    const element=ConnectionWaitingPanel({pending:true,onRetry:()=>{retries++;}});
    const html=renderToStaticMarkup(element);
    expect(html).toContain("En attente de la partie");expect(html).toContain("Relancer la connexion");
    expect(html).toContain("ne sera pas retransmise automatiquement");
    expect(html).not.toContain(session.sessionToken);expect(html).not.toContain(session.gameId);
    expect(html).not.toContain("ws://");expect(retries).toBe(0);
  });
});
