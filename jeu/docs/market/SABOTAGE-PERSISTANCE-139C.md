# Étape 139.C — Persistance des sabotages sur cartes invendues

## Bilan et audit initial

Lot terminé pour validation le 03/11/2026. **794 tests Vitest réussis, 50 fichiers, aucun échec ; TypeScript sans émission réussi.** Quinze nouveaux scénarios : quatorze tests dédiés et un parcours WebSocket réel. Vérification ciblée finale : **55 tests réussis dans cinq fichiers**.

À l'ouverture du lot, ce rapport et les tests dédiés 139.C étaient absents. Le rapport 139.B annonçait explicitement 139.C non engagé. Cependant, les mécanismes de conservation et de consommation étaient déjà présents dans le moteur, avec une preuve intermanches limitée dans les tests 136.A. Le lot était donc **partiellement couvert, sans réalisation dédiée démontrée**, et non une fonctionnalité entièrement absente.

L'audit et les nouvelles reproductions n'ont révélé aucun défaut de production supplémentaire. **Aucun code moteur, serveur de production, protocole, React ou schéma n'a été modifié.** Le travail consiste à vérifier et verrouiller par des tests les garanties existantes, sans réimplémentation inutile.

## Sources et priorité

Références : [décision LOCKED 138-R2](../decisions/DECISION-LOG.md), [arbitrages 138](ARBITRAGES-REGLES-138.md), [audit 137](AUDIT-CLOTURE-MARCHE-MVP-137.md), [audit 132](AUDIT-COMPLETUDE-MARCHE-MVP-132.md), [reproductions 133](REPRODUCTION-SABOTAGES-133.md), [correction 134](CORRECTION-SABOTAGES-134.md), [139.B](../missions/TIMEOUT-MISSIONS-139B.md), [M2.3](../technical/M2.3-market-craft.md), supplément M2.3.1 intégré à [M2.4](../technical/M2.4-military-programming.md), [M2.8](../technical/M2.8-role-engine.md), [M3.4](../technical/M3.4-persistence-concurrency.md).

Code vérifié : GameState et fonctions Marché dans `packages/game-core/src/index.ts`, `market-power-history.ts`, contrat `own.marketPowers`, service authoritative/CAS, orchestrateur, deadlines, banc mémoire, tests sabotage et historique privé, scénarios navigateur des pouvoirs et de restauration historique.

Les anciens rapports déclarent la durée ouverte : ils décrivent leur état historique et sont désormais supplantés sur ce point par 138-R2. La mention de pouvoirs différés dans M2.3 est également dépassée par leur intégration M2.3.1 documentée dans M2.4. Aucun arbitrage nouveau. Le cahier V1 autonome reste non retrouvé ; cette vérification ne prétend pas certifier un original indisponible.

## Règle et chemin authoritative

**138-R2 : le sabotage reste attaché à l'exemplaire physique invendu et n'est consommé qu'au premier achat valide committé pendant la partie.**

| Étape | Implémentation actuelle vérifiée | Preuve |
|---|---|---|
| Programmation | `saboteurMarketCard`, en PREPARATION avant verrouillage, débite un jeton et un usage Marché ; marqueur `market.cardSabotages[instanceId]` | Tests 133–134, 136.A et réseau 139.C |
| Entrée au Marché | `enterMarket` conserve les marqueurs via l'état Marché existant | Régressions 134 et parcours réseau |
| Fin de tour et manche | `passMarket` ne retire pas le sabotage carte ; l'orchestrateur traverse les résolutions réelles | Nouveau cycle de trois manches sans achat |
| Manche suivante | `beginRound` conserve `cardSabotages`, les invendus et les compteurs cumulés ; seuls les sabotages de joueur ont leur filtrage de manche existant | Achat différé en manche 4 |
| Achat d'un autre exemplaire | Le marqueur n'est consulté/supprimé que pour l'identifiant acheté ; réapprovisionnement limité à cet emplacement | Test de deux exemplaires de même définition |
| Achat refusé | Validation avant construction du nouvel état ; aucun débit, résultat ou retrait persistant | Insuffisance de pièces, emplacement invalide |
| Achat accepté | `purchaseMarketCard` calcule le prix, construit la pile, retire le marqueur ciblé et observe le résultat dans un candidat pur | Tests directs et service authoritative |
| Commit | Commande, débit, pile, marqueur et résultat sont enregistrés dans le même CAS ; candidat perdant abandonné | CAS refusé, deux commandes concurrentes |
| Rejeu | `processedCommands` est vérifié avant le contrôle de version | Achat manuel puis rejeu du même commandId, dont sur le réseau |
| Expiration | `timeoutMarket` sélectionne un composant abordable au prix authoritative puis appelle le même achat ; sinon PASS | Tests moteur et scheduler mémoire à horloge contrôlée |

