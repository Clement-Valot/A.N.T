# 143.B-R7 — préparation minimale de propriété authoritative persistante

9 novembre 2026, Europe/Paris. **Actualisation 143B-R8 : PASS pour la préparation locale uniquement**, détaillée en sections 11–18. Les sections 1–10 conservent le constat historique R7 PARTIEL. L'arbitrage R8 clôt la question d'horodatage ; les 14 scénarios et les ponts de mutations système sont préparés. Ni sécurité PostgreSQL ni concurrence multiprocessus démontrées : aucun accès base, migration ou activation. Le déploiement persistant multiprocessus reste NO-GO.

## 1. Préflight et décisions

Cahier R7 joint lu intégralement. Sources examinées : [fondations R1–R4](FONDATIONS-PERSISTANCE-143B.md), [architecture 143.A](AUDIT-ARCHITECTURE-PERSISTANTE-143A.md), [certification 142.J](DECISION-CERTIFICATION-NAVIGATEUR-142J.md), six contrats `docs/technical/M1.*-RECONSTRUIT-*.md`, persistance/schémas SQL/Drizzle, service authoritative, création, tests d'idempotence et de deadlines. Aucun module de propriété existant retrouvé avant préparation. Aucune contradiction métier LOCKED nouvelle identifiée. Les six M1 restent des reconstructions ; aucune nouvelle autorité documentaire ne leur est attribuée.

Décisions conservées : Fastify/pg/Drizzle, cible dédiée `C:\ANT.local\postgres-143b`, aucun bypass d'ownership (R4), rôles séparés R5, journal atomique R6 tels qu'énoncés dans R7. Aucun document distinct R5/R6 plus détaillé identifié dans le rapport existant ; les exigences reçues dans R7 sont appliquées sans inventer une décision historique supplémentaire.

Les writers actuels restent ceux de la section 15.3 des fondations : service commande/présence/timeout, création insert-only, repository CAS et UPSERT, audit séparé, CLI administratif. **Aucun n'est modifié ou raccordé dans R7.** L'ancien adaptateur ne satisfait pas le fencing ; il n'est pas promu en adaptateur protégé. Un import de type `SqlExecutor` réutilise le contrat SQL existant ; aucun import d'exécution du service, du transport ou du scheduler dans le nouveau module.

Les dépendances existantes suffisent pour le code local : TypeScript, Vitest ; futur worker utilise pg et tsx déjà disponibles. Aucun ajout de package/lockfile ni installation. Le nouveau chemin ne fait l'objet d'aucun import par les lanceurs historiques, constat confirmé par recherche de références. La certification 142.J reste celle de sa version SHA historique, pas une certification de ces nouveaux fichiers.

## 2. Fichiers préparés

Tous les fichiers suivants sont nouveaux ; les corrections intermédiaires concernent seulement ces fichiers nouveaux.

| Fichier | Contenu |
|---|---|
|`apps/server/src/ownership143b.ts`|Capacité de session dédiée, lifecycle, queue, transactions, commandes et configuration inactive|
|`apps/server/src/ownership143b.test.ts`|15 tests unitaires utilisant un modèle SQL explicitement simulé|
|`apps/server/sql/143b/000-roles.PREPARED.sql`|Bootstrap proposé de rôles/propriété/droits, sans secrets, non exécuté|
|`apps/server/sql/143b/001-ownership.PREPARED.sql`|Schémas privés, ownership, snapshot, audit, fonctions contrôlées et ACL préparés|
|`tests/persistence143b/sql-static.test.mjs`|3 tests textuels SQL ; pas un parseur PL/pgSQL|
|`tests/persistence143b/worker.mjs`|Worker Node dédié, session pg distincte, opérations et attaques SQL de test, inactif sans garde explicite|
|`tests/persistence143b/run.mjs`|Parent à deux processus OS, barrières IPC, assertions de smoke, arrêt des seuls enfants créés|
|`tests/persistence143b/PLAN.md`|S01–S14 conservés, préconditions, observateurs, limites et cas encore à automatiser|
|Ce rapport|Résultats et limites de R7|

Aucun fichier de code existant, protocole, GameView, React, moteur, scheduler, catalogue, contrat, script historique ou migration existante modifié. Les schémas historiques `schema.sql` et `db-schema.ts` restent intacts ; les nouveaux SQL ne sont référencés par aucun runner/migrateur automatique. Le SQL préparé est la définition du nouveau chemin dédié, pas une migration déjà appliquée ni une duplication active de tables existantes.

## 3. Architecture TypeScript préparée et testée localement

`OwnedGamePersistence.acquireOwnership(factory, gameId)` exige une factory de connexions dédiées ; elle ne prend pas le Pool historique. Les opérations `verifyOwnership`, `renewOwnership`, `releaseOwnership`, `read`, `create`, `executeAuthoritativeMutation` réutilisent `SqlExecutor`, les types GameState et les candidats issus des fonctions pures existantes. Pas de deuxième moteur ni de nouvelle résolution métier.

L'identifiant d'owner et la génération viennent de la fonction SQL, pas du joueur. Une factory doit fournir un backend neuf ; un WeakSet refuse la réutilisation du même objet connexion, même après fermeture. C'est une garde locale, **pas une preuve d'identité physique PG**. Le futur worker alloue explicitement un nouveau pg.Client par acquisition. Aucun socket PostgreSQL n'est ouvert par le module à son import ; aucune factory réseau n'est appelée dans les tests exécutés.

