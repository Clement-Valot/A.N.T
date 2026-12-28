# 143.A — Préparation à la persistance et au multijoueur multiprocessus

Audit statique du 8 novembre2026. **Aucune implémentation, connexion PostgreSQL ou exécution de tests.** Seul ce rapport est créé.

## 1. Synthèse exécutive et verdicts

Le projet possède un adaptateur PostgreSQL de snapshots JSONB avec CAS, un ledger de commandId intégré au snapshot et des échéances absolues sérialisables. Cela constitue une fondation réutilisable. Cela ne constitue pas une exploitation persistante certifiée : les tests SQL identifiés utilisent des exécuteurs simulés, l'audit SQL n'est pas raccordé au commit, les sessions et le hub sont locaux au processus, et le scheduler validé refuse explicitement PostgreSQL.

Deux processus peuvent restaurer la même partie sur deux ports distincts. Le CAS protège une version d'état ; il ne désigne pas son propriétaire, ne révoque pas le socket d'un autre processus et n'achemine pas ses projections. Une seule création via INSERT ne garantit pas un seul gestionnaire ultérieur.

**Écarts indispensables à arbitrer avant implémentation :** le mandat cite Express/Prisma et M1.1–M1.6 ; les sources accessibles emploient **Fastify/@fastify-websocket, pg et Drizzle**. Aucun schéma Prisma, historique de migrations ou contrat M1 autonome n'a été identifié. Il faut confirmer la stack à conserver et fournir les contrats manquants ou accepter explicitement les contrats consolidés disponibles comme base. Aucun remplacement par Express/Prisma n'est autorisé ou réalisé par cet audit.

| Objet | Verdict143.A |
|---|---|
| Certification navigateur mémoire isolée supervisée142.J | **GO conservé** pour sa version/périmètre, pas étendu |
| Préparation technique d'un MVP persistant | Fondations présentes, **PARTIEL**, chemin proposé ci-dessous |
| Démarrer immédiatement143.B comme implémentation | **NO-GO avant validation/arbitrage explicite** : stack, référentiel et environnement de tests persistants à décider |
| Exploitation publique | **NON AUTORISÉE** |
| Déploiement persistant multiprocessus | **NO-GO maintenu** |

La recommandation minimale est d'abord un **serveur persistant à propriétaire unique**, dans un environnement neuf dédié, puis éventuellement plusieurs processus possédant des **parties différentes**. Neuf joueurs multijoueurs n'impliquent pas neuf processus. Le mode actif/actif sur une même partie est un chantier distinct, non nécessaire au premier MVP persistant.

## 2. Sources, disponibilité et limites de l'audit

Sources lues : [décision navigateur142.J actualisée](DECISION-CERTIFICATION-NAVIGATEUR-142J.md), [campagnes142.I](CAMPAGNES-CERTIFICATION-FINALE-142I.md), [journal LOCKED](../decisions/DECISION-LOG.md), contrats [M3.1](../technical/M3.1-multiplayer-server-foundation.md), [M3.4](../technical/M3.4-persistence-concurrency.md), [M3.5](../technical/M3.5-presence-timeouts-recovery.md), [M3.7](../technical/M3.7-server-lock.md), [WebSocket](../technical/WEBSOCKET-CONNECTIONS.md), [reprise administrative](../technical/M4.6-B-controlled-round-end-resume.md), [création atomique118](../market/CREATION-PARTIES-SECURISEE.md), [lot135.C-A](../market/TIMEOUTS-PERSISTANCE-135C-A.md), [STOP135.C-B](../market/TIMEOUTS-RACCORDEMENT-135C-B.md), [scheduler isolé135.C-B1](../market/TIMEOUTS-ISOLES-135C-B1.md).

Code examiné en lecture seule : service/repository/hub, persistance/schéma SQL/Drizzle, création/restauration, transport/http, deadlines/policy, schedulers relatif et isolé, lanceur historique, lanceurs isolés, CLI de reprise et tests associés. Aucun module du projet importé ou exécuté.

| Source demandée / précision | Constat et conséquence |
|---|---|
| M1.1–M1.6 | Le journal mentionne leur validation, mais aucun fichier autonome correspondant dans l'inventaire du dépôt. Impossible de certifier leur conformité détaillée sans les textes. M3/M2 ne sont pas présentés comme des originaux reconstitués |
| Prisma/migrations | Aucun `schema.prisma`, configuration Prisma ni répertoire/historique de migrations identifié hors dépendances/artefacts. Disponibles : `schema.sql` et `db-schema.ts`. L'état réel d'une base déployée n'est pas inspecté |
| Express | Pas le serveur actuel : `http.ts` importe Fastify ; manifeste serveur Fastify/pg/Drizzle/Zod |
| M3-RC-checklist.json | Statuts historiques PENDING, non réécrits. Les tests mémoire/réseau/Chrome ont depuis réussi ; cela ne clôt pas `drizzle_postgres_live_cas` ou l'audit des logs réels |
| Décision nommée142J-R2 dans le mandat | Le rapport local porte142J-R1 pour l'acceptation de la limite ; les quatre verdicts cités sont identiques. L'audit reprend leur substance sans inventer une seconde décision ni renommer le journal |

