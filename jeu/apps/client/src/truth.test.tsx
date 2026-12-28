import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView, ClientCommand } from "../../../packages/protocol/src/index";
import { TruthPanel, TruthConfirmation } from "./TruthPanel";
import { TruthDraft, TruthCommandGuard, canSubmitTruth, truthCommand, truthArmies, truthRoles, truthError } from "./truth";
import { AuthoritativeViewSync } from "./view-sync";
import { initialClientState, sendCommand } from "./index";
import { IntelNotebookPanel } from "./IntelNotebookPanel";
import { addPlayer, createGame, projectGameView } from "../../../packages/game-core/src/index";
import { AuthoritativeGameService, InMemoryGameRepository, ConnectionHub } from "../../server/src/index";

function fixture(): GameView {
  return { gameId: "fiction-truth-client", gameVersion: 300, round: 9, phase: "TRUTH_PHASE",
    players: Array.from({ length: 9 }, (_, i) => ({ id: `p${i + 1}`, displayName: `Fiction ${i + 1}`, constructedCardCount: 0, isConnected: true })),
    own: { armyId: "AIR", roleId: "SOLDIER", score: { cardsPM: 0, missionsPM: 0, rolePM: 0, truthPM: 0, totalPM: 0 }, missionDraft: { offered: [], selected: [], locked: true, replacementUsed: false }, preparation: { ready: true, availableActions: [] }, military: { locked: true, action: null }, intelNotebook: [{ attemptId: "fixture-note", round: 1, targetPlayerId: "p5", type: "ARMY", displayedValue: "NAVAL" }] },
    truth: { submitted: false } };
}
function filled(view = fixture(), playerId = "p1") {
  const draft = new TruthDraft(view, playerId);
  for (const p of view.players.filter(p => p.id !== playerId)) { draft.set(p.id, "armyId", "LAND"); draft.set(p.id, "roleId", "SPY"); }
  return draft;
}
const render = (view = fixture(), pending = false, error = "", playerId = "p1") => renderToStaticMarkup(<TruthPanel view={view} playerId={playerId} canSubmit={!pending && canSubmitTruth(view, playerId)} pending={pending} error={error} onSubmit={() => {}} />);

