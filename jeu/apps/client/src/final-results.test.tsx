import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { GameView, GamePhase, ServerMessage } from "../../../packages/protocol/src/index";
import { FinalResultsPanel } from "./FinalResultsPanel";
import { AuthoritativeViewSync } from "./view-sync";
import { initialClientState, reduceClient } from "./index";
import { IntelNotebookPanel } from "./IntelNotebookPanel";
import { TruthPanel } from "./TruthPanel";
import { MarketPanel } from "./MarketPanel";
import { MilitaryPanel } from "./MilitaryPanel";
import { AccusationPanel } from "./AccusationPanel";

function fixture(): GameView {
  const ids = ["p9", "p2", "p7", "p4", "p5", "p6", "p3", "p8", "p1"];
  return { gameId: "fiction-final-results", gameVersion: 500, round: 9, phase: "GAME_ENDED",
    players: Array.from({ length: 9 }, (_, i) => ({ id: `p${i + 1}`, displayName: `Fiction ${i + 1}`, isConnected: true, constructedCardCount: 0 })),
    ranking: ids.map((playerId, i) => ({ rank: i + 1, playerId, totalPM: 20 - i })),
    debrief: ids.map(playerId => ({ playerId, armyId: "NAVAL", roleId: "DOUBLE_AGENT", score: { cardsPM: 6, missionsPM: 4, rolePM: 3, truthPM: 2, totalPM: 15 }, missionIds: [`mission-${playerId}-a`, `mission-${playerId}-b`] })),
    own: { armyId: "AIR", roleId: "SOLDIER", score: { cardsPM: 101, missionsPM: 102, rolePM: 103, truthPM: 104, totalPM: 410 }, missionDraft: { offered: [], selected: [], locked: true, replacementUsed: false }, preparation: { ready: true, availableActions: [] }, military: { locked: true, action: null }, intelNotebook: [{ attemptId: "PRIVATE_NOTE", round: 1, targetPlayerId: "p5", type: "ARMY", displayedValue: "LAND" }] }
  };
}
const render = (view = fixture(), playerId = "p2") => renderToStaticMarkup(<FinalResultsPanel view={view} playerId={playerId} />);
const broadcast = (view: GameView, type: "GAME_VIEW" | "RESYNC_REQUIRED" = "GAME_VIEW"): ServerMessage => ({ type, gameId: view.gameId, gameVersion: view.gameVersion, view });

