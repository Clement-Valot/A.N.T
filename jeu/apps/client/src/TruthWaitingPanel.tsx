import React from "react";
import type { GameView } from "../../../packages/protocol/src/index";

export function TruthWaitingPanel({view}:{view:GameView}) {
  if(view.phase!=="TRUTH_PHASE")return null;
  return <section className="truth-waiting-panel" aria-labelledby="truth-waiting-heading">
    <h2 id="truth-waiting-heading">Instant de Vérité</h2>
    <p role="status">{view.truth?.submitted
      ?"Votre réponse est déjà verrouillée. En attente de la suite de la partie."
      :"La phase de Vérité est ouverte. En attente : le formulaire de réponse n’est pas encore disponible dans cette interface."}</p>
    <p className="muted">Le carnet de renseignements reste consultable.</p>
  </section>;
}
