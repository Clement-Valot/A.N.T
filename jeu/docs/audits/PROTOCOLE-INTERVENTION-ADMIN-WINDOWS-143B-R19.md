# 143.B-R19 — Protocole d'intervention administrateur Windows

10 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT. Toutes les consultations préparées ci-dessous sont NON EXÉCUTÉES dans R19.**

## 1. Synthèse exécutive

**READY FOR ADMIN READ-ONLY AUTHORIZATION** : protocole prêt à être soumis pour une future intervention de consultation, pas autorisation d'élévation ou constat de réussite des contrôles. Le verdict opérationnel de R18-A demeure **BLOCKED — NO-GO pour R18-B**.

L'élévation ne résout pas automatiquement P05–P10. P02 exige un opérateur effectivement habilité ; les échecs CIM de P05 sont des accès refusés dont la cause précise reste indéterminée. P06/P07 requièrent des preuves de politique non obtenues ; Windows Home ne permet pas de présumer la disponibilité d'un éditeur de stratégie. P08/P09 dépendent aussi d'identités et de tests futurs ; P10 d'une chaîne de preuve et d'un inventaire des dépendances.

Le futur lot R20 proposé n'effectuerait que des consultations autorisées, avec sorties sélectionnées. Il pourrait laisser des contrôles PARTIEL/BLOCKED. Aucune création de compte, coffre, ACL, secret ou opération PostgreSQL n'en découle. **B1 BLOCKED ; déploiement persistant multiprocessus NO-GO ; 143.C non engagé.**

## 2. Décision 143B-R19 et limites

Autorisation utilisateur : création du présent rapport seulement, sans exécution privilégiée, demande UAC ou modification d'environnement. Ne pas exécuter les commandes préparées, y compris pour en tester la syntaxe. Les rapports historiques ne sont pas modifiés. Aucune contradiction LOCKED identifiée dans la procédure concernée ; les réserves non résolues ne sont pas arbitrées implicitement.

Les statuts de R18-A restent historiques : P01 PASS, P02 BLOCKED, P03 PASS, P04 NON APPLICABLE, P05–P10 PARTIEL. Le compte maintenance était absent lors de R18-A ; son absence actuelle n'est pas recontrôlée dans R19. Aucun nouveau PASS système n'est prononcé.

## 3. Sources consultées et références techniques

Relecture des huit rapports demandés :

|Source|Passages déterminants|
|---|---|
|[R18-A](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md)|§4–6 jeton, résultats exacts et erreurs ; §8–10 prérequis et NO-GO|
|[R17](PREFLIGHT-CREATION-COMPTE-143B-R17.md)|§4 P01–P10 ; §5–7 méthode disabled/secret ; §9–11 rollback et autorisations|
|[R16](PLAN-COMPTE-MAINTENANCE-143B-R16.md)|§5–8 groupes, droits, frontières et consultations ; §11 retour arrière|
|[R15](PREFLIGHT-IDENTITES-NTFS-143B-R15.md)|§4–8 identité, parent, services/tâches ; limites des permissions observées|
|[R14](PLAN-EMPLACEMENT-SECURISE-143B-R14.md)|§5–9 coffre fermé dès création et tests futurs ; pas de création ici|
|[R13](EXECUTION-PHASE1-WINDOWS-143B-R13.md)|Destination sûre manquante ; aucune sauvegarde produite|
|[R12](PLAN-REMEDIATION-WINDOWS-143B-R12.md)|Identités distinctes, publication protégée et autorisations par palier|
|[R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md)|Accès du compte courant, code partagé modifiable, capacités runtime non établies|

Documentation primaire consultée pour préparer les méthodes, sans valider leur exécution locale :