Priorité : arbitrages LOCKED récents applicables à la version, contrats consolidés, code constaté, rapports d'exécution. Les réserves anciennes sur les durées sont remplacées par P1–P6/139.B ; aucun nouveau délai n'est proposé. L'absence de documents ou l'écart de stack sont des blocages de cadrage, pas la preuve d'un défaut de gameplay.

## 3. Inventaire des composants existants

| Composant | Fichier/fonction | État réel |
|---|---|---|
| État authoritative | `packages/game-core/src/index.ts`, `GameState` | Partie/joueurs/identités privées, scores, missions, cartes/piles, carnets, historique, `processedCommands`, `rulesetVersion`, `deadlines?` dans le snapshot |
| Contrats joueur | `packages/protocol/src/index.ts` | Enveloppe commandId/gameId/playerId/expectedGameVersion, résultats et GameView ; pas de contrat de routage distribué |
| Repository | `apps/server/src/index.ts`, `GameRepository` | get, put, compareAndSwap ; mémoire fourni, interface réutilisée par PostgreSQL |
| SQL | `persistence.ts`, `PostgresGameRepository` | Lecture JSONB, UPSERT inconditionnel `put`, UPDATE conditionnel CAS ; aucune transaction multi-écriture générique |
| Schémas | `schema.sql`, `db-schema.ts` | Deux tables et index ; SQL brut et description Drizzle, pas Prisma ni chaîne de migrations |
| Création | `local-game-creation.ts` | INSERT ON CONFLICT DO NOTHING ; conflit explicite ; restauration sans réinitialisation |
| Orchestration | `index.ts`, `automatic-phases.ts` | Commande + transitions + ledger + deadlines préparés avant CAS unique ; diffusion après succès |
| Audit SQL | `persistence.ts`, `PostgresAuditLog` | Classe append disponible ; aucun appel dans le service/lanceur examiné |
| Fenêtres persistables | `deadline-state.ts`, `deadlines.ts`, `deadline-policy.ts` | Métadonnées versionnées dans JSON, dates absolues et gardes ; expireDeadline authoritative |
| Scheduler moderne | `isolated-scheduler.ts` | Propriétaire local globalThis, dépôt mémoire possédé, réconciliation après CAS, arrêt propre ; activation PG expressément interdite |
| Scheduler ancien | `timeouts.ts`, `TimeoutScheduler` | Timer relatif et applyTimeout historique ; non raccordé au lanceur, impropre à la restauration moderne sans adaptation |
| WebSocket | `transport.ts`, `http.ts` | Zod, principal authentifié, connexion unique par hub local, ACK tardif expurgé, lifecycle Fastify |
| Sessions | `scripts/dev-server.ts`, `isolated-server.ts` | Maps mémoire, nouveaux jetons à chaque lancement/restauration ; pas de registre durable partagé |
| Lanceur persistant local | `scripts/dev-server.ts` | Pool pg local, restauration/création, jetons imprimés pour opérateur ; avertissement local-only ; aucun scheduler moderne |
| Administration | `round-end-admin*.ts`, `resume-round-end.mjs` | Preview read-only, confirmation, CAS/transaction ciblés ; processus séparé sans hub ni diffusion |
| Client | React/Zustand, CommandRecovery | Projection-only, version/session guard, enveloppe originale en mémoire, récupération explicite ; pas stockage durable de l'intention locale |

## 4. Persistance PostgreSQL : garanties et lacunes

### Modèle réellement présent

`ant_game_snapshot` : `game_id` clé primaire, `version`, `state_json` JSONB, `updated_at`. Les joueurs ne sont pas une table séparée : ils sont dans le JSON authoritative. Les secrets sont donc aussi dans ce JSON et dans ses sauvegardes ; seuls les appels de projection décident ce qui sort vers un client.

`ant_game_event` : id, game_id, game_version, command_id unique globalement, player_id, command_type, created_at. C'est une métadonnée d'audit, **pas** un journal complet d'événements de domaine permettant de reconstruire toute la partie. Aucun replay intégral depuis cette table ne peut être promis. Les historiques privés fonctionnels sont conservés dans le snapshot.

Le SQL brut impose `version>=0` ; la description Drizzle n'exprime pas cette CHECK. Sans consulter une base ni une chaîne de migrations, impossible de savoir quelle définition a effectivement été appliquée. Alignement à examiner dans un lot autorisé, pas migration silencieuse.

### Atomicité et idempotence

`AuthoritativeGameService.executeCandidate` lit l'état, teste d'abord le ledger, puis la version ; applique moteur/orchestrateur/deadlines dans un candidat, ajoute le commandId et appelle **un CAS** sur la version pré-commande. La requête SQL CAS met version et JSON dans le même UPDATE conditionnel. Le ledger et les effets de la commande sont ainsi dans la même écriture de snapshot. Deux candidats d'une même version ne peuvent pas tous deux remplacer cette version si l'adaptateur et la base respectent cette requête.

Après conflit, le service relit et reconnaît le même commandId si le gagnant l'a enregistré ; sinon VERSION_CONFLICT. Un ACK perdu ne justifie pas une nouvelle intention. La liste ne stocke que des IDs : le test `command-idempotence` précise qu'un payload différent sous ID déjà accepté n'est pas exécuté, mais que le ledger ne vérifie pas l'égalité du payload. Ne pas modifier cette sémantique sans analyse/validation du contrat.

