# Étape 135.C — Lot B.1 : scheduler exclusivement mémoire isolée

## Résultat

Raccordement effectué uniquement dans le banc isolé. **Désactivé par défaut, aucun raccordement historique ou PostgreSQL.** Les décisions P1–P6 sont conservées ; la portée autorisée B.1 est inscrite au [journal](../decisions/DECISION-LOG.md).

Références relues : [135.B](ARBITRAGE-TIMEOUTS-135B.md), [lot A](TIMEOUTS-PERSISTANCE-135C-A.md), [arrêt du lot B général](TIMEOUTS-RACCORDEMENT-135C-B.md), journal LOCKED, contrats M2/M3 pertinents et scripts isolés. Le problème de propriété d'une partie partagée reste hors de cette portée ; il n'est pas présenté comme résolu.

## Architecture et source de vérité

`createOwnedSchedulerContext` crée lui-même son repository mémoire privé. Aucun repository, client SQL, authentificateur partagé ou connexion externe n'est injecté dans ce contexte. `createIsolatedServer` construit le service sur ce repository précis ; la liaison est contrôlée par référence réelle avant attachement.

`PersistedMemoryScheduler` utilise exclusivement `GameState.deadlines` du lot A. Il n'invente ni date, ni durée, ni seconde liste de décisions verrouillées. Il conserve **un handle par partie/fenêtre** : les décisions d'une phase commune sont traitées séquentiellement, avec l'entrée authoritative `expireDeadline`, chacune gardant son identité propre.

Une sous-classe interne de `InMemoryGameRepository` notifie le scheduler **après** un CAS gagnant. Un CAS refusé ne notifie rien. La notification est mise en file par partie, sans bloquer le CAS ni créer de cycle d'attente avec l'expiration en cours. La réconciliation relit toujours l'état courant du dépôt privé ; un candidat périmé n'est jamais armé.

Les nouvelles parties de ce banc explicitement activé utilisent `withDeadlineTracking` au moment de leur création vide. Le brouillon des missions n'a pas de timer. La dernière sélection de missions, reçue via les commandes existantes, ouvre PREPARATION et son échéance dans le même commit.

Les factories et lanceurs avec activation absente conservent leur comportement antérieur et ne créent pas de métadonnées d'échéance supplémentaires.

## Garde-fous effectivement vérifiés

Activation : `ANT_ISOLATED_SCHEDULER=1`, en plus des deux valeurs explicites `ANT_ISOLATED=1` et `ANT_ISOLATED_STORAGE=memory`. Valeur absente/0 : aucun scheduler. Toute autre valeur ou condition invalide : refus.

| Condition | Contrôle concret |
|---|---|
| Isolation explicite | Validation existante de l'hôte loopback, des ports, de l'absence de paramètres de lanceur partagé, plus stockage mémoire explicitement exigé |
| Repository réel | `instanceof InMemoryGameRepository`, repository créé dans le contexte privé ; liaison service/repository contrôlée par identité de référence |
| Lanceur dédié | Le chemin réel `process.argv[1]` doit correspondre au `scripts/isolated-server.mjs` de ce dépôt, pas seulement à un nom de fichier |
| Harnais équivalent | Exécution Vitest vérifiée par environnement, état runtime de worker Vitest et chemin d'entrée Vitest/tinypool ; choix explicite memory-test ou network-test |
| Un seul processus principal autorisé | Refus des worker_threads ; registre de propriétaire sur le global principal du processus, partagé par les imports répétés |
| Port réseau | Scheduler réseau démarré seulement après écoute réussie sur 3102 ; port 0 ou autre refusé ; aucun décalage automatique de port |
| Exception mémoire | Horloge contrôlée requise pour memory-test ; aucune écoute réseau permise dans ce mode |
| Absence de PostgreSQL | Composition du banc sans client/adaptateur SQL ; inspection des pilotes PostgreSQL connus déjà chargés dans le cache Node ; refus d'options de dépendance non autorisées |
| Aucun fallback SQL | Aucun emplacement de fallback ou de repository externe dans la factory ; tout état reste dans le dépôt privé |
| Vérification au vrai démarrage | Les contrôles sont refaits avant activation, y compris après la construction du serveur et juste avant son écoute réseau |
| Sessions et parties éphémères | Sessions propres au banc, IDs `isolated-browser-*`, stockage mémoire ; destruction à la fermeture |
| Un seul propriétaire | Une seconde acquisition dans le même processus échoue explicitement ; une deuxième écoute sur le même banc est refusée sans arrêter la première |
| Contexte de partie | Une partie déjà enregistrée dans le dépôt/propriétaire ne peut pas être réinsérée ; IDs non isolés refusés ; restauration de copies seulement dans le harnais de test vérifié |

