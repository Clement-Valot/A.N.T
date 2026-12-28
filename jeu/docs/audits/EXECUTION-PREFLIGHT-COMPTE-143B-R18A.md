# 143.B-R18-A — Exécution du préflight Windows P01–P10

10 novembre 2026 — Europe/Paris. Lecture seule ; STOP avant toute création.

## 1. Synthèse exécutive

**BLOCKED pour passage à une création R18-B.** Le préflight non privilégié a été réalisé dans les limites accessibles. P01 et P03 sont PASS ; P04 est NON APPLICABLE. Le jeton courant n'est pas élevé : P02 BLOCKED. Les identités des services et les tâches restent inaccessibles par CIM, les politiques résultantes et la séparation effective des credentials ne sont pas établies. Aucun PASS PREFLIGHT global.

`ant143b_maint` n'existe pas dans l'inventaire local réussi ; aucun groupe du même nom n'est présent. Le compte n'a pas été créé. L'option Disabled est disponible dans les métadonnées locales du cmdlet, mais aucune création n'a été testée.

**B1 BLOCKED ; multiprocessus persistant NO-GO ; R18-B et 143.C non engagés.**

## 2. Autorisation R18-A et méthode

Autorisation utilisateur : consultations réelles non privilégiées de P01–P10, sans création de compte, élévation, autre identité, manipulation de credentials ou modification système. Seul fichier créé : ce rapport. Toutes les commandes exécutées ont un objet de lecture ou calcul d'empreinte ; aucun bloc de création de R17 exécuté, même à titre de test.

Les erreurs d'accès sont conservées comme limites ; aucune demande d'élévation, tentative privilégiée ou export de politique n'a été effectué. L'arrêt d'un contrôle inaccessible n'a pas empêché les autres lectures indépendantes explicitement autorisées. Les champs affichés excluent arguments de processus, secrets et configurations brutes de tâches/services. Les informations d'identité Windows sont des métadonnées, pas des tokens d'authentification.

## 3. Sources consultées

Relecture documentaire de :

- [R17 — préflight de création](PREFLIGHT-CREATION-COMPTE-143B-R17.md).
- [R16 — plan compte maintenance](PLAN-COMPTE-MAINTENANCE-143B-R16.md).
- [R15 — identités et NTFS](PREFLIGHT-IDENTITES-NTFS-143B-R15.md).
- [R14 — coffre ACL](PLAN-EMPLACEMENT-SECURISE-143B-R14.md).
- [R13 — phase 1 interrompue](EXECUTION-PHASE1-WINDOWS-143B-R13.md).
- [R12 — remédiation Windows](PLAN-REMEDIATION-WINDOWS-143B-R12.md).
- [R11 — audit isolation](AUDIT-ISOLATION-WINDOWS-143B-R11.md).

Ces documents ne remplacent pas les lectures R18-A ci-dessous. Aucune contradiction LOCKED identifiée. Pour P04, la nouvelle instruction R18-A impose NON APPLICABLE si compte absent, plutôt que la formulation conditionnelle PASS de R17. Aucun critère de fond assoupli.

## 4. Identité Windows courante

Mesures réelles R18-A via whoami /user, /groups, /priv et WindowsPrincipal.IsInRole :

|Champ|Observation|
|---|---|
|Compte|`LAPTOP-TE0A1DHA\gauth`|
|SID|`S-1-5-21-1919595951-1657392031-4182755063-1001`|
|Intégrité|Medium, `S-1-16-8192`|
|Administrators dans jeton|`S-1-5-32-544`, refus uniquement ; même attribut pour `S-1-5-114`|
|Administrateur effectif selon IsInRole|false|
|Privilèges listés|SeChangeNotifyPrivilege activé ; aucun autre privilège listé|
|Appartenance locale Administrators|gauth et Administrator, via Get-LocalGroupMember ; distincte de l'élévation du jeton|

Groupes actifs également observés : Everyone, Users, INTERACTIVE, CONSOLE LOGON, Authenticated Users, This Organization, Local account, LOCAL et Cloud Account Authentication ; principal MicrosoftAccount associé présent, adresse personnelle non reproduite. Aucun privilège non listé n'est déclaré simplement « désactivé ».