Cycle : ACQUIRING → ACTIVE après confirmation COMMIT ; drainage/fermeture explicites ; LOST irréversible sur perte de connexion, erreur de stockage ou commit ambigu. Pas de reconnexion automatique, pas de client de remplacement. La queue sérialise les transactions d'un même client. Une opération non engagée est refusée lorsque le drainage a commencé ; une opération déjà engagée termine sa transaction avant la libération. Fermeture normale appelle release en transaction puis end ; le verrou de session reste volontairement détenu jusqu'à la fermeture du backend après commit. Une fermeture attendue ne réactive pas le handle.

`renewOwnership` **vérifie** l'autorité existante : aucun bail temporel, aucune durée nouvelle, aucune échéance de jeu renouvelée. Ce comportement suit la base R3 sans bail. Un backend figé peut bloquer une reprise ; pas de RTO ni de bascule automatique promis.

## 4. Fencing et frontière SQL proposés

SQL : ligne `ant_private.ant_game_ownership` par gameId, lock_id bigint unique alloué par identity, génération bigint, UUID serveur, backend_pid, acquired_at. La génération ne sort pas en Number JS mais en chaîne décimale. Pas de suppression/reset de ligne. L'UUID nouveau à chaque acquisition aide à distinguer aussi les tentatives annulées ; token seul, GUC ou PID seul ne vaut pas autorité.

L'acquisition tente le verrou consultatif exclusif sur une session sans verrou déjà détenu, puis verrouille la ligne, incrémente la génération, fixe owner/backend et écrit l'audit. Fonction d'assertion privée : session_user runtime exact, paramètres non nuls, UUID/génération/backend et détention du verrou exact dans pg_locks ; ligne FOR UPDATE avant mutation. Une pré-détention ou réentrée est refusée. Le verrou seul ne permet aucun UPDATE de table au runtime.

Perte de session : backend terminé libère le verrou ; prochain acquéreur doit avoir une nouvelle génération. Un ancien writer qui avait déjà verrouillé la ligne termine avant transfert ; après transfert le fencing ancien est rejeté. Ce raisonnement reste **à vérifier dans PostgreSQL**. Les erreurs d'acquisition après prise de verrou tentent son unlock ; un ROLLBACK de session ne libère pas lui-même un verrou consultatif, d'où fermeture obligatoire des capacités échouées.

Le bootstrap proposé sépare : `ant_143b_storage_owner` NOLOGIN propriétaire de la seule base dédiée et objets ; runtime LOGIN non propriétaire sans DML/DDL/séquence ; migrator LOGIN séparé pouvant SET ROLE propriétaire pour DDL autorisé. Aucun password dans SQL. La propriété initiale de `ant_143b_app` est retirée dans le script **proposé**, pas dans le cluster réel. Aucun compte historique réutilisé.

Fonctions SECURITY DEFINER sous propriétaire NOLOGIN : chemins qualifiés, search_path pg_catalog/ant_private/pg_temp, helper non exécutable par runtime, aucun SQL dynamique, EXECUTE accordé uniquement à six signatures API après révocation PUBLIC. Default EXECUTE PUBLIC retiré au niveau global du rôle créateur. Tables et séquences protégées sans droits runtime. Les refus/erreurs TypeScript renvoient seulement une liste de codes fixes, jamais le driver, SQL, candidate state ou credentials.

Cela ne protège pas contre le superutilisateur/migrateur/administrateur OS : identités privilégiées hors runtime et maintenance approuvée hors exploitation restent requises. La création de rôles, HBA, secrets et permissions est **en attente d'autorisation**. R1 n'autorisait pas encore les nouveaux logins dans HBA ; ne pas élargir l'authentification implicitement.

## 5. CAS, commandId, refus et reprise

La transaction TypeScript lit via API autorisée ; duplicate est vérifié avant version, sans recalcul de candidat. Nouvelle commande : version attendue, application pure sur clone, ajout de l'ID, appel à la fonction de commit. La fonction SQL **revérifie** ownership, ledger et CAS ; elle ne fait pas confiance à la vérification préalable TypeScript. Le ledger est le champ processedCommands du snapshot, pas une nouvelle table de reçus concurrente.

SQL propose : ancienne version cohérente SQL/JSON, même gameId/ruleset, liste d'IDs exactement conservée avec le nouvel ID, version nouvelle admissible strictement croissante sans imposer +1. UPDATE version conditionnel, JSON + version + audit dans la même transaction. Les commandes déjà acceptées restent duplicate même avec une version initiale obsolète et ne réexécutent pas un autre payload. Un refus ne crée ni faux ID accepté ni événement de mutation.

Échec avant COMMIT : ROLLBACK ; échec de rollback : LOST/fermeture. Erreur lors de COMMIT : COMMIT_OUTCOME_UNKNOWN, fermeture et relecture/rejeu avec **même enveloppe/ID** sur nouvelle autorité ; aucun faux refus garanti sans effet. Pas de publication/ACK réseau dans le module ; il ne renvoie un succès au caller qu'après confirmation COMMIT.

