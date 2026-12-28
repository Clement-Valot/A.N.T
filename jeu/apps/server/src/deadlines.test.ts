import { describe, expect, it, vi } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import type { DeadlineDecisionKind, DeadlineWindow } from "../../../packages/game-core/src/deadline-state";
import type { ClientCommand, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { checkedDeadlineState, withDeadlineTracking } from "./deadlines";
import { MVP_DEADLINE_DURATIONS } from "./deadline-policy";
import { PostgresGameRepository, type SqlExecutor } from "./persistence";

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
function draft(tracked = true): core.GameState {
  let g = core.createGame("isolated-deadlines135ca");
  if (tracked) g = withDeadlineTracking(g);
  g = core.installCardCatalog(g, [{ id: "D135", name: "Technical deadline component", tier: "COMPONENT", families: ["AIR"], cost: 1, pm: 1 }], {
    COMPONENT: Array.from({ length: 30 }, (_, i) => `D135#${i}`), WEAPON: [], HEAVY_WEAPON: [], FORBIDDEN_ARSENAL: [],
  });
  for (let i = 1; i <= 9; i++) g = core.addPlayer(g, { id: `p${i}`, displayName: `Fiction ${i}` });
  g = core.dealMissionDrafts(core.startGame(g, () => 0), () => 0);
  for (let i = 1; i <= 8; i++) g = core.selectMissionDraft(g, `p${i}`, g.players[`p${i}`]!.private.missionDraft.offeredMissionIds.slice(0, 2));
  return g;
}
async function setup(initial = draft()) {
  const repo = new InMemoryGameRepository(); await repo.put(initial);
  const hub = new ConnectionHub(), clock = { now: 1000 }; let sequence = 0;
  const runtime = { now: () => clock.now, windowId: () => `window-${++sequence}`, random: () => 0 };
  const service = new AuthoritativeGameService(repo, hub, runtime);
  const state = async () => (await repo.get(initial.id))!;
  const send = async (playerId: string, command: ClientCommand) => {
    const g = await state();
    return service.execute({ gameId: g.id, playerId, expectedGameVersion: g.version, commandId: `command-${++sequence}`, command });
  };
  const accept = async (playerId: string, command: ClientCommand) => expect((await send(playerId, command)).ok).toBe(true);
  const open = async () => {
    await accept("p9", { type: "SELECT_MISSIONS", payload: { missionIds: initial.players.p9!.private.missionDraft.offeredMissionIds.slice(0, 2) } });
    return (await state()).deadlines!.window!;
  };
  const market = async () => {
    for (const id of Object.keys((await state()).players)) await accept(id, { type: "PASS_PREPARATION", payload: {} });
    return (await state()).deadlines!.window!;
  };
  const accusation = async () => {
    await market();
    while ((await state()).phase === "MARKET") {
      const g = await state(); await accept(core.currentMarketPlayer(g)!, { type: "PASS_MARKET", payload: {} });
    }
    for (const id of Object.keys((await state()).players)) await accept(id, { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } });
    return (await state()).deadlines!.window!;
  };
  const decision = (w: DeadlineWindow, kind: DeadlineDecisionKind, playerId?: string) => w.decisions.find(d => d.kind === kind && (!playerId || d.playerId === playerId))!;
  return { repo, hub, clock, runtime, service, state, send, accept, open, market, accusation, decision };
}

