import React from "react";
import type {GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {armyLabel,roleLabel} from "./labels";

const coins=(n:number)=>`${Math.abs(n)} pièce${Math.abs(n)>1?"s":""}`;
const moved=(n:number|null)=>n===null?"":n>0?`Vous avez gagné ${coins(n)}.`:n<0?`Vous avez perdu ${coins(n)}.`:"Au total, vos pièces n’ont pas changé.";
const OUTCOME={WIN:"Victoire",LOSS:"Défaite",DRAW:"Égalité"} as const;

function RoundResult({view,result}:{view:GameView;result:OwnRoundResultView}){
 const name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??id;
 const a=result.accusation;
 const guess=a?[a.armyId&&`armée ${armyLabel(a.armyId)}`,a.roleId&&`rôle ${roleLabel(a.roleId)}`].filter(Boolean).join(" et "):"";
 return <>
  <h3>Combats</h3>
  {result.combats===null?<p className="muted">Les résultats de cette manche n’ont pas été enregistrés.</p>:<>
   {result.combats.length>0&&<ul className="round-results-list">{result.combats.map((c,i)=><li key={i}>
    <strong className={`outcome-${c.result.toLowerCase()}`}>{OUTCOME[c.result]}</strong>
    <span>{c.side==="ATTACKER"?`Vous avez attaqué ${name(c.opponentId)}.`:`${name(c.opponentId)} vous a attaqué.`}</span>
   </li>)}</ul>}
   {result.cancelledAttackTargetId&&<p>Votre attaque contre {name(result.cancelledAttackTargetId)} a été annulée par le Stratège.</p>}
   {result.combats.length>0?<p>{moved(result.combatCoins)}</p>:!result.cancelledAttackTargetId&&<p className="muted">Vous n’avez participé à aucun combat.</p>}
  </>}
  <h3>Votre accusation</h3>
  {a?<><ul className="round-results-list"><li>
    <strong className={a.success?"outcome-win":"outcome-loss"}>{a.success?"Juste":"Fausse"}</strong>
    <span>{name(a.targetPlayerId)} : {guess}.</span>
   </li></ul>
   {!a.success&&a.accusationType==="BOTH"&&<p>Au moins une des deux réponses est fausse.</p>}
   <p>{moved(a.coins)}</p></>
   :<p className="muted">Vous n’avez accusé personne.</p>}
 </>;
}

/** Results recorded by the server for this player only; nothing is deduced here. */
export function RoundResultsPanel({view}:{view:GameView}){
 const results=view.own?.roundResults;
 if(!results?.length)return null;
 const last=results[results.length-1]!,before=results.slice(0,-1).reverse();
 return <section className="round-results" aria-labelledby="round-results-heading">
  <h2 id="round-results-heading" tabIndex={-1}>Vos résultats de la manche {last.round}</h2>
  <RoundResult view={view} result={last}/>
  {before.length>0&&<details><summary>Manches précédentes</summary>{before.map(r=><section key={r.round} aria-label={`Manche ${r.round}`}>
   <p className="round-results-round">Manche {r.round}</p><RoundResult view={view} result={r}/>
  </section>)}</details>}
 </section>;
}
/** Read first when a new round (or the final guess) opens, then lower on the page. */
export const roundResultsFirst=(view:GameView)=>view.phase==="PREPARATION"||view.phase==="TRUTH_PHASE";