Ce jeton est celui des consultations, **pas une preuve de l'identité ou du jeton des workers runtime**. Une future création réclame un opérateur et un contexte habilités explicitement autorisés ; aucune capacité de création n'est déduite de la seule appartenance locale Administrators. Aucun essai de création pour tester cette capacité.

## 5. Résultats détaillés P01–P10

### P01 — version, édition, architecture et outils : PASS

Get-ItemProperty sur CurrentVersion : ProductName Windows 10 Home, EditionID Core, DisplayVersion 22H2, CurrentBuild 19045. PowerShell Desktop **5.1.19041.6456**, processus 64 bits, architecture OS **X64**.

Get-Command retourne Get-LocalUser, Get-LocalGroup, Get-LocalGroupMember et New-LocalUser depuis Microsoft.PowerShell.LocalAccounts. `Parameters.ContainsKey('Disabled')` retourne **true** sur le cmdlet qualifié Microsoft.PowerShell.LocalAccounts\New-LocalUser. Capacité de l'outil constatée, sans invoquer New-LocalUser. PASS limité à P01 ; ni conformité de politique ni droit effectif de création démontrés par ce résultat.

### P02 — capacité de l'opérateur : BLOCKED

Identité et jeton établis en section 4, mais contexte non élevé, Administrators deny-only, IsInRole=false. Aucun opérateur futur habilité distinct établi dans ce lot. STOP avant toute création ; aucune élévation demandée. Ce blocage suffit à empêcher PASS PREFLIGHT et GO R18-B.

### P03 — nom libre : PASS

Inventaires Get-LocalUser et Get-LocalGroup réussis, comparaison insensible à la casse : **0 utilisateur** et **0 groupe** nommés ant143b_maint. Utilisateurs retournés : Administrator (RID 500), DefaultAccount (503), gauth (1001), Guest (501), WDAGUtilityAccount (504). Seul gauth est Enabled=true ; source MicrosoftAccount pour gauth, Local pour les quatre autres.

Absence démontrée à l'instant de lecture, pas réservation du nom ni garantie contre une création concurrente future. À revalider immédiatement avant tout acte ultérieurement autorisé.

### P04 — compte existant : NON APPLICABLE

Compte absent selon P03. Aucun SID de maintenance inventé, aucune appartenance supposée. Aucune sélection ou modification d'un objet existant.

### P05 — dépendances MAIN/TEST : PARTIEL

Recherche statique `rg -l` du nom ant143b_maint dans scripts/apps/packages/tests et ANT.bat, hors node_modules, artifacts, docs, logs et fichiers .env : aucun fichier retourné, code 1 (aucune correspondance). Recherche complémentaire booléenne des noms ant143b_maint et ANT_MAINT_143B dans dev-server.ts, ant-start-test.ps1, ant-start-client.ps1, ant-status.ps1 et ANT.bat : false pour chacun. Aucune ligne de configuration sensible publiée.

Get-Service réussit : **291 services visibles**. Le filtre nom `ant|143b|postgres` ou affichage `A.N.T.|143b|postgres` retourne postgresql-x64-18, affichage « postgresql-x64-18 - PostgreSQL Server 18 », état numérique 4 (**Running**). Aucun démarrage/arrêt ni connexion ; ce résultat n'identifie pas le cluster dédié et ne prouve pas son état. Aucun autre service lié détecté par ce filtre, qui ne constitue pas un inventaire exhaustif des dépendances.

Get-CimInstance Win32_Service, projection prévue limitée à Name/StartName/State : **échec HRESULT 0x80041003**. Get-ScheduledTask, sans lecture des arguments/actions : **échec HRESULT 0x80041003**. HResult d'exception .NET retourné dans les deux captures : -2146233088 ; distinct du code d'accès CIM précité. Identités de lancement et tâches non vérifiées. Aucun contournement, aucune relance privilégiée. Absence exhaustive de dépendances **non démontrée**.

### P06 — politiques locales : PARTIEL

`net.exe accounts` réussit (« commande terminée correctement ») :

|Paramètre accessible|Valeur retournée|
|---|---|
|Fermeture forcée après expiration|Jamais|
|Âge minimal du mot de passe|0 jour|
|Âge maximal|42 jours|
|Longueur minimale|0|
|Historique à conserver|Aucune|
|Seuil verrouillage|Jamais|
|Durée verrouillage affichée|30 minutes|
|Fenêtre observation affichée|30 minutes|
|Rôle ordinateur|STATION|

