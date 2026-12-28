import { describe, expect, it } from "vitest";
import {
  addPlayer, advanceRoundEnd, beginRound, closeRound, createGame, deliverIntel,
  enterMarket, installCardCatalog, passAccusation, programMilitaryAction,
  purchaseMarketCard, resolveAccusations, resolveCombatTransfers, resolveCombats,
  resolveDeferredEffects, resolveFinalScoring, resolveIntel, revealMilitaryActions,
  snapshotCombats, startGame, submitTruth, validateCombats, projectGameView, alignmentForceBonus, type GameState
} from "./index";
import type { CardDefinition, CardTier } from "../../game-data/src/index";

// Step 87 reproductions retained as regression tests after the Step 88 fixes.
// All cards are technical fixtures, not additions to the canonical catalogue.
// References: M2.3-market-craft.md (active tops / distinct stacks),
// game-data Requirement contract, M2.11-game-core-consolidation-audit.md
// (Diplomat uses full combat history), within the M2.13 locked core baseline.

function marketFixture(): GameState {
  const cards: CardDefinition[] = [
    { id: "FIX_A", name: "Fixture Air", tier: "WEAPON", families: ["AIR"], cost: 0, pm: 1 },
    { id: "FIX_N", name: "Fixture Naval", tier: "WEAPON", families: ["NAVAL"], cost: 0, pm: 1 },
    { id: "FIX_L", name: "Fixture Land", tier: "WEAPON", families: ["LAND"], cost: 0, pm: 1 },
    { id: "FIX_SAME", name: "Fixture grouped same family", tier: "HEAVY_WEAPON", families: ["AIR"], cost: 1, pm: 2,
      recipe: { branches: [{ requirements: [{ kind: "SAME_FAMILY_WEAPONS", count: 2 }] }] } },
    { id: "FIX_EACH", name: "Fixture grouped each army", tier: "HEAVY_WEAPON", families: ["UNIVERSAL"], cost: 1, pm: 2,
      recipe: { branches: [{ requirements: [{ kind: "EACH_ARMY_WEAPON" }] }] } },
    { id: "FIX_ACTIVE", name: "Fixture individual requirements", tier: "HEAVY_WEAPON", families: ["AIR"], cost: 1, pm: 2,
      recipe: { branches: [{ requirements: [
        { kind: "ACTIVE_CARD", tier: "WEAPON", family: "AIR" },
        { kind: "ACTIVE_CARD", tier: "WEAPON", family: "AIR" }
      ] }] } }
  ];
  const decks: Record<CardTier, string[]> = {
    COMPONENT: [], WEAPON: [], HEAVY_WEAPON: ["FIX_SAME#0", "FIX_EACH#0", "FIX_ACTIVE#0"], FORBIDDEN_ARSENAL: []
  };
  let game = installCardCatalog(createGame("step87-market-fixture"), cards, decks);
  game = addPlayer(game, { id: "buyer", displayName: "Fixture buyer" });
  game.players.buyer!.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
  const owned = ["FIX_A#1", "FIX_A#2", "FIX_N#1", "FIX_L#1"];
  for (const id of owned) game.cards.instances[id] = { id, definitionId: id.split("#")[0]! };
  game.players.buyer!.stacks = owned.map(id => ({
    id: `owned:${id}`, ownerId: "buyer", cardInstanceIds: [id], activeCardInstanceId: id, totalPM: 1
  }));
  game.players.buyer!.constructedCardCount = owned.length;
  return enterMarket({ ...game, round: 3 });
}

