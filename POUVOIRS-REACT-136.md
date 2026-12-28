# Étape 136 — Audit préalable des pouvoirs Marché React

## Conclusion et état du travail

**Audit réalisé ; interfaces non développées à cette étape.** Le contrat privé nécessaire n'existe pas encore dans GameView. La demande prévoit alors de proposer une extension additive minimale : cette proposition est détaillée ci-dessous avant modification du contrat.

Un second point demande un choix de portée : restaurer un résultat complet après consommation d'un marqueur de carte nécessite des faits que le snapshot actuel ne conserve pas. Une simple extension de projection ne peut recréer cet historique. Aucun succès, échec ou durée de sabotage ne doit être déduit arbitrairement.

Seul ce document est créé. Aucune modification React, moteur, protocole, serveur, catalogue ou sauvegarde.

## Sources effectivement examinées

- [Journal LOCKED](../decisions/DECISION-LOG.md), contrats M2/M3 et décisions Marché ; [M2.3](../technical/M2.3-market-craft.md), [M2.4](../technical/M2.4-military-programming.md), qui documente l'intégration M2.3.1, [M2.8](../technical/M2.8-role-engine.md).
- [Audit 132, E03](AUDIT-COMPLETUDE-MARCHE-MVP-132.md), [reproductions 133](REPRODUCTION-SABOTAGES-133.md), [correction 134](CORRECTION-SABOTAGES-134.md).
- `packages/protocol/src/index.ts`, `packages/game-core/src/index.ts`, commandes et dispatch serveur, `apps/client/src/main.tsx`, `MarketPanel.tsx`, composants/helpers/tests du Mécanicien, `command-recovery.ts`.

Le cahier V1 complet et des fichiers autonomes nommés M2.3.1/M2.3.2 n'ont pas été identifiés parmi les documents recherchés. La recherche retrouve M2.3 et la description de M2.3.1 dans M2.4 ; elle ne permet pas d'affirmer avoir relu un contrat autonome M2.3.2 absent. Les règles explicites de la demande 136 complètent les références disponibles ; aucune règle manquante n'est inventée.

## Audit des trois commandes

| Point | Planification Stratège | Sabotage de carte | Sabotage de joueur |
|---|---|---|---|
| Phase | PREPARATION, avant fin de préparation | Identique | Identique |
| Commande existante | STRATEGIST_PLAN_MARKET `{cardInstanceId}` | SABOTEUR_MARKET_CARD `{cardInstanceId}` | SABOTEUR_MARKET_PLAYER `{targetPlayerId}` |
| Charges / plafond | `private.marketRole.strategistCharges`, initialement 3 | Jetons partagés `private.role.saboteurTokens`, initialement 3 ; compteur Marché `saboteurMarketUses`, plafond 2 | Même réserve et même compteur |
| Limite de manche | `strategistUsedThisRound` | Verrou partagé `private.role.saboteurUsedThisRound`, plus drapeau Marché | Identique : carte et joueur ne sont pas deux usages autorisés dans la même manche |
| Cible | Carte présente dans un emplacement d'une rangée déverrouillée | Identique ; refus si déjà sabotée par la même source | Joueur existant autre que soi ; présence réseau non exigée |
| Stockage | `plannedCardInstanceId` privé | `market.cardSabotages[id].sourcePlayerId` | Entrée `{sourcePlayerId,targetPlayerId,round,consumed:false}` |
| Débit d'activation | 1 charge | 1 jeton partagé et 1 usage Marché | Identique |
| Effet | −1, plancher 0, sur achat de cette instance par le Stratège | +1 sur achat de l'instance | +1 sur achat du joueur ciblé dans la manche applicable |
| Calcul | `marketPurchaseCost`, serveur | Idem | Idem |
| Résolution | Achat valide ; la programmation peut aussi échouer si la cible est achetée avant ou si le Stratège ne l'achète pas | Achat valide ; suppression du marqueur acheté | Achat valide ; `consumed:true` |
| Manche suivante | Drapeau de manche et cible remis à zéro ; charges conservées | Drapeaux remis à zéro ; jetons/usages conservés ; aucune nouvelle durée de carte décidée en 134 | Marqueurs anciens/consommés filtrés par `beginRound` |
| Refus spécifiques | ROLE_NOT_ALLOWED, NO_CHARGES, ABILITY_ALREADY_USED_THIS_ROUND, CARD_NOT_VISIBLE | ROLE_NOT_ALLOWED, MARKET_SABOTAGE_LIMIT, NO_CHARGES, ABILITY_ALREADY_USED_THIS_ROUND, CARD_NOT_VISIBLE, CARD_ALREADY_SABOTAGED_BY_PLAYER | ROLE_NOT_ALLOWED, MARKET_SABOTAGE_LIMIT, NO_CHARGES, ABILITY_ALREADY_USED_THIS_ROUND, INVALID_TARGET ou PLAYER_NOT_IN_GAME |
| Refus communs | INVALID_PHASE, PREPARATION_ALREADY_COMPLETED | Identique | Identique |

