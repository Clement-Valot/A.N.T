import { describe, expect, it } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import type { RoleId } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";

function fixture(id: string): core.GameState {
  let game = core.createGame(`isolated-step104-${id}`);
  for (let i = 1; i <= 9; i++) game = core.addPlayer(game, { id: `p${i}`, displayName: `Fiction ${i}` });
  game = core.startGame(game, () => 0.42);
  for (const p of Object.values(game.players)) p.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
  return core.beginRound({ ...game, phase: "ROUND_START", round: 0 });
}
function mission(game: core.GameState, id: string): core.GameState {
  game.players.p1!.private.missions = [{ missionId: id, completed: false, rewarded: false }];
  return game;
}
function finishRound(game: core.GameState, attacks: Record<string, string>): core.GameState {
  // Isolate the combat/mission pipeline; all other decisions are legal passes.
  game = { ...game, phase: "MILITARY_PROGRAMMING" };
  for (const id of Object.keys(game.players)) game = attacks[id]
    ? core.programMilitaryAction(game, id, "ATTACK", attacks[id])
    : core.programMilitaryAction(game, id, "EXERCISE");
  game = core.revealMilitaryActions(game);
  for (const id of Object.keys(game.players)) game = core.passAccusation(game, id);
  game = core.resolveIntel(game);
  game = core.validateCombats(game); game = core.snapshotCombats(game, {});
  game = core.resolveCombats(game); game = core.resolveCombatTransfers(game);
  game = core.resolveDeferredEffects(game); game = core.resolveAccusations(game);
  return core.deliverIntel(core.closeRound(game));
}
const nextRound = (game: core.GameState) => core.beginRound(core.advanceRoundEnd(game));
const personalMission = (game: core.GameState) => game.players.p1!.private.missions[0]!;

describe("Step 104 — collective mission cumulative combat regression", () => {
  // Reference: MISSIONS_V1 M_COLLECTIVE_01 (six global combats, two personal
  // participations), plus M2.9 mission tracking. No per-round qualifier exists.
  it("control: rewards six combats in one round with two personal participations", () => {
    let game = mission(fixture("collective-control"), "M_COLLECTIVE_01");
    game = finishRound(game, { p1: "p2", p2: "p1", p3: "p9", p4: "p9", p5: "p9", p6: "p9" });
    expect(game.combat!.combats).toHaveLength(6);
    expect(game.players.p1!.private.missionProgress.combatParticipations).toBe(2);
    expect(personalMission(game)).toMatchObject({ completed: true, rewarded: true });
    expect(game.players.p1!.private.score.missionsPM).toBe(3);
  });
  it("REGRESSION: rewards six combats split 3+3 over two rounds without losing global evidence", () => {
    let game = mission(fixture("collective-history"), "M_COLLECTIVE_01");
    const attacks = { p1: "p2", p3: "p4", p5: "p6" };
    game = finishRound(game, attacks);
    const first = game.combat!.combats;
    expect(first.every(c => c.round === 1 && c.status === "RESOLVED")).toBe(true);
    expect(personalMission(game).completed).toBe(false);
    game = finishRound(nextRound(game), attacks);
    expect(first).toHaveLength(3); expect(game.combat!.combats).toHaveLength(3);
    expect(game.combat!.combats.every(c => c.round === 2 && c.status === "RESOLVED")).toBe(true);
    expect(first.length + game.combat!.combats.length).toBe(6);
    expect(game.players.p1!.private.missionProgress.combatParticipations).toBe(2);
    // Step 106 regression: cumulative evidence must survive round replacement.
    expect(personalMission(game)).toMatchObject({ completed: true, rewarded: true });
    expect(game.players.p1!.private.score.missionsPM).toBe(3);
  });
});

