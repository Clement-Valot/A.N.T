// Types partagés entre apps/server et apps/web.
// Référence des règles : A.N.T. — Règles fonctionnelles du prototype, v1.0 (1 sept. 2026).

export type Army = 'AERIENNE' | 'NAVALE' | 'TERRESTRE';

export type CardFamily = Army | 'HYBRIDE' | 'UNIVERSELLE';

export type CardTier = 'COMPOSANT' | 'ARME' | 'ARME_LOURDE' | 'ARSENAL_INTERDIT';

export type RoleName =
  | 'SOLDAT'
  | 'DIPLOMATE'
  | 'ESPION'
  | 'AGENT_DOUBLE'
  | 'MECANICIEN'
  | 'STRATEGE'
  | 'GENERAL'
  | 'SABOTEUR'
  | 'OFFICIER_RENSEIGNEMENT';

export type GameFormat = 'ESCARMOUCHE' | 'CONFLIT' | 'GUERRE_TOTALE';

// Ordre des phases — section 5 du document de règles. Ne pas réordonner sans
// mettre à jour GameEngine.PHASE_ORDER en miroir.
export type RoundPhase =
  | 'REVENUS'
  | 'PREPARATION'
  | 'MARCHE'
  | 'ACCUSATION'
  | 'PROGRAMMATION_MILITAIRE'
  | 'RESOLUTION'
  | 'CLOTURE';

export type MilitaryActionType =
  | 'ATTAQUE'
  | 'DEFENSE'
  | 'BROUILLEUR'
  | 'RENSEIGNEMENT_FORCE'
  | 'RENSEIGNEMENT_ROLE'
  | 'RENSEIGNEMENT_ARMEE'
  | 'EXERCICE';

export interface CardDefinition {
  id: string;
  name: string;
  tier: CardTier;
  cost: number; // en pièces
  pmValue: number;
  family: CardFamily;
  prerequisiteCardIds: string[]; // vide = "Aucun"
}

// Instance de carte possédée par un joueur : peut être active (sommet de pile)
// ou consommée (empilée sous une carte de niveau supérieur, section 6.3).
export interface CardInstance {
  instanceId: string;
  cardId: string;
  ownerId: string;
  isActive: boolean;
  stackedUnderInstanceId: string | null;
  builtOnRound: number;
}

export interface MissionDefinition {
  id: string;
  name: string;
  category: string;
  scope: 'INDIVIDUELLE' | 'COLLECTIVE';
  difficulty: 'FACILE' | 'MOYENNE' | 'DIFFICILE';
  pmValue: 2 | 3 | 4;
  // Le critère est évalué côté serveur par un évaluateur dédié référencé par cet id
  // (voir apps/server/src/game/missions/) — jamais par du texte libre en jeu.
  evaluatorId: string;
}

// Vue PUBLIQUE d'un joueur : ce que section 2.1 du doc autorise à être visible de tous.
export interface PublicPlayerView {
  playerId: string;
  displayName: string;
  coins: number;
  energy: number;
  cardPM: number; // PM publique issue des cartes (section 7.1)
  activeCards: CardInstance[];
  consumedCards: CardInstance[];
  hasActedThisRound: boolean; // sans révéler l'action choisie
}

// Vue PRIVÉE : uniquement renvoyée au joueur concerné, jamais broadcastée.
export interface PrivatePlayerView extends PublicPlayerView {
  army: Army;
  role: RoleName;
  missions: MissionDefinition[];
  intelLog: IntelResult[];
  pendingMilitaryAction: MilitaryActionType | null;
}

export interface IntelResult {
  sourcePlayerId: string;
  targetPlayerId: string;
  type: MilitaryActionType;
  value: string | number;
  isFalsified: boolean; // effet Agent double / rôle de couverture
  round: number;
}

export interface CombatResult {
  round: number;
  attackerId: string;
  defenderId: string;
  attackerForce: number;
  defenderForce: number;
  winnerId: string | null; // null = combat nul (triangle non tranché)
  coinsTransferred: number;
}

export interface GameStateSnapshot {
  gameId: string;
  format: GameFormat;
  roundNumber: number;
  phase: RoundPhase;
  priorityOrder: string[]; // playerId, tourne d'un cran par manche (section 3)
  market: CardInstance[]; // cartes visibles en vente
  players: PublicPlayerView[];
}

// --- Contrat Socket.io ---
// Chaque event client->server est validé et rejoué par le GameEngine, qui est
// la seule source de vérité. Le client ne fait jamais de calcul de score.

export interface ClientToServerEvents {
  join_game: (payload: { gameId: string }) => void;
  buy_card: (payload: { marketInstanceId: string; prerequisiteInstanceIds: string[] }) => void;
  submit_accusation: (payload: { targetPlayerId: string; guessArmy?: Army; guessRole?: RoleName }) => void;
  submit_military_action: (payload: { action: MilitaryActionType; targetPlayerId?: string }) => void;
  submit_final_deduction: (payload: { guesses: Record<string, { army: Army; role: RoleName }> }) => void;
}

export interface ServerToClientEvents {
  game_state: (state: GameStateSnapshot) => void;
  private_state: (state: PrivatePlayerView) => void;
  phase_changed: (payload: { phase: RoundPhase; roundNumber: number; deadline: string }) => void;
  combat_resolved: (result: CombatResult) => void;
  intel_received: (result: IntelResult) => void;
  error: (payload: { code: string; message: string }) => void;
}
