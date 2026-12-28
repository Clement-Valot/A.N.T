import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeViewSync, emptyPreparationChoices, shouldResetPreparationChoices } from "./view-sync";
import { initialClientState, reduceClient, makeEnvelope } from "./index";
import { TruthWaitingPanel } from "./TruthWaitingPanel";
import { MilitaryPanel } from "./MilitaryPanel";
import { AccusationPanel } from "./AccusationPanel";
import { IntelNotebookPanel } from "./IntelNotebookPanel";
import { MarketPanel } from "./MarketPanel";

const session={gameId:"fixture-a",playerId:"p1",sessionToken:"fixture-session"};
function view(version=20,round=1,gameId="fixture-a"):GameView {
  return {gameId,gameVersion:version,round,phase:"PREPARATION",
    players:[{id:"p1",displayName:"Player 1",isConnected:true,constructedCardCount:0},{id:"p5",displayName:"Player 5",isConnected:true,constructedCardCount:0}],
    own:{armyId:"AIR",roleId:"STRATEGIST",score:{cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0},
      missionDraft:{offered:[],selected:[],locked:true,replacementUsed:false},
      preparation:{ready:true,availableActions:[]},military:{locked:true,action:{type:"INTEL_ARMY",targetPlayerId:"p5",energyCost:3,status:"PROGRAMMED"}},
      accusation:{submitted:true,decision:"PASS",accusation:null},
      strategistIntervention:{chargesRemaining:0,respondedThisRound:true,decision:"INTERVENE",cancelledAttackPlayerId:"p5"},
      intelNotebook:[{attemptId:"intel:1:p1",round:1,targetPlayerId:"p5",type:"ARMY",displayedValue:"NAVAL"}]}};
}
const message=(v:GameView,type:"GAME_VIEW"|"RESYNC_REQUIRED"="GAME_VIEW"):ServerMessage=>({type,gameId:v.gameId,gameVersion:v.gameVersion,view:v});

describe("M4.6 C authoritative socket identity and ordering",()=>{
  it.each(["GAME_VIEW","RESYNC_REQUIRED","COMMAND_RESULT"] as const)("rejects an older %s after a newer round view",type=>{
    const sync=new AuthoritativeViewSync();const epoch=sync.begin("p1","3001");
    expect(sync.receive(epoch,message(view(30,2))).status).toBe("accepted");
    const old=view(29,1);
    const incoming:ServerMessage=type==="COMMAND_RESULT"?{type,result:{ok:true,commandId:"old",gameVersion:29,view:old}}:message(old,type);
    expect(sync.receive(epoch,incoming)).toEqual({status:"stale"});
    expect(sync.receive(epoch,message(view(30,2),"RESYNC_REQUIRED")).status).toBe("accepted");
  });
  it("pins the game for a connection and rejects conflicting envelope identity and invalid versions",()=>{
    const sync=new AuthoritativeViewSync();const epoch=sync.begin("p1","3001","fixture-a");
    expect(sync.receive(epoch,message(view(100,1,"fixture-b"))).status).toBe("foreign");
    expect(sync.receive(epoch,{...message(view()),gameId:"foreign"} as ServerMessage).status).toBe("foreign");
    expect(sync.receive(epoch,message(view(-1))).status).toBe("invalid");
    expect(sync.receive(epoch,message(view(20))).status).toBe("accepted");
    expect(sync.receive(epoch,message(view(200,1,"fixture-b"))).status).toBe("foreign");
  });
  it("rejects callbacks from old connections even if they contain higher versions or private data",()=>{
    const sync=new AuthoritativeViewSync();const old=sync.begin("p1","3001");sync.receive(old,message(view()));
    const current=sync.begin("p5","3001");
    expect(sync.receive(old,message(view(999)))).toEqual({status:"foreign"});
    expect(sync.isActive(old)).toBe(false);expect(sync.isActive(current)).toBe(true);
    sync.end(old);expect(sync.isActive(current)).toBe(true);
    const own=view(5);own.own!.roleId="DOUBLE_AGENT";
    expect(sync.receive(current,message(own))).toEqual({status:"accepted",view:own});
    expect(own.own!.intelNotebook).toHaveLength(1);
  });
  it("retains the version floor on same-player reconnect but restores private decisions from the new server reply",()=>{
    const sync=new AuthoritativeViewSync();const first=sync.begin("p1","3001");sync.receive(first,message(view(30)));
    sync.end(first);expect(sync.receive(first,message(view(50))).status).toBe("foreign");
    const next=sync.begin("p1","3001");
    expect(sync.receive(next,message(view(29),"RESYNC_REQUIRED"))).toEqual({status:"stale"});
    const restored=view(30);
    const received=sync.receive(next,message(restored,"RESYNC_REQUIRED"));
    expect(received.view).toBe(restored);
    expect(received.view!.own!.military.locked).toBe(true);
    expect(received.view!.own!.accusation!.submitted).toBe(true);
    expect(received.view!.own!.strategistIntervention!.respondedThisRound).toBe(true);
    expect(received.view!.own!.intelNotebook).toHaveLength(1);
  });
  it("permits a lower version for a new game or endpoint without retaining the previous player's own view",()=>{
    const sync=new AuthoritativeViewSync();const first=sync.begin("p1","3001");sync.receive(first,message(view(500)));
    const other=sync.begin("p1","3000");
    const otherGame=view(3,1,"fixture-b");otherGame.own!.intelNotebook=[];
    expect(sync.receive(other,message(otherGame))).toEqual({status:"accepted",view:otherGame});
    const changed=sync.begin("p5","3000");
    const replacement=view(1,1,"fixture-b");replacement.own=null;
    expect(sync.receive(changed,message(replacement))).toEqual({status:"accepted",view:replacement});
    expect(sync.receive(other,message(otherGame)).status).toBe("foreign");
  });
  it("keeps no-view refusals separate from views without fabricating state",()=>{
    const sync=new AuthoritativeViewSync();const epoch=sync.begin("p1","3001");
    expect(sync.receive(epoch,{type:"COMMAND_RESULT",result:{ok:false,commandId:"missing",code:"GAME_NOT_FOUND",message:"GAME_NOT_FOUND"}})).toEqual({status:"no-view"});
  });
});

