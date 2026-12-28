# 143.B-R13 — Phase 1 Windows : exécution interrompue au préflight

## 1. Synthèse exécutive

**Verdict : BLOCKED. Aucune sauvegarde ACL créée.** Les conditions G et H du préflight ne peuvent pas être satisfaites avec l'emplacement proposé dans R12 et les identités actuellement connues.

- `C:\ANT.local\isolation-143b` et son sous-répertoire `rollback` sont absents aux chemins exacts contrôlés : Get-Item renvoie ItemNotFoundException / PathNotFound.
- Le parent existant `C:\ANT.local` a une DACL protégée accordant FullControl au compte courant et à SYSTEM. Le compte courant est celui qu'hériterait un worker lancé par le harnais actuel. Ce parent ne démontre donc aucune séparation d'écriture entre opérateur et runtime.
- Aucun autre emplacement préexistant conforme n'est identifié et vérifié dans le périmètre documentaire retenu. Il ne s'agit pas d'une affirmation d'absence de tout emplacement sûr sur la machine : aucune recherche générale hors périmètre n'a été faite.

Application du STOP explicite R13 : aucun nouveau répertoire, aucune modification de permissions, aucune sauvegarde dans le dépôt ou dans un temporaire de substitution. **Seul ce rapport de blocage est créé**, comme demandé en cas d'échec du préflight.

## 2. Autorisation et sources

143B-R13 LOCKED autorise inventaire passif et sauvegardes de descripteurs de sécurité uniquement après validation complète du préflight. Il n'autorise ni préparation système d'un emplacement, ni modification d'ACL/owner, ni création de compte, ni accès PostgreSQL. La phase 2 n'est pas autorisée.

Références consultées :

- [Plan R12](PLAN-REMEDIATION-WINDOWS-143B-R12.md), notamment architecture, arborescence, matrice NTFS et phase 1.
- [Audit R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md), identités et ACL observées antérieurement.
- [Remédiation R10](REMEDIATION-PREFLIGHT-143B-R10.md), STOP sur la séparation effective des credentials.
- [Préflight R9](PREFLIGHT-POSTGRESQL-143B-R9.md), frontières de rôles et interdiction de toute exécution PG implicite.

Les observations historiques de ces rapports ne sont pas des contrôles réexécutés automatiquement dans R13. Les seules observations nouvelles sont celles précisément détaillées ci-dessous. Stack, règles LOCKED, propriétaire SQL NOLOGIN, CAS/fencing/ledger et contraintes MAIN/TEST restent inchangés.

## 3. Préflight exécuté

|Condition R13|Contrôle réalisé / résultat|Statut|
|---|---|---|
|A Identité courante|whoami /user et WindowsIdentity.GetCurrent : compte local gauth, SID en section 4|PASS inventaire|
|B Groupes/privilèges sans élévation|Groupes pertinents du jeton, contrôle IsInRole Administrators, whoami /priv ; aucune élévation|PASS inventaire limité au jeton courant|
|C Chemins concernés|Chemins proposés exacts isolation-143b et rollback contrôlés ; parent C:\ANT.local inspecté ; aucune récursion|PASS de constat d'absence ; prérequis de destination non satisfait|
|D MAIN/TEST exclus des modifications|Opérations limitées aux lectures documentaires, métadonnées de préflight et création du présent rapport|PASS de périmètre ; aucune disponibilité historique réattestée|
|E Emplacement proposé|R12 désigne rollback dans la nouvelle arborescence isolation-143b|BLOCKED : absent|
|F Séparation dépôt/cluster/secrets/runtime|Le chemin proposé est extérieur à C:\ANT et au PGDATA, mais il n'existe pas ; absence de droit runtime non démontrée|BLOCKED pour validation complète|
|G Emplacement déjà existant et protégé|Get-Item renvoie PathNotFound aux deux chemins ; pas de DACL de destination à examiner|BLOCKED|
|H Aucun worker runtime ne peut y écrire|Harnais actuel fork sans changement d'identité ; parent accorde FC au compte opérateur/runtime potentiel ; aucune destination distincte conforme vérifiée|BLOCKED : garantie non établie|
|I Création des seuls fichiers sans changement ACL|Pas de destination admissible ; aucune tentative de création|NON VÉRIFIÉ, non tenté|

