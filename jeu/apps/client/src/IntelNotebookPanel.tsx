import React from "react";
import type { GameView } from "../../../packages/protocol/src/index";
import { intelTypeLabel, intelValueLabel } from "./labels";

/** Only delivered entries in the recipient's authoritative own view are read.
 * Do not infer entries from programmed actions or display resolution metadata.
 */
export function IntelNotebookPanel({ view }: { view: GameView }) {
  const entries = view.own?.intelNotebook;
  return (
    <section className="intel-notebook" aria-labelledby="intel-notebook-heading">
      <h2 id="intel-notebook-heading" tabIndex={-1}>Carnet de renseignements</h2>
      <div aria-live="polite" aria-atomic="false">
        {!view.own ? <p className="muted">Carnet indisponible : aucune vue personnelle reçue.</p>
          : !entries?.length ? <p className="muted">Aucun renseignement livré pour le moment.</p>
          : <ul className="intel-notebook-list">
            {entries.map(entry => (
              <li className="intel-notebook-entry" key={entry.attemptId}>
                <h3>{view.players.find(player => player.id === entry.targetPlayerId)?.displayName ?? entry.targetPlayerId}</h3>
                <dl>
                  <div><dt>Type</dt><dd>{intelTypeLabel(entry.type)}</dd></div>
                  <div><dt>Valeur reçue</dt><dd>{intelValueLabel(entry.displayedValue)}</dd></div>
                  {typeof entry.round === "number" && <div><dt>Manche</dt><dd>{entry.round}</dd></div>}
                </dl>
              </li>
            ))}
          </ul>}
      </div>
    </section>
  );
}
