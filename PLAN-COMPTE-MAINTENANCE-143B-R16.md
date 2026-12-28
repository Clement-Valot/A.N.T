# 143.B-R16 — Plan de création de l'identité de maintenance Windows

10 novembre 2026, Europe/Paris. **DOCUMENTATION UNIQUEMENT — commandes et tests NON EXÉCUTÉS.**

## 1. Synthèse exécutive

**READY FOR AUTHORIZATION : procédure documentaire prête à être examinée, en commençant par le préflight A.** Ce verdict ne valide pas l'environnement, ne prouve pas l'existence du compte et n'autorise aucune création, activation ou élévation.

Recommandation : conserver le nom proposé dans R12, **`ant143b_maint`**, compte local Windows standard dédié, initialement **désactivé**, distinct des identités runtime. Ne pas créer en parallèle un second compte au nom d'exemple `ANT_MAINT_143B`. Aucun de ces noms n'est déclaré actuellement disponible : R15 n'avait pas trouvé `ant143b_maint` dans la liste locale, constat antérieur à revalider.

Ce compte permettrait ultérieurement les opérations de maintenance approuvées et les sauvegardes de **descripteurs de sécurité NTFS**, depuis un code protégé. Il ne recevrait pas automatiquement des droits administratifs Windows, un accès aux secrets R1, des droits sur PGDATA ou un rôle PostgreSQL.

**B1 reste BLOCKED.** Runtime réel non vérifié, moyens privilégiés indirects et tâches incomplets, code partagé modifiable et coffre absent restent des dépendances. Un SID distinct ne supprime aucune de ces limites. Multiprocessus persistant : **NO-GO**. 143.C non engagé.

## 2. Décision 143B-R16 et périmètre

Décision utilisateur 143B-R16 LOCKED : préparation documentaire seulement. Seule création du présent rapport. Pas de préflight système supplémentaire, création/activation/désactivation/suppression de compte, groupe, ACL, propriétaire, coffre ou sauvegarde ; aucun credential lu, généré ou renouvelé ; aucun service/tâche modifié ; aucun processus sous autre identité, aucune élévation demandée ; aucun PostgreSQL ou migration ; aucun changement applicatif, MAIN/TEST ou dépendance.

La lecture initiale du cahier joint a utilisé une commande de lecture seule avant connaissance de ses restrictions. Après sa lecture, les sources ont été consultées par accès fichier documentaire, sans exécuter de commande Windows supplémentaire. Tous les blocs de commandes ci-dessous sont du texte dans ce rapport ; aucun script exécutable n'est créé, compilé ou simulé.

Les futures phases sont des autorisations indépendantes. La validation de cette conception ne vaudra jamais autorisation de les exécuter.

## 3. Sources et état des connaissances

Sources consultées : [préflight R15](PREFLIGHT-IDENTITES-NTFS-143B-R15.md), [plan coffre R14](PLAN-EMPLACEMENT-SECURISE-143B-R14.md), [arrêt R13](EXECUTION-PHASE1-WINDOWS-143B-R13.md), [plan Windows R12](PLAN-REMEDIATION-WINDOWS-143B-R12.md), [audit R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md), [STOP R10](REMEDIATION-PREFLIGHT-143B-R10.md).

Décisions conservées : 143A-R1/R2/R3 ; 143B-R3/R4/R5/R6/R8 ; R11–R16. Stack Fastify/pg/Drizzle, cluster dédié inchangé, runtime sans DML/DDL direct, propriétaire SQL NOLOGIN et migration distincte, ledger transactionnel atomique, aucun scheduler persistant. Aucune contradiction LOCKED identifiée dans ce plan ; aucun original M1 retrouvé ou reconstitué prétendument comme original.

|Constat de référence|Ce qui est connu|Ce qui n'est pas démontré|
|---|---|---|
|R15 compte courant|gauth membre Administrators, jeton observé Medium/deny-only, SeChangeNotify seul listé|Jetons des workers et possibilités d'élévation d'autres processus|
|R15 comptes locaux|ant143b_maint et ant143b_runtime absents de la liste alors retournée|Disponibilité actuelle, comptes domaine/virtuels équivalents, SID futurs|
|R15 parent C:\|Création sous-répertoire via AD, ACE M inherit-only ; pas DELETE_CHILD standard direct identifié|Succès de création sécurisée, autorisations d'un autre jeton, sûreté de toute la chaîne de chemins|
|R11/R12 code|Code/SQL/workers échantillonnés modifiables par Authenticated Users|Publication de maintenance protégée opérationnelle|
|R13/R15 coffre|Aucune sauvegarde en R13 ; coffre absent au contrôle R15|Destination déjà sécurisée et tests effectifs|
|R15 services/tâches|Services visibles, service PostgreSQL sous NetworkService ; tâches en échec de consultation|Absence de tâches/brokers privilégiés ou identité maintenance réellement utilisée|

Aucune de ces observations n'est présentée comme réexécutée dans R16. Édition/version Windows et politiques locales effectives restent inconnues ; les branches de vérification ci-dessous ne présument pas Windows Pro, disponibilité de secpol.msc ou d'un module dans une architecture donnée.

