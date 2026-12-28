import { afterEach, describe, expect, it, vi } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import type { CommandEnvelope, GameView, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";

function fixture(): core.GameState {
  let game = core.createGame("isolated-finalization");
  for (let i = 1; i <= 9; i++) {
    game = core.addPlayer(game, { id: `p${i}`, displayName: `Fiction ${i}` });
    game.players[`p${i}`]!.private.identity = { armyId: i % 2 ? "AIR" : "LAND", roleId: "SOLDIER" };
  }
  for (const id of ["p1", "p2"]) game.players[id]!.private.score = { cardsPM: 1, missionsPM: 0, rolePM: 0, truthPM: 0, totalPM: 1 };
  return { ...game, phase: "TRUTH_PHASE", round: 9 };
}
function guesses(game: core.GameState, playerId: string) {
  return Object.values(game.players).filter(p => p.id !== playerId).map(p => ({ targetPlayerId: p.id, armyId: p.private.identity!.armyId, roleId: p.private.identity!.roleId }));
}
function eight(game = fixture()) {
  for (let i = 1; i <= 8; i++) game = core.submitTruth(game, `p${i}`, guesses(game, `p${i}`));
  return game;
}
async function setup(game = fixture()) {
  const repo = new InMemoryGameRepository(); await repo.put(game);
  const hub = new ConnectionHub(); const service = new AuthoritativeGameService(repo, hub);
  const messages: Record<string, ServerMessage[]> = {};
  for (const id of Object.keys(game.players)) {
    messages[id] = [];
    hub.connect(game.id, { playerId: id, send: message => messages[id]!.push(message) });
  }
  const envelope = (playerId: string, source = game, commandId = `truth-${playerId}`): CommandEnvelope => ({
    gameId: source.id, playerId, commandId, expectedGameVersion: source.version,
    command: { type: "SUBMIT_TRUTH", payload: { guesses: guesses(source, playerId) } }
  });
  return { repo, hub, service, messages, envelope };
}
function expectPrivate(view: GameView, submitted: boolean) {
  expect(view.phase).toBe("TRUTH_PHASE"); expect(view.truth).toEqual({ submitted });
  expect(view).not.toHaveProperty("ranking"); expect(view).not.toHaveProperty("debrief");
  expect(view.own!.score.truthPM).toBe(0);
  for (const player of view.players) expect(Object.keys(player).sort()).toEqual(["constructedCardCount", "displayName", "id", "isConnected"]);
  for (const secret of ["guesses", "submissions", "evaluations", "rawScore", "exactBoth"]) expect(JSON.stringify(view)).not.toContain(secret);
}
afterEach(() => vi.restoreAllMocks());

describe("M4.7 B authoritative finalization", () => {
  it("waits for each of the first eight replies, then commits the ninth and both automatic transitions once", async () => {
    const { repo, service, messages, envelope } = await setup();
    const commit = vi.spyOn(repo, "compareAndSwap");
    const score = vi.spyOn(core, "resolveFinalScoring"); const reveal = vi.spyOn(core, "revealDebrief");
    for (let i = 1; i <= 8; i++) {
      const source = (await repo.get("isolated-finalization"))!;
      expect((await service.execute(envelope(`p${i}`, source))).ok).toBe(true);
      const saved = (await repo.get(source.id))!;
      expect(saved.phase).toBe("TRUTH_PHASE"); expect(saved.truth.ranking).toEqual([]); expect(saved.truth.evaluations).toEqual({});
      expect(saved.truth.debrief).toBeUndefined();
      expect(Object.keys(saved.truth.submissions)).toHaveLength(i);
      expect(score).not.toHaveBeenCalled(); expect(reveal).not.toHaveBeenCalled();
      for (const id of Object.keys(saved.players)) expectPrivate((await service.view(saved.id, id))!, Number(id.slice(1)) <= i);
    }
    for (const stream of Object.values(messages)) for (const message of stream) {
      expect(message.type).toBe("GAME_VIEW"); if (message.type === "GAME_VIEW") expectPrivate(message.view, message.view.truth!.submitted);
    }
    const before = (await repo.get("isolated-finalization"))!; const serialized = JSON.stringify(before);
    const env = envelope("p9", before);
    commit.mockClear();
    const result = await service.execute(env);
    expect(result.ok).toBe(true);
    const final = (await repo.get(before.id))!;
    expect(final).toMatchObject({ phase: "GAME_ENDED", round: 9, version: before.version + 4 });
    expect(commit).toHaveBeenCalledExactlyOnceWith(final, before.version);
    expect(score).toHaveBeenCalledTimes(1); expect(reveal).toHaveBeenCalledTimes(1);
    expect(score.mock.calls[0]![0].phase).toBe("FINAL_SCORING"); expect(reveal.mock.calls[0]![0].phase).toBe("DEBRIEF");
    expect(JSON.stringify(before)).toBe(serialized);
    expect(final.truth.ranking.map(p => p.rank)).toEqual([1, 1, 3, 3, 3, 3, 3, 3, 3]);
    expect(final.truth.ranking.slice(0, 2).map(p => p.playerId)).toEqual(["p1", "p2"]);
    for (const p of Object.values(final.players)) {
      expect(final.truth.evaluations[p.id]).toMatchObject({ rawScore: 16, truthPM: 5, correctArmies: 8, correctRoles: 8, exactBoth: 8 });
      expect(p.private.score.totalPM).toBe(p.private.score.cardsPM + p.private.score.missionsPM + p.private.score.rolePM + 5);
      expect(p.resources).toEqual(before.players[p.id]!.resources);
      const stream = messages[p.id]!; expect(stream).toHaveLength(9);
      const last = stream[8]!; expect(last.type).toBe("GAME_VIEW");
      if (last.type === "GAME_VIEW") {
        expect(last.view.phase).toBe("GAME_ENDED"); expect(last.view.debrief).toHaveLength(9); expect(last.view.ranking).toEqual(final.truth.ranking);
        expect(JSON.stringify(last.view)).not.toContain("guesses");
      }
    }
    expect((await service.execute(env))).toMatchObject({ ok: true, duplicate: true });
    expect(await repo.get(final.id)).toBe(final); expect(resolveAutomaticMilitaryPhases(final)).toBe(final);
    expect(commit).toHaveBeenCalledTimes(1); expect(score).toHaveBeenCalledTimes(1); expect(reveal).toHaveBeenCalledTimes(1);
    const rejected = await service.execute(envelope("p9", final, "new-id-after-end"));
    expect(rejected).toMatchObject({ ok: false, message: "INVALID_PHASE" }); expect(commit).toHaveBeenCalledTimes(1);
    expect(messages.p1).toHaveLength(9);
  });

  it("routes all nine timeout fallbacks through the same orchestration and never repeats the last one", async () => {
    const initial = fixture(); const { repo, service, messages } = await setup(initial);
    const commit = vi.spyOn(repo, "compareAndSwap"); const score = vi.spyOn(core, "resolveFinalScoring");
    for (let i = 1; i <= 9; i++) {
      const before = (await repo.get(initial.id))!;
      const saved = (await service.applyTimeout(initial.id, `p${i}`))!;
      expect(saved.phase).toBe(i === 9 ? "GAME_ENDED" : "TRUTH_PHASE");
      expect(saved.truth.submissions[`p${i}`]).toMatchObject({ guesses: [], locked: true, timedOut: true });
      expect(commit).toHaveBeenLastCalledWith(saved, before.version);
      if (i < 9) expect(score).not.toHaveBeenCalled();
    }
    const final = (await repo.get(initial.id))!;
    expect(score).toHaveBeenCalledTimes(1); expect(commit).toHaveBeenCalledTimes(9);
    for (const evaluation of Object.values(final.truth.evaluations)) expect(evaluation).toMatchObject({ rawScore: -16, truthPM: 0 });
    expect(await service.applyTimeout(initial.id, "p9")).toBe(final);
    expect(commit).toHaveBeenCalledTimes(9); expect(messages.p1).toHaveLength(9);
  });

  it.each([false, true] as const)("keeps known Diplomat history %s authoritative without changing the scoring rule", async history => {
    const initial = fixture(); initial.players.p1!.private.identity!.roleId = "DIPLOMAT";
    initial.players.p1!.private.role.diplomatAttackedByAlly = history;
    const source = eight(initial); const { repo, service, envelope } = await setup(source);
    expect((await service.execute(envelope("p9"))).ok).toBe(true);
    const final = (await repo.get(source.id))!;
    expect(final.phase).toBe("GAME_ENDED");
    expect(final.players.p1!.private.score.rolePM).toBe(history ? 0 : 3);
    expect(final.players.p1!.private.role.diplomatAttackedByAlly).toBe(history);
  });

  it("does not require Diplomat history for another role", async () => {
    const initial = fixture(); for (const p of Object.values(initial.players)) delete p.private.role.diplomatAttackedByAlly;
    const source = eight(initial); const { repo, service, envelope } = await setup(source);
    expect((await service.execute(envelope("p9"))).ok).toBe(true);
    expect((await repo.get(source.id))!.phase).toBe("GAME_ENDED");
  });

  it.each(["command", "timeout"] as const)("rolls back the entire %s when Diplomat history is unknown", async kind => {
    // Fail on the ninth player's score, after eight scores have been computed.
    const initial = fixture(); initial.players.p9!.private.identity!.roleId = "DIPLOMAT";
    delete initial.players.p9!.private.role.diplomatAttackedByAlly;
    const source = eight(initial); const serialized = JSON.stringify(source);
    const { repo, service, messages, envelope } = await setup(source); const commit = vi.spyOn(repo, "compareAndSwap");
    if (kind === "command") expect(await service.execute(envelope("p9"))).toMatchObject({ ok: false, message: "DIPLOMAT_HISTORY_UNKNOWN", view: { phase: "TRUTH_PHASE" } });
    else expect(await service.applyTimeout(source.id, "p9")).toBe(source);
    expect(commit).not.toHaveBeenCalled(); expect(JSON.stringify(await repo.get(source.id))).toBe(serialized);
    expect(source.truth.submissions).not.toHaveProperty("p9");
    expect(Object.values(messages).every(stream => stream.length === 0)).toBe(true);
  });

  it("discards completed scoring too if the subsequent debrief fails", async () => {
    const source = eight(); const before = JSON.stringify(source);
    const { repo, service, messages, envelope } = await setup(source);
    const commit = vi.spyOn(repo, "compareAndSwap");
    const score = vi.spyOn(core, "resolveFinalScoring");
    vi.spyOn(core, "revealDebrief").mockImplementation(() => { throw new Error("ISOLATED_DEBRIEF_FAILURE"); });
    expect(await service.execute(envelope("p9"))).toMatchObject({ ok: false, message: "ISOLATED_DEBRIEF_FAILURE" });
    expect(score).toHaveBeenCalledTimes(1);
    expect(score.mock.results[0]!.value.phase).toBe("DEBRIEF");
    expect(JSON.stringify(await repo.get(source.id))).toBe(before);
    expect(commit).not.toHaveBeenCalled();
    expect(Object.values(messages).every(stream => stream.length === 0)).toBe(true);
  });

  it("allows only one atomic finalization when two last submissions race", async () => {
    const source = eight(); const { repo, service, messages, envelope } = await setup(source);
    const commit = vi.spyOn(repo, "compareAndSwap");
    const results = await Promise.all([service.execute(envelope("p9", source, "race-a")), service.execute(envelope("p9", source, "race-b"))]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(results.find(r => !r.ok)).toMatchObject({ ok: false, code: "VERSION_CONFLICT" });
    expect(commit.mock.results).toHaveLength(2);
    const final = (await repo.get(source.id))!;
    expect(final.phase).toBe("GAME_ENDED"); expect(final.processedCommands).toHaveLength(1);
    expect(Object.keys(final.truth.evaluations)).toHaveLength(9); expect(final.truth.debrief).toHaveLength(9);
    expect(messages.p1).toHaveLength(1);
    expect(final.players.p9!.private.score.truthPM).toBe(5);
  });

  it("protects a command racing the last timeout with CAS", async () => {
    const source = eight(); const { repo, service, messages, envelope } = await setup(source);
    await Promise.all([service.execute(envelope("p9")), service.applyTimeout(source.id, "p9")]);
    const final = (await repo.get(source.id))!;
    expect(final.phase).toBe("GAME_ENDED"); expect(messages.p1).toHaveLength(1);
    expect(final.players.p9!.private.score.truthPM).toBe(final.truth.submissions.p9!.timedOut ? 0 : 5);
    expect(resolveAutomaticMilitaryPhases(final)).toBe(final);
  });

  it("does not persist or broadcast intermediate states when CAS rejects the candidate", async () => {
    const source = eight(); const { repo, service, messages, envelope } = await setup(source);
    vi.spyOn(repo, "compareAndSwap").mockResolvedValue(false);
    expect(await service.execute(envelope("p9"))).toMatchObject({ ok: false, code: "VERSION_CONFLICT" });
    expect(await repo.get(source.id)).toBe(source);
    expect(Object.values(messages).every(stream => stream.length === 0)).toBe(true);
  });

  it.each(["TRUTH_PHASE", "FINAL_SCORING", "DEBRIEF"] as const)("never finalizes persisted %s on consultation or reconnection", async phase => {
    let source = eight();
    if (phase !== "TRUTH_PHASE") source = core.submitTruth(source, "p9", guesses(source, "p9"));
    if (phase === "DEBRIEF") source = core.resolveFinalScoring(source);
    const { repo, service } = await setup(source); const commit = vi.spyOn(repo, "compareAndSwap");
    expect((await service.view(source.id, "p1"))!.phase).toBe(phase);
    expect((await service.reconnect(source.id, { playerId: "p1", send: () => {} }))!.phase).toBe(phase);
    expect(await repo.get(source.id)).toBe(source); expect(commit).not.toHaveBeenCalled();
  });

  it("round-trips final state, ranking, scores and private projections and safely recognizes a replay after restoration", async () => {
    const source = eight(); const { repo, service, envelope } = await setup(source); const env = envelope("p9");
    expect((await service.execute(env)).ok).toBe(true);
    const final = (await repo.get(source.id))!; const restored = JSON.parse(JSON.stringify(final)) as core.GameState;
    const isolated = await setup(restored); const commit = vi.spyOn(isolated.repo, "compareAndSwap");
    expect(restored).toEqual(final);
    expect((await isolated.service.execute(env))).toMatchObject({ ok: true, duplicate: true });
    expect(commit).not.toHaveBeenCalled();
    for (const id of Object.keys(final.players)) expect(await isolated.service.view(final.id, id)).toEqual(core.projectGameView(final, id));
  });
});
