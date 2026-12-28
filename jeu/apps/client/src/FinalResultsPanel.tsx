import React from "react";
import type { GameView } from "../../../packages/protocol/src/index";
import { armyLabel, roleLabel } from "./labels";

/** Preserve the server's order and ranks. Debrief fields are public only once ended. */
export function FinalResultsPanel({view, playerId}: {view: GameView; playerId: string}) {
  if (view.phase === "DEBRIEF" || view.phase === "FINAL_SCORING") return <section className="final-results" aria-labelledby="final-results-heading">
    <h2 id="final-results-heading" tabIndex={-1}>Finalisation de la partie</h2>
    <p role="status">En attente des résultats définitifs. Les identités seront révélées à la fin de la partie.</p>
  </section>;
  if (view.phase !== "GAME_ENDED") return null;
  const ranking = view.ranking;
  return <section className="final-results" aria-labelledby="final-results-heading">
    <h2 id="final-results-heading" tabIndex={-1}>Classement final et débrief</h2>
    <p role="status">Partie terminée. Les rangs et scores affichés sont les résultats du serveur.</p>
    {!ranking?.length ? <p>Classement non disponible pour le moment.</p> : <>
      {ranking.length !== view.players.length && <p role="status">Classement partiel : seuls les résultats reçus sont affichés.</p>}
      <ol className="final-ranking" aria-label="Classement final">
        {ranking.map(entry => {
          const detail = view.debrief?.find(p => p.playerId === entry.playerId);
          const isSelf = entry.playerId === playerId;
          const tied = ranking.filter(p => p.rank === entry.rank).length > 1;
          const name = view.players.find(p => p.id === entry.playerId)?.displayName ?? entry.playerId;
          return <li key={entry.playerId} className={`final-player${isSelf ? " final-player-self" : ""}${tied ? " final-player-tied" : ""}`}>
            <header className="final-player-heading">
              <h3><span className="final-rank">Rang {entry.rank}</span> — {name}</h3>
              <div>{isSelf && <span className="final-badge">Vous</span>}{tied && <span className="final-badge">Ex æquo</span>}</div>
            </header>
            <p className="final-total">Total : <strong>{entry.totalPM} PM</strong></p>
            <dl className="final-details">
              <div><dt>Armée réelle</dt><dd>{detail ? armyLabel(detail.armyId) : "Non communiquée"}</dd></div>
              <div><dt>Rôle réel</dt><dd>{detail ? roleLabel(detail.roleId) : "Non communiqué"}</dd></div>
              <div><dt>PM cartes</dt><dd>{detail?.score?.cardsPM ?? "Non communiqué"}</dd></div>
              <div><dt>PM missions</dt><dd>{detail?.score?.missionsPM ?? "Non communiqué"}</dd></div>
              <div><dt>PM rôle</dt><dd>{detail?.score?.rolePM ?? "Non communiqué"}</dd></div>
              <div><dt>PM Instant de Vérité</dt><dd>{detail?.score?.truthPM ?? "Non communiqué"}</dd></div>
            </dl>
            {detail?.missions ? <p className="final-missions">Missions : {detail.missions.map(m => `${m.name} (${m.completed ? `accomplie, ${m.pmReward} PM` : "non accomplie"})`).join(", ") || "aucune"}.</p> : <p className="final-missions">Identifiants des missions : {detail?.missionIds
              ? detail.missionIds.length ? detail.missionIds.join(", ") : "Aucune mission communiquée."
              : "Non communiqués."}</p>}
          </li>;
        })}
      </ol>
    </>}
  </section>;
}