describe("Step 104 — Campagne parfaite temporal boundary", () => {
  // Reference: M_COMBAT_05: three wins before the second loss; ACHIEVE_ONCE.
  function campaign() {
    const game = mission(fixture("campaign"), "M_COMBAT_05");
    // Explicit existing history just below the threshold; subsequent outcomes
    // are produced by actual revealed actions and combat resolution.
    Object.assign(game.players.p1!.private.missionProgress, { combatWins: 2, combatLosses: 1, combatParticipations: 3, attackWins: 2 });
    game.players.p1!.private.identity!.armyId = "AIR";
    game.players.p2!.private.identity!.armyId = "LAND"; // loses against AIR
    game.players.p3!.private.identity!.armyId = "NAVAL"; // beats AIR
    return game;
  }
  it("keeps the reward after the third win in round 1 and the second loss in round 2", () => {
    let game = finishRound(campaign(), { p1: "p2" });
    expect(game.players.p1!.private.missionProgress).toMatchObject({ combatWins: 3, combatLosses: 1 });
    expect(personalMission(game)).toMatchObject({ completed: true, rewarded: true });
    expect(game.players.p1!.private.score.missionsPM).toBe(4);
    game = finishRound(nextRound(game), { p3: "p1" });
    expect(game.players.p1!.private.missionProgress).toMatchObject({ combatWins: 3, combatLosses: 2 });
    expect(personalMission(game)).toMatchObject({ completed: true, rewarded: true });
    expect(game.players.p1!.private.score.missionsPM).toBe(4);
  });
  it("does not award a third win reached only after the second loss in a prior round", () => {
    let game = finishRound(campaign(), { p3: "p1" });
    expect(personalMission(game).completed).toBe(false);
    game = finishRound(nextRound(game), { p1: "p2" });
    expect(game.players.p1!.private.missionProgress).toMatchObject({ combatWins: 3, combatLosses: 2 });
    expect(personalMission(game).completed).toBe(false);
  });
  it("LOCKED 2026-10-26: simultaneous third win and second loss are not awarded, regardless of collection order", () => {
    function resolve(reverse: boolean) {
      let game = campaign();
      game = { ...game, phase: "MILITARY_PROGRAMMING" };
      for (const id of Object.keys(game.players)) game = id === "p1" ? core.programMilitaryAction(game, id, "ATTACK", "p2") : id === "p3" ? core.programMilitaryAction(game, id, "ATTACK", "p1") : core.programMilitaryAction(game, id, "EXERCISE");
      game = core.revealMilitaryActions(game);
      for (const id of Object.keys(game.players)) game = core.passAccusation(game, id);
      game = core.snapshotCombats(core.validateCombats(core.resolveIntel(game)), {});
      if (reverse) game = { ...game, combat: { ...game.combat!, combats: [...game.combat!.combats].reverse() } };
      game = core.resolveCombats(game);
      const outcomes = game.combat!.combats.map(c => c.winnerId === "p1" ? "WIN" : "LOSS");
      expect(outcomes).toEqual(reverse ? ["LOSS", "WIN"] : ["WIN", "LOSS"]);
      game = core.closeRound(core.resolveAccusations(core.resolveDeferredEffects(core.resolveCombatTransfers(game))));
      expect(game.players.p1!.private.missionProgress).toMatchObject({ combatWins: 3, combatLosses: 2 });
      return game;
    }
    // Decision LOCKED on 2026-10-26: refuse the simultaneous boundary.
    // Array order is not a rules-defined chronology.
    expect(personalMission(resolve(false)).completed).toBe(false);
    expect(personalMission(resolve(true)).completed).toBe(false);
  });
});

