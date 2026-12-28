// Test-only technical cards and fictitious game. Never imported by production.
import * as core from "./index";
import type { CardDefinition } from "../../game-data/src/index";
export const sabotageKinds = ["card", "player"] as const;
export type SabotageKind = typeof sabotageKinds[number];
export function sabotageFixture() {
  const cards: CardDefinition[] = [{ id: "S133", name: "Technical sabotage control", tier: "COMPONENT", families: ["AIR"], cost: 2, pm: 1 }];
  let game = core.installCardCatalog(core.createGame("isolated-sabotage133"), cards, {
    COMPONENT: Array.from({ length: 30 }, (_, i) => `S133#${i}`), WEAPON: [], HEAVY_WEAPON: [], FORBIDDEN_ARSENAL: [],
  });
  for (let i = 1; i <= 9; i++) game = core.addPlayer(game, { id: `fiction-${i}`, displayName: `Fiction ${i}` });
  game = core.startGame(game, () => 0);
  // Isolate preparation from mission drafting (covered independently).
  game = core.beginRound({ ...game, phase: "ROUND_START", round: 0 });
  const saboteur = Object.values(game.players).find(p => p.private.identity!.roleId === "SABOTEUR")!.id;
  const buyer = Object.values(game.players).find(p => p.private.identity!.roleId === "SOLDIER")!.id;
  const strategist = Object.values(game.players).find(p => p.private.identity!.roleId === "STRATEGIST")!.id;
  return { game, saboteur, buyer, strategist, cardId: "S133#0", otherCardId: "S133#1" };
}
export function programSabotage(game: core.GameState, kind: SabotageKind, source: string, buyer: string, card: string) {
  return kind === "card" ? core.saboteurMarketCard(game, source, card) : core.saboteurMarketPlayer(game, source, buyer);
}
export function finishPreparation(game: core.GameState) {
  for (const id of Object.keys(game.players)) game = core.passPreparation(game, id);
  return game;
}
export function toBuyer(game: core.GameState, buyer: string) {
  while (core.currentMarketPlayer(game) !== buyer) game = core.passMarket(game, core.currentMarketPlayer(game)!);
  return game;
}
/** Step 134: real transition, with no marker reconstruction or workaround. */
export function resolutionFixture(kind: SabotageKind) {
  const f = sabotageFixture();
  const programmed = programSabotage(f.game, kind, f.saboteur, f.buyer, f.cardId);
  const market = finishPreparation(programmed);
  const game = toBuyer(market, f.buyer);
  return { ...f, game };
}