describe("M4.7 A Truth choices and confirmation", () => {
  it("requires sixteen valid choices for exactly eight unique opponents", () => {
    const view = fixture(); const draft = new TruthDraft(view, "p1");
    expect(truthCommand(view, "p1", {})).toBeNull();
    expect(draft.review(view, "p1")).toBe(false);
    for (let i = 2; i <= 9; i++) {
      draft.set(`p${i}`, "armyId", "AIR");
      expect(truthCommand(view, "p1", draft.choices)).toBeNull();
      draft.set(`p${i}`, "roleId", "SOLDIER");
      if (i < 9) expect(truthCommand(view, "p1", draft.choices)).toBeNull();
    }
    const command = truthCommand(view, "p1", draft.choices)!;
    expect(command.type).toBe("SUBMIT_TRUTH"); expect(command.payload.guesses).toHaveLength(8);
    expect(command.payload.guesses.map(g => g.targetPlayerId)).toEqual(["p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9"]);
    expect(new Set(command.payload.guesses.map(g => g.targetPlayerId)).size).toBe(8);
    draft.set("p2", "armyId", "INVALID"); expect(truthCommand(view, "p1", draft.choices)).toBeNull();
    draft.set("p2", "armyId", "AIR"); draft.set("p2", "roleId", "INVALID"); expect(truthCommand(view, "p1", draft.choices)).toBeNull();
  });
  it("requires explicit review, supports edits and cancellation, and invalidates old confirmation", () => {
    const view = fixture(); const draft = filled(view);
    expect(draft.confirmedCommand(view, "p1")).toBeNull();
    expect(draft.review(view, "p1")).toBe(true);
    const snapshot = draft.confirmedCommand(view, "p1")!;
    draft.set("p2", "armyId", "NAVAL");
    expect(draft.confirmedCommand(view, "p1")).toBeNull();
    expect(snapshot.payload.guesses[0]!.armyId).toBe("LAND");
    draft.review(view, "p1"); expect(draft.confirmedCommand(view, "p1")!.payload.guesses[0]!.armyId).toBe("NAVAL");
    draft.cancel(); expect(draft.confirmedCommand(view, "p1")).toBeNull();
    draft.review(view, "p1");
    expect(draft.confirmedCommand({ ...view, gameVersion: 301 }, "p1")).not.toBeNull(); // somebody else answered
    expect(draft.confirmedCommand({ ...view, gameVersion: 301, truth: { submitted: true } }, "p1")).toBeNull();
    expect(draft.confirmedCommand({ ...view, own: { ...view.own!, score: { ...view.own!.score, totalPM: 99 } } }, "p1")).toBeNull();
    expect(draft.choices.p2!.armyId).toBe("NAVAL"); // keep draft for renewed review
  });
  it.each(["round", "game", "player"])("clears private drafts on change of %s", change => {
    const view = fixture(); const draft = filled(view); draft.review(view, "p1");
    const next = { ...view, ...(change === "round" ? { round: 8 } : change === "game" ? { gameId: "other-fiction" } : {}) };
    expect(draft.confirmedCommand(next, change === "player" ? "p2" : "p1")).toBeNull();
    expect(draft.choices).toEqual({});
  });
  it("rejects self/unknown targets, missing status, absent identity and incompatible phases or player sets", () => {
    const view = fixture(); const choices = filled(view).choices;
    const missingStatus = { ...view }; delete missingStatus.truth;
    for (const id of ["p1", "other"]) expect(truthCommand(view, "p1", { ...choices, [id]: { armyId: "AIR", roleId: "SPY" } })).toBeNull();
    for (const next of [missingStatus, { ...view, truth: { submitted: true } }, { ...view, own: null }, { ...view, phase: "FINAL_SCORING" as const }, { ...view, players: view.players.slice(1) }, { ...view, players: [...view.players.slice(0, 8), view.players[0]!] }]) expect(truthCommand(next, "p1", choices)).toBeNull();
    expect(truthCommand(view, "unknown", choices)).toBeNull();
  });
});

