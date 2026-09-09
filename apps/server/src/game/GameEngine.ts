import {
  Army,
  GameFormat,
  GameStateSnapshot,
  MilitaryActionType,
  PrivatePlayerView,
  PublicPlayerView,
  RoundPhase,
} from '@ant/shared';
import { PHASE_ORDER, MAX_COINS, MAX_ENERGY, STARTING_COINS, STARTING_ENERGY } from '@ant/shared';

interface InternalPlayerState extends PrivatePlayerView {
  pendingMilitaryTargetId: string | null;
}

/**
 * Une instance de GameEngine == une partie en cours, entièrement en mémoire
 * process Railway + persistée en Postgres à chaque transition (pour survivre
 * à un redéploiement). C'est la SEULE source de vérité côté règles :
 * - le client ne calcule jamais de PM, de Force de Combat ni de résultat de combat ;
 * - les champs privés (army, role, missions, intel, action programmée) ne
 *   sortent jamais de getPublicView().
 *
 * TODO d'implémentation (dans l'ordre recommandé) :
 *   1. buyCard() — achat + craft (section 6), avec vérification des prérequis
 *      et empilement (section 6.3).
 *   2. submitMilitaryAction() — validation du coût en énergie (section 8).
 *   3. resolveRound() — combats (section 9), renseignements, transferts de
 *      pièces avec plafonds (section 9.3), puis missions et rôles.
 *   4. submitAccusation() — section 10.1.
 *   5. submitFinalDeduction() — section 10.2/10.3, uniquement à la dernière manche.
 */
export class GameEngine {
  readonly gameId: string;
  readonly format: GameFormat;
  roundNumber = 0;
  phase: RoundPhase = 'REVENUS';
  priorityOrder: string[] = [];
  market: unknown[] = []; // TODO: CardInstance[] — cartes visibles, section 5.1
  private players = new Map<string, InternalPlayerState>();

  constructor(gameId: string, format: GameFormat) {
    this.gameId = gameId;
    this.format = format;
  }

  addPlayer(playerId: string, displayName: string, army: Army, role: InternalPlayerState['role']) {
    this.players.set(playerId, {
      playerId,
      displayName,
      coins: STARTING_COINS,
      energy: STARTING_ENERGY,
      cardPM: 0,
      activeCards: [],
      consumedCards: [],
      hasActedThisRound: false,
      army,
      role,
      missions: [], // TODO: distribuer 3 missions puis n'en garder que 2 (section 3, étape 4)
      intelLog: [],
      pendingMilitaryAction: null,
      pendingMilitaryTargetId: null,
    });
    this.priorityOrder.push(playerId);
  }

  /** Avance à la phase suivante ; boucle et incrémente la manche après CLOTURE. */
  advancePhase(): RoundPhase {
    const currentIndex = PHASE_ORDER.indexOf(this.phase);
    const isLastPhase = currentIndex === PHASE_ORDER.length - 1;

    if (isLastPhase) {
      this.roundNumber += 1;
      this.phase = PHASE_ORDER[0];
      this.rotatePriority(); // section 3 : la priorité tourne d'un cran par manche
      this.applyIncome(); // section 5, phase Revenus
    } else {
      this.phase = PHASE_ORDER[currentIndex + 1];
    }
    return this.phase;
  }

  private rotatePriority() {
    const [first, ...rest] = this.priorityOrder;
    if (first) this.priorityOrder = [...rest, first];
  }

  private applyIncome() {
    for (const player of this.players.values()) {
      player.coins = Math.min(MAX_COINS, player.coins + 1);
      player.energy = Math.min(MAX_ENERGY, player.energy + 1);
    }
  }

  /** TODO section 6 : validation prérequis, coût, empilement de craft. */
  buyCard(_playerId: string, _marketInstanceId: string, _prerequisiteInstanceIds: string[]): void {
    throw new Error('Not implemented: GameEngine.buyCard — voir section 6 des règles');
  }

  /** TODO section 8 : vérifie que le joueur peut payer le coût en énergie de l'action. */
  submitMilitaryAction(playerId: string, action: MilitaryActionType, targetPlayerId?: string): void {
    const player = this.mustGetPlayer(playerId);
    if (this.phase !== 'PROGRAMMATION_MILITAIRE') {
      throw new Error(`Action militaire refusée hors phase PROGRAMMATION_MILITAIRE (phase actuelle: ${this.phase})`);
    }
    player.pendingMilitaryAction = action;
    player.pendingMilitaryTargetId = targetPlayerId ?? null;
    player.hasActedThisRound = true;
    // TODO: débiter l'énergie ici seulement à la résolution, ou immédiatement
    // selon la décision de design retenue pour gérer l'annulation (Stratège, section 12).
  }

  /** TODO section 9 : combats, transferts plafonnés, renseignements, missions, rôles. */
  resolveRound(): void {
    throw new Error('Not implemented: GameEngine.resolveRound — voir sections 9, 10.1, 11, 12');
  }

  /** Vue publique diffusée à TOUS les joueurs (section 2.1). */
  getPublicView(): GameStateSnapshot {
    const players: PublicPlayerView[] = Array.from(this.players.values()).map((p) => ({
      playerId: p.playerId,
      displayName: p.displayName,
      coins: p.coins,
      energy: p.energy,
      cardPM: p.cardPM,
      activeCards: p.activeCards,
      consumedCards: p.consumedCards,
      hasActedThisRound: p.hasActedThisRound,
    }));

    return {
      gameId: this.gameId,
      format: this.format,
      roundNumber: this.roundNumber,
      phase: this.phase,
      priorityOrder: this.priorityOrder,
      market: this.market as GameStateSnapshot['market'],
      players,
    };
  }

  /** Vue privée : à n'envoyer QU'au joueur concerné (jamais broadcast). */
  getPrivateView(playerId: string): PrivatePlayerView {
    const { pendingMilitaryTargetId: _omit, ...rest } = this.mustGetPlayer(playerId);
    return rest;
  }

  private mustGetPlayer(playerId: string): InternalPlayerState {
    const player = this.players.get(playerId);
    if (!player) throw new Error(`Joueur inconnu dans cette partie: ${playerId}`);
    return player;
  }
}
