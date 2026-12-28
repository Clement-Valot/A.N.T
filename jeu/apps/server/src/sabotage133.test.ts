import { describe, expect, it } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import { finishPreparation, programSabotage, resolutionFixture, sabotageFixture, sabotageKinds } from "../../../packages/game-core/src/sabotage133.fixture";
import type { ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";

describe.each(sabotageKinds)("Step 133 controls: %s sabotage", kind => {
  it("programs once, spends one shared token, and refuses a second target without mutation", () => {
    const f = sabotageFixture(); const before = JSON.stringify(f.game);
    const g = programSabotage(f.game, kind, f.saboteur, f.buyer, f.cardId);
    expect(JSON.stringify(f.game)).toBe(before);
    expect(g.players[f.saboteur]!.resources).toEqual(f.game.players[f.saboteur]!.resources);
    expect(g.players[f.saboteur]!.private.role).toMatchObject({ saboteurTokens: 2, saboteurUsedThisRound: true });
    expect(g.players[f.saboteur]!.private.marketRole).toMatchObject({ saboteurMarketUses: 1, saboteurUsedThisRound: true });
    const snapshot = JSON.stringify(g);
    expect(() => programSabotage(g, kind === "card" ? "player" : "card", f.saboteur, f.strategist, f.otherCardId)).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");
    expect(JSON.stringify(g)).toBe(snapshot);
    const ready = core.passPreparation(g, f.saboteur);
    expect(() => programSabotage(ready, kind, f.saboteur, f.buyer, f.cardId)).toThrow("PREPARATION_ALREADY_COMPLETED");
  });
  it("restores preparation markers and charges without revealing selections in projections", () => {
    const f = sabotageFixture(); const g = programSabotage(f.game, kind, f.saboteur, f.buyer, f.cardId);
    const restored: core.GameState = JSON.parse(JSON.stringify(g));
    expect(restored).toEqual(g);
    for (const id of Object.keys(g.players)) {
      expect(core.projectGameView(restored, id)).toEqual(core.projectGameView(g, id));
      const view = core.projectGameView(g, id);
      expect(view).not.toHaveProperty("market.cardSabotages");
      expect(view).not.toHaveProperty("market.playerSabotages");
      expect(view.own).not.toHaveProperty("marketRole");
      expect(view.own).not.toHaveProperty("role.saboteurTokens");
      expect(view.players.every(p => !("private" in p) && !("resources" in p))).toBe(true);
    }
  });
  it("real transition: debits +1 once, cleans up, refills, reconnects and deduplicates", async () => {
    const f = resolutionFixture(kind); const g: core.GameState = JSON.parse(JSON.stringify(f.game));
    const repo = new InMemoryGameRepository(); await repo.put(g);
    const hub = new ConnectionHub(); const service = new AuthoritativeGameService(repo, hub);
    const messages: ServerMessage[] = []; const opponent: ServerMessage[] = [];
    await service.reconnect(g.id, { playerId: f.buyer, send: m => messages.push(m) });
    await service.reconnect(g.id, { playerId: f.saboteur, send: m => opponent.push(m) });
    expect(messages[0]).toMatchObject({ type: "RESYNC_REQUIRED", gameVersion: g.version });
    expect(await repo.get(g.id)).toEqual(g);
    expect(core.marketPurchaseCost(g, f.buyer, f.cardId)).toBe(3);
    const envelope = { commandId: `s133-reference-${kind}`, gameId: g.id, playerId: f.buyer, expectedGameVersion: g.version,
      command: { type: "PURCHASE_MARKET" as const, payload: { tier: "COMPONENT" as const, slotIndex: 0, prerequisiteStackIds: [] } } };
    const result = await service.execute(envelope); expect(result.ok).toBe(true);
    const after = (await repo.get(g.id))!;
    expect(after.players[f.buyer]!.resources.coins).toBe(g.players[f.buyer]!.resources.coins - 3);
    expect(after.players[f.buyer]!.resources.energy).toBe(g.players[f.buyer]!.resources.energy);
    expect(after.players[f.buyer]!.stacks).toHaveLength(1);
    expect(after.market.rows[0]!.slots[0]!.cardInstanceId).not.toBe(f.cardId);
    expect(after.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
    if (kind === "card") expect(after.market.cardSabotages).not.toHaveProperty(f.cardId);
    else expect(after.market.playerSabotages[0]).toMatchObject({ consumed: true });
    expect(after.processedCommands.filter(id => id === envelope.commandId)).toHaveLength(1);
    expect(messages[1]).toMatchObject({ type: "GAME_VIEW", gameVersion: after.version, view: core.projectGameView(after, f.buyer) });
    expect(opponent[1]).toMatchObject({ type: "GAME_VIEW", view: core.projectGameView(after, f.saboteur) });
    expect(await service.execute(envelope)).toMatchObject({ ok: true, duplicate: true });
    expect(messages).toHaveLength(2); expect(await repo.get(g.id)).toEqual(after);
    const restoredRepo = new InMemoryGameRepository(); await restoredRepo.put(JSON.parse(JSON.stringify(after)));
    const reconnected = new AuthoritativeGameService(restoredRepo, new ConnectionHub());
    expect(await reconnected.reconnect(g.id, { playerId: f.buyer, send: () => {} })).toEqual(core.projectGameView(after, f.buyer));
    expect(await reconnected.execute(envelope)).toMatchObject({ ok: true, duplicate: true });
    expect(await restoredRepo.get(g.id)).toEqual(after);
  });
  it("real transition: pass does not consume or charge, and next round preserves counters", () => {
    const f = resolutionFixture(kind); let g = f.game;
    const resources = g.players[f.buyer]!.resources;
    g = core.passMarket(g, f.buyer);
    expect(g.players[f.buyer]!.resources).toEqual(resources);
    expect(g.market.cardSabotages).toEqual(f.game.market.cardSabotages);
    expect(g.market.playerSabotages).toEqual(f.game.market.playerSabotages);
    while (g.phase === "MARKET") g = core.passMarket(g, core.currentMarketPlayer(g)!);
    for (const id of Object.keys(g.players)) g = core.programMilitaryAction(g, id, "EXERCISE");
    g = resolveAutomaticMilitaryPhases(g);
    for (const id of Object.keys(g.players)) g = core.passAccusation(g, id);
    if (g.phase === "ACCUSATION_WINDOW") g = core.strategistPassIntervention(g, f.strategist);
    g = resolveAutomaticMilitaryPhases(g);
    expect(g.phase).toBe("PREPARATION"); expect(g.round).toBe(2);
    expect(g.players[f.saboteur]!.private.role).toMatchObject({ saboteurTokens: 2, saboteurUsedThisRound: false });
    expect(g.players[f.saboteur]!.private.marketRole.saboteurMarketUses).toBe(1);
    // Current-round player records expire; unsold CARD lifetime needs a source decision.
    if (kind === "player") expect(g.market.playerSabotages).toEqual([]);
    g = programSabotage(g, "player", f.saboteur, f.buyer, f.cardId);
    expect(g.players[f.saboteur]!.private.role.saboteurTokens).toBe(1);
    expect(g.players[f.saboteur]!.private.marketRole.saboteurMarketUses).toBe(2);
    expect(() => programSabotage(g, "card", f.saboteur, f.buyer, f.otherCardId)).toThrow("MARKET_SABOTAGE_LIMIT");
  });
});

it("real transition: another card or player does not consume an unrelated marker", () => {
  const c = resolutionFixture("card");
  const bought = core.purchaseMarketCard(c.game, c.buyer, "COMPONENT", 1, []);
  expect(bought.players[c.buyer]!.resources.coins).toBe(c.game.players[c.buyer]!.resources.coins - 2);
  expect(bought.market.cardSabotages[c.cardId]).toEqual(c.game.market.cardSabotages[c.cardId]);
  const f = sabotageFixture();
  const programmed = programSabotage(f.game, "player", f.saboteur, f.buyer, f.cardId);
  const market = finishPreparation(programmed);
  const other = f.strategist; // No Mechanic discount or planned card.
  expect(core.marketPurchaseCost(market, other, f.cardId)).toBe(2);
});

it.each(sabotageKinds)("refused purchase preserves %s sabotage, charges and all state", async kind => {
  const f = resolutionFixture(kind);
  // Buyer can pay base price 2 but cannot pay the authoritative sabotaged price 3.
  const game = { ...f.game, players: { ...f.game.players, [f.buyer]: {
    ...f.game.players[f.buyer]!, resources: { ...f.game.players[f.buyer]!.resources, coins: 2 },
  } } };
  const before = JSON.stringify(game);
  const repo = new InMemoryGameRepository(); await repo.put(game);
  const messages: ServerMessage[] = [];
  const service = new AuthoritativeGameService(repo, new ConnectionHub());
  await service.reconnect(game.id, { playerId: f.buyer, send: m => messages.push(m) });
  const result = await service.execute({ commandId: `s134-refusal-${kind}`, gameId: game.id,
    playerId: f.buyer, expectedGameVersion: game.version,
    command: { type: "PURCHASE_MARKET", payload: { tier: "COMPONENT", slotIndex: 0, prerequisiteStackIds: [] } },
  });
  expect(result).toMatchObject({ ok: false, message: "INSUFFICIENT_COINS" });
  expect(JSON.stringify(await repo.get(game.id))).toBe(before);
  expect(messages).toHaveLength(1); // Resync only; refused command broadcasts nothing.
});