### Avant / après

Avant ce lot, le comportement logiciel conservait déjà les cartes sabotées, mais les garanties multi-manches, CAS perdant et expiration n'étaient pas réunies dans une validation dédiée à la décision nouvellement LOCKED. Après ce lot, ces comportements sont explicitement testés. Aucun changement de formule, nettoyage, charge, durée ou contrat n'a été nécessaire.

### Identité physique

Les fixtures techniques utilisent `S133#0` et `S133#1`, deux exemplaires distincts de la définition `S133`. L'achat du second ne consomme pas le sabotage du premier et son remplaçant ne l'hérite pas. Le stockage moteur utilise `cardInstanceId` ; la carte projetée expose `instanceId`. Aucune correspondance par nom ou ID de définition n'est utilisée pour transférer un sabotage.

## Économie et consommation unique

Formule conservée :

`max(0, coût de base + sabotage carte + sabotage joueur applicable − planification Stratège applicable − réduction Mécanicien applicable)`.

Le plancher est appliqué après la somme des modificateurs. Le sabotage carte ajoute 1 ; le sabotage joueur doit être de la manche courante et non consommé. La planification concerne l'achat personnel de la carte ciblée ; la réduction Mécanicien concerne les composants payants avec charge disponible. Aucune modification de ces conditions ni des recettes.

Le test principal programme en manche 1, laisse l'exemplaire invendu pendant **trois manches complètes**, puis l'achète en manche 4 : coût projeté **3**, débit réel **3** pour une base de **2**, suppression du seul marqueur ciblé et un seul résultat privé `APPLIED / PURCHASE`, daté de la manche 4. Le jeton reste débité une seule fois. Le rejeu ne modifie plus le snapshot.

Le test scheduler restaure un état fictif doté d'une échéance valide : aucun effet à 19 999 ms ; à 20 000 ms, achat à 3 avec 5 pièces, ou PASS sans consommation avec 0 pièce. Une réconciliation immédiate répétée ne change plus l'état. Les timers sont annulés à la fermeture.

## Historique, confidentialité et compatibilité

L'activation et le résultat conservent leurs identifiants stables existants. Une activation de manche 1 peut recevoir son résultat en manche 4 sans changer sa manche d'origine. `programming` conserve les événements non résolus et `activeCardTargets` est réservé au Saboteur propriétaire. Aucun résultat terminal nouveau n'est ajouté si la carte n'est jamais achetée.

Les tests restaurent des snapshots JSON fictifs modernes, partiels et sans historique. Les états `AVAILABLE`, `PARTIAL` et `UNAVAILABLE` restent distincts. Un ancien snapshot sans marqueur ni historique n'est pas réparé artificiellement ; le prix reste celui sans sabotage. Un marqueur existant sans résultat historique est conservé sans inventer une activation passée.

La reconnexion restitue la projection réelle sans modifier l'état. Les autres joueurs ne reçoivent ni la programmation privée, ni les marqueurs internes, ni l'historique adverse. Les tests inspectent aussi les projections effectivement transportées par WebSocket. Le coût personnalisé autorisé reste visible ; le propriétaire du sabotage n'est pas révélé à l'acheteur. Aucun champ de protocole ou schéma ajouté.

## Parcours réseau réel