Limites :

- `get` lit colonne version et JSON mais renvoie le JSON sans comparer les deux ni valider globalement son schéma/id ; le CLI administratif effectue, lui, ce contrôle. Une incohérence persistée peut donc passer par le repository normal sans diagnostic explicite.
- `put` est un UPSERT avec écrasement. La création historique corrigée utilise maintenant l'insert-only et le service les CAS ; le risque est un futur usage de `put`/outil hors de ces chemins. Ne pas affirmer que le lanceur courant écrase déjà une partie.
- Aucun audit SQL n'est appelé par le commit normal. La classe append séparée et son ON CONFLICT ne constituent pas un audit atomique. Un futur raccordement après le CAS aurait une fenêtre de crash entre snapshot et audit ; un raccordement avant pourrait créer un audit sans commit.
- Pas d'outbox ni de mécanisme durable de rattrapage de diffusion. Crash après commit avant broadcast/ACK : le snapshot/ledger peuvent être bons mais un client restant connecté à un autre processus n'est pas notifié.
- `command_id` est unique globalement dans l'audit SQL, alors que le ledger est dans chaque partie. Une collision interparties ne doit pas supprimer silencieusement une entrée d'audit ; portée de la clé à confirmer avant raccordement.

### Restauration et preuve existante

`loadOrCreateLocalGame` renvoie l'état existant sans nouveau tirage, changement de catalogue, seed ou version de règles. Les nouvelles créations seules choisissent le catalogue ; défaut historique maintenu. JSONB sait transporter les champs optionnels d'historique/deadline sans colonne nouvelle. Cela ne prouve ni la validité de toutes anciennes sauvegardes ni la durabilité d'une base réelle après crash.

Tests identifiés : `local-game-creation.test.ts` (arbitre SQL simulé), `official-market-integration.test.ts` (trois seeds, restauration entre manches, stock simulé), `command-idempotence.test.ts` (nouvel adaptateur/service sur JSON simulé), `deadlines.test.ts` (aller-retour via adaptateur avec exécuteur simulé), `round-end-admin.test.ts` (client SQL simulé). Les tests réseau utilisent mémoire. **Aucune preuve de deux processus sur PostgreSQL réel, crash serveur/base, transaction audit, backup-restauration ou migration n'est obtenue dans cet audit.**

## 5. Concurrence multiprocessus

Scénario statique : A et B démarrent avec le même gameId existant et des ports différents. Chacun charge le snapshot, crée ses jetons, son hub et son service ; aucun verrou de propriété n'est acquis. Les deux peuvent soumettre des candidats CAS. Le snapshot conserve un gagnant par version, mais les deux hubs continuent de s'estimer actifs ; présence, diffusion et révocation globale divergent.

Les commandes et expirations calculent des candidats avant CAS ; un perdant peut recalculer/revalider. Il faut viser **effet commis une seule fois**, pas prétendre qu'aucun calcul spéculatif ne sera jamais répété. Le CAS ne garantit pas l'exclusivité réglementaire P6 d'ordonnancement d'une partie.

Les Maps de tirages spéculatifs `coverDraws`/`expiryDraws` sont locales ; un autre processus peut calculer un tirage candidat différent. Seul le tirage commis doit devenir authoritative, être restauré sans reroll et ne pas produire d'observation privée d'un candidat perdant. La preuve multiprocessus manque ; ne pas confondre ce risque avec un oracle déjà reproduit.

Un verrou de port, sticky sessions de navigateur, singleton globalThis ou verrou JavaScript ne réserve pas une partie dans un stockage partagé. Un verrou scheduler seul ne protège pas les commandes, présence, scripts administratifs et autres writers.

## 6. Scheduler et restauration des délais

Les fenêtres contiennent schemaVersion/generation, id, gameId, round, phase, scope, activePlayerId éventuel, startedAt/durationMs/expiresAt et décisions. `checkedDeadlineState` refuse les métadonnées invalides ; `reconcileDeadlines` ne renouvelle pas les décisions individuelles et ne crée pas rétroactivement de date dans un ancien snapshot sans suivi.

| Phase | Délai LOCKED | Expiration existante |
|---|---|---|
|MISSION_DRAFT|90s commune|Choix uniforme d'une paire admissible privée non verrouillée|
|PREPARATION|30s commune|PASS des absents|
|MARKET|20s par joueur actif|Composant admissible abordable aléatoire au prix moteur, sinon PASS|
|MILITARY_PROGRAMMING|30s commune|EXERCISE absent|
|ACCUSATION_WINDOW|25s commune|Accusation PASS ; intervention Stratège décision indépendante, même date, passage sans charge|
|TRUTH_PHASE|90s commune|Fallback puis finalisation quand tous verrouillés|

`expireDeadline` relit fenêtre/décision/date, refuse avant échéance et obsolètes, exécute le fallback puis l'orchestrateur et un CAS ;16 tentatives bornées. L'ancienne `applyTimeout` ignore les parties suivies. P5 : une commande tardive peut gagner si le timeout n'a pas encore commis ; ne pas changer cette règle en ajoutant un rejet client ou un timestamp d'arrivée.

