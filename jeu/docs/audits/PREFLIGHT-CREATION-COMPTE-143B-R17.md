# 143.B-R17 — Préflight de création du compte Windows ant143b_maint

10 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT. Aucune commande préparée exécutée.**

## 1. Synthèse exécutive

**READY FOR EXECUTION AUTHORIZATION**, au sens strict de R17 : procédure prête à être soumise à l'utilisateur, sans autorisation de création ni validation actuelle de l'environnement. Le préflight d'exécution reste **NOT RUN** et la création est actuellement **NO-GO**.

La cible reste `ant143b_maint`, compte Windows local standard, dédié et initialement désactivé. La création directement désactivée est prévue par `New-LocalUser -Disabled`, vérifié dans la documentation Microsoft. Aucun compte n'est créé dans R17 ; son existence ou son état actuels ne sont pas réattestés.

La future intervention minimale n'ajoute aucun groupe, privilège, droit de connexion ou ACL. Elle n'active aucune session et ne crée pas le coffre. Un compte distinct ne démontre pas l'isolation runtime. **B1 BLOCKED ; multiprocessus persistant NO-GO ; 143.C non engagé.**

## 2. Décision 143B-R17 et périmètre

Décision utilisateur LOCKED : préparer seulement une procédure contrôlable et réversible, puis STOP avant création. Seule création du présent rapport autorisée. Les arbitrages 143A-R1/R2/R3 et 143B-R3/R4/R5/R6/R8, ainsi que les frontières Windows R10–R16, sont conservés.

Les blocs de texte suivants sont des commandes futures, pas un script publié, exécuté ou testé. Aucun essai de syntaxe mutateur, aucune élévation et aucun préflight Windows supplémentaire ne sont réalisés. La lecture du cahier joint et des rapports est documentaire. Les numéros T01–T12 ci-dessous suivent **R17**, et non la numérotation différente de R16.

## 3. Sources consultées et portée des observations

Les sept rapports sources ont été lus comme documents :

|Source|Apport et limite conservée|
|---|---|
|[R16 — compte maintenance](PLAN-COMPTE-MAINTENANCE-143B-R16.md)|Identité standard désactivée, séparation des autorisations, préflight P01–P10 ; aucune création exécutée|
|[R15 — identités et NTFS](PREFLIGHT-IDENTITES-NTFS-143B-R15.md)|Observations Windows antérieures ; aucune disponibilité actuelle déduite|
|[R14 — coffre](PLAN-EMPLACEMENT-SECURISE-143B-R14.md)|Coffre proposé `C:\ANT-ACL-143B`, création avec sécurité initiale ; non autorisé ici|
|[R13 — phase 1 interrompue](EXECUTION-PHASE1-WINDOWS-143B-R13.md)|Aucune sauvegarde ; destination sûre manquante|
|[R12 — remédiation](PLAN-REMEDIATION-WINDOWS-143B-R12.md)|Séparation runtime/maintenance, code protégé et autorisations par palier|
|[R11 — isolation](AUDIT-ISOLATION-WINDOWS-143B-R11.md)|Code partagé modifiable et capacités privilégiées à isoler ; inventaire incomplet|
|[R10 — blocage B1](REMEDIATION-PREFLIGHT-143B-R10.md)|Même identité Windows pouvant accéder aux credentials privilégiés ; filtrage d'environnement insuffisant|