describe("Step 87 — multi-weapon recipe reproduction", () => {
  it("control: accepts two separate ACTIVE_CARD requirements with two distinct active weapons", () => {
    const game = marketFixture();
    const purchased = purchaseMarketCard(game, "buyer", "HEAVY_WEAPON", 2, ["owned:FIX_A#1", "owned:FIX_A#2"]);
    expect(purchased.players.buyer!.stacks.find(s => s.activeCardInstanceId === "FIX_ACTIVE#0")?.cardInstanceIds).toHaveLength(3);
    expect(purchased.players.buyer!.resources.coins).toBe(2);
  });

  it.each([
    { name: "SAME_FAMILY_WEAPONS", slot: 0, stacks: ["owned:FIX_A#1", "owned:FIX_A#2"], built: "FIX_SAME#0" },
    { name: "EACH_ARMY_WEAPON", slot: 1, stacks: ["owned:FIX_A#1", "owned:FIX_N#1", "owned:FIX_L#1"], built: "FIX_EACH#0" }
  ])("accepts a single grouped $name requirement satisfied by its distinct active weapons", ({ slot, stacks, built }) => {
    const game = marketFixture();
    // Correct phase/turn, open row, occupied slot, owned distinct piles and enough coins.
    expect(game.phase).toBe("MARKET");
    expect(game.priorityOrder[game.market.activePlayerIndex]).toBe("buyer");
    expect(game.market.rows.find(r => r.tier === "HEAVY_WEAPON")!.locked).toBe(false);
    const purchased = purchaseMarketCard(game, "buyer", "HEAVY_WEAPON", slot, stacks);
    expect(purchased.players.buyer!.stacks.find(s => s.activeCardInstanceId === built)?.cardInstanceIds).toHaveLength(stacks.length + 1);
    expect(purchased.players.buyer!.resources.coins).toBe(2);
  });
});

function diplomatFixture(): GameState {
  let game = createGame("step87-diplomat-fixture");
  for (let i = 1; i <= 9; i++) game = addPlayer(game, { id: `p${i}`, displayName: `Fixture ${i}` });
  game = startGame(game, () => 0.42);
  // Fixed identities isolate the scoring predicate from the random role draw.
  for (const player of Object.values(game.players)) player.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
  game.players.p1!.private.identity = { armyId: "AIR", roleId: "DIPLOMAT" };
  return { ...game, phase: "MILITARY_PROGRAMMING", round: 1 };
}

function finishRound(game: GameState, alliedAttack: boolean): GameState {
  for (const id of Object.keys(game.players)) {
    game = alliedAttack && id === "p2"
      ? programMilitaryAction(game, id, "ATTACK", "p1")
      : programMilitaryAction(game, id, "EXERCISE");
  }
  game = revealMilitaryActions(game);
  for (const id of Object.keys(game.players)) game = passAccusation(game, id);
  game = resolveIntel(game);
  game = validateCombats(game);
  game = snapshotCombats(game, {});
  game = resolveCombats(game);
  game = resolveCombatTransfers(game);
  game = resolveDeferredEffects(game);
  game = resolveAccusations(game);
  game = closeRound(game);
  return deliverIntel(game);
}

function diplomatRolePM(game: GameState): number {
  // Isolate end-game scoring on a copy; no need to simulate seven irrelevant rounds.
  let scoring: GameState = { ...game, phase: "TRUTH_PHASE" };
  for (const id of Object.keys(scoring.players)) {
    scoring = submitTruth(scoring, id, Object.values(scoring.players).filter(p => p.id !== id).map(p => ({
      targetPlayerId: p.id, armyId: p.private.identity!.armyId, roleId: p.private.identity!.roleId
    })));
  }
  return resolveFinalScoring(scoring).players.p1!.private.score.rolePM;
}

describe("Step 87 — Diplomat full-history reproduction", () => {
  it("control: awards 3 role PM when no ally attacked the Diplomat in either round", () => {
    const first = finishRound(diplomatFixture(), false);
    const second = finishRound({ ...beginRound(advanceRoundEnd(first)), phase: "MILITARY_PROGRAMMING" }, false);
    expect(diplomatRolePM(second)).toBe(3);
  });

  it("control: awards 0 role PM while an allied attack is still in the current combat collection", () => {
    const first = finishRound(diplomatFixture(), true);
    expect(first.combat!.combats).toHaveLength(1);
    expect(first.combat!.combats[0]).toMatchObject({ round: 1, attackerId: "p2", defenderId: "p1", status: "RESOLVED" });
    expect(diplomatRolePM(first)).toBe(0);
  });

  it("keeps the Diplomat at 0 role PM after an allied attack in round 1 followed by a peaceful round 2", () => {
    const first = finishRound(diplomatFixture(), true);
    expect(diplomatRolePM(first)).toBe(0);
    const second = finishRound({ ...beginRound(advanceRoundEnd(first)), phase: "MILITARY_PROGRAMMING" }, false);
    expect(second.round).toBe(2);
    expect(second.phase).toBe("ROUND_END");
    expect(second.combat!.combats).toEqual([]);
    expect(second.players.p1!.private.missionProgress.combatParticipations).toBe(1);
    // Full history must still disqualify this Diplomat: the earlier attack happened.
    expect(diplomatRolePM(second)).toBe(0);
  });
});

