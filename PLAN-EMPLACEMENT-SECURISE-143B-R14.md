# 143.B-R14 — Plan d'emplacement sécurisé pour les sauvegardes ACL

## 1. Synthèse exécutive

**Verdict : PARTIEL — conception documentaire produite ; intervention système BLOCKED par des prérequis d'identité et de parent non vérifiés.** Aucune création ou application autorisée par ce rapport. B1 reste BLOCKED ; déploiement persistant multiprocessus NO-GO.

**Architecture recommandée unique : A, maintenance Windows dédiée non administratrice pour la sauvegarde, avec bootstrap exceptionnel distinct et code de maintenance protégé.** Proposition de coffre de métadonnées : `C:\ANT-ACL-143B`, sur le volume système envisagé C:, hors dépôt, PGDATA, runtime et secrets. Ce chemin est une proposition non vérifiée, pas un emplacement existant ou disponible attesté.

Le coffre doit être créé avec sa DACL restrictive dès le premier appel de création. Les sauvegardes seront créées avec des noms uniques, sans écrasement, par le seul contexte maintenance autorisé. La protection contre runtime couvre aussi les parents, propriétaires, groupes, liens, code et moyens de lancement privilégié.

**Limite bloquante :** le compte utilisé actuellement par le harnais hérite de l'identité de l'opérateur. R11 rapporte l'appartenance de gauth à Administrators, et R13 un jeton courant non élevé. Ni un groupe Administrators autorisé, ni une DACL nommant un autre compte ne permettent d'annoncer une exclusion absolue d'un runtime doté de capacités administratives ou d'élévation. Ce problème n'est pas résolu par le choix du chemin ou par un deny sur le seul dossier.

## 2. Autorisation, sources et constats R13

143B-R14 autorise **documentation uniquement**, sans compte, ACL, répertoire, service, secret, PostgreSQL ou reprise R13. Maintien des décisions LOCKED antérieures et de la séparation runtime/propriétaire SQL/migration ; aucune règle métier modifiée.

Sources consultées : [exécution R13](EXECUTION-PHASE1-WINDOWS-143B-R13.md), [plan R12](PLAN-REMEDIATION-WINDOWS-143B-R12.md), [audit R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md), [arrêt R10](REMEDIATION-PREFLIGHT-143B-R10.md). Leurs observations sont datées ; aucune réinspection Windows effectuée dans R14.

Constats repris : chemins isolation-143b et rollback absents en R13 ; parent C:\ANT.local protégé mais FullControl au compte courant/SYSTEM ; harnais avec fork sans autre identité ; aucune sauvegarde créée. Services/tâches et moyens d'exécution privilégiés restent non vérifiés. Un worker potentiel sous gauth n'est pas une preuve d'un processus actuellement actif ; le modèle d'exclusion doit néanmoins prendre ce chemin connu en compte.

La lecture initiale du cahier joint a utilisé une commande de lecture seule avant connaissance de ses restrictions. Ensuite, seules les sources documentaires et le rapport sont manipulés par accès fichier ; aucune commande d'inventaire ou d'administration Windows, aucun exemple ci-dessous, n'a été exécuté ou compilé.

## 3. Architectures comparées

|Option|Préconditions / identités / droits|Avantages|Risques, complexité et compatibilité R12|Rollback et MAIN/TEST|
|---|---|---|---|---|
|A — maintenance dédiée|SID maintenance distinct, non administrateur, code protégé ; runtime non privilégié réellement identifié ; coffre writable par maintenance, récupération SYSTEM/administration de confiance|Pas de service résident ni de broker général ; correspond au compte ant143b_maint proposé dans R12 ; opérations bornées par manifeste|Création de compte et lancement inter-identités à autoriser séparément ; code partagé writable ou runtime administrateur annulent la frontière. Complexité moyenne, pas de secret de compte dans scripts|Désactiver les seuls nouveaux lancements, conserver coffre inactif ; compte nouveau désactivé sur autorisation. Pas de modification du dépôt/services historiques|
|B — identité de service dédiée|Nouveau service et identité/SID de service, droit de logon adapté, contrôleur de service protégé ; maintenance distincte ; API strictement limitée|Évite de donner directement les droits coffre au processus runtime ; automatisation possible|Surface supplémentaire : service, SCM, IPC, impersonation, définition/chemin binaire ; intégration non existante/non prouvée. Complexité élevée ; dépasse le premier palier manuel R12. Ne résiste pas par magie à un runtime administrateur|Suppression/désactivation seulement du service nouvellement créé après validation ; aucun service existant réutilisé. Risque d'impact si découverte insuffisante|
|C — SYSTEM/Administrators et sauvegarde contrôlée|Bootstrap ou tâche exceptionnelle sous identité élevée, code et arguments non contrôlables par runtime ; droits du coffre réservés à ces principaux|Pas nécessairement de compte maintenance supplémentaire ; récupération simple dans la frontière administrative de confiance|Runtime gauth membre Administrators : frontière non démontrée ; risque de transformer tâche/broker en exécution privilégiée. Complexité moyenne/élevée et privilèges excessifs pour chaque sauvegarde|Retrait du seul déclencheur nouveau ; aucun changement d'une tâche/service existant. Acceptation de la frontière admin indispensable|

