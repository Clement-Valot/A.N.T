# 143.B-R9 — Préflight SQL et plan de validation PostgreSQL

9 novembre 2026. **Verdict : BLOCKED avant exécution.** Audit statique, sans connexion PostgreSQL, démarrage, migration, modification d'ACL ou exécution de tests. Seul ce rapport est créé. Les scripts préparés restent inchangés.

## 1. Conclusion et périmètre des preuves

La conception SQL prévoit une frontière crédible : rôle propriétaire NOLOGIN, API SECURITY DEFINER fermée, capacité liée au backend et à une génération, CAS, snapshot et journal dans une transaction. Aucun contournement SQL de cette frontière n'est démontré par cette lecture. **Sa syntaxe effective, ses privilèges et sa concurrence PostgreSQL ne sont toutefois pas validés.**

Le harnais n'est pas prêt à fournir toutes les preuves annoncées : séparation des credentials insuffisante entre processus, matrice DML incomplète, preuve ACL post-commit absente et nettoyage de panne incomplet. Ces constats justifient BLOCKED sans inventer de défaut moteur ou de résultat PostgreSQL. Les 90 tests locaux et TypeScript PASS sont les résultats **rapportés en R8**, non rejoués ici.

Priorité des sources : décisions utilisateur 143A-R1/R2/R3 et 143B-R3/R4/R5/R6/R8 ; rapports validés ; contrats reconstruits explicitement identifiés ; code comme preuve d'implémentation, jamais nouvelle règle. Aucune contradiction LOCKED nécessitant une nouvelle règle métier identifiée. R4/R5 imposent précisément la séparation que le futur harnais doit mieux démontrer.

## 2. Inventaire examiné

Lecture des six `docs/technical/M1.*-RECONSTRUIT-*.md`, de la conception/sécurité dans [FONDATIONS-PERSISTANCE-143B.md](FONDATIONS-PERSISTANCE-143B.md), du [rapport R7/R8](IMPLEMENTATION-PROPRIETE-AUTHORITATIVE-143B-R7.md), des SQL ci-dessous et des modules/tests cités dans les matrices. Les M1 restent des reconstructions, pas des originaux retrouvés.

|Élément|Statut et dépendances|
|---|---|
|`apps/server/sql/143b/000-roles.PREPARED.sql`|Bootstrap proposé, transaction autonome ; compte administrateur dédié nécessaire ; rôles nouveaux obligatoires|
|`apps/server/sql/143b/001-ownership.PREPARED.sql`|Après 000 ; migrateur capable de SET ROLE storage_owner ; nouvelle structure privée, pas migration de données historiques|
|`apps/server/src/schema.sql`|Schéma historique public snapshot/event ; **exclu de l'application dédiée**|
|`apps/server/src/db-schema.ts`|Description Drizzle historique des deux tables publiques ; ne décrit pas les nouveaux schémas/fonctions ; aucun push/generate/apply autorisé|
|`ownership143b.ts`, `system-mutations143b.ts`, `owned-game-service143b.ts`|Adaptateur et ponts préparés, non importés par un lanceur actif|
|`tests/persistence143b/run-r8.mjs`, `worker-r8.mjs`, `scenarios-r8.mjs`, `fixtures-r8.mjs`, `PLAN-R8.md`|Suite future S01–S14, inspecteur séparé, fixtures fictives ; non exécutée|
|`run.mjs`, `worker.mjs`, `PLAN.md`|Ancien smoke R7 explicitement partiel ; ne pas l'utiliser à la place de R8 ; ancienne construction pg par spread de config moins restrictive|
|`sql-static.test.mjs`, `coverage-r8.test.mjs`, `apps/server/src/ownership143b.test.ts`|Assertions textuelles, modèle SQL et préparation locale ; pas parseur PL/pgSQL, pas preuve ACL réelle|

Empreintes SHA-256 des fichiers audités, calculées en lecture seule :

```text
000-roles.PREPARED.sql D7762B53C27D991B592C57E2AA2659C6215101615F731207EB839CAAFA9BDCF1
001-ownership.PREPARED.sql B10CD751B807861D8CE8D0A048C8324F6748EC16D5E791745ED36E5E63E066EC
run-r8.mjs 4501F0B95839F8F58C9AD8F0842D87BA5A1542DBCD4BB97CE1AD38A570492CD4
worker-r8.mjs FE9E9E19646382334E05D2E0F47697288746C911192B8F339F1ABE4DFE0E6BBB
scenarios-r8.mjs 6B3F193585C9384EA2C5FB7133898ADA0E11C31A89F7D296019615B9A4924FB7
```

Une correction future exigera de nouvelles empreintes et une revue du diff avant application. Ces cinq hashes ne constituent pas un manifeste exhaustif de certification applicative.

## 3. Audit SQL, contraintes et transactions

### 3.1 Objets exacts et ordre

000 crée `ant_143b_storage_owner`, `ant_143b_runtime`, `ant_143b_migrator`, transfère la propriété de **la seule** base `ant_143b_dev` et restreint ses ACL/public. Il ne crée pas de mot de passe ou de règle HBA. Les rôles sont des objets du cluster : cet effet dépasse le seul schéma, même dans le cluster dédié.