Références primaires consultées pour préparer les commandes : [New-LocalUser](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/new-localuser?view=powershell-5.1), [Get-LocalGroupMember](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/get-localgroupmember?view=powershell-5.1), [droits d'ouverture de session et privilèges Windows](https://learn.microsoft.com/en-us/windows/security/threat-protection/security-policy-settings/user-rights-assignment). Elles décrivent les primitives, pas les droits réels de la machine auditée.

## 4. Identité de maintenance recommandée

|Paramètre|Cible proposée|
|---|---|
|Nom local|`ant143b_maint`, sous `<MACHINE_VERIFIEE>` ; nom non réservé, collision = STOP|
|Type|Compte local standard, dédié à ce seul banc, non partagé avec un utilisateur humain généraliste ou un runtime|
|État initial|Disabled ; création seule ne permet pas une ouverture de session ; activation future explicitement séparée|
|SID|Généré par Windows à la création ; recueilli après succès, jamais inventé ni déduit d'un autre SID|
|Usage futur autorisable|Collecte contrôlée des ACL par allowlist, administration du coffre dédié selon R14, inspection/maintenance approuvée ; migrations SQL seulement après autorisation propre|
|Usage interdit|Exécution normale des workers, navigateur de jeu, processus MAIN/TEST, bootstrap administrateur permanent, code fourni par runtime, maintenance générale de la machine|
|Origine du code|Publication revue protégée contre runtime et non réécrivable par le processus qui l'exécute ; pas d'import privilégié depuis C:\ANT modifiable|
|Traçabilité|Autorisation, opérateur, machine, nom/SID, état et groupes avant/après, commandes sans secret, résultat et éventuelles créations partielles|

### Distinguer les identités

|Principal|Fonction / absence de correspondance automatique|
|---|---|
|Windows maintenance ant143b_maint proposé|Contexte système du collecteur ; aucune identité SQL automatique|
|Windows runtime actuel|Compte/jeton des workers réels NON VÉRIFIÉS en R15 ; ne pas lui attribuer le jeton de l'outil|
|Windows runtime futur ant143b_runtime proposé|SID standard distinct à autoriser et prouver ultérieurement ; pas créé dans ce plan|
|SQL ant_143b_migrator proposé|LOGIN de migration sous SCRAM ; autorisation future de SET ROLE vers owner selon SQL approuvé ; credential jamais transmis au runtime|
|SQL ant_143b_storage_owner proposé|NOLOGIN propriétaire d'objets ; aucun mot de passe login à créer pour lui|
|SQL ant_143b_runtime proposé|LOGIN limité à l'API contrôlée ; pas un compte Windows et pas un droit de créer des comptes OS|

Le compte ant_143b_admin de bootstrap SQL R1 et les identités SYSTEM/Administrators Windows restent des acteurs de confiance séparés. Aucun secret de ce bootstrap n'est lu ou réutilisé pour créer le compte Windows.

## 5. Groupes, privilèges, authentification et sessions cibles

### Groupes

Pas d'appartenance Administrators, Backup Operators, groupes d'opérateurs, Remote Management Users, groupes d'accès distant ou groupes donnant contrôle de services/tâches. Pas de réutilisation de CodexSandboxUsers. Pas de nouveau groupe nécessaire pour ce premier compte : grants futurs par SID précis.

Users peut être le groupe standard retenu si nécessaire au mode de session validé ; ne pas supposer sa présence automatique après New-LocalUser, ni l'ajouter sans autorisation. Examiner l'état effectif avant toute modification. Authenticated Users/Everyone sont des groupes de jeton communs, pas une isolation : leurs grants sur code ou secrets doivent être exclus dans l'arborescence dédiée. Une ACE Deny globale Users pourrait bloquer aussi maintenance ; ne pas la recommander comme raccourci.

### Privilèges

Ne pas demander SeBackupPrivilege, SeRestorePrivilege, SeTakeOwnershipPrivilege, SeDebugPrivilege, SeImpersonatePrivilege, SeTcbPrivilege, privilèges de chargement de pilotes ou de gestion de comptes/services. Présent mais désactivé n'est pas équivalent à absent : un privilège sensible observé bloque jusqu'à analyse, sans tentative de l'activer.

SeChangeNotifyPrivilege peut relever des droits standards du jeton ; ce n'est ni READ_CONTROL général ni accès de lecture aux secrets. Les sauvegardes d'ACL exigent seulement READ_CONTROL sur les sources expressément autorisées et écriture sur la destination future. Une source non accessible devient PARTIEL/BLOCKED, pas un prétexte pour accorder des privilèges de sauvegarde/administration. Pas de collecte SACL ni SeSecurityPrivilege implicite.

L'administration du **coffre dédié** peut exiger WRITE_DAC/WRITE_OWNER ou FC sur ce seul coffre selon R14. Ce droit d'objet n'est pas un privilège machine et n'autorise pas d'intervention sur C:\, C:\ANT, PGDATA ou secrets. La création sécurisée du coffre et son propriétaire BA restent une intervention bootstrap distincte.

### Authentification et cycle de vie du secret

Compte protégé par un mot de passe Windows conforme à la politique locale effective, saisi **uniquement lors de l'intervention future autorisée**, localement avec Read-Host -AsSecureString, transmis en mémoire au seul cmdlet de création. Pas de texte clair, mot de passe d'exemple, génération dans R16, argument d'exécutable, fichier/rapport/transcript, variable d'environnement, copie depuis un credential SQL ou export PSCredential.

Ne pas utiliser -NoPassword, -PasswordNeverExpires, runas /savecred ou stockage dans le profil runtime. Durée d'expiration/rotation et politique de verrouillage suivent la politique effective validée ; aucune durée chiffrée inventée. Pas de modification globale de cette politique pour rendre la création possible. Une rotation ou récupération ultérieure de secret exige une autorisation propre.

### Modes de session et réseau

Cible initiale : compte désactivé, donc aucun lancement. Usage futur recommandé : maintenance locale explicite à la demande, non élevée, avec approbation de l'opérateur. Pas de service, tâche planifiée, logon batch ou RDP prévu par défaut. Pas de logon automatique ni de profil/credential partagé avec runtime.

Avant activation, vérifier Allow/Deny local, remote interactive, network, batch et service, avec leurs héritages/groupes et éventuelles GPO. Ne pas appliquer un Deny à un groupe historique ; toute restriction doit concerner le seul nouveau SID et faire l'objet d'une autorisation de politique spécifique. Un manque de moyen de consultation reste BLOCKED, pas « politique sûre par défaut ».

Objectif réseau : aucun usage Windows distant entrant ni accès aux ressources partagées ou aux services MAIN/TEST. L'absence de droit Windows de logon réseau ne bloque **pas** à elle seule les connexions TCP sortantes d'un processus ; ne pas prétendre qu'elle interdit PostgreSQL. Aucun outbound SQL nécessaire pour la création/validation locale du compte ; une éventuelle connexion SCRAM loopback dédiée appartient à un futur lot SQL. Aucun firewall ou service réseau modifié dans R16 ou dans le seul acte de création proposé.

## 6. Frontières de sécurité et contrôles requis

|Frontière|Exigence future et preuve nécessaire|Limite actuelle|
|---|---|---|
|SID et token|Maintenance et runtime ont SID distincts, groupes et niveaux d'intégrité relevés sous les vrais comptes|Aucun compte/jeton nouveau disponible ici|
|Pouvoirs admin runtime|Aucun accès admin, impersonation, prise de propriété ou broker privilégié dans le périmètre certifié|R15 ne prouve pas le jeton réel des workers ni l'absence d'élévation du compte gauth|
|NTFS / parent|DACL protégées, absence de droits runtime directs/hérités ou par parent ; owner non runtime ; code et configuration protégés|Coffre absent ; ACL C:\ seules ne suffisent pas|
|Code exécuté|Programmes/imports/dépendances du mainteneur non modifiables par runtime, y compris parents/liens et répertoire courant|Dépôt partagé modifiable observé R11 ; publication future nécessaire|
|Credentials|Aucun chemin ou secret maintenance/SQL owner injecté dans worker ; pas de lecture par FS, environnement, logs, mémoire ou IPC|Même worker préparé sait encore choisir runtime/inspecteur ; B1 non corrigé|
|Services/tâches|Définitions, droits de configuration et canaux de lancement fermés au runtime|Tâches non vérifiées, services seulement partiellement inventoriés|
|Maintenance non élevée|FC éventuel sur coffre seulement, pas compte administrateur ni remplacement d'un acteur bootstrap|Intervention exceptionnelle élevée à approuver séparément si nécessaire|

Un compte distinct est un prérequis, pas une protection contre un runtime disposant d'un vrai pouvoir administratif sur l'hôte. Ne pas réduire les groupes de gauth, arrêter MAIN/TEST ou limiter leurs comptes historiques pour contourner ce problème. Si l'exclusion de tous les processus gauth, y compris élevés, est requise, le coffre local administrable par cet acteur ne suffit pas : nouvel arbitrage de frontière, pas un PASS de création de compte.

Journalisation future : seulement métadonnées non secrètes d'opération, SID/état/groupes, codes de résultat et contrôles. Ne pas journaliser les paramètres sensibles, SecureString, objets PSCredential ou payloads privés. Ne pas désactiver une politique d'audit obligatoire pour cacher un secret ; si la chaîne de collecte ne peut garantir l'absence d'exposition, STOP avant saisie.

## 7. Préflight futur P01–P10 — NON EXÉCUTÉ

Ces contrôles sont à reprendre après autorisation d'une phase A. Aucun fait nouveau sur la machine n'est déclaré dans ce tableau.

|ID|Méthode de vérification future|Droits nécessaires|Résultat attendu / PASS|FAIL ou BLOCKED et conséquence|
|---|---|---|---|---|
|P01 Windows|Métadonnées OS/édition/build, architecture du shell, disponibilité des cmdlets C01|Lecture ; pas installation|OS et outils identifiés compatibles avec procédure|Inconnu/module absent ou shell incompatible : BLOCKED ; adapter/revoir le plan, pas installer/bypass|
|P02 Opérateur|whoami /user /groups /priv, autorisation nominative et contexte approuvé|Lecture du jeton ; création ultérieure nécessite droits administratifs autorisés|Opérateur et privilèges nécessaires clairement établis, sans runtime dans ce contexte|Absence de droits/autorisation : BLOCKED avant création ; aucune élévation automatique|
|P03 Collision nom|Get-LocalUser complet avec ErrorAction Stop, comparaison du nom local sans sensibilité à la casse|Lecture SAM locale disponible|Nom ant143b_maint absent ; sinon branche P04|Erreur d'inventaire : BLOCKED. Collision : STOP, pas sélection/écrasement implicite|
|P04 Compte équivalent|SID, état, groupes, origine/usage, services/tâches et propriétaires/ACE connus du compte existant|Consultation disponible/attestation bornée|Réutilisation expressément arbitrée après preuve d'absence de dépendance historique ; ou choix de création neuve|Ne jamais supprimer/modifier un compte préexistant sur simple nom ; inconnus = BLOCKED|
|P05 MAIN/TEST|Références approuvées de comptes/lanceurs/services/tâches et manifeste de non-intervention|Lecture non secrète ; aucun accès données de partie|Compte et opérations prévus indépendants des ressources historiques|Dépendance ou inventaire insuffisant : STOP, pas changement MAIN/TEST|
|P06 Politique création|net accounts consultatif, politique résultante/locale de comptes accessible, attestation opérateur si nécessaire|Consultation ; éventuel besoin supérieur à autoriser séparément|Politique applicable connue, compte local autorisé et secret futur compatible|Politique inconnue ou GPO incompatible : BLOCKED, pas modification globale|
|P07 Sessions/privilèges|Droits Allow/Deny et groupes pour local/RDP/network/batch/service ; politique résultante|Consultation autorisée de politique ; aucun export privé improvisé|Mode local futur compatible et absence de droits sensibles/non nécessaires établie|Non disponible : BLOCKED activation/logon ; ne pas tester une connexion pour deviner|
|P08 Coffre et sources ACL|Comparer R14, permissions nécessaires et READ_CONTROL des seules sources prévues ; pas de création|Métadonnées NTFS seulement|Plan de grants borné, maintenance distincte et absence de besoin d'admin permanent|Coffre absent ne bloque pas la seule création désactivée si ce périmètre est explicitement accepté ; bloque toute affirmation de sauvegarde opérationnelle|
|P09 Credentials|Revue du canal de saisie privée, politique de conservation/audit et absence de propagation vers runtime|Aucun accès à un secret existant ; conception/revue|Saisie future locale sûre, pas de valeur dans code/env/logs/argv, authentification distincte|Canal non maîtrisé : STOP avant saisie/compte ; aucun secret de substitution|
|P10 Rollback|Manifeste des objets nouveaux, baseline des noms/groupes, destination de preuve approuvée, compte initialement désactivé|Métadonnées, pas d'export de contenu sensible|Retrait borné/désactivation possible sous autorisation ; SID et dépendances traçables|Baseline ou stockage de preuve non maîtrisé : BLOCKED, pas fichier temporaire ou coffre créé implicitement|

Les lacunes sur runtime réel, tâches et droits effectifs doivent rester visibles. Le seul compte désactivé peut être un livrable intermédiaire autorisé, mais ni activation ni utilisation ne doivent s'enchaîner automatiquement. Une autorisation éventuelle de ce palier doit accepter explicitement ses préconditions et limites ; R16 ne la fournit pas.

## 8. Commandes préparées — toutes NON EXÉCUTÉES

Blocs `text`, non scripts à lancer ; aucun fichier .ps1/.cmd créé. Placeholders à résoudre avant une future approbation. Les seules constantes de SID ci-dessous désignent des groupes Windows bien connus ; aucun SID de compte futur inventé. Les erreurs doivent remonter avec ErrorAction Stop, pas être interprétées comme absence d'objet.

### C01 — OS, shell et outils

```text
Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' `
  -Name EditionID,DisplayVersion,CurrentBuild -ErrorAction Stop |
  Select-Object EditionID,DisplayVersion,CurrentBuild
[pscustomobject]@{ PSVersion=$PSVersionTable.PSVersion; PSEdition=$PSVersionTable.PSEdition }
[Environment]::Is64BitProcess
Get-Command Get-LocalUser,New-LocalUser,Get-LocalGroupMember -ErrorAction Stop |
  Select-Object Name,Source
```

Objet/effet : lecture de métadonnées OS et outils, aucune commande téléchargée. Privilèges : lecture disponible ; édition/valeur manquante peut demander une variante consultative revue. LocalAccounts n'est pas disponible dans un shell 32 bits sur un système 64 bits selon documentation ; ne pas présumer que toute édition offre l'éditeur de politique local. Risque : lecture trop large évitée par noms précis. Vérification P01 ; STOP en cas de visibilité insuffisante. Rollback sans objet.

### C02 — Identité opérateur et comptes

```text
whoami /user
whoami /groups
whoami /priv
$antMaintName = 'ant143b_maint'
$antLocalAccounts = @(Get-LocalUser -ErrorAction Stop)
$antMatchingAccounts = @($antLocalAccounts | Where-Object { $_.Name -ieq $antMaintName })
$antMatchingAccounts | Select-Object Name,Enabled,SID,PrincipalSource
if ($antMatchingAccounts.Count -ne 0) { throw 'STOP_COMPTE_PREEXISTANT_A_ARBITRER' }
```

Objet : P02–P04, lecture SAM et jeton. Résultat : absence explicite, pas inférence à partir d'un lookup ayant échoué. Si compte équivalent existe, le présent chemin de **création** s'arrête. Une sélection/réutilisation exige une décision différente et audit des dépendances ; aucune commande de changement d'état/suppression pour ce compte. État actuel des noms à revalider, inventaire R15 non suffisant. Rollback sans objet.

### C03 — Politique de création et sessions

```text
net.exe accounts
```

Lecture de la politique de comptes visible, sans option modificatrice. Ne prouve pas la totalité de la politique résultante/GPO ni les droits de logon d'un SID. Si consultation locale de stratégie disponible : examiner **en lecture seule**, via console de politique approuvée, User Rights Assignment et les réglages d'authentification applicables. Ni lancement de console élevée ni demande d'élévation dans R16 ; si nécessaire plus tard, autorisation distincte.

Contrôles exacts de droits : SeInteractiveLogonRight/SeDenyInteractiveLogonRight ; SeRemoteInteractiveLogonRight/son deny ; SeNetworkLogonRight/son deny ; SeBatchLogonRight/son deny ; SeServiceLogonRight/son deny ; privilèges sensibles section 5. Inclure les groupes et politiques résultantes : le nom du nouveau compte seul ne suffit pas. Les denies correspondants et GPO doivent être pris en compte avant de promettre le logon.

Si l'outil de politique manque ou l'accès est refusé : attestation opérateur dans un lot approuvé, sinon BLOCKED. Aucun `secedit /configure`, `gpupdate`, changement de droit, export global vers un temporaire, installation de console ou script LSA modificatif proposé dans cette création minimale. Rollback sans objet pour la consultation.

### C04 — Création neuve, désactivée, avec confirmation

**Préconditions :** autorisation de phase B portant sur ce nom, opérateur explicitement habilité, contrôle P01–P10 suffisant pour le palier approuvé, absence revalidée immédiatement, canal de saisie privée maîtrisé. Ne pas demander le secret avant ces préconditions. Pas d'élévation demandée par l'agent dans R16.

```text
$antMaintName = 'ant143b_maint'
$antAccountsBeforeCreate = @(Get-LocalUser -ErrorAction Stop)
if (@($antAccountsBeforeCreate | Where-Object { $_.Name -ieq $antMaintName }).Count -gt 0) {
  throw 'STOP_COMPTE_PREEXISTANT'
}
$antMaintSecret = Read-Host 'Saisie locale privee du mot de passe Windows maintenance' -AsSecureString
try {
  $antCreatedMaint = New-LocalUser -Name $antMaintName -Password $antMaintSecret `
    -Disabled -Description 'A.N.T. 143B maintenance dediee, usage sur autorisation' `
    -Confirm -ErrorAction Stop
  $antCreatedMaint | Select-Object Name,Enabled,SID,PrincipalSource
}
finally {
  if ($null -ne $antMaintSecret) { $antMaintSecret.Dispose() }
  Remove-Variable -Name antMaintSecret -ErrorAction SilentlyContinue
}
```

Effet autorisable : un compte local nouveau avec secret Windows et état disabled, aucun grant SQL/NTFS ni groupe ajouté par cette procédure. Le cmdlet remet le SecureString au mécanisme local de création ; aucune chaîne claire ni mot de passe n'est passé à un exécutable externe. Ne pas déboguer/afficher l'objet secret, ses propriétés ou l'ensemble des variables ; pas de transcription de la saisie. Dispose/retrait de variable ne prouvent pas l'effacement physique de toute copie mémoire ou du secret stocké par Windows.

L'opérateur peut refuser la confirmation. Ce refus arrête l'opération, sans retry ni outil alternatif. Une collision entre vérification et New-LocalUser doit faire échouer la création : aucune reprise sur l'objet existant. Si résultat ambigu ou erreur après création possible : ne pas recommencer, relire seulement les métadonnées et demander arbitrage avant activation/suppression. Rollback autorisable : section 11, pas suppression automatique.

### C05 — Contrôles immédiats après création

```text
$antMaintObserved = Get-LocalUser -Name 'ant143b_maint' -ErrorAction Stop
$antMaintObserved | Select-Object Name,Enabled,SID,PrincipalSource
Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction Stop |
  Select-Object Name,SID,ObjectClass
Get-LocalGroupMember -SID 'S-1-5-32-545' -ErrorAction Stop |
  Select-Object Name,SID,ObjectClass
```

Résultat attendu : SID nouveau distinct des principaux runtime/opérateur connus, Enabled=false, PrincipalSource local ; pas Administrators. Examiner **tous les groupes locaux pertinents**, pas seulement ces deux listes :

```text
$antGroupsToInspect = @(Get-LocalGroup -ErrorAction Stop)
foreach ($antGroupToInspect in $antGroupsToInspect) {
  $antGroupMembers = @(Get-LocalGroupMember -Group $antGroupToInspect -ErrorAction Stop)
  $antDirectMatch = @($antGroupMembers | Where-Object {
    [string]$_.SID -eq [string]$antMaintObserved.SID
  })
  if ($antDirectMatch.Count -gt 0) {
    [pscustomobject]@{ GroupName=$antGroupToInspect.Name; GroupSID=$antGroupToInspect.SID }
  }
}
```

Lecture seule ; une erreur sur groupe/membre non résolu fait BLOCKED, pas un saut silencieux. Ces memberships directs ne prouvent pas seuls l'absence de droits via groupes implicites, domaine/GPO ou autres mécanismes. Compléter par politique résultante et, **après activation/logon séparément autorisés**, par le token réel de cette session :

```text
whoami /user
whoami /groups
whoami /priv
```

Ne pas lancer ces commandes sous gauth et les présenter comme token maintenance. Le compte disabled ne peut pas fournir ce test de session ; il reste NOT TESTED jusqu'à l'autorisation correspondante. Pas de -IncludeUserName ou ouverture de token privilégiée pour remplacer cette preuve.

### C06 — Groupes et restrictions : aucun changement implicite

La procédure C04 ne contient ni Add-LocalGroupMember, ni Remove-LocalGroupMember, ni modification de politique. Si l'absence de Users ou d'un droit logon empêche l'usage retenu, STOP et soumettre un delta exact pour le **seul nouveau SID** ; ne pas accorder Administrators ou SeBackupPrivilege comme solution rapide.

Toute restriction de connexion, protection d'un profil, grant NTFS sur code/coffre ou filtrage réseau constitue un lot supplémentaire. Aucun modèle de commande globale de politique n'est fourni pour faire croire que ces opérations font partie de la seule création du compte. Les comptes et memberships MAIN/TEST ne sont jamais ajustés.

### C07 — Activation et usage : hors création minimale

Pas de commande d'activation automatique dans le chemin nominal. Une autorisation ultérieure d'activation/logon doit préciser mode, SID, durée d'utilisation et processus local bénin permis. Aucune sauvegarde, connexion SQL, migration ou création de coffre ne découle de cette activation.

Les services/tâches restent non configurés. Aucun runas /savecred, credential de service en argument, Start-Process -Credential ou broker n'est exécuté/préparé comme raccourci pour valider un compte encore désactivé. La conception d'environnement fermé et de lancement de R12/R14 garde ses propres prérequis.

## 9. Plan d'exécution progressif futur

|Phase|Préconditions et opérations|PASS / preuve admissible|FAIL / BLOCKED / STOP|Rollback propre|
|---|---|---|---|---|
|A Préflight|Autoriser lectures P01–P10 sans autre mutation ; désigner opérateur et périmètre|OS/outils, noms, politique, dépendances et canal de saisie connus ; preuve expurgée|Refus/inconnu critique = BLOCKED ; contradiction = STOP ; ne pas passer B automatiquement|Aucune mutation ; conserver les seules métadonnées autorisées|
|B Création ou sélection|Nouvelle autorisation précise ; création C04 avec confirmation, disabled ; sélection éventuelle seulement sur arbitrage explicite préalable|Nouveau SID/state disabled identifié ; origine et commande/autorisation tracées, aucun secret publié|Compte préexistant non arbitré, secret non sûr, refus ou résultat ambigu = STOP|Pas d'action sur compte existant. Pour compte créé et prouvé : conserver disabled jusqu'à décision, pas supprimer automatiquement|
|C Identité et groupes|Autoriser contrôles C05/politique, aucun logon nécessaire au premier palier|SID distinct, groupes conformes ; aucun grant non nécessaire observé dans périmètre maîtrisé|Membership/droit imprévu = FAIL ou BLOCKED si analyse incomplète ; STOP avant usage|Retrait d'un éventuel ajout uniquement s'il était approuvé, tracé et vise le nouveau SID ; aucune correction de groupe historique|
|D Restrictions de connexion|Politique connue ; tout changement/logon/activation nécessite sa propre autorisation|Mode retenu démontré ; pas de service/RDP/batch implicite ni privilège d'admin ; tests de session sous vrai SID si autorisés|Compte disabled ne vaut pas preuve de droits logon ; politique inconnue = BLOCKED ; STOP avant contournement|Nouvelle désactivation éventuelle seulement sur autorisation ; restaurer les seuls droits nouvellement accordés après revue|
|E Frontière attendue|Runtime concerné et code de maintenance identifiés ; accès indirects/politiques examinés ; tests autorisés dans leurs dépendances|Preuves de séparation de compte et des contrôles déjà réalisables ; manques explicitement NOT TESTED|Runtime privilégié, tasks inconnues, fichiers writable partagés = BLOCKED pour isolation effective ; ne pas déclarer B1 levé|Conserver compte inactif si besoin ; aucune modification de MAIN/TEST ou du runtime actuel|
|F Coffre ACL|Autorisation **distincte** de R14 après prérequis, owner/SDDL/outil revus ; destination protégée dès création|Future phase seulement : coffre et tests négatifs effectifs|Non autorisé dans R16, ni automatique après B–E ; STOP avant toute création/sauvegarde|Plan R14 limité aux ressources neuves ; jamais rollback global C:\ANT|

Fin de chaque phase : rapport et validation explicite avant la suivante. Un « compte créé désactivé » peut être un PASS limité de B ; il ne constitue pas PASS de D/E/F ni résolution de B1.

## 10. Tests futurs T01–T12 — tous NOT TESTED dans R16

Classes : **I** métadonnées immédiatement après création ; **S** nécessite activation/logon sous identité distincte autorisé ; **C** nécessite coffre/aire factice équivalente ; **R** nécessite runtime dédié ou preuve de son identité réelle ; **X** autre intervention/inventaire autorisé. Aucun vrai secret n'est lu pour faire un test négatif.

|Test / classe|Préconditions, identité et action future|PASS / preuve admissible|FAIL / BLOCKED et nettoyage|
|---|---|---|---|
|T01 SID distinct — I|Opérateur compare SID retourné, baseline et principaux connus|SID local nouveau, distinct de runtime/maintenance préexistante et opérateur ; metadata expurgée|Collision/réutilisation = FAIL ; runtime inconnu = PARTIEL pour cette comparaison ; aucune suppression automatique|
|T02 Groupes minimaux — I/S/X|Opérateur lit memberships/politique ; session maintenance future relève son token|Aucun groupe/privilège sensible non nécessaire ; état disabled initial conforme ; distinguer absent et désactivé|Lecture partielle = BLOCKED ; appartenance admin = FAIL ; pas de retrait non autorisé|
|T03 Identité/credentials non détenus par workers — R/S/X|Runtime réel connu, sondes factices et revue des environnements/IPC, pas de vrai mot de passe|SID/runtime et maintenance distincts, pas d'impersonation ou injection privilégiée, accès factice refusé|Compte distinct seul insuffisant ; fuite/identité commune = FAIL ; supprimer seulement fausses variables/sondes approuvées|
|T04 Configurations non modifiables — R/C|Runtime tente write/replace sur copies factices protégées du code/config et via parent|Refus réel, owner/SDDL/hash inchangés ; code/imports de maintenance protégés|Writable ou lien vers dépôt = FAIL ; pas de modification d'un vrai fichier historique pour tester|
|T05 Indépendance environnement — S/R|Lanceur maintenance futur testé avec fausses variables runtime hostiles|Identité/config propres, rejet paramètres privilégiés non autorisés et aucun fallback ; pas de connexion|Héritage/bootstrap détournable = FAIL ; lanceur non disponible = NOT TESTED ; fermer ses seuls essais|
|T06 Capacité sauvegarde ACL — S/C/X|Maintenance et coffre autorisés, sources factices allowlist avec READ_CONTROL|Lecture des seuls descripteurs, création neuve destination, contrôle positif/hash ; aucun contenu source lu|Coffre absent ou source non lisible = BLOCKED/PARTIEL ; ne pas élever le compte pour réussir ; retrait des seules sondes approuvé|
|T07 Ressources protégées — R/C|Runtime tente création/write/delete/rename/replace sur aire factice équivalente|Refus sous vrai SID, parent et enfant couverts ; hash/FileId inchangés|Accès ou contrôle indirect = FAIL ; runtime non identifié = BLOCKED ; conserver reproduction|
|T08 DACL — R/C|Runtime demande WRITE_DAC sur sonde protégée|Refus, DACL intacte ; pas simple inspection déclarative|Réussite = FAIL ; remise en état de la seule sonde par acteur autorisé, pas globale|
|T09 Propriété — R/C|Runtime demande WRITE_OWNER sur sonde ; privilèges relevés|Refus, owner intact, pas de prise de propriété possible par un privilège ignoré|Privilège exploitable ou owner runtime = FAIL ; aucune tentative sur secret/PGDATA|
|T10 Services/tâches — X/R|Inventaire complet dans périmètre, ACL de lancement/code ; sondes bornées si autorisées|Pas de canal privilégié réintroduisant maintenance dans runtime ; identité et code exacts|Inventaire refusé reste BLOCKED, pas « aucun service » ; aucun démarrage/arrêt historique|
|T11 MAIN/TEST — I/X|Opérateur compare les seules références autorisées et observe continuité dans son périmètre sans données privées|Aucune mutation historique, compte nouveau sans dépendance ; fonctionnement seulement si observation autorisée effective|Hash seul ne prouve pas parcours complet ; manque d'observation NON VÉRIFIÉ ; interruption = STOP, pas réparation/redémarrage implicite|
|T12 Confidentialité des preuves — I/S/X|Revue des commandes et du pipeline, sondes sans credentials ; examen expurgé des traces produites autorisées|Aucune valeur sensible/objet secret/argv credential dans rapport et sorties ; preuve de chaîne de collecte maîtrisée|Fuite = FAIL/STOP et traitement approuvé, pas réimpression du secret ; absence de fuite globale sur logs non consultés ne peut être affirmée|

Immédiat après création : T01, partie déclarative de T02, conformité de création et portée documentaire de T11/T12. Les parties de token réel attendent S ; les tests de coffre attendent C ; les refus runtime attendent R ; les tâches/politiques et vrais workflows attendent X. **Aucun PASS d'isolation globale sur la seule réussite des tests de type I.**

## 11. Rollback futur — autorisation distincte obligatoire

### Conditions avant toute action

Vérifier que le compte est exactement celui **créé par le lot approuvé**, via SID et manifeste, pas son nom seul. Un compte préexistant sélectionné ne sera ni désactivé ni supprimé par le rollback de création.

Inventorier les dépendances autorisées : sessions/processus, services/tâches, droits de logon et groupes ajoutés, profils et fichiers/propriétaires/ACE des ressources dédiées, manifestes et sauvegardes qui référencent le SID. Pas de scan récursif non borné ou d'accès aux données MAIN/TEST. Si une dépendance reste inconnue, si les tâches ne sont pas visibles ou si un fichier protégé/sauvegarde dépend encore du compte : **BLOCKED pour suppression**.

Préserver l'accès de récupération aux futures sauvegardes via SYSTEM/administration de confiance conformément à R14 ; ne pas simplement supprimer le propriétaire de fichiers. Une modification de leur owner/ACL pour permettre un retrait nécessiterait une autorisation propre, pas incluse au retrait du compte.

### Désactivation éventuelle, pas fin automatique des sessions

Commande future seulement sur SID nouvellement créé vérifié et après consentement :

```text
$antExpectedCreatedSid = '<SID_EXACT_DU_COMPTE_CREE_DANS_LE_MANIFESTE_APPROUVE>'
$antRollbackUser = Get-LocalUser -SID $antExpectedCreatedSid -ErrorAction Stop
if ($antRollbackUser.Name -ine 'ant143b_maint') { throw 'STOP_IDENTITE_INCOHERENTE' }
Disable-LocalUser -SID $antExpectedCreatedSid -Confirm -ErrorAction Stop
```

Désactiver ne termine pas les processus/sessions déjà authentifiés. Leur fermeture éventuelle exige autorisation et correspondance SID/PID/date de création ; jamais kill global par nom ou logoff d'une session historique. Si le compte est encore désactivé depuis création, ne pas changer son état inutilement.

### Suppression, dernier recours approuvé

```text
# SEULEMENT apres autorisation explicite, dependances levees et preuves preservees :
Remove-LocalUser -SID '<SID_NOUVEAU_VERIFIE_SANS_DEPENDANCE>' -Confirm -ErrorAction Stop
```

La suppression est irréversible pour l'identité : recréer le même nom donne un autre SID et ne restaure pas les ACL. Préférer conserver un compte désactivé tant que le diagnostic ou la conservation des sauvegardes l'exige. Pas de suppression automatique de profil, dossier, credential, tâche ou ACL ; ces objets appartiennent à d'autres lots approuvés.

Revenir sur une membership ou un droit ajouté n'est permis que s'il est explicitement tracé comme nouveau et fait l'objet d'une autorisation de rollback exacte. Aucun changement des comptes/groupes MAIN/TEST, aucune réinitialisation de mot de passe préexistant, aucune restauration globale de politique Windows ou ACL du dépôt.

## 12. Matrice des autorisations

|Opération|R16|Autorisation future nécessaire / limite|
|---|---|---|
|Lecture des six rapports et rédaction/relecture de ce seul rapport|AUTORISÉ|Aucune action système d'inventaire ajoutée|
|Préparer exemples de commandes et procédures|AUTORISÉ, NON EXÉCUTÉ|Revue et approbation de commandes finales requises avant usage|
|Préflight Windows P01–P10 réel|NON AUTORISÉ dans R16|Phase A consultative future ; privilèges supplémentaires seulement sur consentement distinct|
|Créer/sélectionner un compte|INTERDIT dans R16|Phase B spécifique ; sélection d'un compte préexistant nécessite arbitrage séparé de la création|
|Activer/désactiver/supprimer compte|INTERDIT dans R16|Consentement propre, SID et dépendances vérifiés ; pas action automatique|
|Modifier les groupes/droits logon|INTERDIT dans R16|Delta exact sur seul nouveau SID approuvé ; pas groupes/politique globale historiques|
|Manipuler un secret Windows|INTERDIT dans R16|Saisie sécurisée future au moment de création autorisée ; aucune valeur fournie dans le plan|
|Manipuler credentials SQL ou secrets existants|INTERDIT dans R16|Lot dédié ultérieur ; pas nécessaire à la création Windows|
|Créer coffre / modifier NTFS/owner|INTERDIT dans R16|Phase F / R14 distincte ; DACL initiale sécurisée et SID connus|
|Sauvegarder des ACL|INTERDIT dans R16|Reprise R13 après destination existante conforme et préflight validé|
|Tests sous identité distincte|INTERDIT dans R16|Activation/logon et sondes exactes approuvés séparément ; pas d'essai pour deviner les droits|
|Configurer services/tâches|INTERDIT dans R16|Non retenu par défaut ; décision spécifique si besoin démontré|
|Accéder à PostgreSQL / migrations / privilèges SQL|INTERDIT dans R16|Autorisation PostgreSQL indépendante ; aucune implication depuis Windows|
|Modifier MAIN/TEST / scheduler / code applicatif / dépendances|INTERDIT dans R16|Hors présent lot, aucune autorisation déduite de sa validation|

## 13. Risques résiduels

- Le compte maintenance ne fournit pas une frontière contre un runtime administrateur ou contrôlant son code, sa session, un broker ou ses credentials. Le runtime réel reste non vérifié dans les preuves existantes.
- Édition/politique Windows, mode de session et droits effectifs du compte futur sont inconnus. Leur absence de preuve bloque les phases correspondantes, pas un motif pour accorder des privilèges génériques.
- L'accès via Users/Authenticated Users, owners, parents, liens et dépendances peut annuler l'isolation sans appartenance Administrators.
- Des tâches non inventoriées ou une utilisation parallèle du compte pourraient empêcher le rollback ; désactivation seule ne coupe pas une session active.
- Une méthode de saisie sûre ne garantit pas que l'ensemble du pipeline de logs/mémoire soit exempt de fuite ; aucun log privé ou secret n'est ouvert dans R16 pour tenter de le prouver.
- Un SID de compte supprimé n'est pas récupérable en recréant son nom ; la procédure est réversible au sens de désactivation/retrait contrôlé des nouvelles ressources, pas d'annulation parfaite après suppression.

## 14. Dépendances encore bloquantes et prochaine demande

L'identité maintenance est proposée, pas existante vérifiée. Le coffre, les sauvegardes, le code publié protégé et les tests négatifs restent absents/non démontrés dans les sources. La préparation du worker commun runtime/inspecteur n'est pas corrigée ; aucun travail B2/B3/B4 entrepris.

Prochaine demande minimale recommandée : **phase A uniquement**, préflight Windows consultatif P01–P10 dans les droits disponibles, avec collecte expurgée et limites explicites. Aucune demande d'élévation n'est faite maintenant. Si une autorisation de création est ensuite demandée, présenter le compte exact ant143b_maint, état initial disabled, méthode de saisie privée, confirmation explicite, preuve d'absence de collision et contrôle/rollback bornés.

La résolution du manque d'identité runtime dédiée et la préparation du coffre font l'objet de décisions distinctes. Ne pas inverser ces dépendances en annonçant B1 résolu après la seule création de maintenance, ni reprendre R13 ou la phase 2 automatiquement.

## 15. Bilan d'isolation R16

Seul fichier créé : `docs/audits/PLAN-COMPTE-MAINTENANCE-143B-R16.md`. Les sources documentaires sont conservées. Aucun compte créé/sélectionné/activé/désactivé/supprimé, groupe ou droit modifié, ACL/owner appliqué, coffre ou sauvegarde créé, secret lu/généré/saisi/déplacé/renouvelé. Aucun processus sous autre identité ou élevé, aucune demande d'élévation, aucun service/tâche changé ou démarré ; aucun PostgreSQL, migration, code applicatif, dépendance ou scheduler touché.

Aucun préflight système ni test préparé exécuté après lecture du cahier. Aucune nouvelle empreinte de ressource historique ou attestation de port/disponibilité n'est revendiquée. MAIN/TEST, leurs comptes/services, configurations, permissions, données et sauvegardes n'ont pas été modifiés ou consultés pour tester la procédure.

## 16. Verdict et STOP

**READY FOR AUTHORIZATION — procédure documentaire R16 prête à examen uniquement.** Aucun PASS technique sur la création, l'authentification, les ACL, les tests ou le coffre ; aucune autorisation d'exécution implicite. Les prérequis non établis restent des portes de STOP futures, pas des résultats inventés.

**B1 : BLOCKED. Déploiement persistant multiprocessus : NO-GO.** STOP après le rapport ; ne pas créer le compte, appliquer les commandes, reprendre R13, engager la phase 2/B2/B3/B4 ou 143.C. Attendre une nouvelle validation explicite.