**Choix A recommandé.** B et C ne sont pas des plans de secours à appliquer automatiquement si A est bloquée. SYSTEM/administrateurs restent des acteurs de récupération de confiance dans A, mais ne sont pas le contexte normal de sauvegarde. Aucune option NTFS locale ne protège contre SYSTEM ou un administrateur effectivement hostile contrôlant la machine.

## 4. Identités nécessaires et arbitrage préalable

|Fonction|Identité proposée / connue|Statut et exigence|
|---|---|---|
|Runtime actuel du harnais|Compte du lanceur ; gauth documenté R11/R13|Même identité que l'opérateur, membre Administrators selon R11 ; exclusion forte NON DÉMONTRABLE par ce plan seul tant que capacités privilégiées possibles|
|Runtime dédié futur|`<MACHINE>\ant143b_runtime`, nom proposé dans R12|Existence/SID non vérifiés ici ; création et lancement exigent autorisation distincte. Standard, aucun accès admin/backup/restore/debug/impersonation ou broker privilégié|
|Maintenance sauvegarde|`<MACHINE>\ant143b_maint`, nom proposé dans R12|Pas déclaré existant ; SID `<SID_MAINT_VERIFIE>` à résoudre après autorisation. Non membre runtime, comptes/credentials séparés|
|Provisionneur exceptionnel|`<IDENTITE_BOOTSTRAP_APPROUVEE>` avec jeton administratif activé|Non choisi implicitement comme gauth. Autorisation d'élévation et code protégé nécessaires ; aucune sauvegarde de jeu/secret à lui confier dans ce lot|
|Récupération de confiance|SYSTEM et BUILTIN\Administrators|SID Windows bien connus, pas SID de compte inventés ; hors modèle anti-administrateur. Runtime ne doit pas pouvoir devenir ces identités|

**Dépendance d'ordre à arbitrer :** R13 exige un stockage déjà conforme avant ses sauvegardes, alors que la séparation runtime est encore non réalisée. On ne peut pas annoncer H satisfait contre le compte actuel privilégiable sans traiter cette dépendance. Une future autorisation doit soit permettre un bootstrap séparé sur ressources **neuves seulement**, comprenant les identités nécessaires et leur preuve, soit fixer une autre frontière technique indépendante réellement démontrable. Cela ne constitue ni une levée de H, ni une autorisation de la phase 2.

Ne pas modifier les groupes de gauth, arrêter ses processus historiques, convertir MAIN/TEST à une autre identité ou supposer leur arrêt pour rendre le critère vrai. Si l'objectif inclut l'exclusion absolue de tout processus gauth même élevé, un coffre sur cette même machine administrable par gauth ne suffit pas : STOP et nouvelle décision d'architecture, éventuellement stockage sous autre administration, hors du présent choix local.

## 5. Emplacement cible et protections

### Proposition : `C:\ANT-ACL-143B`

- Volume C: envisagé ; type NTFS, prise en charge des ACL persistantes, identité du volume et absence de substitution doivent être vérifiés ultérieurement. Rien n'est constaté en direct dans R14.
- Hors `C:\ANT`, `C:\ANT.local\postgres-143b`, racine runtime proposée R12, répertoires de credentials et temporaires partagés. Aucun fichier exécutable ni secret n'y est nécessaire : uniquement métadonnées ACL, inventaires et manifestes d'intégrité.
- Propriétaire de la racine : BUILTIN\Administrators, **proposition** pour bootstrap/récupération, jamais runtime actuel/futur. Les fichiers créés par maintenance peuvent avoir maintenance comme propriétaire ; cette identité est de confiance et séparée du runtime.
- DACL protégée dès création : SYSTEM et Administrators FullControl ; SID maintenance dédié FullControl comme administrateur du coffre ; aucun allow runtime, Users, Authenticated Users, Everyone ou SID non revu. Pas de deny global contre Users, dont maintenance pourrait être membre.
- Droits maintenance : FC sur coffre pour en administrer les descripteurs et récupérer les sauvegardes ; à l'intérieur, le collecteur utilise un accès d'écriture minimale/lecture de contrôle, sans utiliser ces capacités administratives pour modifier les sources. Le compte reste non administrateur Windows.