001 crée, dans sa transaction :

- Schémas `ant_private`, `ant_api`, propriétaires storage_owner.
- Tables privées `ant_game_ownership`, `ant_game_snapshot`, `ant_game_event`.
- Séquences d'identité `ant_game_ownership_lock_id_seq`, `ant_game_event_id_seq` dans ant_private.
- Index implicites des trois PK et de l'unicité lock_id ; index explicites `ant_event_command_uq`, `ant_event_game_idx`, `ant_event_game_sequence_uq`, `ant_event_system_uq`.
- Deux helpers privés et sept fonctions API, signatures en section 4.
- Défaut global de fonctions du créateur effectif storage_owner : EXECUTE retiré à PUBLIC ; droits explicites finaux.

Les types de ligne des tables précèdent leurs fonctions. `append_event` précède ses appelants et `assert_owner` précède les fonctions gardées. Pas d'extension requise par le SQL : UUID, SHA-256 binaire, xid8 et fonctions transactionnelles utilisés sont des fonctionnalités PostgreSQL ; résolution exacte à vérifier sur PostgreSQL 18 lors de l'application autorisée. Aucun SQL dynamique, référence de base historique, FDW ou dblink retrouvé.

### 3.2 Invariants et limites

|Point|Conclusion statique et limite à éprouver|
|---|---|
|Identité de cible|Les deux DO contrôlent base/port/listen ; 001 exclut la table publique historique. Ils ne contrôlent ni data_directory, ni system_identifier, ni version majeure, ni tous les objets préexistants. Le préflight opérateur positif est indispensable ; l'attestation JSON du runner ne le remplace pas|
|Unicité|PK game_id ; lock_id positif unique ; génération et compteur non négatifs ; triplet owner/backend/date tout NULL ou tout renseigné ; pas de FK entre tables. L'API doit maintenir les relations intertables|
|Fencing|Génération BIGINT augmentée lors de l'acquisition ; UUID généré en base ; session_user runtime, backend courant et verrou exact exigés à chaque accès protégé. Pas de bail temporel ni reprise sur simple date périmée|
|Exclusion|Verrou consultatif de session conservé entre transactions ; verrou de ligne ownership lors de la garde. Nouvelle acquisition refuse la pré-détention de verrous consultatifs sur le backend. Un backend vivant peut empêcher une reprise indéfiniment ; pas de RTO garanti|
|CAS|Snapshot verrouillé, expected comparé puis UPDATE conditionnel ; version croissante, pas nécessairement +1, conforme aux transitions internes existantes|
|Idempotence joueur|Lecture du ledger avant rejet de version ; ledger candidat exactement ancien tableau + commandId ; unicité journal par (game_id,command_id). Pas de mémorisation/authentification du payload sous cet ID, comportement historique conservé|
|Idempotence système|Clé SHA-256 de l'identifiant technique, unicité par jeu/type/clé ; processedCommands inchangé. Le caller interne doit fournir un ID stable pour une même intention|
|Atomicité|UPDATE snapshot, compteur de séquence et INSERT journal dans la même fonction/transaction ; exception propagée ; aucun COMMIT interne ou append autonome public|
|Ordre du journal|event_sequence incrémenté sous verrou de ligne, game_sequence unique par partie ; compteur annulé avec la transaction. Les séquences d'identité PostgreSQL peuvent avoir des trous : ne pas les confondre avec ce compteur transactionnel|
|Horodatage R8|transaction_id xid8 top-level et recorded_at timestamptz d'enregistrement. Ni heure exacte de commit, ni ordre global des commits ; aucune colonne committed_at|
|JSON et historique|Contrôles id/version/processedCommands/ruleset ; pas validateur complet du GameState. Pas d'import/restauration de base historique ; les snapshots fictifs anciens conservent leurs absences de champs|
|Bornes|SQL version INTEGER ; IDs SQL limités à 200 caractères ; TS refuse aussi les caractères de contrôle. Ne pas annoncer une compatibilité universelle avec toute entrée ancienne/arbitraire sans examen de ces bornes|
|Erreurs|AO001 propriété, AO002 conflit, AO003 version, AO004 rejet ; acquisition autres erreurs AO005 ; adaptateur expurge les erreurs driver. Les conversions de types peuvent échouer avant le corps SQL (ex. 22P02). Logs PostgreSQL à contrôler séparément|
|Rollback acquisition|Les verrous de session survivent à un rollback ; la fonction libère son verrou dans son handler d'erreur, mais un rollback externe après retour exige fermeture/unlock. S10 doit le prouver ; pas de capacité durable à déduire du seul retour avant COMMIT|
|Frontière de confiance|Le propriétaire/migrateur/administrateur peut modifier les objets. Un runtime légitimement propriétaire peut proposer un candidat métier mensonger : l'API impose propriété et structure, pas une réexécution SQL du moteur. Disponibilité face à un runtime hostile non garantie|

