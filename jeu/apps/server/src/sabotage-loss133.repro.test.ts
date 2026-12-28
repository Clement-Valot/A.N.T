import { describe, expect, it } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import { finishPreparation, programSabotage, sabotageFixture, sabotageKinds, toBuyer } from "../../../packages/game-core/src/sabotage133.fixture";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";

// Step 134: promote all four Step 133 expected failures to ordinary regressions.
describe.each(sabotageKinds)("Step 134 fixed regression: %s sabotage", kind => {
  it("retains the charged preparation marker when entering MARKET", () => {
    const f = sabotageFixture();
    const programmed = programSabotage(f.game, kind, f.saboteur, f.buyer, f.cardId);
    expect(programmed.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
    expect(programmed.players[f.saboteur]!.private.marketRole.saboteurMarketUses).toBe(1);
    expect(core.marketPurchaseCost(programmed, f.buyer, f.cardId)).toBe(3);
    const market = finishPreparation(programmed);
    expect(market.phase).toBe("MARKET");
    expect(market.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
    expect(kind === "card" ? market.market.cardSabotages : market.market.playerSabotages)
      .toEqual(kind === "card" ? programmed.market.cardSabotages : programmed.market.playerSabotages);
  });
  it("charges base + 1 on the real purchase after all nine preparation passes", async () => {
    const f = sabotageFixture();
    const game = toBuyer(finishPreparation(programSabotage(f.game, kind, f.saboteur, f.buyer, f.cardId)), f.buyer);
    const repo = new InMemoryGameRepository(); await repo.put(game);
    const hub = new ConnectionHub(); const service = new AuthoritativeGameService(repo, hub);
    const command = { commandId: `s133-${kind}-buy`, gameId: game.id, playerId: f.buyer, expectedGameVersion: game.version,
      command: { type: "PURCHASE_MARKET" as const, payload: { tier: "COMPONENT" as const, slotIndex: 0, prerequisiteStackIds: [] } } };
    expect((await service.execute(command)).ok).toBe(true);
    const after = (await repo.get(game.id))!;
    expect(after.players[f.buyer]!.stacks[0]!.activeCardInstanceId).toBe(f.cardId);
    expect(after.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
    expect(after.players[f.saboteur]!.private.marketRole.saboteurMarketUses).toBe(1);
    if (kind === "card") expect(after.market.cardSabotages).not.toHaveProperty(f.cardId);
    else expect(after.market.playerSabotages[0]).toMatchObject({ consumed: true });
    expect(await service.execute(command)).toMatchObject({ ok: true, duplicate: true });
    expect(await repo.get(game.id)).toEqual(after);
    expect(after.players[f.buyer]!.resources.coins).toBe(game.players[f.buyer]!.resources.coins - 3);
  });
});
