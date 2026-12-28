import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView } from "../../../packages/protocol/src/index";
import { MarketPanel } from "./MarketPanel";
import { MarketPassGuard } from "./market";
import { initialClientState, sendCommand } from "./index";
import { addPlayer, createGame } from "../../../packages/game-core/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "../../server/src/index";

const view: GameView = {
  gameId: "market-fixture", gameVersion: 8, round: 1, phase: "MARKET",
  players: [{ id: "p1", displayName: "Joueur un", isConnected: true, constructedCardCount: 0 }],
  own: {
    armyId: "AIR", roleId: "SOLDIER",
    score: { cardsPM: 0, missionsPM: 0, rolePM: 0, truthPM: 0, totalPM: 0 },
    missionDraft: { offered: [], selected: [], locked: true, replacementUsed: false },
    preparation: { ready: true, availableActions: [] }, military: { locked: false, action: null }
  },
  market: { activePlayerId: "p1", rows: [
    { tier: "COMPONENT", locked: false, slots: [
      { instanceId: "fixture#1", definitionId: "fixture", name: "Carte exemple", tier: "COMPONENT", families: ["AIR", "UNIVERSAL"], cost: 3, pm: 2 }, null
    ] },
    { tier: "HEAVY_WEAPON", locked: true, slots: [] }
  ] }
};

describe("M4.4 market pass safety", () => {
  it("sends one PASS_MARKET at the current version even with immediate repeated clicks", () => {
    const guard = new MarketPassGuard();
    const sent: string[] = [];
    const socket = { send: (data: string) => sent.push(data), close: () => {} };
    const state = { ...initialClientState, session: { gameId: view.gameId, playerId: "p1", sessionToken: "" }, view };
    for (const commandId of ["first", "second"]) {
      if (guard.claim(view, "p1", commandId)) sendCommand(socket, state, commandId, { type: "PASS_MARKET", payload: {} });
    }
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!)).toMatchObject({ expectedGameVersion: 8, command: { type: "PASS_MARKET", payload: {} } });
    expect(guard.settle("unrelated", true)).toBe(false);
    expect(guard.canPass(view, "p1")).toBe(false);
    guard.settle("first", true);
    expect(guard.claim(view, "p1", "repeat")).toBe(false);
    expect(guard.canPass({ ...view, round: 2 }, "p1")).toBe(true);
  });

  it("rejects other turns, phases, absent data and unready sessions", () => {
    const guard = new MarketPassGuard();
    expect(guard.claim(view, "p2", "c")).toBe(false);
    expect(guard.claim(view, "", "c")).toBe(false);
    expect(guard.claim({ ...view, phase: "PREPARATION" }, "p1", "c")).toBe(false);
    expect(guard.claim({ ...view, own: null }, "p1", "c")).toBe(false);
    expect(guard.claim({ ...view, market: { rows: [], activePlayerId: null } }, "p1", "c")).toBe(false);
    expect(guard.claim(null, "p1", "c")).toBe(false);
  });

  it("allows retry after rejection or send failure, and resets for reconnection", () => {
    const guard = new MarketPassGuard();
    guard.claim(view, "p1", "first");
    guard.settle("first", false);
    expect(guard.claim(view, "p1", "retry")).toBe(true);
    guard.reset();
    expect(guard.canPass(view, "p1")).toBe(true);
  });
});

describe("M4.4 market presentation", () => {
  const render = (currentView = view, playerId = "p1", canPass = true, pending = false) =>
    renderToStaticMarkup(<MarketPanel view={currentView} playerId={playerId} canPass={canPass} pending={pending} onPass={() => {}} />);

  it("renders projected cards, personalized prices, empty slots and locked rows", () => {
    const html = render();
    for (const text of ["Carte exemple", "Composants", "AIR · UNIVERSAL", "3 pièces", "2 PM", "Emplacement 2 — vide", "Verrouillée", "Joueur un", "C’est votre tour."]) expect(html).toContain(text);
    expect(html).not.toContain("disabled");
    expect(html).not.toContain("Acheter");
    expect(html).not.toContain("SOLDIER");
  });

  it("hides outside MARKET and disables passing while waiting, disconnected or pending", () => {
    expect(render({ ...view, phase: "PREPARATION" })).toBe("");
    expect(render(view, "p2")).toContain("disabled");
    expect(render(view, "p1", false)).toContain("disabled");
    expect(render(view, "p1", true, true)).toContain("Passage en cours…");
    expect(render(view, "p1", true, true)).toContain("disabled");
  });

  it("handles a missing market without inventing data", () => {
    const { market: _market, ...withoutMarket } = view;
    expect(render(withoutMarket)).toContain("Aucune rangée disponible.");
    expect(render(withoutMarket)).toContain("disabled");
  });
});

it("passes through the authoritative service in memory and ends MARKET after the last player", async () => {
  let game = createGame("isolated-market");
  for (const id of ["p1", "p2"]) game = addPlayer(game, { id, displayName: id });
  game = { ...game, phase: "MARKET", round: 1, priorityOrder: ["p1", "p2"] };
  const repo = new InMemoryGameRepository();
  await repo.put(game);
  const service = new AuthoritativeGameService(repo, new ConnectionHub());
  const envelope = (playerId: string, commandId: string, version: number) => ({
    gameId: game.id, playerId, commandId, expectedGameVersion: version,
    command: { type: "PASS_MARKET" as const, payload: {} }
  });
  const wrongTurn = await service.execute(envelope("p2", "wrong-turn", game.version));
  expect(wrongTurn.ok).toBe(false);
  if (!wrongTurn.ok) expect(wrongTurn.message).toBe("NOT_MARKET_TURN");
  const first = await service.execute(envelope("p1", "first", game.version));
  expect(first.ok).toBe(true);
  if (!first.ok) throw new Error("Expected accepted pass");
  expect(first.view.phase).toBe("MARKET");
  const repeated = await service.execute(envelope("p1", "repeat", first.gameVersion));
  expect(repeated.ok).toBe(false);
  const last = await service.execute(envelope("p2", "last", first.gameVersion));
  expect(last.ok).toBe(true);
  if (last.ok) expect(last.view.phase).toBe("MILITARY_PROGRAMMING");
});