Scheduler isolé : hook après CAS gagnant, relecture, un timer par partie/fenêtre, décisions encore attendues, token anti-ancien timer, file locale et arrêt attendant les opérations engagées. Erreur/conflit persistant bloque avec diagnostic ; pas de nouvelle échéance entière pour cacher l'erreur. Son propriétaire est global au processus et son repository mémoire privé ; il refuse pg et le lanceur historique. Il ne faut pas lever ce garde-fou pour en faire un scheduler persistant.

P2 : temps écoulé pendant arrêt compte ; au retour, traiter seulement la fenêtre expirée connue, puis une nouvelle fenêtre reçoit son délai entier au nouveau commit. Pas neuf tours rétroactifs immédiats inventés. P3 : snapshot sans échéance reste sans échéance ; activation administrative ciblée à arbitrer, pas au login. Lancement historique actuel : pas de suivi initial demandé par `loadOrCreateLocalGame` et pas de scheduler attaché ; relire un snapshot doté de dates ne suffit pas à armer quoi que ce soit.

Il manque un mécanisme persistant de propriété, découverte des parties à reprendre et réconciliation après commit/reprise, ainsi qu'une preuve avec arrêt brutal. Le chemin mémoire validé reste inchangé. Le scheduler relatif ancien ne doit pas devenir un raccourci de restauration.

## 7. WebSocket, authentification, ACK et secrets

Dans un processus, `RealtimeGateway` valide Zod, principal↔enveloppe, identité exacte de connexion du hub avant engagement. Il revérifie au retour pour expurger un ACK tardif. Les écritures de présence sont sérialisées localement par joueur avec retry borné ; fermeture tardive n'enlève pas le successeur. `ConnectionHub.broadcastProjected` appelle la projection par destinataire ; GameState complet jamais envoyé.

Entre processus, aucune Map n'est partagée : A ne connaît ni la révocation ni les sockets de B. Aucun bus, routage propriétaire, LISTEN/NOTIFY ou polling durable n'est raccordé dans les chemins examinés. Une commande commise sur A n'est diffusée qu'à son hub. L'admin ROUND_END, processus séparé, ne diffuse pas non plus, limite déjà documentée.

Les jetons des lanceurs sont aléatoires mais stockés dans une Map mémoire ; au redémarrage ils sont remplacés et les anciens ne peuvent plus s'authentifier auprès de ce nouveau processus. La restauration du GameState préserve le ledger, pas les credentials de reconnexion. Une procédure de réauthentification durable ou de réémission contrôlée est donc nécessaire pour le MVP persistant. Choix à arbitrer : registre de sessions durables avec jetons hachés, ou autre méthode signée/administrée justifiée ; ne pas installer une infrastructure d'identité implicitement.

La récupération après ACK perdu doit conserver le contrat actuel : même enveloppe, lecture du ledger sur l'instance propriétaire, vue du joueur authentifié fraîche. Un résultat duplicate ne doit pas contourner la révocation ; un ancien token ou socket ne doit pas recevoir le résultat privé d'un successeur.

**142J-R1 reste strictement bornée à la mémoire isolée supervisée.** Pour une exploitation publique, l'affichage de révocation sans signal devra être cadré séparément. La réserve ne permet jamais d'accepter les commandes révoquées ni les projections vers l'ancienne connexion.

## 8. Exploitation : faits et éléments non vérifiables

Le lanceur local appelle un test de connexion, restaure/crée, puis écoute en loopback ; ses paramètres et son commentaire sont locaux, pas une configuration publique générique. Il imprime les URL à jeton de session ; le script TEST utilise une saisie Read-Host non masquée. Fastify active le logger par défaut ; pas de configuration explicite de rédaction de l'URL/query token dans `buildServer`. **Risque de logs sensibles**, pas preuve qu'un journal réel a divulgué un secret : aucun log ou secret d'une instance n'a été consulté.

`/health` renvoie ok sans contrôle du stockage, du propriétaire ou de l'état du scheduler. L'arrêt normal ferme app/pool ; pas de procédure complète démontrée de retrait de readiness, attente de tous commits engagés, perte du propriétaire et reprise. Les diagnostics du scheduler isolé ne sont pas l'observabilité d'un déploiement persistant.

Aucune procédure de backup/restore PG, exercice de restauration, chaîne de migrations versionnée, RPO/RTO, rétention, chiffrement/contrôle d'accès aux sauvegardes, rotation de sessions, métriques/alertes ou rollback déploiement n'est identifiée dans les chemins audités. Cela ne signifie pas qu'un administrateur ne possède aucun outil externe : **ces garanties d'exploitation ne sont pas vérifiables depuis le dépôt et aucune machine/base n'a été inspectée**.

Le retour arrière devra être conçu avant migration : compatibilité ascendante des snapshots/versions, sauvegarde contrôlée et restauration sur une nouvelle cible de test. Restaurer un ancien snapshot de partie sur une instance encore active peut effacer ledger et effets et réexécuter des intentions : ne pas proposer ce geste comme rollback sûr.

## 9. Matrice des risques