describe("Step 88 — grouped recipe boundaries", () => {
  it.each([
    {slot:0,stacks:["owned:FIX_A#1"]},
    {slot:0,stacks:["owned:FIX_A#1","owned:FIX_A#2","owned:FIX_N#1"]},
    {slot:0,stacks:["owned:FIX_A#1","owned:FIX_N#1"]},
    {slot:1,stacks:["owned:FIX_A#1","owned:FIX_N#1"]},
    {slot:1,stacks:["owned:FIX_A#1","owned:FIX_A#2","owned:FIX_N#1"]}
  ])("rejects incorrect count or families (slot=$slot, stacks=$stacks)",({slot,stacks})=>{
    expect(()=>purchaseMarketCard(marketFixture(),"buyer","HEAVY_WEAPON",slot,stacks)).toThrow("INVALID_RECIPE");
  });
  it("retains distinct ownership checks",()=>{
    expect(()=>purchaseMarketCard(marketFixture(),"buyer","HEAVY_WEAPON",0,["owned:FIX_A#1","owned:FIX_A#1"])).toThrow("DUPLICATE_STACK");
    expect(()=>purchaseMarketCard(marketFixture(),"buyer","HEAVY_WEAPON",0,["owned:FIX_A#1","foreign-stack"])).toThrow("STACK_NOT_OWNED");
  });
  it("uses active weapon tops, not a matching consumed card or another tier",()=>{
    const game=marketFixture();
    game.cards.definitions.FIX_COMPONENT={id:"FIX_COMPONENT",name:"Fixture component",tier:"COMPONENT",families:["AIR"],cost:0,pm:1};
    game.cards.instances["FIX_A#2"]!.definitionId="FIX_COMPONENT";
    game.cards.instances["FIX_A#consumed"]={id:"FIX_A#consumed",definitionId:"FIX_A"};
    game.players.buyer!.stacks.find(s=>s.id==="owned:FIX_A#2")!.cardInstanceIds.unshift("FIX_A#consumed");
    expect(()=>purchaseMarketCard(game,"buyer","HEAVY_WEAPON",0,["owned:FIX_A#1","owned:FIX_A#2"])).toThrow("INVALID_RECIPE");
  });
  it("preserves UNIVERSAL family matching without changing the alignment formula",()=>{
    const game=marketFixture();
    game.cards.definitions.FIX_N={...game.cards.definitions.FIX_N!,families:["UNIVERSAL"]};
    expect(alignmentForceBonus(game,game.players.buyer!)).toBe(2);
    const purchased=purchaseMarketCard(game,"buyer","HEAVY_WEAPON",1,["owned:FIX_A#1","owned:FIX_N#1","owned:FIX_L#1"]);
    expect(purchased.players.buyer!.stacks.some(s=>s.activeCardInstanceId==="FIX_EACH#0")).toBe(true);
    expect(alignmentForceBonus(purchased,purchased.players.buyer!)).toBe(2);
  });
  it("retains alternative branches, affordability and the prohibition on bypassing an entire grouped recipe",()=>{
    const game=marketFixture();
    game.cards.definitions.FIX_SAME={...game.cards.definitions.FIX_SAME!,recipe:{branches:[
      {requirements:[{kind:"SAME_FAMILY_WEAPONS",count:3}]},
      {requirements:[{kind:"SAME_FAMILY_WEAPONS",count:2}]}
    ]}};
    expect(purchaseMarketCard(game,"buyer","HEAVY_WEAPON",0,["owned:FIX_A#1","owned:FIX_A#2"]).players.buyer!.constructedCardCount).toBe(5);
    game.players.buyer!.resources.coins=0;
    expect(()=>purchaseMarketCard(game,"buyer","HEAVY_WEAPON",0,["owned:FIX_A#1","owned:FIX_A#2"])).toThrow("INSUFFICIENT_COINS");
    game.players.buyer!.resources.coins=3;
    game.players.buyer!.private.identity!.roleId="MECHANIC";
    expect(()=>purchaseMarketCard(game,"buyer","HEAVY_WEAPON",0,[],0)).toThrow("INVALID_RECIPE_WITH_BYPASS");
  });
});