Ces contrôles reposent ensemble sur le point d'entrée vérifié, la composition propriétaire et les objets réels : ni une variable, ni un port, ni un nom de classe ne suffisent seuls.

Le banc dédié n'importe pas de pilote PostgreSQL et n'initialise aucun client. Les tests déclarent en outre un mock `pg` qui échoue si le chemin tente cet import. Le test négatif de pilote chargé utilise un **sentinel de cache** retiré ensuite : il ne charge pas réellement de pilote et n'ouvre aucune connexion. La détection de pilotes chargés est conservatrice sur les packages Node connus ; elle complète la composition fermée du banc, elle ne constitue pas un sandbox pour du code JavaScript arbitraire.

## Propriété unique et limites multiprocessus

- Un seul objet scheduler peut être acquis dans le processus principal autorisé, même avant l'écoute. Le propriétaire est conservé jusqu'à la fin de l'arrêt du scheduler et des opérations engagées.
- Chaque partie appartient au dépôt mémoire privé de cette instance ; le service utilisé par le scheduler est obligatoirement lié à ce dépôt.
- Aucune route de snapshot/restauration administrative n'est exposée sur HTTP/WebSocket. Les outils de copie/restauration sont présents seulement dans le harnais Vitest attesté, jamais dans le lanceur dédié.
- Deux processus réseau sur cette machine ne peuvent pas écouter simultanément sur 127.0.0.1:3102 ; l'échec d'écoute annule l'acquisition du scheduler et ne déclenche aucun timer.
- Les tests purement mémoire dans des processus distincts possèdent des états fictifs indépendants, sans stockage partagé. Ils ne constituent pas deux propriétaires d'un même état de partie partagé.

**Aucune garantie distribuée ni haute disponibilité.** Le mécanisme ne réserve pas un gameId dans PostgreSQL et ne doit pas être réutilisé pour ce stockage. Les lanceurs historiques restent sans scheduler ; la protection de création INSERT ON CONFLICT ne devient pas une preuve de propriété d'ordonnancement.

## Cycle de vie et concurrence

| Événement | Comportement |
|---|---|
| Commit accepté | Lecture fraîche et réconciliation de la fenêtre persistée |
| CAS refusé | Aucune notification/aucun armement de la fenêtre candidate |
| Décision individuelle | Relecture du statut métier ; même handle/date si d'autres décisions restent attendues |
| Nouveau tour ou phase | Ancien handle annulé, nouvelle identité et reliquat de la nouvelle échéance persistée |
| Reconnexion/présence | Aucune réécriture de date ; une présence commise peut notifier une réconciliation à identité constante |
| Réveil prématuré | Refus du fallback, réarmement du seul reliquat vers la date originale |
| Callback ancien ou livré deux fois | Identité du handle et de la fenêtre vérifiée ; ancien callback inopérant |
| Expiration | Décisions de la fenêtre parcourues séquentiellement ; `expireDeadline` relit et vérifie phase/manche/tour/date/statut avant chaque effet |
| Conflit CAS | Reprises bornées du lot A, sans nouveau délai ; état frais vérifié à chaque tentative |
| Erreur métier ou conflit persistant | Code observable, diagnostic borné et traitement suspendu pour cette partie ; aucun réarmement en boucle silencieuse |
| GAME_ENDED | Fenêtre nulle, aucun timer |
| Arrêt | Plus de nouveaux engagements, annulation des handles, attente des jobs/CAS engagés, fermeture des sockets/app puis destruction des sessions et du dépôt |

Le diagnostic/log d'erreur contient uniquement un code stable et l'identifiant de la partie isolée, jamais une exception brute, un secret ou un snapshot. Une erreur ne contourne pas une règle : par exemple, DIPLOMAT_HISTORY_UNKNOWN empêche le dernier commit de Vérité et laisse la partie bloquée explicitement, sans score partiel.

Une commande déjà engagée peut commettre pendant l'arrêt ; l'arrêt attend la fin de cette opération et ne promet pas son annulation. Les appels concurrents de fermeture partagent la même promesse. Aucune opération nouvelle n'est engagée par le scheduler après sa mise à l'arrêt.

