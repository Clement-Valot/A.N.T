# 143.B — Fondations de persistance et propriétaire authoritative unique

8 novembre2026. **État actualisé après 143B-R4 : audit de sécurité et conception terminés, soumis à validation ; aucune implémentation ni preuve de propriété PostgreSQL.** R3 est validée comme base de travail ; R4 impose une frontière SQL non contournable par le runtime. Provisionnement R1 vérifié puis arrêté ; chemin confirmé par R3. Sections 1–11 historiques, reprises 12–15. Six contrats restent explicitement reconstruits. R4 est statique, sans connexion PostgreSQL.

## 1. Arbitrages et portée

Décisions utilisateur reçues avec le cahier143.B :

- **143A-R1 STACK** : conserver Fastify/pg/Drizzle ; aucune migration Express/Prisma.
- **143A-R2 RÉFÉRENTIEL** : reconstituer M1.1–M1.6 depuis les sources validées et l'implémentation, avec traçabilité, sans les présenter comme originaux ; STOP en cas de contradiction LOCKED.
- **143A-R3 POSTGRESQL** : préparer une cible dédiée au développement, totalement séparée de MAIN/TEST. Ne pas réutiliser une connexion historique ; provisionnement hors dépôt soumis à autorisation explicite. Toute migration exige identification positive de la cible et **autorisation supplémentaire**.

Ces décisions lèvent les ambiguïtés de stack et autorisent les reconstructions, mais ne prouvent pas qu'une instance dédiée existe déjà. Aucune autorisation générale de connexion à la base locale historique n'en est déduite.

Référence conservée : certification navigateur GO uniquement en mémoire isolée supervisée, limitation142J-R1 bornée à ce périmètre ; exploitation publique NON AUTORISÉE ; déploiement persistant multiprocessus NO-GO.

## 2. Sources et préflight

Sources examinées : [143.A](AUDIT-ARCHITECTURE-PERSISTANTE-143A.md), [142.J actualisé](DECISION-CERTIFICATION-NAVIGATEUR-142J.md), [142.I-R1](CAMPAGNES-CERTIFICATION-FINALE-142I.md), [journal LOCKED](../decisions/DECISION-LOG.md), M2.1/2.9/2.13, M3.1/3.3/3.4/3.7, contrats WebSocket, rapports135.C-A/B/B1 et décisions de délais139.B ; protocole, core/data, service/CAS, transport, projections, schémas SQL/Drizzle, persistance/création, scheduler et ses tests.

La hiérarchie appliquée est celle du mandat : décisions utilisateur LOCKED → références validées → contrats/rapports postérieurs validés → code observé, qui ne devient pas une autorité de gameplay. Les statuts anciens de runtime non certifié sont datés ;142 apporte les preuves mémoire/réseau/Chrome, pas celles d'un PostgreSQL réel.

Aucune contradiction mécanique LOCKED substantielle nouvelle identifiée dans cette consolidation. Les textes anciens manuels de désinformation et durées prototypes sont supplantés par les décisions récentes explicites ; aucune règle de remplacement créée. Les originaux M1 ne sont pas retrouvés et ne sont pas reproduits prétendument à l'identique. Des écarts d'infrastructure restent explicitement des lacunes, notamment audit SQL non raccordé et propriété persistante absente.

## 3. M1.1–M1.6 reconstruits et niveau de confiance

Chaque document porte « RECONSTRUCTION143.B », ses sources, décisions applicables, comportement de code, inconnus/hypothèses, écarts et limites de confiance. Aucun n'est marqué original ou validation nouvelle de gameplay.

| Document créé | Contenu consolidé | Confiance et limite |
|---|---|---|
|[M1.1 State Machine](../technical/M1.1-RECONSTRUIT-STATE-MACHINE.md)|Phases interactives/automatiques, neuf manches, fermeture/finalisation, fenêtres et P5|Élevée sur chemin actuel ; GAME_SETUP est un membre d'enum sans étape séparée jouée ; original absent|
|[M1.2 Data Model](../technical/M1.2-RECONSTRUIT-DATA-MODEL.md)|GameState/privés, cartes/instances/piles, JSONB, ledger et dates ; inconnus historiques|Élevée sur types présents ; validation globale du chargement et schéma réellement déployé non prouvés|
|[M1.3 Event System](../technical/M1.3-RECONSTRUIT-EVENT-SYSTEM.md)|Messages réseau ≠ historiques privés ≠ audit SQL ≠ traces de test|Élevée sur code constaté ; aucun bus/event sourcing durable original inventé|
|[M1.4 View Projection](../technical/M1.4-RECONSTRUIT-VIEW-PROJECTION.md)|Whitelist publique/propre, réserves cachées, faux générés, sabotage privé, fin de partie et reconnexion|Élevée sur contrats/projections et scénarios142 ; pas toutes variantes historiques ni routage distribué|
|[M1.5 Command Contracts](../technical/M1.5-RECONSTRUIT-COMMAND-CONTRACTS.md)|Enveloppe/runtime validation, inventaire commandes, CAS/replay/ACK, refus|Élevée sur interfaces et dispatcher ; IDs seuls, pas hash du payload ; aucun contrat public ownership ajouté|
|[M1.6 Software Architecture](../technical/M1.6-RECONSTRUIT-SOFTWARE-ARCHITECTURE.md)|Frontières data/core/protocol/service/repo/transport/client, stack et exploitation|Élevée sur architecture présente, partielle sur persistance ; aucune garantie multiprocessus reconstituée|

Une absence documentaire n'est pas comblée par une règle : bus distribué, mécanisme d'ownership, identité durable, migration et exploitation publique restent hors de la reconstruction de l'existant.

## 4. Architecture existante vérifiée

`GameRepository` expose get/put/compareAndSwap. Le service applique commande/orchestrateur/deadlines, ajoute commandId puis CAS unique ; duplicate reconnu avant version et après conflit. `PostgresGameRepository` possède la requête UPDATE conditionnelle et un `put` UPSERT inconditionnel ; le lanceur utilise la création corrigée INSERT ON CONFLICT DO NOTHING, pas ce `put` pour écraser une partie à la création. JSONB contient joueurs/secrets, stock/ordre, versions de règles, ledger et éventuelles dates.

Les deux tables sont décrites en SQL et Drizzle ; pas Prisma. `PostgresAuditLog` n'est pas branché sur un commit transactionnel de service. Le hub et les sessions sont des Maps locales ; deux processus ne partagent pas leur révocation/diffusion. Le scheduler activable exige un vrai repository mémoire privé, un lanceur attesté et un propriétaire local ; il refuse explicitement PG. Le scheduler relatif historique n'est pas une solution de reprise moderne.

Les tests `command-idempotence`, `local-game-creation`, `official-market-integration`, `deadlines` utilisent le vrai adaptateur SQL avec un exécuteur **simulé**. Les tests `isolated-scheduler` et WebSocket attestent mémoire/transport réel, pas deux processus PostgreSQL. Aucun composant de fencing ou réservation PG n'est déjà présent à réutiliser comme s'il était validé.

## 5. Inventaire local sans connexion ni secret

Inventaire des chemins/configurations du dépôt et de la disponibilité des outils uniquement :

| Élément | Résultat observé |
|---|---|
|Configuration PostgreSQL historique|Références dans `scripts/dev-server.ts`, `ant-start-test.ps1`, `find-double-agent.ts` et `round-end-admin-cli.ts` ; elles ne prouvent aucune cible143.B et n'ont pas été utilisées|
|Configuration143.B préexistante hors rapports|Aucun fichier de connexion/compose dédié identifié dans l'inventaire des sources hors dépendances et artefacts|
|docker, psql, pg_ctl, initdb dans le PATH|Non disponibles ; ce n'est pas une preuve d'absence de toute installation|
|Installation locale PostgreSQL|Répertoire PostgreSQL18 présent ; `bin/pg_ctl.exe` et `bin/initdb.exe` existent. Aucun exécutable PG lancé, aucun répertoire de données historique ouvert|
|Instance/base dédiée réellement identifiée|**Non** : aucune preuve positive de processus/stockage/identité/autorisations143.B. Aucun listener n'a été utilisé pour déduire une identité de base|

Aucun environnement sensible ni chaîne de connexion complète affiché. Aucune lecture de mot de passe, réutilisation de PGPASSWORD, découverte SQL de bases/roles ou interrogation de la base locale n'a été faite. Aucune inspection de MAIN/TEST ou de leurs sauvegardes.

### Configuration préparée, non active

[POSTGRES-143B-PROPOSITION.json](../technical/POSTGRES-143B-PROPOSITION.json) est un **document de préparation**, non consommé par les lanceurs :

- status PROPOSED_NOT_VERIFIED_NOT_ACTIVE, enabled=false, verifiedDedicatedInstance=false ;
- cible proposée loopback **port5543**, base **ant_143b_dev**, rôle dédié **ant_143b_owner** ; aucun de ces identifiants n'est déclaré déjà créé ;
- mot de passe absent ; seul nom de variable prévu `ANT_143B_PGPASSWORD`, distinct des variables historiques ;
- aucun fallback historique, aucun accès partagé, aucun scheduler ni déploiement autorisé.

Disponibilité du port, identité de l'instance et droits du rôle restent **à vérifier avant provisionnement**, pas à inventer depuis la proposition. Une instance séparée signifie un nouveau cluster/répertoire et une écoute distincte ; créer simplement une autre base dans le serveur partagé ne satisferait pas « totalement isolée ».

Le périmètre possible à soumettre est un **nouveau cluster PostgreSQL18**, avec données exclusivement143.B et port5543, en utilisant les binaires déjà présents sans installation. Un emplacement sous `C:\ANT\.local\postgres-143b` pourrait être proposé pour les seules données nouvelles, sous réserve d'accord et de vérification d'absence ; aucun chemin n'a été créé. Tout provisionnement/démarrage hors dépôt exige explicitement l'autorisation du §3. Aucun service Windows, configuration ou compte historique ne doit être modifié.

Même après création de la cible, l'application de `schema.sql` ou toute évolution de schéma reste soumise à **une seconde autorisation après identification positive de la base et examen du SQL**. Le présent mandat ne vaut pas cette autorisation supplémentaire.

## 6. Contrat de propriété proposé — non implémenté

Objectif indépendant du gameplay : un seul propriétaire peut engager des écritures authoritative d'une partie à un instant donné ; toutes les commandes, présences, expirations et administrations doivent entrer par cette capacité. Une simple exclusivité de scheduler ou de port serait insuffisante.

| Invariant proposé | Exigence de conception | Statut143.B |
|---|---|---|
|Acquisition atomique|Arbitre dans PostgreSQL, jamais Map locale seule|Non démontré en base réelle|
|Identité serveur|gameId + identifiant d'owner/handle interne non client|Contrat à finaliser ; aucune projection ni champ de commande ajouté|
|Lifecycle|UNOWNED→ACQUIRING→ACTIVE→LOST/CLOSED ; ancien handle définitivement inutilisable|Proposition, aucun module créé|
|Exclusivité|Deux processus concurrents : un seul owner actif ; l'autre échoue explicitement|Tests A requis|
|Écriture autorisée|Garde de capacité avant engagement **et** garantie à la frontière de commit ; CAS préservé|Une vérification locale suivie d'un pool SQL indépendant ne suffit pas|
|Perte/reprise|Pas d'auto-reconnexion qui rend la vie à un handle perdu ; reprise crée une nouvelle capacité après relecture|Pas de réinitialisation de stock/ruleset/ledger/dates|
|Commande engagée|Perte de réponse de commit = résultat incertain à relire, pas annulation promise|Contrat ACK/commandId conservé|
|Arrêt|Refuser nouveaux engagements, traiter/attendre opérations engagées, libérer l'autorité et fermer ses ressources|Pas de fermeture de processus historique|

### Option compatible à examiner : réservation sur session PG dédiée

Un verrou consultatif PG acquis atomiquement par partie sur une **connexion dédiée** peut être un premier candidat sans table supplémentaire. La réservation, toutes les écritures et leur durée de vie doivent alors dépendre de cette même session ; pas de retour au pool tant que propriétaire, pas de substitution silencieuse par un autre client SQL. À perte de connexion, invalider la capacité ; un nouvel owner ne doit pas être concurrencé par un ancien objet qui écrirait sur une connexion renouvelée.