Observations **antérieures R15**, non répétées : compte opérateur `gauth`, membre Administrators avec jeton Medium et groupe administrateur deny-only observé ; cela ne fournit pas les droits nécessaires à une création future et ne décrit pas le jeton des workers. Le nom maintenance était absent de la liste locale obtenue. Les tâches planifiées n'avaient pas pu être inventoriées complètement. Le coffre était absent. L'ACL du parent `C:\` n'établissait pas à elle seule une isolation de coffre. Aucun de ces constats n'est un PASS actuel.

Référence primaire vérifiée pour R17 : [Microsoft Learn — New-LocalUser](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/new-localuser?view=powershell-5.1), rubriques Syntax, Disabled, Password, Description et Notes. Elle confirme la création désactivée, le paramètre SecureString, la limite de description de 48 caractères et l'indisponibilité du module en PowerShell 32 bits sur Windows 64 bits. Cette documentation ne prouve pas la disponibilité du module ni les droits sur cet hôte.

Aucune contradiction LOCKED identifiée dans la procédure proposée. **Rectification documentaire locale du modèle R16 :** sa description de création dépassait 48 caractères ; le bloc ci-dessous emploie `ANT 143B maintenance sur autorisation`. Aucun script R16 ni code n'est modifié.

## 4. Matrice opérationnelle P01–P10

Acteurs futurs : **O**, opérateur humain nominativement autorisé, dans son contexte approuvé ; **A**, administrateur habilité pour la seule création et les lectures nécessitant ses droits ; **S**, responsable sécurité pouvant attester une politique résultante ou des dépendances. Pas d'élévation automatique. Si O et A sont la même personne, le contexte effectif doit néanmoins être vérifié. Chaque ligne a le statut initial **NOT RUN**.

|ID / contrôle|Méthode future et acteur / droits|Attendu, preuve admissible et PASS|FAIL / BLOCKED et action|
|---|---|---|---|
|P01 Windows — NOT RUN|O : C01, lecture édition/build/architecture et cmdlets, sans installation|Version et module compatibles identifiés ; métadonnées expurgées datées, disponibilité de Disabled confirmée localement|FAIL : incompatibilité avérée. BLOCKED : outils/lecture indisponibles. STOP, revoir la procédure sans installation implicite|
|P02 opérateur — NOT RUN|O/A : C02, identité et jeton, autorisation nominative ; lecture puis droits de création approuvés|Identité et contexte administratif nécessaires établis ; preuve de jeton et référence d'autorisation, aucun worker dans ce contexte|FAIL : acteur non autorisé. BLOCKED : droits insuffisants ou non vérifiables. STOP avant création, pas d'élévation improvisée|
|P03 nom — NOT RUN|O/A : C03, inventaire local utilisateurs **et groupes**, erreurs bloquantes|Aucune collision insensible à la casse ; inventaire réussi et résultat non secret daté|FAIL : collision. BLOCKED : inventaire incomplet. STOP ; ne pas réutiliser ni renommer un objet existant|
|P04 collision — NOT RUN|O/S : si collision, SID/état/source/groupes par lecture seulement, C05 adapté à cet objet sans mutation|Branche sans collision établie par P03, ou collision documentée et exécution arrêtée ; la présence n'autorise jamais la création|FAIL pour création : objet existant. BLOCKED : provenance/groupes inconnus. Demander un arbitrage distinct ; aucun effacement ou sélection automatique|
|P05 MAIN/TEST — NOT RUN|O/S : C04 et inventaire approuvé des lanceurs/services/tâches, métadonnées non secrètes ; droits de lecture disponibles|Aucune dépendance au compte cible ; preuve bornée des références et identités de lancement, sans données de parties|FAIL : dépendance trouvée. BLOCKED : tâches/services ou périmètre incomplets. STOP ; ne pas modifier MAIN/TEST pour poursuivre|
|P06 politique comptes — NOT RUN|O/S : `net.exe accounts` et lecture de la politique effective locale/résultante via outil Windows disponible et approuvé|Création locale permise, contraintes de secret/expiration/verrouillage connues ; attestation expurgée de S si nécessaire|FAIL : incompatibilité. BLOCKED : politique inconnue. STOP ; ne pas modifier de politique ou contourner la complexité|
|P07 sessions — NOT RUN|S : revue Allow/Deny local, RDP, réseau, batch et service, groupes et droits sensibles ; consultation seulement|Plan initial disabled et aucun droit supplémentaire ; conditions d'usage futur identifiées. Preuve de politique, limites indiquées|FAIL : privilège ou mode non autorisé requis. BLOCKED : politique non consultable. STOP avant création selon checklist stricte ; aucune activation pour deviner les droits|
|P08 coffre — NOT RUN|O/S : revue R14, métadonnées autorisées des chemins et sources, READ_CONTROL et futurs grants bornés ; aucun coffre créé|Permissions nécessaires identifiées, sans admin permanent. Preuve de conception et limites : coffre absent = capacité opérationnelle NON PROUVÉE|FAIL : nécessité de grants globaux ou conflit historique. BLOCKED : périmètre inconnu. STOP. Un palier de seule création disabled doit être explicitement accepté, pas confondu avec sauvegarde prête|
|P09 secret — NOT RUN|O/S : revue du canal humain privé, politique de conservation et collecte de logs ; aucune valeur de secret lue|Saisie privée SecureString, stockage éventuel humain approuvé inaccessible runtime, aucun transfert à Codex. Preuve de méthode et périmètre, jamais valeur|FAIL : canal/stockage exposé. BLOCKED : sûreté ou identité runtime inconnue empêchant la garantie. STOP **avant saisie** ; aucun fichier ou credential de substitution|
|P10 rollback — NOT RUN|O/A/S : baseline, preuve de création future par SID, emplacement approuvé pour métadonnées et inventaire des dépendances|Retour arrière borné documenté et réalisable après autorisation ; conservation de preuves sûre|FAIL : suppression dangereuse. BLOCKED : preuves/dépendances/stockage inconnus. STOP avant création ; aucun coffre/temp créé implicitement|

P04 est conditionnel : si P03 démontre l'absence, inscrire ultérieurement « PASS — branche collision non applicable », avec référence à P03. Une collision documentée ne constitue pas un GO. P08/P09 ne peuvent être considérés satisfaits pour un palier désactivé que si leurs limites sont explicitement acceptées dans l'autorisation future ; R17 n'accorde aucune exception aux conditions de GO.

## 5. Séquence future exacte — NON EXÉCUTÉE

Chaque bloc est soumis à autorisation d'exécution future. Procéder par point d'arrêt, pas en copier-coller global. Aucun export brut de configuration, ligne de commande de service, tâche ou variable d'environnement. Preuves non secrètes seulement dans un emplacement **déjà** approuvé ; sinon BLOCKED. Ne pas utiliser C:\ANT comme stockage de secret ou comme origine d'un script privilégié modifiable par runtime.

### C01 — outils et système

```text
Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -Name EditionID,DisplayVersion,CurrentBuild -ErrorAction Stop |
  Select-Object EditionID,DisplayVersion,CurrentBuild
