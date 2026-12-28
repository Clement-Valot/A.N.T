import type { GameView } from "../../../packages/protocol/src/index";

export function isOwnMarketTurn(view: GameView | null, playerId: string): boolean {
  return !!playerId && view?.phase === "MARKET" && !!view.own &&
    view.market?.activePlayerId === playerId;
}

// Synchronous lock: two clicks before React renders still send only one command.
export class MarketPassGuard {
  private pending: { commandId: string; turn: string } | null = null;
  private completedTurn: string | null = null;

  canPass(view: GameView | null, playerId: string): boolean {
    return isOwnMarketTurn(view, playerId) && !this.pending &&
      this.completedTurn !== this.turn(view!, playerId);
  }

  claim(view: GameView | null, playerId: string, commandId: string): boolean {
    if (!this.canPass(view, playerId)) return false;
    this.pending = { commandId, turn: this.turn(view!, playerId) };
    return true;
  }

  settle(commandId: string, accepted: boolean): boolean {
    if (this.pending?.commandId !== commandId) return false;
    if (accepted) this.completedTurn = this.pending.turn;
    this.pending = null;
    return true;
  }

  reset(): void {
    this.pending = null;
    this.completedTurn = null;
  }

  private turn(view: GameView, playerId: string): string {
    return JSON.stringify([view.gameId, view.round, playerId]);
  }
}
