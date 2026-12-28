import {afterEach, describe, expect, it, vi} from "vitest";
import type {CommandEnvelope, ServerMessage} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService, ConnectionHub, InMemoryGameRepository} from "./index";
import {RealtimeGateway} from "./transport";
import {createLocalTestGame} from "./local-test-game";
import * as core from "../../../packages/game-core/src/index";
import {JsonSocketConnection} from "./transport";
import {createOwnedSchedulerContext} from "./isolated-scheduler";
import {ControlledClock, schedulerEnv} from "./scheduler-test.fixture";

afterEach(() => vi.restoreAllMocks());

async function fixture() {
  const game = createLocalTestGame("isolated-browser-send-failure", {random: () => 0});
  const repo = new InMemoryGameRepository(); await repo.put(game);
  const hub = new ConnectionHub(), service = new AuthoritativeGameService(repo, hub);
  const gateway = new RealtimeGateway(service, hub);
  let fail = false;
  const frames: ServerMessage[][] = [[], [], []];
  const connections = [];
  for (let i = 0; i < 3; i++) {
    const principal = {gameId: game.id, playerId: `player-${i + 1}`};
    const connection = (await gateway.connect(principal, {send(raw) {
      if (i === 0 && fail) throw new Error("PRIVATE_TRANSPORT_SENTINEL");
      frames[i]!.push(JSON.parse(raw) as ServerMessage);
    }}))!;
    connections.push({principal, connection});
  }
  const current = (await repo.get(game.id))!;
  const envelope: CommandEnvelope = {
    gameId: game.id, playerId: "player-2", commandId: "original",
    expectedGameVersion: current.version,
    command: {type: "SELECT_MISSIONS", payload: {missionIds: current.players["player-2"]!.private.missionDraft.offeredMissionIds.slice(0, 2)}}
  };
  return {game, repo, hub, service, gateway, frames, connections, envelope, fail: () => {fail = true;}};
}