P0 = sécurité/intégrité bloquante si la topologie proposée l'expose ; P1 = indispensable pour exploiter de façon persistante ; P2 = amélioration après garanties essentielles. Les scénarios sont statiques, non exécutés sur des données existantes.

| Risque / gravité | Cause et composant | Protection existante | Manque | Validation nécessaire |
|---|---|---|---|---|
|R01 Écrasement/perte — P0|Writer utilise `put` au lieu du CAS|Création insert-only ; service CAS|Frontière de writers et interdiction d'UPSERT d'une partie existante sur chemin runtime|Tous chemins create/restore/admin ; tentative d'écrasement refusée, état inchangé|
|R02 Commande répétée — P0|Crash après commit avant ACK ; autre processus reprend|Ledger dans même JSON/CAS ; replay avant version|Preuve PG réelle, perte de réponse de commit et reprise d'identité|Même ID sur deux connexions/processus ; un débit/effet, duplicate après relance|
|R03 Deux propriétaires — P0|Même gameId, deux processus/ports|CAS par version seulement|Propriété exclusive qui couvre tous les writers|Deux lancements, un seul propriétaire ; ancien propriétaire incapable de commettre|
|R04 Double résolution/ancien timer — P0|Deux schedulers ou reprise incorrecte|windowId/decisionId/date/CAS|Ownership persistent et reprise/réconciliation|Course timeout/manuel, crash et timer obsolète : un effet, même échéance|
|R05 Révocation globale absente — P0|Hub/présence locaux sur deux processus|Révocation locale par référence|Routage ou registre de propriété/connexion global à la partie|Ancien socket sur A refusé après connexion B ; aucun ACK/vue privé tardif|
|R06 Projections périmées — P1|Commit A non diffusé vers clients B|Version guards et resync client|Livraison/rattrapage interprocessus ou confinement des clients chez l'owner|Crash après commit avant publication, rattrapage de dernière version sans fuite|
|R07 Session perdue — P1|Map tokens détruite au redémarrage|Principal auth et tokens opaques|Réauthentification/restauration durable autorisée|Reconnexion après interruption avec ancienne intention sans usurpation|
|R08 Audit partiel/absent — P1|Append SQL non raccordé ; séparation de writes|Classe audit, contrainte unique|Transaction snapshot+audit/outbox si exigés ; portée clé|Fault injection entre writes : tout ou rien, audit une fois|
|R09 Snapshot incohérent — P1|JSON/version/id/schéma divergent ; lecteur normal sans contrôle|CLI vérifie colonne/JSON ; validators ciblés|Validation de chargement et erreurs sûres, sans réparation implicite|Anciennes/modernes/corrompues/versions inconnues, aucun rewrite|
|R10 Deadlines perdues — P1|Pas de scheduler/discovery sur lanceur persistant|Dates sérialisées, pas de prolongation|Démarrage du propriétaire et armement après reprise|Snapshot futur/dépassé/sans dates ; nouveaux délais entiers, pas rattrapage rétroactif|
|R11 Fuite logs/backups — P0 public|URL à token/log HTTP ; snapshot secret|Projection client et erreurs réseau génériques|Redaction, droits/rétention et gestion credentials|Scanner logs de test avec sentinelles privées ; aucune valeur/token, backup accès refusé aux non-autorisés|
|R12 Migration/rollback incompatible — P0|Pas de chaîne versionnée ; restore ancien ledger|Ruleset immuable, compatibilité fixtures|Plan versionné et procédure hors instance active|Migration sur copie fictive, vieux/nouveau reader, retour arrière sans replay économique|
|R13 Échec stockage non observé — P1|Health toujours vert ; exceptions après commit|Erreur réseau générique, recovery existante|Readiness propriétaire/DB, métriques et état incertain|DB indisponible/commit ambigu/broadcast défaillant : pas faux succès ni boucle aveugle|
|R14 Collision audit interparties — P1|Unique command_id globale vs ledger par partie|IDs opaques, idempotence dans snapshot|Décision de scope et collisions explicites|Même ID fictif dans deux parties, pas de suppression silencieuse d'audit|
|R15 Régression gameplay/confidentialité — P0|Adaptation infrastructure modifie ordre/date/version/messages|Certification142 et tests appariés|Non-régression sur nouvel adaptateur et surfaces avant révélation|Campagnes A/B,39 réseau, D/M, coûts/PM/charges et versions comparés|
|R16 Capacité/volume — P2|JSONB complet+ledger croissant ; pas limites explicites dédiées|Partie9 manches bornée|Mesures et seuils d'exploitation, politique de rétention|Charges neuf joueurs et plusieurs parties, latence sans dépasser les engagements LOCKED|

## 10. Architecture cible minimale proposée

### Étape cible1 : persistance supervisée, un propriétaire

**Recommandation à valider, pas stack imposée : conserver Node/TypeScript + Fastify/WebSocket + pg/Drizzle + PostgreSQL + React/Zustand et les tests existants.** Passer à Express/Prisma n'apporte pas en soi ownership, audit atomique ou routage ; ce serait une migration séparée à justifier. Aucun Redis/Kafka/broker supplémentaire requis pour ce premier palier.