[pscustomobject]@{ PSVersion=$PSVersionTable.PSVersion; PSEdition=$PSVersionTable.PSEdition; Is64Bit=[Environment]::Is64BitProcess }
Get-Command Get-LocalUser,Get-LocalGroup,Get-LocalGroupMember,New-LocalUser -ErrorAction Stop |
  Select-Object Name,Source
$antNewUserCommand = Get-Command Microsoft.PowerShell.LocalAccounts\New-LocalUser -ErrorAction Stop
if (-not $antNewUserCommand.Parameters.ContainsKey('Disabled')) { throw 'STOP_DISABLED_NON_DISPONIBLE' }
```

### C02 — opérateur

```text
whoami /user
whoami /groups
whoami /priv
$antOperatorIdentity = [Security.Principal.WindowsIdentity]::GetCurrent()
$antOperatorPrincipal = [Security.Principal.WindowsPrincipal]::new($antOperatorIdentity)
if (-not $antOperatorPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'STOP_CONTEXTE_CREATION_NON_AUTORISE_OU_INSUFFISANT'
}
```

L'appartenance effective au groupe ne remplace ni l'autorisation humaine ni P01–P10. Le jeton de cette session n'est pas celui du futur compte. Pas de commande RunAs, Start-Process élevé ou changement ExecutionPolicy dans ce plan.

### C03 — nom libre, baseline et course

```text
$antMaintName = 'ant143b_maint'
$antUsersBefore = @(Get-LocalUser -ErrorAction Stop)
$antGroupsBefore = @(Get-LocalGroup -ErrorAction Stop)
if (@($antUsersBefore | Where-Object { $_.Name -ieq $antMaintName }).Count -ne 0 -or
    @($antGroupsBefore | Where-Object { $_.Name -ieq $antMaintName }).Count -ne 0) {
  throw 'STOP_NOM_PREEXISTANT'
}
$antUsersBefore | Select-Object Name,SID,Enabled
```

La preuve d'absence doit être contemporaine de l'intervention. Répéter le test de collision immédiatement avant C06. Une création concurrente entre contrôle et création doit faire échouer New-LocalUser ; ne jamais transformer cet échec en adoption du compte portant ce nom. Ne pas traiter une erreur de lecture comme une liste vide.

### C04 — dépendances et politiques avant toute saisie

```text
Get-Service -ErrorAction Stop | Select-Object Name,Status
Get-ScheduledTask -ErrorAction Stop |
  Select-Object TaskPath,TaskName,@{Name='RunAs';Expression={$_.Principal.UserId}}