- [TaskService.Connect](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskservice-connect) : connexion locale sous jeton courant si aucun argument d'identité n'est fourni.
- [TaskFolder.GetTasks](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskfolder-gettasks) et [GetFolders](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskfolder-getfolders) : énumération de tâches/dossiers ; API disponible à partir de Windows Vista, donc compatible en principe avec Windows 10.
- [Exemple Microsoft du parcours Schedule.Service](https://devblogs.microsoft.com/scripting/hey-scripting-guy-how-can-i-run-a-script-when-my-computer-is-idle/) : usage PowerShell de GetTasks(1). Seule sa partie de lecture inspire le bloc ci-dessous ; aucune création de tâche reprise.
- [Droits des services](https://learn.microsoft.com/en-us/windows/win32/services/service-security-and-access-rights) : distinguer QUERY_CONFIG/QUERY_STATUS de CHANGE_CONFIG/START/STOP ; droits dépendant des descripteurs de sécurité, pas du seul nom du compte.
- [Win32_Process.GetOwner](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/getowner-method-in-class-win32-process) : méthode de lecture, code retour 0 requis ; propriétaire ne décrit pas tout le jeton.
- [User Rights Assignment](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/user-rights-assignment) : droits Allow/Deny par mode de connexion et privilèges ; documentation de capacités, pas configuration locale prouvée.

R18-A a confirmé Windows 10 Home/Core 22H2, build19045, PowerShell Desktop 5.1 64 bits et LocalAccounts. CIM/services/tâches sont des composants présents mais leur consultation a échoué. **Aucun test de disponibilité nouveau dans R19.** La compatibilité documentaire de COM n'assure ni son activation possible ni les droits effectifs. secpol.msc/gpedit.msc ne sont pas présumés présents sur Home ; aucune installation ou variante non validée ne leur est substituée.

## 4. Analyse individuelle de P02 et P05–P10

|Contrôle et résultat R18-A|Commandes/preuves antérieures et erreurs|Manque et cause confirmée / hypothétique|Méthode future, identité et besoin réel|Réussite / preuve attendue ; STOP|
|---|---|---|---|---|
|P02 BLOCKED|whoami /user /groups /priv ; IsInRole=false ; Get-LocalGroupMember Administrators|Medium, Administrators deny-only ; appartenance oui, contexte habilité non établi. Cause du blocage du contexte confirmée|C01 sous opérateur explicitement désigné et contexte administratif autorisé. Nécessaire pour valider **cet opérateur** ; aucune mutation pour éprouver le droit|SID/machine conformes à l'autorisation, jeton élevé et admin actif, droits de lecture réellement accordés. Mauvais acteur, jeton filtré ou élévation non autorisée : STOP|
|P05 PARTIEL|Get-Service :291 visibles ; filtre :postgresql-x64-18 Running. Get-CimInstance Win32_Service et Get-ScheduledTask :0x80041003. rg aucun nom cible dans périmètre ; lanceurs booléens false|Accès refusés confirmés, origine précise inconnue : jeton, namespace, ACL fournisseur ou restrictions outil possibles, non distingués. Pas de preuve qu'admin suffira|C02/C03 : lectures CIM approuvées puis alternatives registry/services et COM ; C04 pour processus identifiés. Commencer avec droits minimaux ; contexte admin seulement s'il est autorisé et nécessaire|Inventaires complets bornés, comptes/SID et références MAIN/TEST identifiés sans arguments. Lecture partielle, tâche cachée inaccessible, PID ambigu ou présence d'une dépendance : pas de PASS, STOP du contrôle|
|P06 PARTIEL|net accounts réussi :min0j/max42j/longueur0/historique0/seuilJamais ; durée/fenêtre30min|Complexité, filtres/contraintes et politique effective non établis. Pas d'erreur de lecture démontrée sur ces éléments : absence de consultation, pas preuve de besoin admin|C05 + attestation de politique par responsable habilité, sans secret ni export. Élévation éventuellement utile, pas solution présumée à l'absence d'outil Home|Source/portée/date des règles applicables et compatibilité de création connues. Interface indisponible ou lecture non exhaustive : PARTIEL/BLOCKED ; aucune modification pour rendre la création possible|
|P07 PARTIEL|Disabled présent dans métadonnées ; revue R17, aucune nouvelle stratégie observée|Droits Allow/Deny effectifs inconnus ; compte absent. Capacités Windows connues, configuration future inexistante|C05 et revue des groupes applicables ; une attestation existante peut être lue sans élévation. Preuve du futur jeton impossible sans identité et session autorisées ultérieurement|Capacité, politique actuelle et projet distingués. Pas de PASS sur session future à partir d'un plan. Ne pas créer/activer pour tester ; manque d'accès politique : STOP du contrôle|
|P08 PARTIEL|Get-Acl C:\ ; Get-Item coffre PathNotFound. OwnerTrustedInstaller, DACL protégée, cinq ACE|Parent partiellement connu ; coffre et SID maintenance absents, runtime réel inconnu ; pas d'essai effectif. Pas un simple manque de droits de l'outil|C06 en lecture avec acteur identifié. Analyse des droits parent/enfant et privilèges ; pas de création. Métadonnées déjà accessibles sans admin|Conclusions bornées sur parent possibles ; coffre sûr et tests négatifs demeurent non prouvés. Reparse/owner/ACE ambigu ou besoin de mutation : STOP|
|P09 PARTIEL|Revue R17 :Read-Host SecureString futur, pas de valeur/stockage dépôt. Aucun secret manipulé|Chaîne humaine de saisie/capture, stockage humain et séparation workers non vérifiés ; cause organisationnelle/architecture, pas erreur privilège|C07 revue de procédure et attestations sans secret, C04 pour propriétaire de workers connus. Distinction runtime/maintenance et contrôle d'accès effectif resteront futurs|Méthode et dépendances attestées, sans demander une valeur ni ouvrir un coffre. Secret nécessaire pour prouver : STOP ; aucune élévation ne remplace la séparation|
|P10 PARTIEL|Revue R17 §9 ; SID retourné obligatoire, suppression séparément autorisée|Inventaire dépendances incomplet, acteur futur et destination de preuve non établis ; aucun compte neuf. Cohérence documentaire oui, faisabilité non prouvée|C08 vérification de cohérence et métadonnées de la destination **déjà approuvée** ; dépend de C02–C04. Pas de suppression ou création témoin|SID/provenance et conservation/dependances vérifiables avant acte futur. Destination absente/inconnue ou dépendance non vérifiable : BLOCKED ; aucun fallback temporaire|

Ces lignes décrivent des exigences de preuve. Aucune observation de R18-A n'est présentée comme nouvelle mesure R19 et aucune élévation n'est tentée pour confirmer une hypothèse.

## 5. Classification des blocages A–E

Catégories : A jeton élevé effectivement requis ; B autre consultation non élevée envisageable ; C identité distincte absente ; D configuration/test futur ; E cause indéterminée. Un contrôle comporte parfois plusieurs sous-blocages : les séparer évite d'attribuer une cause unique artificielle.

|Sous-blocage|Catégorie|Justification et limite|
|---|---|---|
|P02 contexte administratif du futur opérateur|A|R17 demande contexte de création administratif approuvé ; jeton actuel filtré. Ne signifie pas que toutes les lectures sont admin-only|
|P05 échecs CIM et fournisseur ScheduledTasks|E|0x80041003 prouve accès refusé, pas sa cause fine ni résolution par UAC|
|P05 lecture identités par registre/COM et références statiques|B, possibilité à confirmer|Autres interfaces en lecture, droits dépendants de l'objet ; pas promesse de succès ni contournement d'un refus d'autorisation|
|P06 règles non consultées|E|Aucun échec de consultation spécifique n'établit le besoin d'admin ; outils de politique Home non garantis|
|P07 preuve de politique actuellement appliquée|E|Source effective manquante ; documentation Windows seule insuffisante|
|P07 preuve sous future maintenance|C puis D|Compte absent, restrictions/session futures non appliquées|
|P08 parent, ACE et droits déclaratifs|B|Get-Acl avait réussi sans élévation ; lecture supplémentaire peut affiner seulement ce périmètre|
|P08 frontière coffre/runtime et tests négatifs|C puis D|Identités et coffre absents/non établis ; une lecture admin ne produit pas les essais sous runtime|
|P09 méthode documentaire et attestations|B|Revue sans secret ni privilège possible|
|P09 séparation effective et chaîne future|C/D|Dépend d'identités, publication protégée, canal et tests ; pas résolu par jeton admin|
|P10 cohérence du rollback|B|Texte et métadonnées approuvées consultables sans exécuter le retrait|
|P10 provenance d'un SID neuf/dépendances futures|D, et E pour inventaire inaccessible|Compte inexistant ; conservation et inventaire à établir. Pas de compte de test pour boucler le contrôle|

## 6. Identité et privilèges de l'opérateur futur

L'utilisateur devra autoriser nominativement l'acteur et la machine, les blocs précis, le niveau de privilège et la fenêtre de consultation. L'ouverture éventuelle d'une session élevée appartient à une autorisation future, **aucune commande UAC/RunAs n'est fournie ou exécutée ici**. Une session déjà ouverte n'est pas une autorisation.

Avant chaque intervention, C01 vérifie : compte/SID et machine conformes ; appartenance Administrators ; jeton effectif (niveau d'intégrité, groupe non deny-only et IsInRole) ; privilèges listés ; accès effectif obtenu pour chaque objet. Quatre notions restent distinctes : appartenance locale, élévation du jeton, droits sur objet et identité réelle des workers. Aucun changement permanent aux workers pour faciliter les lectures.

Ne pas exécuter comme administrateur un script importé du dépôt partagé modifiable par runtime. Utiliser uniquement les commandes courtes revues et autorisées, dans le terminal humain approuvé, sans chargement de profil/script non fiable. Aucun changement ExecutionPolicy, audit, Defender ou ACL pour les faire fonctionner. Toute erreur non prévue : interrompre le bloc et demander une décision, pas une méthode plus puissante improvisée.

## 7. Consultations préparées — NON EXÉCUTÉES

Conventions : **O** opérateur identifié ; **Oa** même opérateur dans un contexte élevé explicitement autorisé. Un placeholder de PID, SID ou chemin doit être remplacé par une valeur vérifiée dans l'autorisation, jamais deviné. Sorties brutes conservées seulement en mémoire de la session de lecture lorsque nécessaire, sans dump/redirect/fichier/transcript. Pas de mot de passe, Credential, argument de processus, environnement ou XML complet. Les erreurs publiées se limitent au bloc, code/HRESULT et type, sans ErrorRecord/stack/commande contenant des données imprévues. Si une source peut contenir un secret dans un champ sélectionné, inspection humaine privée et restitution expurgée ; pas de capture automatique brute.

### C00 — garde de disponibilité, sans installer

```text
Get-Command whoami.exe,net.exe,Get-Service,Get-CimInstance,Invoke-CimMethod,Get-Acl,Get-ItemProperty,Get-LocalUser,Get-LocalGroup,Get-LocalGroupMember -ErrorAction Stop |
  Select-Object Name,Source
[pscustomobject]@{ PSVersion=$PSVersionTable.PSVersion.ToString(); Is64Bit=[Environment]::Is64BitProcess }
```

Acteur O, lecture seulement, pas besoin admin intrinsèque. Get-Command vérifie la présence, pas l'exécution. LocalAccounts/PowerShell avaient été observés en R18-A ; les autres méthodes sont natives PS5.1/Windows10 mais leurs fournisseurs/accès restent à vérifier. Absence = BLOCKED sans installation. Ne pas revalider tous les PASS sans motif ; ce garde sert au contexte réellement employé, qui peut différer de R18-A.

### C01 — opérateur et jeton, P02

```text
whoami.exe /user
whoami.exe /groups
whoami.exe /priv
$antR20Identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$antR20Principal = [Security.Principal.WindowsPrincipal]::new($antR20Identity)
[pscustomobject]@{
  Machine=[Environment]::MachineName
  Identity=$antR20Identity.Name
  SID=$antR20Identity.User.Value
  AdministratorActive=$antR20Principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}
Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction Stop | Select-Object Name,SID,ObjectClass
```

O/Oa selon autorisation ; pas de modification, lecture du jeton courant uniquement. whoami peut afficher un principal lié à une adresse personnelle : ne conserver que métadonnées nécessaires, masquer l'adresse. Vérifier les codes de sortie natifs. PASS P02 seulement si identité destinée à l'acte futur approuvée, intégrité élevée et admin actif concordants, accès de lecture obtenus et contexte approprié établi. **Pas de test d'écriture pour valider des droits.** Un jeton élevé ne prouve pas automatiquement le droit sur toute ressource. SID/machine inattendus, Medium/deny-only dans une intervention administrative prévue ou lecture refusée : STOP, pas de relance automatique élevée.

### C02 — services et identités, P05

Chemin principal, O puis Oa seulement si prévu par l'autorisation :

```text
$antR20Services = @(Get-CimInstance -ClassName Win32_Service -ErrorAction Stop)
$antR20Services | Select-Object Name,StartName,State,ProcessId
```

Lecture WMI/SCM, aucune méthode Start/Stop/Change invoquée. Champs exclus : PathName, arguments et credentials. Noms/identités peuvent être personnels ; publier seulement les lignes pertinentes expurgées et les comptes/compteurs nécessaires. Inventorier toutes les identités pour repérer services partageant le compte runtime réellement établi ; ne pas filtrer seulement sur « ANT ». Comparer dépendances des seuls services pertinents :

```text
Get-Service -Name '<SERVICE_IDENTIFIE_ET_APPROUVE>' -ErrorAction Stop |
  Select-Object Name,Status,@{Name='RequiredNames';Expression={@($_.ServicesDependedOn.Name)}},@{Name='DependentNames';Expression={@($_.DependentServices.Name)}}
```

Alternative **préautorisable**, pas une relance après refus utilisateur : lecture des identités configurées sans fournisseur CIM. Valeur ObjectName seulement, aucune lecture d'ImagePath/Parameters :

```text
$antR20VisibleServices = @(Get-Service -ErrorAction Stop)
foreach ($antR20Service in $antR20VisibleServices) {
  $antR20ServiceKey = 'HKLM:\SYSTEM\CurrentControlSet\Services\' + $antR20Service.Name
  $antR20ServiceConfig = Get-ItemProperty -LiteralPath $antR20ServiceKey -Name ObjectName -ErrorAction Stop
  [pscustomobject]@{ Name=$antR20Service.Name; RunAsConfigured=$antR20ServiceConfig.ObjectName; State=[string]$antR20Service.Status }
}
```

Ce bloc demande uniquement la valeur ObjectName ; ne jamais retirer -Name pour charger toute la clé, ni afficher `$antR20ServiceConfig` en entier. La valeur peut être absente pour certaines catégories et provoquer une erreur : ce n'est pas une preuve d'absence d'identité ; noter la catégorie et conserver PARTIEL jusqu'à vérification. Les ACL registre peuvent différer des ACL du SCM. Comparer le nombre et les services couverts, relever les erreurs par nom de service seulement. Ce chemin donne une configuration, pas le propriétaire/token d'un processus. Pas de sc qc brut, qui afficherait un chemin et ses arguments. Aucun accès aux paramètres d'authentification de service ni LSA Secrets.

PASS du sous-inventaire : couverture complète des services du périmètre et identités qualifiées/SID résolus, références partagées examinées et indépendance MAIN/TEST établie. Si Get-Service lui-même n'expose pas tous les objets nécessaires ou si une ligne reste inaccessible : PARTIEL/BLOCKED, pas absence exhaustive. Dépendance au compte envisagé ou identité ambiguë = STOP avant tout futur acte.

### C03 — tâches, P05 ; alternative COM locale

Chemin ScheduledTasks s'il est autorisé et disponible :

```text
Get-ScheduledTask -ErrorAction Stop |
  Select-Object TaskPath,TaskName,@{Name='UserId';Expression={$_.Principal.UserId}},@{Name='GroupId';Expression={$_.Principal.GroupId}},@{Name='LogonType';Expression={$_.Principal.LogonType}},@{Name='RunLevel';Expression={$_.Principal.RunLevel}}
```

Alternative COM, sans credentials ni cible distante :

```text
$antR20Scheduler = New-Object -ComObject 'Schedule.Service' -ErrorAction Stop
$antR20Scheduler.Connect()
function Read-AntR20TaskFolder {
  param($Folder)
  foreach ($antR20Task in $Folder.GetTasks(1)) {
    $antR20TaskPrincipal = $antR20Task.Definition.Principal
    [pscustomobject]@{
      TaskPath=$antR20Task.Path
      UserId=$antR20TaskPrincipal.UserId
      GroupId=$antR20TaskPrincipal.GroupId
      LogonType=$antR20TaskPrincipal.LogonType
      RunLevel=$antR20TaskPrincipal.RunLevel
    }
  }
  foreach ($antR20ChildFolder in $Folder.GetFolders(0)) {
    Read-AntR20TaskFolder -Folder $antR20ChildFolder
  }
}
Read-AntR20TaskFolder -Folder $antR20Scheduler.GetFolder('\')
```

La création d'un objet client COM n'est pas une création de tâche. Connect sans argument utilise le jeton courant et la machine locale. GetTasks(1) inclut les tâches cachées accessibles ; GetFolders(0) parcourt les sous-dossiers. Aucune méthode Run/Register/Delete/Set invoquée ; pas de XML, Actions, Arguments ou mot de passe extrait. Appeler COM ne garantit pas accès à tous les dossiers. Erreur à un niveau, compteur incohérent ou accès refusé : interrompre et déclarer couverture incomplète. Pas de saut silencieux du dossier. Le wrapper n'est pas testé ici ; erreur de liaison/COM = BLOCKED, pas installation ou nouvelle variante improvisée.

Acteur O avec droits de lecture accordés aux tâches ; Oa si autorisé et nécessaire. Les identités peuvent être personnelles : expurger et publier les seules tâches pertinentes, indiquer séparément nombre parcouru et absence/présence de lacunes. Aucun changement de service Scheduler si arrêté. Si le service ne permet pas la lecture, BLOCKED. Éviter schtasks /query /v /fo CSV et export XML complets susceptibles de divulguer des arguments. Aucun test de lancement.

### C04 — identité réelle de workers déjà présents, P05/P09

Seulement après identification d'une liste de PID existants par l'opérateur et autorisation de métadonnées pour ces PID ; aucun démarrage de worker, aucune lecture de CommandLine ou d'environnement :

```text
$antR20Process = Get-CimInstance -ClassName Win32_Process -Filter 'ProcessId = <PID_DECIMAL_VERIFIE>' -ErrorAction Stop
if ($null -eq $antR20Process) { throw 'STOP_PROCESSUS_ABSENT' }
$antR20Owner = Invoke-CimMethod -InputObject $antR20Process -MethodName GetOwner -ErrorAction Stop
if ($antR20Owner.ReturnValue -ne 0) { throw 'STOP_PROPRIETAIRE_NON_ETABLI' }
[pscustomobject]@{
  PID=$antR20Process.ProcessId
  Created=$antR20Process.CreationDate
  Name=$antR20Process.Name
  OwnerDomain=$antR20Owner.Domain
  OwnerUser=$antR20Owner.User
}
```

GetOwner est une consultation malgré le nom Invoke-CimMethod. Examiner code retour et date de création pour limiter confusion/recyclage PID. Propriétaire qualifié à résoudre en SID via traduction Windows sous le même contexte approuvé, sans authentification autre compte :

```text
$antR20OwnerAccount = [Security.Principal.NTAccount]::new($antR20Owner.Domain,$antR20Owner.User)
$antR20OwnerAccount.Translate([Security.Principal.SecurityIdentifier]).Value
```

Pas de preuve que tous les node.exe sont A.N.T., ni qu'un owner donne le niveau d'intégrité, tous groupes, privilèges ou brokers. PID non attesté, méthode refusée, traduction impossible ou processus remplacé : BLOCKED. Pas d'activation de SeDebugPrivilege, ouverture de token arbitraire, dump mémoire, impersonation ou processus sous autre identité. Si davantage de preuves de jeton runtime sont nécessaires, préparer un autre périmètre ; ne pas affirmer B1 résolu.

### C05 — politiques de compte et connexion, P06/P07

Consultations natives sans export :

```text
net.exe accounts
Get-LocalGroup -ErrorAction Stop | Select-Object Name,SID
Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction Stop | Select-Object Name,SID,ObjectClass
Get-LocalGroupMember -SID 'S-1-5-32-545' -ErrorAction Stop | Select-Object Name,SID,ObjectClass
Get-Command Microsoft.PowerShell.LocalAccounts\New-LocalUser -ErrorAction Stop |
  Select-Object Name,@{Name='DisabledAvailable';Expression={$_.Parameters.ContainsKey('Disabled')}}
```

Acteur O, droits de lecture ; Oa seulement dans son périmètre approuvé. Code de sortie de net accounts à vérifier. Pas de New-LocalUser invoqué. Publication limitée aux paramètres de politique et groupes pertinents, pas d'inventaire de secrets. Ces commandes ne lisent pas toute la politique.

Liste exacte à documenter : longueur/complexité, historique, âges et verrouillage, filtres supplémentaires applicables et autorité de création ; puis SeInteractiveLogonRight/SeDenyInteractiveLogonRight, SeRemoteInteractiveLogonRight/SeDenyRemoteInteractiveLogonRight, SeNetworkLogonRight/SeDenyNetworkLogonRight, SeBatchLogonRight/SeDenyBatchLogonRight, SeServiceLogonRight/SeDenyServiceLogonRight. Inclure les groupes/SID qui transmettraient des droits sensibles de sauvegarde, restauration, prise de propriété, debug ou impersonation. Absence d'affichage par net accounts ne vaut pas absence d'une règle.

**Limite Windows Home :** pas de commande native en ligne complète de lecture LSA/complexité validée dans ce dossier sans export ou outil supplémentaire. Ne pas proposer `secedit /export`, gpresult /h, dump SAM/SECURITY, téléchargement d'un éditeur, Add-Type/PInvoke improvisé, ni supposer secpol.msc/gpedit.msc. L'élévation seule ne fournit pas un outil manquant. Aucune syntaxe hypothétique n'est présentée comme exécutable.

Un responsable habilité peut fournir une attestation expurgée et traçable tirée d'un moyen **déjà disponible et approuvé** de consultation effective. Elle doit préciser machine, source, date, portée et règles, sans secret ; si cette source/méthode n'est pas disponible, P06/P07 demeurent PARTIEL/BLOCKED. Concevoir un collecteur LSA de lecture serait un lot documentaire/technique distinct à autoriser, pas une branche implicite de R20. Il n'existe donc pas de promesse que toutes les preuves de politique seront obtenues dans R20.

### C06 — parent et futurs droits du coffre, P08

```text
$antR20RootAcl = Get-Acl -LiteralPath 'C:\' -ErrorAction Stop
[pscustomobject]@{ Owner=$antR20RootAcl.Owner; Protected=$antR20RootAcl.AreAccessRulesProtected }
$antR20RootAcl.Access |
  Select-Object IdentityReference,AccessControlType,FileSystemRights,IsInherited,InheritanceFlags,PropagationFlags
Get-Item -LiteralPath 'C:\' -Force -ErrorAction Stop | Select-Object FullName,Attributes,LinkType
Get-Item -LiteralPath 'C:\ANT-ACL-143B' -Force -ErrorAction Stop | Select-Object FullName,Attributes,LinkType
```

O, READ_CONTROL/métadonnées ; Oa ne rend pas ces ACL équivalentes au futur token runtime. PathNotFound sur coffre = absence, pas PASS sécurité ; AccessDenied = état inconnu. Coffre existant inattendu = STOP, sans lecture de contenus ou adoption. Ne pas modifier parent/owner/ACE et ne pas lancer de création témoin.

Analyse manuelle exacte attendue : allow/deny et ordre, héritage, InheritOnly, groupes actifs/deny-only du **jeton concerné**, owner, privilèges pouvant dépasser les DACL. Distinguer FILE_ADD_SUBDIRECTORY (0x4), DELETE_CHILD (0x40) du parent, DELETE (0x10000) sur un enfant, WRITE_DAC (0x40000) et WRITE_OWNER (0x80000). Une suppression peut être permise par parent ou enfant ; aucune conclusion de sûreté fondée sur le seul ACL enfant. Un grant héritable InheritOnly ne s'applique pas au parent mais peut s'appliquer à un futur enfant non protégé. Mapping des droits génériques et réparse/volume à examiner avant toute création future, sans exploration récursive non autorisée.

L'analyse constitue une preuve déclarative bornée. Pas d'AccessCheck sous SID fictif ni de test sous l'admin substitué au runtime. Future création fermée dès l'origine selon R14, identité distincte et essais négatifs sous vrais jetons restent C/D. Aucune preuve de sécurité du coffre tant qu'il est absent.

### C07 — méthode du secret, P09

**Aucune commande d'accès aux credentials.** Revoir R17 §5–7 sous forme documentaire : zéro valeur littérale, pas argv/env/export, saisie privée humaine future, pas réutilisation runtime/SQL, pas stockage C:\ANT ; vérifier destination humaine déjà approuvée et politique de capture par attestation sans l'ouvrir. C04 peut établir owner runtime, sans lire ses variables ou son profil. L'absence d'un secret dans la procédure ne prouve pas l'impossibilité d'accès runtime au futur canal.

PASS seulement dans un périmètre où méthode humaine, code exécuté protégé, acteurs et stockage sont effectivement maîtrisés ; sinon conserver PARTIEL. Ne demander aucun mot de passe ni test de lecture sur vrai secret pour conclure. Les éventuelles sondes factices restent un autre lot, sans privilège implicite.

### C08 — cohérence et conditions de rollback, P10

Revue R17 §9 et référence au futur dossier d'autorisation : baseline d'absence, SID retourné par création, preuve de provenance, désactivation/suppression séparément autorisées, inventaire services/tâches/processus/owners/ACE, absence de dépendance MAIN/TEST, preuve conservée. Aucun compte à créer pour tester ; pas de commande Remove/Disable.

Métadonnées du **seul répertoire de preuves existant, désigné dans une future autorisation** :

```text
Get-Item -LiteralPath '<DESTINATION_EXISTANTE_APPROUVEE>' -Force -ErrorAction Stop |
  Select-Object FullName,Attributes,LinkType
Get-Acl -LiteralPath '<DESTINATION_EXISTANTE_APPROUVEE>' -ErrorAction Stop |
  Select-Object Owner,AreAccessRulesProtected,Access
```

Placeholder non résolu = BLOCKED, pas fallback temp/repo ni création de coffre. Pas de lecture de fichiers présents. SID de maintenance inexistant : seules cohérence et préconditions sont évaluables. Une future suppression n'est sûre qu'après preuve de création de ce SID et absence de dépendance, pas simple égalité du nom. Supprimer/recréer un nom change le SID et ne restaure pas une identité.

### Matrice d'interprétation commune des commandes

|Blocs|Droits/effet|Preuve et critère|Erreur / risque sensible|
|---|---|---|---|
|C00/C01|Lecture outils/jeton ; contexte O ou Oa autorisé|Identité, niveaux et modules concordants ; pas de droit déduit du seul groupe|Échec = BLOCKED ; adresse personnelle expurgée, aucun jeton d'authentification collecté|
|C02|QUERY_CONFIG/STATUS ou lecture registre, pas CHANGE_CONFIG|Inventaire identité/dépendances suffisamment complet|Inaccessible/partiel = BLOCKED/PARTIEL ; jamais objet registre/PathName complet publié|
|C03|Lecture des dossiers/tâches sous jeton courant|Inclure dossiers et tâches cachées accessibles, consigner toute lacune|Pas de lancement ; principal inattendu/secret possible = restitution humaine expurgée|
|C04|Métadonnées et GetOwner sur PID approuvés|ReturnValue0, PID/date attestés, owner traduit SID ; token encore non prouvé|Refus ou PID recyclé = STOP du bloc ; aucun dump ni debug|
|C05|Lecture paramètres/groupes et attestation de politique|Règles effectives connues, pas valeurs par défaut supposées|Interface absente/incomplète = BLOCKED ; aucun export/install|
|C06|READ_CONTROL/métadonnées, pas demande de droits d'écriture|Analyse déclarative parent exacte ; limites d'accès effectif visibles|Aucune création/suppression/prise de propriété témoin|
|C07/C08|Revue/attestation et métadonnées approuvées|Canal sûr et rollback vérifiable dans leur périmètre|Secret ou mutation nécessaire = STOP ; dépendances futures conservées|

Ces blocs n'exercent pas volontairement de mutation système. Les journaux Windows peuvent enregistrer les consultations : « lecture seule » signifie pas de changement de configuration/objet ciblé, pas absence absolue d'événements d'audit. Aucune commande d'export, compilation de collecteur, test d'accès en écriture, logon ou connexion distante n'est retenue.

## 8. Matrice des identités

|Identité|Usage / privilèges nécessaires|Ressources autorisables / interdites|État connu et dépendances|
|---|---|---|---|
|Opérateur administrateur temporaire|Consultations précises sous contexte approuvé ; pas rôle runtime|Métadonnées nommées seulement ; pas secrets, modifications, SQL ou lancement métier|Personne/SID/contexte à désigner et prouver ; pas automatiquement gauth|
|Compte courant gauth|Consultations R18-A, membre Administrators mais jeton Medium filtré|Droits réellement observés, aucune autorisation générale déduite|SID R18-A connu ; état actuel non remesuré ; identité de l'outil pas preuve runtime|
|Workers runtime actuels|Fonctionnement jeu, aucun pouvoir nouveau|Aucun accès privilégié souhaité ; code/credentials de maintenance interdits dans cible|Owner/token réels non établis ; C04 peut seulement compléter owner sur PID autorisés|
|Futur runtime ant143b_runtime proposé|Compte standard dédié, droits nécessaires au seul runtime|Son code RX et espace propre futur ; pas secrets/code modifiable de maintenance/migration|Non établi dans R18-A ; création/lancement/tests distincts à autoriser|
|Maintenance ant143b_maint envisagée|Standard, disabled à création future ; pas Administrators permanent|Ressources dédiées futures autorisées ; pas accès automatique PGDATA/secrets SQL, MAIN/TEST|Absent à R18-A ; aucun SID neuf ; aucune activation/grant dans R19/R20|
|SQL ant_143b_app/bootstrap R1|Rôles dédiés historiquement provisionnés selon rapports antérieurs|Aucune connexion ni credential dans R19/R20|Statut SQL actuel non vérifié ; identités différentes de Windows|
|SQL runtime/migrator/storage_owner proposés|Runtime limité API ; migrator séparé ; owner NOLOGIN|Schéma dédié futur et contrôles propriété/fencing ; pas de mot de passe owner NOLOGIN|Proposition SQL non appliquée ici ; séparation runtime/propriétaire/migration R5 conservée|

Le compte maintenance distinct ne corrige pas B1 si le runtime peut encore lire les secrets privilégiés, modifier le code exécuté en maintenance, utiliser un broker ou s'élever. L'acteur admin de confiance n'est pas un substitut au jeton runtime dans les tests d'isolation.

## 9. Protection MAIN/TEST et preuves futures

Autorisation future bornée : aucun redémarrage, action de service/tâche, changement de compte, port, environnement, ACL, code ou base. Pas de lecture de données de parties, sauvegardes ou PostgreSQL. Même les consultations des PID/identités historiques doivent être explicitement incluses, sans arguments ni secrets.

Preuves proposées : mêmes empreintes SHA-256 des sept fichiers de garde de R18-A avant/après, depuis une liste exacte ; comparaison des seules identités/configurations de service/tâche accessibles autorisées ; observation des PID/date de création préexistants si autorisée ; registre des commandes consultatives et de leurs résultats ; déclaration d'absence de mutation par l'opérateur. Commande future de garde, non exécutée :

```text
Get-FileHash -LiteralPath 'C:\ANT\scripts\dev-server.ts','C:\ANT\scripts\ant-start-test.ps1','C:\ANT\scripts\ant-start-client.ps1','C:\ANT\scripts\ant-status.ps1','C:\ANT\ANT.bat','C:\ANT\ANT','C:\ANT\docs\technical\POSTGRES-143B-PROPOSITION.json' -Algorithm SHA256 -ErrorAction Stop |
  Select-Object Path,Hash
```

Un hash ne prouve pas continuité métier, absence de mutation volatile ou configuration complète. Sans baseline de métadonnées/ACL, pas d'affirmation de comparaison effective. Limiter les contrôles NTFS aux chemins approuvés, sans backup ACL, secrets ou récursion. Toute différence inattendue est documentée et entraîne STOP avant suite ; aucune « réparation » de MAIN/TEST.

## 10. Protocole futur R20 proposé, non autorisé

1. Obtenir une autorisation distincte : acteur, machine, niveau de privilège, blocs/alternatives, PID/chemins permis, fenêtre, destination de preuve non secrète et conditions de STOP. Aucun droit de création accordé.
2. L'opérateur humain établit lui-même le contexte approuvé selon cette autorisation. R19 ne demande ni ne déclenche UAC. Ne pas lancer de code privilégié depuis le dépôt partagé non protégé.
3. Vérifier identité/jeton et outils C00/C01 avant chaque intervention ; écart = arrêt. Consigner les métadonnées sans principal personnel superflu. P02 n'est PASS que pour l'acteur réellement destiné à l'acte futur, pas un observateur quelconque.
4. Effectuer baseline de non-intervention strictement autorisée ; puis C02/C03 et éventuellement C04 sur PID vérifiés. Les alternatives sont des interfaces consultatives prévues dans l'autorisation, **jamais un contournement d'un refus utilisateur/outillage**. Refus d'approbation = STOP global. Refus d'accès Windows = contrôle BLOCKED, suite indépendante seulement si autorisée.
5. C05 : recueillir politiques accessibles et attestation effective ; absence de source sur Home reste un blocage, sans export/install. C06 : analyse parent uniquement. C07/C08 : attestations et métadonnées, aucune saisie de secret ou opération destructive.
6. Relever pour chaque preuve : bloc, acteur/SID, contexte, machine/date, périmètre, code de sortie, champs conservés, omissions et statut. Pas de credentials ou objets bruts. Une case sans source devient PARTIEL/BLOCKED/NOT RUN, pas PASS.
7. Refaire les seules comparaisons de non-intervention prévues, conclure P02/P05–P10, conserver P01/P03/P04 comme observations datées jusqu'à revalidation nécessaire. Ne pas réserver un nom ni tirer un SID futur d'un état inexistant.
8. Rédiger le bilan et STOP avant R18-B. Fermer seulement le contexte de consultation de l'opérateur à sa convenance ; aucun arrêt de serveur, service ou processus applicatif. Les dépendances C/D et B1 restent ouvertes sans leurs preuves propres.

R20 pourrait être PARTIEL/BLOCKED malgré succès des lectures élevées. Le but est d'obtenir des preuves, pas de promettre un préflight complet impossible sans configuration future. Aucun R13/phase2/B2/B3/B4/143.C enchaîné.

## 11. Matrice GO/NO-GO

|Question|GO pour examen d'une autorisation ultérieure|NO-GO / état actuel|
|---|---|---|
|P02|Acteur réellement prévu approuvé, SID et contexte effectif conformes, droits nécessaires démontrés|Jeton R18-A non élevé ; aucun nouveau contexte attesté|
|P05|Services/tâches/identités et dépendances suffisamment couverts, aucune lacune critique ni dépendance historique|CIM/tâches incomplets ; autres interfaces seulement proposées|
|P06/P07|Règles applicables effectivement connues, distinction actuel/futur claire|Politiques partielles ; Home ne garantit pas l'interface nécessaire|
|P08|Préconditions parent et périmètre d'une seule création disabled clairement vérifiés ; aucune sécurité du coffre prétendue|Coffre absent, identités/tests futurs non démontrés ; pas d'exception implicite à R17|
|P09|Méthode humaine et frontières de secret sûres attestées pour le périmètre exact|Canal/stockage/runtime non établis|
|P10|Preuve/provenance par SID et dépendances vérifiables, destination existante approuvée|Inventaire et destination manquants ; aucun compte créé pour tester|
|Création disabled|Primitive disponible, méthode R17 contrôlée, nom revalidé et nouvelle autorisation de création|Capacité antérieure connue, aucune création permise par R19/R20|
|MAIN/TEST|Périmètre de lecture borné et non-intervention démontrable|Aucune modification tolérée ; lacune critique ou secret exposable = STOP|

**Aujourd'hui : NO-GO R18-B.** GO documentaire pour soumettre R20 seulement. Si un contrôle critique reste incomplet, identité ambiguë, secret risqué, droits non établis, commande modificatrice ou contradiction LOCKED : ne pas déclarer le préflight complet. Même après un éventuel PASS PREFLIGHT, création = nouvelle autorisation explicite, jamais conséquence automatique.

## 12. Risques résiduels

L'élévation peut ne pas résoudre restrictions CIM/COM, ACL spécifiques, contrôles de l'environnement ou interface absente. Un inventaire seulement par nom manque des tâches/services utilisant un autre nom ou le même acteur. Owner de processus ne révèle pas tout le token et un PID peut être recyclé. Une analyse ACL déclarative ne remplace pas une preuve sous identité réelle ; privilèges et parent peuvent contourner une lecture simplifiée de DACL.

Les commandes sont revues et appuyées sur interfaces natives/documentation, pas testées dans R19. Le wrapper COM, les chemins et les méthodes disponibles nécessitent contrôle futur sans fallback mutateur. Pas de prétention d'absence d'événements Windows d'audit. Collecte excessive ou console transcrite non maîtrisée peut exposer des données personnelles/configurations : restituer seulement le minimum et ne jamais ouvrir de source de credentials. Code de maintenance provenant du dépôt modifiable serait lui-même un risque si exécuté élevé.

L'absence actuelle d'identités/coffre ne peut être résolue dans un protocole lecture seule. Les critères antérieurs ne sont pas assouplis pour obtenir GO ; une dépendance non vérifiable demeure un blocage à arbitrer dans son propre lot.

## 13. Autorisations supplémentaires nécessaires

R20 : uniquement consultations précisément listées, acteur et contexte administratif explicitement autorisés, alternatives en lecture et collecte expurgée, actualisation de preuves et verdict. Un refus de cette autorisation ne doit pas être contourné par un autre terminal/interface.

Hors R20 : création de compte ; activation/logon et tests sous autre identité ; modification de groupes/politiques ; coffre/ACL/owners/sauvegardes ; publication de code protégée ; sondes factices ; toute gestion de credentials ; nouveau collecteur de politique ; opérations PostgreSQL, migrations, scheduler ou déploiement. Chacune nécessite une autorisation distincte. Aucune permission de ces catégories n'est déduite de la validation du protocole R19.

## 14. Opérations non réalisées et MAIN/TEST

R19 a consulté le cahier joint, les huit rapports et des références publiques Microsoft. Aucun inventaire système supplémentaire, aucune commande de la section 7 ou 9 exécutée ; aucun appel privilégié, demande UAC, processus autre identité, test, installation ou modification de compte/groupe/politique/ACL/owner. Aucun secret lu, généré ou manipulé ; aucun coffre/sauvegarde/service/tâche créé ou modifié ; aucun PostgreSQL démarré, arrêté ou contacté, aucune migration. Aucun code A.N.T., configuration historique ou rapport source modifié.

MAIN/TEST : aucune intervention sur processus, parties, bases, sauvegardes ou configurations ; aucune revalidation dynamique de leur disponibilité revendiquée. Aucune comparaison de hash nouvelle dans R19 ; les résultats R18-A restent datés. Seule création du présent rapport documentaire. Aucun processus applicatif/de test créé, donc aucun nettoyage de serveur à effectuer.

## 15. Verdict documentaire et STOP

**READY FOR ADMIN READ-ONLY AUTHORIZATION**, exclusivement pour soumettre la procédure de consultation R20. Ce verdict ne signifie ni contrôles réussis ni autorisation d'élévation. Les procédures de collecte peuvent conclure BLOCKED et ne promettent pas de résoudre les dépendances à une identité/configuration future.

R18-A reste **BLOCKED — NO-GO R18-B**. **B1 BLOCKED ; déploiement persistant multiprocessus NO-GO.**

STOP : ne pas exécuter les commandes, élever, créer ant143b_maint ou le coffre, manipuler de credentials, modifier Windows/MAIN/TEST, accéder à PostgreSQL, engager R18-B/R20, reprendre B2/B3/B4 ou engager 143.C. Attendre une nouvelle autorisation explicite.