describe("M4.7 A authoritative send, refusal and reconnect", () => {
  it("accepts the actual client payload, restores server lock and refuses a stale or repeated submission on an isolated state", async () => {
    let game = createGame("fiction-truth-authoritative");
    for (let i = 1; i <= 9; i++) {
      game = addPlayer(game, { id: `p${i}`, displayName: `Fiction ${i}` });
      game.players[`p${i}`]!.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
    }
    game = { ...game, phase: "TRUTH_PHASE", round: 9 };
    const repo = new InMemoryGameRepository(); await repo.put(game);
    const service = new AuthoritativeGameService(repo, new ConnectionHub());
    const view = projectGameView(game, "p1");
    const draft = filled(view); draft.review(view, "p1");
    const envelope = { gameId: game.id, playerId: "p1", expectedGameVersion: game.version, commandId: "fiction-lock", command: draft.confirmedCommand(view, "p1")! };
    const stale = await service.execute({ ...envelope, expectedGameVersion: game.version - 1 });
    expect(stale).toMatchObject({ ok: false, code: "VERSION_CONFLICT" });
    const accepted = await service.execute(envelope);
    expect(accepted.ok).toBe(true);
    expect((await service.execute(envelope))).toMatchObject({ ok: true, duplicate: true });
    const restored = (await service.reconnect(game.id, { playerId: "p1", send: () => {} }))!;
    expect(restored.truth).toEqual({ submitted: true }); expect(canSubmitTruth(restored, "p1")).toBe(false);
    expect(render(restored)).not.toContain("<select");
    expect(await service.execute({ ...envelope, commandId: "fiction-new-id", expectedGameVersion: restored.gameVersion })).toMatchObject({ ok: false, message: "TRUTH_ALREADY_SUBMITTED" });
    const opponent = (await service.view(game.id, "p2"))!;
    expect(opponent.truth).toEqual({ submitted: false });
    expect(JSON.stringify(opponent)).not.toContain("guesses");
    expect((await repo.get(game.id))!.truth.submissions.p1!.guesses).toHaveLength(8);
  });
  it("sends only once with current version, settles matching replies and allows retry only after refusal", () => {
    const view = fixture(); const draft = filled(view); draft.review(view, "p1");
    const guard = new TruthCommandGuard(); const sent: string[] = [];
    const command = draft.confirmedCommand(view, "p1")!;
    const state = { ...initialClientState, session: { gameId: view.gameId, playerId: "p1", sessionToken: "fixture-only" }, view };
    for (const id of ["first", "double-click"]) if (guard.claim(view, "p1", id, command)) sendCommand({ send: data => sent.push(data), close: () => {} }, state, id, command);
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!)).toMatchObject({ expectedGameVersion: 300, gameId: view.gameId, playerId: "p1", command });
    expect(guard.settle("foreign", false)).toBe(false);
    expect(guard.canSubmit(view, "p1")).toBe(false);
    expect(guard.settle("first", false)).toBe(true);
    expect(guard.claim(view, "p1", "retry", command)).toBe(true);
    expect(guard.settle("retry", true)).toBe(true);
    expect(guard.canSubmit(view, "p1")).toBe(false); // even before locked broadcast
    guard.reset(); expect(guard.canSubmit({ ...view, truth: { submitted: true } }, "p1")).toBe(false);
  });
  it("rejects malformed or repeated targets and other commands synchronously", () => {
    const view = fixture(); const command = truthCommand(view, "p1", filled(view).choices)!;
    const guard = new TruthCommandGuard();
    const invalid: ClientCommand[] = [ { type: "PASS_ACCUSATION", payload: {} }, { ...command, payload: { guesses: command.payload.guesses.slice(1) } }, { ...command, payload: { guesses: [...command.payload.guesses, command.payload.guesses[0]!] } } ];
    for (const c of invalid) expect(guard.claim(view, "p1", "invalid", c)).toBe(false);
  });
  it("reconciles version conflicts and reconnects to a locked view without revealing guesses", () => {
    const sync = new AuthoritativeViewSync(); const view = fixture(); let epoch = sync.begin("p1", "fixture-endpoint");
    sync.receive(epoch, { type: "GAME_VIEW", gameId: view.gameId, gameVersion: 300, view });
    const next = { ...view, gameVersion: 302 };
    const result = sync.receive(epoch, { type: "COMMAND_RESULT", result: { ok: false, commandId: "refused", code: "VERSION_CONFLICT", message: "VERSION_CONFLICT", view: next } });
    const draft = filled(view); draft.review(view, "p1"); draft.cancel(); // sending closes the confirmation
    expect(result.view).toBe(next); expect(draft.confirmedCommand(result.view!, "p1")).toBeNull();
    expect(draft.review(next, "p1")).toBe(true);
    sync.end(epoch); epoch = sync.begin("p1", "fixture-endpoint");
    const locked = { ...next, gameVersion: 303, truth: { submitted: true } };
    const restored = sync.receive(epoch, { type: "RESYNC_REQUIRED", gameId: locked.gameId, gameVersion: 303, view: locked });
    expect(canSubmitTruth(restored.view!, "p1")).toBe(false);
    expect(render(restored.view!)).toContain("Réponse verrouillée");
    expect(new TruthDraft(restored.view!, "p1").choices).toEqual({});
    expect(restored.view!.own!.intelNotebook).toEqual(view.own!.intelNotebook);
    const otherEpoch = sync.begin("p2", "fixture-endpoint");
    expect(sync.receive(epoch, { type: "GAME_VIEW", gameId: locked.gameId, gameVersion: 303, view: locked }).status).toBe("foreign");
    expect(otherEpoch).not.toBe(epoch);
  });
  it.each(["VERSION_CONFLICT", "CONCURRENT_COMMAND_CONFLICT", "TRUTH_ALREADY_SUBMITTED", "TRUTH_ALL_OPPONENTS_REQUIRED", "TRUTH_TARGET_SET_INVALID", "INVALID_TARGET", "INVALID_ARMY", "INVALID_ROLE", "INVALID_PHASE", "unknown"])("presents a safe refusal for %s", message => {
    expect(truthError(message)).not.toBe(message);
    expect(render(fixture(), false, truthError(message))).toContain('role="alert"');
  });
});