describe("M4.6 C reducer compatibility",()=>{
  it("never regresses on a stale result, but clears its pending command without reviving old errors",()=>{
    const current=view(30,2);
    const state={...initialClientState,status:"CONNECTED" as const,session,view:current,pendingCommandIds:["old"]};
    const next=reduceClient(state,{type:"SERVER_MESSAGE",sourceSession:session,message:{type:"COMMAND_RESULT",result:{ok:false,commandId:"old",code:"VERSION_CONFLICT",message:"old phase error",view:view(29),gameVersion:29}}});
    expect(next.view).toBe(current);expect(next.pendingCommandIds).toEqual([]);expect(next.lastError).toBeNull();
    expect(makeEnvelope(next,"new",{type:"PASS_PREPARATION",payload:{}}).expectedGameVersion).toBe(30);
  });
  it("clears cached private data on player, game or token change and rejects foreign-session messages",()=>{
    const previous={...initialClientState,session,view:view(),pendingCommandIds:["old"]};
    for(const changed of [{...session,playerId:"p5"},{...session,gameId:"fixture-b"},{...session,sessionToken:"new-session"}]){
      const connecting=reduceClient(previous,{type:"CONNECTING",session:changed});
      expect(connecting.view).toBeNull();expect(connecting.pendingCommandIds).toEqual([]);
      expect(reduceClient(connecting,{type:"SERVER_MESSAGE",sourceSession:session,message:message(view(500))})).toBe(connecting);
    }
  });
  it("accepts a fresh authoritative view and preserves its private records as received",()=>{
    const previous={...initialClientState,session,view:view(20)};const incoming=view(21,2);
    const restored=reduceClient(previous,{type:"SERVER_MESSAGE",sourceSession:session,message:message(incoming,"RESYNC_REQUIRED")});
    expect(restored.view).toBe(incoming);expect(restored.view!.own).toBe(incoming.own);
    expect(reduceClient(restored,{type:"SERVER_MESSAGE",message:message(view(22,2,"fixture-b"))})).toBe(restored);
  });
});

describe("M4.6 C preparation reset and phase presentation",()=>{
  it("resets only temporary selections on first view, new round or game, never authoritative private records",()=>{
    const previous=view(20,1);const next=view(30,2);
    const chosen={spyTargetId:"p5",coverType:"ROLE" as const,coverValue:"SPY"};
    expect(shouldResetPreparationChoices(previous,view(21,1))).toBe(false);
    expect(shouldResetPreparationChoices(previous,next)).toBe(true);
    expect(shouldResetPreparationChoices(previous,view(1,1,"fixture-b"))).toBe(true);
    expect(shouldResetPreparationChoices(null,next)).toBe(true);
    const reset=shouldResetPreparationChoices(previous,next)?emptyPreparationChoices():chosen;
    expect(reset).toEqual({spyTargetId:"",coverType:"ARMY",coverValue:""});
    expect(next.own!.military.locked).toBe(true);expect(next.own!.intelNotebook).toHaveLength(1);
    const sync=new AuthoritativeViewSync();const epoch=sync.begin("p1","3001");sync.receive(epoch,message(next));
    expect(sync.receive(epoch,message(previous)).view).toBeUndefined();
  });
  it("shows a clear Truth waiting state without form, secrets or premature ranking",()=>{
    const truth={...view(),phase:"TRUTH_PHASE" as const,truth:{submitted:false}};
    const html=renderToStaticMarkup(<TruthWaitingPanel view={truth}/>);
    expect(html).toContain("Instant de Vérité");expect(html).toContain("formulaire de réponse n’est pas encore disponible");
    expect(html).not.toContain("<form");expect(html).not.toContain("NAVAL"); expect(html).not.toContain("Naval");expect(html).not.toContain("STRATEGIST");
    expect(renderToStaticMarkup(<TruthWaitingPanel view={{...truth,truth:{submitted:true}}}/>)).toContain("déjà verrouillée");
    expect(renderToStaticMarkup(<TruthWaitingPanel view={view()}/>)).toBe("");
  });
  it("keeps existing locked military, accusation, Strategist, Market and notebook panels usable",()=>{
    const v=view();
    expect(renderToStaticMarkup(<MilitaryPanel view={{...v,phase:"MILITARY_PROGRAMMING"}} playerId="p1" canProgram={false} pending={false} error="" onSubmit={()=>{}}/>)).toContain("Action verrouillée");
    const accusations=renderToStaticMarkup(<AccusationPanel view={{...v,phase:"ACCUSATION_WINDOW"}} playerId="p1" connected={true} pending={false} error="" canSend={()=>false} onSubmit={()=>{}}/>);
    expect(accusations).toContain("Décision verrouillée : passage");expect(accusations).toContain("Attaque annulée");
    expect(renderToStaticMarkup(<MarketPanel view={{...v,phase:"MARKET",market:{activePlayerId:"p1",rows:[]}}} playerId="p1" canPass={true} pending={false} onPass={()=>{}}/>)).toContain("C’est votre tour");
    const notebook=renderToStaticMarkup(<IntelNotebookPanel view={{...v,phase:"TRUTH_PHASE"}}/>);
    expect(notebook).toContain("Naval");expect(notebook).not.toContain("STRATEGIST");
  });
});