L'API préparée couvre commandes acceptées et cycle de propriété/création, **pas encore un pont transactionnel de métadonnées vers les writers système présence/admin/deadlines du service**. Ils restent non activés sur ce nouveau chemin. Ne pas attribuer un commandId joueur fictif à une expiration pour masquer ce manque.

## 6. Journal transactionnel R6 : préparé, limites explicites

Le journal logique `ant_game_event` du nouveau schéma privé est étendu : ACQUIRE / RELEASE / CREATE / MUTATE ; gameId, commandId si mutation de commande, génération, UUID technique d'owner, versions avant/après, transaction_id xid8, recorded_at, outcome APPLIED. Index unique partiel `(game_id, command_id)`, cohérent avec le ledger par partie. Ce choix de DDL dédié est préparé pour revue, jamais appliqué à l'ancienne table à unicité globale. Pas d'audit append libre.

Pas de snapshot, rôle/armée cachée, Intel, arme, main, mot de passe, token de connexion ou texte d'erreur dans ces colonnes. Operation est fermée, pas un libellé de pouvoir secret. Les tentatives refusées et transactions annulées ne deviennent pas des mutations commitées ; elles ne sont pas insérées dans ce journal. Les lignes annulées doivent être absentes ; les gaps d'identity n'indiquent pas une mutation effective.

**Limite R6 nécessitant clarification avant clôture :** recorded_at est la date d'insertion dans la transaction, **pas** l'instant exact du COMMIT. transaction_id identifie la transaction et permet la corrélation, mais ne fournit pas seul son horodatage de commit. Une ligne visible après COMMIT établit une mutation commise ; retour de fonction ne suffit pas. Aucun champ committed_at inventé et aucune modification de track_commit_timestamp effectuée/proposée comme déjà autorisée.

À décider : accepter ce couple « identité transactionnelle + date d'enregistrement clairement nommée », ou exiger un horodatage exact de commit et autoriser d'abord la conception de sa collecte, configuration et rétention. En l'absence de cette décision, R6 n'est **pas déclaré intégralement satisfait**. La journalisation des changements système non encore raccordés reste également ouverte.

## 7. Vérifications effectivement exécutées

Toutes les validations suivantes sont locales, sans démarrage de serveur ou accès PostgreSQL. Commandes pnpm.cmd conformément au workflow Windows, sans modification d'ExecutionPolicy.

| Vérification | Résultat final réel |
|---|---|
|`pnpm.cmd exec tsc --noEmit`|**PASS**, exit 0, aucune émission|
|`pnpm.cmd exec vitest run apps/server/src/ownership143b.test.ts tests/persistence143b/sql-static.test.mjs apps/server/src/command-idempotence.test.ts apps/server/src/local-game-creation.test.ts apps/server/src/deadlines.test.ts`|**69/69 PASS**, 5 fichiers|
|Nouveaux tests unitaires|15 PASS, **modèle SQL simulé**, acquisition, conflit, génération obsolète, perte, renew, duplicate/CAS, refus, rollback snapshot/journal, double soumission, commit ambigu/reprise, non-réutilisation, erreurs expurgées et double libération|
|Nouveaux contrôles textuels SQL|3 PASS ; garde des entry points, résolutions SECURITY DEFINER/absence de SQL dynamique, journal sans payload privé et sans faux commit_at|
|Non-régression locale existante|51 PASS : idempotence 13, création 12, deadlines 26 ; mémoire ou doubles SQL uniquement|
|`node --check tests/persistence143b/run.mjs` et `node --check tests/persistence143b/worker.mjs`|PASS syntaxique JS, **sans exécuter/importer ces programmes**|
|Imports/raccordement|Recherche de références : aucun lanceur historique ne référence le nouveau module ou ant_api|
|SQL PostgreSQL / ACL réelles / concurrence OS|**NOT RUN**, aucune preuve runtime PG|
|Suite complète Vitest / réseau / Chrome|**NOT RUN** : suite susceptible de lancer des serveurs, interdits dans ce lot ; aucune reprise de leurs résultats antérieurs|

Exécution initiale pnpm bloquée par accès au verrou du store hors workspace ; demande d'approbation normale, accordée ; aucun refus utilisateur contourné. Première exécution : 14/16 PASS, deux rejets synchrones d'API asynchrones après perte/fermeture. Correction du module, assertions conservées. Première vérification TS : import node:fs non typé dans le projet et narrowing de lifecycle ; contrôles fs déplacés sans affaiblissement dans le test MJS, lecture du lifecycle corrigée. Une nouvelle assertion vérifie aussi la sanitation des erreurs de factory. Dernière revue : mise en cache de la promesse de libération pour éviter deux transactions concurrentes sur le même client, avec test de non-régression ajouté. Résultats finaux ci-dessus après correction ; aucun test désactivé, aucun it.fails ajouté.

## 8. Harnais multiprocessus : préparation et couverture restante

[Plan S01–S14](../../tests/persistence143b/PLAN.md) : préconditions/processus/opérations/invariants/preuves/PASS-FAIL pour **tous les 14 scénarios R4 conservés**. Le runner contient des assertions sur deux fork Node réels, acquisition simultanée, SQL direct interdit, rôle migration interdit, commandes doublées, rollback injecté côté client, perte de session et rejeu.