Le verrou de session n'est pas un bail temporel : sa libération côté base suit la fin de session. Une commande déjà reçue par la base peut avoir commis avant cette libération ; il faut le traiter comme commit potentiellement acquis, pas promettre son annulation. La capacité applicative doit également empêcher deux acquisitions réentrantes utilisant la même session d'être présentées comme deux propriétaires. La construction de clé, ses collisions éventuelles et le namespace entre applications doivent être définis/testés.

**Cette option n'est pas déclarée démontrée ni choisie implicitement.** Elle ne protège pas les writers qui ignoreraient la capacité, notamment les anciens outils ou un pool indépendant. L'adaptateur isolé autorisé devra être incapable de revenir vers ce chemin ; un raccordement transversal des lanceurs historiques dépasserait143.B et imposerait STOP. Aucun verrou PG ni création de rôle/table n'a été exécuté.

### Alternative : bail avec fencing vérifié par les écritures

Si la reprise exige expiration d'un bail indépendamment de la session, l'ancien propriétaire doit être neutralisé par un jeton monotone vérifié dans **chaque commit**, avec la version CAS. Un bail seul ne suffit pas. Cela peut nécessiter colonnes/table/transaction et modification interne du repository ; sans autorisation de migration et de portée, cette voie est bloquée. Aucun epoch ajouté à GameState, aux commandes ou aux vues.

En l'absence de PostgreSQL dédié et de tests interprocessus, impossible de promouvoir l'une de ces options comme fondation garantie. La décision143A-R1 valide la stack, pas une preuve d'ownership ;143A-R3 valide la séparation de cible, pas des tables de fencing nouvelles. L'étude est conservée avant toute implémentation.

## 7. Scénarios de concurrence préparés et preuves attendues

Les scénarios suivants sont un protocole de tests à réaliser après déblocage, **pas des tests écrits/exécutés ni des PASS**. Deux objets JS ne compteraient pas comme deux processus.

| ID | Préconditions et essai réel prévu | Assertion nécessaire | Statut actuel |
|---|---|---|---|
|A|Deux processus enfants distincts, connexions dédiées à la même cible/partie fictive, barrière commune d'acquisition|Un seul handle ACTIVE ; perdant explicite ; IDs des deux processus archivés sans secrets|**BLOCKED PG**|
|B|Owner gagnant, fixture restaurée, commande valide via service et repository possédé|Un CAS accepté, ledger et effet dans même snapshot|**BLOCKED PG/runtime**|
|C|Processus concurrent tente le même ID/commande sans propriété|Aucune écriture ; après reprise autorisée, duplicate original si déjà commis ; jamais second coût|**BLOCKED PG/runtime**|
|D|Perte explicite de session/owner, puis tentative d'écriture avec ancien handle après attribution au suivant|Refus ancien handle à la frontière de commit ; état du nouveau inchangé|**BLOCKED PG/runtime**|
|E|Arrêt du processus pendant transaction/opération avec points avant/après commit|État antérieur ou état entier accepté, jamais partiel ; commit ambigu relu avec même ID|**BLOCKED PG/runtime**|
|F|Interruption puis nouveau processus ; relecture state/ledger/deadlines/ruleset/catalogue|Nouvelle propriété exclusive, aucun reroll ni double résolution ; pas de scheduler persistant activé|**BLOCKED PG/runtime**|
|G|Rejeu strict de l'enveloppe acceptée, même commandId/version/payload|duplicate sans nouveau coût/charge/CAS effet ; refus métier non converti en reçu accepté|**BLOCKED PG/runtime**|

Tests unitaires futurs de la capacité : états ACTIVE/LOST/CLOSED, garde de queue/arrêt, non-réutilisation de handle, refus sans SQL ; un double SQL pourra isoler ces invariants mais ne sera pas présenté comme preuve PG. Aucun de ces tests futurs ne doit diminuer les assertions de confidentialité, de version ou d'idempotence de142.

## 8. Vérifications réalisées et non réalisées

| Vérification | Résultat143.B |
|---|---|
|Sources et consolidation M1|Six documents créés, références/limites explicites ; pas preuve d'identité avec originaux absents|
|Inventaire configuration/outils|Lecture seule, sans connexion ; PostgreSQL18 installé mais cible143.B non identifiée|
|Configuration dédiée|Proposition JSON inactive, sans secrets, aucun lanceur modifié|
|Implémentation de propriété|**NOT IMPLEMENTED** : condition d'environnement identifié/autorisé non satisfaite|
|Tests unitaires ciblés/concurrence|**NOT TESTED** : aucun module runtime implémenté ; STOP au préflight d'environnement|
|Tests d'intégration PG A–G|**BLOCKED**, aucune preuve multiprocessus produite|
|Vitest complet/39 WebSocket/TypeScript|**NOT RUN dans143.B** : arrêt avant implémentation et commandes d'exécution ; les résultats142 restent antérieurs|
|Chrome|**NOT RUN**, aucun chemin navigateur modifié et STOP maintenu|
|Refus d'autorisation d'outil|Aucune commande de test demandée/refusée ; blocage de cible distinct d'une assertion rouge ou d'un refus utilisateur|

La certification mémoire142.J n'est pas annulée par l'ajout de documents sans effet runtime. Elle ne certifie pas cette proposition de persistance. Son SHA-256 de345 fichiers reste l'identifiant historique testé ; les nouveaux documents ne sont pas présentés comme inclus rétroactivement dans ce manifeste.

## 9. Fichiers et risques résiduels

Créés :

- `docs/technical/M1.1-RECONSTRUIT-STATE-MACHINE.md`
- `docs/technical/M1.2-RECONSTRUIT-DATA-MODEL.md`
- `docs/technical/M1.3-RECONSTRUIT-EVENT-SYSTEM.md`
- `docs/technical/M1.4-RECONSTRUIT-VIEW-PROJECTION.md`
- `docs/technical/M1.5-RECONSTRUIT-COMMAND-CONTRACTS.md`
- `docs/technical/M1.6-RECONSTRUIT-SOFTWARE-ARCHITECTURE.md`
- `docs/technical/POSTGRES-143B-PROPOSITION.json`
- Ce rapport.

Aucun fichier existant de code, test, protocole, projection, règle LOCKED, scheduler, schéma SQL/Drizzle, configuration runtime, dépendance ou migration modifié. Le journal des décisions existant reste intact ; les arbitrages reçus sont tracés dans ce rapport et les reconstructions.

Risques encore ouverts : writers sans capacité, ancienne session/owner pouvant reprendre via un pool distinct, absence d'atomicité audit, sessions durables/routage absents, format historique incomplet et environnement PG non prouvé. Aucun n'est masqué par un test mémoire. Une extension transverse ou migration nécessaire provoquera STOP avant intervention. Le champ `verifiedDedicatedInstance:false` doit rester faux tant qu'une vérification réelle autorisée n'a pas eu lieu.

## 10. Déblocage demandé et verdict

**Statut143.B : PARTIEL — documentation prête ; BLOCKED pour fondations exécutables et intégration.** Le lot n'est pas terminé et aucune propriété authoritative persistante garantie n'est annoncée.

Pour reprendre, fournir une cible déjà dédiée accompagnée de sa preuve d'isolation **sans communiquer de secret**, ou autoriser explicitement le provisionnement d'un nouveau cluster PostgreSQL18 pour143.B : répertoire de données neuf à confirmer, port5543 à vérifier, rôle/base spécifiques, aucun service Windows historique touché, aucun fallback vers5432 ou MAIN/TEST. Ne pas demander de mot de passe dans la conversation ; les credentials seront saisis/générés localement selon procédure autorisée, sans affichage.

Après provisionnement seulement : identification positive de l'instance/base/role/port et de leur séparation, examen du SQL strictement nécessaire, puis **nouvelle autorisation explicite d'application du schéma**. Avant cela, pas de connexion opportuniste à la base historique ni de migration « pour tester ». La reprise devra conserver le présent préflight et les documents, sans les réimplémenter inutilement.

Une fois les prérequis levés, sélectionner et démontrer la stratégie de propriété isolée, puis ses tests unitaires/PG réels et non-régression. Si elle demande modification du moteur/protocole/projections/scheduler ou coordination transverse non autorisée : STOP et arbitrage. Prochaine intervention : **reprise143.B**, pas143.C.

## 11. Isolation et arrêt

Aucun serveur, PostgreSQL, scheduler, test, Chrome, service Windows, container ou processus de fond lancé. Aucun accès à une base, rôle, sauvegarde ou partie historique. Aucune requête SQL, aucun initdb/pg_ctl/psql/Docker exécuté ; seuls disponibilité/chemins des binaires ont été inspectés. MAIN/TEST n'ont subi aucune intervention, leurs données n'ont pas été lues.

Aucun processus de test créé, donc aucun processus à arrêter ; l'état des ports/listeners et PID historiques n'est pas réattesté. Aucun déploiement. Exploitation publique NON AUTORISÉE, **déploiement persistant multiprocessus NO-GO maintenu**.

**STOP après ce rapport. Attendre l'autorisation de déblocage de143.B ;143.C non engagé.**

## 12. Reprise 143B-R1 — provisionnement dédié du 8 novembre 2026

**Verdict de cette reprise : PASS pour le provisionnement et l'arrêt contrôlé uniquement. 143.B reste PARTIEL pour les fondations applicatives non implémentées. Le déploiement persistant multiprocessus reste NO-GO.** Les sections précédentes décrivent le préflight initial ; le présent addendum actualise exclusivement la disponibilité de la cible dédiée.

### Décision et périmètre

143B-R1 autorise un cluster neuf `C:\ANT.local\postgres-143b`, port 5543, écoute IPv4 loopback seulement, rôle/base dédiés, sans tables applicatives ni migration. Cette cible est extérieure à `C:\ANT` ; elle ne doit pas être confondue avec une ancienne proposition sous `.local`. Aucune activation applicative n'est autorisée. Les six contrats M1.1–M1.6 restent des **reconstructions**, non les documents originaux.

### Préflight vérifié avant initialisation

| Contrôle | Résultat réel |
|---|---|
|Binaires `postgres`, `initdb`, `pg_ctl`, `psql`|Présents sous `C:\Program Files\PostgreSQL\18\bin`, version 18.6|
|Port 5543|Aucun listener ; liaison temporaire de contrôle sur 127.0.0.1 réussie puis fermée|
|Répertoire cible et parent|Tous deux absents avant toute création ; aucune donnée supprimée ou écrasée|
|Processus utilisant la cible|Aucun processus postgres/pg_ctl dont la ligne de commande référence la cible|
|Lanceurs historiques inspectés|Aucune référence au port 5543 ou au répertoire autorisé ; proposition documentaire 143.B inactive uniquement|
|Compte d'exécution|`LAPTOP-TE0A1DHA\gauth`, jeton non administrateur ; aucun nouveau service Windows|
|Secrets|Génération cryptographique de deux secrets indépendants ; fichier local hors dépôt, non affiché ; ACL limitées au compte courant et SYSTEM|

Les exécutions hors espace de travail ont fait l'objet de demandes d'approbation Codex accordées. Aucun refus utilisateur n'a été contourné. Aucune politique PowerShell n'a été modifiée.

### Instance et contrôles finaux

Preuve structurée : `artifacts/step143B-R1/verification-final.json`, contrôle final du 08/11/2026, 22:26:53–22:26:58 UTC.

