import { describe, expect, it } from "vitest";
import {
  addPlayer, createGame, startGame, projectGameView, resolveAccusations,
  strategistIntervene, strategistPassIntervention, type GameState
} from "../../../packages/game-core/src/index";
import type { ClientCommand, OwnPrivateView, ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { RealtimeGateway } from "./transport";

function fixture(): GameState {
  let game = createGame("isolated-contracts");
  for (let i = 1; i <= 9; i++) game = addPlayer(game, { id: `p${i}`, displayName: `Player ${i}` });
  game = startGame(game, () => 0.42);
  for (const player of Object.values(game.players)) player.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
  game.players.p2!.private.identity = { armyId: "NAVAL", roleId: "STRATEGIST" };
  game.players.p5!.private.identity = { armyId: "LAND", roleId: "DOUBLE_AGENT" };
  return { ...game, phase: "ACCUSATION_WINDOW", round: 1 };
}
const both: ClientCommand = { type: "SUBMIT_ACCUSATION", payload: { targetPlayerId: "p5", accusationType: "BOTH", armyId: "LAND", roleId: "DOUBLE_AGENT" } };
async function setup(game = fixture()) {
  const repo = new InMemoryGameRepository(); await repo.put(game);
  const hub = new ConnectionHub();
  const service = new AuthoritativeGameService(repo, hub);
  const gateway = new RealtimeGateway(service, hub);
  const connection = await gateway.connect({ gameId: game.id, playerId: "p1" }, {send:()=>{}});
  const send = async (command: ClientCommand, id = "command") => gateway.receive(
    { gameId: game.id, playerId: "p1" },
    JSON.stringify({ gameId: game.id, playerId: "p1", commandId: id, expectedGameVersion: (await repo.get(game.id))!.version, command }), connection
  );
  return { game, repo, service, send };
}

describe("M4.5 B2.0 accusation adapter", () => {
  it("accepts wire BOTH, stores ARMY_AND_ROLE and restores the caller's accusation on reconnect", async () => {
    const { game, repo, service, send } = await setup();
    expect((await send(both)).ok).toBe(true);
    const saved = (await repo.get(game.id))!;
    expect(saved.accusations[0]!.type).toBe("ARMY_AND_ROLE");
    const messages: ServerMessage[] = [];
    const view = await service.reconnect(game.id, { playerId: "p1", send: message => messages.push(message) });
    expect(view!.own!.accusation).toEqual({ submitted: true, decision: "ACCUSE", accusation: both.type === "SUBMIT_ACCUSATION" ? both.payload : null });
    expect(messages[0]!.type).toBe("RESYNC_REQUIRED");
    expect(Object.keys(view!.own!.accusation!.accusation!).sort()).toEqual(["targetPlayerId", "accusationType", "armyId", "roleId"].sort());
  });

  it.each([
    [{ targetPlayerId: "p5", accusationType: "BOTH", roleId: "DOUBLE_AGENT" }, "ARMY_GUESS_REQUIRED"],
    [{ targetPlayerId: "p5", accusationType: "BOTH", armyId: "LAND" }, "ROLE_GUESS_REQUIRED"]
  ])("retains combined validation for missing guesses", async (payload, expected) => {
    const { send, repo, game } = await setup();
    // Transport permits optional guesses; the engine must require both for BOTH.
    const command = { type: "SUBMIT_ACCUSATION", payload } as ClientCommand;
    const result = await send(command);
    expect(!result.ok && result.message).toBe(expected);
    expect((await repo.get(game.id))!.accusations).toEqual([]);
  });

  it("requires affordability of the existing two-coin combined penalty", async () => {
    const initial = fixture(); initial.players.p1!.resources.coins = 1;
    const { send } = await setup(initial);
    const result = await send(both);
    expect(!result.ok && result.message).toBe("INSUFFICIENT_COINS_FOR_PENALTY");
  });

  it.each([true, false])("preserves the engine's combined resolution and score rules (correct=%s)", async correct => {
    const { game, repo, send } = await setup();
    const command: ClientCommand = { type: "SUBMIT_ACCUSATION", payload: { targetPlayerId: "p5", accusationType: "BOTH", armyId: correct ? "LAND" : "AIR", roleId: "DOUBLE_AGENT" } };
    expect((await send(command)).ok).toBe(true);
    const saved = (await repo.get(game.id))!;
    const resolved = resolveAccusations({ ...saved, phase: "ACCUSATION_RESOLUTION" });
    expect(resolved.players.p1!.resources.coins - saved.players.p1!.resources.coins).toBe(correct ? 2 : -2);
    expect(resolved.players.p1!.private.score).toEqual(saved.players.p1!.private.score);
    expect(resolved.players.p1!.private.missionProgress.successfulCombinedAccusations).toBe(correct ? 1 : 0);
    expect(resolved.accusations[0]!.success).toBe(correct);
  });

  it("distinguishes pending and passed decisions on reconnect, retaining submitted for existing clients", async () => {
    const { game, service, send } = await setup();
    expect(projectGameView(game, "p1").own!.accusation).toEqual({ submitted: false, decision: "PENDING", accusation: null });
    expect((await send({ type: "PASS_ACCUSATION", payload: {} })).ok).toBe(true);
    const restored = await service.reconnect(game.id, { playerId: "p1", send: () => {} });
    expect(restored!.own!.accusation).toEqual({ submitted: true, decision: "PASS", accusation: null });
    const legacy: OwnPrivateView = { ...restored!.own!, accusation: { submitted: true } };
    expect(legacy.accusation!.submitted).toBe(true);
  });

  it.each(["ARMY", "ROLE"] as const)("preserves existing %s commands", async type => {
    const { send, repo, game } = await setup();
    const command: ClientCommand = { type: "SUBMIT_ACCUSATION", payload: { targetPlayerId: "p5", accusationType: type, ...(type === "ARMY" ? { armyId: "LAND" as const } : { roleId: "DOUBLE_AGENT" as const }) } };
    expect((await send(command)).ok).toBe(true);
    expect((await repo.get(game.id))!.accusations[0]!.type).toBe(type);
  });
});

describe("M4.5 B2.0 private projection", () => {
  it("restores the Strategist's pending, passed and intervention decisions only to their owner", async () => {
    const game = fixture();
    expect(projectGameView(game, "p2").own!.strategistIntervention).toEqual({ chargesRemaining: 1, respondedThisRound: false, decision: "PENDING", cancelledAttackPlayerId: null, eligibleAttacks: [] });
    for (const decided of [strategistPassIntervention(game, "p2"), strategistIntervene({ ...game, players: { ...game.players, p3: { ...game.players.p3!, private: { ...game.players.p3!.private, military: { locked: true, action: { type: "ATTACK", targetPlayerId: "p4", energyCost: 1, status: "REVEALED" } } } } } }, "p2", "p3")]) {
      const { service } = await setup(decided);
      const restored = await service.reconnect(game.id, { playerId: "p2", send: () => {} });
      const state = decided.players.p2!.private.strategistIntervention;
      expect(restored!.own!.strategistIntervention).toEqual({ chargesRemaining: state.charges, respondedThisRound: true, decision: state.cancelledAttackPlayerId ? "INTERVENE" : "PASS", cancelledAttackPlayerId: state.cancelledAttackPlayerId ?? null });
      expect(projectGameView(decided, "p1").own).not.toHaveProperty("strategistIntervention");
      expect(projectGameView(decided, "p5").own).not.toHaveProperty("strategistIntervention");
    }
  });

  it("does not expose opponents' accusations, hidden forces, identities, power states or admissible attacks", async () => {
    const { game, repo, send } = await setup();
    await send(both);
    const saved = (await repo.get(game.id))!;
    for (const id of ["p2", "p3", "p5"]) {
      const v = projectGameView(saved, id);
      expect(v.own!.accusation!.accusation).toBeNull();
      expect(v).not.toHaveProperty("accusations");
      expect(v).not.toHaveProperty("combat");
      expect(v.own).not.toHaveProperty("eligibleAttacks");
      for (const player of v.players) expect(Object.keys(player).sort()).toEqual(["id", "displayName", "isConnected", "constructedCardCount"].sort());
      if (id !== "p5") expect(JSON.stringify(v)).not.toContain("DOUBLE_AGENT");
    }
    expect(projectGameView(saved, "p1").own!.accusation!.accusation!.roleId).toBe("DOUBLE_AGENT"); // own guess, not target truth
  });

  it("does not fall back to another player's accusation if a snapshot has a mismatched reference", () => {
    const game = fixture();
    game.players.p1!.private.accusation = { submitted: true, accusationId: "foreign" };
    game.accusations.push({ id: "foreign", round: 1, accuserId: "p3", targetId: "p5", type: "ROLE", roleGuess: "DOUBLE_AGENT", fingerprint: "private", status: "LOCKED" });
    const accusation = projectGameView(game, "p1").own!.accusation!;
    expect(accusation.decision).toBe("ACCUSE");
    expect(accusation.accusation).toBeNull();
  });
});