net.exe accounts
```

Ces lectures ne suffisent pas seules : Get-Service n'indique pas l'identité de lancement. S doit vérifier celle des services pertinents et leurs références de compte via l'interface Services Windows en lecture, et les lanceurs MAIN/TEST autorisés sans lire leurs données ou secrets. Les tâches doivent être confrontées à leur identité qualifiée/SID, pas seulement filtrées par nom. Lecture partielle, refus d'outil ou absence de visibilité : BLOCKED. Aucun résultat brut susceptible de contenir des credentials n'est publié. Politique résultante et droits de connexion P06/P07 : consultation humaine approuvée, sans supposer la disponibilité de secpol.msc, sans export temporaire ni changement de politique. Les codes d'échec de chaque commande native doivent être vérifiés par l'opérateur.

### C05 — branche compte déjà existant : lecture et STOP

Si C03 échoue pour collision, recueillir seulement nom/SID/état et appartenances par les lectures de C07, avec le SID de l'objet existant clairement marqué **préexistant**. Rechercher les dépendances de P05. Ne pas passer à C06, modifier le secret, désactiver, renommer ou supprimer ce compte. Toute réutilisation exigerait un nouvel arbitrage ; elle est hors procédure nominale.

### C06 — future création directement désactivée

Prérequis **humains** : autorisation explicite de création, P01–P10 satisfaits, secret et preuves gérés sans exposition, droits approuvés. Ces prérequis ne sont pas des variables booléennes supposées par un script.

```text
$antUsersAtCreate = @(Get-LocalUser -ErrorAction Stop)
$antGroupsAtCreate = @(Get-LocalGroup -ErrorAction Stop)
if (@($antUsersAtCreate | Where-Object { $_.Name -ieq $antMaintName }).Count -ne 0 -or
    @($antGroupsAtCreate | Where-Object { $_.Name -ieq $antMaintName }).Count -ne 0) {
  throw 'STOP_COLLISION_AVANT_CREATION'
}
$antCreatedMaint = $null
$antCreatedSid = $null
$antMaintSecret = Read-Host 'Saisie privee humaine du secret maintenance' -AsSecureString
try {
  $antCreatedMaint = Microsoft.PowerShell.LocalAccounts\New-LocalUser -Name $antMaintName `
    -Password $antMaintSecret -Disabled -Description 'ANT 143B maintenance sur autorisation' `
    -Confirm -ErrorAction Stop
  if ($null -eq $antCreatedMaint) { throw 'STOP_CREATION_NON_CONFIRMEE' }
  $antCreatedSid = [string]$antCreatedMaint.SID
  if ([string]::IsNullOrWhiteSpace($antCreatedSid)) { throw 'STOP_SID_NON_ETABLI' }
  $antCreatedMaint | Select-Object Name,SID,Enabled,PrincipalSource
}
finally {
  if ($null -ne $antMaintSecret) { $antMaintSecret.Dispose() }
  Remove-Variable -Name antMaintSecret -ErrorAction SilentlyContinue
}
```

Seule suppression de variable locale prévue dans ce texte, jamais d'objet système. Pas de mot de passe littéral, de -NoPassword, de PasswordNeverExpires, de changement de politique, d'ajout de groupe ou de désactivation séparée dans le chemin nominal. Refus de confirmation = STOP sans outil alternatif. Erreur ambiguë après création possible = inspection autorisée des seules métadonnées puis arbitrage ; ne pas réessayer ni attribuer automatiquement la provenance à un compte retrouvé par nom.

### C07 — postconditions par SID et groupes

```text
if ([string]::IsNullOrWhiteSpace($antCreatedSid)) { throw 'STOP_PROVENANCE_CREATION_INCONNUE' }
$antMaintObserved = Get-LocalUser -SID $antCreatedMaint.SID -ErrorAction Stop
if ($antMaintObserved.Name -cne $antMaintName -or $antMaintObserved.Enabled -or
    [string]$antMaintObserved.SID -ne $antCreatedSid) { throw 'STOP_POSTCONDITION_COMPTE' }
