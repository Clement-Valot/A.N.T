import React, { useContext, useState } from "react";
import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { armyLabel, roleLabel } from "./labels";
import { boardArmy, knownAbout, WorldContext } from "./world";
import { Choices } from "./Choices";
import { PlayerBadge } from "./PlayerBadge";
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
  const rivals = view.players.filter(p => p.id !== playerId), [step, setStep] = useState(0), rival = rivals[step] ?? rivals[0]!;
  const choice = draft.choices[rival.id], done = (id: string) => !!draft.choices[id]?.armyId && !!draft.choices[id]?.roleId;
  /** The next one still to fill in, coming back to the start when needed. */
  const following = (from: number) => { for (let i = 1; i < rivals.length; i++) { const at = (from + i) % rivals.length; if (!done(rivals[at]!.id)) return at; } return (from + 1) % rivals.length; };
  /** The answer that completes a player brings the next one: with the army already known, one tap each. */
  const answer = (field: "armyId" | "roleId", value: string) => { const before = done(rival.id); draft.set(rival.id, field, value); if (!before && done(rival.id) && !rivals.every(p => done(p.id))) setStep(following(step)); refresh(); };
  const known = knownAbout(view, rival.id), mine = board[rival.id]?.armies ?? [];
  const spied = [known.army !== undefined && `armée ${armyLabel(String(known.army))}`, known.role !== undefined && `rôle ${roleLabel(String(known.role))}`].filter(Boolean).join(", ");
  const hint = spied ? `Votre espionnage dit : ${spied}. Il peut être faux.` : mine.length === 2 ? `Sur votre carte, vous hésitez : ${mine.map(armyLabel).join(" ou ")}.` : mine.length ? "Armée reprise de votre carte." : "Vous n’avez rien noté sur ce joueur.";
  return <section className="truth-panel" aria-labelledby="truth-heading" aria-busy={pending}>
    <h2 id="truth-heading" className="sr-only" tabIndex={-1}>Instant de Vérité</h2>
    {error && <p role="alert" className="military-error">{error}</p>}
    {view.truth?.submitted ? <div role="status"><h3>Réponse verrouillée</h3><p>Votre réponse a été enregistrée. En attente des autres joueurs.</p></div> : <>
      {confirmed ? <div className="truth-review"><TruthConfirmation view={view} command={confirmed} disabled={disabled} pending={pending}
        onConfirm={() => { const c = draft.confirmedCommand(view, playerId); if (c && !disabled) { draft.cancel(); refresh(); onSubmit(c); } }}
        onEdit={target => { draft.cancel(); if (target) setStep(rivals.findIndex(p => p.id === target)); refresh(); }} /></div>
      : <>
        <ol className="truth-steps">{rivals.map((p, i) => <li key={p.id}><button type="button" className={done(p.id) ? "truth-done" : ""} aria-current={i === step ? "step" : undefined} aria-label={`${p.displayName}, ${done(p.id) ? "rempli" : "à remplir"}`} disabled={disabled} onClick={() => setStep(i)}>{done(p.id) ? "✓" : i + 1}</button></li>)}</ol>
        <article className="truth-rival" key={rival.id}>
          <PlayerBadge armies={truthArmies.filter(a => a === choice?.armyId)} />
          <div><h3 tabIndex={-1}>{rival.displayName}</h3><p className="muted">{hint}</p></div>
        </article>
        <fieldset className="plain" disabled={disabled}>
          <legend className="sr-only">Votre hypothèse sur {rival.displayName}</legend>
          <p className="choice-title" id="truth-army-title">Son armée</p>
          <Choices name={`truth-army-${rival.id}`} labelledBy="truth-army-title" value={choice?.armyId ?? ""} options={truthArmies.map(a => [a, armyLabel(a)])} onChange={v => answer("armyId", v)} />
          <p className="choice-title" id="truth-role-title">Son rôle</p>
          <Choices name={`truth-role-${rival.id}`} labelledBy="truth-role-title" value={choice?.roleId ?? ""} options={truthRoles.map(r => [r, roleLabel(r)])} onChange={v => answer("roleId", v)} />
        </fieldset>
        <div className="action-bar action-bar-own"><p className="stake">{view.rebalanced?"Seules vos bonnes réponses comptent, jusqu’à 5 PM. Une erreur ne coûte rien.":"Bonne réponse : +1. Erreur ou oubli : −1."}</p><div className="actions">
          <button type="button" className="secondary" disabled={disabled || step === 0} onClick={() => setStep(step - 1)}>Précédent</button>
          {command ? <button type="button" disabled={disabled} onClick={() => { draft.review(view, playerId); refresh(); }}>{pending ? "Envoi en cours…" : "Vérifier mes huit réponses"}</button>
            : <button type="button" disabled={disabled} onClick={() => setStep(following(step))}>Suivant</button>}
        </div></div>
      </>}
    </>}
  </section>;
}

export function TruthConfirmation({view, command, disabled, pending, onConfirm, onEdit}: {
  view: GameView; command: Extract<ClientCommand, {type:"SUBMIT_TRUTH"}>; disabled: boolean; pending: boolean; onConfirm: () => void; onEdit: (targetPlayerId?: string) => void;
}) {
  return <div role="group" aria-label="Confirmation de l’Instant de Vérité">
    <h3>Récapitulatif de vos hypothèses</h3>
    <ul className="truth-list">{command.payload.guesses.map(g => { const name = view.players.find(p => p.id === g.targetPlayerId)?.displayName ?? g.targetPlayerId; return <li key={g.targetPlayerId}><span>{name} : {armyLabel(g.armyId)} / {roleLabel(g.roleId)}</span><button type="button" className="secondary" disabled={pending} aria-label={`Changer ${name}`} onClick={() => onEdit(g.targetPlayerId)}>Changer</button></li>; })}</ul>
    <p>Ces huit réponses seront définitives.</p>
    <div className="actions">
      <button type="button" disabled={disabled} onClick={onConfirm}>Confirmer et verrouiller mes réponses</button>
      <button type="button" className="secondary" disabled={pending} onClick={() => onEdit()}>Modifier mes choix</button>
    </div>
  </div>;
}
