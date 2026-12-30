import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { addPlayer, createGame, startGame, projectGameView, type GameState } from "../../../packages/game-core/src/index";
import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "../../server/src/index";
import { AccusationCommandGuard, canSendWindowCommand, accusationError, type WindowCommand } from "./accusation";
import { AccusationPanel, DecisionConfirmation } from "./AccusationPanel";
import { initialClientState, reduceClient, sendCommand } from "./index";

function fixture(): GameState {
  let game = createGame("isolated-b21");
  for (let i=1;i<=9;i++)game=addPlayer(game,{id:`p${i}`,displayName:`Player ${i}`});
  game=startGame(game,()=>0.42);
  for(const p of Object.values(game.players))p.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  game.players.p2!.private.identity={armyId:"NAVAL",roleId:"STRATEGIST"};
  game.players.p5!.private.identity={armyId:"LAND",roleId:"DOUBLE_AGENT"};
  game.players.p3!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"p4",energyCost:1,status:"REVEALED"}};
  game.players.p6!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"p1",energyCost:1,status:"PROGRAMMED"}};
  game.players.p7!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"p1",energyCost:1,status:"CANCELLED"}};
  game.players.p8!.private.military={locked:true,action:{type:"INTEL_ARMY",targetPlayerId:"p5",energyCost:3,status:"REVEALED"}};
  return {...game,phase:"ACCUSATION_WINDOW",round:1};
}
const pass:WindowCommand={type:"PASS_ACCUSATION",payload:{}};
const strategistPass:WindowCommand={type:"STRATEGIST_PASS",payload:{}};
const intervene:WindowCommand={type:"STRATEGIST_INTERVENE",payload:{attackerId:"p3"}};
const both:WindowCommand={type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"p5",accusationType:"BOTH",armyId:"LAND",roleId:"DOUBLE_AGENT"}};

describe("B2.1 authorized attack projection",()=>{
  it("projects only revealed admissible attacks and the exact authoritative attackerId",()=>{
    const game=fixture();
    const view=projectGameView(game,"p2");
    expect(view.own!.strategistIntervention!.eligibleAttacks).toEqual([{attackerId:"p3",targetPlayerId:"p4"}]);
    expect(Object.keys(view.own!.strategistIntervention!.eligibleAttacks![0]!).sort()).toEqual(["attackerId","targetPlayerId"]);
    expect(JSON.stringify(view)).not.toContain("DOUBLE_AGENT");
    expect(view).not.toHaveProperty("combat");
    for(const p of view.players)expect(Object.keys(p).sort()).toEqual(["id","displayName","isConnected","constructedCardCount"].sort());
    for(const id of ["p1","p3","p5"])expect(projectGameView(game,id).own).not.toHaveProperty("strategistIntervention");
  });
  it.each(["MILITARY_PROGRAMMING","MILITARY_REVEAL","INTEL_RESOLUTION","ROUND_END"] as const)("omits the list in %s",phase=>{
    expect(projectGameView({...fixture(),phase},"p2").own!.strategistIntervention).not.toHaveProperty("eligibleAttacks");
  });
  it("omits the list after a response or with no charge, and excludes malformed attack targets",()=>{
    const g=fixture();g.players.p2!.private.strategistIntervention.respondedThisRound=true;
    expect(projectGameView(g,"p2").own!.strategistIntervention).not.toHaveProperty("eligibleAttacks");
    g.players.p2!.private.strategistIntervention.respondedThisRound=false;
    g.players.p2!.private.strategistIntervention.charges=0;
    expect(projectGameView(g,"p2").own!.strategistIntervention).not.toHaveProperty("eligibleAttacks");
    g.players.p2!.private.strategistIntervention.charges=1;
    g.players.p3!.private.military.action!.targetPlayerId="absent";
    expect(projectGameView(g,"p2").own!.strategistIntervention!.eligibleAttacks).toEqual([]);
  });
});

