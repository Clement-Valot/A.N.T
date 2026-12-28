import React, { useEffect, useState } from "react";
import type { ArmyId, GameView, RoleId } from "../../../packages/protocol/src/index";
import { ARMIES } from "../../../packages/game-data/src/index";
import { accusationRoles, type WindowCommand } from "./accusation";
import {armyLabel,roleLabel} from "./labels";
import {strategistInterventionPresent} from "./specialized-panels";

const typeLabel={ARMY:"Armée",ROLE:"Rôle",BOTH:"Armée et rôle"} as const;

export function DecisionConfirmation({ summary, disabled, onConfirm, onCancel }: {
  summary: string; disabled: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return <div className="decision-confirmation" role="group" aria-label="Confirmation de décision">
    <p>{summary}</p><p>Cette décision sera définitive après acceptation par le serveur.</p>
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
  const [confirmation,setConfirmation]=useState<{command:WindowCommand;summary:string;version:number}|null>(null);
  useEffect(()=>{setConfirmation(null);},[view.gameVersion,view.phase,playerId,pending,connected]);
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
  const propose=(command:WindowCommand,summary:string)=>{
    if(!disabled&&canSend(command))setConfirmation({command,summary,version:view.gameVersion});
  };
  const guess=accusation?.accusation;
  return <section className="accusation-panel" aria-labelledby="accusation-heading" aria-busy={pending}>
    <h2 id="accusation-heading">Fenêtre d’accusation</h2>
    {error&&<p className="decision-error" role="alert">{error}</p>}
    {pending&&<p role="status">Décision en cours d’envoi…</p>}
    <section aria-labelledby="own-accusation-heading">
      <h3 id="own-accusation-heading" tabIndex={-1}>Votre accusation</h3>
      {accusation?.submitted?<div className="decision-summary" role="status">
        <p>Décision verrouillée : {accusation.decision==="PASS"?"passage":accusation.decision==="ACCUSE"?"accusation":"décision enregistrée"}.</p>
        {guess&&<p>Cible : {name(guess.targetPlayerId)} · Type : {typeLabel[guess.accusationType]}
          {guess.armyId&&` · Armée supposée : ${armyLabel(guess.armyId)}`}{guess.roleId&&` · Rôle supposé : ${roleLabel(guess.roleId)}`}</p>}
        {accusation.decision==="ACCUSE"&&!guess&&<p>Détail indisponible dans la vue reçue.</p>}
      </div>:accusation?<>
        <fieldset disabled={choosing}>
          <legend>Hypothèse privée</legend>
          <label htmlFor="accusation-target">Joueur ciblé</label>
          <select id="accusation-target" value={target} onChange={e=>setTarget(e.target.value)}>
            <option value="">Choisir un autre joueur</option>
            {view.players.filter(p=>p.id!==playerId).map(p=><option key={p.id} value={p.id}>{p.displayName}</option>)}
          </select>
          <label htmlFor="accusation-type">Type d’accusation</label>
          <select id="accusation-type" value={type} onChange={e=>{setType(e.target.value as typeof type);setArmy("");setRole("");}}>
            <option value="ARMY">Armée</option><option value="ROLE">Rôle</option><option value="BOTH">Armée et rôle</option>
          </select>
          {type!=="ROLE"&&<><label htmlFor="accusation-army">Armée supposée</label>
            <select id="accusation-army" value={army} onChange={e=>setArmy(e.target.value as ArmyId)}>
              <option value="">Choisir une armée</option>{ARMIES.map(a=><option key={a} value={a}>{armyLabel(a)}</option>)}
            </select></>}
          {type!=="ARMY"&&<><label htmlFor="accusation-role">Rôle supposé</label>
            <select id="accusation-role" value={role} onChange={e=>setRole(e.target.value as RoleId)}>
              <option value="">Choisir un rôle</option>{accusationRoles.map(r=><option key={r} value={r}>{roleLabel(r)}</option>)}
            </select></>}
          <p>Le serveur vérifie les pièces nécessaires à la pénalité et les accusations déjà utilisées.</p>
          <div className="actions">
            <button type="button" disabled={!canSend(submit)} onClick={()=>propose(submit,`Accuser ${name(target)} : ${typeLabel[type]}${type!=="ROLE"?` · ${armyLabel(army)}`:""}${type!=="ARMY"?` · ${roleLabel(role)}`:""} ?`)}>Vérifier mon accusation</button>
            <button type="button" className="secondary" disabled={!canSend(pass)} onClick={()=>propose(pass,"Passer votre accusation pour cette manche ?")}>Passer mon accusation</button>
          </div>
        </fieldset>
      </>:<p>État d’accusation indisponible. Attendez une vue serveur à jour.</p>}
    </section>
    {strategistInterventionPresent(view)&&<section className="strategist-panel" aria-labelledby="strategist-heading">
      <h3 id="strategist-heading" tabIndex={-1}>Intervention du Stratège</h3>
      {strategist?<>
        <p>Charges restantes : {strategist.chargesRemaining}</p>
        {strategist.respondedThisRound?<div className="decision-summary" role="status">
          <p>Réponse verrouillée : {strategist.decision==="INTERVENE"?"intervention":"passage"}.</p>
          {strategist.cancelledAttackPlayerId&&<p>Attaque annulée : {name(strategist.cancelledAttackPlayerId)}</p>}
        </div>:<fieldset disabled={choosing}>
          <legend>Votre réponse privée</legend>
          {strategist.chargesRemaining<=0?<p>Aucune charge disponible. Votre intervention n’est pas requise pour terminer la fenêtre.</p>
            :strategist.eligibleAttacks===undefined?<p>Liste des attaques indisponible dans la vue serveur.</p>
            :!strategist.eligibleAttacks.length?<p>Aucune attaque révélée admissible. Vous pouvez passer votre intervention.</p>
            :<><label htmlFor="strategist-attack">Attaque révélée à annuler</label>
              <select id="strategist-attack" value={attacker} onChange={e=>setAttacker(e.target.value)}>
                <option value="">Choisir une attaque</option>
                {strategist.eligibleAttacks.map(a=><option key={a.attackerId} value={a.attackerId}>{name(a.attackerId)} → {name(a.targetPlayerId)}</option>)}
              </select></>}
          <div className="actions">
            <button type="button" disabled={!canSend(intervene)} onClick={()=>propose(intervene,`Annuler l’attaque de ${name(attacker)} et utiliser une charge ?`)}>Vérifier mon intervention</button>
            <button type="button" className="secondary" disabled={!canSend(strategistPass)} onClick={()=>propose(strategistPass,"Passer votre intervention pour cette manche ?")}>Passer mon intervention</button>
          </div>
        </fieldset>}
      </>:<p>État d’intervention indisponible. Attendez une vue serveur à jour.</p>}
    </section>}
    {confirmation&&<DecisionConfirmation summary={confirmation.summary}
      disabled={disabled||confirmation.version!==view.gameVersion||!canSend(confirmation.command)}
      onCancel={()=>setConfirmation(null)} onConfirm={()=>{
        if(!disabled&&confirmation.version===view.gameVersion&&canSend(confirmation.command)) {
          setConfirmation(null);onSubmit(confirmation.command);
        }
      }}/>}
  </section>;
}
