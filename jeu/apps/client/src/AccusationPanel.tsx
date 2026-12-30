import {decisionKey} from "./decision-key";
import React, { useContext, useEffect, useState } from "react";
import type { ArmyId, GameView, RoleId } from "../../../packages/protocol/src/index";
import { ARMIES } from "../../../packages/game-data/src/index";
import { accusationRoles, type WindowCommand } from "./accusation";
import {armyLabel,roleLabel} from "./labels";
import {strategistInterventionPresent} from "./specialized-panels";
import {Choices} from "./Choices";
import {boardArmy,WorldContext} from "./world";
import {TargetButton} from "./TargetPicker";

const typeLabel={ARMY:"Armée",ROLE:"Rôle",BOTH:"Armée et rôle"} as const;

export function DecisionConfirmation({ summary, disabled, onConfirm, onCancel }: {
  summary: string; disabled: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return <div className="decision-confirmation" role="group" aria-label="Confirmation de décision">
    <p>{summary}</p><p>Ce choix sera définitif.</p>
    <div className="actions">
      <button type="button" disabled={disabled} onClick={onConfirm}>Confirmer et verrouiller</button>
      <button type="button" className="secondary" disabled={disabled} onClick={onCancel}>Revenir au choix</button>
    </div>
  </div>;
}

export function AccusationPanel({view,playerId,connected,pending,error,canSend,onSubmit}: {
  view:GameView; playerId:string; connected:boolean; pending:boolean; error:string;
  canSend:(command:WindowCommand)=>boolean; onSubmit:(command:WindowCommand)=>void;
}) {
  const [target,setTarget]=useState("");
  const [type,setType]=useState<"ARMY"|"ROLE"|"BOTH">("ARMY");
  const [army,setArmy]=useState<ArmyId|"">("");
  const [role,setRole]=useState<RoleId|"">("");
  const [attacker,setAttacker]=useState("");
  const [confirmation,setConfirmation]=useState<{command:WindowCommand;summary:string;key:string}|null>(null);
  const key=decisionKey(view);
  useEffect(()=>{setConfirmation(null);},[key,playerId,pending,connected]);
  // The place given on my map is a first suggestion; the player can still change it.
  const {board}=useContext(WorldContext),aim=(id:string)=>{setTarget(id);setArmy(boardArmy(board,id));};
  if(view.phase!=="ACCUSATION_WINDOW")return null;
  const name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??id;
  const own=view.own;
  const accusation=own?.accusation;
  const strategist=own?.roleId==="STRATEGIST"?own.strategistIntervention:undefined;
  const disabled=!connected||pending;
  const choosing=disabled||!!confirmation;
  const pass:WindowCommand={type:"PASS_ACCUSATION",payload:{}};
  const strategistPass:WindowCommand={type:"STRATEGIST_PASS",payload:{}};
  const intervene:WindowCommand={type:"STRATEGIST_INTERVENE",payload:{attackerId:attacker}};
  const submit:WindowCommand={type:"SUBMIT_ACCUSATION",payload:{targetPlayerId:target,accusationType:type,
    ...(type!=="ROLE"&&army?{armyId:army}:{}),...(type!=="ARMY"&&role?{roleId:role}:{})}};
  /** Everyday choices leave at the first press; only the cancellation, usable once in the game, asks twice. */
  const send=(command:WindowCommand)=>{if(!disabled&&canSend(command))onSubmit(command);};
  const propose=(command:WindowCommand,summary:string)=>{
    if(!disabled&&canSend(command))setConfirmation({command,summary,key});
  };
  const guess=accusation?.accusation;
  return <section className="accusation-panel" aria-labelledby="accusation-heading" aria-busy={pending}>
    <h2 id="accusation-heading" className="sr-only">{view.withoutAccusations?"Intervention du Stratège":"Accusation"}</h2>
    {error&&<p className="decision-error" role="alert">{error}</p>}
    {pending&&<p role="status">Décision en cours d’envoi…</p>}
    {!view.withoutAccusations&&<section aria-labelledby="own-accusation-heading">
      <h3 id="own-accusation-heading" className="sr-only" tabIndex={-1}>Votre accusation</h3>
      {accusation?.submitted?<div className="decision-summary" role="status">
        <p>Décision verrouillée : {accusation.decision==="PASS"?"passage":accusation.decision==="ACCUSE"?"accusation":"décision enregistrée"}.</p>
        {guess&&<p>Cible : {name(guess.targetPlayerId)} · Type : {typeLabel[guess.accusationType]}
          {guess.armyId&&` · Armée supposée : ${armyLabel(guess.armyId)}`}{guess.roleId&&` · Rôle supposé : ${roleLabel(guess.roleId)}`}</p>}
        {accusation.decision==="ACCUSE"&&!guess&&<p>Détail indisponible dans la vue reçue.</p>}
      </div>:accusation?<>
        <fieldset disabled={choosing} className="plain">
          <legend className="sr-only">Votre accusation</legend>
          <div className={`target-line${target?" target-chosen":""}`}><p className="choice-title" role="status">{target?`Vous visez ${name(target)}`:"Qui accusez-vous ?"}</p><TargetButton title="Accuser" pick={{target,onPick:aim}} disabled={choosing}/></div>
          <p className="choice-title" id="accusation-type-title">Que voulez-vous deviner ?</p>
          <Choices name="accusation-type" labelledBy="accusation-type-title" value={type} options={[["ARMY","Son armée"],["ROLE","Son rôle"],["BOTH","Les deux"]]} onChange={v=>{setType(v as typeof type);setArmy(boardArmy(board,target));setRole("");}}/>
          <p className="stake">{type==="BOTH"?"Juste : +2 pièces. Une erreur : −2 pièces.":"Juste : +1 pièce. Faux : −1 pièce."}</p>
          {target&&type!=="ROLE"&&<><p className="choice-title" id="accusation-army-title">Armée supposée</p>
            <Choices name="accusation-army" labelledBy="accusation-army-title" value={army} options={ARMIES.map(a=>[a,armyLabel(a)])} onChange={v=>setArmy(v as ArmyId)}/></>}
          {target&&type!=="ARMY"&&<><p className="choice-title" id="accusation-role-title">Rôle supposé</p>
            <Choices name="accusation-role" labelledBy="accusation-role-title" value={role} options={accusationRoles.map(r=>[r,roleLabel(r)])} onChange={v=>setRole(v as RoleId)}/></>}
          {!confirmation&&<div className="action-bar action-bar-own">
          <div className="actions">
            <button type="button" disabled={!canSend(submit)} onClick={()=>send(submit)}>Valider mon accusation</button>
            <button type="button" className="secondary" disabled={!canSend(pass)} onClick={()=>send(pass)}>Passer mon accusation</button>
          </div></div>}
        </fieldset>
      </>:<p>Accusation indisponible pour le moment.</p>}
    </section>}
    {strategistInterventionPresent(view)&&<section className="strategist-panel" aria-labelledby="strategist-heading">
      <h3 id="strategist-heading" tabIndex={-1}>Intervention du Stratège</h3>
      {strategist?<>
        <p>Annulez une attaque, une seule fois dans la partie.</p>
        {strategist.respondedThisRound?<div className="decision-summary" role="status">
          <p>Réponse verrouillée : {strategist.decision==="INTERVENE"?"intervention":"passage"}.</p>
          {strategist.cancelledAttackPlayerId&&<p>Attaque annulée : {name(strategist.cancelledAttackPlayerId)}</p>}
        </div>:<fieldset disabled={choosing}>
          <legend>Votre réponse privée</legend>
          {strategist.chargesRemaining<=0?<p>Vous avez déjà utilisé votre intervention.</p>
            :strategist.eligibleAttacks===undefined?<p>Liste des attaques indisponible dans la vue serveur.</p>
            :!strategist.eligibleAttacks.length?<p>Aucune attaque révélée admissible. Vous pouvez passer votre intervention.</p>
            :<><p className="choice-title" id="strategist-attack-title">Quelle attaque annuler ?</p>
              <Choices name="strategist-attack" labelledBy="strategist-attack-title" value={attacker} options={strategist.eligibleAttacks.map(a=>[a.attackerId,`${name(a.attackerId)} attaque ${name(a.targetPlayerId)}`] as const)} onChange={setAttacker}/></>}
          <div className="actions">
            <button type="button" disabled={!canSend(intervene)} onClick={()=>propose(intervene,`Annuler l’attaque de ${name(attacker)} et utiliser votre unique intervention ?`)}>Vérifier mon intervention</button>
            <button type="button" className="secondary" disabled={!canSend(strategistPass)} onClick={()=>send(strategistPass)}>Passer mon intervention</button>
          </div>
        </fieldset>}
      </>:<p>État d’intervention indisponible. Attendez une vue serveur à jour.</p>}
    </section>}
    {confirmation&&<div className="action-bar action-bar-own"><DecisionConfirmation summary={confirmation.summary}
      disabled={disabled||confirmation.key!==key||!canSend(confirmation.command)}
      onCancel={()=>setConfirmation(null)} onConfirm={()=>{
        if(!disabled&&confirmation.key===key&&canSend(confirmation.command)) {
          setConfirmation(null);onSubmit(confirmation.command);
        }
      }}/></div>}
  </section>;
}
