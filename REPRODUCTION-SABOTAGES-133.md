# Étape 133 — Reproduction des pertes de sabotage

Audit et tests exécutés le 01/11/2026. **Défaut confirmé pour les deux sabotages. Aucune correction de production appliquée.**

## Sources et limites normatives

- [M2.4, paragraphe M2.3.1](../technical/M2.4-military-programming.md) : sabotage Marché sur carte OU joueur, deux utilisations Marché par partie, supplément de 1 ; coût final intégrant sabotage carte, sabotage joueur et planification, plancher zéro ; sélections privées.
- [M2.8, Saboteur military](../technical/M2.8-role-engine.md) : fondation des trois jetons et limite d'une action de sabotage par manche. Les deux fonctions Marché utilisent effectivement le compteur partagé et ce verrou.
- [M2.3 Market/Craft](../technical/M2.3-market-craft.md) : achats/constructions immédiats, réapprovisionnement et emplacements par manche. Sa mention historique des pouvoirs différés est dépassée par l'intégration explicitement documentée dans M2.4.
- [Journal LOCKED, cycle de vie étape 116](../decisions/DECISION-LOG.md) : conservation des cartes invendues, remplacement des seuls emplacements vacants, aucun retrait hors achat. Cela ne définit pas à lui seul la durée d'un marqueur de sabotage sur une carte invendue.
- [Audit 132, E01 et note T10](AUDIT-COMPLETUDE-MARCHE-MVP-132.md) : chemin suspect et ancien test factice. Le verrou après PASS_PREPARATION est également couvert par les régressions de l'étape 104 corrigées en 105.

Le cahier de référence V1 complet n'a pas été retrouvé comme document autonome dans les documents examinés. Les contrats techniques validés disponibles et le journal LOCKED sont les références effectivement lues ; aucune certification exhaustive du cahier absent n'est revendiquée. Aucune contradiction empêchant les deux reproductions de la même manche n'a été trouvée. La durée normative d'un sabotage de carte invendue au-delà de cette manche reste à sourcer/arbitrer : aucune expiration nouvelle n'est décidée ici.

## Chemin authoritative et propriétés

Dans `packages/game-core/src/index.ts` :

1. `saboteurMarketCard` / `saboteurMarketPlayer` exigent PREPARATION, joueur non prêt, rôle SABOTEUR, jetons disponibles, moins de deux usages Marché, aucune utilisation cette manche et cible admissible.
2. Débit : `players[id].private.role.saboteurTokens` passe de 3 à 2 ; `role.saboteurUsedThisRound` et `marketRole.saboteurUsedThisRound` deviennent vrais ; `marketRole.saboteurMarketUses` passe de 0 à 1. Pas de débit de pièce ou d'énergie à la programmation.
3. Carte : `market.cardSabotages[cardInstanceId] = {sourcePlayerId}`. Joueur : ajout à `market.playerSabotages` de `{sourcePlayerId,targetPlayerId,round,consumed:false}`.
4. Le neuvième `passPreparation` appelle `enterMarket`. Celui-ci reconstruit `market` avec **`cardSabotages:{}` et `playerSabotages:[]`**. Les compteurs privés consommés restent inchangés.
5. `marketPurchaseCost` ne trouve plus le marqueur : le supplément manque. `purchaseMarketCard` accepte l'achat au prix inférieur.
6. Si un marqueur est présent à la résolution, le prix fonctionne : supplément de 1 sur la carte, ou sur l'achat du joueur ciblé de la manche courante.
7. Nettoyage normal après achat valide : suppression du marqueur de la carte achetée ; marquage `consumed:true` des sabotages du joueur acheteur applicables. Les autres marqueurs restent présents. `passMarket` ne consomme pas le marqueur.
8. `beginRound` conserve les jetons/usages cumulés, remet les verrous de manche à zéro et filtre les anciens marqueurs de joueur. Ce filtrage n'est pas assimilé au nettoyage des marqueurs de carte.

La perte est donc **postérieure au débit et antérieure à l'effet**, et non un nettoyage après résolution. L'absence de marqueur après l'achat du parcours défectueux ne prouve pas que le nettoyage a correctement eu lieu.

## Isolation et méthode

Cartes purement techniques, prix 2, PM 1, identifiants fictifs ; aucun changement du catalogue officiel. Neuf joueurs reçoivent leurs rôles via `startGame` avec source aléatoire déterministe. Le brouillon de missions est hors périmètre de cette fixture : l'état ROUND_START est explicitement préparé avant `beginRound`. Programmation, neuf passages de préparation et achat utilisent les fonctions réelles ; l'achat passe par `AuthoritativeGameService`, dépôt mémoire, CAS et déduplication réels.

Les tests de résolution seuls utilisent une **fixture de référence explicitement reconstruite** conservant les marqueurs après la frontière défectueuse. Ce n'est ni une correction du moteur ni une preuve de réussite du parcours préparation → Marché actuel. Aucun résultat de commande n'est simulé.

## Reproductions rouges

Fichier dédié : `apps/server/src/sabotage-loss133.repro.test.ts`.

| Cas | Attendu | Observé | Divergence |
|---|---|---|---|
| Carte, neuf PASS_PREPARATION | Marqueur conservé, jeton déjà débité | Objet vide, jetons = 2 | `enterMarket` |
| Joueur, neuf PASS_PREPARATION | Marqueur non consommé conservé | Tableau vide, jetons = 2 | `enterMarket` |
| Achat de la carte ciblée | Débit 3, solde final 1 | Débit 2, solde final 2 | Supplément absent |
| Achat du joueur ciblé | Débit 3, solde final 1 | Débit 2, solde final 2 | Supplément absent |

