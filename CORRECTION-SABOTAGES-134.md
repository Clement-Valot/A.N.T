# Étape 134 — Conservation des sabotages à l'entrée du Marché

## Audit préalable

Rapport relu : [reproductions 133](REPRODUCTION-SABOTAGES-133.md). Les quatre reproductions ont été examinées avant modification.

Références consultées : M2.4, paragraphe M2.3.1 (supplément de 1, carte ou joueur, deux utilisations Marché, sélections privées), M2.3 Market/Craft, M2.8 Saboteur, journal des décisions LOCKED et audit 132. Recherche explicite dans les documents, game-data et scripts des mentions de durée, expiration, carte invendue et fin de manche.

**Aucune durée normative du sabotage d'une carte invendue retrouvée.** Le cahier V1 complet demeure indisponible parmi les documents identifiés. Conserver une carte invendue n'établit pas la durée de son sabotage. Il faut une source ou une décision produit pour définir une nouvelle expiration ; aucune n'est ajoutée ici.

| Étape | Carte | Joueur |
|---|---|---|
| Programmation PREPARATION | `market.cardSabotages[instanceId]` | `market.playerSabotages` avec manche et `consumed:false` |
| Débit | Jeton partagé et usage Marché consommés | Identique |
| Défaut | `enterMarket` remplaçait les marqueurs par `{}` | `enterMarket` remplaçait les marqueurs par `[]` |
| Achat valide | `purchaseMarketCard` supprime le marqueur acheté | Marque consommés les marqueurs applicables à l'acheteur |
| Passage | Aucun achat, aucune consommation | Aucun achat, aucune consommation |
| Manche suivante | `beginRound` ne définit pas d'expiration de carte | Filtrage existant des marqueurs consommés ou anciens |

## Correction

Dans `enterMarket`, conserver l'état Marché existant via `...game.market`, puis actualiser uniquement les rangées, le joueur actif et les passages. Les deux collections de sabotage traversent ainsi la transition.

Aucun changement de `marketPurchaseCost`, des fonctions d'achat, des charges, des autres pouvoirs ou des nettoyages existants. Aucun remboursement et aucun nouveau débit à la transition. Aucun nouveau champ ni changement de schéma.

La correction retire l'effacement prématuré ; elle ne certifie pas une durée intermanches pour une carte invendue. Le comportement de conservation déjà présent dans `beginRound` est laissé intact. La question d'une expiration reste explicitement ouverte et devra être arbitrée avant toute modification de ce comportement.

## Tests

- Les quatre `it.fails` de l'étape 133 deviennent quatre tests ordinaires, sans adaptation de leurs attentes économiques : marqueurs présents après neuf passages et achat facturé **3 pièces au lieu de 2**, pour chacun des deux sabotages.
- Vérifications de consommation après achat ajoutées aux régressions : marqueur carte supprimé, marqueur joueur consommé, jeton restant à 2, usage Marché restant à 1, doublon commandId sans effet supplémentaire.
- La fixture `resolutionFixture` ne reconstruit plus aucun marqueur : les contrôles de débit, nettoyage, passage, restauration, reconnexion et déduplication empruntent maintenant la vraie transition corrigée.
- Deux nouveaux tests de refus : un acheteur disposant des 2 pièces du prix de base ne peut payer le prix saboté de 3 ; refus `INSUFFICIENT_COINS`, état entier inchangé, sabotage conservé, aucune diffusion supplémentaire.
- Les contrôles existants des achats standards, du Stratège, du Mécanicien, du verrouillage de préparation, de la confidentialité et du cycle de manche restent exécutés.

| Exécution | Résultat |
|---|---|
| Tests ciblés : sabotage, quatre régressions promues, index moteur, régressions 104 | **99 réussis** |
| Suite complète `pnpm.cmd exec vitest run --maxWorkers 2` | **644 réussis, 42 fichiers, aucun échec**, aucune exclusion des reproductions |
| `pnpm.cmd exec tsc --noEmit` | Réussi |

Les tests réseau isolés existants sont inclus dans la suite. Aucun nouveau parcours navigateur effectué.

## Fichiers modifiés

- `packages/game-core/src/index.ts` : conservation des marqueurs dans `enterMarket`.
- `packages/game-core/src/sabotage133.fixture.ts` : retrait du contournement de test.
- `apps/server/src/sabotage-loss133.repro.test.ts` : promotion des quatre reproductions et assertions de nettoyage.
- `apps/server/src/sabotage133.test.ts` : contrôles sur transition réelle et deux refus sans mutation.
- Ce rapport. Le rapport 133 est conservé comme trace historique des résultats avant correction ; son mode d'échec attendu n'est plus celui des tests actuels.

## Sécurité et limites

Aucune lecture/écriture PostgreSQL partagée, aucune migration, aucune manipulation de partie existante, aucun redémarrage MAIN/TEST. Aucun changement de protocole, serveur de production, React, catalogue, scheduler ou règles LOCKED.

Contrôle après tests : ports 3000/3001/5173 à l'écoute, PID respectifs 7336/5860/18360 inchangés ; aucun listener sur 3102/5174. Les anciens snapshots ayant déjà perdu leurs marqueurs ne sont pas réparés et aucun marqueur n'est reconstitué dans une partie existante. Les serveurs en cours n'ont pas été redémarrés pour charger cette correction.

Arrêt pour validation.
