import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { ARMIES, SPECIAL_ROLES, SOLDIER_ROLE } from "../../../packages/game-data/src/index";

export const accusationRoles = [SOLDIER_ROLE, ...SPECIAL_ROLES];
export type WindowCommand = Extract<ClientCommand, {type:"PASS_ACCUSATION"|"SUBMIT_ACCUSATION"|"STRATEGIST_PASS"|"STRATEGIST_INTERVENE"}>;
export function isAccusationCommand(command:ClientCommand):command is Extract<WindowCommand,{type:"PASS_ACCUSATION"|"SUBMIT_ACCUSATION"}> {
  return command.type==="PASS_ACCUSATION"||command.type==="SUBMIT_ACCUSATION";
}
export function isStrategistCommand(command:ClientCommand):command is Extract<WindowCommand,{type:"STRATEGIST_PASS"|"STRATEGIST_INTERVENE"}> {
  return command.type==="STRATEGIST_PASS"||command.type==="STRATEGIST_INTERVENE";
}
export function isWindowCommand(command: ClientCommand): command is WindowCommand {
  return ["PASS_ACCUSATION", "SUBMIT_ACCUSATION", "STRATEGIST_PASS", "STRATEGIST_INTERVENE"].includes(command.type);
}
export function decisionScope(command: WindowCommand): "accusation"|"strategist" {
  return command.type === "PASS_ACCUSATION" || command.type === "SUBMIT_ACCUSATION" ? "accusation" : "strategist";
}
export function canSendWindowCommand(view: GameView | null, playerId: string, command: WindowCommand): boolean {
  if (view?.phase !== "ACCUSATION_WINDOW" || !view.own || !view.players.some(p => p.id === playerId)) return false;
  if (decisionScope(command) === "accusation") {
    if (!view.own.accusation || view.own.accusation.submitted) return false;
    if (command.type === "PASS_ACCUSATION") return true;
    if (command.type !== "SUBMIT_ACCUSATION") return false;
    const p = command.payload;
    if (p.targetPlayerId === playerId || !view.players.some(player => player.id === p.targetPlayerId)) return false;
    if (p.accusationType !== "ARMY" && p.accusationType !== "ROLE" && p.accusationType !== "BOTH") return false;
    return (p.accusationType === "ROLE" ? p.armyId === undefined : p.armyId !== undefined && ARMIES.includes(p.armyId)) &&
      (p.accusationType === "ARMY" ? p.roleId === undefined : p.roleId !== undefined && accusationRoles.includes(p.roleId));
  }
  const s = view.own.strategistIntervention;
  if (view.own.roleId !== "STRATEGIST" || !s || s.respondedThisRound) return false;
  if (command.type === "STRATEGIST_PASS") return true;
  return command.type === "STRATEGIST_INTERVENE" && s.chargesRemaining > 0 &&
    !!s.eligibleAttacks?.some(a => a.attackerId === command.payload.attackerId);
}

export class AccusationCommandGuard {
  private pending: {id:string;key:string;scope:"accusation"|"strategist"}|null = null;
  private completed = new Set<string>();
  canSend(view: GameView | null, playerId: string, command: WindowCommand): boolean {
    return !this.pending && canSendWindowCommand(view, playerId, command) && !this.completed.has(this.key(view!, playerId, command));
  }
  claim(view: GameView | null, playerId: string, id: string, command: WindowCommand): boolean {
    if (!this.canSend(view, playerId, command)) return false;
    this.pending = {id,key:this.key(view!,playerId,command),scope:decisionScope(command)};
    return true;
  }
  settle(id: string, accepted: boolean): boolean {
    if (this.pending?.id !== id) return false;
    if (accepted) this.completed.add(this.pending.key);
    this.pending = null;
    return true;
  }
  reset(): void { this.pending=null; this.completed.clear(); }
  /** Retire obsolete accusation UI locks, never the recoverable envelope.
   * Strategist intervention is deliberately unchanged in 141.V. */
  observeAccusation(view:GameView,playerId:string):boolean {
    if(this.pending?.scope!=="accusation")return false;
    const key=this.key(view,playerId,{type:"PASS_ACCUSATION",payload:{}});
    if(view.phase!=="ACCUSATION_WINDOW"||key!==this.pending.key||view.own?.accusation?.submitted){
      if(key===this.pending.key&&view.own?.accusation?.submitted)this.completed.add(key);
      this.pending=null;return true;
    }
    return false;
  }
  /** Same reconciliation for the independent intervention; never drops its envelope. */
  observeStrategist(view:GameView,playerId:string):boolean {
    if(this.pending?.scope!=="strategist")return false;
    const key=this.key(view,playerId,{type:"STRATEGIST_PASS",payload:{}});
    if(view.phase!=="ACCUSATION_WINDOW"||key!==this.pending.key||view.own?.strategistIntervention?.respondedThisRound){
      if(key===this.pending.key&&view.own?.strategistIntervention?.respondedThisRound)this.completed.add(key);
      this.pending=null;return true;
    }
    return false;
  }
  private key(view: GameView, playerId: string, command: WindowCommand): string {
    return JSON.stringify([view.gameId,view.round,playerId,decisionScope(command)]);
  }
}

export function accusationError(message: string): string {
  switch (message) {
    case "INSUFFICIENT_COINS_FOR_PENALTY": return "Pièces insuffisantes pour couvrir la pénalité de cette accusation.";
    case "ACCUSATION_ALREADY_SUBMITTED": return "Votre décision d’accusation est déjà verrouillée. Consultez la vue actualisée.";
    case "ACCUSATION_FINGERPRINT_ALREADY_USED": return "Cette accusation a déjà été utilisée. Choisissez une autre hypothèse ou passez.";
    case "STRATEGIST_ALREADY_RESPONDED": return "Votre intervention est déjà verrouillée. Consultez la vue actualisée.";
    case "ATTACK_NOT_CANCELLABLE": return "Cette attaque n’est plus admissible. Vérifiez la liste actualisée.";
    case "NO_CHARGES": return "Vous n’avez plus de charge d’intervention.";
    case "INVALID_TARGET": case "PLAYER_NOT_IN_GAME": return "Cible invalide. Choisissez un autre joueur de la partie.";
    case "ARMY_GUESS_REQUIRED": case "ROLE_GUESS_REQUIRED": return "Complétez les hypothèses requises pour cette accusation.";
    case "VERSION_CONFLICT": case "CONCURRENT_COMMAND_CONFLICT": return "La partie a évolué. Vérifiez la vue actualisée puis confirmez à nouveau.";
    case "INVALID_PHASE": return "La fenêtre d’accusation est terminée.";
    case "ROLE_NOT_ALLOWED": return "Cette intervention est réservée au Stratège.";
    default: return "Décision refusée. Vérifiez la vue actualisée avant de réessayer.";
  }
}