**Non exécuté.** Ses garde-fous exigent autorisation séparée, marqueur explicite, flag CLI et fichier privé de credentials runtime. Ils préviennent une exécution accidentelle, ne remplacent pas l'approbation Codex. Aucun initdb/pg_ctl/DDL/migration dans le runner. Les enfants ne lisent les credentials qu'après les gardes et une demande future d'acquisition.

Le runner n'est **pas la suite exhaustive S01–S14** : il conclut PARTIAL même en cas de réussite future. Restent notamment observateur indépendant de générations/audit, ancien token SQL brut, autres formes de DML/CTE/COPY/séquences, crash OS à barrières, perte d'ACK réelle, résolution métier concurrente, paramètres hostiles, privilèges/default ACL nouveaux, journal atomique inspecté indépendamment et compatibilité système. Les lignes concernées du plan restent spécifiées mais non entièrement codées. Un compteur de versions générique n'est pas présenté comme une preuve de combat/scoring/expiration métier.

Le worker vérifie host/port/database/login dédiés ; il ne demande pas de droit sur data_directory au runtime. La preuve d'identité du répertoire doit être apportée par un opérateur/observateur privilégié distinct avant autorisation future. Les échecs sont expurgés, les sorties des enfants non utilisées comme logs arbitraires. Les fixtures SQL futures restent conservées sur la base dédiée ; aucun DROP/TRUNCATE de nettoyage global.

## 9. Autorisations PostgreSQL encore nécessaires — aucune accordée implicitement

1. Démarrage temporaire du seul cluster dédié et vérification positive instance/base/répertoire/port avant DDL.
2. Revue et application séparément autorisée du bootstrap rôles/propriété : retrait des droits larges R1, séparation runtime/storage owner/migrator ; nouveaux secrets SCRAM privés et entrées HBA exactes. Aucun trust, aucun accès historique.
3. Revue puis application autorisée du SQL neuf, schémas/tables/index/fonctions, ACL explicites et défauts ; cohérence avec description Drizzle et autorisation du modèle d'audit avant tout runner.
4. Inspection de sécurité sous identité opérateur distincte, tests d'accès sous **runtime réel**, injection de pannes sur les seules sessions/enfants du harnais et collecte expurgée.
5. Autorisation explicite d'exécuter la future suite multiprocessus, sans app server/scheduler ni MAIN/TEST ; arrêt des seules ressources créées après les tests.
6. Si l'horodatage exact du commit est exigé, arbitrage technique préalable sur son mécanisme et ses prérequis ; pas de modification de configuration autorisée par R7.

Avant ces opérations : compléter et revoir les cas exécutables manquants et le contrat de mutations système, sans changer le métier/protocole. Ne pas engager 143.C ni intégrer ce module au lanceur historique pour obtenir un test vert.

## 10. Risques, verdict et arrêt

**PARTIEL, arrêt avant migration/activation.** Code local testé : session/capacité, sérialisation, transaction et contrats de retour sur modèle. Code SQL préparé : pas analysé par PostgreSQL ni prouvé syntaxiquement/runtime. Frontière de rôles, fencing réel, journal atomique réel, crash et multiprocessus **NON PROUVÉS**. Le SQL peut encore nécessiter des corrections après revue/exécution expressément autorisées ; les tests textuels ne peuvent pas les exclure.

Réserves bloquant la clôture de R7 : harnais complet S01–S14 non terminé, pont de métadonnées des mutations système non implémenté, définition du « moment du commit » R6 non satisfaite exactement. Les scénarios de confidentialité réseau/Chrome ne sont pas exécutables dans ce lot sans serveurs ; ils ne sont pas revendiqués PASS. Le fencing ne protège pas contre un runtime propriétaire légitime qui forge une mutation métier, ni contre un superuser/OS ; les fonctions ne remplacent pas Game Core et l'authentification.

MAIN/TEST : aucun accès aux parties/données/sessions ni PostgreSQL partagé, aucun redémarrage. Les sept empreintes de lanceurs/configuration contrôlées dans R1 sont restées identiques au contrôle R7 : dev-server, ant-start-test, ant-start-client, ant-status, ANT.bat, ANT, proposition JSON inactive. Aucun serveur créé ; les processus Vitest/TypeScript et contrôles syntaxiques se sont terminés. Aucun enfant du harnais PG lancé ; pas de processus PostgreSQL créé à arrêter. Ports historiques/3102/5174 non utilisés et non prétendus réattestés libres par cet audit.

Seuls nouveaux fichiers listés en section 2 ; aucune dépendance installée, aucun fichier d'environnement/secret lu, aucun SQL exécuté sur une base, aucun privilège modifié, aucune migration appliquée. Cluster non déplacé, non réinitialisé, non redémarré. Déploiement persistant multiprocessus **NO-GO maintenu** ; certification 142.J non étendue à ce code.

**STOP après ce rapport. Attendre validation et clarification R6 ; ne pas activer le mécanisme, ne pas engager 143.C.**

## 11. Arbitrage 143B-R8 et résultat de la préparation

**Décision utilisateur validée 143B-R8 :** identité transactionnelle fiable, date d'enregistrement timestamptz, atomicité entre mutation et journal ; aucun besoin d'enregistrer l'instant exact du commit. Date d'enregistrement ≠ date de commit ; identifiant de transaction, timestamp et ID global d'événement ne permettent pas de déduire l'ordre des commits. Cette décision remplace la réserve d'horodatage historique des sections 6/10 ; aucune configuration PostgreSQL n'est requise ou modifiée pour la lever.

