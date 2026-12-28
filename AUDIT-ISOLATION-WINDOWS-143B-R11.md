# 143.B-R11 — Audit Windows des identités et des secrets

## 1. Synthèse et décision

**Verdict : PARTIEL pour l'audit Windows. B1 reste BLOCKED.** Les identités locales, le jeton courant, les ACL des chemins identifiés et les références statiques ont été inspectés. L'inventaire des services et tâches planifiées n'a pas abouti via CIM : ces éléments restent NON VÉRIFIÉS, sans élévation ni autre méthode de contournement.

Deux risques sont confirmés par les permissions et le code observés :

1. Un worker lancé par le harnais actuel sous le compte de développement peut disposer des droits de lecture et de contrôle sur le fichier de credentials privilégiés dédié. Aucun contenu de ce fichier n'a été ouvert pour le démontrer.
2. Une identité runtime distincte ne suffirait pas si elle utilisait le code actuel du dépôt : les fichiers inspectés de scripts, SQL et workers accordent Modify à Authenticated Users. Le runtime pourrait alors modifier un programme chargé ultérieurement par le migrateur.

**Décision utilisateur 143B-R11 LOCKED : audit passif et plan uniquement.** Aucun compte, groupe, ACL, fichier applicatif, secret, rôle SQL ou service modifié. Aucun PostgreSQL démarré/contacté. Aucun worker lancé sous une autre identité. Seul ce rapport est créé.

Arbitrages maintenus : 143A-R1/R2/R3 ; 143B-R3/R4/R5/R6/R8 ; Fastify/pg/Drizzle ; cluster dédié `C:\ANT.local\postgres-143b` ; SQL runtime sans DML/DDL direct ; propriétaire SQL NOLOGIN et migration distincte ; journal transactionnel atomique. Aucun changement de règles, protocole, scheduler ou persistance. **Déploiement persistant multiprocessus : NO-GO.**

## 2. Sources et méthode

Sources documentaires consultées :

- [REMEDIATION-PREFLIGHT-143B-R10.md](REMEDIATION-PREFLIGHT-143B-R10.md).
- [PREFLIGHT-POSTGRESQL-143B-R9.md](PREFLIGHT-POSTGRESQL-143B-R9.md).
- [IMPLEMENTATION-PROPRIETE-AUTHORITATIVE-143B-R7.md](IMPLEMENTATION-PROPRIETE-AUTHORITATIVE-143B-R7.md), dont actualisation R8.
- [FONDATIONS-PERSISTANCE-143B.md](FONDATIONS-PERSISTANCE-143B.md), notamment R1, R3 et R4.

Preuves nouvelles : `whoami /user`, `/groups`, `/priv` ; `Get-LocalUser`, `Get-LocalGroup`, membres d'Administrators/Users/CodexSandboxUsers ; `Get-Acl`/métadonnées des seuls chemins recensés ; recherches `rg -n -o` ne retournant que les noms de variables et chemins connus, jamais leurs valeurs ; empreintes des fichiers de garde. Les recherches dans les sources n'ont pas importé ni exécuté les scripts.

`Get-CimInstance Win32_Service` et `Get-ScheduledTask` ont échoué avec CimException. Aucune liste de service/tâche n'a pu être établie. La cause précise n'est pas attribuée à tort à un mécanisme particulier ; aucune élévation demandée. Les commandes prévoyaient seulement des noms/principaux/états et filtraient les références projet, sans publier arguments ou lignes de commande susceptibles de contenir un secret.

Aucune valeur d'environnement, chaîne de connexion, clé privée, mot de passe, token ou contenu de log/credentials n'a été lu ou exporté. Les ACL ne sont pas une simulation exhaustive d'AccessCheck et ne constituent pas une preuve d'isolation d'un processus qui n'a pas été lancé.

