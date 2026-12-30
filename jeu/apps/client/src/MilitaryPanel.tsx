import {decisionKey} from "./decision-key";
import React, { useEffect, useState } from "react";
import type { ClientCommand, GameView } from "../../../packages/protocol/src/index";
import {TargetButton} from "./TargetPicker";
import {Icon} from "./art";
import { militaryChoices, militaryCommand, militaryEffects, militaryLabel, soldierAttackCommand, targetedMilitary, type MilitaryChoice } from "./military";

export function MilitaryPanel({ view, playerId, canProgram, pending, error, onSubmit }: {
  view: GameView; playerId: string; canProgram: boolean; pending: boolean;
  error: string; onSubmit: (command: ClientCommand) => void;
}) {
  const [action, setAction] = useState<MilitaryChoice>("ATTACK");
  const [target, setTarget] = useState("");
  // Each tap on an operation that needs a target opens the list of players.
  const [ask,setAsk]=useState(0);
  // Only the boosted attack, usable once in the game, asks twice.
  const [confirming, setConfirming] = useState(false);
  const [boost,setBoost]=useState(false);
  useEffect(()=>{setBoost(false);},[view.gameId,view.round,playerId]);
  const key=decisionKey(view);
  useEffect(()=>{setConfirming(false);},[key,view.gameId, playerId, pending]);
  const programming=view.phase==="MILITARY_PROGRAMMING";
  if (!programming) return null;
  const military = view.own?.military;
  const command = boost&&action==="ATTACK"?soldierAttackCommand(view,playerId,target):militaryCommand(view, playerId, action, target);
  const boosted=boost&&action==="ATTACK";
  const send=()=>{if(command&&canProgram&&!pending&&!view.own?.military?.locked){setConfirming(false);onSubmit(command);}};
  const targetName = (id: string) => view.players.find(player => player.id === id)?.displayName ?? id;
  const disabled = !canProgram || pending || !!military?.locked;

  const energy=view.own?.resources?.energy;
  const price=(cost:number)=>cost===0?"Gratuit":`${cost} énergie${cost>1?"s":""}`;
  const summary=(type:string,targetId?:string)=>`${militaryLabel(type)}${targetId?` sur ${targetName(targetId)}`:""}`;

  return (
    <section className="military-panel" aria-labelledby="military-heading" aria-busy={pending}>
      <h2 id="military-heading" className="sr-only" tabIndex={-1}>Programmation militaire</h2>
      {error && <p className="military-error" role="alert">{error}</p>}
      {military?.locked ? (
        <div className="military-summary" role="status">
          <h3>Action verrouillée</h3>
          {military.action ? <p><strong>{summary(military.action.type,military.action.targetPlayerId)}</strong> · {price(military.action.energyCost)}{view.own?.soldierAttack?.boostUsedThisRound===true?" · attaque renforcée, +2 Force":""}</p>
            : <p>Le détail de votre action n’est pas encore arrivé.</p>}
          <p className="muted">En attente des autres joueurs.</p>
        </div>
      ) : <>
        <fieldset disabled={disabled || confirming} className="plain">
          <legend>Votre action</legend>
          <div className="action-tiles">
            {(Object.entries(militaryChoices) as [MilitaryChoice,{label:string;cost:number}][]).map(([type,choice])=>{
              const short=typeof energy==="number"&&choice.cost>energy;
              return <label key={type} className={`action-tile action-tile-ops${action===type?" action-tile-on":""}${short?" action-tile-short":""}`}>
                <input type="radio" name="military-action" value={type} checked={action===type} onChange={()=>{setAction(type);if(!targetedMilitary(type))setTarget("");setBoost(false);}} onClick={()=>{if(targetedMilitary(type)&&!disabled)setAsk(n=>n+1);}}/>
                <Icon name={type.startsWith("INTEL_")?"INTEL":type}/><strong>{choice.label}</strong><span className="action-cost">{price(choice.cost)}</span>
                <span className="action-effect sr-only">{militaryEffects[type]}</span>{short&&<span className="market-missing">Énergie insuffisante</span>}
              </label>;})}
          </div>
          <p className="choice-effect" aria-hidden="true">{militaryEffects[action]}</p>
        </fieldset>
        {action==="ATTACK"&&view.own?.roleId==="SOLDIER"&&view.own.soldierAttack?.canProgram&&<label className="boost" htmlFor="soldier-boost"><input id="soldier-boost" type="checkbox" checked={boost} disabled={disabled||confirming} onChange={event=>setBoost(event.target.checked)}/> Utiliser mon attaque renforcée : +2 Force, une seule fois dans la partie</label>}
        <div className="action-bar action-bar-own">
          {confirming ? <div role="group" aria-label="Confirmation de programmation">
            <p><strong>{summary(action,targetedMilitary(action)?target:undefined)}</strong> pour {price(militaryChoices[action].cost).toLowerCase()}, avec l’attaque renforcée. Vous ne pourrez plus l’utiliser ensuite.</p>
            <div className="actions">
              <button type="button" disabled={disabled || !command} onClick={send}>Confirmer l’attaque renforcée</button>
              <button type="button" className="secondary" disabled={pending} onClick={() => setConfirming(false)}>Revenir au choix</button>
            </div>
          </div> : <>
            <p>{targetedMilitary(action)&&!target?`${militaryLabel(action)} : choisissez votre cible.`:<><strong>{summary(action,targetedMilitary(action)?target:undefined)}</strong> · {price(militaryChoices[action].cost)}</>}</p>
            <div className="actions">{targetedMilitary(action)&&<TargetButton title={militaryLabel(action)} pick={{target,onPick:setTarget}} disabled={disabled} ask={ask}/>}<button type="button" disabled={disabled || !command} onClick={boosted?() => setConfirming(true):send}>{pending ? "Envoi en cours…" : "Valider mon action"}</button></div>
          </>}
        </div>
      </>}
    </section>
  );
}
