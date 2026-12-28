import { afterEach, describe, expect, it, vi } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import type { ArmyId, RoleId, ClientCommand, CommandEnvelope, GameView, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";

type Scenario = "correct" | "incorrect" | "mixed" | "concurrent" | "last-timeout" | "command-timeout-race" | "unknown-history";
const scenarios: Scenario[] = ["correct", "incorrect", "mixed", "concurrent", "last-timeout", "command-timeout-race", "unknown-history"];
function hidden(view: GameView) {
  expect(view).not.toHaveProperty("ranking"); expect(view).not.toHaveProperty("debrief");
  expect(view.own!.score.truthPM).toBe(0);
  for (const p of view.players) expect(Object.keys(p).sort()).toEqual(["constructedCardCount", "displayName", "id", "isConnected"]);
  for (const field of ["guesses", "submissions", "evaluations", "rawScore", "resolutionSource", "diplomatAttackedByAlly"]) expect(JSON.stringify(view)).not.toContain(field);
}
function truthCommand(game: core.GameState, playerId: string, scenario: Scenario): ClientCommand {
  const guesses = Object.values(game.players).filter(p => p.id !== playerId).map((p, i) => {
    const identity = p.private.identity!;
    const wrongArmy: ArmyId = identity.armyId === "AIR" ? "LAND" : "AIR";
    const wrongRole: RoleId = identity.roleId === "SPY" ? "SOLDIER" : "SPY";
    return { targetPlayerId: p.id,
      armyId: scenario === "incorrect" || scenario === "mixed" && i >= 5 ? wrongArmy : identity.armyId,
      roleId: scenario === "incorrect" || scenario === "mixed" && (i === 4 || i >= 6) ? wrongRole : identity.roleId };
  });
  return { type: "SUBMIT_TRUTH", payload: { guesses } };
}
afterEach(() => vi.restoreAllMocks());

describe("M4.7 D complete isolated authoritative game (not browser E2E)", () => {
  it.each(scenarios)("plays all nine rounds then validates %s", async scenario => {
    let game = core.createGame(`fiction-complete-game-${scenario}`);
    for (let i = 1; i <= 9; i++) game = core.addPlayer(game, { id: `p${i}`, displayName: `Fiction ${i}` });
    game = core.startGame(game, () => 0.42);
    // Curated identities exercise the required Strategist and Diplomat branches.
    game.players.p1!.private.identity = { armyId: "AIR", roleId: "STRATEGIST" };
    game.players.p2!.private.identity = { armyId: "LAND", roleId: "DIPLOMAT" };
    for (let i = 3; i <= 9; i++) game.players[`p${i}`]!.private.identity = { armyId: "NAVAL", roleId: "SOLDIER" };
    if (scenario === "unknown-history") delete game.players.p2!.private.role.diplomatAttackedByAlly;
    // A private delivered fixture entry must never become another player's notebook.
    game.players.p1!.private.intelNotebook = [{ attemptId: "private-fixture-entry", round: 0, targetPlayerId: "p8", type: "ARMY", displayedValue: "NAVAL" }];
    game = core.dealMissionDrafts(game, () => 0.42);
    const repo = new InMemoryGameRepository(); await repo.put(game);
    const hub = new ConnectionHub(); const service = new AuthoritativeGameService(repo, hub);
    const streams: Record<string, ServerMessage[]> = {};
    for (const id of Object.keys(game.players)) {
      streams[id] = [];
      hub.connect(game.id, { playerId: id, send: m => streams[id]!.push(m) });
    }
    const commit = vi.spyOn(repo, "compareAndSwap");
    const score = vi.spyOn(core, "resolveFinalScoring"); const reveal = vi.spyOn(core, "revealDebrief");
    let sequence = 0;
    const read = async () => (await repo.get(game.id))!;
    const envelope = (source: core.GameState, playerId: string, command: ClientCommand): CommandEnvelope => ({ gameId: source.id, playerId, expectedGameVersion: source.version, commandId: `fiction-command-${++sequence}`, command });
    const execute = async (playerId: string, command: ClientCommand) => {
      const source = await read(); const env = envelope(source, playerId, command);
      const before = commit.mock.calls.length;
      const result = await service.execute(env);
      expect(result.ok, result.ok ? "accepted" : result.message).toBe(true);
      const saved = await read(); expect(saved.version).toBeGreaterThan(source.version);
      expect(commit).toHaveBeenLastCalledWith(saved, source.version);
      expect(commit.mock.calls.length).toBe(before + 1);
      expect(await service.execute(env)).toMatchObject({ ok: true, duplicate: true });
      expect(await read()).toBe(saved); expect(commit.mock.calls.length).toBe(before + 1);
      return saved;
    };
    // Draft also uses the authoritative service; select a valid offered pair.
    for (const id of Object.keys(game.players)) {
      const source = await read(); const offers = source.players[id]!.private.missionDraft.offeredMissionIds;
      let pair: string[] | undefined;
      for (let a = 0; a < offers.length && !pair; a++) for (let b = a + 1; b < offers.length && !pair; b++) {
        try { core.selectMissionDraft(source, id, [offers[a]!, offers[b]!]); pair = [offers[a]!, offers[b]!]; }
        catch (e) { if (!(e instanceof Error) || e.message !== "MAX_ONE_COLLECTIVE_MISSION") throw e; }
      }
      expect(pair).toBeDefined(); await execute(id, { type: "SELECT_MISSIONS", payload: { missionIds: pair! } });
    }
    const rounds: number[] = [];
    for (let round = 1; round <= 9; round++) {
      let state = await read(); rounds.push(state.round);
      expect(state).toMatchObject({ phase: "PREPARATION", round });
      for (const p of Object.values(state.players)) {
        expect(p.private.preparation.ready).toBe(false); expect(p.private.military.locked).toBe(false);
        expect(p.private.accusation.submitted).toBe(false); expect(p.private.strategistIntervention.respondedThisRound).toBe(false);
        expect(p.private.missionProgress.exercisesResolved).toBe(round - 1);
      }
      for (let i = 1; i <= 9; i++) state = await execute(`p${i}`, { type: "PASS_PREPARATION", payload: {} });
      expect(state.phase).toBe("MARKET");
      for (let i = 0; i < 9; i++) {
        const active = core.projectGameView(state, "p1").market!.activePlayerId;
        expect(active).toBeTruthy(); state = await execute(active!, { type: "PASS_MARKET", payload: {} });
      }
      expect(state.phase).toBe("MILITARY_PROGRAMMING");
      for (let i = 1; i <= 9; i++) state = await execute(`p${i}`, { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } });
      expect(state.phase).toBe("ACCUSATION_WINDOW");
      for (let i = 1; i <= 9; i++) state = await execute(`p${i}`, { type: "PASS_ACCUSATION", payload: {} });
      expect(state.phase).toBe("ACCUSATION_WINDOW");
      state = await execute("p1", { type: "STRATEGIST_PASS", payload: {} });
      expect(state.phase).toBe(round === 9 ? "TRUTH_PHASE" : "PREPARATION");
      expect(score).not.toHaveBeenCalled(); expect(reveal).not.toHaveBeenCalled();
      await repo.put(JSON.parse(JSON.stringify(state)) as core.GameState);
    }
    expect(rounds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const atTruth = await read(); expect(atTruth).toMatchObject({ phase: "TRUTH_PHASE", round: 9 });
    expect(atTruth.processedCommands).toHaveLength(342); // nine draft selections + 333 round commands
    for (let i = 1; i <= 8; i++) {
      const source = await read(); const saved = await execute(`p${i}`, truthCommand(source, `p${i}`, scenario));
      expect(saved.phase).toBe("TRUTH_PHASE"); expect(saved.truth.evaluations).toEqual({});
      expect(score).not.toHaveBeenCalled(); expect(reveal).not.toHaveBeenCalled();
      for (let player = 1; player <= 9; player++) {
        const view = (await service.view(saved.id, `p${player}`))!;
        hidden(view); expect(view.truth).toEqual({ submitted: player <= i });
      }
    }
    // Check every broadcast from the draft, all rounds and first eight answers.
    for (const [id, messages] of Object.entries(streams)) for (const message of messages) {
      if (message.type === "COMMAND_RESULT") throw new Error("UNEXPECTED_COMMAND_BROADCAST");
      hidden(message.view);
      expect(message.view.own!.intelNotebook).toHaveLength(id === "p1" ? 1 : 0);
    }
    const source = await read(); const before = JSON.stringify(source);
    const beforeCommit = commit.mock.calls.length;
    for (const messages of Object.values(streams)) messages.length = 0;
    const last = envelope(source, "p9", truthCommand(source, "p9", scenario));
    if (scenario === "unknown-history") {
      expect(await service.execute(last)).toMatchObject({ ok: false, message: "DIPLOMAT_HISTORY_UNKNOWN", view: { phase: "TRUTH_PHASE" } });
      expect(JSON.stringify(await read())).toBe(before);
      expect((await read()).truth.submissions).not.toHaveProperty("p9");
      expect(commit.mock.calls.length).toBe(beforeCommit);
      expect(score).toHaveBeenCalledTimes(1); expect(reveal).not.toHaveBeenCalled();
      expect(Object.values(streams).every(m => m.length === 0)).toBe(true);
      return;
    }
    if (scenario === "last-timeout") {
      await service.applyTimeout(source.id, "p9");
    } else if (scenario === "concurrent") {
      const results = await Promise.all([service.execute(last), service.execute({ ...last, commandId: "fiction-race-last" })]);
      expect(results.filter(r => r.ok)).toHaveLength(1);
      expect(results.find(r => !r.ok)).toMatchObject({ ok: false, code: "VERSION_CONFLICT" });
    } else if (scenario === "command-timeout-race") {
      await Promise.all([service.execute(last), service.applyTimeout(source.id, "p9")]);
    } else expect((await service.execute(last)).ok).toBe(true);

    const final = await read(); expect(final).toMatchObject({ phase: "GAME_ENDED", round: 9, version: source.version + 4 });
    expect(JSON.stringify(source)).toBe(before);
    const committedResults = await Promise.all(commit.mock.results.slice(beforeCommit).map(r => r.value as Promise<boolean>));
    expect(committedResults.filter(Boolean)).toHaveLength(1);
    // Concurrent requests may compute independent candidates; only one is committed.
    expect(score.mock.calls.length).toBeGreaterThanOrEqual(1); expect(score.mock.calls.length).toBeLessThanOrEqual(2);
    expect(reveal.mock.calls.length).toBe(score.mock.calls.length);
    if (scenario !== "concurrent" && scenario !== "command-timeout-race") expect(score).toHaveBeenCalledTimes(1);
    for (const call of score.mock.calls) expect(call[0].phase).toBe("FINAL_SCORING");
    for (const call of reveal.mock.calls) expect(call[0].phase).toBe("DEBRIEF");
    for (const p of Object.values(final.players)) {
      const timedOut = final.truth.submissions[p.id]!.timedOut;
      const raw = timedOut || scenario === "incorrect" ? -16 : scenario === "mixed" ? 4 : 16;
      const pm = raw <= 0 ? 0 : raw === 4 ? 1 : 5;
      const correct = raw === -16 ? 0 : raw === 4 ? 5 : 8;
      const both = raw === -16 ? 0 : raw === 4 ? 4 : 8;
      expect(final.truth.evaluations[p.id]).toEqual({ playerId: p.id, rawScore: raw, truthPM: pm, correctArmies: correct, correctRoles: correct, exactBoth: both });
      // Independent oracle: +1/-1 for each field; exactBoth contributes no bonus.
      expect(raw).toBe(correct * 2 - (8 - correct) * 2);
      expect(p.private.score.truthPM).toBe(pm); expect(p.private.score.rolePM).toBe(p.id === "p2" ? 3 : 0);
      expect(p.private.score.totalPM).toBe(p.private.score.cardsPM + p.private.score.missionsPM + (p.id === "p2" ? 3 : 0) + pm);
      expect(p.resources).toEqual(source.players[p.id]!.resources);
      expect(p.private.missionProgress.exercisesResolved).toBe(9);
      expect(p.private.intelNotebook).toEqual(source.players[p.id]!.private.intelNotebook);
    }
    expect(final.truth.ranking).toHaveLength(9);
    const soldiers = final.truth.ranking.filter(p => ["p3", "p4", "p5", "p6", "p7", "p8"].includes(p.playerId));
    expect(new Set(soldiers.map(p => p.rank)).size).toBe(1);
    let previousTotal = Infinity;
    for (const entry of final.truth.ranking) {
      expect(entry.totalPM).toBeLessThanOrEqual(previousTotal); previousTotal = entry.totalPM;
      expect(entry.totalPM).toBe(final.players[entry.playerId]!.private.score.totalPM);
      expect(entry.rank).toBe(1 + Object.values(final.players).filter(p => p.private.score.totalPM > entry.totalPM).length);
    }
    for (const id of Object.keys(final.players)) {
      expect(streams[id]).toHaveLength(1); const message = streams[id]![0]!;
      if (message.type === "COMMAND_RESULT") throw new Error("UNEXPECTED_COMMAND_BROADCAST");
      expect(message.view.phase).toBe("GAME_ENDED"); expect(message.view.ranking).toEqual(final.truth.ranking);
      expect(message.view.debrief).toHaveLength(9);
      for (const detail of message.view.debrief!) {
        const actual = final.players[detail.playerId]!;
        expect(detail).toEqual({ playerId: actual.id, ...actual.private.identity!, score: actual.private.score, missionIds: actual.private.missions.map(m => m.missionId), missions: detail.missions });
        expect(detail.missions!.map(m => [m.id, m.completed])).toEqual(actual.private.missions.map(m => [m.missionId, m.completed]));
      }
      expect(message.view.own!.intelNotebook).toHaveLength(id === "p1" ? 1 : 0);
      expect(JSON.stringify(message.view)).not.toContain("guesses");
    }
    const scoringCount = score.mock.calls.length; const commitCount = commit.mock.calls.length;
    const restored = JSON.parse(JSON.stringify(final)) as core.GameState;
    const restoredRepo = new InMemoryGameRepository(); await restoredRepo.put(restored);
    const restoredService = new AuthoritativeGameService(restoredRepo, new ConnectionHub());
    expect(restored).toEqual(final); expect(resolveAutomaticMilitaryPhases(restored)).toBe(restored);
    for (const id of Object.keys(final.players)) {
      const reconnected = await restoredService.reconnect(final.id, { playerId: id, send: () => {} });
      expect(reconnected).toEqual(core.projectGameView(final, id));
    }
    if (final.processedCommands.includes(last.commandId)) {
      expect(await service.execute(last)).toMatchObject({ ok: true, duplicate: true });
      expect(await restoredService.execute(last)).toMatchObject({ ok: true, duplicate: true });
    } else expect(await service.execute(last)).toMatchObject({ ok: false });
    expect(await service.applyTimeout(final.id, "p9")).toBe(final);
    expect(score.mock.calls.length).toBe(scoringCount); expect(commit.mock.calls.length).toBe(commitCount);
    expect(await read()).toBe(final); expect(Object.values(streams).every(m => m.length === 1)).toBe(true);
    expect(new Set(final.processedCommands).size).toBe(final.processedCommands.length);
  }, 20_000);
});
