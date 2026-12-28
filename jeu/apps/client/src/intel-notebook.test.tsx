import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { addPlayer, createGame, projectGameView, type GameState } from "../../../packages/game-core/src/index";
import type { GameView, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "../../server/src/index";
import { IntelNotebookPanel } from "./IntelNotebookPanel";
import { initialClientState, reduceClient } from "./index";

function fixture(): GameState {
  let game=createGame("isolated-notebook");
  for(const id of ["p1","p5"])game=addPlayer(game,{id,displayName:id==="p5"?"Joueur 5":"Joueur 1"});
  game.players.p1!.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  game.players.p5!.private.identity={armyId:"LAND",roleId:"DOUBLE_AGENT"};
  game.players.p5!.private.intelRole.coverType="ARMY";
  game.players.p5!.private.intelRole.coverValue="NAVAL";
  game.players.p1!.private.military={locked:true,action:{type:"INTEL_ARMY",targetPlayerId:"p5",energyCost:3,status:"PROGRAMMED"}};
  return {...game,round:1,phase:"MILITARY_PROGRAMMING"};
}
function delivered(): GameState {
  const game=fixture();
  game.players.p1!.private.intelNotebook=[{attemptId:"intel:1:p1",round:1,targetPlayerId:"p5",type:"ARMY",displayedValue:"NAVAL"}];
  return {...game,phase:"ROUND_END"};
}
const render=(view:GameView)=>renderToStaticMarkup(<IntelNotebookPanel view={view}/>);

describe("M4.5 B3 private intel notebook",()=>{
  it("shows an explicit empty state, including older views without the optional notebook",()=>{
    const view=projectGameView(fixture(),"p1");
    expect(render(view)).toContain("Aucun renseignement livré pour le moment.");
    delete view.own!.intelNotebook;
    expect(render(view)).toContain("Aucun renseignement livré pour le moment.");
    expect(render({...view,own:null})).toContain("aucune vue personnelle reçue");
  });
  it("renders a delivered value and its target, type and round without revealing the falsehood",()=>{
    const html=render(projectGameView(delivered(),"p1"));
    for(const value of ["Carnet de renseignements","Joueur 5","Armée","Naval","Manche","<dd>1</dd>"])expect(html).toContain(value);
    for(const hidden of ["DOUBLE_AGENT", "Agent Double","LAND", "Terre","cover","resolutionSource","falsifié","couverture","intel:1:p1"])expect(html).not.toContain(hidden);
  });
  it("shows multiple authoritative entries and preserves a zero force value",()=>{
    const game=delivered();
    game.players.p1!.private.intelNotebook.push(
      {attemptId:"intel:2:p1",round:2,targetPlayerId:"p5",type:"FORCE",displayedValue:0},
      {attemptId:"intel:3:p1",round:3,targetPlayerId:"p5",type:"ROLE",displayedValue:"SPY"}
    );
    const html=render(projectGameView(game,"p1"));
    expect(html.match(/class="intel-notebook-entry"/g)).toHaveLength(3);
    for(const value of ["Force","<dd>0</dd>","Rôle","Espion","<dd>3</dd>"])expect(html).toContain(value);
  });
  it("renders new GAME_VIEW and COMMAND_RESULT views without merging or fabricating entries",()=>{
    let state=reduceClient(initialClientState,{type:"SERVER_MESSAGE",message:{type:"GAME_VIEW",gameId:"isolated-notebook",gameVersion:1,view:projectGameView(fixture(),"p1")}});
    expect(render(state.view!)).toContain("Aucun renseignement livré");
    const updated={...projectGameView(delivered(),"p1"),gameVersion:2};
    state=reduceClient(state,{type:"SERVER_MESSAGE",message:{type:"GAME_VIEW",gameId:updated.gameId,gameVersion:2,view:updated}});
    expect(render(state.view!)).toContain("Naval");
    state=reduceClient(state,{type:"SERVER_MESSAGE",message:{type:"COMMAND_RESULT",result:{ok:true,commandId:"fixture-only",gameVersion:2,view:updated}}});
    expect(render(state.view!).match(/class="intel-notebook-entry"/g)).toHaveLength(1);
    state=reduceClient(state,{type:"SERVER_MESSAGE",message:{type:"GAME_VIEW",gameId:updated.gameId,gameVersion:3,view:{...updated,gameVersion:3,own:null}}});
    expect(render(state.view!)).not.toContain("NAVAL"); expect(render(state.view!)).not.toContain("Naval");
  });
  it("restores only the current recipient's notebook from an in-memory reconnect",async()=>{
    const game=delivered();
    const repo=new InMemoryGameRepository();await repo.put(game);
    const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const messages:ServerMessage[]=[];
    await service.reconnect(game.id,{playerId:"p1",send:message=>messages.push(message)});
    const state=reduceClient(initialClientState,{type:"SERVER_MESSAGE",message:messages[0]!});
    expect(messages[0]!.type).toBe("RESYNC_REQUIRED");
    expect(render(state.view!)).toContain("Naval");
    const other=await service.reconnect(game.id,{playerId:"p5",send:()=>{}});
    expect(render(other!)).toContain("Aucun renseignement livré");
    expect(render(other!)).not.toContain("NAVAL"); expect(render(other!)).not.toContain("Naval");
  });
  it("never presents programmed or pending intel as received, nor a different player's notebook",()=>{
    const game=fixture();
    game.intel.pendingDeliveries=[{attemptId:"pending",round:1,targetPlayerId:"p5",type:"ARMY",displayedValue:"NAVAL"}];
    game.players.p5!.private.intelNotebook=[{attemptId:"other",round:1,targetPlayerId:"p1",type:"ROLE",displayedValue:"SABOTEUR"}];
    const html=render(projectGameView(game,"p1"));
    expect(html).toContain("Aucun renseignement livré");
    expect(html).not.toContain("NAVAL"); expect(html).not.toContain("Naval");
    expect(html).not.toContain("SABOTEUR"); expect(html).not.toContain("Saboteur");
  });
  it("renders an unknown target by its authoritative ID and ignores extra provenance metadata",()=>{
    const view=projectGameView(delivered(),"p1");
    const entry=view.own!.intelNotebook![0]!;
    entry.targetPlayerId="unknown-player";
    Object.assign(entry,{resolutionSource:"DOUBLE_AGENT_COVER",serverValue:"LAND",coverConsumed:true});
    const html=render(view);
    expect(html).toContain("unknown-player");
    expect(html).toContain("Naval");
    for(const hidden of ["DOUBLE_AGENT_COVER","LAND", "Terre","coverConsumed","resolutionSource"])expect(html).not.toContain(hidden);
  });
});