## Matrice des phases testées

| Phase / sous-décision | Durée inchangée | Vérification exécutée |
|---|---|---|
| MISSION_DRAFT | Aucun délai | Neuf sélections normales, dont via WebSocket ; aucun fallback ajouté |
| PREPARATION | 30 s commune | Refus avant date, puis PASS de tous les absents ; un seul timer commun |
| MARKET | 20 s par actif | Tours successifs autonomes ; achat abordable ou passage selon le moteur ; surcharge carte **et** joueur conservée et facturée |
| MILITARY_PROGRAMMING | 30 s commune | EXERCISE pour les actions non verrouillées, passage à la révélation |
| ACCUSATION_WINDOW / accusations | 25 s commune | Passage des accusations absentes et progression après toutes les décisions |
| ACCUSATION_WINDOW / Stratège | Même date | Passage de l'intervention attendue, charge conservée ; indépendance couverte par les tests du lot A réexécutés |
| TRUTH_PHASE | 90 s commune | Soumissions vides verrouillées pour neuf joueurs ; aucune révélation avant fin ; finalisation à la dernière soumission |
| Phases automatiques | Aucun délai | Orchestrateur existant ; aucun timer intermédiaire |
| GAME_ENDED | Aucun délai | Aucun handle restant |

## Parcours d'absence réellement exécutés

1. **Mémoire, horloge contrôlée :** partie officielle fictive à neuf joueurs ; choix de missions par commandes normales ; aucune commande manuelle ensuite dans les phases temporisées. Neuf manches complètes jusqu'à GAME_ENDED, neuf soumissions de Vérité `timedOut`, aucun timer final.
2. **WebSocket réseau réel sur 3102 :** neuf joueurs connectés pour choisir leurs missions, huit ensuite déconnectés ; le dernier observateur se reconnecte pendant PREPARATION sans changer la date. Expiration de préparation, course entre PASS_MARKET réseau et timeout, puis tours Marché, programmation militaire, accusations et intervention absentes. Manches restantes et Vérité résolues automatiquement jusqu'à GAME_ENDED. Les projections reçues sont vérifiées sans métadonnées internes ni données privées adverses, et sans débrief prématuré.
3. **Processus dédié réel :** démarrage de `scripts/isolated-server.mjs` avec les opt-ins explicites, aucun jeu créé automatiquement dans ce contrôle technique ; santé réseau sur 3102 puis fermeture par le protocole IPC d'arrêt existant. Sortie code 0 et port fermé. Aucun stdout/stderr brut du lanceur n'est relayé.

Les avancées de temps sont explicites dans le harnais de test et ne modifient pas les durées MVP. Aucun résultat de commande ni effet métier n'est injecté dans React ou le transport. Aucun navigateur ou parcours React supplémentaire n'est revendiqué.

## Restaurations et erreurs

- Snapshot moderne avant date : date conservée, rien avant le dernier milliseconde restant, expiration au bon instant.
- Snapshot moderne déjà dépassé : toutes les décisions en retard de cette seule fenêtre sont traitées ; le nouveau tour Marché commence au temps serveur de reprise avec 20 secondes entières.
- Pas de simulation rétroactive de tours futurs : le test de restauration constate immédiatement MARKET actif index 0, pas un rattrapage de toute la manche.
- Snapshot historique sans métadonnées : aucun timer et aucune activation implicite.
- Snapshot terminal : aucun timer.
- Reconnexion pendant le délai, y compris dans le banc réseau : date inchangée. La restauration recharge la même métadonnée ; elle ne dépend pas d'une connexion.
- Échec de résolution injecté uniquement dans une copie fictive : huit Vérités acceptées, neuvième refusée sans scoring partiel ; une seule erreur observable, aucun timer de boucle ni nouvel effet après une grande avance de temps.
- Arrêt pendant un CAS volontairement retenu par le test : fermeture attendue, second propriétaire refusé tant que l'engagement n'a pas fini, puis ressources libérées.

## Tests négatifs et résultats