describe("M4.7 C authoritative ranking and debrief", () => {
  it("shows all nine players in the received order, joining details by ID rather than array position", () => {
    const view = fixture(); view.debrief!.reverse();
    const html = render(view);
    expect((html.match(/<li /g) ?? [])).toHaveLength(9);
    let position = -1;
    for (const entry of view.ranking!) {
      const next = html.indexOf(`Rang ${entry.rank}</span> — Fiction ${entry.playerId.slice(1)}`);
      expect(next).toBeGreaterThan(position); position = next;
    }
    expect(html).toContain("mission-p9-a, mission-p9-b");
    expect(html).toContain("20 PM");
    expect(view.ranking![0]!.playerId).toBe("p9");
  });
  it("shows the strongest army and its bonus only when the server sends them", () => {
    expect(render()).not.toContain("L’armée la plus forte"); expect(render()).not.toContain("PM armée");
    const view = fixture(); view.armies = [{ armyId: "NAVAL", power: 41, bonusPM: 3 }, { armyId: "AIR", power: 30, bonusPM: 0 }]; view.debrief![0]!.score.armyPM = 3;
    const html = render(view);
    for (const text of ["L’armée la plus forte", "Puissance 41", "+3 PM par joueur", "PM armée</dt><dd>3"]) expect(html).toContain(text);
    expect(html.match(/par joueur/g)).toHaveLength(1);
    view.armies[1]!.bonusPM = 3; expect(render(view)).toContain("Armées les plus fortes à égalité");
  });
  it("does not sort by score or reconstruct ranks, even when supplied totals would suggest another order", () => {
    const view = fixture(); view.ranking![0]!.totalPM = 0; view.ranking![8]!.totalPM = 999;
    const before = JSON.stringify(view); const html = render(view);
    expect(html.indexOf("Rang 1</span> — Fiction 9")).toBeLessThan(html.indexOf("Rang 9</span> — Fiction 1"));
    expect(html).toContain("0 PM"); expect(html).toContain("999 PM"); expect(JSON.stringify(view)).toBe(before);
  });
  it("preserves shared ranks 1,1,3 and marks all ex aequo without breaking their authoritative order", () => {
    const view = fixture(); view.ranking![1]!.rank = 1; view.ranking![1]!.totalPM = 20;
    const html = render(view);
    expect((html.match(/Rang 1<\/span>/g) ?? [])).toHaveLength(2);
    expect(html).not.toContain("Rang 2</span>"); expect(html).toContain("Rang 3</span>");
    expect((html.match(/Ex æquo/g) ?? [])).toHaveLength(2);
    expect((html.match(/final-player-tied/g) ?? [])).toHaveLength(2);
    expect(html.indexOf("Fiction 9")).toBeLessThan(html.indexOf("Fiction 2"));
  });
  it("uses ranking totals and projected public categories without computing totals or falling back to private scores", () => {
    const html = render();
    for (const text of ["PM cartes</dt><dd>6", "PM missions</dt><dd>4", "PM rôle</dt><dd>3", "PM Instant de Vérité</dt><dd>2", "20 PM", "Naval", "Agent Double"]) expect(html).toContain(text);
    for (const text of ["101", "102", "103", "104", "410", "PRIVATE_NOTE", "SOLDIER", "Soldat", "LAND", "Terre"]) expect(html).not.toContain(text);
  });
  it("highlights exactly the connected player by ID and leaves other identities unhighlighted", () => {
    const html = render();
    expect((html.match(/final-player-self/g) ?? [])).toHaveLength(1);
    expect(html).toContain('class="final-player final-player-self"><header class="final-player-heading"><h3><span class="final-rank">Rang 2</span> — Fiction 2');
    expect((html.match(/>Vous<\/span>/g) ?? [])).toHaveLength(1);
    expect(render(fixture(), "unknown")).not.toContain("final-player-self");
  });
  it("handles missing or partial debrief without filling absent data from own identity or notebook", () => {
    const view = fixture(); view.debrief = view.debrief!.filter(p => p.playerId === "p9");
    const html = render(view);
    expect(html).toContain("Non communiquée"); expect(html).toContain("Non communiqué");
    expect(html).not.toContain("SOLDIER"); expect(html).not.toContain("Soldat"); expect(html).not.toContain("AIR"); expect(html).not.toContain("Air"); expect(html).not.toContain("LAND"); expect(html).not.toContain("Terre");
    expect(html).toContain("mission-p9-a"); expect(html).not.toContain("mission-p2-a");
    delete view.debrief;
    expect(render(view)).not.toContain("NAVAL"); expect(render(view)).not.toContain("Naval"); expect(render(view)).toContain("20 PM");
  });
  it("distinguishes a projected zero score and empty mission list from missing fields", () => {
    const view = fixture(); const detail = view.debrief![0]!;
    detail.score = { cardsPM: 0, missionsPM: 0, rolePM: 0, truthPM: 0, totalPM: 0 }; detail.missionIds = [];
    const html = render(view);
    expect(html).toContain("PM cartes</dt><dd>0"); expect(html).toContain("PM Instant de Vérité</dt><dd>0");
    expect(html).toContain("Aucune mission communiquée.");
  });
  it("does not invent players or rankings when final data are absent or incomplete", () => {
    const view = fixture(); delete view.ranking;
    let html = render(view); expect(html).toContain("Classement non disponible"); expect(html).not.toContain("NAVAL"); expect(html).not.toContain("Naval");
    view.ranking = []; expect(render(view)).toContain("Classement non disponible");
    view.ranking = [{ rank: 4, playerId: "unknown-player", totalPM: 7 }];
    html = render(view); expect(html).toContain("Classement partiel"); expect(html).toContain("Rang 4</span> — unknown-player");
    expect((html.match(/<li /g) ?? [])).toHaveLength(1);
  });
  it("ignores extra secret fields even if a received object contains them", () => {
    const contaminated = { ...fixture(), private: "SECRET_MARKER", truth: { submitted: true, submissions: "SECRET_MARKER" }, debrief: fixture().debrief!.map(p => ({ ...p, intelNotebook: "SECRET_MARKER", guesses: "SECRET_MARKER", stacks: "SECRET_MARKER", coverValue: "SECRET_MARKER" })) };
    expect(render(contaminated)).not.toContain("SECRET_MARKER");
  });
});

