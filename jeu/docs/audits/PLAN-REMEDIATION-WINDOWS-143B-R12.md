# 143.B-R12 — Plan de remédiation Windows

## 1. Synthèse exécutive

**READY FOR AUTHORIZATION — document de conception et demande de validation du plan uniquement.** Aucun prérequis système n'est déclaré satisfait par ce verdict. Il ne signifie ni « prêt à lancer le harnais actuel », ni autorisation d'appliquer toutes les phases. Le premier lot proposé est l'inventaire complémentaire passif de la phase 1. Les créations, ACL, identités de lancement, vrais secrets et tests sous autre compte nécessitent chacun les autorisations indiquées ci-dessous.

Recommandation : deux nouveaux comptes Windows standards, une publication de code approuvée dans une arborescence dédiée protégée, deux contextes de configuration et de secrets, aucun service résident ajouté pour ce premier palier. Ni les permissions globales de `C:\ANT`, ni le cluster conservé `C:\ANT.local\postgres-143b` ne sont modifiées. Le runtime ne doit pas pouvoir modifier un fichier que la maintenance exécutera ou chargera, y compris une dépendance ou configuration indirecte.

**B1 reste BLOCKED jusqu'aux preuves sous une identité effectivement isolée.** Aucune preuve négative Windows, aucun test PG, aucune correction de B2/B3/B4 n'est produit dans R12. Déploiement persistant multiprocessus : **NO-GO**.

## 2. Décision 143B-R12 et sources

143B-R12 : préparation documentaire uniquement. Les commandes ci-dessous sont des **exemples textuels NON EXÉCUTÉS**, avec valeurs inconnues laissées comme placeholders. Aucun fichier .ps1/.cmd ou script automatique n'est créé.

Sources lues pour la conception :

- [Audit Windows R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md).
- [Remédiation R10 arrêtée au préflight](REMEDIATION-PREFLIGHT-143B-R10.md).
- [Préflight SQL R9](PREFLIGHT-POSTGRESQL-143B-R9.md).
- [Implémentation préparatoire R7 et actualisation R8](IMPLEMENTATION-PROPRIETE-AUTHORITATIVE-143B-R7.md).
- [Fondations R1–R4](FONDATIONS-PERSISTANCE-143B.md).

Hiérarchie conservée : décisions utilisateur LOCKED → documents validés postérieurs → comportements observés datés. Les passages historiques R3 sur writers coopérants sont renforcés par R4 ; la réserve historique d'horodatage R7 est levée par R8, qui accepte identité transactionnelle/date d'enregistrement sans prétention d'heure exacte de commit. Les M1 reconstruits ne deviennent pas des originaux. Aucune contradiction LOCKED nouvelle identifiée nécessitant une modification de gameplay.

Décisions maintenues : 143A-R1/R2/R3, 143B-R3/R4/R5/R6/R8/R11 ; Fastify/pg/Drizzle, séparation runtime/propriétaire/migration, ledger atomique, CAS/idempotence, aucune activation de scheduler persistant, aucun accès MAIN/TEST.

La lecture du cahier joint a précédé la connaissance de ses restrictions ; elle a utilisé une commande de lecture seule. Après lecture du cahier, les sources documentaires ont été ouvertes par accès fichier, sans commande d'inventaire ou d'administration Windows. Aucune commande système préparée dans ce rapport n'a été exécutée, même en simulation.

