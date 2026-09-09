import { Army, GameFormat, RoundPhase } from './types';

// Section 5 du document de règles — ordre strict, ne pas modifier sans
// mettre à jour le moteur.
export const PHASE_ORDER: RoundPhase[] = [
  'REVENUS',
  'PREPARATION',
  'MARCHE',
  'ACCUSATION',
  'PROGRAMMATION_MILITAIRE',
  'RESOLUTION',
  'CLOTURE',
];

// Section 9.1 — Naval bat Aérien, Aérien bat Terrestre, Terrestre bat Naval.
export const ARMY_TRIANGLE: Record<Army, Army> = {
  NAVALE: 'AERIENNE',
  AERIENNE: 'TERRESTRE',
  TERRESTRE: 'NAVALE',
};

// Section 3 / 8 — ressources.
export const STARTING_COINS = 3;
export const STARTING_ENERGY = 2;
export const MAX_COINS = 8;
export const MAX_ENERGY = 5;
export const INCOME_COINS_PER_ROUND = 1;
export const INCOME_ENERGY_PER_ROUND = 1;

// Section 9.3 — plafonds de transfert de pièces par manche.
export const MAX_COINS_WON_PER_ROUND = 2;
export const MAX_COINS_LOST_PER_ROUND = 2;
export const MAX_COINS_LOST_WITH_DEFENSE = 1;

// Section 4 — formats de partie.
export const GAME_FORMATS: Record<GameFormat, { minPlayers: number; maxPlayers: number; rounds: number }> = {
  ESCARMOUCHE: { minPlayers: 6, maxPlayers: 8, rounds: 8 },
  CONFLIT: { minPlayers: 9, maxPlayers: 11, rounds: 9 },
  GUERRE_TOTALE: { minPlayers: 12, maxPlayers: 15, rounds: 8 },
};

// Section 10.3 — conversion du taux de précision de l'Instant de vérité en PM.
export function finalDeductionPM(accuracyRatio: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (accuracyRatio >= 0.8) return 5;
  if (accuracyRatio >= 0.65) return 4;
  if (accuracyRatio >= 0.5) return 3;
  if (accuracyRatio >= 0.35) return 2;
  if (accuracyRatio >= 0.2) return 1;
  return 0;
}
