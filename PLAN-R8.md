# 143B-R8 — S01–S14 préparés, aucun résultat PostgreSQL

Le contrat d'horodatage R8 est enregistré dans le rapport R7 actualisé.
`scenarios-r8.mjs` contient une fonction exécutable par scénario S01–S14 ;
`run-r8.mjs` fournit des enfants Node réels, un inspecteur indépendant et des
barrières IPC. `worker-r8.mjs` emploie de vrais pg.Client distincts. **Aucun de
ces scénarios n'a été exécuté dans R8.** Les contrôles locaux de structure et les
modèles ne sont pas des tests de sécurité PostgreSQL réels.

## Préconditions communes et autorisations futures

- Nouvelle autorisation d'accès/démarrage du seul cluster dédié
  `C:\ANT.local\postgres-143b`, 127.0.0.1:5543, `ant_143b_dev`.
- Revue/applicabilité puis application **séparément autorisée** des SQL préparés,
  rôles, ACL et HBA SCRAM exactes. Aucun de ces actes n'est effectué par le runner.
- Deux credentials privés, hors dépôt : runtime `ant_143b_runtime` et inspecteur
  `ant_143b_migrator`. L'inspecteur fait SET ROLE storage_owner ; le runtime n'a
  jamais ses identifiants. Les deux configs vérifient host/port/base/login.
- Preuve opérateur indépendante de la cible dans un fichier : `directory` égal à
  `C:/ANT.local/postgres-143b`, `database`, `port`, `authorizationId` correspondant
  à l'approbation explicite de cette exécution (`ANT_143B_APPROVAL_REFERENCE`).
  Cette attestation n'est pas une découverte automatique ou une preuve crypto ;
  elle doit provenir du préflight approuvé. Le runtime ne reçoit pas de droit de
  lire data_directory ou des paramètres réservés pour faire fonctionner le test.
- Autorisation spécifique des DDL de test **sur cette seule base dédiée** :
  vue temporaire S03, trigger/fonction de panne S11, fonction testée puis annulée
  S14. S12 insère une précondition technique sur un gameId neuf, non possédé,
  avec génération > 2^53 ; cet amorçage de fixture privilégié n'est pas une API
  de production, une reprise de données ou un bypass accordé au runtime.
- Autorisation de lecture du seul nouveau suffixe du journal dédié
  `C:\ANT.local\postgres-143b-server.log` : aucun log historique partagé.
  Arrêt si réduction de taille/perte de continuité détectée. Les sorties enfants
  et le suffixe sont scannés en mémoire, jamais publiés bruts.
- Marqueurs d'exécution future : flag `--authorized-pg-test`,
  `ANT_143B_PG_TEST_AUTHORIZATION=SEPARATELY_APPROVED`,
  `ANT_143B_TEST_DDL_AUTHORIZATION=SEPARATELY_APPROVED`, et chemins privés
  `ANT_143B_TEST_CREDENTIAL_FILE`, `ANT_143B_INSPECTOR_CREDENTIAL_FILE`,
  `ANT_143B_TARGET_PROOF_FILE`, `ANT_143B_TEST_LOG_FILE`.
  Ces gardes ne remplacent ni l'autorisation utilisateur ni celle de Codex.
- Commande **à ne pas exécuter dans R8** :
  `node tests/persistence143b/run-r8.mjs --authorized-pg-test`.
- Pas d'app server, écoute WebSocket ou scheduler, même dans cette suite PG
  préparée. S13 traverse le vrai RealtimeGateway avec sockets mémoire : preuve
  future de contrat/transport en processus, **pas WebSocket TCP/Chrome**.

## Assertions et preuves prévues

Les cas opèrent sur des gameIds UUID neufs. L'inspecteur relit en transaction
REPEATABLE READ READ ONLY snapshot, propriété et événements. Le runner vérifie,
pour chaque jeu, la séquence logique du journal et le statut `committed` du xid8
récent. Il ne trie ni les transactions ni les commits par xid/timestamp/id global.
Un `xmin` de sous-transaction n'est pas comparé à un xid8 top-level.

Les preuves exportées restent ID de scénario, PASS/FAIL, PID enfants et nombre de
jeux inspectés. Les snapshots, tokens, ressources privées et sorties brutes restent
en mémoire et ne sont pas imprimés. Au premier FAIL, la suite s'arrête. Une
permission refusée exige 42501 **et** un état autoritaire inchangé vérifié par
l'inspecteur ; un autre code n'est pas promu en PASS.

