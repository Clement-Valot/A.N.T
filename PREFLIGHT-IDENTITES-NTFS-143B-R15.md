# 143.B-R15 — Préflight ciblé identités, privilèges et parent NTFS

## 1. Synthèse exécutive

**Verdict : PARTIEL.** L'identité et le jeton courant ainsi que les ACL de `C:\` sont vérifiés. Les deux identités dédiées proposées ne figurent pas dans la liste des comptes locaux consultée. Les privilèges des workers réels et les tâches planifiées restent NON VÉRIFIÉS. La création du coffre reste **BLOCKED**, sans autorisation nouvelle.

Trois conclusions déterminantes :

- Le compte courant est membre d'Administrators, mais le jeton observé est Medium, avec le groupe Administrators deny-only et seulement SeChangeNotifyPrivilege listé comme activé. Cela ne prouve pas le jeton des workers MAIN/TEST ni la capacité d'élévation d'un autre processus.
- Sur `C:\`, Authenticated Users a **FILE_ADD_SUBDIRECTORY**, pas un droit global de modification/suppression du parent. Son ACE de modification est **inherit-only**. Elle concerne les descendants qui l'hériteraient, pas directement le parent ; une création avec DACL initiale protégée reste indispensable.
- Le service visible `postgresql-x64-18` est Running, sous NetworkService, avec démarrage automatique. Sa configuration ne comporte pas de référence littérale au chemin dédié 143B selon le contrôle borné effectué. Aucun accès PostgreSQL n'a eu lieu ; ce service ne devient pas une preuve d'identité du cluster dédié ni une identité de maintenance à réutiliser.

**B1 reste BLOCKED. Multiprocessus persistant : NO-GO. 143.C non engagé.**

## 2. Autorisation et périmètre R15

Préflight utilisateur en lecture seule : identité/groupes/privilèges, comptes locaux, ACL du parent C:\, services et tâches dans les droits disponibles. Seule la création du présent rapport est effectuée.

Aucune commande de remédiation R12/R14, création de fichier de test, sauvegarde ACL, création de compte/coffre, modification d'ACL/propriétaire/groupe/service/tâche, élévation, lancement sous autre identité, lecture de credential, accès PostgreSQL, installation ou modification applicative.

Les refus de consultation restent des limites ; aucune demande d'élévation ni méthode modificatrice pour les contourner. Les alternatives non privilégiées Get-Service/sc et Get-ScheduledTask/schtasks sont explicitement autorisées par R15.

## 3. Sources et preuves

Documents consultés : [R14](PLAN-EMPLACEMENT-SECURISE-143B-R14.md), [R13](EXECUTION-PHASE1-WINDOWS-143B-R13.md), [R12](PLAN-REMEDIATION-WINDOWS-143B-R12.md), [R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md), [R10](REMEDIATION-PREFLIGHT-143B-R10.md). Les prérequis historiques ne sont pas assimilés à des observations nouvelles. Pas de contradiction LOCKED identifiée : aucune règle ou restriction modifiée pour obtenir un résultat favorable.

Commandes réellement exécutées, toutes consultatives :

```text
whoami /user
whoami /groups
whoami /priv
Get-LocalUser | Select-Object Name,Enabled,SID
Get-LocalGroupMember -SID 'S-1-5-32-544'
Get-LocalGroupMember -SID 'S-1-5-32-545'
Get-Acl -LiteralPath 'C:\'
icacls.exe 'C:\'
Get-Item -LiteralPath 'C:\' -Force
Get-Item -LiteralPath 'C:\ANT-ACL-143B'
Get-Service
sc.exe query type= service state= all
sc.exe qc postgresql-x64-18
Get-ScheduledTask
schtasks.exe /query /fo CSV
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -Property Name,ProcessId
```

Les sorties de services sont filtrées avant restitution. La configuration qc est capturée pour ne restituer que compte, type de démarrage, chemin du seul exécutable et présence/absence d'une référence littérale dédiée. Aucun argument complet ou chaîne de connexion n'est publié. Les recherches de tâches n'affichent aucun argument. Aucun environnement de processus ni secret consulté. Les métadonnées retournées par whoami sont des identifiants/groupes, pas des jetons d'authentification ; aucun token binaire ou credential n'est extrait.

Des hashes de sept fichiers de garde historiques ont aussi été recalculés en lecture seule, section 15. Pas de test de comportement lancé.

Interprétation technique vérifiée dans les références primaires Microsoft : [droits spécifiques fichiers/répertoires](https://learn.microsoft.com/en-us/windows/win32/fileio/file-access-rights-constants), [jetons filtrés UAC](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/user-account-control/how-it-works). Ces références expliquent les masques et jetons ; elles ne remplacent pas les tests d'accès sous les vrais comptes.

## 4. P1 — Identité et privilèges effectifs

|Élément|Observation nouvelle|Portée|
|---|---|---|
|Identité|`LAPTOP-TE0A1DHA\gauth`|Contexte des commandes de cet audit|
|SID utilisateur|`S-1-5-21-1919595951-1657392031-4182755063-1001`|Identité locale observée ; pas un compte dédié créé|
|Intégrité|Medium, `S-1-16-8192`|Jeton courant non élevé|
|Administrators|Membre local confirmé ; SID `S-1-5-32-544` présent dans le jeton comme deny-only|L'ACE Allow de ce groupe ne vaut pas autorisation active dans ce jeton filtré|
|Groupe « Local account and member of Administrators group »|`S-1-5-114`, deny-only|Ne pas confondre appartenance du compte et droits activés|
|Groupes actifs pertinents|Everyone, Users, Authenticated Users, INTERACTIVE, Local account ; autres groupes d'ouverture de session dans whoami|Groupes communs pouvant recevoir des grants NTFS ; ne pas les employer comme groupes d'écriture privés|
|Privilège listé|SeChangeNotifyPrivilege : activé|Parcours de chemins, pas droit de lecture/écriture de tout fichier|
|Privilèges listés désactivés|Aucun dans la sortie obtenue|Ne pas affirmer « désactivé » pour un privilège absent|
|SeTakeOwnership, SeRestore, SeBackup, SeDebug, SeImpersonate|Non listés dans ce jeton|Aucun de ces privilèges n'est démontré disponible dans le processus observé ; aucune activation tentée|

Le compte courant peut toujours disposer de droits nominaux et de sa propriété sur d'autres fichiers : un jeton non élevé n'annule pas un grant nominatif. R15 n'a pas réinspecté tous les fichiers privés de R11 ; il n'en déduit pas un changement de droits.

**UAC :** l'association compte administrateur/jeton filtré est cohérente avec un contexte UAC standard. Les politiques précises, consentements, moyens d'élévation, droits de service/impersonation et autres jetons du compte ne sont pas inspectés. Aucune élévation silencieuse prouvée, aucune incapacité définitive à s'élever prouvée.

### Workers réels : limite explicite

La consultation Win32_Process filtrée sur node.exe, limitée à Name/ProcessId, échoue : **CimException, HRESULT 0x80041003**. Aucun PID ou owner de worker n'est obtenu ; aucune ligne de commande de worker n'est lue. Aucun accès à son token, aucune ouverture privilégiée ou connexion à MAIN/TEST.

Les noms de compte prévus dans un script et le comportement de fork ne prouvent pas quel processus est réellement actif. **Identité, intégrité et privilèges des workers MAIN/TEST ou d'autres workers : NON VÉRIFIÉS.** Le jeton de cet audit ne leur est jamais attribué par hypothèse. P1 est donc confirmé pour le contexte courant, **partiel pour le runtime réel**.

## 5. P2 — Comptes distincts et groupes

Liste des comptes locaux retournée :

|Compte|Enabled|Usage établi|
|---|---|---|
|gauth|true|Compte courant de l'audit ; pas preuve d'owner d'un worker actif|
|Administrator intégré|false|Membre Administrators ; non proposé pour runtime/maintenance|
|DefaultAccount|false|Compte système, hors plan|
|Guest|false|Hors plan|
|WDAGUtilityAccount|false|Hors plan ; pas identité A.N.T. à réutiliser|

Les noms proposés `ant143b_runtime` et `ant143b_maint` ne figurent pas dans cette liste. Ils restent des **comptes proposés, non disponibles comme identités locales dédiées vérifiées**. Pas de test de connexion sous un autre compte. Aucun compte système existant réaffecté.

Administrators contient gauth et l'Administrator intégré ; Users contient gauth, Authenticated Users et INTERACTIVE. Un futur compte peut ainsi obtenir des droits via groupes communs même sans ACE nominative. La séparation doit donc porter aussi sur les grants d'objets, le code de maintenance, les parents et le mécanisme de lancement.

Cette consultation locale ne constitue pas un inventaire de toutes les identités domaine, virtuelles, services et tâches. NetworkService est observé pour un service PostgreSQL, section 7 ; ce n'est pas une maintenance A.N.T. disponible à réutiliser. Identités de tâches : NON VÉRIFIÉES. P2 n'est pas satisfait pour une intervention sous deux identités dédiées connues.

## 6. P3 — ACL du parent C:\

### Propriétaire, héritage et métadonnées

- Propriétaire : **NT SERVICE\TrustedInstaller**.
- DACL protégée : AreAccessRulesProtected=true.
- Les cinq ACE DACL retournées sont **explicites**, IsInherited=false.
- Get-Item : Hidden, System, Directory ; LinkType non renseigné. Aucun reparse point n'est signalé par ces attributs, sans certifier la chaîne complète de résolution du volume.
- icacls, consultation seule, annonce un fichier traité et zéro échec. Pas de mode modificatif utilisé.

### ACE DACL exactes

|Principal|Droits / masque retourné|Propagation|Application au parent lui-même|
|---|---|---|---|
|Authenticated Users|AppendData, masque décimal **4**|Aucune|Sur un répertoire : **FILE_ADD_SUBDIRECTORY**. Permet de créer un sous-répertoire ; pas FILE_ADD_FILE ni DELETE_CHILD par cette ACE|
|Authenticated Users|Masque signé **-536805376**, soit **0xE0010000**|ContainerInherit + ObjectInherit ; **InheritOnly**|Ne s'applique pas directement à C:\ ; icacls le résume `(OI)(CI)(IO)(M)` pour l'héritage vers descendants|
|SYSTEM|FullControl, masque **2032127**|ContainerInherit + ObjectInherit, pas InheritOnly|FC applicable au parent et héritable|
|Administrators|FullControl, masque **2032127**|ContainerInherit + ObjectInherit, pas InheritOnly|FC applicable avec groupe autorisant actif ; groupe deny-only du jeton courant n'active pas ce grant|
|Users|ReadAndExecute + Synchronize, masque **1179817**|ContainerInherit + ObjectInherit, pas InheritOnly|Lecture, parcours et lecture de permissions ; pas d'écriture/DELETE_CHILD/WRITE_DAC/WRITE_OWNER par cette ACE|

La sortie icacls signale aussi une entrée d'intégrité obligatoire High avec OI/NP/IO/NW. Elle n'est pas une ACE DACL donnant l'écriture, est inherit-only et ne fonde pas une preuve d'isolation du futur répertoire. Aucune inspection exhaustive SACL ni modification d'intégrité effectuée.

### Analyse création / suppression / contrôle

1. **Création de sous-répertoire** : les groupes actifs du jeton observé correspondent à Authenticated Users. Le masque 4 accorde théoriquement la création de sous-répertoires dans C:\. Cela ne démontre ni l'autorisation d'un autre jeton, ni un appel CreateDirectory réussi ; aucun objet de test créé. Une occupation malveillante du nom avant bootstrap reste un risque de collision/DoS ; fail-if-exists obligatoire.
2. **Héritage permissif** : une création par défaut peut hériter de l'ACE M. Il faut fournir la DACL restrictive protégée dès création, conformément à R14 ; aucun New-Item puis durcissement n'est exécuté/proposé comme preuve équivalente ici.
3. **Suppression/remplacement depuis le parent** : FILE_DELETE_CHILD vaut 0x40. Il n'est pas accordé au parent par les ACE Authenticated Users applicables au parent ou Users RX. L'ACE IO de modification ne doit pas être additionnée aux droits directs du parent. Cela lève une partie de l'incertitude R14 pour un jeton standard couvert seulement par ces grants ; pas une certification du coffre absent.
4. **Suppression par droits sur l'enfant** : reste à contrôler sur le coffre/fichiers futurs, avec propriétaire, ACE, DELETE et droits des parents intermédiaires. L'absence de DELETE_CHILD sur C:\ n'interdit pas une suppression qui serait accordée sur l'enfant lui-même.
5. **WRITE_DAC / WRITE_OWNER du parent** : pas de grant direct par Users RX ni Authenticated Users AD pour le jeton observé ; propriétaire TrustedInstaller, pas gauth. Pas de privilège de prise de propriété listé. Administrators actif et SYSTEM ont FC ; les pouvoirs d'autres jetons/processus ne sont pas déduits du jeton filtré courant.
6. **Autre compte** : une analyse complète dépend de son vrai token, des deny, memberships et contrôles système. Pas de test AccessCheck sous SID maintenance/runtime dédié, puisque ces identités ne sont pas disponibles et leur lancement interdit.

### Cible du coffre

Get-Item sur `C:\ANT-ACL-143B` renvoie ItemNotFoundException / PathNotFound. **Aucun coffre créé.** Son owner, DACL effective, volume/FileId, comportement sous les acteurs réels et protections contre liens/remplacement restent NON APPLICABLES ou NON VÉRIFIÉS avant création autorisée.

P3 apporte donc une observation exploitable du parent et ne démontre pas un obstacle direct DELETE_CHILD pour le jeton standard observé. Il ne résout ni l'administration potentielle du runtime, ni l'identité de maintenance, ni les tests négatifs futurs. Aucune modification du parent nécessaire n'est déduite des résultats présents.

## 7. Inventaire des services non privilégié

|Méthode|Résultat réel|Limite|
|---|---|---|
|Get-Service|291 services visibles ; filtre nom/displayName ANT/143b/postgres : un candidat PostgreSQL|Pas d'inspection de tous les chemins d'action ; un service au nom sans rapport pourrait rester hors filtre|
|sc.exe query type= service state= all|Exit 0 ; 291 entrées SERVICE_NAME ; candidat `postgresql-x64-18`|Inventaire de noms/états accessibles, pas preuve d'absence de service lié par arguments/imports|
|sc.exe qc postgresql-x64-18|Exit 0 ; champs expurgés ci-dessous|Lecture de configuration du seul candidat, pas accès base ni introspection du cluster réel|

Métadonnées du candidat :

- Nom : `postgresql-x64-18` ; affichage « postgresql-x64-18 - PostgreSQL Server 18 ».
- État observé : **Running**.
- Identité de service configurée : **NT AUTHORITY\NetworkService**.
- Démarrage configuré : **2 AUTO_START**.
- Exécutable extrait sans arguments : `C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe`.
- Le contrôle interne des lignes qc ne détecte pas de référence littérale `C:\ANT.local\postgres-143b` (séparateurs Windows/alternatifs pris en compte). Aucun argument complet, credential ou chemin de données alternatif publié.

Ne pas confondre cette absence de référence littérale et une identification SQL de data_directory. Aucun port ou contenu de base interrogé, aucun pg_ctl/psql exécuté, aucun service démarré/arrêté. Aucun rattachement affirmé à MAIN/TEST ou au cluster dédié. L'état Running est celui d'un service préexistant observé, pas une activation effectuée par R15.

La visibilité par noms et un qc ciblé ne ferme pas l'audit de tous les services susceptibles d'utiliser du code A.N.T. ; ce périmètre reste **PARTIEL**. Aucun compte de service réutilisé pour le plan A.

## 8. Inventaire des tâches non privilégié

|Méthode|Résultat réel|Statut|
|---|---|---|
|Get-ScheduledTask|CimException ; HRESULT **0x80041003**|Accès refusé par la consultation CIM ; NON VÉRIFIÉ|
|schtasks.exe /query /fo CSV|Exit code **1**, aucune liste exploitable|Échec ; cause précise non établie dans la restitution expurgée ; NON VÉRIFIÉ|

Un filtre textuel simple n'a pas identifié un libellé d'accès refusé dans la sortie CLI capturée ; cela ne prouve pas que l'échec a une autre cause. Aucun message brut ou argument de tâche n'est publié. Aucune répétition privilégiée, modification, exécution, création ou suppression de tâche.

**Aucune identité/action de tâche A.N.T. identifiée ; cela ne signifie pas qu'elle n'existe pas.** L'inventaire n'est pas exhaustif et ne peut valider l'absence de canal privilégié indirect.

## 9. Matrice S01–S14

Les IDs ci-dessous sont ceux du cahier R15, **pas** les scénarios PostgreSQL S01–S14 du harnais R8. Aucun de ces derniers exécuté.

|Contrôle|Observation|Preuve|Statut|Risque|
|---|---|---|---|---|
|S01 Compte courant|gauth et SID local identifiés|whoami /user|CONFIRMÉ|Ne pas lui attribuer automatiquement tous les workers|
|S02 Jeton courant|Medium, Administrators deny-only, SeChangeNotify seul listé|whoami /groups et /priv|CONFIRMÉ pour cette exécution|Autres jetons et possibilité d'élévation non prouvés|
|S03 Runtime réel|Aucun owner/token de worker observé|Consultation CIM node.exe refusée 0x80041003|NON VÉRIFIÉ|Runtime éventuellement plus privilégié que l'audit|
|S04 Maintenance distincte|Nom ant143b_maint absent de la liste locale ; autres usages non identifiés|Get-LocalUser, services/tâches dans limites|BLOCKED pour la cible A|Pas d'acteur dédié vérifié pour écrire les sauvegardes|
|S05 Runtime dédié|Nom ant143b_runtime absent de la liste locale|Get-LocalUser|BLOCKED pour la cible A|Pas de SID standard distinct testé|
|S06 Groupes communs|Users/Authenticated Users actifs ; compte gauth membre Administrators mais jeton filtré|Membres groupes + whoami|PARTIEL|Domaine, droits de tâches/logon et autres identités inconnus|
|S07 ACL C:\|Owner TrustedInstaller, DACL protégée, cinq ACE explicites|Get-Acl et icacls consultatif|CONFIRMÉ pour DACL observée|Pas tout le modèle effectif d'un autre compte|
|S08 Création coffre|AD=4 sur parent pour Authenticated Users ; cible absente|Masques/propagation + Get-Item cible|PARTIEL|Pas de création testée ; nom préemptable, owner/SDDL à valider|
|S09 Suppression/remplacement|Pas de DELETE_CHILD accordé par les grants parent applicables aux groupes standards observés ; IO non applicable parent|Analyse des masques, aucun essai|PARTIEL|Droits enfant futur, runtime réel et privilèges inconnus|
|S10 Modification DACL|Pas WRITE_DAC direct standard sur C:\ ; FC SYSTEM/admin actif|ACL parent + jeton filtré|PARTIEL|Droits d'un futur owner/jeton élevé non contrôlés|
|S11 Prise de propriété|Owner TrustedInstaller ; pas SeTakeOwnership/Restore listés dans jeton courant|Get-Acl + whoami /priv|PARTIEL|Pas preuve d'impossibilité pour un autre processus|
|S12 Services|291 visibles par deux méthodes, qc du seul candidat PostgreSQL|Get-Service/sc query/qc expurgés|PARTIEL|Pas de recherche exhaustive par chemin/imports|
|S13 Tâches|Deux consultations échouées, aucune donnée exploitable|0x80041003 et exit 1|NON VÉRIFIÉ|Canaux privilégiés/identités non éliminés|
|S14 MAIN/TEST|Consultations seulement, garde historiques hashées ; aucune donnée de jeu lue|Périmètre des outils + section 15|CONFIRMÉ pour absence d'intervention du lot|Pas d'attestation de fonctionnement courant ou absence globale de changement externe|

## 10. Risques et limites de preuve

Une permission analysée n'est pas un essai réussi ou refusé. Aucune tentative de création, écriture, changement ACL, prise de propriété ou contournement réalisée. Aucun principal dédié connecté, aucun test sous autre identité. Les protections de l'outil ne sont pas attribuées aux futurs workers.

Le compte gauth demeure administrateur par appartenance ; il serait excessif de dire « runtime réel administrateur confirmé », tout comme de dire « runtime sûr car mon jeton n'est pas élevé ». Les moyens d'élévation et de contrôle indirect ne sont pas démontrés absents. Un fichier privé sous gauth, ou un collecteur writable via Authenticated Users, reste une surface connue à traiter selon R12/R14.

Pas de privilège présent mais désactivé observé dans whoami /priv ; les privilèges sensibles non listés sont **absents de la sortie du jeton courant**, pas simplement désactivés. Aucune conclusion sur tous les comptes ou politiques de machine.

Le parent présente des grants standards plus limités que l'ACE M héritée sur certains descendants de C:\ANT. Cette distinction corrige une hypothèse de risque possible, sans annuler les observations de descendants R11 ni autoriser une création. L'entrée inherit-only ne doit jamais servir à affirmer un droit DELETE_CHILD direct sur C:\.

## 11. Compatibilité avec l'architecture A de R14

**Architecture A toujours adaptée comme cible conditionnelle**, pas comme capacité déjà disponible. Le résultat P3 rend plausible un coffre sur C:\ avec sécurité initiale protégée : aucun grant DELETE_CHILD standard direct bloquant identifié dans les ACL observées. Il n'impose pas une modification de C:\.

Prérequis satisfaits : connaissance du compte/jeton courant ; owner/DACL/propagation du parent ; distinction création versus suppression ; absence du nom cible au contrôle ; inventaire de services partiellement débloqué.

Prérequis non satisfaits : compte maintenance dédié vérifié, runtime dédié standard, preuve du jeton/des droits des workers concernés, inventaire des tâches, preuve de fermeture des moyens privilégiés indirects, collecteur protégé et création atomiquement sécurisée testée. La propriété BA proposée et les pouvoirs de récupération de l'administration ne constituent pas une frontière contre un runtime administrateur.

Une création sous gauth non élevé profitant de FILE_ADD_SUBDIRECTORY ne remplit pas ces prérequis : elle pourrait donner un owner/droits hérités incorrects. Aucune commande CreateDirectory, New-Item ou Set-Acl exécutée. Pas de substitution automatique de NetworkService ou d'un compte système à la maintenance.

## 12. Prérequis bloquants et décisions distinctes

1. Définir précisément les workers du futur banc à isoler et fournir/obtenir, dans un lot de lecture autorisé, une preuve de leurs identités/jetons effectifs. Si les droits disponibles ne le permettent pas, une attestation opérateur bornée peut être soumise ; pas d'élévation implicite par l'agent.
2. Valider la création de deux identités dédiées proposées ou une identité existante effectivement appropriée après audit, sans réutiliser les comptes système par facilité. Cette dépendance reste bloquante pour l'écriture par une maintenance distincte.
3. Compléter l'inventaire des tâches et les contrôles de canaux privilégiés par un opérateur autorisé si nécessaire, sans divulguer arguments ou credentials. Les échecs courants ne sont pas une absence de risque.
4. Autoriser séparément l'outil de création sécurisée et son exécution bootstrap, avec propriétaire, SID maintenance, SDDL et code protégé revus. Aucun privilège Windows ou changement de compte/ACL ne découle de R15.

Si un runtime réel possède un jeton administratif ou contrôle indirectement les ressources protégées, conserver l'incompatibilité avec une exclusion locale de ce runtime ; nouvel arbitrage requis, sans toucher MAIN/TEST ou les groupes de leurs comptes.

## 13. Prochain lot minimal recommandé

Proposer un **lot de résolution des prérequis d'identité et d'inventaire**, sans coffre, sauvegarde ou PostgreSQL : recueillir les preuves manquantes du runtime concerné et des tâches via un opérateur dans un périmètre explicitement approuvé, puis valider les SID/identités dédiées à provisionner.

La création des comptes constitue ensuite une **demande séparée** avec noms/SID nouveaux, groupes, droits de connexion, code de lancement protégé, tests factices et rollback bornés aux nouvelles ressources. R15 ne l'autorise pas et ne commence pas la phase 2. Ne pas changer gauth ni les services MAIN/TEST pour combler les manques.

Après seulement, et avec nouvelle validation : création du coffre selon A/R14, tests inter-identités factices, puis reprise R13. Pas de reprise automatique, pas d'assouplissement de son préflight H, pas de sauvegarde dans le dépôt ou un temporaire.

## 14. Opérations non réalisées

Zéro compte/groupe créé ou modifié ; zéro ACL/owner changé ; zéro coffre, sonde ou sauvegarde créé ; aucun contenu de credential, secret, valeur d'environnement sensible ou clé privée lu ; aucun lancement sous autre identité ou élevé ; aucun service/tâche créé, reconfiguré, démarré/arrêté ; aucun PostgreSQL/serveur applicatif lancé, aucune connexion SQL ; aucune migration, installation, modification de moteur/protocole/React/catalogue/scheduler.

Les erreurs d'inventaire sont conservées, pas masquées comme PASS. Aucun test S01–S14 PostgreSQL, Vitest, TypeScript, réseau ou Chrome exécuté : hors mission d'audit ciblé.

## 15. MAIN/TEST et contrôles documentaires

Sept SHA-256 historiques recalculés en lecture seule, identiques aux références R11–R13 :

```text
scripts/dev-server.ts F28F3956885FFC4A57BDC6BBA67A50F7C603B604DE4FE9BBE0635FAFCF1899BC
scripts/ant-start-test.ps1 6CA3667B6B2ECA74685C973D958D4EA4D1AF86593BBA0F4EE66E8318D98BBF9B
scripts/ant-start-client.ps1 D231EAAFDE8344DAAAABA18E5F1816D1DF570A79B8F188F8C100641B4E1C62D5
scripts/ant-status.ps1 D97AFE90ACC7D785CDF767AC410B04C10713409E0565DD544EAAB8888FADC940
ANT.bat E5B21E18612430F4D4280BB16C6C75E7B4B1944920EB83417447D6B774C4CF06
ANT E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
docs/technical/POSTGRES-143B-PROPOSITION.json 3668D92BF7841898539128BB6A7AFDBEE4B104383D62F186AF132769DE49407E
```

Ces hashes ne prouvent pas une continuité de jeu complète. Aucune base, partie, sauvegarde ou session MAIN/TEST consultée, aucun redémarrage ni modification de leurs configurations, comptes ou permissions. La consultation du service PostgreSQL est une lecture de métadonnées autorisée par R15, pas un accès à son stockage/base. Aucun nouveau diagnostic de disponibilité réseau de MAIN/TEST revendiqué.

**Seul fichier créé : ce rapport.** Aucun mécanisme persistant activé. Sources documentaires conservées et aucun correctif B2/B3/B4 entrepris.

## 16. Verdict et STOP

**PARTIEL — P1 confirmé pour le jeton courant mais pas pour le runtime réel ; P2 bloqué pour les deux identités dédiées proposées ; P3 DACL parent observée et analysée, sans preuve effective sous les futurs comptes.** Services partiellement inventoriés, tâches non vérifiées. Les constats nouveaux permettent de préciser A, pas de certifier ou autoriser sa mise en place.

**B1 : BLOCKED. Multiprocessus persistant : NO-GO.** Ne pas créer le coffre, les comptes ou une sauvegarde, modifier les ACL/services/tâches, engager la phase 2, reprendre B2/B3/B4 ou engager 143.C. STOP après le rapport ; attendre validation explicite.