| Élément | Résultat |
|---|---|
|Version serveur réelle|PostgreSQL 18.6, Windows x86_64|
|`data_directory`|`C:/ANT.local/postgres-143b`, identité vérifiée avant toute création de rôle/base|
|Port / écoute configurés et effectifs|5543 / 127.0.0.1 ; unique listener IPv4 loopback, PID correspondant au postmaster de cette cible|
|Base dédiée|`ant_143b_dev`|
|Rôle applicatif dédié|`ant_143b_app`, propriétaire uniquement de sa base dédiée ; aucune appartenance à un autre rôle|
|Administration de ce cluster|`ant_143b_admin`, superutilisateur d'initialisation distinct du rôle applicatif ; jamais réutilisé depuis un cluster historique|
|Privilèges globaux applicatifs|SUPERUSER, CREATEDB, CREATEROLE, REPLICATION, BYPASSRLS tous faux|
|Authentification|SCRAM-SHA-256 ; toutes les règles HBA valides, méthodes exclusivement SCRAM ou REJECT ; aucune règle trust|
|Mauvais mot de passe applicatif|Rejet effectif SQLSTATE 28P01|
|Accès applicatif à la base postgres|Privilège CONNECT absent ; HBA n'autorise le rôle applicatif que sur sa base|
|Ressources applicatives|Zéro relation hors catalogues système ; aucune table, vue, séquence ou schéma applicatif créé|
|Schéma public standard|Schéma fourni par initdb conservé ; droits PUBLIC retirés et droits locaux accordés au rôle dédié ; ce n'est pas un schéma applicatif ajouté|
|Exposition externe|Aucun listener sur adresse externe, wildcard ou IPv6 ; règles HBA de rejet pour les autres accès|
|Arrêt|Arrêt propre `pg_ctl -D <cible> -m fast -w stop` ; port 5543 libre, fichier postmaster.pid absent, données PG_VERSION=18 conservées|

Le rôle applicatif peut créer des objets dans **sa seule base dédiée**, mais aucune création applicative n'a été effectuée. Les secrets sont conservés dans `C:\ANT.local\postgres-143b-credentials.json`, hors dépôt ; ce rapport n'en contient ni valeur ni chaîne de connexion. Le parent a une DACL protégée limitée à SYSTEM et au compte courant ; données et fichier de secrets héritent de ces seuls accès. Le fichier temporaire du mot de passe initdb a été supprimé. Cette protection locale ne prétend pas protéger contre un administrateur Windows privilégié.

### Incidents opérationnels conservés

Les premières tentatives ne constituent pas des PASS : code de sortie PowerShell 1 en l'absence de listener ; chemin ACL mal échappé après création du seul parent vide ; attente du lanceur après démarrage ; comparaison d'adresse incluant le suffixe CIDR. Les contrôles ont été corrigés dans les seuls outils de provisionnement. Le premier contrôle SQL a confirmé l'identité du répertoire puis interrompu avant création de rôle/base sur la comparaison d'adresse ; le cluster a été arrêté proprement. La reprise a utilisé le même cluster, **sans deuxième initdb, sans suppression et sans réinitialisation**. Le contrôle final emploie `host(inet_server_addr())` et démontre toutes les assertions ci-dessus. Les états intermédiaires BLOCKED restent dans les artefacts ; seul `verification-final.json` porte le résultat final PASS.

### MAIN/TEST et fichiers

Empreintes SHA-256 identiques avant/après pour `scripts/dev-server.ts`, `scripts/ant-start-test.ps1`, `scripts/ant-start-client.ps1`, `scripts/ant-status.ps1`, `ANT.bat`, `ANT` et `docs/technical/POSTGRES-143B-PROPOSITION.json`. Cette dernière proposition reste inactive et inchangée ; elle ne devient pas une configuration runtime et son nom de rôle proposé n'est pas celui effectivement créé.

Fichiers de travail ajoutés : `artifacts/step143B-R1/provision.cjs`, `prepare-verification.cjs`, `verify-and-stop.cjs`, résultats `verification.json` et `verification-final.json`, et cet addendum source. Ces outils ne sont raccordés à aucun lanceur ; ils ne sont pas destinés à être rejoués sur une cible déjà provisionnée. Fichier documentaire modifié : le présent rapport. Hors dépôt : cluster, fichier de secrets privé et journal du seul cluster dédié.

Aucun code de production, test applicatif, contrat, moteur, catalogue, projection, scheduler, dépendance, configuration historique ou migration modifié. Aucun serveur applicatif, Chrome ou campagne lancé. Vitest, TypeScript et tests WebSocket **non exécutés dans cette reprise limitée au provisionnement**, sans reprise de résultats anciens comme preuves nouvelles.

Aucun accès PostgreSQL partagé, aucune lecture de données MAIN/TEST, aucun arrêt/redémarrage de leurs services. Seul le cluster créé pour cette reprise a été démarré puis arrêté. Aucune persistance applicative activée, aucun schéma Drizzle appliqué, aucune partie créée. Les processus de provisionnement sont terminés et aucun postmaster de cette cible ne reste actif.

### Suite et arrêt

La disponibilité physique de la cible est maintenant démontrée, mais les garanties de propriétaire authoritative, CAS multiprocessus, audit atomique et reprise ne le sont toujours pas. Proposer une prochaine autorisation séparée pour l'examen puis l'application éventuelle du schéma strictement dédié, avant toute implémentation applicative de 143.B. Le cluster reste arrêté, données conservées. **STOP : propriétaire authoritative non engagé ; 143.C non engagé ; déploiement persistant multiprocessus NO-GO.**

## 13. Préflight 143.B-R2 — STOP de clarification du chemin

Vérification statique du 08/11/2026, sans connexion PostgreSQL, sans démarrage, sans lecture du fichier de secrets :

| Source vérifiée | Constat |
|---|---|
|Répertoire `C:\ANT.local\postgres-143b`|Présent|
|Autre emplacement précédemment proposé `C:\ANT\.local\postgres-143b`|Absent|
|`postmaster.opts` du cluster|Commande PostgreSQL enregistrée avec `-D C:/ANT.local/postgres-143b`|
|Scripts de provisionnement et de vérification R1|Même cible `C:/ANT.local/postgres-143b`|
|`verification-final.json` R1|Valeur serveur historique `data_directory = C:/ANT.local/postgres-143b`|
|Présent rapport, addendum R1|Même chemin réel ; la section initiale conserve explicitement une ancienne proposition sous `C:\ANT\.local`, jamais provisionnée selon les vérifications disponibles|
|Fichier `postmaster.pid`|Absent lors de ce contrôle ; aucun redémarrage effectué|

Le chemin de la dernière exécution est donc corroboré par les fichiers locaux et la preuve SQL antérieure. Aucune interrogation du serveur n'a été réalisée dans R2 ; ces éléments ne sont pas présentés comme une nouvelle vérification SQL en direct. Deux répertoires de cluster distincts n'ont pas été trouvés aux deux emplacements examinés. Aucun déplacement, suppression, réinitialisation ni accès aux données historiques n'a eu lieu.

**Clarification obligatoire :** le prompt R2 indique deux fois le même chemin, `C:\ANT.local\postgres-143b`, comme chemin autorisé et chemin communiqué, puis exige explicitement STOP si ce chemin est le chemin réel. Cette condition est satisfaite. R1 autorisait déjà littéralement cet emplacement ; R2 demande néanmoins une nouvelle autorisation explicite de conservation. Il n'est pas possible de supposer que la condition STOP visait un autre chemin.

**Statut R2 : BLOQUÉ au préflight de chemin, avant revue documentaire complète et conception.** Demande : confirmer explicitement la conservation du cluster existant à `C:\ANT.local\postgres-143b` et la levée de ce STOP pour poursuivre l'audit/conception uniquement. Aucun autre arbitrage technique n'est pris dans cette intervention. Les étapes de conception, schéma proposé et plan détaillé de tests R2 restent à réaliser après clarification ; aucun mécanisme n'a été implémenté, aucune table créée, aucune migration appliquée.

Seul ce rapport a été modifié. MAIN/TEST non consultés et non modifiés ; aucun serveur ou test lancé, aucun accès PostgreSQL, aucun changement du scheduler. **143.C non engagé ; déploiement persistant multiprocessus NO-GO maintenu.**

## 14. Reprise 143B-R3 — conception du propriétaire authoritative unique

### 14.1. Décision, emplacement et portée

**143B-R3 VALIDÉE par l'utilisateur : conservation définitive du cluster existant à `C:\ANT.local\postgres-143b`, sans déplacement, suppression ou réinitialisation. STOP R2 levé.** Les deux chemins écrits dans R3 étant identiques, aucune différence physique n'en est déduite ; l'ancienne proposition distincte `C:\ANT\.local\postgres-143b` reste abandonnée pour ce cluster. Les preuves de chemin restent celles de R1/R2, sans nouvelle connexion ni démarrage dans R3.

Livrable présent : proposition technique à valider, pas mécanisme implémenté ou certifié. Stack Fastify / pg / Drizzle conservée. La base dédiée reste arrêtée selon le dernier contrôle R1/R2 ; aucun état de service ou port historique n'est réattesté dans cet audit. Aucun schéma appliqué. Les clauses suivantes décrivent **des invariants futurs attendus**, pas des garanties déjà obtenues.

### 14.2. Sources confrontées et diagnostic actuel

| Sources examinées | Constat vérifié / conséquence pour la conception |
|---|---|
|Rapport 143.A ; sections 1–13 du présent rapport|Propriété absente du runtime partagé ; provisionnement R1 ne prouve pas la concurrence applicative|
|Six documents `docs/technical/M1.1-RECONSTRUIT-STATE-MACHINE.md` à `M1.6-RECONSTRUIT-SOFTWARE-ARCHITECTURE.md`|Reconstructions autorisées et traçables ; aucun original retrouvé ni inventé ; propriété infrastructurelle hors Game Core|
|`docs/technical/M3.4-persistence-concurrency.md`, `M3.7-server-lock.md`|Snapshot JSONB + audit, CAS obligatoire, duplicate avant rejet de version, projection par destinataire ; pas event sourcing|
|`docs/decisions/DECISION-LOG.md`, décisions P1–P6 ; rapport 135.C-A|Premier CAS valide gagnant ; P6 propriétaire unique ; échéances absolues, arrêt serveur comptabilisé, aucune échéance inventée pour legacy|
|`apps/server/package.json`, `src/http.ts`|Fastify/@fastify-websocket, pg, Drizzle ; pas Express/Prisma|
|`apps/server/src/index.ts`, `executeCandidate`|Lecture → ledger avant version → moteur/orchestrateur/deadlines → ajout ID → CAS ; après conflit relecture du même ID ; diffusion après succès|
|Même fichier, `setConnected`, `applyTimeout`, `expireDeadlineCandidate`|Autres writers CAS ; tous doivent être couverts par la propriété future, pas seulement `execute`|
|`apps/server/src/persistence.ts`|`compareAndSwap` met colonne version + JSON dans un UPDATE conditionnel ; `put` reste un UPSERT non protégé ; `get` ne vérifie pas id/version JSON ; `PostgresAuditLog.append` séparé et non raccordé|
|`apps/server/src/schema.sql`, `db-schema.ts`|Deux tables snapshot/event ; pas table d'ownership. CHECK version>=0 dans SQL mais pas Drizzle. Audit command_id unique global, distinct du ledger par partie|
|`apps/server/src/local-game-creation.ts`|Création insert-only distincte de restauration ; pas de conversion de catalogue/ruleset à la restauration|
|`apps/server/src/round-end-admin-cli.ts`|Writer administratif SQL direct, transaction existante mais aucune garde d'ownership ; ne doit pas être utilisé sur une future cible possédée sans adaptation autorisée|
|`apps/server/src/isolated-scheduler.ts` et rapports 135.C-B/B1|Garde mémoire exclusivement ; ne pas la supprimer, ni raccorder le scheduler historique|
|`apps/server/src/command-idempotence.test.ts`|ID accepté conservé dans le snapshot ; payload différent sous ID accepté non exécuté ; SQL simulé, pas preuve PostgreSQL multiprocessus|
|`ConnectionHub` dans `index.ts`, `transport.ts`, contrats WebSocket|Hub et sessions locaux ; propriété de stockage ne suffit pas à la révocation globale, au routage ou à la livraison des ACK|

Aucune contradiction LOCKED nouvelle identifiée empêchant **cette conception** : les réserves d'implémentation SQL/Drizzle et l'audit non raccordé sont des écarts d'infrastructure, pas des règles métier à changer. Le statut ancien M3 « scheduler implémenté » n'autorise pas son activation persistante ; les restrictions postérieures restent applicables. La durée MISSION_DRAFT ajoutée ultérieurement n'est pas remplacée par le texte historique 135.C-A.