describe("B2.1 client safety",()=>{
  const v=()=>projectGameView(fixture(),"p2");
  it("accepts simple and combined hypotheses, rejects missing hypotheses and self targets",()=>{
    expect(canSendWindowCommand(v(),"p2",both)).toBe(true);
    for(const command of [
      {type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"p5",accusationType:"ARMY",armyId:"LAND"}},
      {type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"p5",accusationType:"ROLE",roleId:"DOUBLE_AGENT"}}
    ] as WindowCommand[])expect(canSendWindowCommand(v(),"p2",command)).toBe(true);
    expect(canSendWindowCommand(v(),"p2",{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"p5",accusationType:"BOTH",armyId:"LAND"}})).toBe(false);
    expect(canSendWindowCommand(v(),"p2",{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"p2",accusationType:"ARMY",armyId:"AIR"}})).toBe(false);
    expect(canSendWindowCommand({...v(),phase:"MARKET"},"p2",pass)).toBe(false);
    expect(canSendWindowCommand(projectGameView(fixture(),"p1"),"p1",intervene)).toBe(false);
    expect(canSendWindowCommand(v(),"p2",{type:"STRATEGIST_INTERVENE",payload:{attackerId:"p6"}})).toBe(false);
    expect(canSendWindowCommand(v(),"p2",intervene)).toBe(true);
  });
  it("prevents simultaneous and repeated sends while keeping accusation and intervention independent",()=>{
    const guard=new AccusationCommandGuard();const view=v();const sent:string[]=[];
    for(const id of ["first","double-click"])if(guard.claim(view,"p2",id,pass))sendCommand({send:data=>sent.push(data),close:()=>{}},{...initialClientState,view,session:{gameId:view.gameId,playerId:"p2",sessionToken:""}},id,pass);
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!).expectedGameVersion).toBe(view.gameVersion);
    expect(guard.canSend(view,"p2",strategistPass)).toBe(false);
    expect(guard.settle("unrelated",true)).toBe(false);
    guard.settle("first",true);
    expect(guard.claim(view,"p2","repeat",both)).toBe(false);
    expect(guard.claim(view,"p2","strategy",intervene)).toBe(true);
    guard.settle("strategy",false);
    expect(guard.claim(view,"p2","retry",intervene)).toBe(true);
    guard.settle("retry",true);
    expect(guard.canSend(view,"p2",strategistPass)).toBe(false);
    guard.reset();expect(guard.canSend(view,"p2",pass)).toBe(true);
  });
  it.each(["INSUFFICIENT_COINS_FOR_PENALTY","ACCUSATION_ALREADY_SUBMITTED","ACCUSATION_FINGERPRINT_ALREADY_USED","STRATEGIST_ALREADY_RESPONDED","ATTACK_NOT_CANCELLABLE","VERSION_CONFLICT"])("explains refusal %s",reason=>{
    expect(accusationError(reason)).not.toBe(reason);
  });
});

describe("B2.1 UI and restoration",()=>{
  const render=(view:GameView,id="p2",pending=false)=>renderToStaticMarkup(<AccusationPanel view={view} playerId={id} connected={true} pending={pending} error="" canSend={command=>canSendWindowCommand(view,id,command)} onSubmit={()=>{}}/>);
  it("renders both panels only in the authorized phase and hides the Stratège panel from other roles",()=>{
    const html=render(projectGameView(fixture(),"p2"));
    for(const label of ["Passer mon accusation","Intervention du Stratège","Player 3 attaque Player 4","Passer mon intervention"])expect(html).toContain(label);
    expect(html).not.toContain("Player 6 attaque Player 1");
    expect(html).not.toContain("Confirmer et verrouiller");
    expect(html).not.toContain('value="p2"');
    expect(render(projectGameView(fixture(),"p1"),"p1")).not.toContain("Intervention du Stratège");
    expect(render({...projectGameView(fixture(),"p2"),phase:"MARKET"})).toBe("");
    expect(render(projectGameView(fixture(),"p2"),"p2",true)).toContain("<fieldset disabled");
  });
  it("shows an explicit empty list and an irreversible confirmation with cancel",()=>{
    const g=fixture();g.players.p3!.private.military.action!.status="CANCELLED";
    expect(render(projectGameView(g,"p2"))).toContain("Aucune attaque révélée admissible");
    const html=renderToStaticMarkup(<DecisionConfirmation summary="Passer votre intervention ?" disabled={false} onConfirm={()=>{}} onCancel={()=>{}}/>);
    for(const label of ["Passer votre intervention ?","Confirmer et verrouiller","Revenir au choix","définitif"])expect(html).toContain(label);
  });
  it("renders restored private decisions without guessing missing legacy details",()=>{
    const view=projectGameView(fixture(),"p2");
    view.own!.accusation={submitted:true,decision:"ACCUSE",accusation:{targetPlayerId:"p5",accusationType:"BOTH",armyId:"LAND",roleId:"DOUBLE_AGENT"}};
    view.own!.strategistIntervention={chargesRemaining:0,respondedThisRound:true,decision:"INTERVENE",cancelledAttackPlayerId:"p3"};
    const html=render(view);
    expect(html).toContain("Décision verrouillée : accusation");
    expect(html).toContain("Armée supposée : Terre");
    expect(html).toContain("Attaque annulée : Player 3");
    expect(html).not.toContain("<select");
    view.own!.accusation={submitted:true};
    expect(render(view)).toContain("décision enregistrée");
  });
});