Les durées affichées de verrouillage ne signifient pas un verrouillage actif avec seuil « Jamais ». Sortie native présentant des défauts d'encodage sur certains accents, valeurs numériques lisibles. Aucun changement appliqué. Ce résultat ne démontre ni complexité, filtres de mot de passe, droits de création, restrictions résultantes, ni toutes les contraintes d'authentification. Pas de consultation privilégiée ni export de base de sécurité pour compléter. La longueur minimale 0 ne justifie pas un secret vide et aucun affaiblissement n'est proposé. Politique complète à faire attester dans un futur périmètre autorisé.

### P07 — restrictions de connexion : PARTIEL

Capacité locale Disabled confirmée dans les métadonnées P01 et référence documentaire R17 ; scénario futur : création directement disabled, pas création activée puis désactivation. **Aucune restriction nouvelle appliquée.** Compte absent, donc aucune configuration effective de ce compte à observer.

Les Allow/Deny local, RDP, réseau, batch, service et droits résultants ne sont pas établis. Aucun lancement sous autre identité, logon de test ou modification de politique. La méthode R17 n'accorde aucun de ces droits implicitement ; leur absence dans le plan n'est pas une preuve de refus effectif Windows. Un Deny de logon réseau n'est pas une interdiction de connexion TCP sortante PostgreSQL. Usage ultérieur contrôlé et activation restent des autorisations distinctes.

### P08 — coffre ACL : PARTIEL

Get-Acl C:\ réussit : propriétaire **NT SERVICE\TrustedInstaller**, DACL protégée, cinq ACE Allow explicites, aucune héritée :

|Principal|Masque retourné|Héritage / propagation|Interprétation bornée|
|---|---|---|---|
|Authenticated Users|4|Aucun / aucun|FILE_ADD_SUBDIRECTORY sur la racine ; création de sous-répertoire, pas DELETE_CHILD|
|Authenticated Users|-536805376 (0xE0010000)|OI+CI / InheritOnly|Grant générique héritable, ne s'applique pas directement à C:\ ; ne pas lui attribuer un pouvoir de suppression du parent|
|SYSTEM|2032127|OI+CI / aucun|FullControl|
|Administrators|2032127|OI+CI / aucun|FullControl pour jeton autorisé ; groupe deny-only du jeton courant ne procure pas cet Allow|
|Users|1179817|OI+CI / aucun|Lecture/exécution et synchronisation|

Dans ces ACE applicables aux groupes standards actifs, aucun DELETE_CHILD, WRITE_DAC ou WRITE_OWNER direct sur la racine n'est identifié. Le propriétaire n'est pas gauth. Aucun test effectif de création/suppression/prise de propriété n'est exécuté ; les capacités d'un autre jeton/admin ne sont pas déduites de ce constat.

Get-Item -LiteralPath C:\ANT-ACL-143B -Force retourne **PathNotFound**. Coffre absent, aucune sécurité d'enfant, aucun test négatif ni identité maintenance distincte vérifiés. La permission de création du parent ne démontre pas une création fermée dès l'origine ; le plan R14 reste requis, sans exécution. Pas de coffre ou sauvegarde créé.

### P09 — méthode de secret : PARTIEL

Revue réelle de la procédure R17 : aucun mot de passe littéral ; variable SecureString alimentée par une future saisie humaine, argument de cmdlet en mémoire et non valeur dans argv externe ; pas de fichier secret écrit par la séquence, pas de stockage dans C:\ANT, pas de secret runtime/SQL réutilisé ; Dispose et retrait de variable prévus sans promesse d'effacement physique intégral.

Aucune saisie, génération, lecture de coffre, variable d'environnement sensible ou credential réalisée. La séparation effective des workers, du canal de saisie/capture et d'un éventuel gestionnaire humain approuvé reste à établir. Identité runtime inconnue : aucune garantie nouvelle d'inaccessibilité. Conformité documentaire du chemin, pas validation opérationnelle du secret ni audit global des logs.

### P10 — rollback : PARTIEL