Références techniques officielles consultées en lecture seule pour vérifier les primitives : [verrous PostgreSQL 18](https://www.postgresql.org/docs/18/explicit-locking.html), [isolation des transactions PostgreSQL 18](https://www.postgresql.org/docs/18/transaction-iso.html). Les verrous consultatifs de session survivent au rollback et sont libérés à la fin de session ; ils sont coopératifs et réentrants. Les verrous de ligne transactionnels sérialisent les modifications de la même ligne jusqu'à la fin de transaction. Le protocole applicatif décrit ci-dessous est une **proposition de conception**, pas une fonctionnalité garantie automatiquement par PostgreSQL.

### 14.3. Choix recommandé et alternatives

**Recommandation à soumettre à validation : session `pg.Client` dédiée par partie + verrou consultatif de session exclusif + génération persistante de fencing + ligne d'ownership verrouillée dans chaque transaction d'écriture. Aucun bail temporel pour ce premier palier supervisé.** Une seule session effectue les transactions d'une capacité, séquentiellement ; elle n'est jamais rendue à un Pool tant que l'owner est actif. Aucun remplacement silencieux de connexion après erreur.

| Variante étudiée | Apport / limite | Proposition |
|---|---|---|
|Verrou mémoire|Aucun arbitre entre processus|Rejeté comme garantie distribuée|
|Verrou transactionnel seul|Protège un commit, mais deux runtimes peuvent alterner les transactions et se croire propriétaires|Insuffisant pour le cycle de vie d'une partie|
|Verrou consultatif de session seul|Exclusion simple, reprise après fin de session ; pas de génération durable ni protection des chemins qui l'ignorent|Renforcer avec fencing, contrôle transactionnel et frontière de writers|
|Bail temporel seul|Une pause peut laisser un ancien writer repartir après expiration|Rejeté sans fencing vérifié au commit|
|Bail + fencing sous verrou de ligne|Reprise sur expiration possible, mais horloge, renouvellement, paramètres et courses à définir|Alternative future si reprise bornée nécessaire ; pas retenue implicitement|
|Session + fencing + transaction possédée|Pas de durée arbitraire ; capacité obsolète rejetée, ordre de bascule et d'écriture explicite|Premier palier recommandé, à valider avant implémentation|

Ce choix privilégie la sécurité à la disponibilité : un processus figé dont la session PostgreSQL reste vivante bloque le successeur. **Aucun RTO, basculement automatique ou délai de bail n'est promis.** Ni horloge cliente ni `updated_at` du snapshot ne décident de la propriété. Une fin de processus libère la réservation quand PostgreSQL constate la fin de session, pas nécessairement à l'instant de la panne.

### 14.4. Schéma minimal proposé, non appliqué

Une nouvelle table technique suffirait pour le premier palier : nom proposé `ant_game_ownership`. Elle ne contient aucune identité secrète de joueur, aucun jeton de session utilisateur, aucun élément de GameView.

| Colonne | Type / contrainte proposés | Fonction |
|---|---|---|
|`game_id`|text PRIMARY KEY|Une ligne durable par partie ; même identité que le snapshot|
|`lock_id`|bigint GENERATED ALWAYS AS IDENTITY, UNIQUE, CHECK > 0|Clé consultative 64 bits allouée par la base ; pas de hash de gameId ni collision volontaire|
|`generation`|bigint NOT NULL DEFAULT 0, CHECK >= 0|Fencing strictement croissant à chaque acquisition réussie ; refus sur débordement, jamais de retour à zéro|
|`owner_id`|uuid NULL|Identité opaque d'une acquisition, nouvelle à chaque reprise ; pas PID OS seul ni identité client|
|`backend_pid`|integer NULL, CHECK > 0 si présent|Backend PostgreSQL attendu, vérifié avec `pg_backend_pid()` ; ne suffit pas seul à cause de la réutilisation des PID|
|`acquired_at`|timestamptz NULL|Diagnostic d'acquisition ; aucune logique de péremption|

Contrainte de cohérence : `owner_id`, `backend_pid`, `acquired_at` tous NULL (ligne libre) ou tous non NULL (dernière acquisition enregistrée). Une ligne renseignée **ne prouve pas** que son owner est encore vivant : la réservation PG fait foi. `generation` conservée lors de libération. Pas de suppression/recréation de ligne en exploitation, ni reset de séquence. Aucun `expires_at` ou `renewed_at` nécessaire sans bail. Aucun index supplémentaire requis pour l'acquisition par game_id ; UNIQUE(lock_id) couvre la clé. Aucun FK imposé pour le prototype : la réservation d'un gameId peut précéder l'INSERT initial du snapshot. Aucun nettoyage automatique des lignes orphelines proposé.

La version d'état reste **`ant_game_snapshot.version`**, avec PK(game_id) existante. Pas de copie de gameVersion dans la table de propriété, ni génération ajoutée au JSON, au protocole ou aux projections. Vérifier à chaque chargement `game.id=game_id` et `game.version=version` ; incohérence → erreur sûre, sans réparation implicite. Ne pas imposer `version suivante = version actuelle + 1` : plusieurs mutations internes peuvent appartenir au même commit.

Le namespace des verrous consultatifs bigint doit être réservé à ce mécanisme **dans cette base dédiée**. La clé séquentielle supprime les collisions entre parties de cette table ; elle n'empêche pas un autre composant d'utiliser arbitrairement la même clé. Interdire tout autre usage de cette plage/API dans le prototype ; ne pas extrapoler aux bases partagées. bigint doit être transporté comme chaîne décimale ou bigint contrôlé, jamais converti en Number JS potentiellement arrondi.

Tables existantes snapshot/event : aucun DDL modifié dans ce lot. L'audit SQL ne devient pas atomique par ajout de la table d'ownership. La portée de l'unicité command_id, le contenu d'un reçu et l'audit des actions système restent des décisions séparées avant leur raccordement. **Aucune table de reçu ou outbox requise pour prouver seulement ownership + snapshot/ledger ; elles ne sont pas déclarées implémentées ou inutiles pour l'exploitation future.**

### 14.5. Acquisition atomique et cycle de vie

Capacité interne proposée : `{gameId, ownerId, generation, lockId, client, state}`. Cycle `ACQUIRING → ACTIVE → DRAINING → CLOSED`, ou `ACQUIRING/ACTIVE/DRAINING → LOST`. LOST/CLOSED irréversibles ; un nouvel owner nécessite un nouveau client et un nouveau handle. Aucune donnée de capacité dans les commandes joueur.

1. Sur la cible dédiée explicitement configurée, avec identité instance/base préalablement contrôlée dans un futur test autorisé : créer si nécessaire la ligne libre via INSERT ON CONFLICT(game_id) DO NOTHING dans une transaction courte, puis lire son lock_id. Cela ne crée pas une partie et ne remplace jamais un snapshot.
2. Sur une **nouvelle session réservée**, tenter une fois `pg_try_advisory_lock(lock_id)` exclusif, forme bigint. Résultat faux : fermer cette session, conflit interne déterministe, aucun snapshot/ledger modifié. Pas de boucle d'attente ou auto-vol de propriété cachée.
3. Résultat vrai : BEGIN READ COMMITTED, SELECT ligne d'ownership FOR UPDATE ; vérifier identité gameId/lockId et détention exacte du verrou par le backend courant. Mettre `generation = generation + 1`, `owner_id = UUID d'acquisition`, `backend_pid = pg_backend_pid()`, date diagnostique ; COMMIT.
4. Ne publier la capacité ACTIVE qu'après confirmation de COMMIT. La session garde le verrou consultatif entre transactions. Une erreur ou un résultat ambigu d'acquisition ferme/détruit cette session ; ne pas déduire ACTIVE d'un résultat local incomplet. Réacquisition ultérieure = nouvelle génération.
5. Après acquisition, relire/valider le snapshot existant. Une restauration ne crée ni état, seed, catalogue, version de règles ou nouvelle échéance. Si absent et création expressément demandée, INSERT snapshot insert-only dans transaction possédée. Pas de création automatique sur simple demande de restauration/reconnexion.

La PK et l'INSERT règlent l'allocation concurrente de la ligne ; le verrou PG arbitre l'acquisition active ; la transaction rend durable son identité/génération. Le verrou de session étant réentrant, le code de capacité doit interdire une seconde acquisition sur le même client. Une session par partie simplifie cette vérification ; aucun multiplexage de handles sur une session. Si un échec après acquisition laisse un doute sur le compte de verrous, fermer la session plutôt que compter sur un seul unlock.

Le test de détention doit identifier la clé bigint exacte dans `pg_locks` avec backend courant, mode exclusif, `granted=true`, base courante et représentation classid/objid/objsubid appropriée ; vérifier cette correspondance par des tests sur PostgreSQL 18 avant de l'utiliser. Ni une ligne d'ownership renseignée ni le simple succès de `SELECT 1` ne constituent ce test.

### 14.6. Transaction d'écriture et fencing au commit

Tous les writers de la **future cible isolée possédée** doivent employer le même coordinateur transactionnel, avec un même client du BEGIN au COMMIT : commandes, présence, création, éventuelle administration et, seulement dans un lot ultérieur autorisé, expirations. Aucun accès de secours via Pool.query. L'adaptateur historique reste inchangé et interdit sur cette cible possédée.

Séquence conceptuelle, non exécutable fournie comme conception :

```text
refuser handle non ACTIVE ; sérialiser localement les transactions du client
BEGIN READ COMMITTED
  SELECT ownership WHERE game_id = g FOR UPDATE
  vérifier owner_id, generation, backend_pid = backend courant, lock_id
  vérifier réservation consultative exacte encore détenue
  CAS snapshot : UPDATE WHERE game_id = g AND version = version_lue
    écrire ensemble state_json (effet + processedCommands + deadlines) et version
  si CAS perdant : ROLLBACK ; relire sans publier le candidat
  sinon : éventuels autres writes autorisés sur le même client, puis COMMIT
après confirmation de commit seulement : projection/ACK selon contrat existant
```

Le calcul moteur peut rester spéculatif hors transaction ; sa version doit être revalidée dans le CAS, et son résultat ne doit jamais sortir avant commit. Ordre unique des verrous : ownership puis snapshot, puis éventuels journaux ; pas d'appel réseau, moteur long ou attente utilisateur au milieu d'une transaction. En cas de deadlock/erreur SQL : rollback complet, pas de succès local ; éventuelle reprise bornée sur état relu, jamais commande métier réidentifiée.

**Pourquoi le fencing tient, sous frontière de writers respectée :** un commit ancien qui a déjà verrouillé la ligne précède nécessairement le transfert de génération ; le transfert attend sa fin. Un transfert ayant déjà commis fait échouer la comparaison de génération de l'ancien handle. Perte de session : pas de transaction suivante sur ce client ; toute reconnexion crée un handle neuf. Réutiliser owner_id/generation sur un autre backend échoue aussi. Pas d'intervalle « vérifier le bail, libérer, écrire ailleurs ».

Une libération gracieuse attend les transactions engagées, refuse les nouvelles, verrouille la ligne, efface les champs d'owner **seulement si sa génération/identité correspondent**, conserve la génération, commit puis unlock exact et fermeture du client. Ne jamais unlock pendant une transaction encore engagée. Erreur de connexion → LOST, arrêt des nouvelles opérations, destruction du client, aucun pool de remplacement. Un crash peut laisser les champs diagnostiques renseignés ; le successeur n'en déduit pas un owner vivant et les remplace seulement après acquisition PG réussie et incrément.

Une transaction déjà acceptée peut avoir commis avant perte de session : pas d'annulation promise. Erreur pendant COMMIT = résultat inconnu ; ne pas renvoyer « refus sans effet » comme certitude. Reprendre avec même commandId/enveloppe, sur une nouvelle capacité autorisée, puis relire le ledger. Le changement d'owner ne modifie pas gameVersion et n'est pas diffusé comme événement de jeu.

### 14.7. CAS, idempotence et résolutions

- CAS reste obligatoire et distinct du fencing : génération prouve l'autorité, version prouve la fraîcheur du candidat. Refuser l'une ou l'autre ne persiste ni effet, ni charge, ni ID.
- Duplicate accepté reste identifié **avant** rejet de version et sans second CAS métier, mais après authentification/autorisation du chemin propriétaire. Le snapshot fournit la vue propre fraîche ; pas de résultat privé livré à un ancien socket révoqué.
- `processedCommands` reste dans le JSON accepté, même commit que ressources/effets. Un transfert ne vide pas le ledger et ne change pas la portée actuelle par partie. Le payload différent sous ID accepté reste non exécuté ; aucun nouveau hash/contrat implicite.
- Deux soumissions distinctes de la même version : un seul effet CAS ; deux exemplaires du même ID : un effet et réponse duplicate après relecture. Ne pas confondre comptage d'effets et nombre d'exécutions spéculatives du moteur.
- Expiration : conserver windowId/decisionId, contrôles de phase/manche/date/pending et CAS. Un timer d'une ancienne génération d'owner ne peut plus écrire ; un timer d'une ancienne fenêtre est obsolète même pour le nouvel owner. Aucune identité d'owner ne remplace les contrôles métier.
- P5 inchangé : commande manuelle tardive peut gagner tant que le timeout n'a pas commis. Aucun délai prolongé à la reprise ; legacy sans dates reste sans dates. P6 est une exigence à démontrer, **aucun scheduler persistant n'est activé ici**.
- Finalisation/scoring/orchestration restent dans le candidat du CAS ; deux tentatives concurrentes ne doivent pas distribuer deux fois PM, charges, transferts ou récompenses. Le nouvel owner relit l'état commis avant de tenter une résolution.

### 14.8. Frontière de sécurité et limites indispensables

**Ne pas annoncer que les verrous consultatifs empêchent du SQL arbitraire.** Le rôle `ant_143b_app` provisionné est propriétaire de sa base et pourrait contourner un adaptateur par DML/DDL direct. Le modèle recommandé pour la première preuve est celui de processus applicatifs coopérants, tous writers inventoriés passant par l'adaptateur possédé ; pas un modèle de processus malveillant ayant les credentials propriétaire.

Avant toute garantie « aucun writer ne peut contourner » au niveau des droits SQL, il faudrait un rôle runtime non propriétaire avec DML direct révoqué et fonctions contrôlées de commit/acquisition ou un garde SQL équivalent, dont propriété, search_path, EXECUTE et couverture des écritures seraient audités. C'est un élargissement de schéma/privilèges à faire approuver séparément, pas un privilège existant ni une sécurité obtenue dans R3. Si cette garantie forte est exigée pour la prochaine implémentation, STOP avant celle-ci et valider sa conception détaillée. Le rôle d'initialisation ne doit jamais servir au runtime.

De même, le fencing des écritures n'est pas une révocation distribuée des lectures/ACK : garder tous les sockets d'une partie sur le runtime propriétaire, retirer son autorité de transport à perte détectée et vérifier la connexion active avant émission. Une vérification DB suivie d'un envoi réseau n'est pas atomique ; une publication déjà engagée peut se terminer. Aucun nouveau bus, signal WebSocket, session durable ou garantie d'absence de trame tardive entre processus n'est inventé ici. Les tests de stockage futurs n'autoriseront pas à lever R05/R06/R07 de 143.A. Authentification durable, routage, fencing de diffusion et réauthentification après crash restent des lots distincts avant certification persistante.

Pas d'audit atomique promis tant que l'append n'est pas dans la transaction et sa portée de clé arbitrée. Pas de haute disponibilité en cas de backend figé, ni de protection contre rollback de sauvegarde ancienne réinitialisant génération/ledger alors que des runtimes vivent encore : une restauration de base impose l'arrêt coordonné de tous ses utilisateurs et invalidation des anciennes capacités, dans un protocole futur dédié.

### 14.9. Plan de validation futur — aucun test exécuté dans R3

Les tests unitaires ne remplacent aucune ligne d'intégration ci-dessous. Unité future : machine de capacité ACTIVE/LOST/DRAINING/CLOSED, interdiction de client réutilisé, BIGINT sans perte, ordre des verrous, refus de put, absence de fallback, propagation d'erreur/commit inconnu, fermeture et queues. Doubles SQL autorisés pour ces seuls invariants locaux ; ils ne prouvent ni arbitre PG ni crash transactionnel.

Intégration réelle future : base exclusivement dédiée, fixtures neuves, au moins deux **processus OS enfants** avec sessions pg distinctes et barrières déterministes. Pas deux objets dans un processus, pas d'attente réelle longue pour remplacer une barrière. Garder identités de PID enfants et backend PG, résultat d'acquisition, génération, lignes/versions avant-après et journaux expurgés. Arrêter uniquement les processus créés ; injection de panne uniquement sur leurs propres connexions, jamais sur MAIN/TEST. Une telle exécution demandera une nouvelle autorisation de démarrage/DDL/accès.

| ID | Essai à construire | PASS attendu / FAIL | Preuves |
|---|---|---|---|
|U01|États de capacité, perte et nouvel objet|LOST jamais réactivé ; aucune requête d'écriture après perte ; FAIL si reconnexion silencieuse|Tests unitaires, compteurs d'appels expurgés|
|PG01|Deux processus libérés simultanément vers même gameId|Un seul ACTIVE, autre conflit explicite ; un seul incrément d'acquisition réussie ; FAIL deux capacités gagnantes|PID A/B + backends distincts, barrières, ownership, verrou réel|
|PG02|Deux parties, acquisitions distinctes|Deux owners possibles sur clés distinctes ; aucune contention accidentelle par hash ; FAIL verrou global involontaire|Clés attribuées et résultats appariés|
|PG03|Même session tente acquisition réentrante|Refus local, pas deuxième handle ; après fermeture session une reprise possible|Trace lifecycle et acquisitions|
|PG04|A perd sa session ; B reprend ; A réutilise ancien token sur client neuf|Génération B supérieure ; ancien handle refusé avant snapshot ; aucun coût/ID/version changé ; FAIL ancien commit|Snapshot, ledger et générations avant/après, résultat d'écriture|
|PG05|Ancien commit engagé avant transfert, puis transfert et candidat ancien|Premier commit entier ou rollback ; transfert ordonné par verrou ; commit après transfert avec ancien fencing impossible|Barrières après SELECT FOR UPDATE / avant COMMIT, ordre des commits|
|PG06|Arrêt brutal du processus après UPDATE avant COMMIT|Transaction rollback ; prochain owner relit état antérieur entier, ledger absent ; FAIL état partiel|Parent supervise enfant, snapshot/version/ledger avant/après|
|PG07|Crash après COMMIT avant ACK, même enveloppe sur nouvel owner|Effet/charge un seul, ID présent, duplicate avant rejet de version ; pas de reroll ; FAIL double effet|Reçu de commit de contrôle séparé, snapshot restauré, réponse duplicate|
|PG08|Deux mêmes IDs puis deux IDs concurrents à version identique|Même ID : un effet ; IDs distincts : un CAS gagnant, autre conflit ; refus métier inchangé sans mutation|Enveloppes expurgées, compteurs économiques/PM/charges et versions|
|PG09|Ancien put, SQL administratif et présence sur chemin dédié|Aucun bypass du coordinateur ; UPSERT d'existant refusé ; présence doit vérifier owner ; FAIL writer isolé hors garde|Inventaire writers et tentatives instrumentées ; test droits SQL seulement si durcissement autorisé|
|PG10|Deux tentatives explicites de résolution même fenêtre/décision|Une transition effective ; autre stale/not-pending/conflict ; pas double PM/coût ; pas scheduler démarré|Appels internes réels au service, identités de fenêtre et décision, état final|
|PG11|Commande manuelle/expiration, dans les deux ordres ; timer ancien owner/fenêtre|Premier CAS valide gagne ; obsolète sans effet ; aucune échéance régénérée ; FAIL deadline prolongée|Horloge contrôlée et dates persistées ; appels explicites sans timer général|
|PG12|Reprise après fermeture propre puis après kill ; snapshot legacy|Nouvelle génération, même ruleset/catalogue/ordre/ledger/dates ; legacy sans dates inchangé ; pas de seed relue|Comparaison JSON privée locale, synthèse sans secrets|
|PG13|Snapshot id/version incohérents, erreurs SQL ou COMMIT ambigu|Refus sûr sans réparation ; aucun faux succès/échec définitif sur commit inconnu ; FAIL écriture depuis état invalide|Injection dédiée, relecture après acquisition autorisée|
|PG14|Drain/fermeture pendant transaction ; ancienne libération arrive après reprise|Fin cohérente des engagées, aucune nouvelle ; ancien owner n'efface pas B ; connexion/verrou libérés|Barrières, journal de lifecycle, contrôle final des seules ressources créées|
|SEC01|Comparer tiers avant/après acquisition/transfert et commandes secrètes appariées|Aucun owner/génération/lockId/secret ajouté aux vues, ACK/events ; gameVersion modifiée seulement par jeu existant|Tests de projection et traces réseau futures ; pas déduit des seuls PG01–14|
|REG01|Régression adaptateur/service historique et mémoire|Commandes valides/refus, ledger, ACK perdu, CAS, secrets et économie inchangés|Vitest/TS puis réseau/Chrome si runtime raccordé ; résultats ne sont pas encore disponibles|

Mesures de preuve : un FAIL d'intégrité, oracle ou bypass interdit interrompt la campagne ; conserver reproduction et états expurgés. Ne jamais publier JSONB secret, mot de passe, URL authentifiée ou payload privé dans des logs de test. Une seule acquisition active n'est pas une preuve de commandes réseau, sessions durables, publication distribuée ou reprise de scheduler.

### 14.10. Décisions résiduelles et prochaine intervention proposée

La conception peut être achevée sans fixer un délai ou changer une règle LOCKED. Les points suivants restent des **choix à valider avant implémentation**, pas des décisions implicitement prises :

1. Valider le premier palier session dédiée + génération persistante, sans bail, sans bascule automatique ni RTO garanti. Si reprise bornée exigée, étudier séparément bail fenced, horloge et renouvellement avant de coder.
2. Autoriser explicitement le schéma technique proposé et le schéma snapshot minimal sur la seule cible dédiée, après revue du DDL exact et harmonisation SQL/Drizzle. Aucun DDL ni migration n'est inclus dans R3.
3. Définir la frontière de confiance de la première preuve : processus coopérants avec adaptateur fermé recommandé pour le prototype, ou garde SQL obligatoire contre tout DML direct. La seconde exige validation du modèle de rôles/fonctions, sans utiliser le rôle propriétaire comme runtime.
4. Autoriser le futur changement interne d'adaptateur/coordinateur pour transaction possédée et son contrat d'erreur, sans modifier les commandes joueur ni la règle d'idempotence. Aucune adaptation des lanceurs historiques autorisée implicitement.
5. Différer explicitement audit transactionnel/portée des clés, sessions durables, routage/bascule, publication et scheduler persistant à leurs lots respectifs ; si l'un est obligatoire dès le prochain lot, l'arbitrer avant implémentation. Pas de suppression de ces exigences pour annoncer GO.

**Prochaine intervention recommandée : nouvelle reprise limitée de 143.B**, revue/validation du DDL et de la frontière de writers, puis seulement après autorisation un prototype d'ownership isolé et PG01–14. Aucun raccordement aux parties historiques, aucun scheduler activé ; pas 143.C dans cette intervention.

### 14.11. Bilan et isolation de R3

**Conception documentaire terminée, proposée à validation ; propriété non implémentée et NON PROUVÉE.** Sources et code lus statiquement, documentation technique PostgreSQL consultée ; aucun test Vitest/SQL/WebSocket/Chrome ou TypeScript exécuté. Aucun nouveau PASS runtime attribué à cette reprise.

Seul fichier modifié : `docs/audits/FONDATIONS-PERSISTANCE-143B.md` (en-tête actualisé et section 14 ; chronologie R1/R2 conservée). Aucun fichier de production, test, configuration, contrat reconstruit, règle LOCKED, migration ou dépendance modifié. Aucun accès à la base, aucun PostgreSQL ou serveur applicatif démarré, aucune lecture des secrets ou données MAIN/TEST. Aucun processus créé à nettoyer ; les ports ne sont pas prétendus revérifiés par cet audit statique. Cluster conservé à son emplacement autorisé, sans intervention sur ses fichiers.

**STOP après conception R3. Attendre validation avant implémentation/DDL. 143.C non engagé. Exploitation publique non autorisée ; déploiement persistant multiprocessus NO-GO maintenu.**

## 15. 143B-R4 — audit de sécurité des écritures persistantes

### 15.1. Décision et conclusion

**Principe utilisateur 143B-R4 : aucune écriture authoritative persistante ne doit pouvoir contourner le contrôle de propriété.** R3 validée comme base de travail, pas comme sécurité déjà démontrée. R4 remplace la recommandation R3 de commencer avec de seuls writers coopérants : une garde dans TypeScript ne suffit désormais plus pour le rôle runtime. Emplacement définitif conservé : `C:\ANT.local\postgres-143b` ; aucun accès à ce cluster dans cette reprise.

**Cible recommandée : combinaison D = contrôle applicatif A + droits SQL restrictifs B + API de fonctions PostgreSQL contrôlées C.** Le runtime n'est propriétaire ni de la base ni des objets ; il n'a aucun DML direct sur snapshot, ledger, audit ou ownership. Toute mutation permise appelle une fonction privilégiée à surface fermée qui vérifie l'autorité dans sa propre transaction avant d'écrire. Le CAS et le ledger actuels restent des invariants distincts du fencing. Aucune partie de cette cible n'est appliquée ici.

Limite fondamentale à faire accepter explicitement avant implémentation : PostgreSQL ne peut pas empêcher son superutilisateur, le propriétaire des objets ou un administrateur système de modifier la base ou de remplacer la fonction de sécurité. L'impossibilité de contournement proposée concerne **le rôle applicatif et tous les outils utilisant ses droits**, y compris du SQL arbitraire sous ce rôle. Les identifiants DDL/administration doivent rester hors runtime. Si « aucune écriture » doit aussi résister à un administrateur privilégié malveillant, ce modèle ne satisfait pas l'exigence : STOP et arbitrage, aucune promesse absolue.

### 15.2. Sources et méthode

Relecture des sections 1–14, des six `docs/technical/M1.*-RECONSTRUIT-*.md`, de la hiérarchie des sources LOCKED et de P5/P6. Ces contrats restent des reconstructions, pas des originaux. Lecture du service `apps/server/src/index.ts`, de `persistence.ts`, `local-game-creation.ts`, `round-end-admin.ts`, `round-end-admin-cli.ts`, `transport.ts`, `http.ts`, `schema.sql`, `db-schema.ts`, du serveur/scheduler isolé, des manifestes Fastify/pg/Drizzle et des scripts listés ci-dessous. Recherche statique des appels SQL, CAS, DDL et lanceurs dans `apps`, `packages`, `scripts`, `tests`, et des outils connus de provisionnement R1. Aucun fichier de secrets, environnement sensible, log d'instance ou base historique consulté ; aucun module importé/exécuté pour cet audit.

Documentation officielle PostgreSQL 18 vérifiée : [droits et propriété](https://www.postgresql.org/docs/18/ddl-priv.html), [fonctions SECURITY DEFINER](https://www.postgresql.org/docs/18/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY), [privilèges par défaut](https://www.postgresql.org/docs/18/sql-alterdefaultprivileges.html), [verrous](https://www.postgresql.org/docs/18/explicit-locking.html). Les points techniques déterminants sont la propriété implicite des objets, la réentrance des verrous de session et la nécessité d'un search_path sûr et d'EXECUTE limité. Les propositions d'API et de rôles ci-dessous sont une conception du projet, pas une certification déduite de cette documentation.

Aucune contradiction LOCKED nouvelle identifiée. P5, P6, snapshots historiques, ordre de résolution, commandId et confidentialité restent inchangés. Les choix de droits, audit et migrations ci-dessous nécessitent validation avant application ; ils ne constituent pas des règles de gameplay nouvelles.

### 15.3. Inventaire des writers et risques de contournement

| ID / classe | Entrée identifiable | Éléments modifiables | Protection actuelle constatée | Contournement / obligation cible |
|---|---|---|---|---|
|W01 Applicatif|`AuthoritativeGameService.executeCandidate`, `index.ts`|JSON authoritative complet, version, `processedCommands`, ressources, charges, résultats privés|Ledger avant version ; candidat + transitions + ledger dans CAS unique|Pas d'ownership ; remplacer le commit SQL par fonction possédée, sans déplacer le moteur en SQL|
|W02 Applicatif|`setConnected` ; `RealtimeGateway.syncPresence/connect/disconnect`|Présence et version du snapshot|CAS, file locale et garde de socket|Une connexion/reconnexion peut écrire ; même API de commit possédée obligatoire|
|W03 Applicatif système|`applyTimeout`, `expireDeadlineCandidate`|Décisions, délais, transitions, achats automatiques et scores|Identités de fenêtre/décision, contrôles métier et CAS ; retry borné|Aucun fencing PG ; même fonction de commit pour les mutations, aucune activation de scheduler déduite|
|W04 Calcul métier|`automatic-phases.ts`, `reconcileDeadlines`, fonctions game-core appelées par W01/W03|Combats, Intel, missions, accusations, fin, scores, générations de deadlines dans le JSON candidat|Pas de SQL autonome ; persistance via W01/W03|Ne pas inventer une table de résultats parallèle ; tous ces effets restent dans le snapshot du même CAS|
|W05 SQL direct / adaptateur|`PostgresGameRepository.compareAndSwap`, `persistence.ts:25`|Version + JSON, dont ledger et dates|UPDATE WHERE game_id/version|CAS n'impose pas ownership ; DML direct refusé au runtime, appel API obligatoire|
|W06 SQL direct / adaptateur|`PostgresGameRepository.put`, `persistence.ts:18`|Création **ou remplacement entier** d'un snapshot|UPSERT inconditionnel|Bypass majeur : capacité d'effacer ledger/historique ; pas d'équivalent UPSERT dans l'API runtime|
|W07 Création / lanceur|`insertLocalGame`, `loadOrCreateLocalGame`, `local-game-creation.ts`|Snapshot initial, identités, stock, ruleset, ledger initial|PK game_id et INSERT ON CONFLICT DO NOTHING ; restauration sans écriture|Pas ownership ; future création insert-only via fonction vérifiée, restauration jamais transformée en création|
|W08 SQL audit|`PostgresAuditLog.append`, `persistence.ts:37`|`ant_game_event` et séquence id|UNIQUE(command_id), ON CONFLICT DO NOTHING ; classe non raccordée au service|Audit libre non fenced, risque de ligne sans commit / collision silencieuse ; aucun append autonome autorisé au runtime cible|
|W09 Maintenance applicative|`resumeRoundEnd`, `round-end-admin.ts`|Transition ROUND_END, résolution et version|Confirmation, relecture, CAS|La confirmation opérateur ne remplace pas la propriété ; déléguer à l'owner ou acquérir sans voler sa session|
|W10 Maintenance SQL|`round-end-admin-cli.ts:61,74–78`, `scripts/resume-round-end.mjs`|UPDATE snapshot en transaction client propre|CAS, mode lecture initial, validation id/version, gestion de commit ambigu|DML direct encore sans fencing ; doit échouer sous rôle runtime futur ; pas de connexion migrateur pour contourner ce refus|
|W11 Lanceur historique|`scripts/dev-server.ts`, chemins `.bak` similaires ; scripts ANT de lancement|Branche W07 puis W01/W02 via Pool générique ; identifiants historiques privilégiés dans la configuration de code|Aucune réservation de partie|Ne pas exécuter ni retargeter vers 5543 ; futur lanceur dédié explicite sans fallback ni credentials privilégiés|
|W12 Diagnostic historique|`scripts/find-double-agent.ts` et `.bak`|Dans le code actuel : SELECT seulement ; pas un writer démontré|Accès via repository/pool privilégié, affiche des données privées|Capacité potentielle par les droits ; ne pas réutiliser ses credentials ni le présenter comme un writer actuel ; hors cible dédiée|
|W13 Banc / fixtures|`InMemoryGameRepository.put/compareAndSwap`, `isolated-server.ts` store/restore, harnais Vitest/Chrome|États fictifs, ledger, dates et résultats **en mémoire**|Garde isolée, conflits de création ; pas de SQL PG|Ne pas promouvoir les hooks restore/put en accès persistant ; les doubles SQL ne prouvent aucun privilège réel|
|W14 DDL / description|`apps/server/src/schema.sql`, `db-schema.ts`, manifestes|Tables snapshot/event, contraintes/index ; potentiellement droits via futurs scripts|Fichiers présents ; pas chaîne de migrations appliquée ni ownership décrit|Toute exécution requiert rôle migration et arrêt contrôlé ; SQL et Drizzle à harmoniser, pas de push au démarrage|
|W15 Outils R1 archivés|`artifacts/step143B-R1/provision.cjs`, `verify-and-stop.cjs`|Rôle, base, droits, configuration du **nouveau** cluster lors de R1 ; pas de table applicative|Outils one-shot privilégiés autorisés en R1 seulement|Ne pas les rejouer, ne pas copier leurs credentials administrateur dans le runtime ; leurs GRANT initiaux ne sont pas la cible R4|
|W16 DDL/administration externe potentielle|psql/pg_restore/SQL manuel, compte propriétaire/superuser, opérateur OS|Tous objets/états, privilèges, fonctions, génération/ledger|Hors périmètre de confiance du runtime ; aucun tel accès exécuté dans R4|Procédure privilégiée hors exploitation, arrêt de tous les writers, audit ; impossibilité d'une garantie anti-superuser|
|W17 Futur ownership|`ant_game_ownership` et API R3 proposés, absents du code actuel|Owner, lock_id, génération, backend, libération|Aucune implémentation actuelle|Interdire DML/sequence direct ; acquisition/transfert/libération uniquement par API de propriété|

Les commandes acceptées, deadlines et résultats sont aujourd'hui des **champs du même JSON**, pas des tables indépendantes découvertes. Leur modification est donc possible par tout remplacement de snapshot. `get/view/reconnect` ne réécrivent pas le catalogue ; l'écriture de présence après reconnexion est W02. Aucun autre writer SQL applicatif n'a été identifié dans les sources inventoriées ; ceci n'atteste pas l'absence de scripts externes, de triggers ou de privilèges réels dans une base non consultée. Les fichiers `.bak` sont des surfaces de relancement possibles, pas la preuve de processus actifs.

### 15.4. Matrice de risques et comparaison A/B/C/D

| Contournement | A : garde applicative seule | B : droits restreints seuls | C : fonctions seules, anciens droits conservés | D : combinaison recommandée |
|---|---|---|---|---|
|UPDATE/UPSERT/DELETE/COPY direct, SQL Drizzle brut|Possible si rôle a DML|Bloqué, mais aucun commit utile sans voie autorisée|Possible à côté de la fonction|DML refusé ; seul commit contrôlé disponible|
|Modifier owner/génération/séquence|Possible si droits|Bloqué si ownership/sequence privés|Possible si ancien GRANT/propriété|API d'acquisition et libération seulement|
|Ancien token sur autre backend / après reprise|Dépend du code, contournable|Aucun effet si plus de DML, mais API à définir|Possible si fonction oublie un prédicat|Identité/génération/backend/verrou vérifiés sous verrou de ligne|
|Acquérir lock puis écrire via autre Pool|Possible|Dépend de l'API restante|Possible si fonction fait confiance au token fourni|Session liée au backend de l'acquisition ; refus sur autre client|
|Remplacer fonction ou masquer table/opérateur|Possible si CREATE/ownership|Dépend des ACL de schémas|Risque SECURITY DEFINER|Runtime sans CREATE/ownership ; noms qualifiés et search_path sûr|
|Audit séparé du snapshot|Risque de crash entre appels|Pas réglé par ACL|Pas réglé si deux fonctions libres|Append inclus dans commit vérifié si audit raccordé ; sinon aucune API append ouverte|
|ALTER/DROP/TRUNCATE, GRANT, SET ROLE propriétaire|Possible si runtime propriétaire|Bloqué seulement après séparation réelle des rôles|Possible si ownership conservée|Refus SQL pour runtime, privilèges DDL hors processus applicatif|
|Crash/rollback/CAS concurrent|CAS utile, pas exclusivité|ACL n'assure pas atomicité métier|Correct seulement avec transaction commune|Fonction transactionnelle + CAS/ledger + fencing, commit confirmé avant ACK|

Coût : A peu intrusif mais ne satisfait pas R4 ; B exige audit des droits effectifs (directs, PUBLIC et hérités) ; C ajoute une surface SQL de sécurité à relire ; D ajoute des fonctions PL/pgSQL et un adaptateur pg ciblé, sans dépendance nouvelle ni changement Fastify/React/protocole. Drizzle décrit/versionne les objets futurs et peut appeler l'API SQL via paramètres ; il ne doit pas disposer d'un rôle DDL dans le runtime. RLS ou un trigger ne sont pas retenus comme raccourcis : propriétaire, BYPASSRLS, désactivation de trigger et TRUNCATE doivent être pris en compte. Aucun de ces mécanismes n'a été testé ici.

### 15.5. Rôles et privilèges proposés — aucune application

Noms ci-dessous proposés, non créés. Préserver le cluster et la base dédiés, ne pas réutiliser de rôle historique.

| Principal proposé | Propriété et droits | Interdictions / usage |
|---|---|---|
|`ant_143b_storage_owner` NOLOGIN|Propriétaire de la base dédiée, des schémas privés/API, tables, séquences et fonctions|Pas superuser, pas CREATEROLE/CREATEDB/REPLICATION/BYPASSRLS ; pas de credential runtime|
|`ant_143b_runtime` LOGIN|CONNECT sur la seule base dédiée, USAGE sur schéma API, EXECUTE sur signatures d'API explicitement listées|Aucune propriété, DML/SELECT direct sur tables privées, séquences, TRIGGER/MAINTAIN, CREATE/TEMP, rôle propriétaire/migration ou privilège prédéfini d'écriture/fichier/programme|
|`ant_143b_migrator` LOGIN, credential séparé|Autorisation contrôlée de SET ROLE vers storage_owner pour DDL uniquement lors d'une intervention approuvée|Absent de l'environnement runtime ; pas de migration automatique, pas d'administration de jeu avec ce rôle|
|`ant_143b_admin` R1|Administration/bootstrap du cluster dédié|Jamais utilisé par le serveur applicatif ; secret hors dépôt et logs|
|`ant_143b_app` R1, propriétaire actuel selon preuve R1|À retirer du chemin runtime futur ; retirer/transférer sa propriété et ses droits larges sous autorisation dédiée|Ne pas se contenter de REVOKE DML tout en le laissant propriétaire de la base ou membre d'un rôle propriétaire|

Le runtime ne doit pas être membre de `pg_database_owner` par propriété de la base, ni hériter ou pouvoir SET ROLE vers le propriétaire/migrateur ; NOINHERIT seul ne suffit pas si SET ROLE reste possible. DML révoqué pour PUBLIC et tout rôle de groupe applicable, pas seulement pour le login. Retirer CREATE sur la base et les schémas accessibles, TEMP sur la base, accès aux séquences et grant options. Ne pas accorder pg_write_all_data, pg_execute_server_program, pg_write_server_files, pg_read_server_files, pg_signal_backend ou capacité DDL équivalente. Examiner les privilèges par colonne et vues modifiables en plus des tables.

Proposition de schémas fermés : `ant_private` (snapshot/event/ownership, séquences, helpers internes) et `ant_api` (fonctions appelables). Runtime : USAGE ant_api seulement. Aucun schéma modifiable par runtime, y compris public. Le transfert éventuel de droits/propriété de la base actuellement vide fait partie du futur bootstrap autorisé ; aucun REASSIGN OWNED global, aucune intervention sur d'autres bases/rôles historiques. Ne pas casser silencieusement les schémas SQL historiques : nouveau DDL dédié à revoir, adaptateur historique inchangé et non utilisable avec les credentials de la nouvelle cible.

Créer les fonctions et révoquer EXECUTE PUBLIC dans **la même transaction DDL**, puis accorder les signatures exactes au runtime. Configurer aussi les privilèges par défaut **globaux de la base pour le rôle créateur effectif** afin de retirer EXECUTE PUBLIC aux futures fonctions ; un REVOKE par défaut seulement IN SCHEMA ne retire pas le droit public global. Appliquer ces défauts au propriétaire réellement utilisé lors de CREATE, pas au seul login migrateur. Aucun GRANT ALL FUNCTIONS futur implicite. Les helpers de fencing restent non exécutables directement par runtime/PUBLIC.

Les droits observés dans R1 sont des preuves antérieures de provisionnement, pas les droits proposés ci-dessus. Aucune nouvelle inspection SQL de pg_roles/ACL n'a été faite dans R4.

### 15.6. Surface d'API minimale proposée

| Fonction conceptuelle, nom non définitif | Écriture autorisée / contrôle nécessaire |
|---|---|
|`acquire_game(game_id)`|Créer la seule ligne de réservation absente, allouer lock_id, tenter verrou exclusif de session, verrouiller ligne, incrémenter génération et générer owner_id côté base, lier backend. Pas de snapshot créé implicitement|
|`release_game(game_id, owner_id, generation)`|Contrôler backend/verrou/génération, libérer les champs owner sans remettre génération à zéro ; réservation de session libérée au drainage/fermeture contrôlés|
|`create_game(game_id, owner_id, generation, initial_state)`|Même contrôle de propriété ; INSERT snapshot absent seulement ; vérifier cohérence id/version/ledger initial ; conflit explicite, jamais UPSERT|
|`commit_game(game_id, owner_id, generation, expected_version, candidate, operation_metadata)`|Fencing + CAS + ledger ; mutation unique de snapshot, événements autorisés dans la même transaction si raccordés|
|`read_game(game_id, owner_id, generation)`|Lecture privée au serveur propriétaire vérifié ; pas de snapshot brut accessible au navigateur ; aucune écriture, date ou réinitialisation|

Pas de fonction générique `execute_sql(text)`, de nom de table/opérateur fourni par le caller, de patch libre de génération/ledger, de `append_event` indépendant, d'UPSERT de restauration, de fonction « force owner » runtime ou de procédure qui COMMIT séparément. Les déclencheurs/helpers, s'ils sont ajoutés ultérieurement, sont également revus ; le seul nom SECURITY DEFINER ne suffit pas.

Acquisition : conserver la stratégie R3 sans bail. La base génère l'UUID de l'acquisition ; le caller ne choisit ni génération, ni lock_id, ni backend enregistré. La fonction vérifie le login autorisé (`session_user`, pas `current_user` qui devient le propriétaire dans SECURITY DEFINER), la session et le verrou exact, et refuse une réentrée déjà active. Chaque backend ne porte qu'une partie. Un verrou acquis manuellement ne suffit pas à falsifier la génération persistée ; la fonction peut refuser une pré-détention pour éviter la réentrance et exiger fermeture du client. Un accès direct aux fonctions consultatives PostgreSQL peut provoquer du blocage avec les droits standards : il ne doit jamais donner de droit d'écriture sur les tables. La disponibilité face à un runtime hostile n'est pas garantie par cette conception.

**Piège transactionnel à traiter obligatoirement :** un verrou consultatif de session n'est pas annulé par ROLLBACK. Une acquisition échouée doit libérer le verrou qu'elle vient réellement d'acquérir, ou fermer la session ; le client ne publie ACTIVE qu'après confirmation de COMMIT. Un caller SQL hostile peut volontairement rollback après le retour de fonction : cela ne doit conférer aucune capacité valable puisque la ligne persistée n'est pas mise à jour. Comparer UUID serveur + génération + backend + verrou, pas la génération seule. Un champ de session GUC, application_name ou token fourni en paramètre n'est jamais une preuve suffisante d'autorité.

Libération : ne pas offrir de suppression de ligne. Une libération normale suit drainage puis transaction de libération, puis fermeture définitive de la session ; pas de réutilisation du handle. Un unlock après une transaction rollback peut enlever la réservation tout en laissant une ancienne ligne diagnostique : toute écriture doit donc vérifier **aussi la détention réelle**, et le prochain acquéreur doit créer une nouvelle génération/UUID sous verrou de ligne. Les verrous de ligne ordonnent les anciennes transactions engagées et le transfert. L'erreur, rollback ou fermeture n'autorise jamais de commit via un pool de remplacement.

Chaque fonction mutatrice est VOLATILE, PARALLEL UNSAFE, SECURITY DEFINER sous le rôle NOLOGIN non superuser ; search_path fixé à des schémas de confiance (`pg_catalog`, `ant_private`, `pg_temp` en dernier), objets/fonctions qualifiés, aucun SQL dynamique issu du caller. Schémas/API non modifiables par runtime, aucun overload ou cast créé par lui. Contrôler les paramètres NULL/types/plages explicitement pour éviter qu'une comparaison NULL contourne un IF ; pas de helper acceptant « propriétaire inconnu ». Erreurs expurgées : pas de snapshot, vérité cachée, secret, SQL contenant payload ou credential dans message/DETAIL/log. Aucun calcul métier n'est déplacé dans SQL.

### 15.7. Transaction de commit et invariants imposés en base

La future fonction `commit_game` doit effectuer elle-même, dans un seul appel/transaction sur la session propriétaire :

1. Verrouiller la ligne ownership FOR UPDATE ; comparer UUID/génération, gameId, backend courant et verrou exact. Refuser si un prédicat manque, même si le caller a fait un préflight de propriété.
2. Lire le snapshot courant sous la discipline de verrous ownership → snapshot → audit ; vérifier cohérence gameId/version SQL/JSON et format minimal. Aucun paramètre ne choisit la version de fencing à enregistrer.
3. Pour commande joueur déjà acceptée : vérifier ID dans ledger courant avant rejet de expected_version, retourner duplicate sans changement. L'ancien contrat « ID accepté avec autre payload ne réexécute pas » reste intact. Une réponse doit toujours suivre le contrôle d'autorité, pas le contourner.
4. Pour nouvelle mutation : contrôler expected_version via UPDATE conditionnel ; vérifier que la version candidate est entière admissible, strictement supérieure pour mutation effective, cohérente avec JSON, **sans imposer +1** ; conserver gameId/ruleset, ledger antérieur et champs immuables de configuration. Commande acceptée : ajouter exactement l'ID déclaré une seule fois sans pouvoir supprimer les anciens ; opération système : préserver les IDs acceptés. Le moteur garde ses validations complètes ; ces contrôles structurels ne réimplémentent pas ses règles.
5. Écrire le JSON complet incluant effets, délais et résultats et la colonne version ensemble. Refus métier/CAS/fencing : aucun débit, événement accepté ou ledger modifié. L'échéance n'est pas recalculée en SQL depuis une connexion ou un timestamp d'audit.
6. Si audit raccordé dans le lot ultérieur : insérer ses métadonnées dans cette même fonction/transaction, avec liens vérifiés à gameId/version/commandId/opération. Toute erreur fait rollback de l'ensemble ; aucun `ON CONFLICT DO NOTHING` qui masquerait une incohérence. Aucun événement autonome sous rôle runtime.
7. Pas d'ACK/broadcast avant confirmation du COMMIT extérieur. Une fonction PostgreSQL n'assure pas que le client a commis sa transaction : retour de fonction ≠ ACK définitif. Résultat COMMIT inconnu : relire sur une capacité valide et rejouer l'enveloppe originale ; ne pas inventer un nouveau commandId ou promettre une annulation.

Deux cas de fencing : ancien commit tenant déjà le verrou de ligne se termine avant le transfert ; transfert déjà confirmé fait échouer la génération de l'ancien handle. Deux candidats d'une même version ne peuvent pas tous deux gagner le CAS ; le ledger accepté est enregistré avec le gagnant. Pas de promesse qu'un calcul spéculatif ou un message réseau ne soit exécuté qu'une fois. Une fonction qui laisserait le caller faire ensuite un UPDATE sans nouvelle garde ne satisfait pas R4, même si les deux opérations sont dites « dans une transaction ».

Frontière de garantie : l'API impose l'ownership, l'atomicité et les contrôles structurels ; un runtime compromis **devenu légitimement propriétaire** pourrait fournir un candidat métier mensonger. Prévenir tout sabotage de gameplay par un serveur compromis exigerait d'autres mesures et n'est pas prétendu par le fencing. Les projections/authentifications restent côté serveur de confiance ; pas de nouveau secret exposé par cette API.

### 15.8. Audit des événements et comptes privilégiés : décisions à finaliser

Le schéma actuel rend command_id unique globalement, tandis que le ledger est par partie. Recommandation pour un futur audit lié aux commandes : unicité **(game_id, command_id)**, cohérente avec le contrat actuel ; événements système à identité distincte, sans commande joueur inventée. C'est une évolution proposée du schéma technique, **non approuvée ni appliquée ici**. Conserver la clé globale et ignorer une collision pourrait produire un audit incomplet ; refuser une commande valide d'une autre partie sur cette seule collision changerait son comportement. STOP avant raccordement de l'audit tant que portée/format des opérations système n'ont pas été validés. Aucun journal complet d'event sourcing ou outbox n'est ajouté par défaut.

Un lot minimal d'ownership peut fermer tout accès à la table d'audit sans la raccorder encore et prouver ainsi l'absence de bypass ; il ne satisferait toujours pas la certification d'audit durable de 143.A. Si tous les événements doivent être journalisés dès la prochaine étape, leur contrat de métadonnées doit être approuvé avant son implémentation.

Rôles privilégiés : les outils de migration ne doivent jamais constituer un second chemin d'actions métier. Recommandation : déploiement DDL/restore uniquement hors exploitation, tous owners/sockets retirés, sessions runtime closes, contrôle d'accès indépendant et journal opérateur ; reprise avec nouvelles capacités. Aucun writer privilégié « temporaire » pendant qu'une partie tourne. Une mise à jour corrective d'état resterait une opération spécifique sous propriété avec trace, jamais un UPDATE manuel banalisé. Des fonctions contrôlées ne rendent pas le propriétaire d'objets incapable de les remplacer : ce périmètre de confiance doit être accepté explicitement.

### 15.9. Plan falsifiable de tests futurs — NON EXÉCUTÉS

Tests unitaires : adaptateur ne contenant plus de SQL DML, signature/paramètres de l'API, absence de fallback, machine ACTIVE/LOST/CLOSED, COMMIT inconnu, refus sans publication. Tests statiques complémentaires : inventaire complet des droits/owners/functions/search_path/overloads/default ACL. Ces contrôles ne remplacent aucun test PostgreSQL réel.

Préconditions d'intégration : autorisation future distincte de démarrage, DDL et modification de rôles sur la seule cible 5543 ; deux processus OS réels A/B, deux sessions runtime et un contrôleur de test privilégié séparé, secrets hors traces. Barrières déterministes, snapshots fictifs neufs, PID/backend/génération/versions et marqueurs économiques archivés de façon expurgée. Aucun test sous superuser ne compte comme preuve des droits runtime.

| Test | Exécution à provoquer | PASS objectif | FAIL / preuve nécessaire |
|---|---|---|---|
|S01 Deux acquéreurs|A/B appellent acquisition du même gameId simultanément|Un seul owner confirmé ; conflit explicite de l'autre ; génération/UUID cohérents|Deux gagnants = FAIL ; PID A/B, backend, verrou et ligne réels requis|
|S02 Ancien propriétaire|Perte de session A puis acquisition B ; A présente ancien token sur session neuve et tente release/commit|A rejeté ; B et snapshot/ledger inchangés ; jamais effacement de B|Tout commit ancien = FAIL ; tester aussi ancien handle sans fermeture volontaire|
|S03 SQL direct|Runtime tente INSERT/UPDATE/UPSERT/DELETE/TRUNCATE/COPY FROM sur snapshot/event/ownership ; DML via CTE/vue modifiable ; nextval/setval de séquences|Permission denied, aucune mutation persistée ; la fonction valide continue de marcher|Un seul bypass suffit au FAIL ; ACL effectives et état avant/après pour chaque forme|
|S04 Entre contrôle et commit|Barrière dédiée après garde/UPDATE dans fonction testée ; kill d'un enfant avant COMMIT, puis cas après COMMIT avant réponse|État entier avant ou après, jamais partiel ; aucun événement orphelin ; reprise même ID sûre|Ledger/effet/audit désaccordés ou faux ACK = FAIL ; oracle de contrôle séparé pour issue du commit|
|S05 Redémarrage|Arrêt brutal A, attente de libération constatée PG, B relit puis reprend ; test session vivante figée|Nouveau fencing, mêmes règles/stock/ordre/dates/IDs ; session figée conserve exclusion sans RTO inventé|Reroll/ledger perdu/deadline renouvelée ou double owner = FAIL|
|S06 Même commande|Deux soumissions même enveloppe/ID, puis perte d'ACK et rejeu sur nouvel owner|Un effet/débit, un ID ; duplicate avant rejet version, pas seconde entrée d'audit de commande|Double effet/ID ou refus d'un duplicate accepté sans raison d'auth = FAIL|
|S07 Double résolution|Deux appels explicites même fenêtre/décision/version, concurrence avec manuel|Une résolution ; autre stale/not-pending/conflit ; PM/charges/dates exacts ; pas scheduler lancé|Double score/coût, prolongation de fenêtre ou P5 changé = FAIL|
|S08 Runtime contre migrateur|Runtime tente ALTER/DROP table/function/schema, CREATE OR REPLACE, GRANT, SET ROLE owner/migrateur, trigger disable, DDL Drizzle brut|Tous refusés ; aucun héritage ni rôle propriétaire effectif ; DDL approuvé marche seulement avec identité migration séparée|Une escalade ou credential migrateur présent dans runtime = FAIL|
|S09 Détournement de fonction|search_path hostile, nom temporaire, overload/cast, paramètres NULL, UUID forgé, mauvaise génération/gameId/backend, appel helper direct|Pas de mutation ni élévation ; fonction qualifiée et helper privé ; contrôle effectif de tous prédicats|IF NULL permissif, SQL dynamique injecté ou fonction publique = FAIL|
|S10 Réentrance/rollback/unlock|Acquisition réentrante ; appel acquire puis ROLLBACK ; unlock manuel puis commit ; reprise B|Aucune capacité utilisable hors acquisition durable ; aucune écriture sans verrou exact ; fermeture libère résidus|Verrou fantôme donnant autorité, token rollback réutilisé, ancien owner écrit = FAIL|
|S11 Audit et collisions|Même commandId dans deux parties ; audit discordant, panne après snapshot avant audit dans transaction|Comportement conforme au schéma approuvé ; tout-ou-rien ; pas de suppression silencieuse d'audit|NOT TESTED/BLOCKED tant que contrat audit non validé ; absence d'audit ne vaut pas PASS atomique|
|S12 Non-régression|Présence, commande, création vs restauration, outil admin sous runtime, anciens snapshots/versions, PG BigInt et JSON incohérent|Tous writers autorisés passent par API ; autres refusés ; aucun changement d'économie/règles/projection ; pas de nouvel UPSERT|Présence/admin contournant ownership ou historique réécrit = FAIL|
|S13 Confidentialité|Sentinelles dans JSON/cibles/charges, erreurs et logs, comparaison tiers/ACK/reconnexion|Aucune donnée de fencing ou secret nouvellement publiée ; même gameVersion observable selon règles existantes|Fuite/oracle = STOP, reproduction conservée ; pas de PASS réseau déduit de S01|
|S14 DDL et privilèges futurs|Sous migrateur approuvé, créer fonction de test ; inspection PUBLIC/default ACL ; rollback de migration injecté|Aucune fenêtre d'EXECUTE PUBLIC, objet appartenant au NOLOGIN attendu ; fonction nouvelle fermée par défaut|Owner incorrect, default grant public ou migration runtime = FAIL|

Chaque permission testée doit l'être avec **session_user runtime**, avant et après SET ROLE autorisé/refusé, puis relecture indépendante de contrôle. Les SQLSTATE/résultats et changements sont consignés sans secrets ; un simple message « permission denied » sans vérification d'état ne suffit pas. Aucune fonction de fault injection ou d'attente accessible au runtime n'est conservée après les tests. Les processus et sessions à interrompre sont identifiés comme créés par le harnais, pas sélectionnés globalement.

### 15.10. Arbitrages résiduels et périmètre minimal à autoriser ensuite

La comparaison et la recommandation sont terminées. **Aucune autorisation d'appliquer cette conception n'est déduite de 143B-R4.** Avant implémentation, soumettre :

1. Validation explicite de la combinaison D et de sa frontière de confiance : impossibilité de contournement par runtime, comptes DDL/OS distincts de confiance et interventions hors exploitation. Si l'exigence inclut ces comptes privilégiés comme adversaires, STOP : garantie impossible à promettre avec ce modèle.
2. Revue puis autorisation du DDL exact : schémas fermés, ownership R3, fonctions/signatures, droits explicites/default ACL, retrait de la propriété et des droits trop larges R1, nouveaux rôles runtime/migration sur la seule cible dédiée. Garder le cluster, sans réinitialisation.
3. Validation du contrat interne de commit avec métadonnées et contrôles de ledger/immutabilité ; aucune nouvelle commande ou projection publique. Choix explicite « audit fermé mais non raccordé » pour prototype, ou contrat d'audit validé incluant portée (game_id, command_id) et opérations système avant journalisation atomique.
4. Autorisation séparée d'accès/démarrage 5543 et d'exécution S01–S14, puis de modifications limitées de l'adaptateur/coordinateur et d'un lanceur de test dédié. Pas de retargeting des scripts historiques, pas d'activation applicative générale, pas de scheduler.

Fichiers potentiellement concernés **dans une future implémentation autorisée**, pas modifiés ici : nouveau DDL dédié et description Drizzle ; module de capacité/commit et adaptateur pg dédiés ; éventuel contrat interne du service pour les métadonnées ; tests unitaires et harnais PG à processus enfants ; configuration/gestion de secrets dédiée. L'ancien `PostgresGameRepository.put`, les outils admin et Pool génériques ne doivent pas disposer des droits de contournement sur la nouvelle cible ; soit leurs appels échouent fermés, soit ils sont adaptés dans une portée explicitement approuvée.

Sessions durables, routage WebSocket distribué, sauvegarde/restauration d'exploitation et scheduler persistant restent hors de ce prototype. Même un PASS futur S01–S14 ne sera pas une certification de ces chantiers, ni une autorisation publique.

### 15.11. Verdict et isolation R4

**AUDIT/CONCEPTION TERMINÉS ; frontière SQL recommandée soumise à validation ; implémentation NON AUTORISÉE et garanties NON PROUVÉES.** Le modèle applicatif coopératif seul R3 est insuffisant au principe renforcé R4. Les écarts actuels sont démontrés par le code et les droits rapportés R1, pas par un exploit SQL exécuté dans R4.

Seul fichier modifié : ce rapport (en-tête et section 15 ; historique R1–R3 conservé). Aucun code, test, privilège, schéma, fichier de migration, configuration, dépendance, protocole, projection ou scheduler modifié. Aucun PostgreSQL/serveur lancé, aucune base consultée, aucun test exécuté. Secrets non lus ; MAIN/TEST non consultés et non modifiés. Aucun processus de test à nettoyer ; aucun contrôle de port/état historique prétendu actuel.

**STOP avant implémentation et migration. Attendre validation des choix de sécurité et de portée. 143.C non engagé. Déploiement persistant multiprocessus NO-GO maintenu.**