Les « deux utilisations par partie » sont le plafond des **usages Marché**, pas une nouvelle réserve de deux jetons à substituer aux trois jetons partagés. Aucune contradiction à résoudre silencieusement : il faut afficher les deux compteurs distincts.

`enterMarket` conserve désormais les marqueurs conformément à 134. Aucune formule ou règle de nettoyage n'a besoin d'être changée pour programmer ces pouvoirs depuis React.

## Données effectivement disponibles et manquantes

Disponible : phase, manche/version, joueurs publics, cartes visibles et prix personnalisés, ressources privées, identité propre, préparation terminée et `availableActions`.

Manquant pour ces pouvoirs : charges de planification, usages Marché, jetons partagés du Saboteur, verrous propres, cible de planification, marqueurs dont le destinataire est la source, résultats détaillés de pouvoirs consommés.

`own.strategistIntervention.chargesRemaining` décrit le pouvoir **militaire** du Stratège, pas ses trois planifications Marché. `own.mechanic` ne peut pas davantage servir à ces rôles. `availableActions` ne contient aucun résumé restaurable de la programmation et ne suffit pas à expliquer toutes les indisponibilités.

Le `MarketPanel` s'affiche exclusivement en MARKET. Il faut un panneau de programmation pendant PREPARATION, plus un récapitulatif privé accessible quand l'état projeté le permet. Aucun achat ne doit être utilisé comme substitut d'une commande de préparation.

## Extension additive minimale proposée — sans historique nouveau

Proposition à valider dans `OwnPrivateView`, optionnelle pour préserver les anciens clients/projections :

```ts
marketPowers?: {
  strategist?: {
    chargesRemaining: number | null;
    usedThisRound: boolean | null;
    plannedCardInstanceId: string | null;
  };
  saboteur?: {
    tokensRemaining: number | null;
    marketUses: number | null;
    marketUsedThisRound: boolean | null;
    anySabotageUsedThisRound: boolean | null;
    activeCardTargets: Array<{ cardInstanceId: string }>;
    playerTargets: Array<{
      targetPlayerId: string;
      round: number;
      consumed: boolean;
    }>;
  };
};
```

- `strategist` projeté uniquement au propriétaire STRATEGIST ; `saboteur` uniquement au propriétaire SABOTEUR. Aucun de ces objets chez les autres rôles ou dans `players`.
- Les marqueurs projetés sont filtrés par `sourcePlayerId === viewerId`. Aucun `sourcePlayerId` adverse, carnet, réserve, ordre futur ou coût hypothétique transmis.
- Les inconnues restent nulles/absentes, jamais transformées en zéro ou en pouvoir disponible.
- Les cartes sont sélectionnées exclusivement depuis les emplacements visibles de GameView ; aucun catalogue local copié. Les libellés viennent des cartes visibles/joueurs publics, pas d'identités secrètes.
- Les prix restent les valeurs projetées ; aucune réduction ni surcharge recalculée par React.
- Aucune commande ajoutée et aucune modification de snapshot requise pour ces champs : projection des structures existantes seulement.
- Les anciennes cartes sabotées invendues ne portent pas de manche d'activation dans le modèle actuel : la liste ne leur attribue ni manche ni date d'expiration inventée.

Ce contrat rend réalisables les sélections, charges, confirmations, verrous et restaurations des programmations **encore présentes**. Il ne suffit pas à restaurer un journal de résultats disparus du snapshot.

## Résultats après consommation : décision nécessaire

### Ce qui est observable actuellement

- Planification encore stockée : cible connue. Si elle est encore visible, elle peut encore être achetée au tour du Stratège ; sa seule visibilité ne prouve pas une réduction déjà appliquée.
- L'achat de la carte planifiée efface `plannedCardInstanceId` ; `beginRound` efface aussi la cible et le drapeau de manche. La cible et son libellé d'origine ne sont donc pas toujours restaurables après résolution/reconnexion depuis l'état courant.
- Sabotage de joueur consommé et encore enregistré : consommation connue grâce à `consumed:true`. La manche est connue.
- Sabotage de carte acheté : le marqueur est supprimé. Son absence n'est pas un historique de résultat et ne permet pas de restaurer sa cible ou le détail de sa résolution.