Le nouveau scénario dans `official-market-network.test.ts` restaure une partie **fictive**, dans `InMemoryGameRepository`, avec neuf sessions éphémères. Les cartes sont les fixtures techniques existantes, et non des cartes officielles inventées. Le scénario officiel déjà présent reste exécuté séparément.

La programmation du sabotage et toutes les décisions suivantes passent par TCP/WebSocket et le véritable service authoritative : neuf PASS_PREPARATION, neuf PASS_MARKET, neuf EXERCISE, neuf PASS_ACCUSATION, passage du Stratège si nécessaire, orchestration jusqu'à PREPARATION manche 2, reconnexion du Saboteur, nouveau Marché, achat valide et rejeu du même commandId. Le surcoût, le débit, la conservation et la consommation sont contrôlés sur les vues et le snapshot du seul banc isolé.

La fixture restaurée est volontairement antérieure aux échéances : elle ne reçoit aucun timer rétroactif. L'expiration réelle du scheduler est testée séparément dans le banc mémoire avec une échéance persistée et une horloge contrôlée.

**Aucun nouveau parcours Playwright lancé** : aucun contrat ni affichage React n'est affecté, conformément à la portée conditionnelle de la section 9. Les tests React existants sont inclus dans Vitest ; ils ne sont pas présentés comme une nouvelle preuve navigateur.

## Fichiers créés / modifiés

- Créé : `apps/server/src/sabotage-persistence139.test.ts` — 14 tests.
- Modifié : `apps/server/src/official-market-network.test.ts` — ajout d'un scénario réseau, sans suppression des quatre existants.
- Créé : `docs/market/SABOTAGE-PERSISTANCE-139C.md` — ce rapport.

Aucun autre fichier modifié par ce lot. Aucun changement de production nécessaire.

## Exécutions et résultats

| Vérification | Résultat final |
|---|---|
| Ciblés : persistance 139.C, réseau, historique privé, sabotages 133 et régressions 134 | **55/55**, 5 fichiers |
| `pnpm.cmd exec vitest run --maxWorkers 2` | **794/794**, 50 fichiers |
| `pnpm.cmd exec tsc --noEmit` | **Réussi**, aucune émission |
| Réseau isolé | **5/5**, dont nouveau scénario 139.C et scénarios existants officiel/scheduler |
| Non-régression | Mécanicien, Stratège, sabotage joueur, recettes, stock, prix, reconnexion et commandes récupérables inclus dans la suite complète |

Deux erreurs initiales dans les nouveaux tests ont été corrigées, sans changement de production : mauvais nom de champ projeté (`instanceId`) et changement de l'ID de fixture après construction d'une échéance liée à l'ID de partie. Les validations de production ont correctement refusé cette seconde fixture. Aucun test supprimé, désactivé ou affaibli.

## Isolation et limites

- Aucun accès PostgreSQL partagé, aucune sauvegarde réelle consultée ou modifiée, aucune migration. Le nouveau fichier mémoire interdit l'import de `pg`, comme le fichier réseau existant.
- Aucun raccordement du scheduler historique ou persistant ; seul le banc mémoire autorisé est utilisé.
- MAIN 3000/PID **7336**, TEST 3001/PID **5860** et client historique 5173/PID **18360** toujours actifs, PID inchangés aux contrôles avant/après.
- Aucun listener sur **3102/5174** après les tests. Le banc réseau est fermé dans `finally`, les horloges vérifient zéro timer restant ; contrôle final des processus de test sans résidu.
- Aucune modification de catalogue, économie, React, règles LOCKED ou partie existante. Aucun jeton ou snapshot complet publié.

Les garanties CAS de ce lot sont démontrées en mémoire, pas par une nouvelle certification PostgreSQL réelle ni une coordination multiprocessus. Les anciens sabotages déjà perdus ne sont pas reconstruits. Aucun résultat terminal pour une carte jamais achetée n'est inventé. Les limitations de propriétaire unique du scheduler historique restent hors périmètre.

**Arrêt après 139.C, pour validation. Étape 140 non engagée.**