if (@($antUsersBefore | Where-Object { [string]$_.SID -eq $antCreatedSid }).Count -ne 0) {
  throw 'STOP_SID_PRESENT_DANS_BASELINE'
}
$antMaintObserved | Select-Object Name,SID,Enabled,PrincipalSource
foreach ($antGroup in @(Get-LocalGroup -ErrorAction Stop)) {
  $antMembers = @(Get-LocalGroupMember -Group $antGroup -ErrorAction Stop)
  if (@($antMembers | Where-Object { [string]$_.SID -eq $antCreatedSid }).Count -gt 0) {
    [pscustomobject]@{ GroupName=$antGroup.Name; GroupSID=[string]$antGroup.SID }
  }
}
```

Comparer aussi le SID à celui de l'opérateur et aux SID runtime effectivement établis. Si le runtime reste inconnu, cette comparaison reste BLOCKED et B1 demeure BLOCKED. Aucune invention de SID runtime. Toute appartenance non approuvée, notamment Administrators (`S-1-5-32-544`), opérateurs de sauvegarde ou groupe d'administration distante = FAIL/STOP, sans retrait implicite. Le groupe Users n'est ni présumé ajouté par le cmdlet ni ajouté par cette procédure. Les groupes implicites Everyone/Authenticated Users, droits attribués directement, groupes imbriqués et politiques doivent être examinés en plus des appartenances directes.

La preuve finale contient autorisation, opérateur/machine, date, nom/SID retournés par la création, origine locale vérifiée, Enabled=false, groupes, résultats P/T et références des métadonnées avant/après. Aucun secret. Relire l'état désactivé juste avant clôture ; si inattendu, ne pas annoncer PASS. Une désactivation de confinement exige l'autorisation visant le SID dont la création est prouvée ; pas de traitement automatique d'un objet ambigu.

## 6. Risque de fenêtre d'activation

Créer activé puis appeler Disable-LocalUser laisse une fenêtre entre deux opérations : authentification possible, interruption ou échec du second appel. Une désactivation ultérieure n'annule pas nécessairement une session déjà ouverte. Cette variante n'est pas retenue.

Le paramètre Disabled est documenté pour une création **directement désactivée** ; le plan ne repose donc pas sur deux commandes successives. Il ne prétend pas avoir testé l'implémentation locale, une transaction Windows globale ou la résistance à un administrateur externe qui activerait ensuite le compte. P01 vérifie la primitive disponible ; C07 vérifie sa postcondition. Module absent, paramètre absent, état final impossible à établir : STOP. Aucun fallback créant temporairement activé sans nouvel arbitrage explicite.

## 7. Gestion future du secret

Uniquement une intervention humaine locale approuvée : l'opérateur choisit un secret distinct conforme à la politique effective et le saisit dans une session privée avec Read-Host -AsSecureString. Codex ne reçoit, ne génère, ne conserve et ne valide jamais sa valeur. Pas de secret dans argv, environnement, scripts, rapports, historique textuel, captures, transcripts, objets affichés ou fichiers du dépôt. Pas de réutilisation d'un secret SQL/runtime ni de runas /savecred.

Avant saisie, S vérifie la chaîne de capture et d'audit ; ne pas désactiver des protections obligatoires. Si un canal peut capturer la valeur, STOP. SecureString réduit l'exposition dans ce chemin, mais n'est pas une garantie contre un administrateur, un débogueur ou un processus compromis ; Dispose ne prouve pas l'effacement de toute copie mémoire. Aucun stockage automatique proposé. Conservation éventuelle uniquement dans un gestionnaire humain déjà approuvé, distinct et inaccessible aux workers, jamais dans C:\ANT, PGDATA ou un profil partagé ; sa sûreté reste à établir en P09. Si elle ne peut être établie, pas de création. Coffre ACL R14 et gestionnaire de mots de passe sont deux sujets distincts.

## 8. Vérifications futures T01–T12

**Tous NOT RUN.** Les preuves sont des métadonnées expurgées, pas des captures de credentials. Un résultat incomplet reste BLOCKED/PARTIEL selon son périmètre ; il ne devient pas PASS par simple absence d'erreur visible.

|Test / statut initial|Méthode future|Attendu / preuve|Critère d'échec ou blocage|
|---|---|---|---|
|T01 NOT RUN — nom|C07, comparer retour création et lookup SID|Nom exact ant143b_maint, origine locale, référence de création|Nom/source/provenance discordants : FAIL ; lecture impossible : BLOCKED|
|T02 NOT RUN — SID|Comparer SID retourné, baseline utilisateurs, opérateur et vrais SID runtime|SID nouveau unique localement et distinct ; comparaison tracée|Collision : FAIL ; runtime non établi : BLOCKED pour distinction runtime|
|T03 NOT RUN — disabled|C07 immédiatement et à clôture|Enabled=false aux deux contrôles ; preuve datée|Enabled=true : FAIL ; état inaccessible : BLOCKED ; aucun usage autorisé|
|T04 NOT RUN — nonadmin|Tous groupes directs C07 + revue droits et groupes implicites/résultants|Aucun groupe ou privilège sensible non nécessaire ; preuve de politique|Grant imprévu : FAIL ; inventaire incomplet : BLOCKED. Token réel non testé tant que disabled, aucun logon implicite|
|T05 NOT RUN — MAIN/TEST|Comparer inventaire P05 avant/après, références qualifiées/SID|Aucune dépendance nouvelle, aucun lancement historique changé|Dépendance : FAIL ; tâches/services incomplets : BLOCKED|
|T06 NOT RUN — secrets|Revue du chemin de saisie et des seuls scripts/journaux autorisés, sans chercher ni imprimer une valeur réelle|Aucun secret introduit dans code/argv/env/logs ; preuve de canal et traces expurgées|Exposition : FAIL/STOP ; collecte non maîtrisée : BLOCKED ; aucune affirmation sur logs non consultés|
|T07 NOT RUN — ressources|Revue des ACL/owners/politiques et capacités sur périmètre approuvé ; futures sondes factices sous vrai SID si autorisées séparément|Aucun accès privilégié inutile ; distinguer inspection et test effectif|Droits excessifs : FAIL ; jeton/runtime/ressources inconnus : BLOCKED ; pas d'essai sur de vrais secrets|
|T08 NOT RUN — ACL|Comparaison des métadonnées de sécurité avant/après des seuls chemins approuvés ; aucune sauvegarde ACL improvisée|ACL/owners préexistants identiques ; références de preuve|Delta non autorisé : FAIL ; baseline absente : BLOCKED|
|T09 NOT RUN — services/tâches|Comparaison des définitions non secrètes et identités avant/après|Aucune modification ; preuve bornée de l'inventaire|Delta : FAIL ; inventaire partiel : BLOCKED ; pas de redémarrage pour tester|
|T10 NOT RUN — PostgreSQL|Revue des opérations/outils exécutés et de leurs autorisations, sans connexion ni sonde port|Aucune opération PG, migration ou démarrage ; journal d'intervention non secret|Accès/démarrage par l'intervention : FAIL ; traçabilité insuffisante : BLOCKED ; ne démontre pas impossibilité future de TCP sortant|
|T11 NOT RUN — rollback|Revue SID/provenance/dépendances/ressources détenues et autorisations de retrait|Retour arrière borné faisable ; aucune suppression de test nécessaire|Provenance ou dépendances ambiguës : BLOCKED ; suppression risquée : FAIL|
|T12 NOT RUN — B1|Confronter preuves au critère R10 et frontières R11–R16|Conclusion B1 BLOCKED maintenue tant que runtime/code/credentials non isolés ; preuve de limites|Affirmation de levée par seul SID ou compte désactivé : FAIL|

T07 effectif peut nécessiter activation/logon, aire factice et runtime séparés : autorisations distinctes. Le seul palier de création disabled ne peut pas être déclaré preuve complète d'isolation. Aucune lecture de ressources secrètes ni de données MAIN/TEST pour obtenir une preuve négative.

## 9. Retour arrière futur, borné et non automatique

1. Arrêter la procédure et préserver la preuve non secrète de l'opération, y compris erreur/annulation ; ne pas relancer la création après résultat ambigu.
2. Exiger preuve d'absence préalable et succès de création avec **SID retourné**. Un lookup par nom après échec ne prouve pas la provenance. Comparer nom/SID/origine et autorisation à la preuve conservée. Objet préexistant ou doute : STOP.
3. Inventorier sous autorisation sessions/processus, services et tâches utilisant ce SID, profils, propriétaires/ACE, sauvegardes et autres ressources détenues. Ni nom seul ni recherche partielle ne suffisent. Ne pas parcourir des données historiques non autorisées ; si elles deviennent nécessaires, BLOCKED et arbitrage.
4. Le compte nominal reste désactivé. Si un confinement est nécessaire, demander une autorisation explicite de désactivation du **seul SID prouvé nouveau**. Une désactivation ne ferme pas les sessions existantes ; leur traitement nécessite un périmètre distinct. Aucun arrêt de service/processus historique.
5. Suppression seulement après accord explicite, absence démontrée de dépendance et conservation des preuves. Relire le compte par SID au dernier moment. Aucun nettoyage de profil/fichier/ACL ni suppression récursive implicite. Si ressource protégée détenue ou dépendance inconnue, maintenir STOP et proposer un traitement ciblé au lieu de supprimer.
6. Après retrait autorisé, contrôler disparition de ce SID et préservation des autres objets. Recréer le même nom ne restaure pas le SID : ce n'est pas un rollback d'identité. Toute remise en service ou réattribution d'ACL reste une autre intervention.

Aucune commande de suppression ou désactivation automatique n'est incluse dans la séquence nominale. Le compte créé, s'il est laissé disabled sur erreur non dangereuse, n'est pas supprimé par un finally. Aucun compte existant ne doit être touché.

## 10. Checklist GO/NO-GO future

**GO seulement après preuve effective de chaque item :**

- P01–P10 satisfaits, avec résolution explicite des branches et limites du palier désactivé ; aucune case NOT RUN assimilée à PASS.
- Opérateur/machine/contexte et droits de création approuvés ; aucune élévation non autorisée.
- Absence de collision utilisateurs/groupes revalidée juste avant création ; aucune sélection d'existant.
- Primitive de création disabled vérifiée ; refus de toute variante activée puis désactivée non arbitrée.
- Canal de secret et conservation maîtrisés avant saisie ; aucune exposition runtime ou Codex.
- Indépendance MAIN/TEST démontrée dans le périmètre ; pas d'inventaire critique manquant.
- Baseline, emplacement de preuve déjà approuvé et rollback par SID prêts.
- Autorisation **explicite de création** et autorisations d'outil effectivement obtenues ; confirmation humaine de C06.

**NO-GO** si un prérequis manque, politique contradictoire, secret exposable, compte existant/ambigu, état disabled non garantissable, dépendance historique, refus d'outil ou risque non arbitré. Aucun contournement. **État présent : NO-GO pour exécuter ; contrôles NOT RUN.**

## 11. Autorisations supplémentaires nécessaires

|Opération future|Autorisation nécessaire / limite|
|---|---|
|Lectures P01–P10 et baselines|Périmètre Windows précis, acteur et droits ; pas implicites dans R17|
|Création locale|Nom ant143b_maint, disabled dès création, saisie privée humaine, opérateur administratif approuvé et contrôles postérieurs ; pas encore autorisée|
|Conservation des preuves|Destination existante approuvée et non secrète ; aucune création de coffre déduite|
|Groupes, politique, activation/logon|Autorisation propre par SID et delta ; aucune dans le premier acte proposé|
|Tests d'accès effectifs, runtime dédié|Autre lot, sondes factices et identités établies ; aucune lecture de vrais secrets|
|Coffre et sauvegardes ACL|Autorisation distincte R14 avec sécurité initiale ; pas reprise automatique R13|
|Confinement/suppression|Autorisation distincte portant sur SID neuf prouvé et dépendances levées|
|PostgreSQL, B2/B3/B4, 143.C|Hors R17, toujours non autorisés par cette procédure|

## 12. Risques résiduels

Disponibilité actuelle du nom, version OS/module, droits de l'opérateur, politique résultante, tâches et runtime réel restent non vérifiés dans R17. Appartenances directes ne démontrent pas les droits effectifs ; un compte disabled empêche un test de jeton sans activation séparée. Les grants communs sur le dépôt et les capacités d'administration/brokers restent à résoudre. Pas de garantie d'isolement contre un administrateur/SYSTEM de confiance.

La création standard n'enlève pas automatiquement les accès accordés à Authenticated Users/Users ; elle n'établit ni code privilégié protégé ni impossibilité d'accès aux ressources runtime/migration. Une interdiction de logon réseau Windows ne démontre pas l'interdiction de TCP sortant PostgreSQL. Aucun grant SQL ou accès PGDATA n'est conféré par la création Windows.

Concurrent externe, panne après création, refus de collecte ou journalisation non maîtrisée imposent STOP. Les contrôles T07 et certaines garanties d'isolation restent dépendants de futurs lots autorisés. Le verdict documentaire n'assouplit aucun critère opérationnel.

## 13. Opérations non réalisées

Aucun compte créé, activé, désactivé ou supprimé ; aucun groupe, privilège, politique, ACL ou propriétaire modifié. Aucun secret lu, généré, saisi, copié ou stocké. Aucun coffre ni sauvegarde créé. Aucune commande préparée lancée, compilée ou testée. Aucun inventaire Windows nouveau, élévation, service/tâche modifié, serveur/base démarré, accès PostgreSQL, migration ou dépendance. Aucun test exécuté. Aucun code applicatif, SQL, harnais ou configuration changé. Seul fichier créé : ce rapport.

## 14. MAIN/TEST préservés

Aucune intervention sur leurs processus, services, parties, sauvegardes, bases, configurations ou permissions. Aucun accès à leurs données. Aucun processus applicatif/de test créé par R17, donc aucun à arrêter pour ce lot. Leur disponibilité actuelle et l'état des ports ne sont pas réattestés : aucun contrôle dynamique réalisé. Les observations R15 ne sont pas des mesures actuelles.

## 15. Verdict et STOP

**READY FOR EXECUTION AUTHORIZATION — préparation documentaire seulement.** La procédure peut être soumise pour autorisation ; aucun GO opérationnel ni permission de création n'en résulte. P01–P10 et T01–T12 : **NOT RUN**. B1 : **BLOCKED**. Déploiement persistant multiprocessus : **NO-GO**.

STOP avant création de ant143b_maint, modification de compte/groupe/ACL, coffre, secret ou PostgreSQL. Ne pas reprendre R13, phase 2, B2/B3/B4 ou 143.C. Attendre validation explicite.