describe("M4.7 A Truth presentation and confidentiality", () => {
  it("shows a complete explicit review with edit and irreversible confirmation controls", () => {
    const view = fixture(); const command = truthCommand(view, "p1", filled(view).choices)!;
    const html = renderToStaticMarkup(<TruthConfirmation view={view} command={command} disabled={false} pending={false} onConfirm={() => {}} onEdit={() => {}} />);
    expect((html.match(/<li>/g) ?? [])).toHaveLength(8);
    expect(html).toContain("Fiction 2 : Terre / Espion"); expect(html).toContain("Fiction 9 : Terre / Espion");
    expect(html).toContain("définitivement verrouillées");
    expect(html).toContain("Confirmer et verrouiller mes réponses"); expect(html).toContain("Modifier mes choix");
    const pending = renderToStaticMarkup(<TruthConfirmation view={view} command={command} disabled pending onConfirm={() => {}} onEdit={() => {}} />);
    expect((pending.match(/disabled=""/g) ?? [])).toHaveLength(2);
  });
  it("renders eight editable opponent pairs with allowed values, no guessed defaults or own target", () => {
    const html = render();
    expect((html.match(/<select /g) ?? [])).toHaveLength(16);
    expect(html).not.toContain('id="truth-army-p1"');
    for (let i = 2; i <= 9; i++) expect(html).toContain(`id="truth-army-p${i}"`);
    for (const option of [...truthArmies, ...truthRoles]) expect(html).toContain(`value="${option}"`);
    expect(html).toContain('<button type="button" disabled="">Vérifier mes huit réponses');
    expect(html).not.toContain("Confirmer et verrouiller mes réponses");
    expect(html).not.toContain("selected=\"\">LAND");
    expect(render({ ...fixture(), phase: "PREPARATION" })).toBe("");
  });
  it("disables pending controls and replaces the form completely when authoritative lock is restored", () => {
    expect(render(fixture(), true)).toContain('<fieldset disabled="">');
    const html = render({ ...fixture(), truth: { submitted: true } });
    expect(html).toContain("Réponse verrouillée"); expect(html).not.toContain("<select"); expect(html).not.toContain("<button");
    expect(html).not.toContain("récapitulatif");
  });
  it("never reads extra identity, evaluation or adversary submission fields and keeps the private notebook usable", () => {
    const view = fixture();
    const contaminated = { ...view, players: view.players.map(p => ({ ...p, armyId: "SECRET_ARMY_MARKER", roleId: "SECRET_ROLE_MARKER" })), truth: { submitted: false, submissions: { p2: "SECRET_GUESS_MARKER" }, evaluations: "SECRET_EVALUATION_MARKER" } };
    const html = render(contaminated);
    expect(html).not.toContain("SECRET_"); expect(html).not.toContain("fixture-note");
    const notebook = renderToStaticMarkup(<IntelNotebookPanel view={view} />);
    expect(notebook).toContain("Naval"); expect(notebook).not.toContain("DOUBLE_AGENT_COVER");
    expect(view).not.toHaveProperty("ranking"); expect(view).not.toHaveProperty("debrief");
  });
});