Les mécanismes employés sont compatibles par conception avec PostgreSQL 18, mais **aucun PASS de compilation ou d'exécution SQL** n'est prononcé. Références primaires consultées : [SECURITY DEFINER et search_path](https://www.postgresql.org/docs/18/sql-createfunction.html), [verrous de session et transaction](https://www.postgresql.org/docs/18/explicit-locking.html), [options d'appartenance aux rôles](https://www.postgresql.org/docs/18/sql-grant.html), [défauts de privilèges du créateur effectif](https://www.postgresql.org/docs/18/sql-alterdefaultprivileges.html).

## 4. Fonctions protégées et privilèges

Toutes les neuf fonctions sont VOLATILE, PARALLEL UNSAFE, SECURITY DEFINER, `search_path=pg_catalog,ant_private,pg_temp`. Les schémas de confiance ne sont pas modifiables par runtime ; pg_temp est en dernier. Révocation et création dans la même transaction, donc pas de fenêtre de fonction créée publiquement puis corrigée après commit.

|Fonction/signature|Garde et effet|
|---|---|
|`ant_private.assert_owner(text,uuid,bigint)`|Login, NULL, génération, backend, ligne FOR UPDATE, pg_locks du verrou exact ; pas EXECUTE runtime|
|`ant_private.append_event(text,text,bigint,uuid,integer,integer,text,text)`|Incrémente séquence avec matching propriétaire/backend/génération, insère métadonnées ; helper sans vérification autonome du verrou : sûreté dépend des appelants protégés et de son inaccessibilité|
|`ant_api.acquire_game(text)`|Login/ID, ligne unique, refus de réentrance, try-lock, FOR UPDATE, génération/UUID/backend, événement ACQUIRE ; capacité utilisable après COMMIT seulement|
|`ant_api.verify_game(text,uuid,bigint)`|assert_owner sans effet métier|
|`ant_api.read_game(text,uuid,bigint)`|assert_owner + contrôles structurels, JSON privé rendu au serveur de confiance uniquement|
|`ant_api.create_game(text,uuid,bigint,jsonb)`|assert_owner, INSERT sans écrasement, événement CREATE ; doublon = rejet, pas restauration|
|`ant_api.commit_game(text,uuid,bigint,integer,text,jsonb)`|assert_owner, duplicate/CAS/candidat/ledger exact, UPDATE puis MUTATE atomiques|
|`ant_api.commit_system(text,uuid,bigint,integer,text,text,jsonb)`|assert_owner, quatre types fermés, duplicate/CAS/candidat/ledger inchangé, événement système atomique|
|`ant_api.release_game(text,uuid,bigint)`|assert_owner, RELEASE puis effacement capacité ; verrou conservé jusqu'à fermeture du client après COMMIT|

### Matrice cible des droits — proposée, non appliquée

|Identité|Base/schémas|Tables et séquences|Fonctions/administration|
|---|---|---|---|
|runtime LOGIN NOINHERIT, cinq attributs privilégiés faux|CONNECT ant_143b_dev ; USAGE ant_api ; pas CREATE/TEMP/public/private|Aucun SELECT/DML/DDL, TRIGGER/MAINTAIN, nextval/setval ni grant option|EXECUTE uniquement sept signatures API ci-dessus ; aucun helper ; aucune appartenance owner/migrateur/prédéfinie privilégiée|
|storage_owner NOLOGIN non privilégié|Propriété base et deux schémas|Propriété objets|Propriété fonctions et défauts ; pas de credential runtime|
|migrator LOGIN NOINHERIT non privilégié|CONNECT ; SET ROLE storage_owner explicitement, INHERIT FALSE SET TRUE|DDL/inspection sous owner uniquement pendant intervention autorisée|Credential distinct ; absent des processus runtime ; acteur de confiance|
|ancien ant_143b_app|Propriété base retirée ; droits base/public révoqués|Aucun nouvel objet accordé|Hors chemin runtime ; pas réutilisé comme migrateur|
|PUBLIC|Droits retirés sur base, public, deux nouveaux schémas|Aucun droit privé|EXECUTE retiré aux fonctions existantes et défaut global storage_owner|
|ant_143b_admin / opérateur OS|Administration dédiée uniquement|Capacité privilégiée hors garantie anti-runtime|Bootstrap, identité, backup/retour arrière autorisés séparément ; jamais credential applicatif|

Les privilèges implicites du propriétaire et les memberships transitifs doivent être inspectés après application : NOINHERIT seul ne suffit pas. 000 ne doit pas être appliqué sur des rôles existants « équivalents » sans arbitrage. Aucun GRANT au runtime pour faire passer une inspection réservée au migrateur.

## 5. Constats bloquants et corrections proposées, non effectuées

|ID / gravité|Preuve statique|Action minimale avant une demande d'exécution|
|---|---|---|
|B01 — haute, séparation des secrets|`run-r8.mjs:20` fork sans environnement filtré ; `worker-r8.mjs:19–28,115` contient les deux lecteurs de credentials et accepte raw/use inspector dans tout worker. Les processus runtime héritent donc du chemin migrateur et peuvent ouvrir son accès. S08 n'assert pas son absence|Séparer explicitement les capacités des workers inspecteur/runtime, filtrer leurs environnements, refuser tout opcode inspecteur côté runtime ; garantir que ses credentials privilégiés ne sont pas accessibles au processus runtime. Un même compte OS pouvant lire tous les fichiers reste une limite : retirer une variable seule n'est pas une isolation hostile complète. Démontrer la frontière réellement revendiquée|
|B02 — majeure, S03 incomplet|`scenarios-r8.mjs:31–39` et dictionnaire attacks : INSERT/UPSERT/COPY surtout snapshot, UPDATE ownership, DELETE event ; pas chaque famille d'écriture sur chacune des trois tables. La vue n'est pas accordée au runtime : son refus seul ne teste pas une vue effectivement accessible/modifiable|Compléter la matrice table × opération et contrôles ACL effectifs, avec avant/après pour chaque tentative. Tester les chemins de vues dans une fixture privilégiée bornée sans accorder une capacité de bypass en exploitation. Ne pas proclamer le S03 exhaustif actuel|
|B03 — majeure, S14 incomplet|`scenarios-r8.mjs:171–181` : fonction non commise, catalogue owner/ACL inspecté, appel runtime 42883 puis rollback. Cet appel démontre l'invisibilité MVCC, pas le refus EXECUTE sur une fonction commise|Conserver ce test ; ajouter une fonction sonde commise sans grant, refus 42501 depuis runtime, ACL effectives et suppression contrôlée. Ne pas remplacer 42883 par 42501 dans le cas non commis|
|B04 — majeure, nettoyage de panne|S11 crée fonction puis trigger avant d'entrer dans try/finally ; si CREATE TRIGGER échoue, fonction résiduelle. Runner finally tue les enfants mais ne recense pas les DDL persistés S03/S11. Aucun timeout de clôture ni traitement explicite de spawn error|Registre borné des objets/session/PID créés, prise en charge des créations partielles, vérification finale catalogue ; procédure de récupération opérateur après crash. Conserver fixtures et preuves, pas de DROP global aveugle|
|B05 — majeure, traçabilité insuffisante|`run-r8.mjs:85` n'exporte que ID/statut/tous PID/nombre de jeux ; pas d'association précise des backends et assertions/version/génération par scénario. L'attestation cible ne porte pas l'identifiant système du cluster|Préparer preuve expurgée par scénario avec backend/identité SQL pertinente, résultat attendu/obtenu, versions, compteurs, étapes/barrières et identité positive du cluster. Garder tokens/snapshots hors rapport ; journal de planification ne vaut pas résultat|

Autres risques à traiter avant la campagne : le wrapper worker capture la variable globale mutable `client` dans query/end/onFailure (`worker-r8.mjs:68–76`). Une réacquisition sur le même worker peut détourner les callbacks d'un ancien handle vers une nouvelle session. Capturer un client immuable par capacité ou interdire cette réutilisation ; ajouter une reproduction locale avant correction. Aucun défaut PostgreSQL n'est affirmé sur ce seul constat.

S01 soumet deux RPC concurrents mais ne possède pas de barrière de préparation commune des deux backends ; une course réellement chevauchée n'est pas assurée par la seule création de deux PID. Préparer une barrière prête/GO et conserver les preuves. Les vingt retries immédiats après crash ne garantissent pas un délai de libération OS/PG suffisant ; définir une attente bornée observée, sans inventer de bail.

Ces changements relèvent du harnais et de sa sécurité préparatoire, pas d'une nouvelle règle métier. **Ils ne sont pas effectués dans R9.** Aucune nécessité de changer le SQL n'est démontrée par une erreur réelle ; renforcer les garde-fous d'identité SQL reste une proposition à revoir avant application, sans accorder de droits administratifs au runtime.

## 6. Audit individuel S01–S14

Test exact : chaque ligne correspond à l'objet `{id:'Sxx', async run(k)}` de `tests/persistence143b/scenarios-r8.mjs` ; lignes d'entrée ci-dessous. A/B/C sont de vrais enfants Node utilisant des pg.Client, I l'inspecteur privilégié. Toutes les assertions restent **NOT RUN PostgreSQL**. « Préparé » ne signifie pas PASS.

|Cas / ligne|Préconditions, processus et assertions présentes|Preuve attendue / réserve / nettoyage|
|---|---|---|
|S01 / 13|Jeu UUID absent, A/B PID différents, Promise.all acquisition ; un ACTIVE/un conflit, un ACQUIRE, génération 1 et backend gagnant|Deux backend prêts puis concurrence tracée ; B05 et barrière manquants. Release gagnant ; enfants clos en fin|
|S02 / 21|A possède et ferme session, B reprend ; génération augmente ; ancien token commit/release et ancien handle refusés ; état intégral inchangé|Rejet SQL/backend indépendant et absence d'effet ; sessions fraîches réelles ; release B. Ancien processus demeure, ancienne session fermée : ne pas présenter cela comme révocation d'une session encore vivante|
|S03 / 31|A runtime, I avant/après, attaques DML/séquences 42501, vue temporaire et mutation normale finale|B02 à clore ; table/opération, SQLSTATE et état avant/après à archiver ; DROP VIEW finally normal, récupération crash manquante|
|S04 / 41|A rollback injecté ; barrière après fonction avant COMMIT, kill OS A ; B reprise puis ACK COMMIT perdu, C duplicate|Avant/après indépendants, un effet/version+1/MUTATE/ID ; vrai crash applicatif, pas crash PostgreSQL ; release C, kill enfants|
|S05 / 51|A session vivante sans appel, B conflit ; kill A, B reprend, génération supérieure, snapshot/recover exacts|Pas de lease/RTO prétendu ; observer libération PG ; release B. Fixtures conservées|
|S06 / 58|Fixture économique technique à deux joueurs ; deux commandes sur même owner sérialisées ; nouveau processus B pour replay ; deux IDs/version égale|Un achat coût 1, pièces finales 3, pile c#1+w#1, PM 3 ; un gagnant CAS et conflit ; pas deux writers SQL simultanés autorisés ; releases|
|S07 / 69|Neuf joueurs, vraie fenêtre préparation expirée ; deux expirations même owner, manuel/timeout ; autre backend avec token A refusé|Un ready, un TIMEOUT, ledger/fenêtre/ressources/PM cohérents ; course P5 ; pas deux owners légitimes ; pas scheduler ; release des trois fixtures|
|S08 / 88|A attaques DDL/escalade, I lit flags/membership ; cinq attributs privilégiés faux et pas owner DB|B01 bloquant pour séparation processus ; compléter memberships transitifs/privilèges effectifs, pas seuls flags ; release A|
|S09 / 96|NULL, zéro, UUID forgé/mal typé, autre jeu/backend, helper privé, search_path hostile, overload/cast refusés|AO001/42501/22P02 attendus, état inchangé ; noms temporaires et génération positive erronée à étendre pour exhaustivité ; release|
|S10 / 109|Réentrance AO002, unlock manuel puis garde AO001, B reprend ; nouvelle acquisition raw dans BEGIN puis ROLLBACK|Pas d'autorité du token annulé, ligne neuve absente, génération B supérieure ; unlock explicite et fin sessions ; ajouter tentative commit après rollback/unlock, pas seulement verify|
|S11 / 123|Deux jeux même commandId accepté ; I installe trigger de panne journal sur un seul jeu ; snapshot/ledger/journal inchangés après rejet|Atomicité réelle à éprouver ; B04 création partielle/arrêt brutal ; DROP trigger puis fonction et releases ; pas simple mock|
|S12 / 133|Présence/résolution/admin via ponts, ancien ROUND_END sans deadlines, reprise B identique, ruleset candidat refusé ; seed génération >2^53|Revenu +1, pas deadline inventée, événements système, échéance tracked 1030000, génération chaîne exacte ; fixture privilégiée neuve explicitement autorisée ; pas preuve de tous anciens snapshots|
|S13 / 153|Jeu sentinelles privées, gateway réel sur sockets mémoire, owner/cible/tiers/remplacement, ancien socket refusé, transfert puis projection identique|Pas secrets/fencing dans vues exposées/sorties/logs ; B05 ; aucune preuve TCP/Chrome ni comparaison exhaustive d'oracles entre mondes secrets ; release B et scan log avant fin, pas audit complet des logs futurs|
|S14 / 171|I crée sonde dans BEGIN, owner/default ACL vérifiés, autre runtime voit 42883, ROLLBACK puis absence|B03 ; ajouter cas commis/42501, conserver cas rollback ; pas d'exécution réussie attribuée à une fonction invisible|

Le runner inspecte tous ses gameIds en REPEATABLE READ READ ONLY après chaque scénario et vérifie séquence logique, xid récent commis, recorded_at parseable et outcome. Cela renforce l'oracle indépendant ; cela ne remplace pas les assertions absentes. Les contrôles locaux de présence de chaînes/fonctions dans `coverage-r8.test.mjs` ne prouvent ni ces courses ni les ACL.

## 7. Plan exact proposé — NON AUTORISÉ À EXÉCUTER PAR R9

### 7.1 Porte d'entrée et sauvegarde froide

1. Clore B01–B05 et réserves de harnais, revoir les diffs et geler les empreintes. Obtenir autorisations utilisateur/Codex distinctes pour démarrage dédié, lecture administrative d'identité, sauvegarde, DDL/ACL/HBA/credentials, tests/fixtures et nettoyage. Tout refus = STOP, aucun outil alternatif.
2. Avant démarrage : vérifier en lecture seule binaires PostgreSQL 18.6, chemin absolu réel sans redirection ambiguë `C:\ANT.local\postgres-143b`, PG_VERSION, configuration et éventuels fichiers PID, état du port 5543 et absence de processus utilisant ce répertoire. Si processus ambigu ou port occupé : STOP, ne rien arrêter. Ne consulter ni base ni sauvegarde MAIN/TEST.
3. Cluster dédié confirmé arrêté : sauvegarde physique froide de **tout** PGDATA, WAL et éventuels tablespaces identifiés ; configurations/HBA et ACL Windows incluses. Toute redirection/tablespace hors cible non identifié = STOP. Destination neuve hors dépôt à autoriser explicitement, jamais écrasée ; manifeste taille/SHA-256, ACL protégées, secrets/configurations privés non publiés. Vérifier intégrité du fichier pg_control avec l'outil approprié et identifiant système via pg_controldata, sans lancement base. Pas de copie à chaud présentée comme backup cohérent. Snapshot des ACL/ownership/rôles SQL après démarrage pour compensation, sous stockage privé.
4. Démarrer uniquement ce cluster avec pg_ctl binaire vérifié, PGDATA absolu et journal privé exact ; aucune commande de service global. Vérifier PID/binaire/ligne de lancement et écoute TCP 127.0.0.1:5543 seulement, aucune interface externe/IPv6 ouverte. Ne pas modifier les ports historiques.
5. Première connexion administrative explicitement ciblée, sans chaîne générique ni fallback : comparer data_directory canonique, system_identifier SQL et copie froide, version serveur 18.6, current_database=ant_143b_dev, inet_server_addr=127.0.0.1, inet_server_port=5543, session_user=ant_143b_admin, port/listen et chemins config/HBA. Archiver seulement les valeurs non secrètes. Toute différence = STOP **avant écriture** et arrêt contrôlé du seul cluster lancé si son identité demeure certaine.
6. Confirmer base dédiée sans tables applicatives, ni schémas ant_private/ant_api, ni rôles futurs déjà présents ; état R1 app propriétaire, ACL et memberships attendus. Examiner également absence de tables publiques historiques, extensions, triggers/event triggers ou grants inattendus susceptibles d'altérer le DDL. Anomalie = STOP sans DROP/réinitialisation.

L'attestation future doit lier répertoire, system_identifier, version, PID, date de vérification et référence d'autorisation. Les trois égalités base/port/listen du runner et le nom du fichier ne sont pas seuls une preuve d'identité. L'opérateur doit garder le contrôle du même cluster/endpoint pendant l'exécution.

### 7.2 Application proposée et identités

|Ordre|Identité et opération exacte|Condition de sortie|
|---|---|---|
|A|admin dédié : appliquer uniquement `000-roles.PREPARED.sql` approuvé|Transaction 000 commise, trois rôles créés, base transférée, droits comme section 4 ; aucune autre base modifiée|
|B|admin dédié : provisionner deux mots de passe SCRAM hors logs ; HBA exact pour runtime et migrator, base ant_143b_dev, adresse 127.0.0.1/32, scram-sha-256 ; préserver accès admin dédié et rejets restants|Aucun trust, aucune règle large all/all, aucun credential dans repo/rapport/argv ; validation de configuration puis reload du seul cluster dédié autorisé|
|C|migrator connecté en tant que migrator : appliquer uniquement `001-ownership.PREPARED.sql` approuvé ; SET LOCAL ROLE inclus|Transaction 001 commise ; objets et propriétaire exacts ; aucune table publique ni ancien schema.sql appliqué|
|D|inspecteur privilégié séparé : catalogue et ACL effectives|Exactement objets/signatures attendus ; aucun EXECUTE PUBLIC, runtime sans DML/DDL/séquences/CREATE/TEMP ou rôle élevé, owner NOLOGIN et non superuser|
|E|runtime : connexion SCRAM positive, tentative connexion hors cible refusée selon HBA préparé, API/gardes dans fixtures autorisées|Ne pas « tester » une connexion MAIN/TEST ; les essais négatifs ne ciblent que ce cluster dédié et bases/rôles de test explicitement approuvés|

Commandes modèles **à présenter à approbation ultérieure, pas exécutées** :

```text
psql.exe -X -w -h 127.0.0.1 -p 5543 -d ant_143b_dev -U ant_143b_admin -v ON_ERROR_STOP=1 -f C:\ANT\apps\server\sql\143b\000-roles.PREPARED.sql
psql.exe -X -w -h 127.0.0.1 -p 5543 -d ant_143b_dev -U ant_143b_migrator -v ON_ERROR_STOP=1 -f C:\ANT\apps\server\sql\143b\001-ownership.PREPARED.sql
```

Utiliser le binaire absolu vérifié sous `C:\Program Files\PostgreSQL\18\bin`, un PGPASSFILE privé autorisé et un environnement nettoyé ; ne jamais mettre le secret dans la commande. Ne pas activer un echo de requêtes/paramètres sensibles. ON_ERROR_STOP est indispensable pour qu'un script en erreur ne soit pas interprété comme une application réussie. Aucune génération Drizzle, aucun push automatique ; 000 et 001 sont **deux commits distincts**.

Détail des ACL à appliquer : celles des lignes 11–15 de 000 et 10–14/229–233 de 001, intégralement recensées en section 4. La seule membership ajoutée est storage_owner → migrator avec INHERIT FALSE/SET TRUE, sans ADMIN OPTION accordée par le script. Aucun octroi pg_signal_backend, pg_*_all_data, accès fichiers/programmes, contrôle de paramètres réservés ou capacité DDL au runtime. Configurer et vérifier log_statement=none, log_min_error_statement=panic et absence de paramètres/payloads dans les erreurs/logs, dont log_parameter_max_length_on_error=0 ; tout changement de configuration nécessite son autorisation distincte.

### 7.3 Ordre des tests et preuves

Après correction/revue du harnais, exécuter son ordre fixe **S01, S02, S03, S04, S05, S06, S07, S08, S09, S10, S11, S12, S13, S14** ; le premier FAIL arrête la suite et conserve la reproduction. Les tests ne sont pas une procédure d'application du schéma. Aucun serveur applicatif, écoute WebSocket ou scheduler nécessaire.

Commande future : `node tests/persistence143b/run-r8.mjs --authorized-pg-test`, depuis C:\ANT, après approbation effective. Exiger les marqueurs `ANT_143B_PG_TEST_AUTHORIZATION` et `ANT_143B_TEST_DDL_AUTHORIZATION` égaux à SEPARATELY_APPROVED, référence d'autorisation et attestation cible fraîche, chemins privés runtime/inspecteur et seul log dédié. Ces variables sont des garde-fous, pas des permissions acquises. La future séparation B01 doit filtrer ces données par processus ; ne pas lancer la version actuelle telle quelle.

Pour chaque Sxx : préconditions/fixture identifiées, PID OS et backend associés à l'acteur, session_user et rôle effectif contrôlés, chronologie des barrières, codes attendus/obtenus, relecture indépendante, compteurs/versions/séquence et assertions économiques expurgées. Preuves privées protégées, pas de snapshots/token/mots de passe dans stdout ou rapport. Toute fuite = STOP. Temps d'attente bornés ; conserver NOT TESTED pour la suite non exécutée, et BLOCKED si précondition absente.

PASS du lot futur exige 14 cas réellement exécutés et verts, droits runtime testés sous runtime, aucune divergence état/ledger/journal, aucun double effet et nettoyage vérifié. Un résultat inattendu 42xxx n'est pas une preuve de refus de droit 42501. S13 ne donne aucun PASS TCP/Chrome. Un PASS S01–S14 ne certifie ni routage distribué, ni scheduler persistant, ni exploitation publique.

## 8. Retour arrière, nettoyage et arrêt — plan soumis à autorisation

### 8.1 Échec avant commit et arrêt des tests

Une erreur dans 000 ou 001 avant son COMMIT doit annuler **sa** transaction ; confirmer l'état et la fermeture de la session. Les identités de séquences peuvent être consommées sans mutation métier durable ; pas de remise à zéro pour masquer ces trous. Un verrou consultatif de session acquis dans une transaction annulée peut subsister : fermer uniquement les backends de test identifiés.

Sur FAIL/crash : conserver preuves expurgées, suspendre tout nouveau test, fermer/tuer uniquement les enfants créés et leurs sessions identifiées. Vérifier les sessions par PID/backend/start-time de l'inventaire, pas uniquement par numéro réutilisable. Aucun balayage ni arrêt d'un service historique. La reconnexion de l'inspecteur pour cleanup exige sa propre autorisation et la même vérification d'identité.

### 8.2 DDL déjà commis : compensation explicite

**ROLLBACK ne défait pas un COMMIT antérieur.** Si 001 échoue après succès de 000, les rôles et le transfert de propriété de 000 restent présents. Ne pas relancer aveuglément CREATE ROLE ou prétendre être revenu à R1.

Procédure de compensation à préparer/revoir contre l'inventaire préflight, puis autoriser explicitement :

1. Arrêter les writers dédiés et confirmer aucun propriétaire/session de test vivant ; enregistrer tout objet résiduel.
2. Retirer les triggers `fail_audit_*` **exactement recensés** de ant_private.ant_game_event, puis leurs fonctions ; retirer vues `probe_view_*` et sondes `acl_probe_*` recensées. Pas de suppression par wildcard ni CASCADE non inventorié. Les fixtures de données restent dans la base dédiée pour diagnostic sauf autorisation de suppression séparée.
3. Si retour complet au schéma pré-001 exigé : retirer les sept fonctions API et deux helpers listés section 4 avec leurs signatures, puis ant_game_event, ant_game_snapshot et ant_game_ownership ; leurs index/séquences d'identité dépendantes suivent les tables. Retirer les deux schémas désormais vides avec RESTRICT. Vérifier les dépendances avant chaque DROP ; toute dépendance inattendue = STOP. Ce plan détruit les seules fixtures dédiées et nécessite une autorisation explicite, **pas accordée ici**.
4. Restaurer exactement le défaut ACL antérieur enregistré pour storage_owner et les ACL base/public ; remettre la propriété ant_143b_dev à ant_143b_app si l'objectif approuvé est R1. Révoquer la membership migrator→storage_owner ; après contrôle d'absence de dépendances dans tout le **cluster dédié**, supprimer les trois nouveaux rôles si approuvé. Pas de REASSIGN OWNED/DROP OWNED global. Les ACL initiales ne sont pas devinées : utiliser la capture préflight.
5. Restaurer les fichiers HBA/config dédiés sauvegardés et retirer les seuls credentials créés pour le test selon procédure privée. Ne pas effacer le backup, les preuves ou les credentials historiques. Revalider absence d'objets applicatifs, base/rôle/ACL R1, écoute loopback.

Si l'état partiel ne permet pas cette compensation sûre, arrêter le cluster et préserver PGDATA pour analyse. Le backup froid est un point de restauration, **pas une autorisation d'écraser le cluster** : une restauration dans un emplacement neuf et port distinct nécessite un nouvel arbitrage. Aucun déplacement, suppression ou réinitialisation du cluster conservé n'est inclus dans ce plan.

### 8.3 Arrêt final

Après vérification des seuls objets/sessions dédiés et conservation des preuves, arrêt propre de la seule instance démarrée, avec binaire vérifié et `pg_ctl -D C:\ANT.local\postgres-143b stop -m fast -w`. Ne pas utiliser immediate ou un arrêt de service global. Vérifier fin du PID exact, absence de postmaster.pid actif et port 5543 libre. Si arrêt échoue ou PID ambigu, STOP et demander intervention ; ne pas tuer un autre occupant. PGDATA et sauvegarde sont conservés. Aucun port 3102/5174 nécessaire pour ces tests sans serveur.

## 9. Non-régression et isolation vérifiées statiquement

Recherche des imports : seuls les modules préparés et leurs tests/harness référencent ownership143b, owned-game-service143b et system-mutations143b ; aucun lanceur actif raccordé. `ownership143bConfiguration.enabled=false`, migrationsAllowed=false ; proposition JSON `PROPOSED_NOT_VERIFIED_NOT_ACTIVE`, enabled=false, verifiedDedicatedInstance=false, pas de fallback historique. Le nom de rôle de cette ancienne proposition n'est pas une configuration à utiliser.

Les ponts passent création/commandes, présence, TIMEOUT, RESOLUTION et ADMIN_RESUME par l'owner ; put est rejeté, reprise simple read, deadlines réconciliées avant CAS sans timer créé. Ils ne remplacent pas les writers historiques : `PostgresGameRepository.put` conserve son UPSERT non protégé et `PostgresAuditLog.append` son append séparé ; ces chemins ne doivent jamais recevoir les nouveaux credentials. Le scheduler historique n'est ni modifié ni activé.

SHA-256 recalculés des sept fichiers de garde historiques, identiques aux références R1/R8 :

```text
scripts/dev-server.ts F28F3956885FFC4A57BDC6BBA67A50F7C603B604DE4FE9BBE0635FAFCF1899BC
scripts/ant-start-test.ps1 6CA3667B6B2ECA74685C973D958D4EA4D1AF86593BBA0F4EE66E8318D98BBF9B
scripts/ant-start-client.ps1 D231EAAFDE8344DAAAABA18E5F1816D1DF570A79B8F188F8C100641B4E1C62D5
scripts/ant-status.ps1 D97AFE90ACC7D785CDF767AC410B04C10713409E0565DD544EAAB8888FADC940
ANT.bat E5B21E18612430F4D4280BB16C6C75E7B4B1944920EB83417447D6B774C4CF06
ANT E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
docs/technical/POSTGRES-143B-PROPOSITION.json 3668D92BF7841898539128BB6A7AFDBEE4B104383D62F186AF132769DE49407E
```

Aucun code, protocole public, projection privée, règle métier, configuration, test ou dépendance modifié par R9. Ce constat repose sur le périmètre des opérations de ce lot et les recherches/empreintes citées ; pas sur un historique Git complet ni une lecture des données réelles. MAIN/TEST, leurs sauvegardes et processus n'ont pas été consultés ou utilisés. Aucun secret ouvert, aucune connexion base, aucun serveur ou enfant de test lancé, aucun port occupé par ce lot. Aucun nouvel état courant de disponibilité des ports/serveurs existants n'est revendiqué.

## 10. Autorisations encore nécessaires et verdict

Prochaine intervention proposée : correction préparatoire du harnais B01–B05 et réserves associées, sans PG, puis revue et validations locales autorisées. Ensuite seulement soumettre le lot exact de démarrage/identification, backup privé, application 000/001, credentials SCRAM/HBA, inspection des droits, DDL de test S03/S11/S14 et seed S12, exécution S01–S14, lecture du seul suffixe log dédié, cleanup/arrêt. Toute modification SQL devra être justifiée et faire l'objet d'un diff revu avant application.

**BLOCKED — pas d'autorisation d'exécution PostgreSQL à déduire de ce rapport.** Blocages préparatoires identifiés ; pas de fail PostgreSQL inventé, pas de garantie multiprocessus annoncée. Après leur clôture, READY signifierait uniquement « prêt à demander une exécution dédiée contrôlée », jamais « sécurité PostgreSQL déjà démontrée ».

**Déploiement persistant multiprocessus : NO-GO maintenu. STOP après ce rapport ; aucune implémentation corrective, aucun raccordement, aucune migration, aucun engagement de 143.C.**