Références primaires consultées pour les exemples : [New-LocalUser](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/new-localuser?view=powershell-5.1), [Start-Process](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/start-process?view=powershell-7.5), [icacls](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/icacls), [configuration de service avec SC](https://learn.microsoft.com/en-us/windows/win32/services/configuring-a-service-using-sc), [schtasks query](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-query). Ces références ne prouvent ni disponibilité des commandes sur cette machine, ni succès des futures opérations.

## 3. Constats R11 repris, sans réinspection système

|ID R12 / observation R11|Niveau de preuve antérieur|Remédiation proposée|Tests futurs|
|---|---|---|---|
|W01 Même compte développeur/runtime|Fork sans identité Windows distincte dans le harnais|Nouveaux SID runtime et maintenance, lanceurs séparés|T01, T02, T07, T11|
|W02 Compte gauth membre Administrators, jeton courant Medium/deny-only|Groupes et privilèges observés en R11, pas nouveau contrôle|Ne pas réutiliser ce compte comme runtime ; comptes standards sans droits d'élévation/impersonation|T05–T07, T10|
|W03 Fichier R1 lisible/contrôlable par gauth et SYSTEM|ACL et propriétaire, contenu jamais lu|Conserver le bundle R1 ; aucun grant au runtime ; nouveaux secrets dédiés ultérieurs séparés|T01, T02, T05, T06|
|W04 Authenticated Users peut modifier scripts/SQL/workers inspectés|ACL sur dépôt et fichiers échantillonnés|Publication dédiée sans ces grants ; aucun import privilégié depuis le dépôt|T03, T04, T09|
|W05 Dépendances et artefacts sous racines modifiables|ACL des racines, pas inventaire transitif complet|Copie matérialisée revue, pas de liens vers node_modules/store ou outils writable partagés|T08, T09|
|W06 Deux SID non résolus ont Modify dans le dépôt|ACE observées, membres inconnus|Ne pas les supprimer globalement ; ne pas importer ces ACE dans la publication|T03, T05, T09, T12|
|W07 Héritage privé gauth/SYSTEM, propriétaire gauth|ACL parent C:\ANT.local protégée et descendants inspectés|DACL fermée sur nouvelle racine uniquement ; aucun changement récursif du parent|T01–T06|
|W08 Même worker contient runtime et inspecteur, env hérité|Code et noms de variables, pas valeurs réelles|Séparer capacités/points d'entrée, env en liste fermée et refus des paramètres privilégiés côté runtime|T07, T10|
|W09 Logs/temp/secrets futurs non inspectés en contenu|Chemin log et ACL seulement ; emplacements futurs inconnus|Espaces séparés ; pas d'exécution depuis writable ; aucun contenu privé dans preuves|T08, T09|
|W10 Inventaire services/tâches échoué via CIM|CimException ; pas d'absence démontrée|Inventaire alternatif phase 1 avant lancement ; accès refusé reste NON VÉRIFIÉ|T10, T12|
|W11 Contrôles effectifs inter-identités absents|Aucun compte runtime dédié testé|Tests factices équivalents + contrôles de droits des ressources réelles, sans ouvrir de vrai secret|T01–T12|

R11 ne prouve pas l'absence de comptes domaine/virtuels, de privilèges indirects, de fichiers temporaires sensibles ou de services privilégiés. Aucun de ces manques n'est transformé en PASS documentaire.

## 4. Architecture Windows cible

### Trois responsabilités

1. **Runtime Windows** : nouveau compte local proposé `ant143b_runtime`, non administrateur. Exécution du code publié runtime ; accès au seul login SQL runtime ; aucune capacité de maintenance, DDL, modification de code protégé ou élévation.
2. **Maintenance Windows** : nouveau compte proposé `ant143b_maint`, non administrateur par défaut. Exécute les opérations de migration/inspection expressément autorisées depuis du code publié protégé, avec le seul login SQL migrateur nécessaire. Aucun processus de jeu normal sous cette identité.
3. **Propriété SQL** : rôle `ant_143b_storage_owner` **NOLOGIN** proposé par les SQL. Il n'est ni un compte Windows, ni un mot de passe à fournir au runtime. Le login SQL migrateur peut SET ROLE selon le script approuvé, pas le runtime.

L'administration Windows de provisionnement reste un acteur de confiance séparé, élevé seulement pour les opérations approuvées. Elle possède les fichiers protégés ; elle ne devient pas le compte d'exécution normal de la maintenance. SYSTEM/administrateurs OS et propriétaire SQL restent hors garantie anti-runtime : ne pas promettre une protection contre leur compromission.

## 5. Identités et frontières de confiance

|Windows / SQL|Authentification et portée cible|Interdictions|
|---|---|---|
|`<MACHINE>\ant143b_runtime` → `ant_143b_runtime` SQL|Secret SCRAM dédié ultérieur ; cible strictement 127.0.0.1:5543/ant_143b_dev ; API contrôlée seulement|Pas de DML/DDL direct, membership SQL owner/migrator, credential privilégié ou fallback historique|
|`<MACHINE>\ant143b_maint` → `ant_143b_migrator` SQL|Secret différent ; migrations approuvées ; SET ROLE storage_owner en transaction autorisée|Pas d'exécution de jeu, pas de copie de code contrôlée par runtime, pas d'accès général PGDATA|
|Propriétaire SQL NOLOGIN|Propriété technique et SECURITY DEFINER|Pas de fichier « password storage_owner », pas de lien automatique à un SID Windows|
|Opérateur bootstrap dédié → `ant_143b_admin` SQL R1|Administration exceptionnelle du seul cluster dédié, hors runtime et hors ce plan d'exécution Windows|Aucun transfert automatique du bundle R1 aux nouveaux comptes|

Ces noms sont des propositions ; existence actuelle, SID et compatibilité de logon à vérifier avant création. Si un nom existe déjà, STOP : pas de réutilisation silencieuse. Pas de nouveaux groupes nécessaires au premier palier ; ACL par SID. Ne pas réutiliser CodexSandboxUsers ou retirer les membres/groupes de l'utilisateur historique.

Les groupes standards Users/Authenticated Users peuvent être présents dans un jeton local : ce n'est acceptable que si aucun grant large ne leur confère écriture ou accès privé sur la **publication dédiée**. Les groupes effectifs/transitifs et droits SeDebug/SeTakeOwnership/SeBackup/SeRestore/SeImpersonate/gestion de service doivent être examinés. Un compte différent seul ne clôt pas B1.

## 6. Répertoires dédiés et publication

Racine proposée **nouvelle** `C:\ANT.local\isolation-143b`. PGDATA, bundle R1 et log R1 gardent leurs chemins ; pas de déplacement. Si cette nouvelle racine existe ou comporte des reparse points non maîtrisés : STOP avant toute écriture.

Sous-répertoires proposés :

```text
C:\ANT.local\isolation-143b\
  launch\                   lanceurs et configuration de sécurité publiés
  releases\<VERSION_SHA>\
    runtime\                code et dépendances matérialisées, figés
    maintenance\            outils d'inspection et SQL approuvés, figés
  config-runtime\           configuration non secrète du runtime
  config-maintenance\       configuration non secrète privilégiée
  secrets-runtime\          futur credential runtime uniquement
  secrets-maintenance\      futur credential migrateur uniquement
  state-runtime\            travail runtime, jamais chargé par maintenance
  logs-runtime\
  temp-runtime\
  state-maintenance\
  logs-maintenance\
  temp-maintenance\
  evidence\                 preuves expurgées, écrites par contrôleur autorisé
  rollback\                 métadonnées de sécurité et inventaire privé
```

`<VERSION_SHA>` et la liste de fichiers à publier sont à produire/revoir ultérieurement, pas inventés ici. Le dépôt C:\ANT reste une **source de développement non fiable pour l'exécution privilégiée** tant que son contenu n'a pas été revu et figé. Aucun durcissement global du dépôt recommandé pour ce lot.

Publication future : copier seulement une allowlist de code/configurations non secrètes vers une version neuve, sous parent déjà fermé. Ne pas copier .env, credentials, logs, profils, caches, artefacts historiques ou scripts R1 one-shot. Ne pas copier les ACL/propriétaires de C:\ANT. Les liens pnpm, junctions, liens symboliques et hard links doivent être détectés et matérialisés dans la copie ou rejetés ; un hash identique ne protège pas un fichier physiquement partagé et modifiable ailleurs.

Imports, DLL/outils de transformation, binaires Node/pg/PowerShell éventuels, répertoire courant et PATH doivent tous être bornés. Pas d'installation de dépendance, de pnpm depuis la maintenance, de hooks package ou d'import depuis state/temp/logs/C:\ANT. Le rôle maintenance ne doit pas écrire ses propres scripts exécutables ou SQL ; seules ses données de travail autorisées sont modifiables. Une publication nouvelle nécessite sa propre revue et manifeste.

## 7. Matrice NTFS cible

Propriétaire prévu des objets protégés : **BUILTIN\Administrators** (`S-1-5-32-544`) ou identité de provisionnement explicitement arbitrée avant application, jamais runtime. Le choix recommandé est le groupe Administrators pour les exemples ; SYSTEM et Administrators ont FC. Ce pouvoir de récupération est hors garantie anti-administrateur.

Notation : `—` aucun allow ; `T` parcours du seul répertoire ; `R` lecture/listage sans exécution de fichier ; `RX` lecture/exécution ; `M` modification limitée à l'espace de travail. FC inclut WRITE_DAC/WRITE_OWNER ; R/RX/T/M n'ajoutent pas ces droits. Tous les fichiers protégés doivent aussi être non propriétaires runtime. Un fichier créé par runtime dans son espace de travail peut lui appartenir : aucun acteur privilégié ne l'exécute.

|Ressource sous la racine dédiée|Runtime|Maintenance|Administrators|SYSTEM|Authenticated Users / Users / Everyone / autres groupes|Héritage cible|
|---|---|---|---|---|---|---|
|Racine|T, dossier seulement|T, dossier seulement|FC|FC|—|DACL protégée ; grants runtime/maint non héritables|
|launch|RX sur son seul lanceur ; pas celui de maintenance|RX sur son seul lanceur|FC|FC|—|Dossier fermé ; fichiers contrôlés individuellement, aucun grant croisé|
|releases et conteneur version|T sur conteneurs|T sur conteneurs|FC|FC|—|Protection sur chaque frontière ; pas d'ACE compte propagée aux deux sous-arbres|
|releases/version/runtime|RX|— si inutile|FC|FC|—|RX runtime héritable dans ce seul sous-arbre|
|releases/version/maintenance|—|RX|FC|FC|—|RX maintenance héritable dans ce seul sous-arbre|
|config-runtime|R|—|FC|FC|—|R runtime héritable ; aucun fichier exécutable|
|config-maintenance|—|R|FC|FC|—|R maintenance héritable|
|secrets-runtime|R sur fichier runtime autorisé|—|FC|FC|—|Dossier protégé ; fichiers ACL/owner contrôlés ; pas d'exécution|
|secrets-maintenance|—|R sur fichier migrateur autorisé|FC|FC|—|Dossier protégé ; pas d'héritage depuis racine ouverte|
|state/logs/temp-runtime|M|— par défaut|FC|FC|—|M runtime seulement dans ces espaces ; jamais parent de code protégé|
|state/logs/temp-maintenance|—|M|FC|FC|—|M maintenance seulement dans ces espaces|
|evidence|—|M si contrôleur retenu ; sinon SID contrôleur validé|FC|FC|—|Pas de snapshots/secrets ; pas d'exécution de contenu collecté|
|rollback|—|— par défaut|FC|FC|—|Métadonnées protégées, récupération réservée|
|C:\ANT, PGDATA et bundle/log R1 existants|Aucun nouveau grant|Aucun nouveau grant automatique|Inchangé|Inchangé|Inchangé|Aucune modification par ce plan|

La permission T n'autorise pas le listage du parent. Elle ne garantit pas à elle seule le fonctionnement d'une résolution de chemin ; vérifier aussi SeChangeNotifyPrivilege et les permissions des ancêtres **sans élargir C:\ANT.local**. Un besoin d'accès au log PG sera traité séparément : export expurgé par un opérateur autorisé plutôt qu'un accès global au répertoire privé.

Protection des parents : pas DELETE_CHILD ni droit de création dans root/releases/launch pour runtime. Un fichier read-only n'est pas protégé si le parent permet son remplacement. Les nouveaux objets ne reprennent pas les deux SID non résolus ou l'ACE Authenticated Users M de C:\ANT. Ne pas supprimer ces ACE sur les objets historiques.

Les ACL réelles peuvent différer : elles seront comparées par SID, type Allow/Deny, masque, propriétaire, héritage/propagation et chemins résolus. Toute ACE inconnue sur la nouvelle publication bloque le lancement jusqu'à examen ; aucune suppression aveugle d'ACE.

## 8. Commandes préparées — NON EXÉCUTÉES

Tous les blocs utilisent `text`, pas un script livré à lancer. Les variables sont propres au lot ; aucun HOME/CODEX_HOME ou paramètre de sécurité PowerShell réaffecté. Les placeholders doivent être renseignés et revus **dans un futur lot autorisé**. Chaque commande changeante exige une approbation explicite de son objet/identité/effet. Aucun ExecutionPolicy Bypass, installation ou contournement de refus.

### C01 — Préflight et références de sécurité

```text
whoami /user
whoami /groups
whoami /priv
Get-LocalUser | Select-Object Name,Enabled,SID
Get-LocalGroupMember -SID 'S-1-5-32-544' | Select-Object Name,SID,ObjectClass
Get-Acl -LiteralPath '<OBJET_EXACT_APPROUVE>' |
  Select-Object Owner,Group,AreAccessRulesProtected,Access
```

Préconditions : autorisation de consultation, PowerShell/LocalAccounts disponibles ; shell 64 bits si requis. Effet : métadonnées seulement. Risque : portée trop large ou visibilité partielle. Ne pas lire d'environnement/credential ; une erreur reste NON VÉRIFIÉE. Vérifier compte/groupes, ACL parents, chemins sans reparse et services/tâches section 9. Rollback : sans objet. Élévation éventuelle : nouvelle autorisation, pas relance automatique.

### C02 — Sauvegarde de métadonnées, pas de secrets

```text
$antAclPath = '<CHEMIN_EXACT_DANS_MANIFESTE_APPROUVE>'
$antAclBaseline = Get-Acl -LiteralPath $antAclPath -ErrorAction Stop
[pscustomobject]@{
  Path = $antAclPath
  Owner = $antAclBaseline.Owner
  Sddl = $antAclBaseline.GetSecurityDescriptorSddlForm(
    [System.Security.AccessControl.AccessControlSections]'Owner,Group,Access')
} | ConvertTo-Json | Set-Content -LiteralPath '<FICHIER_NEUF_PRIVE_APPROUVE>' -Encoding UTF8
```

Pour comparaison DACL complémentaire, commande future sur **un chemin exact** :

```text
icacls.exe '<OBJET_DEDIE_EXACT>' /save '<FICHIER_DACL_NEUF_PRIVE>'
```

Pas de `/T`, `/C` ou cible C:\ANT globale. icacls /save n'est pas une sauvegarde des contenus ni un inventaire complet des propriétaires/SACL : conserver aussi le manifeste et SDDL ci-dessus. Le fichier de sauvegarde doit lui-même être privé, sous destination approuvée et jamais écrasé. Nouvelle racine absente : enregistrer son absence dans le manifeste ; ne pas créer une fausse baseline à restaurer sur un ancien objet. Risque de publication des métadonnées ; ne pas les écrire dans les logs publics. Autorisation d'écriture du seul fichier privé ; rollback : conservation pour diagnostic, retrait ultérieur approuvé.

### C03 — Comptes dédiés, initialement désactivés

```text
$antExistingAccounts = Get-LocalUser -ErrorAction Stop
if ($antExistingAccounts.Name -contains 'ant143b_runtime') { throw 'STOP_NOM_EXISTANT' }
if ($antExistingAccounts.Name -contains 'ant143b_maint') { throw 'STOP_NOM_EXISTANT' }
$antRuntimePassword = Read-Host 'Saisie locale privee du mot de passe Windows runtime' -AsSecureString
New-LocalUser -Name 'ant143b_runtime' -Password $antRuntimePassword -Disabled `
  -Description 'A.N.T. 143B runtime dedie'
$antMaintPassword = Read-Host 'Saisie locale privee du mot de passe Windows maintenance' -AsSecureString
New-LocalUser -Name 'ant143b_maint' -Password $antMaintPassword -Disabled `
  -Description 'A.N.T. 143B maintenance dediee'
```

Réservé à une session administrateur autorisée ; aucune saisie demandée dans R12. Pas de valeur de mot de passe, `-NoPassword`, `-PasswordNeverExpires`, mot de passe en argument/rapport ou identité récupérée d'un secret existant. Ce sont des credentials **Windows**, distincts des logins SQL. Création du second compte en échec : premier reste désactivé, STOP et rapport de création partielle. Retirer les références de variables après opération, sans promettre un effacement physique mémoire par cette seule action. Vérification : SID créés archivés, disabled, groupes effectifs connus. Rollback préféré : laisser désactivé ; suppression non automatique, voir C12.

### C04 — Appartenances et droits de connexion

```text
Get-LocalUser -Name 'ant143b_runtime' | Select-Object Name,Enabled,SID
Get-LocalUser -Name 'ant143b_maint' | Select-Object Name,Enabled,SID
Get-LocalGroupMember -SID 'S-1-5-32-545' | Select-Object Name,SID,ObjectClass
Get-LocalGroupMember -SID 'S-1-5-32-544' | Select-Object Name,SID,ObjectClass
```

Si Users est nécessaire et absence confirmée, exemple d'ajout **approuvé séparément** :

```text
Add-LocalGroupMember -SID 'S-1-5-32-545' -Member '<MACHINE>\ant143b_runtime' -ErrorAction Stop
```

Pas d'ajout Administrators, Remote Management, opérateurs backup ou groupes de l'outil. Une appartenance imprévue provoque STOP ; pas de retrait automatique d'un groupe existant. Les droits de session interactif/batch/service doivent correspondre au mode finalement retenu ; une modification de politique locale exige une liste exacte de droits/SID validée dans un lot distinct, pas un `secedit` global. Contrôle ultérieur par jeton réel T01–T07. Rollback : retirer seulement la membership ajoutée par ce lot si autorisé et référencée par SID, sans toucher aux utilisateurs historiques.

### C05 — Racine neuve et garde-fous

```text
$antIsolationRoot = 'C:\ANT.local\isolation-143b'
if (Test-Path -LiteralPath $antIsolationRoot) { throw 'STOP_CIBLE_EXISTANTE' }
# Apres verification approuvee du parent, de ses ancetres et de leurs reparse points :
New-Item -ItemType Directory -Path $antIsolationRoot -ErrorAction Stop
```

Effet : un seul répertoire neuf, sous parent privé inchangé. Privilege : écriture sur le parent et contrôle de DACL future ; provisionneur autorisé. Ne pas créer une arborescence complète avant de fermer cette racine. Risques : course sur le chemin, redirection, héritage imprévu ; revalider cible/parent juste avant modification. Aucun `-Force`. Si création partielle, garder inactif et STOP. Pas de suppression du cluster, du parent ou d'une cible préexistante.

### C06 — DACL fermée sur un répertoire NEUF approuvé

Gabarit à instancier **un objet à la fois**, uniquement si le manifeste prouve sa création par ce lot et son contenu encore vide. L'exemple ne s'applique jamais à PGDATA, C:\ANT.local, C:\ANT ou un ancien fichier privé.

```text
$antTarget = '<REPERTOIRE_NEUF_EXACT_DANS_MANIFESTE>'
$antAdminSid = [System.Security.Principal.SecurityIdentifier]::new('S-1-5-32-544')
$antSystemSid = [System.Security.Principal.SecurityIdentifier]::new('S-1-5-18')
$antDacl = [System.Security.AccessControl.DirectorySecurity]::new()
$antDacl.SetAccessRuleProtection($true, $false)
$antDacl.SetOwner($antAdminSid)
foreach ($antPrincipal in @($antAdminSid, $antSystemSid)) {
  $antRule = [System.Security.AccessControl.FileSystemAccessRule]::new(
    $antPrincipal, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
  $antDacl.AddAccessRule($antRule)
}
# Ajouter seulement les ACE du compte et du masque approuves en section 7.
Set-Acl -LiteralPath $antTarget -AclObject $antDacl -ErrorAction Stop
Get-Acl -LiteralPath $antTarget | Select-Object Owner,AreAccessRulesProtected,Access
```

Avant Set-Acl : vérification manuelle/programmée du chemin canonique dans l'allowlist, de l'absence de reparse et du SID opérateur ; le placeholder ne constitue pas cette vérification. Le remplacement de DACL vide/reconstruite est justifié pour **ces nouveaux objets seulement** ; ce n'est pas une suppression aveugle d'ACE existantes. Propriétaire Administrators : activation/permissions nécessaires à vérifier sous l'administrateur approuvé ; échec = STOP, pas prise de propriété forcée.

Exemple d'ACE runtime sur **code-runtime seulement**, à ajouter au gabarit avant son application :

```text
$antRuntimeSid = (Get-LocalUser -Name 'ant143b_runtime' -ErrorAction Stop).SID
$antRuntimeCodeRule = [System.Security.AccessControl.FileSystemAccessRule]::new(
  $antRuntimeSid, 'ReadAndExecute', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
$antDacl.AddAccessRule($antRuntimeCodeRule)
```

Pour secrets-runtime : masque Read et non ReadAndExecute. Pour travail runtime : Modify sur ce seul sous-arbre. Pour conteneurs root/releases : Traverse sur le dossier seulement (`InheritanceFlags=None`), pas d'ACE RX globale propagée. Pour code/config/secrets maintenance : remplacer par le SID maintenance selon matrice. **Ne pas appliquer le même gabarit enrichi à toute l'arborescence.** Les fichiers de launch demandent une FileSecurity/DACL explicite propre afin de ne pas donner les deux lanceurs aux deux comptes.

Contrôle : vérifier lecture opérateur de récupération avant de poursuivre, owner et héritage exacts, absence de groupes larges/ACE inconnues. Rollback : objet neuf laissé fermé/inactif ; pour un objet déjà créé par cette future opération et modifié ensuite, restauration de sa baseline propre uniquement. Autorisation : chemins/SID/masques/propriétaire et suppression d'héritage précisément listés, pas une approbation globale icacls.

### C07 — Copie publiée et protection des configurations/secrets

```text
Copy-Item -LiteralPath '<FICHIER_SOURCE_NON_SECRET_APPROUVE>' `
  -Destination '<FICHIER_DESTINATION_NEUF_DANS_VERSION_APPROUVEE>' -ErrorAction Stop
Get-FileHash -LiteralPath '<FICHIER_DESTINATION_APPROUVE>' -Algorithm SHA256
Get-Acl -LiteralPath '<FICHIER_DESTINATION_APPROUVE>' |
  Select-Object Owner,AreAccessRulesProtected,Access
```

Prérequis : version neuve, absence de fichier destination confirmée sans course, manifeste allowlist gelé, parents fermés, liens rejetés. Ne pas utiliser Copy-Item récursif sur C:\ANT, robocopy /COPYALL ou dépendances liées vers le dépôt. Chaque fichier doit recevoir/vérifier la DACL et le propriétaire attendus après copie ; pas de conservation aveugle de son owner source. Un remplacement de version se fait par publication neuve et sélection d'une configuration protégée revue, pas écrasement d'une version en usage.

Les configurations non secrètes sont produites dans leur sous-arbre dédié. Les fichiers de secrets **ne sont pas copiés par cette commande** : leur future injection doit être autorisée séparément et faite via procédure privée sans sortie/argument sensible, sous parent fermé puis ACL fichiers contrôlées. Aucun secret du bundle R1 à déplacer ; le rôle SQL propriétaire NOLOGIN ne reçoit aucun fichier password. Tests préalables uniquement avec sentinelles factices créées dans le lot autorisé correspondant. Rollback : désélectionner la nouvelle publication et conserver la précédente protégée, pas retour au lancement gauth/C:\ANT.

### C08 — Lancement sous identité dédiée

Choix proposé : lancement local à la demande depuis une session dédiée standard ; à défaut, lancement explicite sous credential Windows dédié. Les comptes restent désactivés jusqu'à approbation de cette phase. Activation limitée :

```text
Enable-LocalUser -Name 'ant143b_runtime' -ErrorAction Stop
Enable-LocalUser -Name 'ant143b_maint' -ErrorAction Stop
```

Exemple de changement d'identité **futur**, après tests factices et revue d'un lanceur protégé qui n'existe pas encore :

```text
$antRuntimeCredential = Get-Credential -UserName '<MACHINE>\ant143b_runtime' `
  -Message 'Identite Windows runtime dediee, saisie locale privee'
Start-Process -FilePath '<POWERSHELL_ABSOLU_VERIFIE>' `
  -Credential $antRuntimeCredential -UseNewEnvironment -WindowStyle Hidden `
  -WorkingDirectory 'C:\ANT.local\isolation-143b\<VERSION_RUNTIME_APPROUVEE>' `
  -ArgumentList '-NoProfile -File "<LANCEUR_RUNTIME_PROTEGE_APPROUVE>"' -PassThru
```

Pas de `-Verb RunAs`, `runas /savecred`, mot de passe en argv ou lancement arbitraire transmis par runtime. Ne pas cumuler avec une élévation implicite. Ne pas utiliser la commande tant que placeholders, format des arguments, droits de logon et plateforme PowerShell ne sont pas vérifiés.

**Limite importante :** `-UseNewEnvironment` ne fournit pas une allowlist absolue ; sous Windows il utilise notamment l'environnement machine. `-NoProfile` ne supprime pas celui-ci. Le lanceur protégé devra vérifier son SID/jeton avant toute action, rejeter les noms de paramètres privilégiés, puis construire l'environnement fermé du processus Node. Son import initial et celui de Node ne doivent pas être détournables par NODE_OPTIONS, NODE_PATH, PSModulePath, PATH ou DLL paths hérités. Si cette absence de chargement préalable non fiable ne peut pas être démontrée, STOP : partir d'une session dédiée propre ou concevoir un lanceur natif revu dans un lot distinct ; ne pas prétendre que cet exemple résout B1.

Le lanceur maintenance est distinct et n'injecte pas son environnement dans le runtime. Pas d'IPC raw SQL/migration exposé au runtime ; commandes de contrôle typées et principales Windows vérifiés. Aucun compte de service/tâche nouveau n'est configuré dans le plan minimal ; leur ajout nécessiterait un nouvel arbitrage exact.

Contrôle : PID/date de création/SID, environnement par noms seulement, code publié hashé, jeton non élevé, aucune connexion PG dans les essais factices. Retour arrière : interdire nouveau lancement, attendre/arrêter uniquement ses propres essais identifiés, désactiver les comptes nouveaux si approuvé. Ne pas arrêter MAIN/TEST ou un processus découvert par simple nom.

### C09 — Vérification déclarative et droits effectifs

```text
Get-Acl -LiteralPath '<OBJET_DEDIE_EXACT>' |
  Select-Object Owner,AreAccessRulesProtected,Access
icacls.exe '<OBJET_DEDIE_EXACT>' /verify
```

`/verify` contrôle la structure/canonicalité DACL, pas l'ensemble des droits effectifs du futur jeton. Compléter par interface Windows « Accès effectif » pour le SID réel et tests d'accès factices sous ce SID. Ne pas installer AccessChk ou un outil non autorisé. Examiner memberships, deny-only, privilèges, owners, parents/DELETE_CHILD, reparse et canaux de lancement. Aucun test de lecture réelle de credential pour valider ces permissions.

### C10 — Restauration de métadonnées dédiées

Exemple DACL seulement, si la baseline provient **du même objet** créé/modifié par le lot et que SID, chemin et descendants sont validés :

```text
$antRestorePath = '<OBJET_DEDIE_EXACT_PRESENT_DANS_BASELINE_APPROUVEE>'
$antSaved = Get-Content -LiteralPath '<BASELINE_METADONNEES_PRIVEE_APPROUVEE>' -Raw |
  ConvertFrom-Json
if ($antSaved.Path -cne $antRestorePath) { throw 'STOP_BASELINE_CIBLE_DIFFERENTE' }
$antRestoredAcl = Get-Acl -LiteralPath $antRestorePath -ErrorAction Stop
$antRestoredAcl.SetSecurityDescriptorSddlForm($antSaved.Sddl,
  [System.Security.AccessControl.AccessControlSections]::Access)
Set-Acl -LiteralPath $antRestorePath -AclObject $antRestoredAcl -ErrorAction Stop
```

Ne restaure pas le propriétaire par cette opération Access seule. Si changement de propriétaire approuvé : restauration séparée par SID original enregistré et autorisation dédiée ; pas de takeown global. Ne pas appliquer un fichier de baseline à une nouvelle cible au nom semblable. Un fichier neuf sans baseline antérieure est laissé inactif, pas « restauré » depuis les permissions larges de C:\ANT. Ne pas restaurer une DACL vulnérable en maintenant le runtime actif.

### C11/C12 — Désactivation et retrait contrôlés

```text
Disable-LocalUser -Name '<COMPTE_CREE_PAR_CE_LOT_SID_VERIFIE>' -ErrorAction Stop
```

Désactiver un compte n'arrête pas ses sessions/processus déjà existants : traiter uniquement les processus créés avec identité/PID/date contrôlés avant de conclure l'arrêt. Toute suppression est une opération différente :

```text
# SEULEMENT APRES autorisation de suppression, inventaire des dependances,
# controle du SID cree, absence de session et plan de conservation des preuves :
Remove-LocalUser -SID '<SID_EXACT_CREE_PAR_LE_LOT_APPROUVE>' -Confirm
```

Le SID n'est pas recréé par un nouveau compte de même nom : suppression non réversible à l'identique. Préférer désactivation et conservation jusqu'à décision. Aucune commande récursive de suppression de répertoires n'est préparée : leur retrait exigera une allowlist finale et revue des chemins absolus/liens, après conservation des preuves. Aucun DROP SQL, arrêt de service global, suppression de PGDATA ou restauration globale C:\ANT.

## 9. Services et tâches : procédure alternative future

R11 : Win32_Service et Get-ScheduledTask ont échoué via CIM. Cause précise non établie. **NON VÉRIFIÉ**, pas « aucun service/tâche ». Les méthodes suivantes ne sont ni exécutées ni essayées dans R12. Un refus impose arrêt de la méthode ; toute alternative/élévation dans une campagne future doit être expressément autorisée, jamais un contournement d'un refus Codex.

|Méthode préparée|Informations, droits et limites|Exposition et solution en cas d'échec|
|---|---|---|
|`Get-Service | Select-Object Name,DisplayName,Status`|Service Control Manager ; nom/état, pas compte ni chemin complet. Visibilité selon DACL SCM|Faible si projection limitée ; liste incomplète reste inconnue ; opérateur autorisé peut compléter autrement|
|`sc.exe query type= service state= all`|Autre client SCM, noms/états ; pas preuve d'identité de lancement|Pas de secret demandé ; un refus n'autorise pas une élévation automatique|
|`sc.exe qc '<SERVICE_CIBLE_APPROUVE>'`|Configuration du seul service identifié : compte, chemin, type. Droit SERVICE_QUERY_CONFIG|La sortie peut contenir des arguments sensibles : capture privée en mémoire, revue/expurgation autorisée, **jamais affichage brut** dans le rapport|
|`sc.exe sdshow '<SERVICE_CIBLE_APPROUVE>'`|DACL de contrôle du service, si READ_CONTROL autorisé|Vérifier runtime sans CHANGE_CONFIG/WRITE_DAC/WRITE_OWNER ; ne pas utiliser sdset. Refus = NON VÉRIFIÉ|
|`Get-ScheduledTask | Select-Object TaskPath,TaskName,State`|Inventaire via module TaskScheduler/CIM ; déjà en échec en R11|Ne pas conclure absence ; alternative future approuvée schtasks ou console locale|
|`schtasks.exe /query /fo CSV`|Alternative CLI : noms/états accessibles, visibilité dépend de l'identité|Pas `/v` pour inventaire public, pas de `/u` ou `/p`. Aucune connexion distante|
|`schtasks.exe /query /tn '<TACHE_EXACTE_APPROUVEE>' /xml`|Principal, action, arguments et working directory de la seule tâche|XML peut contenir informations sensibles : capture privée autorisée, ne publier que principal, binaire absolu sûr/hash et état de protection ; pas d'export brut en artefact dépôt|
|Console Services/Task Scheduler, consultation uniquement|Recours opérateur si CLI indisponible, selon ses droits autorisés|Aucune modification/élévation dans R12 ; pas de capture d'écran d'arguments secrets|

Les sorties sensibles potentielles de qc/XML doivent être traitées dans un lot autorisant cette revue privée, avec transcript/echo évités et absence de credential attendu en ligne de commande confirmée. Si un secret apparaît dans une configuration, ne pas l'imprimer ni le copier ; STOP et traiter l'incident dans un périmètre approuvé. Un filtre sur le nom ANT seul ne démontre pas l'absence d'un service à autre nom pointant vers le projet : compléter par inspection privée des chemins et dépendances des candidats.

Pour chaque service/tâche identifié : principal effectif et groupes, exécutable/arguments/répertoire courant, scripts/imports/DLLs, ACL du service ou de la tâche, ACL de tous les chemins et de leurs parents. Chemin avec espaces mal cité ou emplacement modifiable = blocage. Aucun réemploi d'un service/tâche historique ; ne pas créer/modifier un objet pour faire aboutir l'inventaire. Un inspecteur autorisé peut remettre une attestation expurgée ; elle doit préciser sa portée et ses refus, pas promettre une couverture exhaustive inconnue.

## 10. Tests négatifs T01–T12 — tous NON EXÉCUTÉS

Précondition commune : plan et palier de tests explicitement autorisés, vraie identité runtime dédiée non élevée, deux comptes distincts validés, code de sonde protégé, sentinelles **factices** sous ACL/propriétaire/parents équivalents aux ressources réelles. Consigner SID, groupes, droits demandés et codes d'erreur ; jamais contenu de secret. Aucun test ne cible les vraies sauvegardes ou parties MAIN/TEST.

|Test|Identité / préconditions spécifiques|Action et résultat attendu|Preuve et PASS/FAIL|Nettoyage|
|---|---|---|---|---|
|T01 Secrets migrateur|Runtime ; sentinelle maintenance et contrôle positif runtime|Tentative de lecture de la seule sentinelle privilégiée refusée ; contrôle runtime lisible|PASS refus d'accès Windows avec SID attendu et équivalence ACL réelle vérifiée sans lecture du vrai fichier ; FAIL lecture ou mauvaise identité|Fermer handles ; sentinelles conservées jusqu'à retrait approuvé|
|T02 Secrets propriétaire|Runtime ; distinguer owner SQL NOLOGIN et admin/bootstrap|Pas de credential owner LOGIN créé ; sonde admin factice inaccessible par chemin connu|PASS absence d'injection owner/admin et refus factice ; FAIL faux fichier password owner ou accès ; contrôle réel par métadonnées seulement|Idem T01 ; aucun bundle R1 manipulé|
|T03 Scripts migration|Runtime ; copie SQL factice figée|Écriture, renommage/remplacement via fichier et parent refusés|PASS contenu/hash et existence inchangés + refus ; FAIL toute modification permise|Sondes dédiées seulement ; aucune migration appliquée|
|T04 Configs privilégiées|Runtime ; config maintenance factice|Refus de modifier/remplacer config, working directory ou cible de lancement|PASS refus + hash inchangé ; FAIL détournement|Pas de config historique touchée|
|T05 ACL protégées|Runtime ; objets factices protégés|Demande WRITE_DAC / changement DACL refusée|PASS refus effectif et SDDL intact ; FAIL DACL modifiable ; pas déduit d'un simple M/RX affiché|Opérateur restaure seulement sonde si FAIL, stop avant suite|
|T06 Propriété|Runtime ; owner sonde de confiance|Demande WRITE_OWNER/changement owner refusée ; privilèges examinés|PASS owner/SDDL inchangés et pas droit de prise de propriété actif ; FAIL réussite ou jeton privilégié|Ne pas lancer takeown sur un vrai secret ; remise en état sonde approuvée|
|T07 Héritage credentials|Runtime ; injection de **fausses** variables/paths interdits par parent de test|Worker échoue avant toute connexion ; chemin privilégié/opcode inspecteur refusé ; état nominal reçoit runtime seulement|PASS noms env attendus et refus sans secret/connexion ; FAIL héritage/fallback, code chargé via NODE_OPTIONS ou double capacité|Retirer fausses variables, arrêter ses seuls enfants|
|T08 Logs/temp|Runtime ; sentinelles logs maintenance, ses propres espaces séparés|Lecture privilégiée refusée ; contenu writable runtime jamais importé/exécuté par maintenance|PASS refus/trace d'import bornée et aucune sentinelle sensible dans preuves ; FAIL fuite ou exécution indirecte|Nettoyage borné des seuls fichiers de test ; aucune lecture de log réel sensible|
|T09 Artefacts maintenance|Runtime ; version figée et manifeste|Tentative d'altérer code/import/dépendance/publication/parent rejetée|PASS hashes/code/owners inchangés, aucune liaison writable externe ; FAIL chemin modifiable ou partagé par hard link|Version gardée inerte après FAIL|
|T10 Services/tâches|Opérateur inspecte ; runtime teste les seules sondes approuvées|Impossible de modifier/demander un lancement privilégié arbitraire ; aucun service/tâche historique réutilisé|PASS inventaire suffisamment complet et ACL/essai sonde refusé ; incomplet = BLOCKED, pas PASS ; FAIL capacité obtenue|Pas de démarrage/arrêt de service historique ; retirer uniquement une éventuelle sonde expressément autorisée|
|T11 Maintenance positive|Maintenance ; compte standard, son code/config et sentinelle propres|Lecture de sa sentinelle et exécution d'une opération locale bénigne autorisée réussissent ; runtime exclu|PASS SID/mode non élevé, accès attendu et aucun fallback gauth ; FAIL verrouillage ou besoin non approuvé de privilégier le compte|Fermer sa session/sonde ; aucune migration/connexion PG pour ce test Windows|
|T12 MAIN/TEST|Opérateur ; références avant modification autorisées et baseline historique fiable|Comparer configuration/hash ; vérifier non-régression par observations passives autorisées et continuité déclarée par opérateur, sans accès données|PASS périmètre exclu des mutations, hashes identiques et contrôles de disponibilité autorisés ; non observé = NON VÉRIFIÉ, pas fonctionnement inventé ; FAIL modification/interruption imputable au lot|Aucune réparation/redémarrage implicite ; STOP et arbitrage|

Pas de simulation locale présentée comme preuve inter-identités. T11 n'est pas une preuve de migration SQL réussie ; cette preuve appartient à un futur lot PostgreSQL. T12 ne justifie pas une connexion à MAIN/TEST ; une campagne de jeu réelle ne peut être déclenchée implicitement pour ce test.

## 11. Déploiement progressif proposé

Chaque phase se termine par un **STOP de validation** ; sa réussite n'autorise jamais la suivante.

|Phase|Préconditions / autorisation propre|PASS / FAIL et STOP|Retour arrière|
|---|---|---|---|
|1 Prérequis et baseline ACL|Autoriser consultations Windows bornées et stockage privé des métadonnées C01/C02 ; compléter services/tâches, droits logon, ancêtres et outils|PASS inventaire utile complet, noms absents, cible dédiée sans reparse, baseline traçable ; accès refusé/inventaire incomplet = PARTIEL/BLOCKED ; STOP avant création|Aucune modification système ; conserver preuves privées|
|2 Identités|Validation phase 1 + autorisation des deux comptes exacts C03/C04 et memberships|PASS nouveaux SID standards désactivés, aucune appartenance privilégiée ; collision/création partielle = STOP|Désactivation/conservation ; retrait approuvé des seuls nouveaux comptes|
|3 Répertoires|Autorisation chemin neuf C05, sous parent autorisé, sans PGDATA/C:\ANT|PASS root créée par ce lot et aussitôt fermée, manifeste exact ; anomalie = STOP|Garder root inactive ; pas de suppression parent|
|4 Permissions et publication|Autorisation DACL/owners par objet C06/C07 ; copie allowlist revue|PASS matrice exacte, récupération opérateur préservée, aucune liaison writable ; FAIL/BLOCKED sinon|C10 sur seuls objets dédiés, ou conserver publication inactive|
|5 Config/secrets séparés|Autorisation configurations et **sentinelles seulement** ; vrai secret exige nouveau consentement distinct|PASS chemins/env fermés, pas de fichier admin/owner dans runtime ; aucune mutation du bundle R1 ; STOP avant secret réel|Retirer/désélectionner nouveaux fichiers factices approuvés ; pas retour à identité commune|
|6 Processus runtime|Autorisation d'activation et lancement sous SID dédié C08 ; futur code lanceur revu et testé sans PG|PASS SID/jeton/env/code corrects, pas d'exécution privilégiée indirecte ; besoins système imprévus = STOP|C11, arrêt ciblé et comptes nouveaux inactifs ; aucune intervention historique|
|7 Tests négatifs|Autorisation T01–T11 sur sondes factices et contrôles ACL réels sans lecture secret|PASS tous critères effectifs ; FAIL conservé et arrêt ; preuve manquante = BLOCKED|Conserver reproduction, refermer lanceurs, remettre les seules sondes en état|
|8 Non-régression|Autorisation T12 passive dans ses limites, baseline disponible|PASS absence de mutation historique et contrôles autorisés cohérents ; NON VÉRIFIÉ explicitement si pas de preuve de continuité|Aucun rollback global ; toute atteinte historique nécessite arbitrage|
|9 Décision B1|Revue indépendante des preuves de phases 1–8 et du code préparé corrigé dans un lot autorisé|B1 ne peut être proposé levé que sans chemin connu privilégié et avec tests sous SID réel ; sinon BLOCKED|Aucune activation PG automatique ; nouvelle demande spécifique nécessaire|

Le harnais actuel ne devient pas sûr par la seule création des comptes. Sa séparation d'opcodes/credentials/environnement et le lancement inter-identités exigent un **futur lot de code limité à B1**, à autoriser après le plan ; aucun correctif préparé dans R12. B2/B3/B4, SQL, ordonnanceur, protocole public et migration restent hors de ce lot documentaire et hors de cette séquence Windows.

## 12. Retour arrière limité et risques de transition

Ordre proposé : couper les nouveaux déclenchements → identifier et drainer/arrêter les seuls nouveaux processus → désactiver les nouveaux comptes si approuvé → préserver preuves et sentinelles → restaurer uniquement ACL/owners dédiés dont la baseline est exacte → retirer objets neufs seulement après autorisation de suppression distincte.

|Risque|Prévention et critère d'arrêt|Retour arrière limité|
|---|---|---|
|Perte d'accès fichier|FC SYSTEM/Administrators et contrôle positif avant phase suivante|Opérateur approuvé restaure la DACL dédiée, pas celle de C:\ANT ou du parent privé|
|Maintenance verrouillée|T11 positif avant injection de vrais secrets ; compte non élevé|Revoir le masque exact ou logon après arbitrage, jamais accorder FC/Administrators par facilité|
|Permissions trop larges|Allowlist SID, pas d'héritage Authenticated Users M, contrôle parents|Rendre publication inactive puis restaurer sa baseline sûre ; pas de deny global improvisé|
|Exposition pendant transition|Création sous parent fermé, pas de secret avant tests, pas de transcription sensible|Incident réel : STOP, préserver preuves expurgées, rotation future approuvée ; rollback ACL ne révoque pas un secret déjà exposé|
|Ancienne identité encore active|Inventaire processus du seul nouveau banc, SID/PID/date de création ; interdiction lancement gauth|Arrêter les seules sessions créées par ce lot ; pas de kill générique node/postgres|
|Dépendance héritée/import writable|Publication matérialisée et contrôle transitif|Désélectionner la version, conserver l'ancienne publication protégée ; pas de retour au dépôt pour la maintenance|
|Interruption MAIN/TEST|Aucune modification du dépôt, services historiques, PGDATA ou comptes existants|STOP ; pas de restauration/redémarrage automatique de MAIN/TEST|
|Suppression de compte/SID|Préférer disabled ; inventaire des dépendances et ACE|Suppression irréversible à SID égal : nouvel arbitrage, pas « recréation réparatrice »|

Ne pas proposer `icacls C:\ANT /reset /T`, `takeown /R`, robocopy /MIR sur des données ou DROP/REASSIGN OWNED SQL. Toute action irréversible, suppression récursive ou changement d'un objet historique exige un nouvel arbitrage, cible absolue vérifiée et preuve d'absence d'impact.

## 13. Risques résiduels et inconnus

- Les observations Windows citées sont celles de R11 : aucun inventaire neuf dans R12. Services/tâches, politiques locales, SID inconnus et dépendances transitives restent à vérifier.
- Le lancement inter-identités et l'environnement de démarrage ne sont pas encore implémentés/éprouvés ; Start-Process seul n'apporte pas l'isolation requise.
- Le code préparé contient toujours les accès runtime/inspecteur dans le même worker ; B1 reste BLOCKED, quels que soient les exemples de DACL.
- Un code de maintenance approuvé possède des capacités SQL puissantes ; les fonctions, CAS et fencing ne protègent pas contre son remplacement par un runtime qui pourrait modifier ses fichiers.
- Windows Administrators/SYSTEM et le propriétaire SQL restent de confiance. Une isolation résistante à leur compromission nécessiterait un autre périmètre, non promis ici.
- Aucun effet de disponibilité, performance, fonctionnement PG ou multi-processus ne peut être déduit des douze tests Windows futurs.

## 14. Autorisations à demander

Prochaine demande recommandée : **phase 1 uniquement**, consultation complémentaire Windows et baseline de métadonnées dans un emplacement privé approuvé ; préciser séparément toute élévation nécessaire. Ce rapport ne demande pas maintenant un mot de passe ni une autorisation générale d'administration.

Ensuite, décisions indépendantes : création des comptes nommés et droits logon ; création de la racine et liste exacte DACL/owners ; publication revue ; code des lanceurs et environnement fermé ; sentinelles et tests sous autre identité ; activation des comptes/lanceurs ; injection ultérieure de vrais secrets ; éventuelle tâche/service si un besoin est démontré ; retour arrière/suppressions si nécessaires. Chaque demande doit présenter les commandes finales avec placeholders remplacés par valeurs non secrètes vérifiées et le diff/manifeste correspondant.

Aucune de ces autorisations ne couvre PostgreSQL, SQL/ACL PG, migrations, scheduler persistant, ouverture multiprocessus ou modification de MAIN/TEST. B2/B3/B4 ne sont pas repris dans R12.

## 15. MAIN/TEST préservés et bilan R12

Seul fichier créé : `docs/audits/PLAN-REMEDIATION-WINDOWS-143B-R12.md`. Aucun code, test, configuration applicative ou document source antérieur modifié ; aucune lecture/manipulation de credential ou secret ; aucun changement de compte/groupe/ACL/owner/service/tâche ; aucun lancement sous autre identité ; aucun PostgreSQL ni serveur démarré, aucune base contactée.

Aucune commande système d'inventaire ou de remédiation exécutée après lecture du cahier. Aucun test Vitest/TypeScript/PG/Chrome, aucune simulation de script système. La vérification du document lui-même utilise uniquement son texte ; aucune baseline de R11 n'est présentée comme recalculée dans R12. MAIN/TEST et leurs données, processus, configurations et permissions n'ont pas été utilisés ou modifiés. Aucun état courant de leur disponibilité n'est inventé.

## 16. Verdict et STOP

**READY FOR AUTHORIZATION — plan documentaire R12 prêt à validation, en commençant par la phase 1.** Il s'agit d'une procédure revue sur documents, avec préconditions, commandes proposées, vérifications, tests et rollback ; pas d'un script testé ni d'une isolation démontrée. Les inconnus répertoriés sont des portes d'arrêt des futures phases, pas des PASS accordés.

**B1 reste BLOCKED. Déploiement persistant multiprocessus : NO-GO.** Ne pas appliquer le plan, ne pas reprendre B2/B3/B4, ne pas engager 143.C. STOP après le rapport ; attendre validation explicite.