R5 conservée : runtime non propriétaire sans DML/DDL direct ; storage_owner NOLOGIN ; migrator séparé. R6 conservée : journal et mutations dans la même transaction, aucun secret, rollback des deux. Chemin du cluster confirmé par R3 inchangé. Sources complémentaires relues : fonctions du service (`setConnected`, `applyTimeout`, `expireDeadlineCandidate`), orchestration automatique, reprise ROUND_END et fixtures existantes d'idempotence/délais. Aucune contradiction LOCKED nouvelle identifiée.

**Les trois réserves de préparation R7 sont traitées dans le code proposé :** contrat d'horodatage accepté ; chaque S01–S14 possède un corps de scénario exécutable ; point de commit système et adaptateurs au service existant ajoutés. Cela ne signifie pas qu'un scénario PostgreSQL a réussi ou que son exécution est autorisée.

## 12. Contrat du journal finalisé dans le SQL préparé

| Champ | Contrat R8 |
|---|---|
|`id` bigint identity|Identifiant global technique, pas un ordre de commit|
|`game_id`|Partie concernée|
|`game_sequence` bigint|Ordre logique du journal de **cette partie seulement**|
|`operation`|Ensemble fermé : ACQUIRE, RELEASE, CREATE, MUTATE, PRESENCE, TIMEOUT, RESOLUTION, ADMIN_RESUME|
|`command_id` facultatif|Présent uniquement pour mutation de commande joueur ; pas d'ID joueur fictif pour le système|
|`operation_id` facultatif|Empreinte SHA-256 de la clé technique stable pour les opérations système, pas le texte brut de fenêtre/décision/cible|
|`generation`, `owner_id`|Génération de fencing et UUID technique de l'acquisition ; pas une identité cachée de joueur|
|`version_before`, `version_after`|Versions CAS avant/après ; absence admise avant création du snapshot ; aucune contrainte artificielle +1|
|`transaction_id` xid8|Identité de transaction top-level fournie par `pg_current_xact_id()`|
|`recorded_at` timestamptz|Moment de l'enregistrement dans la transaction, sans prétention au moment exact du COMMIT|
|`outcome`|APPLIED ; une ligne n'est une preuve commise qu'une fois visible après commit ; aucune tentative rejetée dans ce journal de mutations|

`ant_game_ownership.event_sequence` est incrémenté dans le helper privé `append_event`, sous le même verrou de ligne que l'opération, puis copié dans l'événement. Index UNIQUE(game_id,game_sequence). Un rollback annule compteur logique, événement, snapshot/ledger et changement de propriété de cette transaction ; les trous d'identity **globale** ne sont ni réparés ni interprétés. Plusieurs opérations dans une transaction peuvent avoir une même identité transactionnelle ; leur séquence est logique et non un compteur de commits.

Le journal existant préparé est étendu, pas doublé par un second ledger de commandes. Les commandes acceptées restent dans `GameState.processedCommands`. L'index de commande est par (game_id,command_id). Les opérations système sont idempotentes par (game_id,operation,operation_id). Ni relire ni renouveler/vérifier une autorité ne crée un événement de mutation.

Le helper n'est pas accessible au runtime ; toutes les mutations publiques passent par l'assertion privée de fencing ou l'acquisition contrôlée. `commit_system` vérifie l'autorité, l'ancien snapshot, le CAS, l'immutabilité de ruleset/id et **l'égalité exacte du ledger joueur**. Il écrit snapshot + version + journal dans la même transaction. Une duplication système déjà acceptée est reconnue avant le rejet de version, sans nouvel effet. Les clés de présence/admin sont des intentions techniques internes ; une expiration utilise la même identité de fenêtre/décision à chaque tentative. Aucun retry ne fabrique un commandId joueur.

La séquence protégée empêche de déduire l'ordre métier d'horloges pouvant varier. Le runner futur trie par game_sequence uniquement. Il vérifie `pg_xact_status(transaction_id)='committed'` sur ses transactions récentes, sans en déduire leur date ni leur ordre. Il n'assimile pas le xmin d'une ligne à un xid8 top-level : les blocs EXCEPTION PL/pgSQL peuvent écrire dans des sous-transactions.

