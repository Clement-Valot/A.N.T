import type { TimedPhase } from "../../../packages/game-core/src/deadline-state";

/** LOCKED 135.C: fixed at window opening, never recomputed for an open window. */
export type DeadlineDurations = Readonly<Record<TimedPhase, number>>;
export const MVP_DEADLINE_DURATIONS: DeadlineDurations = Object.freeze({
  MISSION_DRAFT: 90_000, PREPARATION: 30_000, MARKET: 20_000, MILITARY_PROGRAMMING: 30_000,
  ACCUSATION_WINDOW: 25_000, TRUTH_PHASE: 90_000,
});