describe("M4.7 C phase visibility and network restoration", () => {
  it.each(["LOBBY", "PREPARATION", "MARKET", "MILITARY_PROGRAMMING", "ACCUSATION_WINDOW", "ROUND_END", "TRUTH_PHASE"] as GamePhase[])("never shows final data in %s even when attached to the view", phase => {
    expect(render({ ...fixture(), phase })).toBe("");
  });
  it.each(["FINAL_SCORING", "DEBRIEF"] as GamePhase[])("shows only a waiting state in %s", phase => {
    const html = render({ ...fixture(), phase });
    expect(html).toContain('role="status"'); expect(html).toContain("En attente des résultats définitifs");
    for (const hidden of ["NAVAL", "Naval", "DOUBLE_AGENT", "Agent Double", "Rang 1", "20 PM", "mission-p9", "Fiction 9"]) expect(html).not.toContain(hidden);
  });
  it("restores the final display from a fresh connection without local cache or commands", () => {
    const view = fixture(); const sync = new AuthoritativeViewSync(); const epoch = sync.begin("p2", "fixture-port");
    const accepted = sync.receive(epoch, broadcast(view, "RESYNC_REQUIRED"));
    expect(accepted.status).toBe("accepted"); expect(render(accepted.view!)).toBe(render(view));
    sync.end(epoch); const reconnect = sync.begin("p2", "fixture-port");
    expect(render(sync.receive(reconnect, broadcast(view, "RESYNC_REQUIRED")).view!)).toBe(render(view));
    const state = reduceClient({ ...initialClientState, session: { gameId: view.gameId, playerId: "p2", sessionToken: "fiction-only" } }, { type: "SERVER_MESSAGE", message: broadcast(view) });
    expect(render(state.view!)).toBe(render(view));
  });
  it.each(["GAME_VIEW", "RESYNC_REQUIRED", "COMMAND_RESULT"] as const)("rejects an obsolete %s after the final view", type => {
    const final = fixture(); const sync = new AuthoritativeViewSync(); const epoch = sync.begin("p2", "fixture-port");
    let displayed = sync.receive(epoch, broadcast(final)).view!;
    const old = { ...final, phase: "DEBRIEF" as const, gameVersion: 499 };
    const message: ServerMessage = type === "COMMAND_RESULT" ? { type, result: { ok: true, commandId: "old-fiction", gameVersion: 499, view: old } } : broadcast(old, type);
    const result = sync.receive(epoch, message);
    if (result.view) displayed = result.view;
    expect(result.status).toBe("stale"); expect(render(displayed)).toContain("Classement final et débrief");
  });
  it("does not reuse a previous session's final result or player highlight", () => {
    const view = fixture(); const sync = new AuthoritativeViewSync(); const first = sync.begin("p2", "fixture-port");
    sync.receive(first, broadcast(view));
    const next = sync.begin("p9", "fixture-port");
    expect(sync.receive(first, broadcast(view)).status).toBe("foreign");
    const restored = sync.receive(next, broadcast(view, "RESYNC_REQUIRED")).view!;
    expect(render(restored, "p9")).toContain('class="final-player final-player-self"><header class="final-player-heading"><h3><span class="final-rank">Rang 1</span> — Fiction 9');
    expect(sync.receive(next, broadcast({ ...view, gameId: "other-game" })).status).toBe("foreign");
  });
  it("keeps accessible mobile-friendly cards and existing panels available under their own phase guards", () => {
    const view = fixture(); const html = render(view);
    expect(html).toContain('<ol class="final-ranking" aria-label="Classement final">');
    expect((html.match(/<dl class="final-details">/g) ?? [])).toHaveLength(9);
    expect(html).not.toContain("<table"); expect(html).not.toContain("<button");
    const existing = renderToStaticMarkup(<>
      <IntelNotebookPanel view={view}/>
      <TruthPanel view={view} playerId="p2" canSubmit={false} pending={false} error="" onSubmit={() => {}}/>
      <MarketPanel view={view} playerId="p2" canPass={false} pending={false} onPass={() => {}}/>
      <MilitaryPanel view={view} playerId="p2" canProgram={false} pending={false} error="" onSubmit={() => {}}/>
      <AccusationPanel view={view} playerId="p2" connected canSend={() => false} pending={false} error="" onSubmit={() => {}}/>
    </>);
    expect(existing).toContain("Carnet de renseignements"); expect(existing).toContain("Terre");
    for (const hidden of ["Programmation militaire", "Phase de marché", "Instant de Vérité", "Fenêtre d’accusation"]) expect(existing).not.toContain(hidden);
  });
  it("defines shrinking cards, wrapping headings and single-column mobile results without fixed widths", async () => {
    // Read source explicitly: Vitest's Node environment stubs CSS imports.
    const fs = await vi.importActual<{readFileSync(path: URL, encoding: "utf8"): string}>("node:fs");
    const styles = fs.readFileSync(new URL("./styles.css", import.meta.url), "utf8");
    expect(styles).toMatch(/\.final-player\s*\{[^}]*min-width:\s*0/);
    expect(styles).toMatch(/\.final-player-heading\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(styles).toMatch(/\.final-results\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(styles).toMatch(/@media\s*\(max-width:\s*760px\)[\s\S]*?\.grid\s*\{\s*display:\s*flex;\s*flex-direction:\s*column/);
    expect(styles).toMatch(/\.final-details\s*\{[^}]*flex-wrap:\s*wrap/);
  });
});
