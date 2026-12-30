import { describe, expect, it, vi } from "vitest";
import {
  addPlayer, createGame, startGame, doubleAgentPrepareCover, programMilitaryAction,
  passAccusation, strategistPassIntervention, type GameState
} from "../../../packages/game-core/src/index";
import type { ClientCommand, CommandEnvelope, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";

function fixture(): GameState {
  let game = createGame("isolated-orchestration","ANT_MVP_1");
  for (let i = 1; i <= 9; i++) game = addPlayer(game, { id: `p${i}`, displayName: `Player ${i}` });
  game = startGame(game, () => 0.42);
  for (const player of Object.values(game.players)) {
    player.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
    player.resources.energy = 3;
  }
  game.players.p2!.private.identity = { armyId: "AIR", roleId: "STRATEGIST" };
  game.players.p5!.private.identity = { armyId: "LAND", roleId: "DOUBLE_AGENT" };
  game = { ...game, phase: "PREPARATION", round: 1 };
  game = doubleAgentPrepareCover(game, "p5", "ARMY", "NAVAL");
  return { ...game, phase: "MILITARY_PROGRAMMING" };
}
function programEight(): GameState {
  let game = programMilitaryAction(fixture(), "p1", "INTEL_ARMY", "p5");
  for (let i = 2; i <= 8; i++) game = programMilitaryAction(game, `p${i}`, "EXERCISE");
  return game;
}
function accusationWindow(): GameState {
  return resolveAutomaticMilitaryPhases(programMilitaryAction(programEight(), "p9", "EXERCISE"));
}
function awaitingStrategist(): GameState {
  let game = accusationWindow();
  for (const id of Object.keys(game.players)) game = passAccusation(game, id);
  return game;
}
async function setup(game: GameState) {
  const repo = new InMemoryGameRepository();
  await repo.put(game);
  const hub = new ConnectionHub();
  const service = new AuthoritativeGameService(repo, hub);
  const execute = async (playerId: string, command: ClientCommand, commandId: string): Promise<CommandEnvelope> => ({
    gameId: game.id, playerId, commandId, expectedGameVersion: (await repo.get(game.id))!.version, command
  });
  return { repo, hub, service, execute };
}

describe("M4.5 B1 automatic military phases", () => {
  it("waits for nine locks, then reveals once and stops for accusations", () => {
    const eight = programEight();
    expect(eight.phase).toBe("MILITARY_PROGRAMMING");
    expect(resolveAutomaticMilitaryPhases(eight)).toBe(eight);
    const nine = programMilitaryAction(eight, "p9", "EXERCISE");
    expect(nine.phase).toBe("MILITARY_REVEAL");
    expect(nine.players.p1!.resources.energy).toBe(3);
    const revealed = resolveAutomaticMilitaryPhases(nine);
    expect(revealed.phase).toBe("ACCUSATION_WINDOW");
    expect(revealed.players.p1!.resources).toMatchObject({ energy: 0, committedEnergy: 0 });
    expect(revealed.players.p1!.private.military.action!.status).toBe("REVEALED");
    expect(revealed.intel.attempts).toEqual([]);
    expect(resolveAutomaticMilitaryPhases(revealed)).toBe(revealed);
    expect(nine.players.p1!.resources.energy).toBe(3);
  });

  it("never skips accusations or the Strategist, regardless of response order", () => {
    let game = accusationWindow();
    game = strategistPassIntervention(game, "p2");
    for (let i = 1; i <= 8; i++) game = passAccusation(game, `p${i}`);
    expect(resolveAutomaticMilitaryPhases(game)).toBe(game);
    expect(game.phase).toBe("ACCUSATION_WINDOW");
    const allPassed = awaitingStrategist();
    expect(allPassed.phase).toBe("ACCUSATION_WINDOW");
    expect(resolveAutomaticMilitaryPhases(allPassed)).toBe(allPassed);
    expect(passAccusation(game, "p9").phase).toBe("INTEL_RESOLUTION");
  });

  it("delivers NAVAL exactly once before entering the next preparation", async () => {
    const initial = awaitingStrategist();
    const before = JSON.stringify(initial);
    const { repo, hub, service, execute } = await setup(initial);
    const commit=vi.spyOn(repo,"compareAndSwap");
    const messages: Record<string, ServerMessage[]> = { p1: [], p3: [], p5: [] };
    for (const playerId of Object.keys(messages)) hub.connect(initial.id, { playerId, send: message => messages[playerId]!.push(message) });
    const env = await execute("p2", { type: "STRATEGIST_PASS", payload: {} }, "finish");
    const result = await service.execute(env);
    expect(result.ok).toBe(true);
    const finished = (await repo.get(initial.id))!;
    expect(finished.phase).toBe("PREPARATION");
    expect(finished.round).toBe(2);
    expect(finished.players.p1!.resources.energy).toBe(1);
    expect(finished.players.p1!.resources.coins).toBe(initial.players.p1!.resources.coins+1);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith(finished,initial.version);
    expect(finished.players.p1!.private.intelNotebook).toHaveLength(1);
    expect(finished.players.p1!.private.intelNotebook[0]).toMatchObject({ targetPlayerId: "p5", type: "ARMY", displayedValue: "NAVAL" });
    expect(finished.intel.pendingDeliveries).toEqual([]);
    expect(finished.intel.attempts).toHaveLength(1);
    expect(finished.intel.attempts[0]!.resolutionSource).toBe("DOUBLE_AGENT_COVER");
    expect(finished.players.p5!.private.intelRole.doubleAgentCoverCharges).toBe(1);
    expect(finished.players.p5!.private.intelRole.coverType).toBeUndefined();
    expect(finished.players.p3!.private.missionProgress.exercisesResolved).toBe(1);
    expect(JSON.stringify(initial)).toBe(before);
    expect(resolveAutomaticMilitaryPhases(finished)).toBe(finished);
    const replay = await service.execute(env);
    expect(replay.ok && replay.duplicate).toBe(true);
    expect(await repo.get(initial.id)).toBe(finished);
    expect(commit).toHaveBeenCalledTimes(1);
    for (const playerId of Object.keys(messages)) expect(messages[playerId]).toHaveLength(1);
    const ownMessage = messages.p1![0]!;
    expect(ownMessage.type).toBe("GAME_VIEW");
    if (ownMessage.type === "GAME_VIEW") {
      expect(ownMessage.view.own?.intelNotebook).toHaveLength(1);
      expect(JSON.stringify(ownMessage.view)).not.toContain("resolutionSource");
      expect(JSON.stringify(ownMessage.view)).not.toContain("DOUBLE_AGENT");
      expect(ownMessage.view.players.find(player => player.id === "p5")).toEqual({ id: "p5", displayName: "Player 5", constructedCardCount: 0, isConnected: true });
    }
    const otherMessage = messages.p3![0]!;
    if (otherMessage.type === "GAME_VIEW") {
      expect(otherMessage.view.own?.intelNotebook).toEqual([]);
      expect(JSON.stringify(otherMessage.view)).not.toContain("NAVAL");
    }
  });

  it("integrates reveal before the single atomic commit and makes a replay harmless", async () => {
    const initial = programEight();
    const { repo, service, execute } = await setup(initial);
    const env = await execute("p9", { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } }, "ninth");
    expect((await service.execute(env)).ok).toBe(true);
    const saved = (await repo.get(initial.id))!;
    expect(saved.phase).toBe("ACCUSATION_WINDOW");
    expect(saved.players.p1!.resources.energy).toBe(0);
    expect((await service.execute(env)).ok).toBe(true);
    expect(await repo.get(initial.id)).toBe(saved);
  });

  it("allows only one winner when two commands race to finish the resolution", async () => {
    const initial = awaitingStrategist();
    const { repo, service, execute } = await setup(initial);
    const first = await execute("p2", { type: "STRATEGIST_PASS", payload: {} }, "race-one");
    const second = { ...first, commandId: "race-two" };
    const results = await Promise.all([service.execute(first), service.execute(second)]);
    expect(results.filter(result => result.ok)).toHaveLength(1);
    const loser = results.find(result => !result.ok)!;
    expect(!loser.ok && loser.code).toBe("VERSION_CONFLICT");
    const saved = (await repo.get(initial.id))!;
    expect(saved.players.p1!.private.intelNotebook).toHaveLength(1);
    expect(saved.phase).toBe("PREPARATION");
    expect(saved.round).toBe(2);
    expect(saved.players.p1!.resources).toMatchObject({energy:1,coins:initial.players.p1!.resources.coins+1});
    expect(saved.intel.attempts).toHaveLength(1);
    expect(saved.processedCommands).toHaveLength(1);
  });

  it("rolls back the entire command on an engine failure without broadcast or command recording", async () => {
    const initial = programEight();
    initial.players.p3!.private.military.action = undefined;
    const before = JSON.stringify(initial);
    const { repo, hub, service, execute } = await setup(initial);
    const messages: ServerMessage[] = [];
    hub.connect(initial.id, { playerId: "p1", send: message => messages.push(message) });
    const result = await service.execute(await execute("p9", { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } }, "broken"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe("MISSING_PROGRAMMED_ACTION");
    expect(JSON.stringify(await repo.get(initial.id))).toBe(before);
    expect(messages).toEqual([]);
  });

  it("runs the same orchestration for the already existing timeout entry point without adding timers", async () => {
    const initial = programEight();
    const { repo, service } = await setup(initial);
    await service.applyTimeout(initial.id, "p9");
    expect((await repo.get(initial.id))!.phase).toBe("ACCUSATION_WINDOW");
    expect((await repo.get(initial.id))!.players.p1!.resources.energy).toBe(0);
  });
});

describe("M4.6 A automatic round transitions", () => {
  const ended=(round=1):GameState=>({...fixture(),phase:"ROUND_END",round});

  it.each([1,8])("advances round %s once, applies income once and stops at preparation", round=>{
    const game=ended(round);
    const before=JSON.stringify(game);
    const next=resolveAutomaticMilitaryPhases(game);
    expect(next.phase).toBe("PREPARATION");
    expect(next.round).toBe(round+1);
    expect(next.version).toBe(game.version+2);
    expect(next.players.p1!.resources.coins).toBe(game.players.p1!.resources.coins+1);
    expect(next.players.p1!.resources.energy).toBe(game.players.p1!.resources.energy+1);
    expect(resolveAutomaticMilitaryPhases(next)).toBe(next);
    expect(JSON.stringify(game)).toBe(before);
  });

  it("stops after round nine at Truth without new income, round ten, final scoring or debrief",()=>{
    const game=ended(9);
    const next=resolveAutomaticMilitaryPhases(game);
    expect(next.phase).toBe("TRUTH_PHASE");
    expect(next.round).toBe(9);
    expect(next.version).toBe(game.version+1);
    expect(next.players).toBe(game.players);
    expect(next.truth).toBe(game.truth);
    expect(next.truth.ranking).toEqual([]);
    expect(resolveAutomaticMilitaryPhases(next)).toBe(next);
    for(const phase of ["TRUTH_PHASE","GAME_ENDED"] as const){
      const stopped={...game,phase};
      expect(resolveAutomaticMilitaryPhases(stopped)).toBe(stopped);
    }
  });

  it("retains initial round-start behavior and caps income",()=>{
    const initial={...fixture(),round:0,phase:"ROUND_START" as const};
    expect(resolveAutomaticMilitaryPhases(initial)).toMatchObject({round:1,phase:"PREPARATION"});
    const game=ended();
    game.players.p1!.resources.coins=8;game.players.p1!.resources.energy=5;
    game.players.p3!.resources.coins=7;game.players.p3!.resources.energy=4;
    const next=resolveAutomaticMilitaryPhases(game);
    for(const id of ["p1","p3"])expect(next.players[id]!.resources).toMatchObject({coins:8,energy:5});
    expect(resolveAutomaticMilitaryPhases(next)).toBe(next);
  });

  it("resets round decisions and temporary powers without refilling charges or losing private history",()=>{
    const game=ended();const p=game.players.p1!;
    p.private.preparation.ready=true;
    p.private.military={locked:true,action:{type:"INTEL_ARMY",targetPlayerId:"p5",energyCost:3,status:"REVEALED"}};
    p.private.accusation={submitted:true,accusationId:"acc:1:p1"};
    p.private.strategistIntervention={charges:0,respondedThisRound:true,cancelledAttackPlayerId:"p3"};
    Object.assign(p.private.role,{soldierAttackBoostCharges:0,soldierBoostUsedThisRound:true,diplomatProtectionCharges:0,diplomatProtectedPlayerId:"p5",diplomatIntelCoinGranted:true,saboteurTokens:1,saboteurUsedThisRound:true,generalOrderThisRound:"INTEL",generalCommandAwardedThisRound:true,generalCommandPoints:2,mechanicBypassCharges:0,mechanicComponentDiscountsRemaining:0,diplomatAttackedByAlly:true});
    Object.assign(p.private.intelRole,{spyCounterIntelCharges:0,spyUsedThisRound:true,spyProtectedPlayerId:"p5",spyProtectionConsumed:true,spyClandestineCharges:1,spyClandestineTargetPlayerIds:["p5"],spyClandestinePlanned:{targetPlayerId:"p5",type:"ARMY"},doubleAgentCoverCharges:1,doubleAgentCoverUsedThisRound:true,coverType:"ARMY",coverValue:"NAVAL",coverConsumed:true,doubleAgentDisinformationCharges:0,doubleAgentDisinformationUsed:true,disinformationTargetPlayerId:"p3",disinformationType:"ROLE",disinformationValue:"SPY",disinformationConsumed:true});
    Object.assign(p.private.marketRole,{strategistCharges:2,strategistUsedThisRound:true,plannedCardInstanceId:"fixture-owned",saboteurMarketUses:1,saboteurUsedThisRound:true});
    p.private.intelNotebook=[{attemptId:"intel:1:p1",round:1,targetPlayerId:"p5",type:"ARMY",displayedValue:"NAVAL"}];
    p.private.score={cardsPM:1,missionsPM:2,rolePM:0,truthPM:0,totalPM:3};
    p.private.missions=[{missionId:"M_BUILD_01",completed:true,rewarded:true}];
    p.private.missionDraft={...p.private.missionDraft,locked:true,replacementUsed:true};
    game.cards.definitions.fixture={id:"fixture",name:"Fixture owned card",tier:"COMPONENT",families:["AIR"],cost:0,pm:1};
    game.cards.instances['fixture#1']={id:'fixture#1',definitionId:'fixture'};
    p.stacks=[{id:"owned",ownerId:"p1",cardInstanceIds:['fixture#1'],activeCardInstanceId:'fixture#1',totalPM:1}];
    p.constructedCardCount=1;
    game.processedCommands=["previous"];
    game.accusations=[{id:"acc:1:p1",round:1,accuserId:"p1",targetId:"p5",type:"ARMY",armyGuess:"NAVAL",fingerprint:"fixture",status:"RESOLVED",success:false,coinDelta:-1}];
    game.intel.attempts=[{id:"intel:1:p1",round:1,sourcePlayerId:"p1",targetPlayerId:"p5",type:"ARMY",status:"RESOLVED",serverValue:"NAVAL",resolutionSource:"DOUBLE_AGENT_COVER"}];
    game.market.passedPlayerIds=["p1"];game.market.activePlayerIndex=9;
    const next=resolveAutomaticMilitaryPhases(game);const restored=next.players.p1!;
    expect(restored.private.preparation.ready).toBe(false);
    expect(restored.private.military).toEqual({locked:false,action:undefined});
    expect(restored.private.accusation).toEqual({submitted:false});
    expect(restored.private.strategistIntervention).toEqual({charges:0,respondedThisRound:false,cancelledAttackPlayerId:undefined});
    expect(restored.private.role).toMatchObject({soldierAttackBoostCharges:0,soldierBoostUsedThisRound:false,diplomatProtectionCharges:0,diplomatProtectedPlayerId:undefined,diplomatIntelCoinGranted:true,saboteurTokens:1,saboteurUsedThisRound:false,generalOrderThisRound:undefined,generalCommandAwardedThisRound:false,generalCommandPoints:2,mechanicBypassCharges:0,mechanicComponentDiscountsRemaining:0,diplomatAttackedByAlly:true});
    expect(restored.private.intelRole).toMatchObject({spyCounterIntelCharges:0,spyUsedThisRound:false,spyProtectedPlayerId:undefined,spyProtectionConsumed:false,spyClandestineCharges:1,spyClandestineTargetPlayerIds:["p5"],spyClandestinePlanned:undefined,doubleAgentCoverCharges:1,doubleAgentCoverUsedThisRound:false,coverType:undefined,coverValue:undefined,coverConsumed:false,doubleAgentDisinformationCharges:0,doubleAgentDisinformationUsed:true,disinformationTargetPlayerId:undefined,disinformationType:undefined,disinformationValue:undefined,disinformationConsumed:false});
    expect(restored.private.marketRole).toEqual({strategistCharges:2,strategistUsedThisRound:false,plannedCardInstanceId:undefined,saboteurMarketUses:1,saboteurUsedThisRound:false});
    for(const key of ["score","missions","missionDraft","missionProgress","intelNotebook"] as const)expect(restored.private[key]).toEqual(p.private[key]);
    expect(restored.stacks).toEqual(p.stacks);expect(restored.constructedCardCount).toBe(1);
    expect(next.cards).toBe(game.cards);expect(next.intel).toBe(game.intel);expect(next.accusations).toBe(game.accusations);
    expect(next.processedCommands).toEqual(["previous"]);expect(next.priorityOrder).toEqual([...game.priorityOrder.slice(1),game.priorityOrder[0]]);
    expect(next.market.passedPlayerIds).toEqual([]);expect(next.market.activePlayerIndex).toBe(0);
  });

  it.each([true,false,"unknown"] as const)("preserves Diplomat history %s through serialization and the next round", history=>{
    const game=ended();game.players.p3!.private.identity!.roleId="DIPLOMAT";
    if(history==="unknown")delete game.players.p3!.private.role.diplomatAttackedByAlly;
    else game.players.p3!.private.role.diplomatAttackedByAlly=history;
    const next=resolveAutomaticMilitaryPhases(JSON.parse(JSON.stringify(game)) as GameState);
    if(history==="unknown")expect(next.players.p3!.private.role).not.toHaveProperty("diplomatAttackedByAlly");
    else expect(next.players.p3!.private.role.diplomatAttackedByAlly).toBe(history);
  });

  it("does not transition a saved ROUND_END on consultation, reconnection or presence update",async()=>{
    const game=ended();const {repo,service}=await setup(game);
    expect((await service.view(game.id,"p1"))!.phase).toBe("ROUND_END");
    expect((await service.reconnect(game.id,{playerId:"p1",send:()=>{}}))!.phase).toBe("ROUND_END");
    expect(await repo.get(game.id)).toBe(game);
    await service.setConnected(game.id,"p1",false);
    const saved=(await repo.get(game.id))!;
    expect(saved.phase).toBe("ROUND_END");expect(saved.round).toBe(1);
    expect(saved.players.p1!.resources).toEqual(game.players.p1!.resources);
  });

  it("uses the same round transition for the last accusation timeout and an accepted pass command",async()=>{
    let game=strategistPassIntervention(accusationWindow(),"p2");
    for(let i=1;i<=8;i++)game=passAccusation(game,`p${i}`);
    const left=await setup(game);const right=await setup(game);
    await left.service.applyTimeout(game.id,"p9");
    const result=await right.service.execute(await right.execute("p9",{type:"PASS_ACCUSATION",payload:{}},"last-pass"));
    expect(result.ok).toBe(true);
    const timeout=(await left.repo.get(game.id))!;const command=(await right.repo.get(game.id))!;
    expect(timeout.phase).toBe("PREPARATION");expect(timeout.round).toBe(2);
    expect({...command,processedCommands:[]}).toEqual(timeout);
    expect(timeout.players.p1!.resources.energy).toBe(1);
    expect(timeout.players.p1!.private.intelNotebook).toHaveLength(1);
  });

  it("finishes round nine via the accepted decision without starting a tenth round",async()=>{
    const game=awaitingStrategist();game.round=9;
    const {repo,service,execute}=await setup(game);
    expect((await service.execute(await execute("p2",{type:"STRATEGIST_PASS",payload:{}},"finish-nine"))).ok).toBe(true);
    const saved=(await repo.get(game.id))!;
    expect(saved.phase).toBe("TRUTH_PHASE");expect(saved.round).toBe(9);
    expect(saved.players.p1!.resources.energy).toBe(0);
    expect(saved.players.p1!.private.intelNotebook).toHaveLength(1);
    expect(saved.truth.ranking).toEqual([]);expect(saved.truth.evaluations).toEqual({});
  });

  it("does not persist any of the resolved effects if starting the next round fails",async()=>{
    const game=awaitingStrategist();
    // A malformed hidden deck fails only when beginRound tries to fill rows;
    // projecting the unchanged old state remains safe for the rejection reply.
    game.market.rows=[{tier:"COMPONENT",locked:false,slots:[],deck:null as unknown as string[]}];
    const before=JSON.stringify(game);
    const {repo,hub,service,execute}=await setup(game);
    const messages:ServerMessage[]=[];hub.connect(game.id,{playerId:"p1",send:message=>messages.push(message)});
    const result=await service.execute(await execute("p2",{type:"STRATEGIST_PASS",payload:{}},"failed-start"));
    expect(result.ok).toBe(false);
    expect(JSON.stringify(await repo.get(game.id))).toBe(before);
    expect(messages).toEqual([]);
  });
});