Le plan R12 proposait la création d'une nouvelle arborescence dans des phases ultérieures. R13 exige désormais une destination **préexistante** et interdit d'en créer une puis de la sécuriser. Le périmètre R13 le plus restrictif est appliqué : la proposition de R12 ne vaut pas autorisation de création dans R13.

## 4. Identité et groupes pertinents

Identité nouvelle vérifiée : `LAPTOP-TE0A1DHA\gauth`, SID `S-1-5-21-1919595951-1657392031-4182755063-1001`.

Groupes pertinents remontés par le jeton courant : Everyone (`S-1-1-0`), Users (`S-1-5-32-545`), INTERACTIVE (`S-1-5-4`), Authenticated Users (`S-1-5-11`). Le test WindowsPrincipal.IsInRole(Administrator) retourne **false** : pas de jeton administrateur activé pour ce préflight. `whoami /priv` retourne SeChangeNotifyPrivilege activé ; aucun autre privilège n'est listé dans cette sortie.

L'appartenance du compte au groupe Administrators avait été observée en R11 ; elle n'est pas relue depuis la base des groupes dans R13. Elle ne contredit pas l'absence d'un jeton élevé constatée ici. Aucun inventaire neuf exhaustif des comptes ou groupes, aucune valeur d'environnement ni information d'authentification n'est collecté après le STOP de destination.

Le début de `tests/persistence143b/run-r8.mjs` a été relu sans import/exécution : sa création de worker utilise fork sans identité Windows distincte. Cela établit un chemin d'exécution **potentiel** sous le compte du lanceur. Aucun worker actif n'est identifié, lancé ou inspecté dans ce lot ; ne pas transformer cette capacité potentielle en affirmation de présence d'un processus réel.

## 5. Services et tâches planifiées

**NON VÉRIFIÉS dans R13 : préflight interrompu avant cet inventaire.** Get-Service, sc.exe query/qc, Get-ScheduledTask et schtasks.exe /query n'ont pas été exécutés dans cette reprise.

Les échecs CIM documentés en R11 restent des observations antérieures. Aucun résultat d'alternative n'est inventé ; pas de conclusion « aucun service/tâche A.N.T. ». Aucune élévation demandée et aucun refus contourné. Les identités de service/tâche pertinentes restent à établir après déblocage, avec filtrage préalable des sorties sensibles.

## 6. Inventaire NTFS nouveau et périmètre non parcouru

Seul le parent de l'emplacement candidat a fait l'objet d'une nouvelle lecture DACL. Aucun fichier de secret ni contenu de log/configuration privée n'a été ouvert.

|Objet|Propriétaire / héritage / ACE nouvelles observées|Lecture / écriture / contrôle|Statut|
|---|---|---|---|
|`C:\ANT.local`|Propriétaire gauth ; AreAccessRulesProtected=true ; ACE gauth FullControl et SYSTEM FullControl|FC autorise lecture, écriture, modification et contrôle DACL/propriétaire pour ces identités, indépendamment du grant Administrators ; aucun test d'accès réel sous worker|PASS inventaire de métadonnées ; inadapté comme preuve de séparation opérateur/runtime|
|`C:\ANT.local\isolation-143b`|PathNotFound ; owner/ACE sans objet|Aucun dossier créé, aucun droit proposé appliqué|BLOCKED pour usage comme destination|
|`C:\ANT.local\isolation-143b\rollback`|PathNotFound ; owner/ACE sans objet|Aucun dossier créé|BLOCKED pour usage comme destination|

La sortie Select-Object de cette lecture du parent donne Owner, protection d'héritage et AccessToString ; les détails de propagation et un SDDL restaurable n'ont **pas été sauvegardés**. Les détails d'ACE explicites/héritables cités en R11 ne sont pas assimilés à une nouvelle sauvegarde dans R13.