Revue R17 section 9 : SID retourné par création et preuve d'absence préalable obligatoires ; compte préexistant ou provenance ambiguë = STOP ; dépendances, sessions/services/tâches, propriétaires/ACE et ressources protégées à vérifier avant retrait ; conservation des preuves ; désactivation éventuelle et suppression soumises à autorisations distinctes ; pas de suppression sur nom seul ni en finally.

Procédure cohérente, mais opérateur habilité, inventaire complet des dépendances et emplacement approuvé de conservation des futures preuves ne sont pas établis. Aucun SID neuf n'existe à vérifier et aucune opération de rollback exécutée. Faisabilité concrète non entièrement démontrée : pas de PASS artificiel par seule présence du texte. MAIN/TEST exclus de tout retour arrière.

## 6. Matrice des preuves réelles

Les identifiants E01–E08 désignent les sorties non secrètes des appels de consultation de cette intervention, transcrites ici ; aucun fichier brut, export de sécurité ou sauvegarde annexe créé.

|Contrôle|Méthode / preuve|Observation nouvelle R18-A|Statut|Blocage|
|---|---|---|---|---|
|P01|E01 : Get-ItemProperty ; E02 : métadonnées shell/cmdlets sérialisées JSON|Windows 10 Home/Core 22H2 build19045 ; PS5.1 Desktop X64 ; Disabled=true|PASS|Aucun dans le périmètre outils|
|P02|E01 : whoami ; E02 : IsInRole ; E03 : groupe Administrators|Jeton Medium filtré, administrateur effectif false|BLOCKED|Opérateur/contexte de création non établis|
|P03|E03/E02 : Get-LocalUser/Group et compteurs|0 correspondance utilisateur et groupe|PASS|Revalidation future nécessaire|
|P04|P03|Aucun compte existant|NON APPLICABLE|Aucun SID à attribuer|
|P05|E04 : Get-Service/CIM/Tasks ; E06 rg ; E08 lectures booléennes lanceurs|291 services, 1 candidat ; CIM et tâches refusés ; aucune référence statique trouvée dans périmètre|PARTIEL|Inventaire identités/tâches incomplet|
|P06|E03 : net accounts|Paramètres partiels de mot de passe/verrouillage lus|PARTIEL|Politique résultante et contraintes complètes inconnues|
|P07|E02 + revue R17|Capacité Disabled confirmée ; aucune stratégie appliquée/observée pour compte absent|PARTIEL|Droits de connexion effectifs non établis|
|P08|E05 : Get-Acl racine et Get-Item coffre|DACL/owner lus ; coffre PathNotFound|PARTIEL|Identité/coffre/tests effectifs absents|
|P09|E07 : revue des sept rapports, notamment R17 §5–7|Méthode humaine prévue sans secret littéral/stockage dépôt|PARTIEL|Séparation réelle/canal/stockage non établis|
|P10|E07 : R17 §9–11 ; limites E04|Rollback par SID et autorisation distincte cohérent|PARTIEL|Dépendances, opérateur et stockage des preuves non établis|

**Bilan : 2 PASS, 1 BLOCKED, 6 PARTIEL, 1 NON APPLICABLE ; aucun contrôle applicable déclaré non exécuté dans son ensemble, mais sous-vérifications inaccessibles/non réalisées explicitement conservées.** Aucun test post-création T01–T12 exécuté. Les erreurs E04 sont des refus d'accès Windows/CIM, pas des tests réussis ni des refus d'approbation utilisateur Codex. Aucun refus d'autorisation Codex rencontré.

## 7. Prérequis satisfaits

Outils locaux 64 bits et paramètre Disabled présents ; nom absent dans utilisateurs/groupes à la lecture ; identité/jeton courant caractérisés sans élévation ; métadonnées du parent accessibles ; méthode documentaire de création et rollback revue. Aucun résultat historique R15 n'est utilisé à la place de ces lectures nouvelles, même lorsque les constats concordent.

## 8. Prérequis manquants

Opérateur habilité et contexte futur autorisé ; inventaire complet des identités services/tâches et indépendance MAIN/TEST ; politique locale/résultante complète et droits de connexion ; identité runtime et séparation effective ; canal privé/stockage humain approuvés ; destination de preuves déjà sécurisée ; faisabilité opérationnelle du rollback. L'absence du coffre demeure un fait, pas une invitation à le créer dans ce lot.