describe("B2.1 existing authoritative commands in memory",()=>{
  it.each(["ARMY","ROLE","BOTH","PASS"] as const)("accepts and restores accusation %s",async kind=>{
    const game=fixture();const repo=new InMemoryGameRepository();await repo.put(game);
    const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const command:ClientCommand=kind==="PASS"?pass:{type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:"p5",accusationType:kind,...(kind!=="ROLE"?{armyId:"LAND" as const}:{}),...(kind!=="ARMY"?{roleId:"DOUBLE_AGENT" as const}:{})}};
    const result=await service.execute({gameId:game.id,playerId:"p1",commandId:"accuse",expectedGameVersion:game.version,command});
    expect(result.ok).toBe(true);
    const state=reduceClient(initialClientState,{type:"SERVER_MESSAGE",message:{type:"COMMAND_RESULT",result}});
    const restored=await service.reconnect(game.id,{playerId:"p1",send:()=>{}});
    expect(state.view).toEqual(restored);
    expect(restored!.own!.accusation!.submitted).toBe(true);
    expect(restored!.own!.accusation!.decision).toBe(kind==="PASS"?"PASS":"ACCUSE");
    const saved=(await repo.get(game.id))!;
    expect(saved.players.p1!.private.score).toEqual(game.players.p1!.private.score);
    expect(saved.combat).toEqual(game.combat);
  });
  it.each(["p3","p6","p7","combat:1:p3","PASS"])("keeps authoritative attack validation and restores decision %s",async choice=>{
    const game=fixture();const repo=new InMemoryGameRepository();await repo.put(game);
    const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const command:ClientCommand=choice==="PASS"?strategistPass:{type:"STRATEGIST_INTERVENE",payload:{attackerId:choice}};
    const env={gameId:game.id,playerId:"p2",commandId:"strategy",expectedGameVersion:game.version,command};
    const result=await service.execute(env);
    expect(result.ok).toBe(choice==="p3"||choice==="PASS");
    if(result.ok){
      const restored=await service.reconnect(game.id,{playerId:"p2",send:()=>{}});
      expect(restored!.own!.strategistIntervention!.respondedThisRound).toBe(true);
      expect(restored!.own!.strategistIntervention!.decision).toBe(choice==="PASS"?"PASS":"INTERVENE");
      expect(restored!.own!.strategistIntervention).not.toHaveProperty("eligibleAttacks");
      const saved=(await repo.get(game.id))!;
      expect(saved.players.p3!.private.military.action!.status).toBe(choice==="PASS"?"REVEALED":"CANCELLED");
      expect((await service.execute(env)).ok).toBe(true);
      expect(await repo.get(game.id)).toBe(saved);
      expect(saved.players.p2!.private.score).toEqual(game.players.p2!.private.score);
    } else expect(result.code).toBe("DOMAIN_REJECTED");
  });
});