Chaque reproduction d'achat vérifie avant l'assertion rouge : achat accepté, carte construite, jeton toujours consommé, répétition du commandId reconnue comme doublon et état inchangé. Les assertions expriment la règle attendue, jamais la perte comme résultat souhaitable.

Par défaut, les quatre tests utilisent `it.fails`. Une correction du moteur les fera échouer en tant que réussites inattendues et imposera leur conversion en tests ordinaires. Pour relever les erreurs réelles séparément :

```powershell
$previous133 = $env:ANT_SABOTAGE_REPRO_RED
try {
  $env:ANT_SABOTAGE_REPRO_RED = '1'
  pnpm.cmd exec vitest run apps/server/src/sabotage-loss133.repro.test.ts --maxWorkers 2
} finally {
  $env:ANT_SABOTAGE_REPRO_RED = $previous133
}
```

Vitest a effectivement signalé **4 échecs sur 4**, aux assertions de marqueurs et de soldes ci-dessus. Le wrapper PowerShell `finally` ne doit pas servir à interpréter le code de retour de Vitest ; consulter son résultat explicite.

## Contrôles verts et ancien faux test

`apps/server/src/sabotage133.test.ts` : 9 tests couvrent séparément les deux formes :

- programmation valide, débit unique, ressources inchangées et entrée immuable ; refus du second sabotage de l'autre type sur une autre cible, sans mutation ; refus après passage de préparation ;
- sérialisation/restauration avant résolution et projections individuelles sans structures de sabotage, compteur privé ni ressources adverses ;
- résolution sur fixture de référence : supplément exact, énergie inchangée, construction, remplacement de l'emplacement, nettoyage propre à chaque mécanisme, jetons inchangés ;
- reconnexion sans écriture, `RESYNC_REQUIRED`, diffusion `GAME_VIEW` adaptée à chaque destinataire ; résultat accepté et commandId enregistré une fois ; doublon sans nouvelle diffusion ni effet, y compris après sérialisation/restauration ;
- passage sans débit ni consommation ; fin de Marché, EXERCISE pour neuf joueurs, accusations passées et intervention du Stratège passée ; orchestration réelle vers PREPARATION manche 2 ; compteurs cumulés conservés, verrou réinitialisé, ancien marqueur joueur expiré ; deuxième usage et refus explicite au plafond de deux ;
- achat d'une autre carte laissant le marqueur de carte intact, et prix d'un autre joueur non pénalisé. Le joueur témoin n'est pas le Mécanicien, afin d'éviter une remise indépendante.

Il n'existe pas d'événement métier dédié « sabotage résolu » émis par les fonctions examinées. La couverture événementielle porte sur les vrais messages de resynchronisation/projection et les résultats du service, pas sur un journal métier inventé. Aucun transport navigateur n'est revendiqué par ces nouveaux tests.

Dans `packages/game-core/src/index.test.ts`, l'ancien test « applies card + player sabotage - strategist planning with floor zero » ne contenait que `expect(true).toBe(true)`. Il est remplacé par **3 contrôles économiques réels** : sabotage carte OU joueur, combinaison avec une planification légitime du Stratège, charges du Stratège, prix de l'autre joueur et plancher zéro. Les scénarios ne fabriquent pas deux sabotages du même Saboteur pendant une seule manche. La fixture zéro-coût est technique et indépendante du catalogue officiel.

## Exécutions

| Vérification | Résultat |
|---|---|
| Reproductions en mode rouge ordinaire | 4 échecs attendus, divergences exactes confirmées |
| Ciblés : nouveaux contrôles, reproductions déclarées, index moteur et régressions 104 | 93 réussites ordinaires + 4 échecs attendus (97 signalés réussis par Vitest) |
| Suite complète excluant explicitement le fichier de reproductions | **638 réussites, 41 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` | Réussi, aucune émission |

La suite complète inclut les tests réseau isolés existants ; leurs sockets sont fermés par leurs bancs de test. Aucun parcours Playwright supplémentaire exécuté : les quatre réussites navigateur de l'étape 131 restent une preuve antérieure, pas une nouvelle validation 133.

## Correction minimale recommandée, non appliquée

Préserver dans `enterMarket` les marqueurs valablement programmés pour la manche au lieu de réinitialiser les deux collections. Conserver le calcul authoritative des prix et le nettoyage après achat. Ne pas rembourser ou redébiter les jetons à la transition. Promouvoir ensuite les quatre reproductions en tests ordinaires et vérifier le parcours réseau.

Avant d'ajouter un nettoyage de carte invendue aux frontières de manche, retrouver la règle de durée ou obtenir l'arbitrage explicite. Ne pas confondre conservation de la carte physique et durée du sabotage. Risques de régression à surveiller : réapplication d'un marqueur consommé, disparition d'un autre marqueur, cumul illégal de deux actions dans la même manche, compteurs remis à zéro, fuite de la source dans GameView. Scheduler et formulaires React restent hors périmètre.

## Fichiers et absence d'impact

Ajouts : fixture de test `packages/game-core/src/sabotage133.fixture.ts`, deux fichiers de tests serveur et ce rapport. Modification : remplacement du seul faux test dans `packages/game-core/src/index.test.ts`. Aucun fichier de production, contrat public, catalogue, configuration ou règle modifié.

Aucun accès PostgreSQL, aucune partie persistante créée, aucune commande envoyée à MAIN/TEST, aucun redémarrage. Après la suite : MAIN 3000 PID 7336, TEST 3001 PID 5860 et client 5173 PID 18360 toujours à l'écoute, PID inchangés ; aucun listener sur 3102/5174 (des connexions terminées TIME_WAIT ne sont pas des serveurs actifs). Les données des parties existantes n'ont pas été consultées.

Arrêt pour validation avant l'étape 134.
