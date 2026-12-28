import {decisionKey} from "./decision-key";
import React, { useEffect, useState } from "react";
import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import { militaryChoices, militaryCommand, soldierAttackCommand, targetedMilitary, type MilitaryChoice } from "./military";

export function MilitaryPanel({ view, playerId, canProgram, pending, error, onSubmit }: {
  view: GameView; playerId: string; canProgram: boolean; pending: boolean;
  error: string; onSubmit: (command: ClientCommand) => void;
}) {
  const [action, setAction] = useState<MilitaryChoice>("INTEL_ARMY");
  const [target, setTarget] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [boost,setBoost]=useState(false);
  useEffect(()=>{setBoost(false);},[view.gameId,view.round,playerId]);
  const key=decisionKey(view);
  useEffect(()=>{setConfirming(false);},[key,view.gameId, playerId, pending]);
  if (view.phase !== "MILITARY_PROGRAMMING") return null;
  const military = view.own?.military;
  const command = boost&&action==="ATTACK"?soldierAttackCommand(view,playerId,target):militaryCommand(view, playerId, action, target);
  const targetName = (id: string) => view.players.find(player => player.id === id)?.displayName ?? id;
  const disabled = !canProgram || pending || !!military?.locked;

  return (
    <section className="military-panel" aria-labelledby="military-heading" aria-busy={pending}>
      <h2 id="military-heading" tabIndex={-1}>Programmation militaire</h2>
      {view.own?.roleId==="SOLDIER"&&<p>Attaque renforcée : charges restantes {view.own.soldierAttack?.chargesRemaining??"indisponibles"}. Une utilisation par partie, +2 Force sur cette attaque ; coût normal de 1 énergie.</p>}
      {error && <p className="military-error" role="alert">{error}</p>}
      {military?.locked ? (
        <div className="military-summary" role="status">
          <h3>Action verrouillée</h3>
          {military.action ? <>
            <p>Action : <strong>{military.action.type}</strong></p>
            {military.action.targetPlayerId && <p>Cible : {targetName(military.action.targetPlayerId)}</p>}
            <p>Coût : {military.action.energyCost} énergie(s)</p>
            <p>Statut : {military.action.status}</p>
          </> : <p>En attente du détail de votre action par le serveur.</p>}
          {view.own?.roleId==="SOLDIER"&&(view.own.soldierAttack?.boostUsedThisRound===true?<p>Attaque renforcée programmée : +2 Force à cette attaque, résolution par le serveur.</p>:view.own.soldierAttack?.boostUsedThisRound==null?<p>État du renforcement indisponible.</p>:null)}
          <p>En attente de la fin des programmations.</p>
        </div>
      ) : <>
        <p>Choisissez une action. Après confirmation et acceptation par le serveur, elle sera définitive pour cette manche.</p>
        <fieldset disabled={disabled || confirming}>
          <legend>Votre action</legend>
          <label htmlFor="military-action">Action militaire</label>
          <select id="military-action" value={action} onChange={event => { setAction(event.target.value as MilitaryChoice); setTarget("");setBoost(false); }}>
            {Object.entries(militaryChoices).map(([type, choice]) => <option key={type} value={type}>{choice.label} ({type}) — {choice.cost} énergie(s)</option>)}
          </select>
          {action==="ATTACK"&&view.own?.roleId==="SOLDIER"&&view.own.soldierAttack?.canProgram&&<label htmlFor="soldier-boost"><input id="soldier-boost" type="checkbox" checked={boost} onChange={event=>setBoost(event.target.checked)}/> Utiliser mon attaque renforcée (+2 Force, une charge)</label>}
          {targetedMilitary(action) && <>
            <label htmlFor="military-target">Joueur ciblé</label>
            <select id="military-target" value={target} onChange={event => setTarget(event.target.value)}>
              <option value="">Choisir un autre joueur</option>
              {view.players.filter(player => player.id !== playerId).map(player => <option key={player.id} value={player.id}>{player.displayName}</option>)}
            </select>
          </>}
          <p>Coût : {militaryChoices[action].cost} énergie(s). Le serveur vérifie votre énergie disponible. L'énergie est engagée à la programmation et débitée à la révélation.</p>
          <p>Votre décision reste secrète jusqu'au moment autorisé. En attente des décisions des joueurs ; aucun délai local n'est calculé.</p>
        </fieldset>
        {confirming ? <div className="military-confirmation" role="group" aria-label="Confirmation de programmation">
          <p>Confirmer {action}{targetedMilitary(action) ? ` sur ${targetName(target)}` : " sans cible"} pour {militaryChoices[action].cost} énergie(s) ?</p>
          <p>Cette action ne pourra plus être modifiée après acceptation.</p>
          {boost&&action==="ATTACK"&&<p>Consommer la charge d’attaque renforcée pour cette cible, sans coût d’énergie supplémentaire ?</p>}
          <div className="actions">
            <button type="button" disabled={disabled || !command} onClick={() => { if (command && !disabled) { setConfirming(false); onSubmit(command); } }}>Confirmer et verrouiller</button>
            <button type="button" className="secondary" disabled={pending} onClick={() => setConfirming(false)}>Revenir au choix</button>
          </div>
        </div> : <div className="actions">
          <button type="button" disabled={disabled || !command} onClick={() => setConfirming(true)}>{pending ? "Programmation en cours…" : "Vérifier mon action"}</button>
        </div>}
      </>}
    </section>
  );
}
