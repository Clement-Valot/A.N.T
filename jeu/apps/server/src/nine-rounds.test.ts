import { describe, expect, it } from "vitest";
import {
  addPlayer, createGame, startGame, dealMissionDrafts, selectMissionDraft,
  projectGameView, type GameState
} from "../../../packages/game-core/src/index";
import type { ClientCommand } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";

describe("M4.6 D isolated nine-round integration", () => {
  it.each([false, true, "unknown"] as const)("plays nine rounds and preserves Diplomat history %s", async history => {
    let initial = createGame(`isolated-nine-rounds-${history}`);
    for (let i = 1; i <= 9; i++) initial = addPlayer(initial, { id: `p${i}`, displayName: `Fiction ${i}` });
    initial = startGame(initial, () => 0.42);
    // Explicit fictitious identities ensure the interactive Strategist branch exists.
    initial.players.p1!.private.identity = { armyId: "AIR", roleId: "STRATEGIST" };
    initial.players.p2!.private.identity = { armyId: "LAND", roleId: "DIPLOMAT" };
    for (let i = 3; i <= 9; i++) initial.players[`p${i}`]!.private.identity = { armyId: "NAVAL", roleId: "SOLDIER" };
    if (history === "unknown") delete initial.players.p2!.private.role.diplomatAttackedByAlly;
    else initial.players.p2!.private.role.diplomatAttackedByAlly = history;
    initial = dealMissionDrafts(initial, () => 0.42);
    for (const id of Object.keys(initial.players)) {
      const offers = initial.players[id]!.private.missionDraft.offeredMissionIds;
      let selected: GameState | undefined;
      for (let a = 0; a < offers.length && !selected; a++) for (let b = a + 1; b < offers.length && !selected; b++) {
        try { selected = selectMissionDraft(initial, id, [offers[a]!, offers[b]!]); }
        catch (error) { if (!(error instanceof Error) || error.message !== "MAX_ONE_COLLECTIVE_MISSION") throw error; }
      }
      expect(selected).toBeDefined(); initial = selected!;
    }
    // Persistent sentinels are fixture data, not game commands or live snapshots.
    initial.cards.definitions.fixture = { id: "fixture", name: "Fixture", tier: "COMPONENT", families: ["AIR"], cost: 0, pm: 1 };
    initial.cards.instances["fixture#1"] = { id: "fixture#1", definitionId: "fixture" };
    initial.players.p1!.stacks = [{ id: "owned", ownerId: "p1", cardInstanceIds: ["fixture#1"], activeCardInstanceId: "fixture#1", totalPM: 1 }];
    initial.players.p1!.constructedCardCount = 1;
    initial.players.p1!.private.score.cardsPM = 1;
    initial.players.p1!.private.score.totalPM = 1;
    initial.players.p1!.private.intelNotebook = [{ attemptId: "fixture-intel", round: 0, targetPlayerId: "p9", type: "ARMY", displayedValue: "NAVAL" }];
    const baseline = JSON.parse(JSON.stringify(initial)) as GameState;
    initial = resolveAutomaticMilitaryPhases(initial);
    const repo = new InMemoryGameRepository(); await repo.put(initial);
    const service = new AuthoritativeGameService(repo, new ConnectionHub());
    let count = 0;
    const read = async () => (await repo.get(initial.id))!;
    const checkViews = async () => {
      const game = await read();
      for (const id of Object.keys(game.players)) {
        const view = (await service.view(game.id, id))!;
        expect(view).toEqual(projectGameView(game, id));
        expect(view.own?.intelNotebook).toEqual(id === "p1" ? baseline.players.p1!.private.intelNotebook : []);
        expect(view.players).toEqual(Object.values(game.players).map(p => ({ id: p.id, displayName: p.displayName, constructedCardCount: p.constructedCardCount, isConnected: true })));
        expect(view.own?.roleId).toBe(game.players[id]!.private.identity!.roleId);
        expect(view.own?.military).toEqual({ locked: game.players[id]!.private.military.locked, action: game.players[id]!.private.military.action ?? null });
        expect(view.own?.accusation?.submitted).toBe(game.players[id]!.private.accusation.submitted);
        expect(!!view.own?.strategistIntervention).toBe(id === "p1");
        expect(view).not.toHaveProperty("ranking"); expect(view).not.toHaveProperty("debrief");
        const serialized = JSON.stringify(view);
        for (const key of ["resolutionSource", "serverValue", "diplomatAttackedByAlly", "pendingDeliveries"]) expect(serialized).not.toContain(key);
      }
      expect(await read()).toBe(game); // consultation never advances a phase
    };
    const execute = async (playerId: string, command: ClientCommand) => {
      const before = await read();
      const envelope = { gameId: initial.id, playerId, commandId: `fiction-${++count}`, expectedGameVersion: before.version, command };
      const result = await service.execute(envelope);
      expect(result.ok, JSON.stringify(result.ok ? {} : { code: result.code, message: result.message })).toBe(true);
      const saved = await read(); expect(saved.version).toBeGreaterThan(before.version);
      expect(saved.processedCommands).toHaveLength(count);
      expect((await service.execute(envelope))).toMatchObject({ ok: true, duplicate: true });
      expect(await read()).toBe(saved);
      expect(resolveAutomaticMilitaryPhases(saved)).toBe(saved);
      await checkViews();
      return saved;
    };
    const traversed: number[] = [];
    const expectedResources = Object.fromEntries(Object.values(baseline.players).map(p => [p.id, {
      coins: Math.min(8, p.resources.coins + 1), energy: Math.min(5, p.resources.energy + 1)
    }]));
    for (let round = 1; round <= 9; round++) {
      let game = await read(); traversed.push(game.round);
      expect(game).toMatchObject({ phase: "PREPARATION", round });
      expect(game.market.passedPlayerIds).toEqual([]); expect(game.market.activePlayerIndex).toBe(0);
      for (const id of Object.keys(game.players)) {
        const p = game.players[id]!; const original = baseline.players[id]!;
        expect(p.resources).toMatchObject({ ...expectedResources[id], committedEnergy: 0, combatCoinDeltaThisRound: 0 });
        expect(p.private.preparation.ready).toBe(false);
        expect(p.private.military).toEqual({ locked: false, action: undefined });
        expect(p.private.accusation).toEqual({ submitted: false });
        expect(p.private.strategistIntervention).toEqual({ charges: original.private.strategistIntervention.charges, respondedThisRound: false, cancelledAttackPlayerId: undefined });
        expect(p.private.role.soldierBoostUsedThisRound).toBe(false);
        expect(p.private.role.saboteurUsedThisRound).toBe(false);
        expect(p.private.intelRole.spyUsedThisRound).toBe(false);
        expect(p.private.intelRole.doubleAgentCoverUsedThisRound).toBe(false);
        expect(p.private.marketRole.strategistUsedThisRound).toBe(false);
        expect(p.private.missionProgress.exercisesResolved).toBe(round - 1);
        expect(p.private.identity).toEqual(original.private.identity);
        expect(p.stacks).toEqual(original.stacks);
        expect(p.private.missionDraft).toEqual(original.private.missionDraft);
        expect(p.private.missions.map(m => m.missionId)).toEqual(original.private.missions.map(m => m.missionId));
        expect(p.private.score.cardsPM).toBe(original.private.score.cardsPM);
        expect(p.private.intelNotebook).toEqual(original.private.intelNotebook);
        for (const key of ["soldierAttackBoostCharges", "diplomatProtectionCharges", "mechanicBypassCharges", "saboteurTokens"] as const) expect(p.private.role[key]).toBe(original.private.role[key]);
        for (const key of ["spyCounterIntelCharges", "spyClandestineCharges", "doubleAgentCoverCharges", "doubleAgentDisinformationCharges"] as const) expect(p.private.intelRole[key]).toBe(original.private.intelRole[key]);
      }
      const scores = Object.fromEntries(Object.values(game.players).map(p => [p.id, p.private.score.totalPM]));
      for (let i = 1; i <= 9; i++) {
        game = await execute(`p${i}`, { type: "PASS_PREPARATION", payload: {} });
        expect(game.phase).toBe(i === 9 ? "MARKET" : "PREPARATION");
      }
      for (let i = 0; i < 9; i++) {
        const active = projectGameView(game, "p1").market!.activePlayerId;
        expect(active).toBeTruthy();
        game = await execute(active!, { type: "PASS_MARKET", payload: {} });
        expect(game.phase).toBe(i === 8 ? "MILITARY_PROGRAMMING" : "MARKET");
      }
      for (let i = 1; i <= 9; i++) {
        game = await execute(`p${i}`, { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } });
        expect(game.phase).toBe(i === 9 ? "ACCUSATION_WINDOW" : "MILITARY_PROGRAMMING");
      }
      for (const p of Object.values(game.players)) expect(p.private.military).toEqual({ locked: true, action: { type: "EXERCISE", targetPlayerId: undefined, energyCost: 0, status: "REVEALED" } });
      for (let i = 1; i <= 9; i++) {
        game = await execute(`p${i}`, { type: "PASS_ACCUSATION", payload: {} });
        expect(game.phase).toBe("ACCUSATION_WINDOW"); // still waits for the Strategist
      }
      expect(Object.values(game.players).every(p => p.private.accusation.submitted)).toBe(true);
      expect(projectGameView(game, "p1").own?.strategistIntervention).toMatchObject({ decision: "PENDING", eligibleAttacks: [] });
      game = await execute("p1", { type: "STRATEGIST_PASS", payload: {} });
      expect(game.phase).toBe(round === 9 ? "TRUTH_PHASE" : "PREPARATION");
      expect(game.round).toBe(round === 9 ? 9 : round + 1);
      for (const p of Object.values(game.players)) {
        expect(p.private.missionProgress.exercisesResolved).toBe(round);
        expect(p.private.score.totalPM).toBeGreaterThanOrEqual(scores[p.id]!);
        const expected = expectedResources[p.id]!;
        // LOCKED exercise reward: +2 energy, or +1 coin when already at cap.
        if (expected.energy >= 5) expected.coins = Math.min(8, expected.coins + 1);
        else expected.energy = Math.min(5, expected.energy + 2);
        if (round < 9) {
          expected.energy = Math.min(5, expected.energy + 1);
          expected.coins = Math.min(8, expected.coins + 1);
        }
        expect(p.resources).toMatchObject({ ...expected, committedEnergy: 0, combatCoinDeltaThisRound: 0 });
      }
      expect(game.intel).toEqual(baseline.intel); expect(game.accusations).toEqual([]);
      expect(game.combat).toBeDefined();
      expect(game.combat?.combats).toEqual([]);
      if (history === "unknown") expect(game.players.p2!.private.role).not.toHaveProperty("diplomatAttackedByAlly");
      else expect(game.players.p2!.private.role.diplomatAttackedByAlly).toBe(history);
      // Exercise never fabricates a combat history entry or final role scoring.
      expect(game.players.p2!.private.score.rolePM).toBe(0);
      expect(game.truth).toEqual(baseline.truth);
      // Round-trip each completed round without a database or schema migration.
      await repo.put(JSON.parse(JSON.stringify(game)) as GameState);
    }
    expect(traversed).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const final = await read(); expect(final).toMatchObject({ phase: "TRUTH_PHASE", round: 9 });
    expect(final.processedCommands).toHaveLength(333);
    expect(new Set(final.processedCommands).size).toBe(333);
    expect(resolveAutomaticMilitaryPhases(final)).toBe(final);
    await checkViews();
  });
});
