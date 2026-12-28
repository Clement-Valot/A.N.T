import React from "react";

export function CommandRecoveryPanel({pending,uncertain,action,canRecover,onRecover}:{
  pending:boolean;uncertain:boolean;action:string|null;canRecover:boolean;onRecover:()=>void;
}){
  if(!pending)return null;
  return <section className="market-notice" role="status">
    <p>{uncertain?"Résultat incertain":"Réponse du serveur attendue"} · {action==="PURCHASE_MARKET"?"Achat / construction":action==="PASS_MARKET"?"Passage du tour": "Action en cours"}.</p>
    {uncertain&&<>
      <p>Vous pouvez retransmettre la demande originale, avec le même identifiant et la même version. Le serveur confirmera son enregistrement ou la vérifiera si elle n’avait pas été reçue. Aucun nouvel achat ni passage distinct ne sera envoyé.</p>
      <button type="button" disabled={!canRecover} onClick={onRecover}>Récupérer le résultat de la demande originale</button>
    </>}
  </section>;
}
