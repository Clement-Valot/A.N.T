import React, { useState } from "react";
import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { armyLabel, roleLabel } from "./labels";
import { TruthDraft, truthArmies, truthRoles, truthCommand, truthScope } from "./truth";

export function TruthPanel(props: {view: GameView; playerId: string; canSubmit: boolean; pending: boolean; error: string; onSubmit: (command: ClientCommand) => void}) {
  if (props.view.phase !== "TRUTH_PHASE") return null;
  return <TruthForm key={truthScope(props.view, props.playerId)} {...props} />;
}
function TruthForm({view, playerId, canSubmit, pending, error, onSubmit}: Parameters<typeof TruthPanel>[0]) {
  const [draft] = useState(() => new TruthDraft(view, playerId));
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  const confirmed = draft.confirmedCommand(view, playerId);
  const command = truthCommand(view, playerId, draft.choices);
  const disabled = !canSubmit || pending;
  return <section className="truth-panel" aria-labelledby="truth-heading" aria-busy={pending}>
    <h2 id="truth-heading" tabIndex={-1}>Instant de Vérité</h2>
    {error && <p role="alert" className="military-error">{error}</p>}
    {view.truth?.submitted ? <div role="status"><h3>Réponse verrouillée</h3><p>Votre réponse a été enregistrée. En attente des autres joueurs.</p><p>Le détail des choix verrouillés n’est pas transmis par le serveur.</p></div> : <>
      <p>Attribuez une armée et un rôle à chacun de vos huit adversaires. Le carnet privé reste consultable.</p>
      <fieldset disabled={disabled || !!confirmed}>
        <legend>Vos hypothèses</legend>
        <div className="truth-grid">{view.players.filter(p => p.id !== playerId).map(p => <div className="truth-choice" key={p.id}>
          <h3>{p.displayName}</h3>
          <label htmlFor={`truth-army-${p.id}`}>Armée supposée</label>
          <select id={`truth-army-${p.id}`} value={draft.choices[p.id]?.armyId ?? ""} onChange={e => { draft.set(p.id, "armyId", e.target.value); refresh(); }}>
            <option value="">Choisir une armée</option>{truthArmies.map(a => <option key={a} value={a}>{armyLabel(a)}</option>)}
          </select>
          <label htmlFor={`truth-role-${p.id}`}>Rôle supposé</label>
          <select id={`truth-role-${p.id}`} value={draft.choices[p.id]?.roleId ?? ""} onChange={e => { draft.set(p.id, "roleId", e.target.value); refresh(); }}>
            <option value="">Choisir un rôle</option>{truthRoles.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
          </select>
        </div>)}</div>
      </fieldset>
      {confirmed ? <TruthConfirmation view={view} command={confirmed} disabled={disabled} pending={pending}
        onConfirm={() => { const c = draft.confirmedCommand(view, playerId); if (c && !disabled) { draft.cancel(); refresh(); onSubmit(c); } }}
        onEdit={() => { draft.cancel(); refresh(); }} />
        : <div className="actions"><button type="button" disabled={disabled || !command} onClick={() => { draft.review(view, playerId); refresh(); }}>{pending ? "Envoi en cours…" : "Vérifier mes huit réponses"}</button></div>}
    </>}
  </section>;
}

export function TruthConfirmation({view, command, disabled, pending, onConfirm, onEdit}: {
  view: GameView; command: Extract<ClientCommand, {type:"SUBMIT_TRUTH"}>; disabled: boolean; pending: boolean; onConfirm: () => void; onEdit: () => void;
}) {
  return <div role="group" aria-label="Confirmation de l’Instant de Vérité">
    <h3>Récapitulatif de vos hypothèses</h3>
    <ul>{command.payload.guesses.map(g => <li key={g.targetPlayerId}>{view.players.find(p => p.id === g.targetPlayerId)?.displayName ?? g.targetPlayerId} : {armyLabel(g.armyId)} / {roleLabel(g.roleId)}</li>)}</ul>
    <p>Après acceptation par le serveur, ces huit réponses seront définitivement verrouillées.</p>
    <div className="actions">
      <button type="button" disabled={disabled} onClick={onConfirm}>Confirmer et verrouiller mes réponses</button>
      <button type="button" className="secondary" disabled={pending} onClick={onEdit}>Modifier mes choix</button>
    </div>
  </div>;
}