describe("Step 120 — read-only authoritative Market, without recipe/resource contracts",()=>{
  const render=(current:GameView=view,syncState:"ready"|"loading"|"offline"="ready")=>
    renderToStaticMarkup(<MarketPanel view={current} playerId="p1" canPass pending={false} syncState={syncState} onPass={()=>{}}/>);
  const withCard=(name:string,families:string[]= ["AIR"])=>({
    ...view,market:{activePlayerId:"p1",rows:[{tier:"WEAPON" as const,locked:false,slots:[{
      instanceId:"projected#1",definitionId:"projected",name,tier:"WEAPON" as const,families,cost:2,pm:4
    }]}]}
  });
  it("shows the projected name, category, personalized cost, PM, families and read-only availability",()=>{
    const html=render(withCard("Nom reçu exact ",["AIR","NAVAL"]));
    for(const text of ["Nom reçu exact ","Catégorie : Armes","2 pièces","4 PM","AIR · NAVAL","Visible · lecture seule"])expect(html).toContain(text);
    expect(html).not.toContain(">Acheter<");expect(html).not.toContain(">Construire<");
  });
  it.each([
    ["Chasseur Intercepteur",["AIR"]],
    ["Armageddon",["UNIVERSAL"]],
    ["Circuit imprimé",["UNIVERSAL"]],
    ["Jugement Dernier",["UNIVERSAL"]]
  ])("does not infer a simple/alternative/UNIVERSAL/Jugement recipe from the name %s",(name,families)=>{
    // Older views omit recipes. Names must never trigger a local catalogue
    // lookup or a guessed recipe, even for known cards.
    const html=render(withCard(name as string,families as string[]));
    expect(html).toContain(name as string);expect(html).toContain("Données de recette indisponibles.");
    expect(html).not.toContain("3 armes");expect(html).not.toContain("OU");
    if((families as string[]).includes("UNIVERSAL"))expect(html).toContain("Ce n’est pas une quatrième armée.");
  });
  it("displays unavailable personal balances instead of a fabricated zero, even with an own projection",()=>{
    const html=render();expect(html).toContain("Mes ressources");expect(html).toContain("Pièces");expect(html).toContain("Énergie");
    expect(html.match(/Solde indisponible/g)).toHaveLength(2);
    expect(html).toContain("Les soldes personnels ne sont pas disponibles dans la vue reçue.");
    expect(html).not.toContain("0 pièces");expect(html).not.toContain("0 énergie");
  });
  it("handles an absent private view without showing identities or inferring resources",()=>{
    const html=render({...view,own:null});
    expect(html).toContain("Les données privées du joueur ne sont pas disponibles.");
    expect(html).not.toContain("SOLDIER");expect(html).toContain("disabled");
  });
  it("does not read hidden reserves, unknown private fields or full card definitions",()=>{
    const current=JSON.parse(JSON.stringify(view)) as GameView;
    Object.assign(current.market!.rows[0]!,{deck:["SECRET_RESERVE#7891"]});
    Object.assign(current.players[0]!,{resources:{coins:7892,energy:7893},private:{identity:"SECRET_IDENTITY"}});
    Object.assign(current,{cards:{definitions:{SECRET_DEFINITION:{recipe:"SECRET_RECIPE"}}},seed:7894});
    const html=render(current);
    for(const secret of ["SECRET_RESERVE","7891","7892","7893","7894","SECRET_IDENTITY","SECRET_DEFINITION","SECRET_RECIPE"])expect(html).not.toContain(secret);
  });
  it("does not render cards in a locked row even if an unexpected payload contains them",()=>{
    const current=withCard("HIDDEN_LOCKED_CARD");current.market.rows[0]!.locked=true;
    const html=render(current);expect(html).toContain("Verrouillée");expect(html).not.toContain("HIDDEN_LOCKED_CARD");
    expect(html).toContain("Aucune carte visible.");
  });
  it("distinguishes missing Market data from empty slots in a received Market",()=>{
    const {market:_market,...missing}=view;
    expect(render(missing)).toContain("Données du Marché indisponibles.");
    const html=render({...view,market:{activePlayerId:"p1",rows:[{tier:"COMPONENT",locked:false,slots:[null,null]}]}});
    expect(html).toContain("Aucune carte visible.");expect(html).toContain("Emplacement 1 — vide");
    expect(html).not.toContain("Données du Marché indisponibles.");
  });
  it("announces loading and disables passing until the view is synchronized",()=>{
    const html=render(view,"loading");expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Chargement du Marché…");expect(html).toContain("disabled");
  });
  it("marks a retained offline view as potentially outdated without recomputing any value",()=>{
    const html=render(view,"offline");expect(html).toContain("Désynchronisation temporaire");
    expect(html).toContain("dernière vue reçue");expect(html).toContain("3 pièces");expect(html).toContain("disabled");
    expect(render(view)).not.toContain("Désynchronisation temporaire");
  });
  it("does not substitute zero for unavailable prices or PM",()=>{
    const current=withCard("Missing numeric data");current.market.rows[0]!.slots[0]!.cost=NaN;current.market.rows[0]!.slots[0]!.pm=NaN;
    const html=render(current);expect(html).toContain("Coût indisponible");expect(html).toContain("PM indisponibles");expect(html).not.toContain("NaN");
  });
});
