import type { GameId, PlayerId } from "../../protocol/src/index";

/** Internal snapshot metadata. No wall clock or timer in the pure engine. */
export type TimedPhase = "MISSION_DRAFT" | "PREPARATION" | "MARKET" | "MILITARY_PROGRAMMING" | "ACCUSATION_WINDOW" | "TRUTH_PHASE";
export type DeadlineDecisionKind = "MISSION_DRAFT" | "PREPARATION" | "MARKET" | "MILITARY" | "ACCUSATION" | "STRATEGIST" | "TRUTH";
export interface DeadlineDecision { id: string; playerId: PlayerId; kind: DeadlineDecisionKind }
export interface DeadlineWindow {
  id: string;
  gameId: GameId;
  round: number;
  phase: TimedPhase;
  scope: "PHASE" | "TURN";
  activePlayerId?: PlayerId;
  startedAt: number;
  expiresAt: number;
  durationMs: number;
  decisions: DeadlineDecision[];
}
export interface DeadlineStateV1 {
  schemaVersion: 1;
  generation: number;
  window: DeadlineWindow | null;
}
