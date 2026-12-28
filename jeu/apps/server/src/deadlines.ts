import type { GameState } from "../../../packages/game-core/src/index";
import type { DeadlineDecision, DeadlineDecisionKind, DeadlineStateV1, DeadlineWindow, TimedPhase } from "../../../packages/game-core/src/deadline-state";
import { MVP_DEADLINE_DURATIONS, type DeadlineDurations } from "./deadline-policy";

export interface DeadlineRuntime {
  now(): number;
  windowId(): string;
  durations: DeadlineDurations;
  random(): number;
}
export const defaultDeadlineRuntime: DeadlineRuntime = {
  now: () => Date.now(), windowId: () => globalThis.crypto.randomUUID(),
  durations: MVP_DEADLINE_DURATIONS, random: () => Math.random(),
};

/** Opt-in for NEW empty games only. Never invoked by a launcher in Lot A.
 * Not an administrative activation path for existing snapshots. */
export function withDeadlineTracking(game: GameState): GameState {
  if (game.phase !== "LOBBY" || game.version !== 0 || Object.keys(game.players).length || game.deadlines !== undefined)
    throw new Error("DEADLINES_NEW_GAME_ONLY");
  return { ...game, deadlines: { schemaVersion: 1, generation: 0, window: null } };
}
const timed = (phase: GameState["phase"]): phase is TimedPhase => Object.hasOwn(MVP_DEADLINE_DURATIONS, phase);
const active = (g: GameState) => g.priorityOrder[g.market.activePlayerIndex];
const decisionId = (playerId: string, kind: DeadlineDecisionKind) => JSON.stringify([playerId, kind]);
export function expectedDecisions(game: GameState): DeadlineDecision[] {
  const decisions: DeadlineDecision[] = [];
  const add = (playerId: string, kind: DeadlineDecisionKind) => decisions.push({ id: decisionId(playerId, kind), playerId, kind });
  if (game.phase === "MARKET") { const id = active(game); if (id) add(id, "MARKET"); return decisions; }
  for (const p of Object.values(game.players)) {
    switch (game.phase) {
      case "MISSION_DRAFT": add(p.id, "MISSION_DRAFT"); break;
      case "PREPARATION": add(p.id, "PREPARATION"); break;
      case "MILITARY_PROGRAMMING": add(p.id, "MILITARY"); break;
      case "ACCUSATION_WINDOW":
        add(p.id, "ACCUSATION");
        if (p.private.identity?.roleId === "STRATEGIST") add(p.id, "STRATEGIST");
        break;
      case "TRUTH_PHASE": add(p.id, "TRUTH"); break;
    }
  }
  return decisions;
}
export function decisionPending(game: GameState, d: DeadlineDecision): boolean {
  const p = game.players[d.playerId]; if (!p) return false;
  switch (d.kind) {
    case "MISSION_DRAFT": return game.phase === "MISSION_DRAFT" && !p.private.missionDraft.locked;
    case "PREPARATION": return game.phase === "PREPARATION" && !p.private.preparation.ready;
    case "MARKET": return game.phase === "MARKET" && active(game) === p.id;
    case "MILITARY": return game.phase === "MILITARY_PROGRAMMING" && !p.private.military.locked;
    case "ACCUSATION": return game.phase === "ACCUSATION_WINDOW" && !p.private.accusation.submitted;
    case "STRATEGIST": return game.phase === "ACCUSATION_WINDOW" && p.private.identity?.roleId === "STRATEGIST"
      && p.private.strategistIntervention.charges > 0 && !p.private.strategistIntervention.respondedThisRound;
    case "TRUTH": return game.phase === "TRUTH_PHASE" && !game.truth.submissions[p.id];
  }
}
export function windowMatches(game: GameState, w: DeadlineWindow): boolean {
  return w.gameId === game.id && w.round === game.round && w.phase === game.phase
    && w.scope === (game.phase === "MARKET" ? "TURN" : "PHASE")
    && (game.phase === "MARKET" ? w.activePlayerId === active(game) : w.activePlayerId === undefined);
}
/** Fail closed on unsupported/corrupt metadata; never infer dates. */
export function checkedDeadlineState(game: GameState): DeadlineStateV1 | undefined {
  const s = game.deadlines;
  if (s === undefined) return undefined;
  if (!s || s.schemaVersion !== 1 || !Number.isSafeInteger(s.generation) || s.generation < 0)
    throw new Error("INVALID_DEADLINE_STATE");
  const w = s.window;
  if (w === null) {
    // Older tracked snapshots legitimately had no draft timer. Do not infer one.
    if (timed(game.phase) && game.phase!=="MISSION_DRAFT") throw new Error("MISSING_DEADLINE_WINDOW");
    return s;
  }
  if (!w || !timed(w.phase) || !windowMatches(game, w) || !w.id || !Number.isSafeInteger(w.startedAt)
    || w.startedAt < 0 || !Number.isSafeInteger(w.durationMs) || w.durationMs <= 0
    || !Number.isSafeInteger(w.expiresAt) || w.expiresAt !== w.startedAt + w.durationMs || !Array.isArray(w.decisions))
    throw new Error("INVALID_DEADLINE_WINDOW");
  // Decisions remain listed after lock; pending status comes from authoritative game state.
  const allowed = expectedDecisions(game);
  if (new Set(w.decisions.map(d => d.id)).size !== w.decisions.length || w.decisions.some(d =>
    !allowed.some(a => a.id === d.id && a.kind === d.kind && a.playerId === d.playerId))
    || allowed.filter(d => decisionPending(game, d)).some(a => !w.decisions.some(d => d.id === a.id)))
    throw new Error("INVALID_DEADLINE_DECISIONS");
  return s;
}