Références techniques officielles consultées : [identités et statuts transactionnels PostgreSQL 18](https://www.postgresql.org/docs/18/functions-info.html#FUNCTIONS-TXID-SNAPSHOT), [SHA-256 PostgreSQL 18](https://www.postgresql.org/docs/18/functions-binarystring.html). Ces références vérifient les primitives utilisées, **pas la validité d'exécution de notre DDL**.

## 13. Inventaire et passage des mutations système

Le nouveau `system-mutations143b.ts` ne crée ni timer, ni écoute, ni route. Il construit un repository possédé pour les méthodes du vrai `AuthoritativeGameService`, où `put` est refusé et chaque CAS appelle `OwnedGamePersistence.commitSystemCandidate`. L'API SQL recontrôle la propriété dans la transaction : la vérification TypeScript préalable ne suffit pas. L'adaptateur `owned-game-service143b.ts` permet de réutiliser le service et le vrai RealtimeGateway sans mécanisme réseau concurrent.

| Mutation / source existante | Passage préparé | Journal / invariants |
|---|---|---|
|Présence, connexion, déconnexion — `setConnected`|`ownedSystemActions.setConnected`, override de service possédé|PRESENCE, CAS et ledger joueur intact ; publication par le hub seulement au CAS gagnant, pas sur simple lecture|
|Expiration d'une décision — `expireDeadlineCandidate`|`ownedSystemActions.expireDeadline(windowId,decisionId)`|TIMEOUT ; contrôles existants phase/manche/window/décision/date/pending, même clé de retry ; aucune date prolongée|
|Fallbacks préparation, Marché, militaire, accusation/Stratège, missions, Vérité|Chemin précédent, fonctions métier existantes inchangées|Tous les effets du candidat et transitions/dates associés dans le même CAS ; pas un événement public par pouvoir secret|
|Timeout historique sans suivi — `applyTimeout`|`applyLegacyTimeout`, override vérifiant partie/contexte|TIMEOUT ; garde existante contre le traitement des snapshots suivis ; aucune activation sur lecture|
|Résolution/transitions automatiques — `resolveAutomaticMilitaryPhases`|À l'intérieur d'une commande/expiration existante ou point explicite `resolve` possédé|Inclus dans MUTATE/TIMEOUT s'il appartient déjà à ce CAS ; RESOLUTION seulement pour une action interne autonome, sans double journalisation de chaque phase transitoire|
|Reprise administrative ROUND_END — `resumeRoundEnd`|`ownedSystemActions.resume`, même confirmation/validation puis réconciliation des métadonnées avant le CAS protégé|ADMIN_RESUME ; fenêtre ouverte dans le même CAS uniquement si le suivi existait déjà ; aucune activation historique, aucun UPDATE libre ni droit migration pour l'opérateur de jeu|
|Reprise après interruption|Nouvelle acquisition puis `recover`/lecture validée|ACQUIRE + génération nouvelle ; pas de rewrite de stock/seed/ruleset/ledger/deadlines. Traitement ultérieur d'une échéance seulement par entrée explicite existante|
|Acquisition/libération|Fonctions SQL déjà préparées, désormais helper de journal commun|ACQUIRE/RELEASE, séquence logique et changement d'owner atomiques. Un crash sans nouvelle écriture ne crée pas artificiellement un événement RELEASE|
|Actions d'ordonnanceur futures|Devraient appeler ces entrées internes sous capacité valide|Aucun ordonnanceur persistant raccordé ; scheduler isolé actuel inchangé, ses gardes mémoire restent en place|
|Commandes joueur|`commitCommandCandidate` sous métadonnée du commandId de l'enveloppe ; service métier existant réutilisé|MUTATE ; idempotence, CAS, vérification de connexion et projections existants conservés|

La récupération n'invente pas un « état de reprise » persistant pour écrire un journal. L'absence historique de deadlines reste une absence ; ni chargement ni reconnexion ne l'active. Le backend fermé ne réactive pas sa capacité ; un backend vivant conserve l'exclusivité sans délai de bail nouveau. Le temps hors ligne reste celui des dates déjà persistées.

Les ponts sont **inactifs et non importés par les lanceurs**. Ils n'affirment pas que l'ancien repository/CLI possède désormais des droits sûrs ; leur retargeting vers la cible dédiée reste interdit sans lot d'intégration approuvé. L'état PostgreSQL réel, les rôles et droits de R1 n'ont pas changé.

## 14. S01–S14 : couverture de préparation complète, exécution PG absente

Fichiers : `scenarios-r8.mjs` (14 fonctions `run`), `run-r8.mjs` (enfants réels et observateur), `worker-r8.mjs` (pg et vrais services), `fixtures-r8.mjs` (cartes techniques), [plan détaillé](../../tests/persistence143b/PLAN-R8.md). L'ancien smoke R7 est conservé avec son statut historique, pas présenté comme cette suite complète.

| Cas | Test préparé / preuve attendue | Statut d'exécution actuel |
|---|---|---|
|S01|Deux PID Node concurrents ; un owner, un conflit ; propriété/backend/journal inspectés|NOT RUN PostgreSQL|
|S02|Perte d'A, reprise B, ancienne génération/token/release sur session neuve refusés ; état B inchangé|NOT RUN PostgreSQL|
|S03|DML, UPSERT, DELETE, TRUNCATE, CTE, COPY, séquences, vue sans privilège ; refus + relecture indépendante|NOT RUN PostgreSQL|
|S04|Rollback après fonction avant COMMIT ; kill OS après barrière de transaction ; ACK de commit perdu ; reprise sans second effet|NOT RUN PostgreSQL|
|S05|Backend vivant exclut B, kill/reprise puis comparaison de l'état et dates|NOT RUN PostgreSQL|
|S06|Vrai achat technique du core, deux soumissions et reprise autre processus ; 1 pièce débitée, fusion et 3 PM, pas de second effet|NOT RUN PostgreSQL ; fixture économique pure testée localement|
|S07|Vrai service d'expiration, double résolution, course avec passage manuel et timeout gagnant, fenêtre/PM/ressources conservés ; non-owner exclu|NOT RUN PostgreSQL ; service + modèle local testés|
|S08|Droits runtime contre DDL/GRANT/SET ROLE/trigger/default ownership|NOT RUN PostgreSQL|
|S09|NULL/domaines techniques faux, génération, gameId/backend, search_path hostile, helper privé, overload/cast|NOT RUN PostgreSQL|
|S10|Réentrance, rollback d'acquisition, unlock sans capacité, reprise fencing|NOT RUN PostgreSQL|
|S11|Même ID dans deux parties ; panne injectée sur audit du seul jeu visé ; rollback snapshot/ledger/séquence puis contrôle journal|NOT RUN PostgreSQL|
|S12|Présence/résolution/admin, héritage sans deadlines, JSON candidat refusé, reprise inchangée, BIGINT > 2^53|NOT RUN PostgreSQL ; présence/admin/résolution historiques sur modèle testés|
|S13|Vrai gateway **sans TCP** : propriétaire/cible/tiers/reconnexion/ACK/refus/révocation ; scan stdout/stderr et suffixe du seul log dédié|NOT RUN PostgreSQL ; gateway/projections en mémoire testés ; aucune preuve réseau/Chrome nouvelle|
|S14|DDL de test par migrateur, owner/EXECUTE PUBLIC/default ACL vérifiés, invisibilité avant commit, rollback|NOT RUN PostgreSQL|

Chaque fonction contient des assertions exécutables, pas uniquement une description ou un statut écrit à la main. Les préconditions et critères FAIL/PASS sont dans PLAN-R8 et le code. La vérification locale de présence de ces assertions n'est pas un PASS de leur exécution. Deux processus OS sont utilisés là où la course, la reprise ou l'ancien owner l'exigent ; les commandes simultanées destinées à un même owner restent légitimement sérialisées sur sa session. L'inspecteur est un processus séparé, jamais confondu avec le runtime.

Le runner vérifie par lecture indépendante compteur/événements, états avant/après, xid8 récent commis et séquence logique ; il ne déduit pas un PASS de la seule réponse du worker. Le premier FAIL arrête la suite. Les preuves imprimées sont bornées à ID/statut/PID/nombre de jeux ; les snapshots et sorties brutes ne sont pas journalisés par le harnais. Les ressources privées sentinelles de la cible doivent être visibles seulement à leur propriétaire, pas à l'accusateur/tiers/session révoquée.

La preuve positive d'identité du répertoire est une **précondition opérateur indépendante**, liée à l'autorisation future, pas un privilège data_directory ajouté au runtime. Le runner exige également approbation de DDL de test et lecture du seul suffixe nouveau du journal dédié ; aucun objet de panne n'est une nouvelle API de production. Les fixturages privilégiés et objets temporaires sont explicitement distincts des writers applicatifs protégés.

La configuration future de pg.Client utilise une liste fermée de paramètres validés : aucun champ connectionString ou option de service d'un fichier de credentials ne peut remplacer host/port/base/role. Un mot de passe privé non vide est obligatoire, sans reprise de PGPASSWORD historique. Cette garde est vérifiée statiquement ; aucun fichier de credentials n'a été ouvert dans R8.

## 15. Vérifications locales exécutées R8

| Vérification | Résultat réel final |
|---|---|
|`pnpm.cmd exec tsc --noEmit`|PASS, exit 0 ; aucune émission|
|Vitest ciblé : ownership143b, sql-static, coverage-r8, command-idempotence, local-game-creation, deadlines|**90/90 PASS**, 6 fichiers|
|Tests de propriété/ponts locaux|28 PASS sur modèle SQL explicite, dont gateway réel sans serveur, reprise administrative avec/sans suivi et contexte phase/manche des timeouts obsolètes|
|SQL statique|6 PASS textuels ; pas de parseur PL/pgSQL ni preuve de droits réels|
|Préparation S01–S14 + fixture économique|5 PASS locaux ; manifestes/fonctions, vrais forks et barrières préparés, fixture core vérifiée indépendamment|
|Non-régression locale existante|51 PASS : 13 idempotence, 12 création, 26 deadlines|
|Ajouts R8 par rapport aux 69 validations R7|**21 tests locaux supplémentaires** : 13 propriété/ponts, 3 SQL, 5 préparation/fixture|
|`node --check` run-r8 / worker-r8 / scenarios-r8 / fixtures-r8|PASS syntaxique JS, sans import/exécution des workers|
|Tests PostgreSQL, rôles/ACL réels, migrations, crash DB/processus PG|NON EXÉCUTÉS|
|Suite entière, WebSocket TCP, Chrome|NON EXÉCUTÉS : les validations de ce lot doivent rester sans serveur ni base|

Commande Vitest finale :

```text
pnpm.cmd exec vitest run apps/server/src/ownership143b.test.ts tests/persistence143b/sql-static.test.mjs tests/persistence143b/coverage-r8.test.mjs apps/server/src/command-idempotence.test.ts apps/server/src/local-game-creation.test.ts apps/server/src/deadlines.test.ts
```

Les commandes nécessitant le verrou pnpm hors workspace ont été présentées normalement à l'approbation Codex et exécutées après accord. Aucun refus contourné, ExecutionPolicy inchangée. Au premier passage R8, 84/85 validations ont réussi : une inspection statique utilisait toString() d'une fonction dont Vite renomme l'import `assert`. Correction : inspection du **source original**, assertions des 14 scénarios inchangées. L'ajout ultérieur du gateway a exposé TS4094 (type anonyme exporté d'une sous-classe à membres privés) ; retour explicitement typé avec le contrat existant `AuthoritativeGameService`, puis TypeScript vert. Aucun test supprimé/désactivé ni assertion métier affaiblie.

## 16. Fichiers et opérations encore soumises à autorisation

Modifiés R8 : `apps/server/src/ownership143b.ts`, `ownership143b.test.ts`, `apps/server/sql/143b/001-ownership.PREPARED.sql`, `tests/persistence143b/sql-static.test.mjs`, `PLAN.md` et ce rapport.

Ajoutés R8 : `apps/server/src/system-mutations143b.ts`, `owned-game-service143b.ts`, `tests/persistence143b/run-r8.mjs`, `worker-r8.mjs`, `scenarios-r8.mjs`, `fixtures-r8.mjs`, `coverage-r8.test.mjs`, `PLAN-R8.md`.

Aucun fichier historique de moteur, protocole, projection, scheduler, serveur/lanceur actif, catalogue, dépendance ou migration appliquée modifié. `000-roles.PREPARED.sql` demeure une proposition non exécutée ; le nouveau rôle et ses HBA ne sont pas apparus par préparation du code.

Avant toute preuve PostgreSQL : nouvelle autorisation de démarrage/identification de la seule cible dédiée, revue et autorisation du DDL/ACL/rôles/HBA, credentials SCRAM séparés, application des fichiers précisément approuvés, puis autorisation d'exécuter S01–S14 avec inspecteur et fixturages de test. Les autorisations couvrant les fixtures privilégiées devront citer S03 (vue), S11 (trigger/fonction de panne), S12 (ligne **neuve, non possédée** à grande génération), S14 (fonction DDL annulée). Elles ne deviennent pas des privilèges runtime.

La lecture de log du futur harnais doit être autorisée et strictement limitée au suffixe nouveau de `C:\ANT.local\postgres-143b-server.log`. Les variables/flags d'exécution préparés sont des garde-fous, jamais un substitut d'autorisation. Aucun script n'applique un schéma, ne démarre PostgreSQL, n'élargit HBA à trust ou ne recherche un processus historique à arrêter.

## 17. Risques résiduels et portée des preuves

- SQL, ACL, verrouillage/fencing réel, atomicité journal réelle et multiprocessus restent **NON PROUVÉS**. Les 90 tests verts ne constituent pas une preuve équivalente aux S01–S14 PG non exécutés. Une première exécution autorisée peut révéler une erreur de SQL, de précondition ou de permission ; reproduction et STOP devront alors être conservés.
- Les nouveaux ponts ne sont raccordés à aucun lanceur. Ils ne certifient pas routage global, sessions durables, publication entre processus, backup/restore ou disponibilité après partition. Un backend vivant peut garder la propriété ; aucun bail ou RTO nouveau.
- Les comptes propriétaire/migration/OS restent de confiance, hors runtime, conformément à R5. Les DDL de faute ne sont permis que pour des fixtures dans la base dédiée, pas en exploitation.
- S13 préparé teste les vrais contrats de gateway en mémoire et les futurs logs/stockage PG, **pas le transport TCP ni Chrome**. Les certificats navigateur 142.J restent bornés à leur version mémoire supervisée ; aucun nouveau GO global.
- L'ordre logique du journal est par partie ; aucune affirmation d'ordre réel des commits à travers les jeux. Un crash de session sans transaction d'audit ne fabrique pas un événement de perte ; la nouvelle acquisition journalise la reprise durable observée.
- Les journaux historiques absents ne sont pas reconstitués. Une création explicite depuis un snapshot fictif peut conserver des IDs déjà acceptés ; leur absence d'audit antérieur reste une donnée historique inconnue, pas une preuve de non-acceptation.

## 18. Verdict R8 et isolation

**PASS — finalisation de la préparation locale A/B/C.** Contrat de ledger R8 appliqué aux fichiers proposés, mutations système inventoriées et gardées, S01–S14 codés pour exécution future, validations locales réussies. **Aucune garantie PostgreSQL réelle n'est déclarée PASS ; aucune migration ni activation n'est autorisée par ce verdict.**

Aucun accès à une base, aucun serveur PostgreSQL/applicatif ou scheduler démarré, aucun rôle/privilège réel modifié, aucun secret lu, aucune dépendance installée. Aucun enfant du harnais PG lancé ; seuls les processus de validation locale ont été exécutés et se sont terminés. MAIN/TEST non consultés et non modifiés ; leurs données, sauvegardes et processus n'ont pas été utilisés. Aucun nouveau contrôle d'état des ports historiques n'est revendiqué.

Contrôle final en lecture seule : empreintes SHA-256 identiques aux baselines R1/R7 pour les sept fichiers dev-server, ant-start-test, ant-start-client, ant-status, ANT.bat, ANT et proposition PostgreSQL inactive. Les comportements historiques n'ont pas été retargetés vers la cible dédiée. La dernière revue a maintenu la transmission du contexte phase/manche jusque dans la relecture authoritative du timeout historique ; le test utilise une fixture sans deadlines pour exercer cette garde réellement, sans être arrêté par la garde des snapshots suivis.

**STOP après le rapport, attente de validation explicite. Ne pas appliquer le schéma, ne pas activer la persistance ou un scheduler persistant, ne pas engager 143.C. Déploiement persistant multiprocessus : NO-GO maintenu.**