Un runtime dédié neuf possède les commandes, présence, hub et scheduler des parties qui lui sont attribuées. PostgreSQL porte snapshots/ledger/dates ; le runtime restaure/valide sans recréer ni convertir les parties. Toutes les écritures, y compris administration, doivent respecter le même propriétaire. Un second propriétaire doit être refusé, pas seulement découragé par convention de lancement.

Une réservation PostgreSQL par session dédiée (`pg_try_advisory_lock`, par exemple) peut être étudiée sans ajouter de colonne, **à condition** de lier la capacité d'écriture et la durée de propriété à la même connexion, et d'arrêter tout engagement à sa perte. Verrouiller sur une connexion A puis continuer les écritures sur un pool indépendant B ne suffit pas. La forme exacte, les outils admin et la clé de verrou doivent être validés et testés ; aucune requête de verrou exécutée ici.

Si une reprise distribuée avec bail/expiration est demandée, il faut un fencing monotone **vérifié par toutes les écritures**, pas seulement par le timer. Un epoch peut nécessiter un schéma/contrat interne supplémentaire et donc une autorisation de migration. Ces deux options ne sont pas déclarées équivalentes ni choisies silencieusement. Une première version sans bascule automatique peut être moins complexe mais ne promet pas haute disponibilité.

Le commit de référence reste : lire/valider → moteur et transitions → ledger+dates → CAS/transaction gagnante → projections privées. Si l'audit SQL est obligatoire, prévoir une transaction sur le même client SQL et un contrat de commit interne fournissant la métadonnée de commande, sans inventer ces informations depuis le seul JSON. Toute modification de l'interface de repository/service doit être présentée avant intervention ; aucun changement de protocole joueur nécessaire supposé.

Le scheduler persistant sera un adaptateur de lifecycle propriétaire, réutilisant `expireDeadline` et les dates existantes. Il ne remplace pas le scheduler mémoire et ne désactive pas ses garde-fous. Les lectures/login ne changent pas de délai. Les sessions devront être réauthentifiables après reprise selon un choix explicite ; préserver les enveloppes et projections existantes.

### Étape cible2 : plusieurs processus, une partie par propriétaire

Privilégier la répartition de parties : tous les sockets d'une partie et toutes ses commandes/timeouts sont routés vers son propriétaire. Le routage doit échouer fermé si propriétaire inconnu/perdu ; ce n'est pas une simple affinité d'un navigateur. Un routeur commun éventuel ou mapping statique peut éviter un bus pour les premiers essais, mais doit être explicitement testé et ne pas déduire l'identité du corps d'une commande.

Une bascule d'owner exige état partagé de propriété et réauthentification/session/révocation cohérente. Si des gateways multiples restent autorisées pour une même partie, il faudra alors un mécanisme explicite de routage et publication/rattrapage. PostgreSQL peut être étudié avant un nouveau broker : notification de **gameId/version non secret** comme simple réveil, suivie d'une relecture et projection locale autorisée. LISTEN/NOTIFY seul n'est pas durable ; il faut rattrapage par version/relecture ou outbox selon garanties retenues. Ne jamais diffuser un GameState ou une GameView privée générale dans un canal partagé.

Le mode plusieurs writers actifs pour une même partie, sans owner commun des connexions, n'est pas recommandé pour ce MVP. CAS seul n'en ferme pas les risques. Aucune promesse de bascule, routage ou notification n'est déjà certifiée.

## 11. Arbitrages nécessaires

| Décision | Question explicite | Recommandation non adoptée |
|---|---|---|
|A1 Référentiel/stack|Confirmer Fastify/pg/Drizzle du dépôt, ou imposer Express/Prisma par un lot distinct ? Fournir M1.1–M1.6 manquants ou autoriser les contrats consolidés locaux comme base ?|Conserver la stack constatée ; ne pas reconstruire M1|
|A2 Topologie premier palier|Un seul propriétaire persistant supervisé, ou multiprocessus/bascule dès le départ ?|Palier propriétaire unique, puis répartition de parties ; garder P6|
|A3 Propriété et writers|Accepter l'étude d'un verrou PG lié à la connexion, ou exiger un bail fenced ? Qui peut écrire, admin inclus ?|Choisir selon besoin de bascule ; aucun writer hors ownership ; tout changement de schéma soumis à validation|
|A4 Environnement de preuve|Autoriser ultérieurement un PostgreSQL exclusivement dédié aux tests, son cycle de création/destruction et ses versions ?|Cible neuve démontrablement séparée, jamais MAIN/TEST ; aucune installation ou connexion autorisée ici|
|A5 Audit/commit|Audit SQL obligatoire au même commit ? Scope des commandId et métadonnées à retenir, sans secrets ?|Snapshot+ledger restent atomiques ; audit requis dans même transaction, pas append après ; proposer contrat interne avant codage|
|A6 Sessions et public|Quelle réauthentification après arrêt, durée/révocation, provisionnement opérateur ? Qu'exiger avant public pour notification ?|Conserver protocole, décider stockage de sessions séparément ;142J-R1 non transférable au public|
|A7 Exploitation|RPO/RTO, sauvegardes/rétention, responsabilités et critères de reprise/rollback ?|Valeurs à fournir, pas inventer de SLA ; aucun retour arrière sur partie active|

