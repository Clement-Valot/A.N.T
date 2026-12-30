import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { MILITARY_ACTIONS, REBALANCED, militaryCost } from "../../../packages/game-data/src/index";

export type MilitaryChoice = keyof typeof MILITARY_ACTIONS;
export const targetedMilitary = (action:MilitaryChoice) => action === "ATTACK" || action.startsWith("INTEL_");
export const militaryChoices = {
  ATTACK: {label:"Attaque",cost:MILITARY_ACTIONS.ATTACK.energyCost},
  DEFENSE: {label:"Défense",cost:MILITARY_ACTIONS.DEFENSE.energyCost},
  JAMMER: {label:"Brouilleur",cost:MILITARY_ACTIONS.JAMMER.energyCost},
  INTEL_FORCE: {label:"Espionner : Force",cost:MILITARY_ACTIONS.INTEL_FORCE.energyCost},
  INTEL_ROLE: {label:"Espionner : Rôle",cost:MILITARY_ACTIONS.INTEL_ROLE.energyCost},
  INTEL_ARMY: { label: "Espionner : Armée", cost: MILITARY_ACTIONS.INTEL_ARMY.energyCost },
  EXERCISE: { label: "Exercice", cost: MILITARY_ACTIONS.EXERCISE.energyCost }
} as const;
export const militaryLabel=(type:string)=>Object.hasOwn(militaryChoices,type)?militaryChoices[type as MilitaryChoice].label:type;
/** Spying costs less in rebalanced games. Without a game, the rules of a new one are told. */
export const choiceCost=(view:Pick<GameView,"rebalanced">|null,type:MilitaryChoice)=>militaryCost(type,!view||!!view.rebalanced);
export const choiceEffect=(view:Pick<GameView,"rebalanced">|null,type:MilitaryChoice)=>type==="ATTACK"&&(!view||view.rebalanced)?`Un combat. Le vainqueur vole 1 pièce. Si vous gagnez : +${REBALANCED.attackWinPM} PM, ${REBALANCED.attackWinPMMax} fois au plus.`:militaryEffects[type];
/** Short reminders of the rules of dossier §5. */
export const militaryEffects:Record<MilitaryChoice,string>={
  ATTACK:"Un combat. Le vainqueur vole 1 pièce.",
  DEFENSE:"+2 Force. Une défaite coûte 1 pièce au plus.",
  JAMMER:"Bloque tout renseignement contre vous.",
  INTEL_FORCE:"Apprenez sa puissance exacte. Elle n’est jamais falsifiée.",
  INTEL_ROLE:"Apprenez son rôle. Peut être falsifié.",
  INTEL_ARMY:"Apprenez son armée. Peut être falsifiée.",
  EXERCISE:"Gagnez 2 énergies, ou 1 pièce si vous êtes au maximum."
};

export function canProgramMilitary(view: GameView | null, playerId: string): boolean {
  return !!playerId && view?.phase === "MILITARY_PROGRAMMING" && !!view.own &&
    !view.own.military.locked && view.players.some(player => player.id === playerId);
}

export function militaryCommand(view: GameView | null, playerId: string, action: MilitaryChoice, target: string): ClientCommand | null {
  if (!canProgramMilitary(view, playerId)) return null;
  if (!Object.hasOwn(militaryChoices,action)) return null;
  if (!targetedMilitary(action)) return { type: "PROGRAM_MILITARY", payload: { actionType: action } };
  if (!target || target === playerId || !view!.players.some(player => player.id === target)) return null;
  return { type: "PROGRAM_MILITARY", payload: { actionType: action, targetPlayerId: target } };
}

export function militaryErrorMessage(message: string): string {
  switch (message) {
    case "NO_CHARGES": return "Aucune attaque renforcée restante pour cette partie.";
    case "INSUFFICIENT_ENERGY": return "Énergie insuffisante pour cette action. Vérifiez les ressources authoritative.";
    case "TARGET_NOT_ALLOWED": return "Cette action ne nécessite aucune cible.";
    case "UNKNOWN_ACTION": return "Action militaire inconnue du serveur.";
    case "ACTION_ALREADY_LOCKED": return "Votre action est déjà verrouillée. La vue a été actualisée.";
    case "INVALID_TARGET":
    case "PLAYER_NOT_IN_GAME":
    case "TARGET_REQUIRED": return "Cible invalide : choisissez un autre joueur de la partie.";
    case "INVALID_PHASE": return "La phase de programmation militaire est terminée.";
    case "VERSION_CONFLICT":
    case "CONCURRENT_COMMAND_CONFLICT": return "La partie a évolué. Vérifiez la vue actualisée avant de confirmer à nouveau.";
    default: return "La programmation a été refusée. Vérifiez la connexion et la vue de la partie avant de réessayer.";
  }
}

export function soldierAttackCommand(view:GameView|null,playerId:string,target:string):ClientCommand|null{
 if(!canProgramMilitary(view,playerId)||view?.own?.roleId!=="SOLDIER"||!view.own.soldierAttack?.canProgram||!target||target===playerId||!view.players.some(p=>p.id===target))return null;
 return {type:"SOLDIER_BOOSTED_ATTACK",payload:{targetPlayerId:target}};
}

// The ref-held guard locks synchronously, before React can render a disabled button.
export class MilitaryCommandGuard {
  private pending: { id: string; turn: string } | null = null;
  private completed: string | null = null;
  canProgram(view: GameView | null, playerId: string): boolean {
    return canProgramMilitary(view, playerId) && !this.pending && this.completed !== this.turn(view!, playerId);
  }
  claim(view: GameView | null, playerId: string, id: string, command: ClientCommand): boolean {
    if (!this.canProgram(view, playerId)) return false;
    if(command.type==="SOLDIER_BOOSTED_ATTACK"){
      if(!soldierAttackCommand(view,playerId,command.payload.targetPlayerId))return false;
      this.pending={id,turn:this.turn(view!,playerId)};return true;
    }
    if(command.type!=="PROGRAM_MILITARY")return false;
    const { actionType, targetPlayerId } = command.payload;
    if (!Object.hasOwn(militaryChoices,actionType)) return false;
    const action=actionType as MilitaryChoice;
    if (!targetedMilitary(action) && targetPlayerId !== undefined) return false;
    if (!militaryCommand(view, playerId, action, targetPlayerId ?? "")) return false;
    this.pending = { id, turn: this.turn(view!, playerId) };
    return true;
  }
  settle(id: string, accepted: boolean): boolean {
    if (this.pending?.id !== id) return false;
    if (accepted) this.completed = this.pending.turn;
    this.pending = null;
    return true;
  }
  reset(): void { this.pending = null; this.completed = null; }
  private turn(view: GameView, playerId: string): string { return JSON.stringify([view.gameId, view.round, playerId]); }
}