type PreparationCase = { name: string; role: RoleId; run: (game: core.GameState) => core.GameState };
const powers: PreparationCase[] = [
  { name: "SPY_COUNTER_INTEL", role: "SPY", run: g => core.spyPrepareCounterIntel(g, "p1", "p2") },
  { name: "DOUBLE_AGENT_COVER", role: "DOUBLE_AGENT", run: g => core.doubleAgentPrepareCover(g, "p1", "ARMY", "NAVAL") },
  { name: "DOUBLE_AGENT_DISINFORMATION", role: "DOUBLE_AGENT", run: g => core.doubleAgentPrepareDisinformation(g, "p1", "p2", "ARMY", "NAVAL") },
  { name: "SPY_CLANDESTINE_INTEL", role: "SPY", run: g => core.spyPlanClandestineIntel(g, "p1", "p2", "ARMY") },
  { name: "GENERAL_ORDER", role: "GENERAL", run: g => core.generalIssueOrder(g, "p1", "EXERCISE") },
  { name: "DIPLOMAT_PROTECT", role: "DIPLOMAT", run: g => core.diplomatProtectPlayer(g, "p1", "p2") },
  { name: "INTEL_OFFICER_REPLACE_MISSION", role: "INTEL_OFFICER", run: g => core.intelOfficerReplaceMission(g, "p1", "M_BUILD_01", "M_COMBAT_01") },
  { name: "STRATEGIST_PLAN_MARKET", role: "STRATEGIST", run: g => core.strategistPlanMarket(g, "p1", "visible#1") },
  { name: "SABOTEUR_MARKET_CARD", role: "SABOTEUR", run: g => core.saboteurMarketCard(g, "p1", "visible#1") },
  { name: "SABOTEUR_MARKET_PLAYER", role: "SABOTEUR", run: g => core.saboteurMarketPlayer(g, "p1", "p2") },
  { name: "SABOTEUR_MILITARY", role: "SABOTEUR", run: g => core.saboteurMilitarySabotage(g, "p1", "p2", () => 0) },
  { name: "REPAIR_SABOTAGE", role: "SOLDIER", run: g => core.repairSabotagedStack(g, "p1", "own-stack") }
];
function preparation(role: RoleId): core.GameState {
  const game = fixture(`preparation-${role}`);
  game.rulesetVersion="ANT_MVP_1"; // Preserve the historical manual-cover regression.
  game.players.p1!.private.identity!.roleId = role;
  game.players.p1!.private.missions = [{ missionId: "M_BUILD_01", completed: false, rewarded: false }];
  game.cards.definitions.visible = { id: "visible", name: "Technical fixture", tier: "COMPONENT", families: ["AIR"], cost: 1, pm: 1 };
  for (const id of ["visible#1", "visible#2", "visible#3"]) game.cards.instances[id] = { id, definitionId: "visible" };
  game.market.rows = [{ tier: "COMPONENT", locked: false, slots: [{ index: 0, cardInstanceId: "visible#1" }], deck: [] }];
  game.players.p1!.stacks = [{ id: "own-stack", ownerId: "p1", cardInstanceIds: ["visible#2"], activeCardInstanceId: "visible#2", totalPM: 1, sabotage: { sourcePlayerId: "p2", forceModifier: -2 } }];
  game.players.p2!.stacks = [{ id: "target-stack", ownerId: "p2", cardInstanceIds: ["visible#3"], activeCardInstanceId: "visible#3", totalPM: 1 }];
  return game;
}
describe("Step 104 — readiness locks all remaining Preparation powers", () => {
  // Reference: passPreparation passes all remaining optional powers; the private
  // projection removes all available actions once ready. Costs/targets are valid.
  it.each(powers)("control: $name is valid before readiness", ({ role, run }) => {
    const game = preparation(role); const before = JSON.stringify(game);
    expect(run(game).version).toBeGreaterThan(game.version);
    expect(JSON.stringify(game)).toBe(before);
  });
  it.each(powers)("REGRESSION: $name is refused after readiness", ({ role, run }) => {
    const game = core.passPreparation(preparation(role), "p1");
    const before = JSON.stringify(game);
    expect(game.phase).toBe("PREPARATION"); expect(game.players.p1!.private.preparation.ready).toBe(true);
    expect(core.projectGameView(game, "p1").own!.preparation.availableActions).toEqual([]);
    expect(() => run(game)).toThrow("PREPARATION_ALREADY_COMPLETED");
    expect(JSON.stringify(game)).toBe(before);
  });
  it.each(powers)("preserves the readiness lock and all resources after restoration for $name", ({ role, run }) => {
    const restored = JSON.parse(JSON.stringify(core.passPreparation(preparation(role), "p1"))) as core.GameState;
    const before = JSON.stringify(restored);
    expect(() => run(restored)).toThrow("PREPARATION_ALREADY_COMPLETED");
    expect(JSON.stringify(restored)).toBe(before);
  });
});

describe("Step 107 — LOCKED absent Strategist timeout regression", () => {
  it.each([false, true])("timeout closes the window if Strategist accusation already passed = %s", async alreadyPassed => {
    let game = fixture(`strategist-${alreadyPassed}`); game.players.p1!.private.identity!.roleId = "STRATEGIST";
    game = { ...game, phase: "MILITARY_PROGRAMMING" };
    for (const id of Object.keys(game.players)) game = core.programMilitaryAction(game, id, "EXERCISE");
    game = core.revealMilitaryActions(game);
    for (let i = 2; i <= 9; i++) game = core.passAccusation(game, `p${i}`);
    if (alreadyPassed) game = core.passAccusation(game, "p1");
    const repo = new InMemoryGameRepository(); await repo.put(game);
    const service = new AuthoritativeGameService(repo, new ConnectionHub());
    const context={phase:"ACCUSATION_WINDOW" as const,round:game.round};
    const afterTimeout = (await service.applyTimeout(game.id, "p1",context))!;
    expect(afterTimeout.phase).toBe("PREPARATION");
    expect(afterTimeout.players.p1!.private.strategistIntervention).toMatchObject({ charges: 1, respondedThisRound: false });
    expect(await service.applyTimeout(game.id, "p1",context)).toBe(afterTimeout);
    expect(afterTimeout.players.p1!.private.preparation.ready).toBe(false);
    expect(afterTimeout.players.p1!.private.missionProgress.exercisesResolved).toBe(1);
    expect((await repo.get(game.id))!.phase).toBe("PREPARATION");
    expect((await repo.get(game.id))!.round).toBe(2);
  });
});