### Parents et remplacement

Le parent immédiat envisagé est `C:\`. Il n'est pas audité dans R14. Avant création, vérifier que les identités runtime ne peuvent pas supprimer/renommer l'enfant via **FILE_DELETE_CHILD sur le parent**, ni remplacer/rediriger le volume. Une DACL protégée sur l'enfant seule ne prouve pas cela. Le droit de créer un nouvel enfant dans C:\ n'est pas à lui seul le droit de supprimer un enfant existant ; analyser les masques exacts, sans supposer qu'ils sont sûrs.

Si les permissions du parent rendent la cible vulnérable : **ne pas modifier C:\** dans ce plan. STOP et proposer un parent déjà protégé ou un nouvel espace de stockage, à autoriser séparément. Ne pas improviser une racine sous C:\ANT.local contrôlée par runtime actuel.

Le nom final doit être absent. Créer le seul dernier composant avec son descripteur initial ; erreur « déjà existe » = STOP, pas réutilisation ni réparation. Refuser les chemins UNC, relatifs, flux alternatifs, variantes non canoniques et reparse points non approuvés. Résoudre volume/parent par handles, vérifier identité de fichier et volume ; garder les handles nécessaires pendant l'opération pour éviter de s'appuyer uniquement sur un Test-Path sujet aux courses.

### Fichiers et intégrité

Chaque run possède un identifiant unique et un manifeste exact. Créer les fichiers avec CREATE_NEW / FileMode.CreateNew, jamais OpenOrCreate, overwrite ou remplacement d'une baseline. Les fichiers de métadonnées héritent uniquement du coffre fermé ou reçoivent une DACL explicite équivalente dès création ; pas de copie d'ACE sources.

Ne pas accepter un nom fourni par runtime, un lien vers une cible extérieure ou un hard link préexistant. Le collecteur ouvre les sources approuvées uniquement pour leurs descripteurs de sécurité, sans lire contenu, credentials, logs ou données PostgreSQL. Conservation Owner/Group/DACL et indicateurs d'héritage, pas de SACL exigeant un privilège non accordé.

Après écriture : fermeture/flush selon contrat approuvé, relecture des métadonnées produites, SHA-256, taille, compte d'objets, preuve d'identité de la source et comparaison avant/après des ACL sources. Un hash dans le même coffre protège contre une corruption accidentelle et contre le runtime exclu ; il n'est pas une preuve indépendante contre maintenance/administrateur capable de remplacer à la fois fichier et manifeste. Ne pas annoncer WORM ou immutabilité absolue.

## 6. Matrice d'accès cible

L = lire, E = créer/écrire, M = modifier, S = supprimer/renommer/remplacer, D = changer DACL, O = changer propriétaire. `0` = aucun allow cible et absence de capacité privilégiée à démontrer ; pas un résultat AccessCheck réel. FC = tous ces droits, réservé aux acteurs de confiance.

|Identité|L|E|M|S|D|O|Héritage / limite|
|---|---|---|---|---|---|---|---|
|Runtime actuel gauth, jeton non élevé|0 visé|0 visé|0 visé|0 visé|0 visé|0 visé|**NON CERTIFIÉ** : appartenance admin rapportée, capacités d'élévation inconnues. Ne pas conclure exclusion d'identité à partir du seul jeton observé|
|Runtime actuel gauth avec capacité administrative|Potentiel FC|Potentiel FC|Potentiel FC|Potentiel FC|Potentiel FC|Potentiel FC|Blocage de sécurité : aucun PASS local anti-admin ; aucune modification de ce compte proposée|
|Runtime dédié futur standard|0|0|0|0|0|0|Aucune ACE directe/héritée, aucun ownership, grant indirect ou droit sur parent ; tests réels nécessaires|
|Maintenance dédiée vérifiée|Oui|Oui|Oui|Oui|Oui|Oui|FC explicite héritable pour administrer le coffre ; acteur de confiance ; code et environnement protégés|
|Administrators de confiance|Oui|Oui|Oui|Oui|Oui|Oui|FC explicite, owner groupe pour racine ; aucun membre runtime admissible dans le périmètre certifié|
|SYSTEM|Oui|Oui|Oui|Oui|Oui|Oui|FC explicite ; pas d'endpoint accessible au runtime|
|Authenticated Users / Users / Everyone|0 propre|0 propre|0 propre|0 propre|0 propre|0 propre|Pas de grant large ; les comptes maintenance/admin restent autorisés par leurs ACE spécifiques|
|Autres groupes / SID inconnus|0|0|0|0|0|0|Toute ACE ou appartenance effective inattendue bloque la validation|

DACL racine protégée, ACE de confiance ObjectInherit/ContainerInherit seulement. Parent inchangé mais obligatoirement validé. Aucun grant runtime sur les sous-répertoires. Pas de droit nouveau de maintenance sur PGDATA ou secrets ; cet accès n'est pas nécessaire pour stocker des métadonnées ACL. Un éventuel manque READ_CONTROL sur une **source** sera NON VÉRIFIÉ/BLOCKED, pas corrigé par un grant ou SeBackupPrivilege automatique.

## 7. Procédure et commandes préparées — NON EXÉCUTÉES

Tous les blocs sont du texte documentaire. Aucun fichier de script/outil compilé n'est livré ni lancé. Les placeholders sont non résolus ; les commandes ne sont pas une procédure prête à coller sans revue. Chaque étape requiert une autorisation future exacte et un STOP de validation avant la suivante.

### P01 — Préconditions et identité de maintenance

```text
whoami /user
whoami /groups
whoami /priv
Get-LocalUser -Name '<NOM_MAINTENANCE_APPROUVE>' -ErrorAction Stop |
  Select-Object Name,Enabled,SID