A1 et A4 sont indispensables avant le premier lot de validation SQL ; A2/A3 avant activation d'un runtime/scheduler persistant ; A5/A6 avant leurs lots de stockage/identité. Redis/Kafka, actif/actif, proxy externe et nouvelles dépendances sont des options ultérieures, pas prérequis décidés par ce rapport.

## 12. Plan progressif143.B et suivants — propositions uniquement

Chaque lot nécessite validation préalable ; tout PASS est borné à sa cible de test. Aucun accès aux instances existantes. Une migration ou modification de contrat non approuvée provoque STOP.

| Lot | Objectif, composants et modifications envisagées | Prérequis / risque | Tests obligatoires et PASS/FAIL | STOP |
|---|---|---|---|---|
|143.B Référentiel et preuve SQL dédiée|Après A1/A4 : inventorier schéma réel de la cible neuve ; tests additionnels pour `persistence.ts`, `local-game-creation.ts` ; conserver code runtime initial autant que possible|Environnement de test dédié autorisé ; risque de confusion de base ou de migration implicite|Deux connexions/processus réels : insert unique, CAS même version un gagnant, IDs/JSON/stock/ruleset restaurés ; preuve identité du stockage et zéro accès MAIN/TEST. PASS si garanties SQL réelles, FAIL si overwrite ou retour incohérent|Isolation indémontrable, dépendance requise non autorisée, changement production nécessaire non validé|
|143.C Chargement et commit atomique|`persistence.ts`, schémas, service : validation id/version/JSON ; dessin du commit audit/ledger et restrictions `put` ; schéma versionné seulement après accord|B ; A5 et éventuel contrat interne à valider ; risque double écriture/migration|Injecter échec avant/après UPDATE/audit/COMMIT, perte de réponse de commit ; snapshot+ID+audit tout ou rien, résultat incertain récupérable, pas de double débit ; compatibilité vieux snapshots|Interface publique/schéma ou règle non autorisés ; audit divulgue un secret|
|143.D Propriété exclusive|Nouveau lifecycle propriétaire séparé des lanceurs historiques ; guard de tous writers et outils admin ; mécanisme A3|C +A2/A3 ; risque ancien owner zombie/connexion perdue|Deux processus même partie : un seul propriétaire ; perte connexion, pause/reprise ancien owner, arrêt en cours CAS : aucune écriture ancienne acceptée ; parties distinctes indépendantes|CAS sans garde d'ownership, verrou sur pool indépendant, fencing/migration requis non approuvé|
|143.E Reprise scheduler persistante|Adaptateur dédié : discovery des parties appartenant à l'owner, armement après commit, reprise dates et arrêt ; réutiliser deadlines/expireDeadline|D ; risque délais prolongés ou deux schedulers ; aucune modification des garde-fous mémoire|−1/date/+0, crash avant/après commit, fenêtre dépassée, legacy sans dates, manuel/timeout deux processus ; un seul effet, pas charge Stratège, nouvelle fenêtre entière, GAME_ENDED sans timer|Changement durée/fallback/P6, activation historique implicite ou identité fenêtre perdue|
|143.F Sessions et reconnexion durable|Adaptateur SessionAuthenticator et stockage/mécanisme choisi A6, lifecycle de révocation ; protocole ACK existant préservé|D/E et A6 ; risque credentials/ancien socket|Restart process, token autorisé/révoqué/invalide, ACK perdu déjà accepté/non reçu, même envelope après reprise ; propriétaire/cible/tiers, aucune projection ancien socket ; commandes révoquées refusées|Nouvelle politique produit ou signal public sans arbitrage, secret en log, oracle|
|143.G Plusieurs parties/processus et routage|Mapping d'owners et routage par partie ; rattrapage publication si gateways multiples réellement nécessaires|D–F ; architecture A2 validée ; risque split-brain/messages périmés|A/B processus : même partie inaccessible hors owner, parties séparées ; bascule seulement si prévue, reconnexion et ACK ; versions/messages/présence cohérents et privés|Ajout broker/proxy/dépendance sans accord, plusieurs propriétaires ou vue privée dans bus|
|143.H Exploitation et récupération|Readiness propriétaire/DB/scheduler, logs expurgés, arrêt borné, backup/restore/rollback sur cible fictive, procédures|C–G et A7 ; risque perte ledger/RPO|Panne DB, commit ambigu, arrêt brutal, restauration d'une sauvegarde sur nouvelle cible ; inventaire physique, ledger/deadlines/secrets conservés ; sentinelles absentes des logs ; SLA seulement ceux approuvés|Données existantes nécessaires, restore destructif ou garantie impossible non signalée|
|143.I Certification persistante supervisée|Rapport indépendant et preuve de non-régression de la nouvelle version ; aucune publication automatique|Lots précédents PASS, sources figées ; risque extension indue de142|Vitest/TS, vrai PG/processus,39 W adaptés sans affaiblissement, A/B neuf clients/neuf manches, D/M ACK ; crashes/reprises PG et ownership. Tous critères obligatoires liés aux preuves ; verdict distinct public|FAIL secret/intégrité, manifestes divergents, manque obligatoire ou autorisation refusée|