## 9. Risques résiduels

Le compte absent ne réserve pas le nom. Un compte standard nouveau peut recevoir des droits par groupes implicites/ACL communes ; un SID distinct ne protège pas le code partagé ni les secrets contre un runtime privilégié. Les memberships directs ne suffisent pas à certifier les droits effectifs. Le service PostgreSQL visible est préexistant : état Running observé sans identification de son cluster ni accès SQL, aucune confusion avec le cluster dédié historiquement arrêté. Les politiques partielles et tâches invisibles interdisent une garantie exhaustive d'indépendance.

La saisie SecureString reste une méthode future dont la chaîne humaine de collecte doit être sûre ; aucune mémoire, variable sensible, contenu de credential ou log privé inspecté pour lever cette réserve. Les lectures actuelles ne démontrent ni confinement réseau ni sécurité PostgreSQL multiprocessus.

## 10. GO/NO-GO pour une autorisation R18-B

**NO-GO en l'état.** La grille R17 exige P01–P10 satisfaits et opérateur habilité, droits connus, secret sûr, indépendance historique et rollback vérifiables. P02 est bloquant et six contrôles sont incomplets. Aucun assouplissement implicite du palier « compte disabled seulement ».

Prochaine décision proposée : autoriser séparément un complément de préflight borné avec un opérateur humain habilité, permettant d'attester politiques, dépendances, canal privé et destination de preuves sans création. Toute consultation nécessitant une élévation reste à autoriser explicitement ; cette proposition ne l'exécute pas. R18-B n'est pas engagé et une validation du présent rapport ne vaut pas autorisation de création.

## 11. Opérations non réalisées

Aucun compte/groupe/politique/ACL/propriétaire modifié. Aucun secret lu, généré, saisi, copié ou stocké ; aucune variable sensible affichée. Aucun coffre ni sauvegarde ACL créé. Aucun processus sous autre identité, aucune élévation, aucun service/tâche créé, modifié, démarré ou arrêté. Aucun PostgreSQL démarré/contacté, aucune migration, dépendance, modification applicative ou test de création. Aucun code ou script de remédiation exécuté. Seul fichier créé : ce rapport ; sources R11–R17 non modifiées par cette intervention.

## 12. MAIN/TEST préservés

Aucun accès aux parties, sauvegardes ou bases MAIN/TEST. Aucune modification de leurs lanceurs/services/processus. Lectures limitées aux références statiques et métadonnées système autorisées. Aucune disponibilité fonctionnelle réattestée par un test de partie.

E08 : empreintes SHA-256 recalculées, identiques aux références documentaires R15 :

```text
scripts/dev-server.ts F28F3956885FFC4A57BDC6BBA67A50F7C603B604DE4FE9BBE0635FAFCF1899BC
scripts/ant-start-test.ps1 6CA3667B6B2ECA74685C973D958D4EA4D1AF86593BBA0F4EE66E8318D98BBF9B
scripts/ant-start-client.ps1 D231EAAFDE8344DAAAABA18E5F1816D1DF570A79B8F188F8C100641B4E1C62D5
scripts/ant-status.ps1 D97AFE90ACC7D785CDF767AC410B04C10713409E0565DD544EAAB8888FADC940
ANT.bat E5B21E18612430F4D4280BB16C6C75E7B4B1944920EB83417447D6B774C4CF06
ANT E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
docs/technical/POSTGRES-143B-PROPOSITION.json 3668D92BF7841898539128BB6A7AFDBEE4B104383D62F186AF132769DE49407E
```

Ces hashes ne prouvent pas une continuité de service ni une identité runtime. Aucun serveur/test créé, donc aucun processus applicatif à nettoyer pour ce lot ; aucun état de port attesté et aucun processus historique arrêté.

## 13. Verdict et arrêt

**BLOCKED — préflight exécuté dans les droits non privilégiés, conditions d'une création future non réunies.** Ni création, ni activation, ni coffre, ni secret, ni R18-B. B1 reste **BLOCKED** ; déploiement persistant multiprocessus **NO-GO**.

STOP. Ne pas reprendre R13, phase 2, B2/B3/B4 ou 143.C. Attendre validation et autorisation explicitement bornée du prochain lot.
