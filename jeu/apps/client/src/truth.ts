import {decisionKey} from "./decision-key";
import type { ArmyId, RoleId, ClientCommand, GameView } from "../../../packages/protocol/src/index";

export const truthArmies = ["AIR", "NAVAL", "LAND"] as const satisfies readonly ArmyId[];
export const truthRoles = ["SOLDIER", "DIPLOMAT", "SPY", "DOUBLE_AGENT", "MECHANIC", "STRATEGIST", "GENERAL", "SABOTEUR", "INTEL_OFFICER"] as const satisfies readonly RoleId[];
export type TruthChoices = Record<string, { armyId: string; roleId: string }>;
export function canSubmitTruth(view: GameView | null, playerId: string): boolean {
  return !!view?.own && view.phase === "TRUTH_PHASE" && view.truth?.submitted === false &&
    (view.players.length === 9 || view.players.length === 6) && view.players.some(p => p.id === playerId) && new Set(view.players.map(p => p.id)).size === view.players.length;
}
export function truthCommand(view: GameView, playerId: string, choices: TruthChoices): Extract<ClientCommand, { type: "SUBMIT_TRUTH" }> | null {
  if (!canSubmitTruth(view, playerId)) return null;
  const opponents = view.players.filter(p => p.id !== playerId);
  if (Object.keys(choices).some(id => !opponents.some(p => p.id === id))) return null;
  const guesses = opponents.map(p => ({ targetPlayerId: p.id, ...choices[p.id] }));
  if (!guesses.every(g => truthArmies.some(a => a === g.armyId) && truthRoles.some(r => r === g.roleId))) return null;
  return { type: "SUBMIT_TRUTH", payload: { guesses: guesses as Array<{targetPlayerId:string;armyId:ArmyId;roleId:RoleId}> } };
}
export const truthScope = (view: GameView, playerId: string) => JSON.stringify([view.gameId, view.round, playerId]);
// Confirmation is invalidated by edits, a change of the player's own state or of the step.
export class TruthDraft {
  choices: TruthChoices = {};
  private confirmation: string | null = null;
  private scope: string;
  constructor(view: GameView, playerId: string) { this.scope = truthScope(view, playerId); }
  sync(view: GameView, playerId: string): void {
    const scope = truthScope(view, playerId);
    if (scope !== this.scope) { this.choices = {}; this.confirmation = null; this.scope = scope; }
  }
  set(target: string, field: "armyId" | "roleId", value: string): void {
    this.choices = { ...this.choices, [target]: { armyId: "", roleId: "", ...this.choices[target], [field]: value } };
    this.confirmation = null;
  }
  review(view: GameView, playerId: string): boolean {
    this.sync(view, playerId);
    this.confirmation = truthCommand(view, playerId, this.choices) ? `${this.scope}:${decisionKey(view)}` : null;
    return this.confirmation !== null;
  }
  cancel(): void { this.confirmation = null; }
  confirmedCommand(view: GameView, playerId: string) {
    this.sync(view, playerId);
    return this.confirmation === `${this.scope}:${decisionKey(view)}` ? truthCommand(view, playerId, this.choices) : null;
  }
}
export class TruthCommandGuard {
  private pending: { id: string; scope: string } | null = null;
  private completed: string | null = null;
  canSubmit(view: GameView | null, playerId: string): boolean {
    return canSubmitTruth(view, playerId) && !this.pending && this.completed !== truthScope(view!, playerId);
  }
  claim(view: GameView, playerId: string, id: string, command: ClientCommand): boolean {
    if (!this.canSubmit(view, playerId) || command.type !== "SUBMIT_TRUTH") return false;
    const choices: TruthChoices = {};
    for (const guess of command.payload.guesses) {
      if (choices[guess.targetPlayerId]) return false;
      choices[guess.targetPlayerId] = guess;
    }
    if (!truthCommand(view, playerId, choices)) return false;
    this.pending = { id, scope: truthScope(view, playerId) }; return true;
  }
  settle(id: string, accepted: boolean): boolean {
    if (this.pending?.id !== id) return false;
    if (accepted) this.completed = this.pending.scope;
    this.pending = null; return true;
  }
  reset(): void { this.pending = null; this.completed = null; }
  /** A view retires obsolete UI pending, never the original recovery envelope. */
  observe(view:GameView,playerId:string):boolean {
    if(!this.pending)return false;
    const scope=truthScope(view,playerId);
    if(scope!==this.pending.scope||view.phase!=="TRUTH_PHASE"||view.truth?.submitted){
      if(scope===this.pending.scope&&view.truth?.submitted)this.completed=scope;
      this.pending=null;return true;
    }
    return false;
  }
}
export function truthError(message: string): string {
  switch (message) {
    case "TRUTH_ALREADY_SUBMITTED": return "Votre réponse est déjà verrouillée. Vérifiez la vue actualisée.";
    case "VERSION_CONFLICT": case "CONCURRENT_COMMAND_CONFLICT": return "La partie a évolué. Vérifiez vos choix et confirmez à nouveau depuis la vue actualisée.";
    case "TRUTH_ALL_OPPONENTS_REQUIRED": case "TRUTH_TARGET_SET_INVALID": case "INVALID_TARGET": return "Renseignez chaque adversaire une seule fois.";
    case "INVALID_ARMY": case "INVALID_ROLE": return "Choisissez une armée et un rôle autorisés pour chaque adversaire.";
    case "INVALID_PHASE": return "L’Instant de Vérité n’accepte plus de réponses.";
    default: return "Envoi refusé ou interrompu. Vérifiez la connexion et la vue du serveur avant de réessayer.";
  }
}