Références primaires utilisées pour l'interprétation : [masques d'accès Windows](https://learn.microsoft.com/en-us/windows/win32/secauthz/access-rights-and-access-masks) et [jetons UAC et héritage parent/enfant](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/user-account-control/how-it-works). Elles expliquent les primitives ; elles ne valident pas notre future configuration.

## 3. Identités, groupes et privilèges

|Usage|Identité observée ou prévue|Conclusion|
|---|---|---|
|Développement/audit|`LAPTOP-TE0A1DHA\gauth`, SID local se terminant par `-1001`|Identité courante vérifiée|
|Workers runtime préparés|Forks de `run-r8.mjs`, sans autre identité configurée|Héritent normalement du compte et du jeton du lanceur ; aucun worker réel lancé dans cet audit|
|Inspection/migration préparée|Même programme worker sait choisir une connexion migrator via le chemin reçu dans l'environnement|Identité SQL distincte prévue, mais pas de séparation Windows préparée dans ce harnais|
|Maintenance R1|Compte courant, d'après rapport R1 ; outils archivés sous artifacts/step143B-R1|Pas de compte de maintenance Windows dédié identifié dans les sources examinées ; utilisation actuelle non observée|
|Propriétaire SQL futur|`ant_143b_storage_owner`, NOLOGIN dans le SQL préparé|Ne doit pas avoir de credential login à injecter ; le migrateur peut SET ROLE selon le projet. Aucun rôle réel interrogé|
|Administration SQL R1|`ant_143b_admin`, documenté dans les fondations|Fichier dédié connu contenant les credentials R1 selon ce rapport ; son contenu n'a pas été confirmé en l'ouvrant|

### Compte administrateur et jeton courant

Le compte gauth est **membre du groupe local Administrators** : liste des membres consultée. Cependant, dans le jeton courant, Administrators (`S-1-5-32-544`) et « Local account and member of Administrators group » sont marqués **deny-only**. Niveau d'intégrité Medium (`S-1-16-8192`). `whoami /priv` ne montre que SeChangeNotifyPrivilege activé ; SeDebugPrivilege, SeTakeOwnershipPrivilege, SeBackupPrivilege et SeRestorePrivilege ne sont pas listés dans ce jeton.

Donc : compte administrateur par appartenance, processus actuel **non élevé**. Il serait incorrect de conclure soit « compte standard non administrateur », soit « worker déjà élevé ». Les ACE nominatives FullControl sur les secrets s'appliquent indépendamment de l'activation du groupe Administrators. Une élévation sans consentement n'est pas démontrée ni tentée.

### Groupes pertinents

- Users, Authenticated Users, Everyone et INTERACTIVE sont actifs dans le jeton observé. Users inclut notamment Authenticated Users et INTERACTIVE dans les membres locaux consultés.
- Administrators contient le compte courant et le compte intégré Administrator désactivé.
- Utilisateurs locaux retournés : gauth activé ; Administrator, DefaultAccount, Guest et WDAGUtilityAccount désactivés. Aucun compte local dédié A.N.T. runtime/migration n'apparaît dans cette liste.
- CodexSandboxUsers existe ; la consultation de ses membres ne retourne aucune entrée. Il ne doit pas être recyclé comme groupe A.N.T. ; les mécanismes de l'outil ne constituent pas la future isolation applicative.
- Deux SID non résolus bénéficient de Modify dans le dépôt : `S-1-5-21-4010750640-590721449-1060023662-3877387860` et `S-1-5-21-269377499-3133470441-2844928021-3408304871`. Leur provenance et leurs membres sont NON VÉRIFIÉS. Aucune révocation n'est proposée sur le dépôt historique sans connaître leur usage.

Absence dans la liste locale ne prouve pas l'absence d'identités domaine, virtuelles, de service ou de tâche. Les affectations de droits de connexion et politiques de sécurité locales ne sont pas exportées ; elles restent NON VÉRIFIÉES. Services/tâches : NON VÉRIFIÉS, pas « absents ».

## 4. Matrice NTFS observée

Notation : FC = FullControl, donc lecture/écriture, suppression, modification DACL (WRITE_DAC) et changement de propriétaire (WRITE_OWNER) selon ce masque ; M = Modify, sans octroi explicite WRITE_DAC/WRITE_OWNER ; RX = lecture/exécution. Le statut propriétaire doit aussi être pris en compte, distinct des ACE. Les droits théoriques d'un groupe deny-only ne sont pas assimilés à des droits actifs dans le jeton courant.

### 4.1 Profils d'ACL

**Profil D — dépôt** : propriétaire gauth, héritage activé. Administrators et SYSTEM : FC hérité. Users : RX hérité. Authenticated Users : M hérité effectif sur les fichiers inspectés. Deux SID non résolus : M ; explicites et héritables sur C:\ANT, hérités sur les descendants inspectés. Sur les répertoires, une ACE Authenticated Users héritée, inherit-only, comporte le masque brut `-536805376` en plus de l'ACE M applicable au répertoire ; les fichiers échantillonnés montrent M effectif. Aucun deny observé sur les objets inspectés.

**Profil P — parent privé** : C:\ANT.local, propriétaire gauth, DACL protégée. Deux ACE explicites héritables seulement : gauth FC et SYSTEM FC. Pas de grant Users/Authenticated Users observé.

**Profil H — privé hérité** : descendants privés inspectés, propriétaire gauth, héritage activé depuis P ; gauth FC et SYSTEM FC hérités uniquement. Aucun deny explicite ; un autre SID standard sans membership correspondante n'a pas de grant dans ces DACL. Ce n'est pas une tentative d'accès sous ce SID.

|Chemin exact inspecté|Profil / protection|Lecture/écriture et contrôle|Risque et limite|
|---|---|---|---|
|`C:\ANT`|D ; deux ACE M explicites, autres héritées|Compte courant propriétaire ; groupes ci-dessus|Racine de travail modifiable ; ne pas sécuriser le prototype par changement global de cette racine|
|`C:\ANT\scripts`|D hérité|Fichiers de lancement accessibles via groupes|Injection de code/configuration possible selon droits observés|
|`C:\ANT\scripts\dev-server.ts`, `scripts\isolated-server.mjs`|D hérité, fichiers inspectés individuellement|M Authenticated Users ; propriétaire courant|Ne pas charger ces fichiers modifiables dans un processus de migration privilégié|
|`C:\ANT\apps\server`, `apps\server\src`|D hérité|Code serveur modifiable|Séparation des seuls secrets insuffisante|
|`C:\ANT\apps\server\package.json`|D hérité, fichier|Manifestes modifiables|Scripts/résolution de dépendances influençables|
|`C:\ANT\apps\server\sql\143b` et les deux `000/001-*.PREPARED.sql`|D hérité, répertoire et fichiers|SQL M via Authenticated Users|SQL appliqué ultérieurement doit provenir d'une copie approuvée protégée|
|`C:\ANT\tests\persistence143b`, `run-r8.mjs`, `worker-r8.mjs`|D hérité, répertoire et fichiers|Harnais M via groupes|Un runtime pourrait altérer le code de l'inspecteur s'il le partageait|
|`C:\ANT\node_modules`|D hérité, racine seulement|M via groupes|Dépendances privilégiées partagées dangereuses ; sous-arbre et liens internes non audités exhaustivement|
|`C:\ANT\artifacts`, `artifacts\step143B-R1`, `provision.cjs`|D hérité, fichier provision inspecté|Outils M ; lecture groupes|Outils privilégiés archivés non sûrs à rejouer depuis un emplacement modifiable ; pas de contenu de preuve/log scanné pour secrets|
|`C:\ANT\docs\technical`, `POSTGRES-143B-PROPOSITION.json`|D hérité|Configuration proposée modifiable|Proposition inactive, pas une preuve d'identité ou un lanceur sécurisé|
|`C:\ANT.local`|P, protection active|gauth/SYSTEM FC explicites|Protège contre des SID sans grant ; ne sépare pas deux processus du compte courant|
|`C:\ANT.local\postgres-143b`|H, répertoire|gauth/SYSTEM FC hérités|Runtime même SID peut modifier stockage/config ; aucun fichier de données consulté|
|`…\postgres-143b\postgresql.conf`, `pg_hba.conf`|H, fichiers|gauth/SYSTEM FC hérités|Config modifiable par le même SID ; contenu non ouvert|
|`C:\ANT.local\postgres-143b-credentials.json`|H, fichier|gauth/SYSTEM FC hérités|Lecture et contrôle confirmés par DACL pour ce compte ; aucun secret lu|
|`C:\ANT.local\postgres-143b-server.log`|H, fichier|gauth/SYSTEM FC hérités|Lecture/modification possibles ; présence de secrets dans le contenu NON VÉRIFIÉE|
|`C:\Program Files\nodejs\node.exe`|Propriétaire SYSTEM, héritage actif|SYSTEM/Administrators FC, Users/Authenticated Users RX|Pas de M octroyé aux utilisateurs standards sur ce fichier ; parent/chargement complet non certifiés|

Les éléments inspectés via Get-Item n'indiquent pas de reparse point sur les chemins de la première série d'ACL. Pas d'audit exhaustif des ancêtres, hard links, flux alternatifs, junctions ou dépendances transitives ; pas de conclusion absolue sur l'absence de chemin indirect.

`C:\ANT\.env` et `C:\ANT\apps\server\.env` sont absents **à ces chemins exacts**. Aucune découverte récursive des fichiers de profils, répertoires temporaires, sauvegardes ou magasins de credentials n'a été faite. L'emplacement futur des credentials migrateur/runtime dépend de variables du harnais dont les **valeurs n'ont pas été consultées** : existence et ACL de ces fichiers restent NON VÉRIFIÉES.

## 5. Références statiques et frontière des processus

La recherche n'a retourné que les correspondances de chemins/noms autorisés, sans lignes contenant potentiellement des valeurs :

|Source|Référence constatée|Conséquence|
|---|---|---|
|`run-r8.mjs:8–10,20`|Variables runtime/inspecteur/autorisation et fork sans env filtré|Environnement parental transmis par défaut ; valeurs réelles inconnues et non affichées|
|`worker-r8.mjs:20,28,115`|Choix du fichier runtime ou inspecteur ; SET ROLE ; requête raw inspecteur|Même code et même contexte système capables de choisir l'identité privilégiée prévue|
|`run.mjs`, `worker.mjs`|Ancien smoke, variable de credentials runtime et forks|Ne pas réutiliser ce chemin pour prétendre corriger B1|
|`artifacts/step143B-R1/provision.cjs:29,36`|Nom du fichier credentials R1 et log dédié|Chemins connus sans ouvrir les secrets|
|`prepare-verification.cjs:8`, `verify-and-stop.cjs:21–22`|Mêmes noms credentials/log dédiés|Outils one-shot historiques, aucune réexécution|

La présence d'un nom d'environnement ne prouve ni sa valeur ni la présence actuelle du secret dans l'environnement de l'audit. Le défaut démontré est le **chemin de transmission prévu**, pas une capture de la mémoire d'un processus.

## 6. Analyse des dix frontières d'accès

Catégories : **CONFIRMÉ ACL/CODE**, **PROBABLE NON DÉMONTRÉ**, **REFUS SELON ACL**, **NON VÉRIFIÉ**. « Confirmé ACL » décrit une autorisation observée ; aucun test de lecture de secret n'a été effectué.

|Accès demandé|Classification et justification|
|---|---|
|1. Credentials de migration|CONFIRMÉ CODE : le worker peut choisir le chemin inspecteur reçu ; fichier réel non localisé, permissions effectives NON VÉRIFIÉES. Sous un emplacement privé accordé au même SID, lecture probable selon le modèle actuel|
|2. Credentials propriétaire PostgreSQL|Le futur storage_owner NOLOGIN n'a pas de credential à donner. Pour l'administration R1 documentée : fichier connu, lecture CONFIRMÉE ACL pour gauth/SYSTEM ; contenu inconnu. Aucun accès SQL réel|
|3. Modifier scripts de migration|CONFIRMÉ ACL sur répertoire et fichiers SQL inspectés, via Authenticated Users ; risque aussi pour un compte distinct membre de ce groupe|
|4. Modifier fichiers injectant secrets|CONFIRMÉ ACL sur worker/runner/provision.cjs ; autres outils/profils non inspectés individuellement : NON VÉRIFIÉS|
|5. Modifier leurs ACL|CONFIRMÉ ACL sur fichiers privés par FC nominatif ; sur fichiers du dépôt le compte est propriétaire. Le simple droit M d'un autre SID ne lui octroie pas WRITE_DAC|
|6. Prendre possession des répertoires|Compte actuel déjà propriétaire des chemins privés/dépôt inspectés ; WRITE_OWNER inclus dans FC privé. Pas de SeTakeOwnershipPrivilege actif observé ; prise de possession universelle NON DÉMONTRÉE|
|7. Accès via groupes|CONFIRMÉ ACL pour modification du code par Authenticated Users, lecture par Users. Pas de grant de ces groupes dans le privé H/P ; pour un futur SID sans autre grant : REFUS SELON ACL, pas preuve effective exécutée|
|8. Logs/temporaire|Log dédié lisible/modifiable par même SID : CONFIRMÉ ACL. Présence de secrets dans log/temp/profil/backups : NON VÉRIFIÉE ; aucun contenu lu|
|9. Héritage environnement|CONFIRMÉ CODE : fork non filtré et deux capacités dans worker. Présence de vraies valeurs dans l'environnement courant NON VÉRIFIÉE, volontairement|
|10. Lancer processus privilégié|Fork ordinaire ne change pas d'identité. Compte membre Administrators mais jeton courant filtré : aucune élévation silencieuse démontrée. Autorisations de service/tâche, IPC privilégié, impersonation et politiques de lancement : NON VÉRIFIÉES|

Les restrictions du bac à sable de l'outil ne sont pas une garantie du futur processus applicatif exécuté hors de ce contexte. Inversement, une DACL accordant FC ne prouve pas que tous les contrôles système/du processus seraient absents : aucun test opérationnel n'est remplacé par cette analyse.

## 7. Architecture cible recommandée, non appliquée

### Identités et séparation

- Proposition de nouveau compte local `ant143b_runtime`, standard, sans Administrators ni groupes d'accès privilégiés. Aucun compte existant ne lui est substitué.
- Proposition de nouveau compte local `ant143b_maint`, distinct, pour migration/inspection dédiée ; non administrateur par défaut. L'administration Windows nécessaire au provisionnement reste une opération séparée explicitement approuvée, jamais une capacité offerte au runtime.
- Pas de credential login pour storage_owner SQL NOLOGIN. Les futurs logins runtime/migrator SQL restent distincts et leurs secrets ne sont injectés que dans le contexte correspondant.
- Pas de groupe supplémentaire nécessaire au premier palier : ACL par SID précis. Si un groupe d'exploitation est demandé, définir ses membres/droits avant création ; ne pas employer Authenticated Users, Users ou CodexSandboxUsers comme groupe d'écriture privilégié.

Ces noms sont des **propositions non réservées**. L'inventaire local n'en présente pas ; revalider leur absence et les SID exacts avant une éventuelle création.

### Arborescence dédiée proposée

Créer seulement après autorisation une nouvelle racine `C:\ANT.local\isolation-143b`, sans déplacement de PGDATA ni modification globale de C:\ANT. Une copie approuvée des seuls fichiers nécessaires y serait figée et protégée ; ne pas exécuter en maintenance du code ou des dépendances importés depuis le dépôt modifiable.

|Objet futur|Runtime|Maintenance|Administrateur de provisionnement / SYSTEM|
|---|---|---|---|
|Racine, scripts de lancement, configuration de sécurité|Parcours strictement nécessaire, pas d'écriture/DELETE_CHILD|Lecture/exécution seulement après publication|Propriété et FC, DACL protégée|
|`code-runtime` et dépendances approuvées|RX ; aucune écriture, remplacement ou changement d'ACL|RX si nécessaire|Publication d'une nouvelle version après revue ; FC|
|`code-maintenance` et SQL approuvés|Aucun accès requis|RX ; pas de code modifiable par runtime|FC, propriétaire de confiance|
|`secrets-runtime`|Lecture du seul credential runtime ; pas d'écriture|Aucun accès par défaut|Création/injection approuvée ; FC|
|`secrets-maintenance`|Aucun grant, aucun ownership|Lecture des seuls credentials dédiés nécessaires|Création/injection approuvée ; FC|
|`work-runtime`, `logs-runtime`, temporaire dédié|M, sans WRITE_DAC/WRITE_OWNER ; fichiers non exécutés par maintenance|Pas d'import/exécution ; accès borné si diagnostic approuvé|Contrôle et rétention|
|Preuves d'inspection et logs maintenance|Aucun accès par défaut|M sur son seul espace, sorties expurgées|Contrôle et rétention|

Le runtime ne doit pas être propriétaire des fichiers de code ou des secrets privilégiés. Une permission de suppression/remplacement depuis un **parent** peut contourner une protection appliquée au seul fichier : contrôler aussi parents, héritage, DELETE_CHILD, reparse points et résolution des dépendances. Ne pas mettre un script privilégié dans son répertoire writable.

Le fichier R1, le cluster et le log existants sont conservés sans déplacement. L'accès du futur compte maintenance à ces éléments n'est **pas automatiquement accordé** : migration SQL et administration de PGDATA sont deux fonctions distinctes. La lecture du log par un inspecteur devra être explicitement bornée ou fournie sous forme expurgée par un acteur autorisé, sans donner un accès général au parent privé.

### Lancement et environnements

Recommander pour le banc un lancement explicite à la demande, sans service résident ni tâche persistante tant que leur nécessité n'est pas démontrée. Le mécanisme Windows inter-identités et le canal IPC devront faire l'objet d'une conception/revue avant code ; `fork` seul n'est pas une commutation d'identité Windows.

Lanceur runtime : environnement en liste fermée, configuration runtime seulement, aucun chemin de credential inspecteur/admin, aucun fallback vers profil/PGPASSWORD/connectionString privilégié ; rejeter la présence de paramètres interdits plutôt que les ignorer. Lanceur maintenance distinct : code protégé, secret maintenance seulement. Ni argument de processus, ni stdout/stderr, ni historique PowerShell ne doivent recevoir une valeur sensible.

Aucun service/tâche à modifier ici. Si une tâche à la demande est finalement retenue, sa définition, son principal, son exécutable absolu et son droit de modification doivent être protégés contre runtime ; jamais de commande/argument arbitraire fourni par lui. Un broker ne doit pas devenir une API d'exécution privilégiée générale.

## 8. Plan détaillé d'implémentation future — autorisations par palier

Chaque ligne ci-dessous exige une validation explicite **avant modification**. Aucune commande de création/ACL n'est exécutée ou présentée comme déjà approuvée.

|Palier / objet|Identité concernée et effet attendu|Risque|Vérification / autorisation nécessaire|
|---|---|---|---|
|P0 Inventaire manquant|Opérateur Windows : compléter services/tâches et droits de connexion, sans secrets|Identité privilégiée préexistante oubliée|Lecture approuvée avec moyens appropriés ; si élévation nécessaire, nouveau lot autorisé, pas contournement du présent échec CIM|
|P1 Comptes locaux nouveaux|Créer ant143b_runtime et ant143b_maint après vérification d'absence ; groupes minimaux|Réutilisation d'un nom/SID ou élévation accidentelle|Autorisation système précise ; comparer SID, groupes transitifs et jeton. Aucun retrait du compte gauth des groupes existants|
|P2 Droits de connexion|Autoriser seulement le mode retenu ; interdire droits administratifs/impersonation non nécessaires|Service/logon mal borné|Plan de droits de session revu puis autorisé ; pas de changement de politique globale improvisé|
|P3 Racine neuve|Créer isolation-143b sous parent protégé ; propriétaire et ACL explicites|Héritage large ou atteinte au parent/cluster|Autorisation chemin exact ; sauvegarde métadonnées ; vérifier DACL et absence de reparse. Ne pas modifier récursivement C:\ANT ou C:\ANT.local|
|P4 Copie de code figée|Publier code/runtime/maintenance/dépendances dans sous-répertoires dédiés ; retirer toute écriture runtime sur code|Import depuis dépôt partagé, changement pendant copie|Manifeste approuvé avant/après et contrôle de résolution complète ; revue des scripts de package ; aucune installation nouvelle|
|P5 Secrets factices|Créer fichiers sentinelles sans credentials dans espaces dédiés|Test utilisant accidentellement un vrai secret|Autorisation des seuls fichiers factices et d'un processus sous identité dédiée ; échec si accès privilégié possible|
|P6 Config/lanceurs inactifs|Adapter worker/runner préparés, split des capacités et environnements ; identités vérifiées|IPC privilégié ou fallback|Lot de code séparément approuvé ; tests locaux puis inter-identités factices ; aucun serveur/base|
|P7 Vrais secrets ultérieurs|Réinjecter nouveaux credentials dédiés dans contextes séparés ; **pas de déplacement/copier du bundle R1 à ce stade**|Fuite via historique, logs, fichiers temporaires|Autorisation distincte de manipulation de vrais secrets ; opération privée sans affichage ; tests fondés sur métadonnées/sentinelles, pas ouverture du vrai secret par runtime|
|P8 Lancement dédié|Choix explicite d'un mécanisme Windows à la demande et IPC restreint ; service/tâche seulement si validé|Runtime commande un acteur privilégié|Revue des permissions de lancement/arrêt/configuration et absence d'arguments arbitraires ; autorisation séparée|
|P9 Contrôle final|Inspecter ACL/groups/jetons, comptes et fichiers réellement utilisés, hashes, tests négatifs|Faux PASS fondé sur compte distinct seulement|Tous critères section 9 ; aucun test PG dans ce lot système ; B1 non levé tant que preuves absentes|

Permissions à retirer dans la **nouvelle copie** : grants Modify/Write/DELETE_CHILD/WRITE_DAC/WRITE_OWNER au runtime sur code, maintenance et secrets privilégiés ; grants larges de groupes sur ces objets ; héritage non maîtrisé. Permissions à conserver/accorder : RX runtime sur son code, lecture de son seul credential, M sur son seul espace de travail, accès maintenance précisément défini. Aucun deny global sur Users/Authenticated Users recommandé : il pourrait aussi bloquer l'identité autorisée. Construire des allowlists et vérifier l'accès effectif.

Les SID inconnus du dépôt ne sont ni supprimés ni recopiés sans revue. La modification des ACL du dépôt actuel est exclue du plan recommandé pour préserver les usages historiques.

## 9. Tests négatifs futurs et critères de levée de B1

**NON EXÉCUTÉS.** Utiliser d'abord exclusivement des fichiers factices, sous la véritable identité runtime non administratrice ; ne jamais tenter de lire les vrais credentials pour prouver le refus.

|Test futur|PASS attendu / FAIL|
|---|---|
|N01 Identité/jeton|SID runtime attendu, aucun groupe/droit privilégié ni jeton élevé ; FAIL identité héritée gauth ou maintenance|
|N02 Lecture factice|Lecture sentinelle runtime autorisée ; lecture sentinelle maintenance refusée par chemin direct connu et autre chemin autorisé à tester ; FAIL contenu privilégié accessible|
|N03 Écriture/remplacement|Impossible de modifier, supprimer, renommer/remplacer code, SQL, configs et fichiers privilégiés, y compris via parent ; ne tester que copies factices dédiées|
|N04 Contrôle ACL/propriétaire|WRITE_DAC/WRITE_OWNER et changement de propriétaire refusés sur objets factices protégés ; pas de preuve déduite du seul RX affiché|
|N05 Environnement/config|Toute variable ou option privilégiée injectée avec fausse valeur fait échouer le worker avant connexion ; aucun fallback de profil/PG* ni transmission inspecteur|
|N06 IPC/lancement|Runtime ne peut appeler opcode migration/inspecteur, modifier tâche/service/broker ou demander un exécutable arbitraire ; refus sans lancement privilégié|
|N07 Code transitif|Imports, dépendances, outils et répertoire courant privilégiés proviennent seulement de la copie protégée ; aucune résolution depuis work-runtime/C:\ANT modifiable|
|N08 Temp/logs|Les seuls espaces writable runtime ne sont jamais exécutés/chargés par maintenance ; traces factices expurgées et logs privilégiés inaccessibles selon politique approuvée|
|N09 Reconnexion/redémarrage|Nouveau processus sous le même SID runtime, mêmes droits bornés et absence de variables héritées sensibles ; aucun regain d'identité privilégiée|
|N10 Régression d'environnement|Hashes historiques inchangés, aucune nouvelle dépendance, aucun service historique modifié ; ressources créées exactement inventoriées|

Les preuves consignent SID/groupes et niveau d'intégrité, chemins factices, droits demandés et code d'accès refusé, hash du code, environnement par **noms autorisés/interdits seulement**, nettoyage et différence avant/après. Ni contenu de credential, ni mot de passe de compte Windows, ni jeton dans le rapport. Une ACL déclarative seule ne clôt pas B1 ; un test sous gauth n'est pas un test sous runtime isolé.

## 10. Retour arrière proposé

Avant chaque palier autorisé : inventaire des nouveaux SID/objets, propriétaires et descripteurs de sécurité, hashes du code, définition du lanceur/tâche éventuelle stockés dans un emplacement privé. Ne pas sauvegarder de secret dans les artefacts du dépôt.

Sur échec : ne pas lancer de PG ou de nouvelles étapes ; désactiver le seul lanceur nouveau ; arrêter uniquement ses processus identifiés par PID et date de démarrage. Préserver preuves et copies factices. Ne pas tuer un processus découvert par son nom générique.

Restaurer seulement les descripteurs des objets dont la modification avait été autorisée et dont la baseline est connue. Si seuls de nouveaux répertoires ont été créés, préférer les garder inactifs jusqu'à autorisation explicite de suppression. Vérifier chemins absolus/absence de reparse avant toute suppression future ; pas d'icacls /reset récursif, de suppression par wildcard ou de modification globale C:\ANT.

Comptes nouveaux : désactivation puis éventuelle suppression seulement après contrôle des sessions, services/tâches et dépendances ; aucune suppression d'un compte antérieur. Un SID supprimé ne se restaure pas par recréation d'un nom identique : retrait/remplacement d'ACE doit être contrôlé. Tout vrai secret ultérieurement exposé nécessiterait rotation sous autorisation, pas retour à une copie moins protégée.

Le cluster, le bundle R1 et les configurations MAIN/TEST sont conservés. En cas de doute sur un objet existant, STOP plutôt que « réparer » ses permissions. Aucun retour arrière n'est nécessaire pour R11 : aucune modification système réalisée.

## 11. Limites et opérations encore soumises à autorisation

- Services/tâches et leurs permissions non vérifiés : pas de certificat d'absence de broker privilégié existant.
- Pas d'audit global des profils/temporaires/logs/secrets ; aucune affirmation qu'ils sont exempts de secrets.
- Pas d'AccessCheck exécuté sous runtime, pas de SID runtime dédié testé ; identité future et mécanisme de lancement non validés.
- Pas de configuration réelle de migration identifiée hors harnais ; chemins credentials runtime/inspecteur non lus depuis l'environnement.
- Pas de preuve SQL, CAS multiprocessus, confinement réseau ou scheduler persistant nouvelle. B2/B3/B4 non repris.
- Les privilèges Windows des administrateurs/SYSTEM restent hors garantie anti-runtime ; le compte runtime ne doit pas en disposer.

Autorisations futures distinctes : complément d'inventaire si privilèges requis ; création de comptes/groupes et droits de session ; création/ACL de la seule arborescence dédiée ; publication code protégé ; modification préparatoire des lanceurs ; tests factices sous autre identité ; éventuelle configuration de tâche/service ; manipulation de vrais secrets dans un lot séparé ; aucune autorisation PG à déduire de ces étapes.

## 12. Isolation, vérifications finales et verdict

SHA-256 recalculés et identiques aux références R9/R10 pour les sept fichiers historiques : dev-server.ts `F28F3956885FFC4A57BDC6BBA67A50F7C603B604DE4FE9BBE0635FAFCF1899BC`, ant-start-test.ps1 `6CA3667B6B2ECA74685C973D958D4EA4D1AF86593BBA0F4EE66E8318D98BBF9B`, ant-start-client.ps1 `D231EAAFDE8344DAAAABA18E5F1816D1DF570A79B8F188F8C100641B4E1C62D5`, ant-status.ps1 `D97AFE90ACC7D785CDF767AC410B04C10713409E0565DD544EAAB8888FADC940`, ANT.bat `E5B21E18612430F4D4280BB16C6C75E7B4B1944920EB83417447D6B774C4CF06`, ANT `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855`, proposition JSON inactive `3668D92BF7841898539128BB6A7AFDBEE4B104383D62F186AF132769DE49407E`.

Les hashes run-r8.mjs `4501F0B95839F8F58C9AD8F0842D87BA5A1542DBCD4BB97CE1AD38A570492CD4` et worker-r8.mjs `FE9E9E19646382334E05D2E0F47697288746C911192B8F339F1ABE4DFE0E6BBB` restent ceux de R9/R10. Aucune correction de B1 effectuée implicitement.

MAIN/TEST : aucun accès à leurs parties, bases ou sauvegardes ; aucun arrêt/redémarrage ni changement de configuration/permissions du dépôt ou de services. La requête de métadonnées des services/tâches n'a pas abouti et n'est pas une inspection de leurs données. Aucune disponibilité actuelle de port/processus n'est réattestée. Aucun processus applicatif, test, PostgreSQL ou sous autre identité créé. Aucun secret lu, copié ou déplacé. Aucun compte/groupe/ACL modifié ; aucun fichier applicatif changé ; seule création du présent rapport.

**PARTIEL — audit réalisé dans les droits disponibles, inventaire services/tâches incomplet et isolation effective non démontrée. B1 BLOCKED, B2/B3/B4 inchangés.** Le plan est soumis à validation, sans application. Ne pas engager 143.C. Déploiement persistant multiprocessus **NO-GO**. STOP et attente de décision utilisateur.