/** Called only while preparing a command/expiration CAS. No timers, IO or writes.
 * Legacy games stay legacy. Only boundary changes open a new absolute window. */
export function reconcileDeadlines(before: GameState, next: GameState, runtime: DeadlineRuntime): GameState {
  const s = checkedDeadlineState(before);
  if (!s) return next;
  // An old tracked draft with a null window stays untimed while in this phase.
  // A NEW window is opened from the creation's pre-draft state, never on read.
  if(before.phase==="MISSION_DRAFT"&&s.window===null&&next.phase==="MISSION_DRAFT")return {...next,deadlines:s};
  if (s.window && windowMatches(next, s.window)) return { ...next, deadlines: s };
  if (!timed(next.phase)) return { ...next, deadlines: { ...s, window: null } };
  const startedAt = runtime.now(), durationMs = runtime.durations[next.phase];
  const generation = s.generation + 1, nonce = runtime.windowId();
  const id = JSON.stringify([next.id, generation, nonce]);
  if (!Number.isSafeInteger(startedAt) || startedAt < 0 || !Number.isSafeInteger(durationMs) || durationMs <= 0
    || !Number.isSafeInteger(startedAt + durationMs) || !Number.isSafeInteger(generation) || !nonce)
    throw new Error("INVALID_DEADLINE_OPENING");
  const window: DeadlineWindow = {
    id, gameId: next.id, round: next.round, phase: next.phase,
    scope: next.phase === "MARKET" ? "TURN" : "PHASE",
    ...(next.phase === "MARKET" ? { activePlayerId: active(next) } : {}),
    startedAt, durationMs, expiresAt: startedAt + durationMs, decisions: expectedDecisions(next).filter(d => decisionPending(next, d)),
  };
  return { ...next, deadlines: { schemaVersion: 1, generation, window } };
}

export type DeadlineExpiryResult = { status: "APPLIED" | "INELIGIBLE" | "NOT_DUE" | "STALE" | "NOT_PENDING" | "CONFLICT" | "ERROR" | "NOT_FOUND"; game?: GameState;code?:"NO_ADMISSIBLE_MISSION_PAIR" };
