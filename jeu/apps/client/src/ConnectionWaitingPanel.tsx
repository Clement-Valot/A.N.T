import React from "react";
import type {ClientState} from "./index";

export function connectionStatusLabel(status:ClientState["status"]):string {
  switch(status){
    case "CONNECTED":return "● Connecté — session synchronisée";
    case "CONNECTING":return "○ Connexion en cours";
    case "WAITING_VIEW":return "○ Transport ouvert — synchronisation en attente";
    case "REPLACED":return "○ Connexion remplacée — session inactive";
    case "ERROR":return "○ Erreur de connexion — nouvelle tentative possible";
    default:return "○ Déconnecté";
  }
}

/** No session, token, endpoint or game data is needed to render this screen. */
export function ConnectionWaitingPanel({pending,onRetry,onLeave}:{pending:boolean;onRetry:()=>void;onLeave?:()=>void}){
  return <section className="panel main" aria-labelledby="connection-waiting-heading">
    <div className="phase">Synchronisation</div>
    <h1 id="connection-waiting-heading">En attente de la partie</h1>
    <p role="status">Le transport est ouvert. La première vue de la partie n’a pas encore été reçue et validée. Les actions de jeu restent indisponibles.</p>
    {pending&&<p>Votre demande précédente est conservée. Elle ne sera pas retransmise automatiquement.</p>}
    <p className="muted">Vous pouvez patienter ou relancer explicitement la connexion. Cette action ne renvoie aucune commande de jeu.</p>
    <div className="actions"><button type="button" onClick={onRetry}>Relancer la connexion</button>{onLeave&&<button type="button" className="secondary" onClick={onLeave}>Revenir au menu</button>}</div>
  </section>;
}