### Option A — Périmètre minimal recommandé

Autoriser l'extension ci-dessus et développer l'interface à partir des seuls faits disponibles. Montrer les programmations actives et consommations de joueur connues. Lorsque la vue ne permet pas de restituer le résultat détaillé, afficher explicitement « Résultat indisponible », sans annoncer un échec ou un succès non prouvé. Aucun état local ne doit être présenté comme authoritative après reconnexion.

Conséquence : interface jouable, mais récapitulatif historique incomplet pour une planification ou un sabotage de carte dont la cible a été supprimée. C'est une limitation de données à accepter explicitement par rapport à l'objectif de restauration des résultats.

### Option B — Résultat complet et restaurable

Autoriser un petit historique privé authoritative d'activation/résolution : type, cible, manche d'activation, résultat factuel et référence à l'achat/au tour résolvant. Cela demande un ajout au snapshot privé et des écritures lors des activations/résolutions, au-delà d'une simple projection GameView.

Cette option ne nécessite pas d'inventer un effet ou un prix, mais exige une validation de périmètre et des tests de compatibilité des anciennes sauvegardes. Ne jamais reconstruire l'historique manquant des parties existantes. Aucun nouvel historique n'est implémenté ici.

### Durée d'une carte invendue

La durée intermanches reste non spécifiée dans les sources retrouvées. Elle ne bloque pas le formulaire de programmation proposé : conserver le comportement authoritative existant, ne pas afficher une date d'expiration, ne pas ajouter de nettoyage. Si l'on veut afficher « échec à la fin de manche » pour ce sabotage, un arbitrage distinct devient indispensable ; ce libellé ne serait pas fidèle aux données/règles actuellement disponibles.

## Intégration React prévue après validation

- Nouveau panneau de préparation dédié aux pouvoirs Marché, masqué pour les autres rôles ; reprise des styles du Marché/Mécanicien et des champs mobiles.
- Sélecteur de carte visible pour la planification, choix carte/joueur pour le sabotage ; aucun ciblage de réserve ou de soi pour un sabotage joueur.
- Confirmation explicite avant activation, verrou global de requête et du pouvoir, contrôles désactivés pendant pending/connexion incertaine/préparation terminée.
- Appels via `submitCommand`, commandId et version courants ; intégration à `CommandRecovery` pour conserver l'enveloppe originale lors d'une réponse incertaine, reprise manuelle uniquement.
- Sélections temporaires invalidées lors d'une nouvelle manche/session ou disparition de carte ; données privées verrouillées restaurées depuis la projection, pas depuis le brouillon client.
- Conservation des panneaux Marché et Mécanicien ; aucune transformation de leur logique d'achat.

Fichiers prévisibles : protocole (type optionnel), projection `projectGameView` (seulement), nouveau composant/helper/tests client, `main.tsx`, styles, tests de projection et scénarios Playwright isolés. Selon option B seulement : état privé historique et ses points d'enregistrement à valider avant intervention.

## Plan de vérification

- Projection : compteurs distincts, filtrage par propriétaire/rôle, absence de marqueurs adverses, compatibilité avec projection ancienne.
- Stratège : validation, charge unique, limite de manche, cible devenue indisponible, achat avec réduction réelle et prix zéro plancher existant.
- Saboteur : deux types, jetons/usages/verrous, cible invalide, préservation à enterMarket, surcharge et consommation uniques.
- Réseau : refus, pending, reconnexion, récupération de l'enveloppe originale, duplicate commandId sans second débit, remplacement de socket.
- Playwright sur banc mémoire uniquement : Stratège et Saboteur desktop/mobile, récapitulatifs privés, absence de régression Mécanicien ; captures sans jetons ou données adverses.
- Suite complète et TypeScript après implémentation ; nettoyage de 3102/5174 et préservation des instances historiques.

## Tests, captures et isolation de l'audit 136

Aucun test, réseau ou navigateur exécuté à cette étape documentaire ; aucune capture produite. Les **695 réussites Vitest et TypeScript réussi** sont les résultats antérieurs de B.1, pas une validation de ces interfaces encore absentes.

Aucun accès PostgreSQL, aucune partie consultée ou modifiée, aucun serveur démarré/arrêté/redémarré, aucun scheduler historique activé, aucune installation. Seul ce rapport est créé.

**Validation attendue : extension privée proposée et choix A/B sur la restitution des résultats, avant modification du contrat et développement React. Étape 137 non engagée.**
