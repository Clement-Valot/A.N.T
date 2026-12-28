import {
  advanceRoundEnd, beginRound, closeRound, deliverIntel, resolveAccusations, resolveCombatTransfers,
  resolveCombats, resolveDeferredEffects, resolveIntel, revealMilitaryActions, resolveFinalScoring, revealDebrief,
  snapshotCombats, validateCombats, type GameState
} from "../../../packages/game-core/src/index";

/** Pure resolution before CAS; intermediate states are never persisted or sent.
 * Stops at interactive phases, including TRUTH_PHASE. No startup/reconnect hook.
 */
export function resolveAutomaticMilitaryPhases(game: GameState): GameState {
  let current = game;
  // Fourteen supported automatic phases, including round close/start and finalization. Allow a
  // final iteration to observe the interactive stop; fail closed on regressions.
  for (let step = 0; step <= 14; step++) {
    let next: GameState;
    switch (current.phase) {
      case "MILITARY_REVEAL": next = revealMilitaryActions(current); break;
      case "INTEL_RESOLUTION": next = resolveIntel(current); break;
      case "COMBAT_VALIDATION": next = validateCombats(current); break;
      case "COMBAT_SNAPSHOT": next = snapshotCombats(current, {}); break;
      case "COMBAT_RESOLUTION": next = resolveCombats(current); break;
      case "TRANSFER_RESOLUTION": next = resolveCombatTransfers(current); break;
      case "DEFERRED_EFFECTS": next = resolveDeferredEffects(current); break;
      case "ACCUSATION_RESOLUTION": next = resolveAccusations(current); break;
      case "ROUND_CLOSING": next = closeRound(current); break;
      case "INTEL_DELIVERY": next = deliverIntel(current); break;
      case "ROUND_END": next = advanceRoundEnd(current); break;
      case "ROUND_START": next = beginRound(current); break;
      case "FINAL_SCORING": next = resolveFinalScoring(current); break;
      case "DEBRIEF": next = revealDebrief(current); break;
      default: return current;
    }
    if (next.phase === current.phase || next.version <= current.version) {
      throw new Error("AUTOMATIC_PHASE_NO_PROGRESS");
    }
    current = next;
  }
  throw new Error("AUTOMATIC_PHASE_LIMIT_EXCEEDED");
}
