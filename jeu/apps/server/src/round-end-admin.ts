import type { GameRepository } from "./index";
import type { GameState } from "../../../packages/game-core/src/index";
import { DEFAULT_SETTINGS } from "../../../packages/game-data/src/index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";

export type RoundEndRepository = Pick<GameRepository, "get" | "compareAndSwap">;
export interface ResumePreview {
  gameId: string;
  from: { phase: "ROUND_END"; round: number; version: number };
  to: { phase: "PREPARATION" | "TRUTH_PHASE"; round: number; version: number };
}
export type ResumeResult = { ok: true; preview: ResumePreview } | { ok: false; code:
  "INVALID_REQUEST" | "GAME_NOT_FOUND" | "VERSION_CONFLICT" | "NOT_ROUND_END" |
  "INCOMPATIBLE_STATE" | "CONFIRMATION_REQUIRED" | "STORAGE_ERROR" };

export function resumeConfirmation(gameId: string, version: number): string {
  return `REPRENDRE ${gameId} VERSION ${version}`;
}
export function validAdminGameId(gameId: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(gameId);
}

async function prepare(repo: RoundEndRepository, gameId: string, expectedVersion?: number): Promise<
  { ok: true; preview: ResumePreview; next: GameState } | Extract<ResumeResult, {ok:false}>
> {
  if (!validAdminGameId(gameId) || (expectedVersion !== undefined && (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0))) {
    return { ok:false, code:"INVALID_REQUEST" };
  }
  let game: GameState | undefined;
  try { game = await repo.get(gameId); } catch { return {ok:false,code:"STORAGE_ERROR"}; }
  if (!game) return {ok:false,code:"GAME_NOT_FOUND"};
  if (game.id !== gameId || !Number.isSafeInteger(game.version) || game.version < 0) return {ok:false,code:"INCOMPATIBLE_STATE"};
  if (expectedVersion !== undefined && game.version !== expectedVersion) return {ok:false,code:"VERSION_CONFLICT"};
  if (game.phase !== "ROUND_END") return {ok:false,code:"NOT_ROUND_END"};
  // Administrative eligibility checks; never repair or invent missing state.
  if (!Number.isInteger(game.round) || game.round < 1 || game.round > DEFAULT_SETTINGS.rounds ||
      !Array.isArray(game.intel?.pendingDeliveries) || game.intel.pendingDeliveries.length !== 0) {
    return {ok:false,code:"INCOMPATIBLE_STATE"};
  }
  try {
    const next = resolveAutomaticMilitaryPhases(structuredClone(game));
    const expectedPhase = game.round === DEFAULT_SETTINGS.rounds ? "TRUTH_PHASE" : "PREPARATION";
    const expectedRound = game.round === DEFAULT_SETTINGS.rounds ? DEFAULT_SETTINGS.rounds : game.round + 1;
    if (next.id !== gameId || next.phase !== expectedPhase || next.round !== expectedRound || next.version <= game.version) {
      return {ok:false,code:"INCOMPATIBLE_STATE"};
    }
    return {ok:true,next,preview:{gameId,from:{phase:"ROUND_END",round:game.round,version:game.version},
      to:{phase:expectedPhase,round:next.round,version:next.version}}};
  } catch { return {ok:false,code:"INCOMPATIBLE_STATE"}; }
}

/** Local administration only: no connection, route or player-command hook. */
export async function previewRoundEnd(repo: RoundEndRepository, gameId: string, expectedVersion?: number): Promise<ResumeResult> {
  const result = await prepare(repo,gameId,expectedVersion);
  return result.ok ? {ok:true,preview:result.preview} : result;
}

export async function resumeRoundEnd(repo: RoundEndRepository, request: {
  gameId:string; expectedVersion:number; confirmation:string;
}): Promise<ResumeResult> {
  if (!Number.isSafeInteger(request.expectedVersion) || request.expectedVersion < 0) return {ok:false,code:"INVALID_REQUEST"};
  if (request.confirmation !== resumeConfirmation(request.gameId,request.expectedVersion)) return {ok:false,code:"CONFIRMATION_REQUIRED"};
  // Reload after confirmation; preview is never a writable or trusted state token.
  const result = await prepare(repo,request.gameId,request.expectedVersion);
  if (!result.ok) return result;
  try {
    if (!await repo.compareAndSwap(result.next,request.expectedVersion)) return {ok:false,code:"VERSION_CONFLICT"};
  } catch { return {ok:false,code:"STORAGE_ERROR"}; }
  return {ok:true,preview:result.preview};
}