Les sources à sauvegarder après préflight — C:\ANT, scripts/configurations identifiés, répertoire SQL préparé, harnais, PGDATA et emplacements privés documentés — ne font pas l'objet d'un nouvel inventaire exhaustif R13. Aucun parcours récursif, suivi automatique de junction/lien, inspection des profils ou recherche de secrets n'est effectué pour contourner le blocage.

## 7. Emplacement sécurisé retenu

**Aucun emplacement retenu.** Le candidat documentaire est absent. Le parent n'est pas utilisé comme substitut ; il appartient aussi au contexte du runtime potentiel et contient les emplacements privés dédiés déjà documentés. Ni le dépôt C:\ANT, ni un temporaire, ni le cluster, ni un répertoire de secrets ne sont utilisés pour enregistrer des descripteurs restaurables.

Une simple création sous le parent avec les mêmes grants gauth/SYSTEM ne satisfait pas automatiquement la condition H : les workers actuels hériteraient du SID gauth. Un stockage où le même SID peut écrire et contrôler les ACL ne démontre pas son exclusion des écritures runtime. Il faut une autorisation distincte et une conception de la frontière d'écriture, pas seulement un nom de dossier différent.

## 8. Sauvegardes créées et empreintes

**Nombre de sauvegardes ACL créées : 0.** Aucun icacls /save, export SDDL, fichier de baseline ou test de création n'a été exécuté. Aucun répertoire créé. Aucun fichier de sauvegarde existant écrasé.

|Champ de preuve demandé|Résultat|
|---|---|
|Identifiant unique de sauvegarde / date de création|NON APPLICABLE : pas de sauvegarde|
|Source/destination/commande de sauvegarde|NON APPLICABLE ; candidat et lectures documentés ci-dessus|
|Code de sortie de sauvegarde|NON APPLICABLE ; aucun programme de sauvegarde lancé|
|Nombre d'objets couverts par sauvegarde|0|
|SHA-256 de fichier produit|NON APPLICABLE ; aucune empreinte de sauvegarde inventée|
|Vérification d'intégrité|NON APPLICABLE ; pas de fichier produit|

La commande de lecture groupée du préflight a terminé avec exit code 0 parce que les erreurs PathNotFound ont été capturées et rapportées objet par objet. Cet exit code **ne signifie pas PASS du préflight** ; les deux absences sont les résultats métier bloquants.

## 9. Matrice de traçabilité

|ID|Ressource|Inventaire R13|Sauvegarde|Intégrité|Statut|
|---|---|---|---|---|---|
|R13-01|Identité/jeton courant|Effectué, limité aux données en section 4|NON APPLICABLE|NON APPLICABLE|PASS inventaire limité|
|R13-02|C:\ANT.local, parent candidat|Owner/DACL/protection lus|Non créée : pas destination admissible|NON APPLICABLE|PASS inventaire ; séparation d'écriture BLOCKED|
|R13-03|isolation-143b|Chemin exact absent|Non créée|NON APPLICABLE|BLOCKED|
|R13-04|isolation-143b\rollback|Chemin exact absent|Non créée|NON APPLICABLE|BLOCKED|
|R13-05|C:\ANT et scripts/configurations sources prévus R12|Pas de nouvel inventaire ACL après STOP|Non créée|NON APPLICABLE|NON VÉRIFIÉ dans R13|
|R13-06|SQL/harnais préparés|Début de runner relu pour identité de fork ; pas inventaire NTFS exhaustif|Non créée|NON APPLICABLE|PARTIEL documentaire, ACL NON VÉRIFIÉES dans R13|
|R13-07|PGDATA, fichiers credentials/log dédiés|Aucune ouverture ni nouvelle lecture ACL après STOP|Non créée|NON APPLICABLE|NON VÉRIFIÉ dans R13|
|R13-08|Services/tâches A.N.T.|Non exécuté après STOP|NON APPLICABLE|NON APPLICABLE|NON VÉRIFIÉ|
|R13-09|MAIN/TEST et parties|Pas d'accès de données ni de modification ; pas de diagnostic de fonctionnement|NON APPLICABLE|NON APPLICABLE|Préservés par périmètre ; état courant NON VÉRIFIÉ|