Les noms de lots futurs sont des propositions de découpage, pas des engagements réalisés. Les tests existent à créer dans des stockages fictifs neufs, pas à exécuter ici. Si A2 choisit un premier palier strictement monoprocessus, G peut rester différé ; aucune certification multiprocessus ne doit alors être annoncée. Les preuves navigateur anciennes ne doivent pas être systématiquement rejouées pour une simple modification documentaire ; elles doivent l'être pour une évolution runtime pertinente selon l'analyse d'impact et le gel de source.

## 13. Critères futurs de certification persistante

| Critère obligatoire futur | État143.A | Preuve à obtenir |
|---|---|---|
|Référentiel et stack explicitement approuvés|**BLOCKED pour implémentation**|A1, originaux ou base consolidée autorisée|
|PostgreSQL dédié et schéma versionné validé|**NON PROUVÉ**|B, identité/isolement et preuve SQL réelle|
|Snapshots/ledger/audit conformes et atomiques|**PARTIEL**|CAS/ledger présents ; audit/récupération de commit réel à démontrer|
|Propriétaire unique et ancien writer neutralisé|**ABSENT du chemin partagé**|D, vrais processus et perte de propriété|
|Deadlines restaurées et expirées une seule fois|**PASS mémoire / NON PROUVÉ PG**|E, dates après arrêt, courses et legacy sans activation implicite|
|Réauthentification et sessions après restart|**NON PROUVÉ**|F ; pas seulement nouveau token imprimé par opérateur|
|Routage/révocation/projections interprocessus|**ABSENT/NON PROUVÉ**|G si ce périmètre est retenu|
|Backups, restauration et retour arrière sûrs|**NON VÉRIFIABLE depuis le dépôt**|H sur cible dédiée, exigences A7|
|Observabilité et confidentialité des logs|**PARTIEL / risque identifié**|H, pas de jetons ni snapshots secrets dans les logs|
|Gameplay/ACK/versions/D-M inchangés|**Référence mémoire certifiée seulement**|I sur nouvel adaptateur/architecture et source figée|
|Autorisation publique et réserve142J-R1|**NON AUTORISÉE**|Décision distincte ; aucune extension depuis certification mémoire|

Le comportement certifié142.J est la référence : SHA-256 des345 fichiers `ad0a494d45e1cfad58d66af4d9efc547b8c98fa1949814f129f0cd9b26faf400`, deux campagnes A/B GAME_ENDED,1545 Vitest,39 W,TS,12 Chrome. Ce sont des résultats antérieurs, **aucun n'est relancé ou attribué à143.A**. Les changements d'infrastructure devront préserver règles, ordre de résolution, effets économiques, commandId/ACK, projections secrètes, versions et restaurations. Un nouveau runtime persistant aura son propre manifeste et sa propre preuve ; il n'hérite pas automatiquement du GO mémoire.

## 14. Décision et demandes avant143.B

**NO-GO pour démarrer maintenant l'implémentation persistante.** Audit et plan prêts à validation ; il manque une décision explicite sur les divergences de référentiel/stack et sur la cible de preuve SQL. Aucun schéma Prisma absent n'est simulé, aucun contrat M1 n'est reconstruit. La proposition minimale est de conserver les composants réellement présents et de commencer par une preuve PostgreSQL exclusivement dédiée, puis propriété unique avant tout scheduler persistant.

Demandes prioritaires :

1. Confirmer **Fastify/pg/Drizzle** ou demander un cadrage distinct **Express/Prisma** ; fournir M1.1–M1.6 ou autoriser explicitement l'usage des contrats consolidés locaux pour le prochain lot.
2. Définir/autoriser séparément l'environnement PostgreSQL de test neuf, sans MAIN/TEST ; aucune connexion ou installation n'est incluse dans cette demande d'audit.
3. Choisir ensuite le premier palier : **propriétaire persistant unique supervisé** recommandé, ou exigences de bascule/multiprocessus immédiates. Valider le mécanisme d'ownership avant son implémentation et toute modification de schéma.

L'absence d'information indispensable est consignée ; aucune hypothèse n'est transformée en autorisation. **NO-GO déploiement persistant maintenu ; exploitation publique NON AUTORISÉE.**

## 15. Confirmation d'isolation et arrêt

Seule modification : création de `docs/audits/AUDIT-ARCHITECTURE-PERSISTANTE-143A.md`. Aucun code, test, contrat de gameplay, fichier de configuration, dépendance, schéma SQL/Drizzle/Prisma ou migration modifié. Aucun serveur, scheduler, Vitest, TypeScript ou Chrome lancé ; aucune commande SQL, connexion PostgreSQL, sauvegarde existante, session réelle ou log d'instance consulté. Aucune intervention MAIN/TEST, aucun déploiement.

Les recherches de fichiers sans résultat et quelques chemins de tests/configurations non existants ne sont pas des tests rouges ; les fichiers réellement présents ont été identifiés par l'inventaire. Aucun contrôle des ports ou processus historiques exécuté ; les nettoyages des campagnes142 restent des preuves antérieures, non réattestées.

**STOP après le rapport143.A.143.B non commencé. Attendre validation et arbitrages explicites avant toute implémentation.**