describe("Step 88 — persistent Diplomat evidence and legacy snapshots",()=>{
  const restore=(game:GameState):GameState=>JSON.parse(JSON.stringify(game)) as GameState;
  it("serializes positive evidence, retains it across round resets and never replays previous combats",()=>{
    const first=finishRound(diplomatFixture(),true);
    expect(first.players.p1!.private.role.diplomatAttackedByAlly).toBe(true);
    const restored=restore(first);
    const second=finishRound({...beginRound(advanceRoundEnd(restored)),phase:"MILITARY_PROGRAMMING"},false);
    expect(second.players.p1!.private.role.diplomatAttackedByAlly).toBe(true);
    expect(second.players.p1!.private.missionProgress.combatParticipations).toBe(1);
    expect(second.combat!.combats).toEqual([]);
    expect(diplomatRolePM(restore(second))).toBe(0);
    expect(JSON.stringify(projectGameView(second,"p1"))).not.toContain("diplomatAttackedByAlly");
  });
  it("initializes known negative evidence only for new players and restores it without change",()=>{
    const game=restore(finishRound(diplomatFixture(),false));
    expect(game.players.p1!.private.role.diplomatAttackedByAlly).toBe(false);
    expect(diplomatRolePM(game)).toBe(3);
  });
  it("does not infer a clean history from a legacy snapshot lacking the field",()=>{
    const legacy=finishRound(diplomatFixture(),false);
    delete legacy.players.p1!.private.role.diplomatAttackedByAlly;
    const restored=restore(legacy);
    const before=JSON.stringify(restored);
    expect(()=>diplomatRolePM(restored)).toThrow("DIPLOMAT_HISTORY_UNKNOWN");
    expect(JSON.stringify(restored)).toBe(before);
    const second=finishRound({...beginRound(advanceRoundEnd(restored)),phase:"MILITARY_PROGRAMMING"},false);
    expect(second.players.p1!.private.role).not.toHaveProperty("diplomatAttackedByAlly");
    expect(()=>diplomatRolePM(second)).toThrow("DIPLOMAT_HISTORY_UNKNOWN");
  });
  it("recovers positive legacy evidence before the old combat collection is replaced",()=>{
    const legacy=finishRound(diplomatFixture(),true);
    delete legacy.players.p1!.private.role.diplomatAttackedByAlly;
    expect(diplomatRolePM(restore(legacy))).toBe(0);
    const second=finishRound({...beginRound(advanceRoundEnd(restore(legacy))),phase:"MILITARY_PROGRAMMING"},false);
    expect(second.combat!.combats).toEqual([]);
    expect(second.players.p1!.private.role.diplomatAttackedByAlly).toBe(true);
    expect(diplomatRolePM(restore(second))).toBe(0);
    expect(legacy.players.p1!.private.role).not.toHaveProperty("diplomatAttackedByAlly");
  });
  it("can disqualify an unknown legacy history using a newly validated allied attack",()=>{
    const game=diplomatFixture();delete game.players.p1!.private.role.diplomatAttackedByAlly;
    const resolved=finishRound(restore(game),true);
    expect(resolved.players.p1!.private.role.diplomatAttackedByAlly).toBe(true);
    expect(diplomatRolePM(resolved)).toBe(0);
  });
  it.each(["CANCELLED","PROGRAMMED"] as const)("does not record an attack with status %s",status=>{
    const game=diplomatFixture();
    game.players.p2!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"p1",energyCost:1,status}};
    const validated=validateCombats({...game,phase:"COMBAT_VALIDATION"});
    expect(validated.combat!.combats).toEqual([]);
    expect(validated.players.p1!.private.role.diplomatAttackedByAlly).toBe(false);
  });
  it("does not disqualify a Diplomat attacked only by another army",()=>{
    const game=diplomatFixture();game.players.p2!.private.identity!.armyId="NAVAL";
    const resolved=finishRound(game,true);
    expect(resolved.combat!.combats).toHaveLength(1);
    expect(resolved.players.p1!.private.role.diplomatAttackedByAlly).toBe(false);
    expect(diplomatRolePM(resolved)).toBe(3);
  });
  it("records evidence immutably and does not duplicate it when several allies attack",()=>{
    const game=diplomatFixture();
    for(const id of ["p2","p3"])game.players[id]!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"p1",energyCost:1,status:"REVEALED"}};
    const before=JSON.stringify(game);
    const validated=validateCombats({...game,phase:"COMBAT_VALIDATION"});
    expect(validated.players.p1!.private.role.diplomatAttackedByAlly).toBe(true);
    expect(validated.combat!.combats).toHaveLength(2);
    expect(JSON.stringify(game)).toBe(before);
  });
});