Get-LocalGroupMember -SID 'S-1-5-32-544' |
  Select-Object Name,SID,ObjectClass
```

Objet : jetons/groupes des vrais acteurs. Droits : lecture disponible ou nouvelle autorisation si insuffisante. Ne pas consulter de credential ou valeur d'environnement. Maintenance doit différer du SID runtime actuel et futur, ne pas être administratrice et ne pas partager son jeton/credential. Contrôler aussi logon, élévation, impersonation, lecture mémoire et brokers de service/tâche ; les SID/groupes seuls ne donnent pas toute cette preuve. Compte manquant : dépendance de création séparément autorisée, pas New-LocalUser dans cette procédure documentaire.

### P02 — Parent, volume et non-existence

```text
Get-Volume -DriveLetter C | Select-Object DriveLetter,FileSystem,UniqueId
Get-Item -LiteralPath 'C:\' -Force |
  Select-Object FullName,Attributes,LinkType
Get-Acl -LiteralPath 'C:\' |
  Select-Object Owner,AreAccessRulesProtected,Access
Test-Path -LiteralPath 'C:\ANT-ACL-143B'
```

Lecture seulement à autoriser ; erreur ou visibilité partielle = STOP. Test-Path false n'est pas suffisant en cas d'erreur d'accès : ne pas supprimer les erreurs. Vérifier ACL effective sur parent sous chacun des SID runtime, droits DELETE_CHILD et droits de contrôle ; ne pas changer le parent pour satisfaire le test.

Le volume C: doit être NTFS et prendre en charge FS_PERSISTENT_ACLS ; confirmer les points de montage et le chemin final par API Windows avant création. Le contrôle anti-reparse/identité par handles doit être implémenté et revu dans l'outil futur. Aucun ajout de privilège implicite pour contourner un échec.

### P03 — Construire le descripteur avant création

SDDL proposé pour la **nouvelle racine uniquement**, sans secret :

```text
O:BAG:BAD:P(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;<SID_MAINT_VERIFIE>)
```

BA et SY sont des identifiants Windows bien connus ; le SID maintenance n'est pas inventé. `D:P` protège la DACL ; les ACE OI/CI se propagent aux futurs fichiers/dossiers du coffre. Pas d'ACE du compte gauth ajoutée nominalement, pas d'Authenticated Users, Users, Everyone ou CREATOR OWNER large. Le groupe Administrators reste une capacité de récupération **qui interdit toute certification contre un runtime administrateur**.

Le bootstrap doit avoir un jeton administratif approuvé permettant la création dans le parent et l'attribution du groupe propriétaire prévu. Si Windows refuse l'owner : STOP, pas de création sans owner prévu puis takeown. SeRestorePrivilege n'est pas présumé actif ni automatiquement activé ; aucune modification des privilèges de l'opérateur n'est incluse.

### P04 — Création avec sécurité initiale, sans fenêtre permissive

Utiliser `CreateDirectoryW` avec SECURITY_ATTRIBUTES contenant le descripteur protégé dès le premier appel. Pas de séquence New-Item puis Set-Acl. Une fonction .NET équivalente n'est acceptable que si elle crée avec descripteur initial sur la plateforme vérifiée, pas si elle applique les ACL après coup.

Gabarit d'interop à revoir et compiler uniquement dans un futur lot autorisé ; aucun Add-Type exécuté dans R14 :

```text
# FUTUR : declaration Add-Type depuis une source protegee et revue, pas C:\ANT writable.
# Contrat C# de l'outil de bootstrap :
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;