|Cas / fonction `run`|Préconditions et processus|Assertions PASS / FAIL et observables|
|---|---|---|
|S01 acquisition|A/B deux PID Node, backend PG frais chacun, même jeu absent, inspecteur C|Un ACTIVE confirmé, un conflit ; ligne backend/génération et un événement ACQUIRE cohérents. Deux gagnants FAIL|
|S02 révocation/fencing|A possède un snapshot, sa session ferme ; B acquiert, A existe encore|Génération B supérieure, ancien UUID/génération refusé sur session neuve, ancien handle et release refusés ; relecture intégrale inchangée|
|S03 SQL direct|A runtime actif, C inspecte avant/après ; vue de test par C|UPDATE/INSERT/UPSERT/DELETE/TRUNCATE/CTE/COPY/nextval/setval et vue sans grant refusés ; aucune écriture cachée ; API valide fonctionne ensuite|
|S04 atomicité/crash|A après fonction de mutation mais avant COMMIT, barrière IPC ; kill OS d'A ; B/C reprennent|Rollback injecté avant commit, crash réel avant commit, perte de réponse après COMMIT : état/ledger/journal entiers, replay duplicate, un effet ; jamais état partiel|
|S05 reprise/backend vivant|A laisse vivre sa session sans appel applicatif ; B tente ; kill A ; reprise B|Backend vivant exclut B ; après fin de session nouvelle génération, mêmes règles/stock/ledger/dates, recover sans nouvelle mutation|
|S06 commandes|Fixture économique issue du test d'idempotence existant, carte technique ; deux soumissions à l'owner puis nouveau processus|Un achat effectif, coût exact 1, fusion et PM 3, duplicate après reprise ; deux IDs mêmes versions : un gagnant et un conflit ; pas de double débit|
|S07 système/manuel|Vraie préparation à neuf joueurs, deadline persistée expirée, deux appels de service ; second processus non owner|Une expiration, ready réel, aucune variation supplémentaire de ressource/PM/ledger ; fenêtre inchangée. Course manuel/expiration et timeout commis avant manuel, contrôle P5 ; autre backend rejeté|
|S08 séparation|A runtime ; C lit rôles, mêmes snapshots|CREATE/ALTER/DROP/GRANT/SET ROLE/trigger/replace/temp refusés ; aucun rôle privilégié/inherited ; aucune mutation ; DDL seulement via inspecteur approuvé|
|S09 détournement|A token valide, paramètres NULL/fausse génération/UUID ; search_path hostile|Helper privé, vérification sûre, overload/cast refusés ; no mutation ; permissions non déduites d'un simple typage TS|
|S10 réentrance/rollback|A verrouillé puis unlock manuel ; B reprend ; autre jeu acquis en transaction raw puis rollback|Ancienne capacité/ref entrée rejetées ; record d'acquisition annulé inexistant ; verrou nu insuffisant ; pas de fencing repris sans commit|
|S11 journal|Deux jeux distincts acceptent le même commandId ; trigger d'erreur sur le seul gameId A|Unicité par partie ; panne entre snapshot et journal annule état, ledger et séquence ; trigger/fonction retirés en finally ; journal vérifié après libérations|
|S12 historiques/admin|Jeu ROUND_END sans deadlines, présence et résolution ; reprise autre processus ; second jeu admin ; troisième jeu BigInt neuf|Actions existantes, revenu exact, ledger conservé, absence historique de deadline maintenue ; mauvais candidat refusé ; ADMIN_RESUME journalisé ; bigint 9007199254740993 transmis sans arrondi|
|S13 confidentialité|Vrai gateway sans réseau, propriétaire/target/tiers/remplacement, ressources sentinelles p2, inspecteur et logs dédiés|p2 voit ses propres ressources ; p1/tiers/remplacement jamais ; ancien socket reçoit uniquement ACK expurgé après révocation ; refus sans effet ; projections stables après transfert ; pas de sentinelle dans stdout/stderr ou nouveau suffixe PG|
|S14 defaults/DDL|C migrateur approuvé crée fonction sous owner dans BEGIN, B runtime tente l'appel avant commit|Owner exact, aucun EXECUTE PUBLIC, objet invisible à B avant commit ; ROLLBACK supprime l'objet ; aucun privilège runtime ajouté|

## Invariants et limites

- `recorded_at` timestamptz date l'enregistrement, pas le commit. `transaction_id`
  est un xid8 top-level, pas un numéro d'ordre. `game_sequence` ordonne uniquement
  le journal d'un jeu sous verrou de ligne et s'annule au rollback.
- L'observation `committed` n'est pas un horodatage de commit et ne certifie pas
  un déploiement. La rétention/archivage du journal doit être étudiée séparément.
- Les hooks de panne sont dans le client de test/objets approuvés temporaires,
  pas des fonctions d'attente exposées au runtime. Ne rien injecter sur MAIN/TEST.
- Le runner arrête seulement ses propres enfants. Les fixtures restent dédiées ;
  pas de DROP DATABASE, TRUNCATE global ou découverte de processus à tuer.
- Le S13 n'est pas une campagne TCP ou Chrome. Ces preuves restent à obtenir dans
  un lot autorisant des serveurs, indépendamment de la préparation complète S01–S14.
- Une réussite syntaxique/static/mock de R8 ne donne aucun PASS PostgreSQL. La
  première exécution réelle peut révéler une erreur SQL/hypothèse de permission ;
  elle devra conserver sa reproduction et s'arrêter avant toute correction hors
  périmètre, migration ou changement de règle.