## 10. Comparaison ACL avant/après et limites

Aucune opération de modification d'ACL/owner ou sauvegarde n'a été exécutée. La comparaison « avant/après sauvegarde » est **NON APPLICABLE**, puisque la sauvegarde n'a pas commencé. Aucune paire de descripteurs n'est inventée. Les ressources sources non inventoriées ne sont pas déclarées « contrôlées inchangées » sur la base d'une mesure inexistante.

Les preuves d'absence d'intervention sont le périmètre des outils effectivement utilisés : lectures documentaires, whoami, interrogation du jeton, Get-Item des deux candidats et Get-Acl du parent, puis création du seul rapport. Aucun Set-Acl, icacls modificatif, New/Set/Remove-LocalUser, commande de groupe, sc modificatif, schtasks modificatif ou outil PostgreSQL exécuté.

Limites : aucun emplacement alternatif approuvé/inspecté ; aucun compte runtime isolé testé ; services/tâches non vérifiés ; pas de baseline ACL restaurable ; aucune garantie PostgreSQL ou multiprocessus nouvelle. Un résultat antérieur de test ne clôt aucune de ces limites.

## 11. Confirmation MAIN/TEST

Aucune partie, sauvegarde, base ou session MAIN/TEST consultée ; aucun service démarré/arrêté, aucun processus historique modifié, aucune configuration/permission de leurs ressources changée. Aucune migration, lecture de credentials ou valeur d'environnement sensible ; aucun lancement sous autre identité ; aucune installation ; aucun PostgreSQL partagé ou dédié contacté.

Seul ce rapport est créé dans le dépôt conformément à l'exception de rapport de blocage. Il ne contient ni secret ni contenu de fichier privé. Aucun processus de test créé, aucun port occupé par cette reprise, aucun nettoyage de serveur nécessaire. Aucune attestation de disponibilité actuelle de MAIN/TEST n'est déduite de l'absence de mutation.

## 12. Reprise nécessaire, phase 2 et verdict

Demande de déblocage : **autoriser un lot distinct de préparation d'un emplacement de sauvegarde sécurisé**, avec frontière d'écriture démontrable par rapport à l'identité du runtime actuel, ou fournir un emplacement préexistant à examiner explicitement. Ce lot doit préciser chemin, propriétaire, acteur d'écriture, droits effectifs et procédure de récupération. La seule création d'un dossier gauth/SYSTEM ne suffit pas à satisfaire H tant que le runtime potentiel utilise le même compte.

Si la frontière exige un contexte système distinct, une modification d'ACL ou un contrôle d'écriture spécialisé, obtenir cette autorisation séparément ; R13 ne permet pas de les appliquer. L'arbitrage doit traiter cette dépendance de sécurité **sans autoriser implicitement la phase 2** ni assouplir H. Aucun chemin temporaire ou dépôt de substitution ne sera utilisé.

Après préparation séparément validée : reprendre R13, revalider toutes les conditions A–I, compléter inventaire services/tâches et ACL bornées, créer uniquement des sauvegardes neuves dans la destination déjà conforme, vérifier leurs empreintes/intégrité et comparer les descripteurs sources. Un PASS PHASE 1 ne serait possible qu'après ces preuves effectives. La phase 2 reste interdite jusqu'à nouvelle validation explicite de son périmètre, identités et opérations.

**BLOCKED — arrêt au préflight. B1 reste BLOCKED. Déploiement persistant multiprocessus : NO-GO.** Aucun compte runtime créé, aucune ACL modifiée, aucun secret déplacé, aucune reprise B2/B3/B4, aucune activation de persistance et aucun engagement de 143.C. STOP et attente d'autorisation utilisateur.