describe("135.C Lot A — persistent authoritative deadlines, no scheduler", () => {
  it("opens PREPARATION in the same winning command CAS, never during a read or draft", async () => {
    const h = await setup(); const initial = await h.state();
    expect(initial.deadlines).toEqual({ schemaVersion: 1, generation: 0, window: null });
    await h.service.view(initial.id, "p1"); expect(await h.state()).toBe(initial);
    const cas = vi.spyOn(h.repo, "compareAndSwap"); const w = await h.open();
    expect(cas).toHaveBeenCalledTimes(1);
    expect(cas.mock.calls[0]![1]).toBe(initial.version);
    expect(cas.mock.calls[0]![0].deadlines!.window).toEqual(w);
    expect(w).toMatchObject({ gameId: initial.id, round: 1, phase: "PREPARATION", scope: "PHASE", startedAt: 1000, expiresAt: 31000, durationMs: 30000 });
    expect(w.decisions).toHaveLength(9); expect(checkedDeadlineState(await h.state())).toBeDefined();
  });
  it("CAS loser persists neither command nor deadline and broadcasts nothing", async () => {
    const h = await setup(); const initial = clone(await h.state()); const frames: ServerMessage[] = [];
    h.hub.connect(initial.id, { playerId: "p1", send: m => frames.push(m) });
    vi.spyOn(h.repo, "compareAndSwap").mockResolvedValue(false);
    const result = await h.send("p9", { type: "SELECT_MISSIONS", payload: { missionIds: initial.players.p9!.private.missionDraft.offeredMissionIds.slice(0, 2) } });
    expect(result).toMatchObject({ ok: false, code: "VERSION_CONFLICT" });
    expect(await h.state()).toEqual(initial); expect(frames).toEqual([]);
  });
  it("keeps a common deadline after an individual pass and rejects a premature expiration", async () => {
    const h = await setup(); const w = await h.open();
    await h.accept("p1", { type: "PASS_PREPARATION", payload: {} });
    h.clock.now = w.expiresAt - 1; const before = await h.state();
    expect(await h.service.expireDeadline(before.id, w.id, h.decision(w, "PREPARATION", "p2").id)).toMatchObject({ status: "NOT_DUE" });
    expect(await h.state()).toBe(before); expect(before.deadlines!.window).toEqual(w);
  });
  it("expires without any connected client and never repeats a locked decision", async () => {
    const h = await setup(); const w = await h.open(); h.clock.now = w.expiresAt;
    const d = h.decision(w, "PREPARATION");
    expect(await h.service.expireDeadline(w.gameId, w.id, d.id)).toMatchObject({ status: "APPLIED" });
    const after = await h.state(); expect(after.players[d.playerId]!.private.preparation.ready).toBe(true);
    expect(after.deadlines!.window).toEqual(w);
    expect(await h.service.expireDeadline(w.gameId, w.id, d.id)).toMatchObject({ status: "NOT_PENDING" });
    expect(await h.state()).toBe(after);
  });
  it("reconciles nine concurrent expirations, and a new window gets a full delay at recovery time", async () => {
    const h = await setup(); const w = await h.open(); h.clock.now = 100000;
    const results = await Promise.all(w.decisions.map(d => h.service.expireDeadline(w.gameId, w.id, d.id)));
    expect(results.every(r => r.status === "APPLIED")).toBe(true);
    const g = await h.state(); expect(g.phase).toBe("MARKET");
    expect(g.deadlines!.window).toMatchObject({ startedAt: 100000, expiresAt: 120000, scope: "TURN", activePlayerId: core.currentMarketPlayer(g) });
    expect(await h.service.expireDeadline(g.id, w.id, w.decisions[0]!.id)).toMatchObject({ status: "STALE" });
  });
  it("starts a new MARKET deadline for each active player and never reuses its window identity", async () => {
    const h = await setup(); await h.open(); const w = await h.market();
    h.clock.now += 7000;
    await h.accept(w.activePlayerId!, { type: "PASS_MARKET", payload: {} });
    const next = (await h.state()).deadlines!.window!;
    expect(next.id).not.toBe(w.id); expect(next.activePlayerId).not.toBe(w.activePlayerId);
    expect(next.startedAt).toBe(h.clock.now); expect(next.expiresAt).toBe(h.clock.now + 20000);
    h.clock.now = next.expiresAt;
    expect(await h.service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).toMatchObject({ status: "STALE" });
  });
  it("MARKET fallback buys once at authoritative cost, without double effect", async () => {
    const h = await setup(); await h.open(); const w = await h.market();
    const before = await h.state(), id = w.activePlayerId!, card = before.market.rows[0]!.slots[0]!.cardInstanceId!;
    const price = core.marketPurchaseCost(before, id, card); h.clock.now = w.expiresAt;
    expect((await h.service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("APPLIED");
    const after = await h.state(); expect(after.players[id]!.resources.coins).toBe(before.players[id]!.resources.coins - price);
    expect(after.players[id]!.stacks).toHaveLength(1);
    expect((await h.service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("STALE");
    expect(await h.state()).toBe(after);
  });
  it("keeps the recorded policy after configuration changes; only the next turn changes duration", async () => {
    const h = await setup(); await h.open(); const w = await h.market();
    const service = new AuthoritativeGameService(h.repo, h.hub, { ...h.runtime, durations: { ...MVP_DEADLINE_DURATIONS, MARKET: 50000 } });
    h.clock.now = w.expiresAt;
    expect((await service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("APPLIED");
    const next = (await h.state()).deadlines!.window!;
    expect(w.durationMs).toBe(20000); expect(next.durationMs).toBe(50000);
    expect(next.expiresAt).toBe(h.clock.now + 50000);
  });
  it("shares one deadline for accusations and independent Strategist decisions, with no charge consumed", async () => {
    const h = await setup(); await h.open(); const w = await h.accusation();
    expect(w.durationMs).toBe(25000); const d = h.decision(w, "STRATEGIST"); expect(d).toBeDefined();
    const g = await h.state(), charges = g.players[d.playerId]!.private.strategistIntervention.charges;
    h.clock.now = w.expiresAt;
    await h.service.expireDeadline(g.id, w.id, h.decision(w, "ACCUSATION", d.playerId).id);
    let current = await h.state(); expect(current.players[d.playerId]!.private.strategistIntervention.respondedThisRound).toBe(false);
    expect(current.deadlines!.window).toEqual(w);
    expect((await h.service.expireDeadline(g.id, w.id, d.id)).status).toBe("APPLIED");
    current = await h.state(); expect(current.players[d.playerId]!.private.strategistIntervention).toMatchObject({ charges, respondedThisRound: true });
    expect(current.deadlines!.window).toEqual(w);
  });
  it("Strategist expiration first does not answer their accusation", async () => {
    const h = await setup(); await h.open(); const w = await h.accusation(); h.clock.now = w.expiresAt;
    const d = h.decision(w, "STRATEGIST"); await h.service.expireDeadline(w.gameId, w.id, d.id);
    expect((await h.state()).players[d.playerId]!.private.accusation.submitted).toBe(false);
  });
  it("closes accusation and opens next-round PREPARATION atomically without carrying an expired date", async () => {
    const h = await setup(); await h.open(); const w = await h.accusation(); h.clock.now = w.expiresAt + 50000;
    for (const d of w.decisions) expect((await h.service.expireDeadline(w.gameId, w.id, d.id)).status).toBe("APPLIED");
    const g = await h.state(); expect(g).toMatchObject({ phase: "PREPARATION", round: 2 });
    expect(g.deadlines!.window).toMatchObject({ phase: "PREPARATION", startedAt: h.clock.now, expiresAt: h.clock.now + 30000 });
  });
  it.each(["manual-first", "timeout-first"] as const)("first CAS wins a manual/timeout race: %s", async order => {
    const h = await setup(); const w = await h.open(); h.clock.now = w.expiresAt;
    const before = await h.state();
    const manual = () => h.service.execute({ gameId: before.id, playerId: "p1", expectedGameVersion: before.version,
      commandId: "race-manual", command: { type: "PASS_PREPARATION", payload: {} } });
    const expire = () => h.service.expireDeadline(w.gameId, w.id, h.decision(w, "PREPARATION", "p1").id);
    if (order === "manual-first") {
      const [m, t] = await Promise.all([manual(), expire()]); expect(m.ok).toBe(true); expect(t.status).toBe("NOT_PENDING");
    } else {
      const [t, m] = await Promise.all([expire(), manual()]); expect(t.status).toBe("APPLIED"); expect(m.ok).toBe(false);
    }
    expect((await h.state()).version).toBe(before.version + 1);
    expect((await h.state()).deadlines!.window).toEqual(w);
  });
  it("a manual command after expiration can win before any timeout commits", async () => {
    const h = await setup(); const w = await h.open(); h.clock.now = w.expiresAt + 10000;
    await h.accept("p1", { type: "PASS_PREPARATION", payload: {} });
    expect((await h.service.expireDeadline(w.gameId, w.id, h.decision(w, "PREPARATION", "p1").id)).status).toBe("NOT_PENDING");
  });
  it("presence and reconnect never renew a deadline or leak metadata", async () => {
    const h = await setup(); const w = await h.open(); h.clock.now += 10000;
    await h.service.setConnected(w.gameId, "p1", false);
    const before = await h.state(); const frames: ServerMessage[] = [];
    await h.service.reconnect(w.gameId, { playerId: "p1", send: m => frames.push(m) });
    expect(await h.state()).toBe(before); expect(before.deadlines!.window).toEqual(w);
    for (const id of Object.keys(before.players)) {
      const view = await h.service.view(before.id, id);
      expect(view).not.toHaveProperty("deadlines"); expect(JSON.stringify(view)).not.toContain(w.id);
      expect(view!.players.every(p => !("private" in p) && !("resources" in p))).toBe(true);
    }
    expect(frames[0]).toMatchObject({ type: "RESYNC_REQUIRED", view: core.projectGameView(before, "p1") });
    h.clock.now = w.expiresAt;
    const d = h.decision(w, "PREPARATION", "p1");
    await Promise.all([h.service.setConnected(w.gameId, "p2", false), h.service.expireDeadline(w.gameId, w.id, d.id)]);
    expect((await h.state()).players.p1!.private.preparation.ready).toBe(true);
    expect((await h.state()).deadlines!.window).toEqual(w);
  });
  it("restores modern JSON metadata, counts downtime, and does not use the reload time as start", async () => {
    const h = await setup(); const w = await h.open();
    const restored = await setup(clone(await h.state())); restored.clock.now = w.expiresAt + 100000;
    expect((await restored.state()).deadlines!.window).toEqual(w);
    expect((await restored.service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("APPLIED");
    expect((await restored.state()).deadlines!.window).toEqual(w);
  });
  it("historical snapshots remain readable and ineligible, even after normal phase transitions", async () => {
    const h = await setup(draft(false));
    const before = await h.state();
    expect((await h.service.expireDeadline(before.id, "unknown", "unknown")).status).toBe("INELIGIBLE");
    expect(await h.state()).toBe(before);
    await h.accept("p9", { type: "SELECT_MISSIONS", payload: { missionIds: before.players.p9!.private.missionDraft.offeredMissionIds.slice(0, 2) } });
    const g = await h.state(); expect(g.phase).toBe("PREPARATION"); expect(g).not.toHaveProperty("deadlines");
    expect(() => withDeadlineTracking(g)).toThrow("DEADLINES_NEW_GAME_ONLY");
  });
  it("guards tracked games against the old unqualified timeout entry point", async () => {
    const h = await setup(); const w = await h.open(); const before = await h.state(); h.clock.now = w.expiresAt;
    expect(await h.service.applyTimeout(w.gameId, "p1")).toBe(before);
  });
  it("bounded CAS retries retain identity/date and expose a conflict instead of inventing a delay", async () => {
    const h = await setup(); const w = await h.open(); h.clock.now = w.expiresAt;
    const before = await h.state(); const cas = vi.spyOn(h.repo, "compareAndSwap").mockResolvedValue(false);
    expect((await h.service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("CONFLICT");
    expect(cas).toHaveBeenCalledTimes(16); expect(await h.state()).toBe(before);
    cas.mockRestore(); expect((await h.service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("APPLIED");
  });
  it("unknown schema or mismatched metadata fails closed, with no deadline inferred", async () => {
    const h = await setup(); const w = await h.open(); const g = clone(await h.state());
    g.deadlines!.window!.gameId = "other-isolated-game"; await h.repo.put(g); h.clock.now = w.expiresAt;
    expect((await h.service.expireDeadline(g.id, w.id, w.decisions[0]!.id)).status).toBe("ERROR");
    expect(await h.state()).toBe(g);
    const future: core.GameState = JSON.parse(JSON.stringify(g).replace('"schemaVersion":1', '"schemaVersion":2'));
    await h.repo.put(future);
    expect((await h.service.expireDeadline(g.id, w.id, w.decisions[0]!.id)).status).toBe("ERROR");
  });
  it("SQL snapshot adapter round-trips metadata with CAS using an isolated JSON-only executor", async () => {
    const h = await setup(); const w = await h.open(); let stored = JSON.stringify(await h.state());
    const sql: SqlExecutor = { async query<T>(sql: string, params: readonly unknown[]) {
      const current: core.GameState = JSON.parse(stored);
      if (sql.startsWith("select")) return { rows: [{ state_json: current, version: current.version }] as T[], rowCount: 1 };
      if (sql.startsWith("update") && current.version === params[3]) { stored = JSON.stringify(params[2]); return { rows: [] as T[], rowCount: 1 }; }
      return { rows: [] as T[], rowCount: 0 };
    } };
    const repo = new PostgresGameRepository(sql);
    const restored = (await repo.get(w.gameId))!; expect(restored.deadlines!.window).toEqual(w);
    const service = new AuthoritativeGameService(repo, new ConnectionHub(), { ...h.runtime, now: () => w.expiresAt });
    expect((await service.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("APPLIED");
    const after = (await repo.get(w.gameId))!; expect(after.deadlines!.window).toEqual(w);
    expect(await repo.compareAndSwap(restored, restored.version)).toBe(false);
    expect(await repo.get(w.gameId)).toEqual(after);
  });
  it("a failed new-window preparation persists no partial phase, income, command or metadata", async () => {
    const h = await setup(); await h.open(); const w = await h.market();
    const before = await h.state();
    const failing = new AuthoritativeGameService(h.repo, h.hub, { ...h.runtime, windowId: () => { throw new Error("TEST_WINDOW_FAILURE"); } });
    const cas = vi.spyOn(h.repo, "compareAndSwap"); h.clock.now = w.expiresAt;
    expect((await failing.expireDeadline(w.gameId, w.id, w.decisions[0]!.id)).status).toBe("ERROR");
    expect(await h.state()).toBe(before); expect(cas).not.toHaveBeenCalled();
    const result = await failing.execute({ gameId: before.id, playerId: w.activePlayerId!, expectedGameVersion: before.version,
      commandId: "failed-new-window", command: { type: "PASS_MARKET", payload: {} } });
    expect(result).toMatchObject({ ok: false, message: "TEST_WINDOW_FAILURE" });
    expect(await h.state()).toBe(before); expect(cas).not.toHaveBeenCalled();
  });
  it("concurrent duplicate expirations accept only one effect", async () => {
    const h = await setup(); const w = await h.open(); h.clock.now = w.expiresAt;
    const before = await h.state(); const id = w.decisions[0]!.id;
    const results = await Promise.all([h.service.expireDeadline(w.gameId, w.id, id), h.service.expireDeadline(w.gameId, w.id, id)]);
    expect(results.map(r => r.status).sort()).toEqual(["APPLIED", "NOT_PENDING"]);
    expect((await h.state()).version).toBe(before.version + 1);
  });
  it("all accusation decisions may expire concurrently, including the independent tenth Strategist decision", async () => {
    const h = await setup(); await h.open(); const w = await h.accusation(); h.clock.now = w.expiresAt;
    expect(w.decisions).toHaveLength(10);
    const results = await Promise.all(w.decisions.map(d => h.service.expireDeadline(w.gameId, w.id, d.id)));
    expect(results.every(r => r.status === "APPLIED")).toBe(true);
    expect(await h.state()).toMatchObject({ phase: "PREPARATION", round: 2 });
  });
  it("an already manual Strategist pass is not replayed at the shared deadline", async () => {
    const h = await setup(); await h.open(); const w = await h.accusation();
    const d = h.decision(w, "STRATEGIST");
    await h.accept(d.playerId, { type: "STRATEGIST_PASS", payload: {} });
    const before = await h.state(); h.clock.now = w.expiresAt;
    expect((await h.service.expireDeadline(w.gameId, w.id, d.id)).status).toBe("NOT_PENDING");
    expect(await h.state()).toBe(before); expect(before.players[d.playerId]!.private.accusation.submitted).toBe(false);
    expect(before.deadlines!.window).toEqual(w);
  });
  it("all five timed phases flow through nine rounds; TRUTH shares 90s and closes metadata at GAME_ENDED", async () => {
    const h = await setup(); await h.open(); const observed = new Set<string>();
    for (let boundary = 0; boundary < 150 && (await h.state()).phase !== "TRUTH_PHASE"; boundary++) {
      const g = await h.state(), w = g.deadlines!.window!;
      expect(checkedDeadlineState(g)).toBeDefined(); observed.add(w.phase);
      h.clock.now = w.expiresAt;
      for (const d of w.decisions) expect((await h.service.expireDeadline(g.id, w.id, d.id)).status).toBe("APPLIED");
    }
    const truth = await h.state(), w = truth.deadlines!.window!;
    expect(truth).toMatchObject({ phase: "TRUTH_PHASE", round: 9 });
    expect(observed).toEqual(new Set(["PREPARATION", "MARKET", "MILITARY_PROGRAMMING", "ACCUSATION_WINDOW"]));
    expect(w).toMatchObject({ phase: "TRUTH_PHASE", durationMs: 90000, expiresAt: w.startedAt + 90000 });
    h.clock.now = w.expiresAt;
    for (const d of w.decisions.slice(0, 8)) {
      expect((await h.service.expireDeadline(w.gameId, w.id, d.id)).status).toBe("APPLIED");
      expect((await h.state()).phase).toBe("TRUTH_PHASE");
      expect(core.projectGameView(await h.state(), "p1")).not.toHaveProperty("debrief");
    }
    // The last expiration must not partially persist if final scoring fails.
    const beforeLast = clone(await h.state());
    // Deliberately inject the known scoring-error fixture; roster RNG need not
    // include DIPLOMAT among its six special roles. No real snapshot is used.
    const diplomat = beforeLast.players.p9!;
    diplomat.private.identity!.roleId = "DIPLOMAT";
    delete diplomat.private.role.diplomatAttackedByAlly;
    await h.repo.put(beforeLast); const cas = vi.spyOn(h.repo, "compareAndSwap");
    const last = w.decisions.at(-1)!;
    expect((await h.service.expireDeadline(w.gameId, w.id, last.id)).status).toBe("ERROR");
    expect(await h.state()).toBe(beforeLast); expect(cas).not.toHaveBeenCalled();
    diplomat.private.role.diplomatAttackedByAlly = false; // Isolated fixture repair, no real snapshot.
    await h.repo.put(clone(beforeLast));
    expect((await h.service.expireDeadline(w.gameId, w.id, last.id)).status).toBe("APPLIED");
    const final = await h.state(); expect(final).toMatchObject({ phase: "GAME_ENDED", round: 9, deadlines: { window: null } });
    expect(checkedDeadlineState(final)).toBeDefined();
    expect((await h.service.expireDeadline(w.gameId, w.id, last.id)).status).toBe("STALE");
    expect(await h.state()).toBe(final);
  });
});