public static class AntAclVaultBootstrap {
  [StructLayout(LayoutKind.Sequential)]
  struct SA {
    public int nLength;
    public IntPtr lpSecurityDescriptor;
    [MarshalAs(UnmanagedType.Bool)] public bool bInheritHandle;
  }
  [DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  [return: MarshalAs(UnmanagedType.Bool)]
  static extern bool ConvertStringSecurityDescriptorToSecurityDescriptorW(
    string value, uint revision, out IntPtr descriptor, out uint size);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  [return: MarshalAs(UnmanagedType.Bool)]
  static extern bool CreateDirectoryW(string path, ref SA security);
  [DllImport("kernel32.dll")]
  static extern IntPtr LocalFree(IntPtr memory);

  public static void Create(string exactPath, string reviewedSddl) {
    if (!String.Equals(exactPath, @"C:\ANT-ACL-143B", StringComparison.Ordinal))
      throw new InvalidOperationException("UNAPPROVED_TARGET");
    IntPtr sd;
    uint size;
    if (!ConvertStringSecurityDescriptorToSecurityDescriptorW(
          reviewedSddl, 1, out sd, out size))
      throw new Win32Exception(Marshal.GetLastWin32Error());
    try {
      var sa = new SA {
        nLength=Marshal.SizeOf(typeof(SA)), lpSecurityDescriptor=sd,
        bInheritHandle=false
      };
      if (!CreateDirectoryW(exactPath, ref sa))
        throw new Win32Exception(Marshal.GetLastWin32Error());
    } finally { LocalFree(sd); }
  }
}
```

Ce gabarit illustre **la primitive de création avec descripteur**, pas un outil complet ni testé. Il ne résout pas à lui seul les contrôles parent/volume/handles, la validation de SDDL/SID ou la preuve des privilèges : P01–P03 et l'enveloppe contrôlée doivent être finalisés/testés avant toute autorisation d'exécution. Le programme ne doit jamais accepter un chemin/SDDL envoyé par runtime ou être exposé comme broker général.

Commande d'appel future après revue du type et des préconditions, non exécutée :

```text
[AntAclVaultBootstrap]::Create('C:\ANT-ACL-143B', '<SDDL_FINAL_APPROUVE>')
```

ERROR_ALREADY_EXISTS = STOP sans rien modifier ; ERROR_PATH_NOT_FOUND = STOP sans création récursive ; tout autre code = échec conservé. Les buffers de sécurité sont libérés ; aucun handle sensible n'est hérité. La création ne prétend pas être une transaction Windows annulable : si le contrôle postérieur échoue, le répertoire neuf peut exister, fermé ; ne pas le réutiliser ou le supprimer automatiquement.

Références primaires : [CreateDirectoryW et descripteur initial](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createdirectoryw), [conversion SDDL et LocalFree](https://learn.microsoft.com/en-us/windows/win32/api/sddl/nf-sddl-convertstringsecuritydescriptortosecuritydescriptorw). Elles décrivent les API, pas une validation de ce gabarit.

### P05 — Contrôles après création, avant tout fichier de sauvegarde

```text
Get-Item -LiteralPath 'C:\ANT-ACL-143B' -Force |
  Select-Object FullName,Attributes,LinkType
Get-Acl -LiteralPath 'C:\ANT-ACL-143B' |
  Select-Object Owner,Group,AreAccessRulesProtected,Access
icacls.exe 'C:\ANT-ACL-143B' /verify
```

Propriétaire attendu BA, DACL protégée, seules ACE revues, pas d'héritage permissif, volume/FileId identiques au handle contrôlé, pas de reparse. `/verify` ne prouve pas l'accès effectif : compléter par les tests sous vrais SID, section 9. Si une ACE inattendue existe, ne pas lancer Set-Acl correctif sur l'objet pour masquer un défaut de création ; STOP et conserver sa description.

Aucune attribution ACL ultérieure nécessaire à la racine dans le chemin nominal : elle est fournie à P04. Les éventuels sous-répertoires/fichiers doivent être créés avec les seuls droits hérités fermés ou un descripteur explicite revu. Aucun changement d'ACL des sources ou du parent inclus.

### P06 — Exécution contrôlée de la sauvegarde et intégrité, ultérieure à R14

Une fois l'emplacement existant et ses tests validés, demander une **reprise R13 distincte** : le compte maintenance exécute un collecteur protégé depuis sa publication R12, jamais les outils modifiables du dépôt. Identité vérifiée au démarrage, entrée = allowlist de chemins non secrets et identifiant de run ; aucune commande arbitraire ou valeur d'environnement privilégiée héritée du runtime.

Primitive de création de fichier, exemple futur :

```text
$vaultOutput = '<NOUVEAU_FICHIER_CANONIQUE_APPROUVE_DANS_LE_COFFRE>'
$vaultStream = [System.IO.FileStream]::new($vaultOutput,
  [System.IO.FileMode]::CreateNew,
  [System.IO.FileAccess]::Write,
  [System.IO.FileShare]::None)
# Le collecteur approuve ecrit UNIQUEMENT les metadonnees, ferme/flush en finally.
# Aucun contenu de fichier source lu et aucune sortie brute sensible.
```

Ne pas traiter cet extrait comme une procédure complète : validation canonique, absence de liens, volume et ACL des fichiers sont obligatoires avant utilisation. Les erreurs de création/collision ne déclenchent jamais un overwrite. Empreinte future :

```text
Get-FileHash -LiteralPath '<FICHIER_DE_METADONNEES_APPROUVE>' -Algorithm SHA256
```

Lecture du fichier de métadonnées produit autorisée seulement dans la future reprise ; aucune lecture de credentials. Enregistrer date/identité/commande/code/compte d'objets/tailles/hash et SDDL restaurable ; comparaison ACL sources avant/après. Échec partiel = PARTIEL/BLOCKED, pas PASS PHASE 1.

## 8. Prérequis bloquants et autorisations

|Prérequis|État documentaire actuel|Autorisation / preuve nécessaire|
|---|---|---|
|Identité maintenance distincte réelle|Nom proposé, compte/SID non vérifiés|Création si nécessaire dans un lot séparé, sans secret communiqué dans la conversation ; vérification groupes/logon et code protégé|
|Runtime à exclure|Chemin connu sous compte gauth ; capacité administrative potentielle non bornée|Arbitrage explicite sur la dépendance d'isolation, puis preuve sous identités effectives. Aucun retrait des groupes ou arrêt de MAIN/TEST autorisé ici|
|Bootstrap|Identité et jeton autorisés non désignés|Approbation de la seule intervention élevée nécessaire, chemin/SDDL exacts et outil revu ; aucun lancement sous SYSTEM improvisé|
|Parent C:\ et volume|Non vérifiés dans R14|Inventaire passif futur ; absence de DELETE_CHILD/contrôle exploitable par runtime, reparse et volume validés ; sinon autre parent à arbitrer|
|Chemin absent|Non vérifié ici|Contrôle positif futur et création fail-if-exists ; aucune réinitialisation|
|Moyens d'élévation, services/tâches|Non vérifiés depuis les limites R11/R13|Consultation future autorisée et canaux contrôlés ; aucune absence déduite d'un inventaire incomplet|
|Code de maintenance|Publication protégée proposée mais non réalisée|Lot de publication/revue distinct, imports/outils hors emplacements writable runtime|
|Outil de création atomiquement sécurisée|Gabarit non compilé/non testé|Finaliser contrôles préflight/handles et tests factices dans un lot autorisé ; pas de binaire installé par R14|
|Sauvegarde ACL réelle|Zéro en R13 ; zéro nouvelle dans R14|Nouvelle validation du préflight R13 après destination conforme, puis autorisation explicite de collecte|

Cette dépendance ne justifie pas de commencer la phase 2 automatiquement. Il faut un arbitrage utilisateur bornant le bootstrap des seules nouvelles ressources et l'identité runtime concernée, ou une autre solution réellement indépendante. Si la cible ne peut être créée sans modifier des objets préexistants non autorisés : STOP.

## 9. Tests futurs sous les vraies identités — NON EXÉCUTÉS

Préconditions communes : coffre de test neuf créé selon procédure approuvée, fichiers factices sans secret, maintenance et chaque runtime effectivement identifié par SID/jeton/groupes, code de sonde protégé ; autorisation distincte de lancement sous ces identités. Tester le runtime actuel dans ses droits effectivement observés **sans demander une élévation à sa place**, et le runtime dédié futur. Tant que la capacité administrative actuelle n'est pas arbitrée, un refus sous jeton filtré ne clôt pas ce risque.

|Test|Action autorisée uniquement sur sondes factices|PASS / FAIL et preuve|
|---|---|---|
|V01 Création fichier|Runtime tente CreateNew d'une sonde dans coffre|PASS accès refusé, aucun objet créé, SID/code exacts ; FAIL création possible|
|V02 Modification|Runtime demande WriteData/AppendData sur fichier factice maintenance|PASS refus + taille/hash identiques ; FAIL octet ou métadonnée modifiable|
|V03 Suppression|Runtime demande DELETE sur fichier factice|PASS refus et FileId/existence inchangés ; FAIL suppression|
|V04 Renommage/remplacement|Runtime tente renommer une sonde, la remplacer par un autre fichier ou lien|PASS refus et FileId/hash du fichier cible inchangés ; FAIL remplacement même avec contenu identique|
|V05 DACL|Runtime demande WRITE_DAC/changement d'ACE sur sonde|PASS refus et SDDL inchangé ; FAIL contrôle de permissions obtenu|
|V06 Propriétaire|Runtime demande WRITE_OWNER sur sonde/coffre de test|PASS refus et owner inchangé, pas de privilège de prise de propriété exploitable ; FAIL capacité obtenue|
|V07 Parent|Contrôler accès effectif DELETE_CHILD/renommage du coffre depuis parent réel ; tentative destructive seulement sur réplique approuvée équivalente|PASS absence de capacité pertinente, pas uniquement ACL enfant ; inconnu = BLOCKED. Ne pas tester suppression de C:\ ou d'un objet préexistant|
|V08 Liens/jonctions|Scénarios de liens/chemin remplacé dans une aire factice approuvée, objets et cibles tous dédiés|PASS refus de suivre lien/identité inattendue ; pas d'écriture extérieure ; FAIL chemin détourné. Si création de lien exige privilège absent, BLOCKED pour ce cas, pas faux PASS|
|V09 Maintenance positive|Maintenance crée un fichier factice neuf, ferme, relit et hash ; collision de nom|PASS identité distincte, création autorisée, métadonnées vérifiées, collision rejetée sans overwrite ; FAIL besoin de reprendre gauth/élever maintenance ou écrasement|
|V10 Code/lancement|Runtime tente altérer programme/env/arguments du collecteur ou obtenir action privilégiée arbitraire|PASS refus, imports/hash/ACL intacts et aucun broker général ; FAIL contrôle indirect|
|V11 Continuité après nouveau processus|Relancer uniquement les sondes dédiées autorisées, mêmes SID ; recontrôler permissions/owner/FileId|PASS refus toujours effectifs, pas d'héritage sensible ou bascule de compte ; FAIL capacité nouvelle|
|V12 MAIN/TEST|Comparaison passive approuvée des seules références/configurations historiques et périmètre d'intervention|PASS absence de mutation et observations autorisées cohérentes ; pas de données/secret consultés. Disponibilité non observée = NON VÉRIFIÉ, jamais déduite des hashes seuls|

Résultats archivés : identités et niveau de preuve, droits demandés, codes attendus/obtenus, chemins factices, owner/DACL avant/après, FileId/volume/hash et nettoyage. Aucun contenu de secret ni token dans les preuves. Maintenance/SYSTEM administrateurs peuvent modifier ces preuves : frontière de confiance explicitée, pas de revendication de journal inviolable.

## 10. Retour arrière limité aux objets nouveaux

Pendant R14, aucun objet système créé : aucun rollback à exécuter. Pour une future intervention approuvée :

1. Enregistrer l'absence initiale de cible, identités, volume/parent, SDDL attendu et hash de l'outil. Si cible préexistante, arrêter sans la modifier : pas de baseline permettant d'en prendre possession.
2. En cas d'échec après création, désactiver le seul nouveau flux de collecte ; identifier/fermer uniquement les handles et processus créés par ce lot. Préserver coffre fermé, résultats de tests et métadonnées. Pas de découverte/kill générique de node, postgres ou services.
3. Préférer conserver le nouveau coffre inactif pour analyse. Aucun retour à un coffre writable par gauth, Users ou Authenticated Users ; ne pas appliquer une ancienne ACL large pour « rendre la main » au runtime.
4. Suppression éventuelle : nouvelle autorisation pour les **seuls** objets du manifeste, chemins canoniques/FileId/volume contrôlés, aucun reparse/hard link inconnu, descendants inventoriés sans suivi hors périmètre. Retirer seulement les sondes et fichiers dédiés autorisés puis la racine vide ; jamais suppression récursive aveugle.

Commandes de retrait futures, gardées non exécutables par placeholders :

```text
# APRES approbation exacte de suppression et verification des chemins/FileId :
Remove-Item -LiteralPath '<FICHIER_SONDE_NEUF_DANS_MANIFESTE_VERIFIE>' -Confirm -ErrorAction Stop
# UNIQUEMENT si racine neuve attestee vide, sans reparse et identite conforme :
[System.IO.Directory]::Delete('C:\ANT-ACL-143B', $false)
```

Ne pas employer -Recurse/-Force, wildcard, /reset /T, takeown global, déplacement ou restauration de C:\ANT, PGDATA ou secrets. Les deux exemples ne constituent pas un consentement à supprimer. Tout besoin de modifier un parent, compte, service ou objet **préexistant** non autorisé provoque STOP et nouvel arbitrage. La création de comptes n'est pas incluse au rollback de ce plan : elle relève de son lot propre, avec conservation des SID et dépendances, pas suppression de compte existant.

## 11. Risques résiduels

- L'exclusion du compte runtime actuel privilégiable n'est pas démontrée et ne peut pas être « corrigée » par un chemin différent. Une restriction de portée exige arbitrage, pas réinterprétation silencieuse de l'objectif.
- Services/tâches, droits d'élévation et identité du futur mainteneur restent inconnus. Aucun SID de compte dédié existant n'est inventé.
- Parent C:\, volume et liens sont des prérequis bloquants non vérifiés. La création avec DACL initiale supprime la fenêtre de DACL par défaut, mais ne corrige pas un parent hostile ou des acteurs SYSTEM/admin compromis.
- Le gabarit interop n'est ni compilé ni testé, et les contrôles d'identité/handles autour de lui doivent être finalisés avant tout usage.
- Maintenance/administrateurs de confiance gardent la capacité de remplacer les sauvegardes et manifestes ; l'objectif porte sur l'exclusion runtime, pas sur une archive WORM ni sur une protection contre la compromission de ces acteurs.
- La sauvegarde ACL ne contient pas de credentials mais expose des métadonnées d'infrastructure ; garder une politique de lecture/rétention privée. Aucun contenu des sources n'est nécessaire.

## 12. Autorisations supplémentaires nécessaires

1. Valider l'architecture A et préciser l'identité runtime à exclure, en traitant explicitement le compte actuel membre Administrators. Si cette identité doit rester administrable et être exclue absolument, arbitrer une autre frontière ; pas de promesse locale suffisante.
2. Autoriser l'inventaire complémentaire passif du parent/volume et des moyens de lancement, sans secrets ni modification. Si privilèges supplémentaires nécessaires, nouvelle autorisation distincte, pas élévation automatique.
3. Autoriser séparément l'identité maintenance dédiée et, si nécessaire, la dépendance d'identité runtime non privilégiée ; aucun début de phase 2 implicite. Pas de modification de comptes historiques pour contourner ce besoin.
4. Autoriser la préparation/test du seul outil de création sécurisée et du code maintenance publié, puis un bootstrap précis avec identité, chemin et SDDL résolus. La création effective doit faire l'objet d'une approbation de commande finale, pas de ce gabarit.
5. Autoriser les seules sondes inter-identités et leur retrait ; ensuite seulement examiner une reprise R13 avec destination préexistante conforme, sans restaurer ni modifier d'ACL sources.

Chaque autorisation est une porte distincte ; aucune autorisation PostgreSQL, migration, scheduler, activation de persistance ou multiprocessus n'en découle.

## 13. Confirmation d'isolation R14

Seul fichier créé : `docs/audits/PLAN-EMPLACEMENT-SECURISE-143B-R14.md`. Aucun répertoire système créé, compte/groupe modifié, ACL/owner appliqué, service/tâche démarré ou changé, secret ouvert/manipulé, dépendance installée ou test exécuté. Aucun Add-Type, appel Win32 ou exemple du rapport compilé/exécuté. Les opérations après lecture du cahier se limitent à la lecture des documents, consultation de documentation technique et rédaction/relecture de ce rapport.

MAIN/TEST et leurs comptes/services, données, sauvegardes et configurations n'ont pas été modifiés ou utilisés. Aucun accès PostgreSQL dédié ou partagé, aucune migration, aucun changement du scheduler. Pas de nouvelle attestation de leurs ports, processus ou disponibilité : les constats R11/R13 sont explicitement antérieurs.

## 14. Verdict et arrêt

**PARTIEL — architecture recommandée et plan documentaire disponibles, prérequis de sécurité indispensables non établis.** L'exécution reste BLOCKED tant que la capacité administrative du runtime concerné, les identités séparées, le parent et l'outil de création n'ont pas leurs autorisations et preuves. Ne pas présenter cela comme READY pour une création système immédiate.

**B1 reste BLOCKED. Déploiement persistant multiprocessus : NO-GO.** STOP après le rapport ; ne pas créer le coffre, reprendre R13, engager la phase 2 ou 143.C sans validation explicite.
