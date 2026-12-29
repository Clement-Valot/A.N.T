import React, { useContext, useState } from "react";
import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { armyLabel, roleLabel } from "./labels";
import { boardArmy, WorldContext } from "./world";
import { TruthDraft, truthArmies, truthRoles, truthCommand, truthScope } from "./truth";

export function TruthPanel(props: {view: GameView; playerId: string; canSubmit: boolean; pending: boolean; error: string; onSubmit: (command: ClientCommand) => void}) {
  if (props.view.phase !== "TRUTH_PHASE") return null;
  return <TruthForm key={truthScope(props.view, props.playerId)} {...props} />;
}
function TruthForm({view, playerId, canSubmit, pending, error, onSubmit}: Parameters<typeof TruthPanel>[0]) {
  const { board } = useContext(WorldContext);
  // Start from my own map; every answer stays editable and nothing is sent before the confirmation.
  const [draft] = useState(() => { const d = new TruthDraft(view, playerId); for (const id of Object.keys(board)) { const army = boardArmy(board, id); if (army) d.set(id, "armyId", army); } return d; });
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  const confirmed = draft.confirmedCommand(view, playerId);
  const command = truthCommand(view, playerId, draft.choices);
  const disabled = !canSubmit || pending;
  return <section className="truth-panel" aria-labelledby="truth-heading" aria-busy={pending}>
    <h2 id="truth-heading" className="sr-only" tabIndex={-1}>Instant de Vérité</h2>
    {error && <p role="alert" className="military-error">{error}</p>}
    {view.truth?.submitted ? <div role="status"><h3>Réponse verrouillée</h3><p>Votre réponse a été enregistrée. En attente des autres joueurs.</p></div> : <>
      <p className="stake">Chaque bonne réponse compte +1, chaque erreur ou oubli −1. Vos armées viennent de votre carte.</p>
      <fieldset className="plain" disabled={disabled || !!confirmed}>
        <legend className="sr-only">Vos hypothèses</legend>
        <div className="truth-grid">{view.players.filter(p => p.id !== playerId).map(p => <div className="truth-choice" key={p.id}>
          <h3>{p.displayName}</h3>
          <label className="sr-only" htmlFor={`truth-army-${p.id}`}>Armée supposée</label>
          <select id={`truth-army-${p.id}`} value={draft.choices[p.id]?.armyId ?? ""} onChange={e => { draft.set(p.id, "armyId", e.target.value); refresh(); }}>
            <option value="">Armée ?</option>{truthArmies.map(a => <option key={a} value={a}>{armyLabel(a)}</option>)}
          </select>
          <label className="sr-only" htmlFor={`truth-role-${p.id}`}>Rôle supposé</label>
          <select id={`truth-role-${p.id}`} value={draft.choices[p.id]?.roleId ?? ""} onChange={e => { draft.set(p.id, "roleId", e.target.value); refresh(); }}>
            <option value="">Rôle ?</option>{truthRoles.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
          </select>
        </div>)}</div>
      </fieldset>
      <div className="action-bar action-bar-own">{confirmed ? <TruthConfirmation view={view} command={confirmed} disabled={disabled} pending={pending}
        onConfirm={() => { const c = draft.confirmedCommand(view, playerId); if (c && !disabled) { draft.cancel(); refresh(); onSubmit(c); } }}
        onEdit={() => { draft.cancel(); refresh(); }} />
        : <div className="actions"><button type="button" disabled={disabled || !command} onClick={() => { draft.review(view, playerId); refresh(); }}>{pending ? "Envoi en cours…" : "Vérifier mes huit réponses"}</button></div>}</div>
    </>}
  </section>;
}

export function TruthConfirmation({view, command, disabled, pending, onConfirm, onEdit}: {
  view: GameView; command: Extract<ClientCommand, {type:"SUBMIT_TRUTH"}>; disabled: boolean; pending: boolean; onConfirm: () => void; onEdit: () => void;
}) {
  return <div role="group" aria-label="Confirmation de l’Instant de Vérité">
    <h3>Récapitulatif de vos hypothèses</h3>
    <ul>{command.payload.guesses.map(g => <li key={g.targetPlayerId}>{view.players.find(p => p.id === g.targetPlayerId)?.displayName ?? g.targetPlayerId} : {armyLabel(g.armyId)} / {roleLabel(g.roleId)}</li>)}</ul>
    <p>Ces huit réponses seront définitives.</p>
    <div className="actions">
      <button type="button" disabled={disabled} onClick={onConfirm}>Confirmer et verrouiller mes réponses</button>
      <button type="button" className="secondary" disabled={pending} onClick={onEdit}>Modifier mes choix</button>
    </div>
  </div>;
}