describe("143.C.2 per-recipient synchronous delivery failure", () => {
  it("T1/T2/T3: preserves other recipients, committed ACK and exact-ID replay", async () => {
    const f = await fixture();
    for (const messages of f.frames) expect(messages[0]?.type).toBe("RESYNC_REQUIRED");
    const counts = f.frames.map(m => m.length);
    f.fail();
    const sender = f.connections[1]!;
    const result = await f.gateway.receive(sender.principal, JSON.stringify(f.envelope), sender.connection);
    expect(result.ok).toBe(true);
    f.gateway.sendResult(sender.principal, sender.connection, result);
    expect(f.frames[0]).toHaveLength(counts[0]!);
    for (const i of [1, 2]) expect(f.frames[i]![counts[i]!]?.type).toBe("GAME_VIEW");
    expect(f.frames[1]!.at(-1)).toEqual({type: "COMMAND_RESULT", result});
    const saved = (await f.repo.get(f.game.id))!;
    expect(saved.processedCommands.filter(id => id === "original")).toHaveLength(1);
    expect(await f.gateway.receive(sender.principal, JSON.stringify(f.envelope), sender.connection)).toMatchObject({ok: true, duplicate: true});
    expect(await f.repo.get(f.game.id)).toBe(saved);
  });

  it("T6: an old failing send and late close cannot remove its replacement", async () => {
    const f = await fixture(), a = f.connections[0]!, b = f.connections[1]!;
    const initial = (await f.repo.get(f.game.id))!;
    const original: CommandEnvelope = {...f.envelope, playerId: a.principal.playerId, commandId: "accepted-before-replacement",
      command: {type: "SELECT_MISSIONS", payload: {missionIds: initial.players[a.principal.playerId]!.private.missionDraft.offeredMissionIds.slice(0, 2)}}};
    expect(await f.gateway.receive(a.principal, JSON.stringify(original), a.connection)).toMatchObject({ok: true});
    const nextFrames: ServerMessage[] = [];
    const replacement = new JsonSocketConnection(a.principal.playerId, {send: raw => nextFrames.push(JSON.parse(raw) as ServerMessage)});
    // The hub's synchronous registration is the existing replacement boundary.
    vi.spyOn(a.connection, "send").mockImplementationOnce(() => {
      f.hub.connect(f.game.id, replacement);
      throw new Error("OLD_SEND_FAILED");
    });
    const current = (await f.repo.get(f.game.id))!;
    const result = await f.gateway.receive(b.principal, JSON.stringify({...f.envelope, expectedGameVersion: current.version}), b.connection);
    expect(result.ok).toBe(true);
    const saved = await f.repo.get(f.game.id);
    await f.gateway.disconnect(a.principal, a.connection);
    expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(f.gateway.isActive(a.principal, replacement)).toBe(true);
    expect(await f.gateway.receive(a.principal, JSON.stringify(original), a.connection)).toMatchObject({ok: false, message: "CONNECTION_REPLACED"});
    const replay = await f.gateway.receive(a.principal, JSON.stringify(original), replacement);
    expect(replay).toMatchObject({ok: true, duplicate: true});
    f.gateway.sendResult(a.principal, replacement, replay);
    expect(nextFrames.at(-1)).toEqual({type: "COMMAND_RESULT", result: replay});
    expect(await f.repo.get(f.game.id)).toBe(saved);
    for (let i = 3; i <= 9; i++) {
      const g = (await f.repo.get(f.game.id))!;
      expect(await f.service.execute({...original, playerId: `player-${i}`, commandId: `draft-${i}`, expectedGameVersion: g.version,
        command: {type: "SELECT_MISSIONS", payload: {missionIds: g.players[`player-${i}`]!.private.missionDraft.offeredMissionIds.slice(0, 2)}}})).toMatchObject({ok: true});
    }
    const ready = (await f.repo.get(f.game.id))!;
    expect(await f.gateway.receive(a.principal, JSON.stringify({...original, commandId: "fresh-on-replacement", expectedGameVersion: ready.version,
      command: {type: "PASS_PREPARATION", payload: {}}}), replacement)).toMatchObject({ok: true});
    expect((await f.repo.get(f.game.id))!.processedCommands.filter(id => id === original.commandId)).toHaveLength(1);
  });

  it("T7: never logs a transport exception or leaks another player's projection", async () => {
    const f = await fixture();
    const logs = [vi.spyOn(console, "log"), vi.spyOn(console, "warn"), vi.spyOn(console, "error"), vi.spyOn(console, "info")];
    const before = f.frames.map(m => m.length); f.fail();
    const result = await f.service.execute(f.envelope);
    expect(result.ok).toBe(true);
    for (const i of [1, 2]) {
      const message = f.frames[i]![before[i]!]!;
      expect(message).toEqual({type: "GAME_VIEW", gameId: f.game.id, gameVersion: result.gameVersion,
        view: core.projectGameView((await f.repo.get(f.game.id))!, `player-${i + 1}`)});
      expect(JSON.stringify(message)).not.toContain("PRIVATE_TRANSPORT_SENTINEL");
    }
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });

  it("T8: projection errors after commit still propagate", async () => {
    const f = await fixture();
    vi.spyOn(core, "projectGameView").mockImplementationOnce(() => {throw new Error("PROJECTION_FAILURE");});
    await expect(f.service.execute(f.envelope)).rejects.toThrow("PROJECTION_FAILURE");
    expect((await f.repo.get(f.game.id))!.processedCommands).toContain(f.envelope.commandId);
  });

  it("T9: storage failures still propagate without a commit or broadcast", async () => {
    const f = await fixture(), saved = await f.repo.get(f.game.id), counts = f.frames.map(m => m.length);
    vi.spyOn(f.repo, "compareAndSwap").mockRejectedValueOnce(new Error("STORAGE_FAILURE"));
    await expect(f.service.execute(f.envelope)).rejects.toThrow("STORAGE_FAILURE");
    expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(f.frames.map(m => m.length)).toEqual(counts);
  });

  it("T9: authoritative errors retain the existing domain rejection contract", async () => {
    const f = await fixture(), saved = await f.repo.get(f.game.id), counts = f.frames.map(m => m.length);
    vi.spyOn(core, "selectMissionDraft").mockImplementationOnce(() => {throw new Error("ENGINE_FAILURE");});
    expect(await f.service.execute(f.envelope)).toMatchObject({ok: false, code: "DOMAIN_REJECTED", message: "ENGINE_FAILURE"});
    expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(f.frames.map(m => m.length)).toEqual(counts);
  });

  it("T4/T5: committed expirations keep advancing with a controlled clock and a failing recipient", async () => {
    const clock = new ControlledClock();
    const context = await createOwnedSchedulerContext(schedulerEnv, {launcher: "memory-test", clock});
    const hub = new ConnectionHub(), service = new AuthoritativeGameService(context.repository, hub, {now: () => clock.now(), random: () => 0});
    const scheduler = context.attach!(service);
    const game = createLocalTestGame("isolated-browser-send-timers", {random: () => 0, deadlineTracking: true, deadlineRuntime: {now: () => clock.now()}});
    let fail = false, attempts = 0;
    const frames: ServerMessage[][] = [[], [], []];
    try {
      await context.repository.put(game);
      for (let i = 0; i < 3; i++) await service.reconnect(game.id, {playerId: `player-${i + 1}`, send(message) {
        if (i === 0 && fail) {attempts++; throw new Error("PRIVATE_EXPIRATION_SENTINEL");}
        frames[i]!.push(message);
      }});
      scheduler.claim(game.id); await scheduler.start(); fail = true;
      const commits = vi.spyOn(context.repository, "compareAndSwap");
      let steps = 0;
      while ((await context.repository.get(game.id))!.phase !== "GAME_ENDED" && steps++ < 150) {
        const current = (await context.repository.get(game.id))!;
        const window = current.deadlines!.window!;
        expect(window).toBeTruthy();
        await clock.advance(window.expiresAt - clock.now(), () => scheduler.idle());
        expect(scheduler.diagnostics().errors).toEqual([]);
        expect(scheduler.diagnostics().timers).toBeLessThanOrEqual(1);
      }
      const final = (await context.repository.get(game.id))!;
      expect(final).toMatchObject({phase: "GAME_ENDED", round: 9});
      expect(attempts).toBeGreaterThan(1);
      expect(frames[0]).toHaveLength(1);
      for (const i of [1, 2]) {
        expect(frames[i]).toHaveLength(commits.mock.calls.length + 1);
        expect(frames[i]!.at(-1)).toMatchObject({type: "GAME_VIEW", view: {phase: "GAME_ENDED"}});
      }
      expect(scheduler.diagnostics()).toMatchObject({timers: 0, errors: []});
      const count = commits.mock.calls.length;
      await clock.advance(90000, () => scheduler.idle());
      expect(commits).toHaveBeenCalledTimes(count);
      expect(await context.repository.get(game.id)).toBe(final);
    } finally {await scheduler.stop(); context.repository.dispose();}
  });

  it.each(["projection", "storage", "engine"] as const)("T8/T9: the scheduler still exposes a real %s failure", async kind => {
    const clock = new ControlledClock();
    const context = await createOwnedSchedulerContext(schedulerEnv, {launcher: "memory-test", clock});
    const hub = new ConnectionHub(), service = new AuthoritativeGameService(context.repository, hub, {now: () => clock.now(), random: () => 0});
    const scheduler = context.attach!(service);
    const game = createLocalTestGame("isolated-browser-real-failure", {random: () => 0, deadlineTracking: true, deadlineRuntime: {now: () => clock.now()}});
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await context.repository.put(game);
      await service.reconnect(game.id, {playerId: "player-1", send() {}});
      scheduler.claim(game.id); await scheduler.start();
      if (kind === "projection") vi.spyOn(core, "projectGameView").mockImplementation(() => {throw new Error("PRIVATE_PROJECTION_DETAIL");});
      if (kind === "storage") vi.spyOn(context.repository, "compareAndSwap").mockRejectedValue(new Error("PRIVATE_STORAGE_DETAIL"));
      if (kind === "engine") vi.spyOn(core, "selectMissionDraft").mockImplementation(() => {throw new Error("PRIVATE_ENGINE_DETAIL");});
      await clock.advance(game.deadlines!.window!.expiresAt - clock.now(), () => scheduler.idle());
      const code = kind === "engine" ? "EXPIRATION_ERROR" : "SCHEDULER_OPERATION_FAILED";
      expect(scheduler.diagnostics()).toMatchObject({timers: 0, errors: [{gameId: game.id, code}]});
      expect(log.mock.calls).toEqual([["ISOLATED_SCHEDULER_ERROR", code, game.id]]);
      const saved = await context.repository.get(game.id);
      await clock.advance(90000, () => scheduler.idle());
      expect(await context.repository.get(game.id)).toBe(saved);
    } finally {await scheduler.stop(); context.repository.dispose();}
  });
});