Nouveaux tests : absence de ANT_ISOLATED ; stockage absent ou non mémoire ; faux repository portant un nom trompeur ; service lié à un autre dépôt ; lanceur absent/non autorisé ; mauvais port ; écoute réseau depuis le harnais mémoire ; pilote PostgreSQL déjà chargé ; dépendance supplémentaire injectée ; pilote apparaissant entre création et activation ; deuxième propriétaire ; contexte de partie non isolé ou déjà détenu ; double démarrage d'écoute. Le lanceur historique est contrôlé statiquement pour l'absence de raccordement ; il n'est jamais exécuté pour cette vérification.

| Vérification | Résultat |
|---|---|
| Nouveaux tests `isolated-scheduler.test.ts` | **23 réussites** |
| `official-market-network.test.ts` | **3 réussites**, dont le scénario réseau antérieur et **2 nouveaux scénarios B.1** |
| Dernier passage ciblé avant le dernier contrôle de réveil/duplicata | 51 réussites (scheduler, lot A, réseau) |
| Suite complète finale `pnpm.cmd exec vitest run --maxWorkers 2` | **695 réussites, 44 fichiers, aucun échec** |
| TypeScript `pnpm.cmd exec tsc --noEmit` | Réussi |

Les tests de création, de persistance simulée, de concurrence, de Marché et de sabotage des étapes antérieures passent également. Les tests PostgreSQL de cette suite utilisent les exécuteurs isolés préexistants, aucune base partagée.

## Fichiers concernés

Créés :

- `apps/server/src/isolated-scheduler.ts` : propriétaire privé, contrôles d'activation, scheduler sur fenêtres persistées.
- `apps/server/src/isolated-scheduler.test.ts` : 23 tests déterministes et négatifs.
- `apps/server/src/scheduler-test.fixture.ts` : horloge contrôlée et données techniques de tests.
- Ce rapport.

Modifiés :

- `apps/server/src/isolated-server.ts` : composition mémoire, notification après CAS, création/restauration et arrêt isolés.
- `apps/server/src/local-test-game.ts` : option interne `deadlineTracking`, absente par défaut, utilisée uniquement par le banc activé.
- `scripts/isolated-server.mjs` : provenance explicite du lanceur dédié, sans activation par défaut.
- `apps/server/src/official-market-network.test.ts` : deux scénarios B.1 placés dans le fichier réseau 3102 existant afin d'éviter une course entre fichiers de tests sur ce port fixe.
- `docs/decisions/DECISION-LOG.md` : portée mémoire B.1 autorisée, sans modification de P6.

Aucun changement de `scripts/dev-server.ts`, du scheduler relatif historique, de React, du protocole public, des règles moteur, du catalogue, des prix ou du schéma SQL.

## Risques résiduels et limites

- L'ordonnancement reste **strictement mémoire isolée**, non disponible pour les parties historiques ou PostgreSQL. Aucune haute disponibilité distribuée.
- Le cache Node complète le graphe de composition connu ; ce contrôle ne vise pas à exécuter en sécurité des plugins ou du JavaScript tiers arbitraire dans le même processus.
- Le harnais atteste le runtime Vitest et refuse les worker_threads. Un changement d'outillage de test peut entraîner un refus d'activation jusqu'à adaptation explicite, plutôt qu'une ouverture permissive.
- Après erreur de résolution/conflit persistant, la partie est suspendue avec un diagnostic ; aucun mécanisme de réparation administrative automatique n'est ajouté.
- Les dates absolues supposent une horloge serveur fiable. Les réveils prématurés sont revérifiés ; aucune coordination d'horloges distribuée n'existe.
- Une fermeture attend les effets engagés ; elle ne peut annuler un commit déjà accepté.
- Le test processus prouve démarrage/arrêt du lanceur ; la progression rapide et les restaurations utilisent le véritable banc/service/scheduler avec horloge contrôlée dans les tests, pas une panne PostgreSQL réelle.

## Préservation MAIN/TEST et nettoyage

Aucun accès PostgreSQL partagé, aucune migration, aucune partie réelle consultée ou modifiée, aucun redémarrage/arrêt MAIN ou TEST. Aucun changement de leur configuration. Aucune installation de dépendance. Aucun client sur 5174 nécessaire pour ces tests WebSocket.

Le processus enfant créé pour le contrôle du lanceur a terminé avec code 0. Les commandes de test sont terminées. Après la suite : MAIN 3000 PID 7336, TEST 3001 PID 5860 et client 5173 PID 18360 toujours à l'écoute ; PID inchangés. Aucun listener sur 3102/5174.

**Arrêt après B.1. Aucun raccordement PostgreSQL ; étape 136 non engagée.**
