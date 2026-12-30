import React from "react";
import type {GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {RoundStory} from "./RoundStory";

const coins=(n:number)=>`${Math.abs(n)} pièce${Math.abs(n)>1?"s":""}`;
const moved=(n:number|null)=>n===null?"":n>0?`Vous avez gagné ${coins(n)}.`:n<0?`Vous avez perdu ${coins(n)}.`:"Au total, vos pièces n’ont pas changé.";

function RoundResult({view,result}:{view:GameView;result:OwnRoundResultView}){
 const a=result.accusation;
 return <>
  {result.combats===null&&<p className="muted">Les résultats de cette manche n’ont pas été enregistrés.</p>}
  <RoundStory view={view} result={result}/>
  {result.combats?.length===0&&!result.cancelledAttackTargetId&&<p className="muted">Vous n’avez participé à aucun combat.</p>}
  {!!result.combats?.length&&<p>{moved(result.combatCoins)}{result.combatPM?` Votre attaque gagnée rapporte ${result.combatPM} PM.`:""}</p>}
  {!view.withoutAccusations&&(a?<>{!a.success&&a.accusationType==="BOTH"&&<p>Au moins une des deux réponses est fausse.</p>}<p>{moved(a.coins)}</p></>:<p className="muted">Vous n’avez accusé personne.</p>)}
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
