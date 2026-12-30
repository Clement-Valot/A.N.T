import type { TimedPhase } from "../../../packages/game-core/src/deadline-state";

/** LOCKED 135.C: fixed at window opening, never recomputed for an open window. */
export type DeadlineDurations = Readonly<Record<TimedPhase, number>>;
export const MVP_DEADLINE_DURATIONS: DeadlineDurations = Object.freeze({
  MISSION_DRAFT: 90_000, PREPARATION: 30_000, MARKET: 20_000, MILITARY_PROGRAMMING: 30_000,
  ACCUSATION_WINDOW: 25_000, TRUTH_PHASE: 90_000,
});
/** Games really played (persistent server): longer since the first trial of 2026-12-30, and again after the first whole game.
 * The missions step also leaves time to read the role, explained in full before the choice.
 * The values above stay for the older launchers and their recorded scenarios. */
export const PLAYED_DEADLINE_DURATIONS: DeadlineDurations = Object.freeze({
  MISSION_DRAFT: 150_000, PREPARATION: 60_000, MARKET: 50_000, MILITARY_PROGRAMMING: 75_000,
  ACCUSATION_WINDOW: 40_000, TRUTH_PHASE: 180_000,
});
