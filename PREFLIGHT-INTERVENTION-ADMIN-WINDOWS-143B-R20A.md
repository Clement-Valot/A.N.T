# 143.B-R20-A — Dossier opérationnel du préflight administrateur Windows

10 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT. STOP AVANT R20-B.**

## 1. Synthèse exécutive

**PARTIEL — cahier transmis interrompu.** Le fichier joint s'arrête réellement à « 6. Checklist », dans la section 12 « Structure obligatoire ». La suite de cette structure et les éventuelles instructions finales ne sont pas disponibles. Le présent dossier traite les exigences complètes des sections 0 à 11 et les cinq premiers titres imposés, puis propose des rubriques descriptives ; leur ordre après le sixième titre n'est pas présenté comme une structure utilisateur reconstituée. Aucune conclusion de conformité intégrale ni GO documentaire final avant réception de la suite.

Les neuf rapports sources sont disponibles. Le protocole R19 peut être décomposé en lectures indépendantes, mais ne permet pas de promettre la clôture de P02 et P05–P10 : opérateur futur non désigné, accès CIM non expliqué complètement, politiques Home insuffisamment consultables, identités/coffre/tests futurs manquants. Une élévation seule ne lève pas ces dépendances.

A01–A10 : **NOT RUN** pour leur vérification opérationnelle. Toutes les commandes futures : **NON AUTORISÉE / NON EXÉCUTÉE**. Les vérifications documentaires présentées ici ne sont pas des PASS techniques. **R18-B NO-GO ; B1 BLOCKED ; persistant multiprocessus NO-GO ; 143.C non engagé.**

## 2. Décision 143B-R20-A

Autorisation LOCKED : rédiger exclusivement ce rapport. Aucune intervention administrateur, UAC, identité alternative, commande préparée, création de compte/coffre, modification Windows, credential, PostgreSQL, MAIN/TEST, test ou installation. Aucun script exécutable créé. Les lectures du cahier et des rapports sont documentaires ; aucune consultation système supplémentaire réalisée.

R20-B reste une proposition, sans autorisation d'exécution. Les interdictions connues sont appliquées même en l'absence de fin du cahier ; aucune permission supplémentaire n'est déduite de la coupure. Les rapports historiques restent inchangés.

## 3. Sources consultées

|Document disponible|Usage dans ce dossier|
|---|---|
|[R19](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md)|§4–7 causes et consultations ; §8–13 identités, non-intervention et autorisations|
|[R18-A](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md)|§4–6 preuves antérieures exactes ; §8–10 manques et verdict|
|[R17](PREFLIGHT-CREATION-COMPTE-143B-R17.md)|P01–P10, séquence disabled non exécutée, secret et rollback par SID|
|[R16](PLAN-COMPTE-MAINTENANCE-143B-R16.md)|Compte standard, droits et frontières ; autorisations par palier|
|[R15](PREFLIGHT-IDENTITES-NTFS-143B-R15.md)|Observations historiques jeton, parent NTFS, services/tâches et limites|
|[R14](PLAN-EMPLACEMENT-SECURISE-143B-R14.md)|Coffre fermé dès création, privilèges et essais négatifs futurs|
|[R13](EXECUTION-PHASE1-WINDOWS-143B-R13.md)|Arrêt sans sauvegarde, destination sécurisée manquante|
|[R12](PLAN-REMEDIATION-WINDOWS-143B-R12.md)|Séparation maintenance/runtime, publication protégée et paliers|
|[R11](AUDIT-ISOLATION-WINDOWS-143B-R11.md)|Accès privilégiés potentiels et code partagé ; B1 non résolu|

La lecture documentaire a porté sur les fichiers sources ; les sorties d'outil groupées sont volumineuses et tronquées à l'affichage. Aucun nouvel inventaire système n'est déduit de leur lecture. Les constats repris sont identifiés comme historiques et rattachés aux sections sources. Aucune source de cette liste déclarée manquante. Source incomplète : **cahier R20-A joint**, après « 6. Checklist ». Aucune contradiction LOCKED de fond détectée dans la partie disponible ; la conformité de la partie absente ne peut pas être vérifiée.

Références primaires de syntaxe consultées, sans exécution locale : [whoami Windows10](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/whoami), [Get-Acl PowerShell5.1](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/get-acl?view=powershell-5.1), [TaskService.Connect local et jeton courant](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskservice-connect). Les autres références Microsoft du §3 R19 restent les références de conception CIM/GetOwner/TaskFolder/droits des services. Elles ne prouvent ni disponibilité effective, ni droits, ni réussite dans une nouvelle session.

## 4. Situation initiale R18-A/R19

|Contrôle|Statut antérieur|Preuve ou manque, sans nouvelle mesure R20-A|
|---|---|---|
|P01|PASS|Windows10 Home/Core22H2 build19045 ; PS Desktop5.1 X64 ; LocalAccounts, Disabled disponible|
|P02|BLOCKED|gauth, SID fin1001 ; jeton Medium, Administrators deny-only, IsInRole=false|
|P03|PASS|0 utilisateur et 0 groupe ant143b_maint lors de la consultation ; nom non réservé|
|P04|NON APPLICABLE|Compte absent ; aucun SID maintenance inventé|
|P05|PARTIEL|291 services visibles, 1 candidat PostgreSQL Running ; identités services et tâches refusées CIM0x80041003 ; pas de référence statique trouvée dans périmètre|
|P06|PARTIEL|net accounts lisible mais complexité, filtres et politique complète non établis|
|P07|PARTIEL|Capacité disabled connue ; droits de connexion effectifs et configuration future non prouvés|
|P08|PARTIEL|Parent C:\ inspecté ; ownerTrustedInstaller ; coffre PathNotFound ; pas de test sous identités distinctes|
|P09|PARTIEL|Méthode sans secret littéral revue ; canal humain, stockage et séparation effective non établis|
|P10|PARTIEL|Rollback par SID cohérent ; dépendances complètes, acteur habilité et destination de preuves manquants|

R19 : READY documentaire seulement. Aucun compte maintenance, coffre ou isolement effectif créé par ces rapports. Le service PostgreSQL visible ne prouve pas que le cluster dédié est démarré ; aucune connexion n'est autorisée pour le déterminer. Les états ci-dessus ne sont pas réattestés dans R20-A.

## 5. Conditions d'identification de l'opérateur

Fiche à renseigner **avant** toute demande d'exécution R20-B :

|Champ|État présent / condition future|
|---|---|
|Autorisation utilisateur, référence et fenêtre|Non accordées pour R20-B ; préciser commandes et limites|
|Machine cible|À confirmer explicitement ; nom vu historiquement LAPTOP-TE0A1DHA, pas mesure actuelle|
|Identité Windows qualifiée et SID de l'opérateur|À désigner ; ne pas supposer que gauth, Codex ou le futur mainteneur est l'acteur retenu|
|Contexte C1|Session identifiée non élevée, droits de lecture requis ; pas de secret ni d'identité alternative|
|Contexte C2|Session humaine effectivement élevée et expressément autorisée ; Codex n'est pas supposé pouvoir l'obtenir|
|Droits effectifs|À vérifier par consultations sur les seuls objets autorisés ; aucune écriture témoin|
|PID et services/tâches pertinents|À identifier par métadonnées et références non secrètes approuvées, sans deviner tous les node.exe|
|Destination des preuves expurgées|Emplacement existant approuvé, aucune création de coffre ou fichier sensible implicite|

Quatre notions indépendantes : **A** membre d'Administrators, **B** processus à jeton élevé, **C** droits effectifs sur chaque objet, **D** owner/jeton réel des workers. IsInRole et intégrité/groupes du terminal ne décrivent pas les workers. GetOwner donne un propriétaire, pas l'ensemble du token.

L'opérateur humain prend connaissance des commandes et de la collecte avant de demander l'autorisation de sa session ; aucune commande RunAs/Start-Process élevé, aucun changement ExecutionPolicy, profil ou configuration de sécurité n'est fourni comme raccourci. Un terminal élevé existant ne vaut pas autorisation. Avant chaque intervention autorisée, vérifier SID/machine/groupes/privilèges et contexte via les commandes d'identité ci-dessous. Écart = STOP. Aucun privilège permanent pour le runtime. Aucun script privilégié importé depuis le dépôt modifiable par runtime.

## 6. Checklist A01–A10 — vérifications opérationnelles NOT RUN

O = opérateur futur identifié ; H = utilisateur/responsable habilité pour autoriser et attester. Chaque ligne conserve son statut **NOT RUN** ; préparation documentaire ≠ vérification effective.

|ID / objectif et source|Méthode, identité|Attendu / critère PASS / preuve admissible|FAIL / BLOCKED|
|---|---|---|---|
|A01 NOT RUN — autorisation (R20-A§10–11, R19§13)|H : référence d'accord avec machine, O/SID, ID commandes, C1/C2, fenêtre, preuves et STOP|Accord explicite complet ; document d'autorisation sans secret|FAIL : refus ou hors périmètre. BLOCKED : accord absent/ambigu ; aucun lancement|
|A02 NOT RUN — opérateur (R19§6–7)|O : Q02–Q06 et Q07 si appartenance à confirmer|SID/machine/contextes conformes à A01 ; métadonnées minimales datées|FAIL : discordance. BLOCKED : identité non désignée ou lecture inaccessible|
|A03 NOT RUN — nécessité élévation (R19§4–5)|H/O : associer chaque manque à cause prouvée et commande exacte|C1 avant C2, justification par objet ; aucun besoin admin inventé ; fiche par commande|FAIL : élévation automatique/généralisée. BLOCKED : cause inconnue ; conserver E et limiter consultation|
|A04 NOT RUN — commandes (R19§7)|H/O : choisir ID, résoudre PID/SID/chemin/dossier, lire syntaxe et préconditions|Liste fermée indépendante, paramètres vérifiés, outils présents à confirmer par Q01 ; preuve de sélection|FAIL : script global, placeholder deviné ou variante hors liste. BLOCKED : outil/méthode non vérifié|
|A05 NOT RUN — non-modification (R19§7/9)|H/O : revue des cmdlets/méthodes et champs avant chaque exécution|Lectures seulement, pas export/création, pas action de service/tâche ; attestation de revue|FAIL : mutation possible/non maîtrisée. BLOCKED : comportement incertain ; classer C3|
|A06 NOT RUN — secrets (R19§7/12)|H/O : revue des sources/champs, canal privé de revue et destination des seules preuves expurgées|Aucune lecture de secret, zéro argv/env/XML/dump ; schéma de restitution minimal validé|FAIL : risque de valeur sensible. BLOCKED : canal non maîtrisé ; commande C3 jusqu'à résolution|
|A07 NOT RUN — MAIN/TEST (R19§9)|H/O : checklist §10, baseline non intrusive autorisée|Aucune mutation/SQL, périmètre et comparaison bornés ; preuve non secrète|FAIL : interférence ou delta inattendu. BLOCKED : périmètre non défini, observation critique manquante|
|A08 NOT RUN — identités absentes (R19§5/8)|H/O : séparer méthode documentaire, politique actuelle et futur SID/token/coffre|Dépendances C/D consignées, aucun faux PASS ; fiche des preuves non obtenables|FAIL : création/logon/sentinelle pour contourner. BLOCKED : prérequis critique inexistant|
|A09 NOT RUN — STOP (R19§10–11)|H/O : revue des refus, erreurs, fuites et limites par ID|Arrêt connu avant toute création ; aucune alternative à refus utilisateur ; preuve d'accord opérateur|FAIL : poursuite automatique. BLOCKED : traitement d'erreur non défini|
|A10 NOT RUN — preuves (R19§10)|H/O : schéma §9, destination existante approuvée et limites des conclusions|Source, ID, acteur/SID, contexte, date, code, omissions et statut traçables, sans secret|FAIL : capture brute/exposition. BLOCKED : destination ou couverture inconnue ; pas de fichier temporaire de secours|

## 7. Matrice exhaustive des consultations futures

Toutes les lignes restent **NON AUTORISÉE / NON EXÉCUTÉE**. Les catégories de chaque ligne font foi ; les sous-titres de regroupement hérités du brouillon sont seulement des repères historiques. C1 = consultation non privilégiée sous droits accordés ; C2 = nécessité réelle de jeton élevé démontrée ; C3 = exclusion du périmètre futur. **Aucune ligne C2 prête à exécuter n’est établie ici** : les erreurs CIM R18-A n’en prouvent pas la nécessité. Vérifier le contexte élevé du futur opérateur P02 est nécessaire, mais les primitives de lecture du jeton restent C1 ; leur exécution dans un terminal humain élevé exigerait un accord distinct.

Traçabilité corrigée selon R20-A-C2 : les 17 formulations qui n’étaient pas reprises à l’identique de R19 sont retirées et marquées **À DOCUMENTER** : Q01, Q05, Q06, Q08, Q09, Q10, Q15, Q20, Q21, Q23, Q24, Q25, Q26, Q27, Q28, Q30, Q31. Les 14 autres formulations sont retrouvées dans R19 après comparaison des seuls espaces et des échappements Markdown, sans exécution. Cela ne vérifie ni disponibilité locale ni sécurité opérationnelle. Q22 et Q29 restent C3 tant que leur chaîne de droits/prérequis et leur niveau de privilège ne sont pas établis. **PARTIEL** conservé, aucune syntaxe nouvelle ajoutée.

O = opérateur futur identifié, jamais présumé être gauth ; aucune identité n’est autorisée ici. Une expression source retrouvée n’autorise pas sa réutilisation isolée sans les préconditions de R19.

### C1 — lectures sans élévation prévues

|ID commande|Contrôle concerné|Commande exacte|Catégorie|Identité d’exécution|Privilèges requis|Effets secondaires potentiels|Données sensibles potentiellement exposées|Méthode d’expurgation|Preuve attendue|Critère STOP|Statut d’autorisation|
|---|---|---|---|---|---|---|---|---|---|---|---|
|Q01|A04|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|O0|lecture métadonnées outils|Audit/chargement de module possible ; aucune installation|Chemins/profils éventuels exclus par projection|Name/Source seulement|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
|Q02|P02|`whoami.exe /user`|C1 — consultation non privilégiée sous droits accordés|O0|jeton propre|Événement d'audit possible|Identité personnelle|SID et nom utile, masquer adresse|Correspondance autorisation|Compte/machine non conformes ou exit≠0|NON AUTORISÉE / NON EXÉCUTÉE|
|Q03|P02|`whoami.exe /groups`|C1 — consultation non privilégiée sous droits accordés|O0|jeton propre|Audit possible|Principal MicrosoftAccount personnel|Masquer adresse, garder SID/attributs utiles|Distinguer actif/deny-only et Medium/High|Contexte inattendu ou lecture refusée|NON AUTORISÉE / NON EXÉCUTÉE|
|Q04|P02|`whoami.exe /priv`|C1 — consultation non privilégiée sous droits accordés|O0|jeton propre|Audit possible|Métadonnées de sécurité|Nom/état seulement|Absents/listés/désactivés distingués|Erreur ; ne jamais activer un privilège|NON AUTORISÉE / NON EXÉCUTÉE|
|Q05|P02|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|O0|propre identité|Objet mémoire, pas logon|Nom personnel|Projection limitée, pas objet jeton brut|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
|Q06|P02|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|O0|propre jeton|Aucune mutation|Booléen|Booléen seul|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
|Q07|P02,P06|`Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction Stop \| Select-Object Name,SID,ObjectClass`|C1 — consultation non privilégiée sous droits accordés|O0|lecture SAM autorisée|Audit possible|Identités locales|Seulement membres utiles, pas adresse personnelle superflue|Membership établi|Erreur ou objet non résolu|NON AUTORISÉE / NON EXÉCUTÉE|
|Q08|P05|**INSTRUCTION DESCRIPTIVE — E3/N2** : inventorier les services visibles et conserver une couverture bornée ; source [R19 C02, L135–148](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:135) ; audit C3-04|C3 — lacune documentaire, exclue de R20-B|O0|SCM enumerate/query|Audit possible ; pas Start/Stop|Noms de services|Compteur/candidats utiles|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q09|P05|**INSTRUCTION DESCRIPTIVE — E3/N2** : consulter les dépendances du seul service identifié et approuvé ; source [R19 C02, L128–133](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:128) ; audit C3-05|C3 — lacune documentaire, exclue de R20-B|O0|query/enumerate dependents|Audit, aucune action SCM|Noms de dépendances|Noms pertinents seulement|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q10|P05|**INSTRUCTION DESCRIPTIVE — E3/N2** : consulter uniquement ObjectName sur les clés des services approuvés ; source [R19 C02, L135–148](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:135) ; audit C3-06|C3 — lacune documentaire, exclue de R20-B|O0|lecture registre|Audit possible ; aucune lecture ImagePath/Parameters|Nom de compte ; jamais secret recherché|Nom qualifié/SID utile|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q11|P06|`net.exe accounts`|C1 — consultation non privilégiée sous droits accordés|O0|lecture NetAPI|Audit possible, aucun paramètre modificatif|Règles sécurité|Valeurs strictement utiles et exit code|Résultat daté ; couverture partielle explicitée|Exit≠0, encodage ambigu, ne pas déduire complexité|NON AUTORISÉE / NON EXÉCUTÉE|
|Q12|P06,P07|`Get-LocalGroup -ErrorAction Stop \| Select-Object Name,SID`|C1 — consultation non privilégiée sous droits accordés|O0|lecture SAM|Audit possible|Noms/SID|Garder groupes utiles et couverture|Liste obtenue, pas preuve de tous droits|Erreur ou couverture insuffisante|NON AUTORISÉE / NON EXÉCUTÉE|
|Q13|P06,P07|`Get-LocalGroupMember -SID 'S-1-5-32-545' -ErrorAction Stop \| Select-Object Name,SID,ObjectClass`|C1 — consultation non privilégiée sous droits accordés|O0|lecture SAM|Audit possible|Identités personnelles|Projection limitée|Membres directs connus|Membre non résolu/refus, pas saut silencieux|NON AUTORISÉE / NON EXÉCUTÉE|
|Q14|P07|`Get-Command Microsoft.PowerShell.LocalAccounts\New-LocalUser -ErrorAction Stop \| Select-Object Name,@{Name='DisabledAvailable';Expression={$_.Parameters.ContainsKey('Disabled')}}`|C1 — consultation non privilégiée sous droits accordés|O0|métadonnées cmdlet|Chargement module possible|Aucun credential|Nom/booléen|DisabledAvailable=true ; pas test de création|Absent/false/module indisponible|NON AUTORISÉE / NON EXÉCUTÉE|
|Q15|P08|**INSTRUCTION DESCRIPTIVE — E3/N2** : analyser owner, DACL, héritage et droits parent/enfant de la racine ; source [R19 C06, L235–250](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:235) ; audit C3-07|C3 — lacune documentaire, exclue de R20-B|O0|READ_CONTROL|Audit possible, pas SACL/-Audit|Noms/SID/métadonnées|ACE utiles, aucun contenu fichier|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q16|P08|`Get-Item -LiteralPath 'C:\' -Force -ErrorAction Stop \| Select-Object FullName,Attributes,LinkType`|C1 — consultation non privilégiée sous droits accordés|O0|lecture attributs|Audit possible|Chemin connu|Champs limités|Parent identifié ; analyse pas exhaustive volume|Reparse inattendu, état inconnu|NON AUTORISÉE / NON EXÉCUTÉE|
|Q17|P08|`Get-Item -LiteralPath 'C:\ANT-ACL-143B' -Force -ErrorAction Stop \| Select-Object FullName,Attributes,LinkType`|C1 — consultation non privilégiée sous droits accordés|O0|lecture attributs|Audit possible|Chemin connu|Résultat ou code PathNotFound|PathNotFound=absent, pas sûr|AccessDenied=inconnu ; existence inattendue=STOP|NON AUTORISÉE / NON EXÉCUTÉE|
|Q18|P10|`Get-Item -LiteralPath '<DESTINATION_EXISTANTE_APPROUVEE>' -Force -ErrorAction Stop \| Select-Object FullName,Attributes,LinkType`|C1 — consultation non privilégiée sous droits accordés|O0|métadonnées|Audit possible|Chemin personnel éventuel|Alias stable si chemin non nécessaire à publier|Objet connu sans reparse inattendu|Placeholder/absence/refus : BLOCKED ; pas création|NON AUTORISÉE / NON EXÉCUTÉE|
|Q19|P10|`Get-Acl -LiteralPath '<DESTINATION_EXISTANTE_APPROUVEE>' -ErrorAction Stop \| Select-Object Owner,AreAccessRulesProtected,Access`|C1 — consultation non privilégiée sous droits accordés|O0|READ_CONTROL|Audit possible|Noms/SID|Métadonnées utiles seulement|Droits évaluables sans lire fichiers présents|Protection/exclusion runtime non démontrable : PARTIEL|NON AUTORISÉE / NON EXÉCUTÉE|
|Q20|A07|**INSTRUCTION DESCRIPTIVE — E3/N2** : comparer les empreintes des sept fichiers de garde explicitement listés ; source [R19 §9, L301–310](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:301) ; audit C3-08|C3 — lacune documentaire, exclue de R20-B|O0|lecture du fichier non secret|Lecture disque/audit, aucun write|Chemin non secret de liste fermée|Path/Hash seuls|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|

Q01, Q09, Q10 et Q20 sont désormais À DOCUMENTER : leurs indications de périmètre du brouillon ne sont pas des commandes exécutables. La liste des sept fichiers de garde demeure celle de R18-A §12, sans credential/.env/PGDATA ni données de partie. Un placeholder non résolu, un objet de dépendance absent ou une lecture incomplète interdit toute conclusion exhaustive.

### C2 — lectures en contexte élevé à autoriser expressément

Les lignes Q21–Q31 étaient regroupées en contexte élevé dans le premier dossier. Ce regroupement ne prouvait pas la nécessité d’élévation. **Elles sont toutes C3 dans cette complétion**, soit faute de formulation exacte indépendante, soit faute de justification et préconditions. Aucune relance élevée n’est préparée comme autorisée.

|ID commande|Contrôle concerné|Commande exacte|Catégorie|Identité d’exécution|Privilèges requis|Effets secondaires potentiels|Données sensibles potentiellement exposées|Méthode d’expurgation|Preuve attendue|Critère STOP|Statut d’autorisation|
|---|---|---|---|---|---|---|---|---|---|---|---|
|Q21|P05|**INSTRUCTION DESCRIPTIVE — E3/N2** : établir les identités configurées des services sans publier PathName ; source [R19 C02, L119–148](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:119) ; audit C3-09|C3 — lacune documentaire, exclue de R20-B|Oa expressément approuvé|droits fournisseur WMI requis, admin non suffisant par hypothèse|Audit/appel fournisseur ; aucune méthode de modification|Noms de comptes|Seulement lignes pertinentes et compteur/couverture|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q22|P05|`Get-ScheduledTask -ErrorAction Stop \| Select-Object TaskPath,TaskName,@{Name='UserId';Expression={$_.Principal.UserId}},@{Name='GroupId';Expression={$_.Principal.GroupId}},@{Name='LogonType';Expression={$_.Principal.LogonType}},@{Name='RunLevel';Expression={$_.Principal.RunLevel}}`|C3 — nécessité d’élévation / chaîne de dépendances à établir|Oa approuvé|droits de lecture tâches/fournisseur|Audit seulement ; aucune tâche lancée|Chemins et comptes personnels|Champs utiles, pas XML/Actions|Couverture prouvée ou lacunes nommées|STOP : classification C2 non démontrée ou prérequis incomplets ; exécution exclue|NON AUTORISÉE / NON EXÉCUTÉE|
|Q23|P05 alternative|**INSTRUCTION DESCRIPTIVE — E3/N2** : prévoir un client COM local Schedule.Service en lecture ; source [R19 C03, L159–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:159) ; audit C3-10|C3 — lacune documentaire, exclue de R20-B|Oa approuvé|COM disponible|Création objet mémoire, activation COM/audit ; ne pas utiliser si démarrage de service requis|Aucun secret|Pas d'objet brut publié|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q24|P05 alternative|**INSTRUCTION DESCRIPTIVE — E3/N2** : prévoir la connexion locale du client COM avec le jeton courant ; source [R19 C03, L162–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:162) ; audit C3-11|C3 — lacune documentaire, exclue de R20-B|Oa, Q23 réussi|aucun credential|Audit/RPC local ; pas PostgreSQL|Aucun credential fourni|Code d'état seulement|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q25|P05 alternative|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|Oa|droit lecture dossier|Audit seulement|Chemin de dossier|Chemin utile|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
|Q26|P05 alternative|**INSTRUCTION DESCRIPTIVE — E3/N2** : comptabiliser les sous-dossiers de tâches accessibles et les lacunes ; source [R19 C03, L164–180](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:164) ; audit C3-13|C3 — lacune documentaire, exclue de R20-B|Oa|lecture dossier|Audit seulement|Noms dossiers|Liste utile et couverture|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q27|P05 alternative|**INSTRUCTION DESCRIPTIVE — E3/N2** : collecter les seuls principaux des tâches, y compris cachées si accessibles ; source [R19 C03, L164–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:164) ; audit C3-14|C3 — lacune documentaire, exclue de R20-B|Oa|droits de lecture tâches|Audit seulement ; pas Run/Register|Identités/chemins|Projection minimale, pas Definition/Xml complet|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q28|P05,P09|**INSTRUCTION DESCRIPTIVE — E3/N2** : identifier un processus déjà attesté par PID et date avant toute conclusion sur son owner ; source [R19 C04, L187–212](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:187) ; audit C3-15|C3 — lacune documentaire, exclue de R20-B|Oa|accès WMI lecture, pas SeDebug activé|Audit/appel fournisseur|Nom/PID/date, pas CommandLine|Ne pas afficher objet brut|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q29|P05,P09|`$antR20Owner = Invoke-CimMethod -InputObject $antR20Process -MethodName GetOwner -ErrorAction Stop`|C3 — nécessité d’élévation / chaîne de dépendances à établir|Oa|Q28 réussi, droits méthode|Audit ; aucune mutation du processus|Nom/domaine owner|Pas ErrorRecord brut ; seulement résultat utile après Q30|ReturnValue0 indispensable|STOP : classification C2 non démontrée ou prérequis incomplets ; exécution exclue|NON AUTORISÉE / NON EXÉCUTÉE|
|Q30|P05,P09|**INSTRUCTION DESCRIPTIVE — E3/N2** : vérifier ReturnValue avant de restituer les métadonnées owner utiles ; source [R19 C04, L191–212](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:191) ; audit C3-16|C3 — lacune documentaire, exclue de R20-B|Oa|mémoire de lecture|Affichage seulement|Compte personnel|Masquer partie personnelle non utile|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|
|Q31|P05,P09|**INSTRUCTION DESCRIPTIVE — E3/N2** : prévoir la résolution du propriétaire qualifié en SID et ses limites ; source [R19 C04, L205–212](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:205) ; audit C3-17|C3 — lacune documentaire, exclue de R20-B|Oa|Q30=0 ; résolution Windows locale|Résolution peut contacter une autorité de comptes : autoriser seulement si locale maîtrisée|SID/nom de domaine|SID utile seul|Traçabilité de l’opération seulement ; commande indépendante non restaurée|NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées|NON AUTORISÉE / NON EXÉCUTÉE|

Le parcours COM récursif existe en R19, mais sa décomposition indépendante Q23–Q27 n’y figure pas à l’identique : **À DOCUMENTER**, sans reproduire un script global. La préparation d’un appel indépendant sûr doit préciser dossier, objets préalables, droits et effets possibles d’activation COM. Aucune exécution dans R20-B de ces lignes non finalisées.

Q29 est bien présent dans R19 mais dépend d’un objet processus validé et du contrôle ReturnValue : sa présence seule ne forme pas un parcours sûr. Owner ne prouve pas tout le token ; aucun test sous identité de substitution.

### C3 — opérations exclues, jamais proposées à exécution R20-B

|ID / contrôles|Opération exclue / syntaxe non fournie|Motif, effets et exposition|Identité/droits et expurgation|Attendu / STOP|Autorisation|
|---|---|---|---|---|---|
|X01 / P02|UAC, RunAs, processus autre identité ou élévation automatique|Changement de contexte non autorisé par ce dossier|Aucun acteur autorisé ici ; pas de raccourci|Session humaine future seulement après accord ; sinon STOP|NON AUTORISÉE / NON EXÉCUTÉE|
|X02 / P03,P07,P10|Créer/activer/désactiver/supprimer compte ou modifier groupes/droits|Mutation ; SID/provenance et dépendances critiques|Hors consultation ; aucune commande d'action fournie|Pas de compte témoin ni rollback réel|NON AUTORISÉE / NON EXÉCUTÉE|
|X03 / P08,P10|Coffre, ACL/owner, backup/restauration, écriture/suppression de sonde|Mutation NTFS ; aucun test négatif sans lot propre|Aucun droit d'écriture accordé ; ne pas exporter ACL|Dépendances futures conservées|NON AUTORISÉE / NON EXÉCUTÉE|
|X04 / P06,P07|Dump/export SAM/SECURITY, secedit export, XML complet, nouvel outil/collecteur de politique|Fichiers sensibles/effets non bornés ; méthode absente|Pas d'installation/Add-Type improvisé ; pas expurgation après lecture de secrets|Politique non consultable reste PARTIEL/BLOCKED|NON AUTORISÉE / NON EXÉCUTÉE|
|X05 / P05,P09|PathName/CommandLine/Arguments/env, clés service complètes, credentials, logs bruts, sc qc brut|Divulgation possible avant expurgation|Aucun accès autorisé ; projection limitée obligatoire sur autres lignes|Risque sensible => exclusion, pas tentative pour vérifier|NON AUTORISÉE / NON EXÉCUTÉE|
|X06 / P05|Run/Register/Delete tâche ; Start/Stop/Change service ; lecture exigeant démarrage non maîtrisé|Mutation/effet service|Aucun acteur autorisé ; pas de variante de démarrage|Service arrêté/inaccessible => BLOCKED|NON AUTORISÉE / NON EXÉCUTÉE|
|X07 / P09|Saisie/lecture/génération/rotation/stockage de credentials|Secrets non nécessaires à une consultation de faisabilité|Ni humain ni Codex autorisé dans R20-B|Aucune valeur demandée|NON AUTORISÉE / NON EXÉCUTÉE|
|X08 / tous|SQL, port/base PostgreSQL, migration, accès partie MAIN/TEST, test métier|Hors périmètre et risque de mutation/données|Aucune identité SQL utilisée|STOP avant toute connexion|NON AUTORISÉE / NON EXÉCUTÉE|
|X09 / A04|Script global R19 exécuté depuis dépôt modifiable, wrapper ou export généré|Actions non contrôlées/risque code privilégié|Commandes courtes revues seulement|Aucun script de remédiation créé/exécuté|NON AUTORISÉE / NON EXÉCUTÉE|

Si une consultation C1/C2 expose potentiellement un secret, implique une cible distante imprévue ou un effet modificatif non maîtrisé, elle devient **C3 pour ce périmètre**, sans chercher à l'exécuter puis expurger a posteriori.

**Rectificatif de traçabilité R20-A-C3** : le décompte initial est de 31 occurrences du marqueur dans le document, dont 17 lignes Q et 14 reprises narratives. Les 17 lignes ne conservaient qu’un même libellé de remplacement, pas leurs syntaxes antérieures. Audit : E1=0, E2=0, E3=13, E4=1, E5=3. Treize lignes deviennent des instructions descriptives non exécutables avec références R19 ; Q01/Q05/Q06 restent ambiguës et Q25 reste une lacune. Aucune commande antérieure n’est reconstruite, aucune catégorie C1/C2/C3 n’est modifiée. Voir [audit C3](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md), inventaire avant correction et limites. Les mentions de 17 variantes absentes ci-dessous sont conservées comme historique C2 ; elles ne signifient plus 17 lacunes de méthode après classement. **R20-A reste PARTIEL ; R20-B non autorisé.**

**Consolidation C4 — 11 novembre 2026.** Q01/Q05/Q06 restent ouvertes (E5 en C3, D6 en C4) : sources candidates [R19 C00 L93–98](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93) et [C01 L106–117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106), sans preuve des variantes autonomes retirées. Q25 reste ouverte (E4, D3) : [R19 C03 L180–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:180) fournit une entrée racine dans un parcours récursif, pas la méthode autonome bornée attendue par A04. « Indépendante » ne démontre pas une seconde source de corroboration. Aucune syntaxe ni catégorie C1/C2/C3 modifiée. Voir [C4, analyses et matrice T01–T12](CONSOLIDATION-BLOCAGES-143B-R20A-C4.md) : décisions/documentation CAT-A, observations futures CAT-B, configuration/tests CAT-C ; les dépendances système ne sont pas résolues par une reformulation. Quatre formulations ouvertes, aucune clôture C4. R20-B NON AUTORISÉ.

**Consignation C6 — 11 novembre 2026.** L’utilisateur a explicitement validé **Q01-A, Q05-A, Q06-A, Q25-A, T01-B, T06-B, T09-B**, décisions **LOCKED dans leur portée documentaire** ; voir le [registre C6](REGISTRE-ARBITRAGES-143B-R20A-C6.md). Q01 adopte R19 C00 comme base d’un nouveau contrat, sans restauration historique ni fusion de listes ; A04 reste incomplet. Q05/Q06 adoptent ensemble acquisition/restitution de R19 C01 et AdministratorActive avec STOP contextuel ; contrat partagé à formaliser, sans consultation autonome inventée ni preuve de droits objets. Q25 reste ouverte : demande de documentation validée, méthode non documentée/non validée. T01 reporte opérateur/machine ; T06 maintient la source de politique non identifiée ; T09 reporte responsable/canal/destination des preuves. Ces sept orientations ne sont plus en attente de décision ; leurs contrats, lacunes et preuves demeurent ouverts. Les mentions C3/C4 antérieures restent historiques, sans effacement des ambiguïtés de syntaxe. Aucune ligne Q, catégorie C1/C2/C3, condition STOP ou résultat historique modifié. A01–A10 NOT RUN ; R20-A PARTIEL ; R20-B NON AUTORISÉ.

**Consolidation documentaire 143.B-R20-A-C10 — 11 novembre 2026.** Source : [C9, registres D8 et contrats arbitrés](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:33). Les décisions utilisateur **D8-01-B et D8-02-A sont LOCKED dans leur portée documentaire** ; les décisions C6 restent applicables. Cette note ajoute des références et les conclusions documentaires C9 ; elle ne remplace ni les notes C6, ni les formulations, tableaux, identifiants, catégories, commandes ou conditions STOP historiques ci-dessus.

- **D8-01-B / Q01 :** distinction entre l’inventaire complet R19 C00 et les outils dont les usages sont explicitement reliés aux consultations futures ; voir [C9 §5, contrat Q01 révisé](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:48) et [§6, matrices Q01-M1/Q01-M2](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:68). Aucun outil C00 supprimé, aucun usage inventé pour Get-LocalUser, aucune disponibilité réelle démontrée ni réduction implicite des prérequis ou des STOP. Absence d’usage documenté ne signifie pas inutilité. **Q01 reste PARTIEL ; E7-02 reste PARTIELLEMENT TRAITÉ**, la couverture C00/A04 étant encore incomplète.
- **D8-02-A / Q05-Q06 :** une unité documentaire partagée fondée sur R19 C01 conserve deux objectifs identifiables : **Q05, identification de l’opérateur ; Q06, observation de l’indicateur AdministratorActive**. Voir [C9 §7, décision consignée](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:122), [§8, contrat partagé](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:137), [§9, correspondance A04](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:166) et [§14, verdict](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:224). **DOCUMENTAIREMENT FINALISÉ — CONTRAT CIBLE UNIQUEMENT.** Le découpage historique A04 et les cellules Q05/Q06 ne sont pas réécrits ; la cible est intégrée ici par référence, sans nouvelle commande ou consultation autonome. Cette transcription documentaire ne constitue pas une exécution. Aucun résultat Windows, SID, opérateur ou machine présumé ; AdministratorActive ne démontre pas les droits effectifs sur les objets. P02 reste dans son état historique ; A01–A10 restent NOT RUN.
- **Évolution des écarts, sans effacement de leur histoire :** C7/C8 conservaient les écarts ouverts ; les décisions explicites puis la rédaction C9 permettent **E7-01 CLOS DOCUMENTAIREMENT**, portée de Get-LocalUser clarifiée sans inventer d’usage ([C9 §10](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:178)) ; **E7-02 PARTIELLEMENT TRAITÉ**, couverture des besoins futurs incomplète ([C9 §11](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:192)) ; **E7-03 CLOS DOCUMENTAIREMENT**, articulation cible partagée à deux objectifs définie ([C9 §12](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:206)). Ces clôtures sont documentaires et ne signifient pas que les contrôles Windows ont été exécutés. Elles ne créent aucun PASS technique et ne remplacent aucun résultat historique.
- **Réserves maintenues :** Q25-A, méthode autonome encore à documenter et non validée ; T01-B, report validé et opérateur/machine non désignés ; T06-B, report validé et source de politique non identifiée ; T09-B, report validé et chaîne de preuves non établie. Les dépendances CAT-A/B/C sont conservées ; **7 CAT-A / 5 CAT-B / 4 CAT-C est le décompte historique C4, non recalculé après C9**. Présence effective des outils, identité/jeton, droits objets, couverture et collecte expurgée restent des preuves futures distinctes, non autorisées ici ; voir [C9 §15–16](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:241). **R20-A reste PARTIEL ; R20-B NON AUTORISÉ.**

## 8. Plan de levée des blocages P02 et P05–P10

Aucun contrôle P n’est déclaré PASS dans cette complétion. Les références Q sont celles de la matrice corrigée : une référence À DOCUMENTER/C3 est une lacune, jamais une commande disponible à l’exécution.

### 8.1 P02 — Privilèges de l’opérateur

1. **R18-A : BLOCKED**, jeton Medium, Administrators deny-only et IsInRole=false, malgré appartenance administrative locale (R18-A §4–5).
2. **R19 §4–6 :** contexte administratif du futur opérateur réellement requis ; aucune preuve que l’appartenance suffit ou que cet opérateur sera gauth.
3. Manquent : nomination, SID/machine autorisés, jeton élevé effectivement vérifié, droits de lecture des ressources et référence d’accord.
4. Commandes : Q02/Q03/Q04/Q07 reprennent R19 C01 ; les formulations indépendantes Q05/Q06 sont **À DOCUMENTER**, sans nouvelle syntaxe. Le bloc source C01 existe mais ne devient pas un script global autorisé.
5. Identité : opérateur humain nominativement autorisé ; lecture de son propre jeton. Aucun UAC/RunAs automatique ou accès supposé pour Codex.
6. Preuves attendues : identité/SID, intégrité, attributs des groupes, privilèges listés et autorisation ; distinguer groupe administratif, jeton élevé et droits objets.
7. PASS futur : chaîne complète concordante ; FAIL : acteur hors périmètre ; BLOCKED : contexte/droits inconnus ou collecte incomplète. **État actuel non réattesté.**
8. Dépendances : autorisation humaine future et méthode complète de lecture indépendante ; pas création témoin.
9. STOP : identité ou privilège non conforme, refus d’autorisation, besoin d’élever non autorisé ou d’écrire pour tester.

### 8.2 P05 — Services et tâches planifiées

1. **R18-A : PARTIEL**, 291 services visibles ; identités CIM et tâches en échec0x80041003 ; recherche statique limitée sans correspondance.
2. **R19 §4–5/C02–C04 :** refus d’accès confirmé, origine fine E ; amélioration par élévation seulement hypothétique, autres interfaces B envisageables.
3. Manquent : inventaire complet borné des tâches/dossiers et services, principaux qualifiés/SID, dépendances MAIN/TEST, owner des PID réellement attestés.
4. Commandes : Q08–Q10/Q21 et Q23–Q28/Q30–Q31 sont **À DOCUMENTER** sous forme indépendante exacte. Q22 et Q29 sont présents en R19 mais classés C3 faute de chaîne complète de droits/prérequis. Aucune ligne élevée prête n’est établie.
5. Identité : opérateur autorisé avec droits de lecture objet ; jeton élevé seulement sur besoin établi et accord séparé. Pas activation de privilège debug ou lancement de worker.
6. Preuves : couverture attendue/obtenue, erreurs/dossiers omis, principaux et références non secrètes ; PID/date/owner ne suffisent pas à décrire le token.
7. PASS futur : absence de lacune critique et dépendance historique examinée ; FAIL : dépendance incompatible ou interférence ; PARTIEL/BLOCKED : inventaire incomplet. Refus ne signifie pas absence d’objet.
8. Dépendances : PID/service/dossier approuvés et méthodes indépendantes à finaliser ; les identités futures restent inexistantes selon R18-A.
9. STOP : refus utilisateur global, accès Windows refusé pour le contrôle, résultat ambigu, nécessité d’arguments/secrets ou d’un démarrage de service. Pas de changement de terminal/interface pour contourner un refus.

### 8.3 P06 — Politiques locales Windows

1. **R18-A : PARTIEL**, net accounts a retourné des règles d’âge/longueur/historique/verrouillage, pas toute la politique.
2. **R19 C05 :** manque de méthode/source de politique effective sur Home ; aucune erreur spécifique démontrant que l’élévation résoudrait complexité/LSA.
3. Manquent : complexité, filtres applicables, autorité/conditions de création et règles résultantes, avec source/date/portée.
4. Commandes minimales déjà exactes : Q11/Q12/Q07/Q13. Consultation complète de politique : **À DOCUMENTER**, aucun export/dump ou collecteur improvisé. Les assertions d’un responsable doivent référencer une source effective déjà disponible et approuvée, pas une valeur Windows par défaut.
5. Identité : lecteur autorisé et responsable de politique ; besoin administratif non présumé.
6. Preuves : valeurs applicables et couverture de chaque règle, omissions explicites ; jamais secrets ou base de sécurité.
7. PASS futur seulement si règles nécessaires connues et compatibles ; FAIL si incompatibilité confirmée ; BLOCKED si moyen/source absent ; PARTIEL si net accounts reste la seule preuve.
8. Dépendances : outil natif/source consultative disponible et vérifié ; tout nouveau collecteur est hors lot.
9. STOP : méthode exigeant export sensible, installation, modification de politique ou identité non autorisée. Ne pas assouplir la règle pour rendre la création possible.

### 8.4 P07 — Restrictions d’ouverture de session

1. **R18-A : PARTIEL**, capacité Disabled documentée et métadonnées présentes, aucune stratégie nouvelle appliquée.
2. **R19 C05 :** politique actuelle inconnue et dépendances C/D à un compte, droits et session futurs ; élévation seule insuffisante.
3. Manquent : Allow/Deny effectifs local, RDP, réseau, batch et service, groupes/privilèges concernés ; futur token maintenance non disponible.
4. Commandes exactes : Q12/Q13/Q14 ; lecture complète des droits : **À DOCUMENTER**. Aucune commande de création/activation/logon.
5. Identité : lecteur et responsable habilités ; pas le compte maintenance inexistant et pas un admin substitué au runtime.
6. Preuves : distinguer capacité de l’API, politique effective actuelle et restrictions seulement envisagées ; source/date/portée obligatoires.
7. PASS futur limité à ce qui est prouvé ; FAIL : droit incompatible établi ; PARTIEL/BLOCKED : politique ou futur jeton non vérifiable. Aucune réussite par simple plan de refus de logon.
8. Dépendances : compte/SID et session future séparément autorisés pour prouver des effets réels. Compte disabled n’est pas preuve de toutes les politiques ; Deny réseau Windows n’interdit pas seul le TCP sortant PostgreSQL.
9. STOP : besoin de créer/activer pour vérifier, changement de politique ou absence de moyen consultatif sûr.

### 8.5 P08 — Droits effectifs sur le futur coffre ACL

1. **R18-A : PARTIEL**, parent lisible, propriétaire TrustedInstaller, DACL protégée ; coffre PathNotFound.
2. **R19 C06 :** parent déclaratif consultable sans admin ; coffre et SID distincts absents, tests effectifs D non exécutés.
3. Manquent : futurs vrais jetons/runtime et maintenance, DACL de l’enfant dès création, droits indirects et tests négatifs.
4. Q16/Q17 exactes ; variante indépendante Q15 **À DOCUMENTER**. Source R19 C06 existe avec initialisation/lecture d’ACL mais pas la variante compacte proposée au départ. Aucun droit d’écriture testé.
5. Identité : lecteur READ_CONTROL ; droits effectifs à analyser pour le jeton concerné, pas ceux de l’admin observateur.
6. Preuves : owner/ACE/masques/héritage, InheritOnly, droits parent et enfant, groupes actifs/deny-only et privilèges. Distinguer création0x4, DELETE_CHILD0x40 du parent, DELETE0x10000 de l’enfant, WRITE_DAC0x40000 et WRITE_OWNER0x80000.
7. PASS futur uniquement dans une portée déclarative établie ; FAIL si risque incompatible prouvé ; PARTIEL/BLOCKED si cible/jeton/tests manquants. Aucune sécurité de coffre absente réputée validée.
8. Dépendances : coffre fermé dès création selon R14 et tests sous vrais comptes dans un futur lot autorisé. Pas de création de fichier témoin ni de modification globale C:\.
9. STOP : reparse/owner/ACE ambigu, existence inattendue, accès refusé ou besoin d’une mutation pour prouver.

### 8.6 P09 — Gestion sécurisée des credentials

1. **R18-A : PARTIEL**, procédure R17 sans secret littéral et sans fichier secret dans dépôt ; séparation/canal effectifs non vérifiés.
2. **R19 C07 :** limites organisationnelles/identités/configuration/tests C/D, non résolues par élévation.
3. Manquent : identité/runtime et pouvoirs réels, canal humain privé, code protégé, destination humaine approuvée et impossibilité de propagation aux workers.
4. **Aucune commande d’accès à un credential.** Revue R17 §5–7 et attestations sans ouvrir de coffre. Q28–Q31 ne constituent pas encore une chaîne complète ; owner seul ≠ frontière démontrée.
5. Identité : responsable habilité attestant la méthode et opérateur autorisé aux seules métadonnées ; Codex ne reçoit aucune valeur.
6. Preuves : méthode de saisie future, absence de secret dans code/argv/env/log, contrôle de collecte et stockage hors C:\ANT inaccessible runtime, uniquement par faits attestés sans secret.
7. PASS futur si portée et chaîne sont réellement prouvées ; FAIL : exposition ou accès privilégié démontré ; PARTIEL/BLOCKED si séparation/canal non établis.
8. Dépendances : maintenance/runtime distincts, publication et essais factices d’isolation futurs séparément autorisés ; aucun remboursement de manque de preuve par lecture d’un vrai secret.
9. STOP : besoin de demander/générer/lire un secret, stockage accessible ou méthode de collecte non maîtrisée.

### 8.7 P10 — Faisabilité du rollback par SID

1. **R18-A : PARTIEL**, procédure cohérente mais opérateur, inventaire complet et destination de preuves manquants.
2. **R19 C08 :** cohérence vérifiable par lecture ; provenance d’un SID neuf et dépendances futures D non disponibles avant création.
3. Manquent : source de preuve de création, autorisations, destination existante sûre, dépendances/services/tâches/owners/ressources protégées et éventuelles sessions.
4. Q18/Q19 exactes si destination approuvée ; revue R17 §9 ; dépendances P05 non clôturées. Aucun Remove/Disable ni compte de test.
5. Identité : opérateur/responsable habilités pour consultation, pas permission de retrait déduite du compte admin.
6. Preuves : baseline d’absence et SID **retourné par création acceptée** lors d’un futur lot, dépendances et conservation, référence d’accord distinct pour toute destruction. Retrouver le nom après erreur ne prouve pas la provenance.
7. PASS futur : cohérence et prérequis réellement vérifiables dans la portée déclarée ; FAIL : risque de suppression d’un préexistant ; PARTIEL/BLOCKED : destination/dépendances/provenance inconnues.
8. Dépendances : preuve de future création et états futurs ne sont pas obtenables ici ; suppression/recréation du même nom ne restaure pas le SID.
9. STOP : nom seul, provenance ambiguë, ressource détenue/dépendance non levée ; pas de rollback automatique, pas suppression de profil/fichier/ACL ni MAIN/TEST.

## 9. Protection des données sensibles

**Règles préparées, non testées.** Aucun secret stocké dans C:\ANT ; aucune valeur manipulée pendant cette complétion.

Schéma par observation future : ID commande, contrôle, référence d'autorisation, date/fuseau, machine, acteur/SID, contexte C1/C2, source/objet borné, code retour/HRESULT, résultat utile, omissions et statut, limites de conclusion. Pour les commandes dépendantes, lier les ID sans collecter les objets bruts. Pour une tâche : chemin/identité/configuration de connexion seulement ; pour un processus : PID/date/owner, aucun argument ; pour NTFS : owner/ACE de chemins approuvés, aucun contenu ni SACL.

Exclusions absolues : mots de passe, tokens d'authentification, clés privées, connection strings sensibles, contenu de coffre, variables sensibles, argv, dumps/exports complets. « Jeton » dans Q02–Q06 désigne uniquement ses métadonnées de sécurité, pas une valeur d'authentification sérialisée. Ne pas afficher ErrorRecord complet, objets CIM/COM/registre complets, `$env:*`, variables de session ou profils.

Avant insertion au rapport, l'opérateur humain vérifie dans un canal approuvé les **seuls champs autorisés** ; masque l'adresse MicrosoftAccount et autres noms personnels inutiles, remplace par alias stable si pertinent, conserve le SID nécessaire seulement dans le périmètre d'audit. Une source susceptible d'être un secret ne doit pas être lue pour ensuite être masquée : commande C3 jusqu'à résolution. Aucun credential transmis à Codex, aucun scanner de secret affichant des valeurs, aucun fichier temporaire de secours. Destination non définie = A10 BLOCKED ; pas de coffre créé pour les preuves.

Les lectures peuvent générer des événements d'audit ou appels fournisseurs : non-modificatif signifie aucune mutation volontaire d'objet/configuration, pas absence totale de trace OS. Tout effet opérationnel non maîtrisé exige exclusion/STOP.

## 10. Checklist MAIN/TEST future — aucune vérification exécutée ici

|Contrôle de préservation|Méthode de preuve non intrusive à autoriser|Limite / arrêt|
|---|---|---|
|Services non redémarrés|Journal d'opération sans Start/Stop ; états et métadonnées autorisées avant/après|État identique ne prouve pas absence de redémarrage intermédiaire ; événement inattendu à documenter|
|Processus non interrompus|PID/date de création des seuls processus déjà approuvés si lecture autorisée|PID seul insuffisant ; pas de Stop-Process ni scan de commande pour identifier|
|Ports non modifiés|Aucune commande réseau/configuration ; référence des configurations de garde|Pas de test HTTP/WS, SQL ou sonde métier susceptible d'écrire ; pas de disponibilité globale prétendue|
|Fichiers applicatifs inchangés|Q20 avant/après sur les sept fichiers de garde approuvés|Hash limité à ces fichiers ; aucune comparaison exhaustive prétendue|
|Environnement inchangé|Aucune assignation d'environnement/configuration/lanceur ; attestation opérateur|Ne pas lire toutes les variables pour prouver leur invariance|
|Tâches et identités inchangées|Q22 ou Q25–Q27 avant/après sur périmètre autorisé ; pas Run/Register/Change|Lacunes d'énumération restent visibles|
|ACL/owners inchangés|Q15/Q19 seulement sur chemins approuvés et baseline comparable ; aucune sauvegarde|Pas de lecture récursive globale, pas de mutation témoin ; absence baseline => NON PROUVÉ|
|Aucun SQL ni migration|Liste fermée de commandes consultatives Windows et revue du journal d'intervention|Aucune connexion PostgreSQL, aucun accès parties/sauvegardes|

Une anomalie n'autorise aucune réparation/redémarrage MAIN/TEST. Les bases et parties restent hors périmètre. Un opérateur qui ne peut établir la préservation requise maintient NO-GO ; pas d'inférence à partir d'un simple nombre de tests ou hashes.

Complément R20-A-C2 : aucun changement de configuration ni de code applicatif, de compte d’exécution ou de port n’est permis. Les références Q20/Q22/Q25–Q27/Q15 de la checklist sont désormais des dépendances **C3 ou À DOCUMENTER**, pas des méthodes immédiatement exécutables. Les preuves de comparaison resteraient NOT RUN tant que la chaîne n’est pas finalisée et autorisée. Aucun nouveau test, baseline ou hash système n’est revendiqué dans cette complétion.

## 11. Protocole futur R20-B — non autorisé

1. **Autorisation explicite de l’utilisateur** : personne/SID, machine, contexte, liste fermée des commandes finalisées, objets/PID/dossiers, destination de preuve et limites. La validation de R20-A-C2 n’en tient pas lieu.
2. **Identification de l’opérateur Windows** humain, sans supposer Codex capable d’obtenir UAC ou que gauth sera retenu.
3. **Vérification du SID, des groupes et du jeton** par méthodes préalablement documentées et autorisées ; comparaison à l’accord, droits objets distingués. Pas d’élévation automatique.
4. **Validation des commandes autorisées** une par une, outils présents, valeurs résolues, effets et champ de collecte revus. Aucune ligne À DOCUMENTER/C3 admise à exécution.
5. **Seules consultations C1 autorisées**, indépendantes, sans script global. Codes de retour contrôlés. Refus utilisateur/Codex = STOP global, pas autre terminal/interface.
6. **Seules consultations C2 expressément autorisées**, uniquement si nécessité et identité à jeton requis démontrées. Actuellement aucune ligne C2 prête n’est établie ; ne pas promouvoir automatiquement une lecture refusée.
7. **Collecte des preuves expurgées** avant transmission/insertion, sans secret, export brut ou fichier temporaire improvisé. Aucun coffre/credential ouvert.
8. **Réévaluation de P02 et P05–P10**, en distinguant privilèges, méthode, identités absentes, configuration et tests futurs. Échec d’accès = limite, pas absence d’objet. Dépendances futures = PARTIEL/BLOCKED, jamais faux PASS.
9. **Rapport d’exécution**, avec résultats réels, identités, codes, couverture/omissions, comparaison bornée MAIN/TEST et limites ; aucun nombre de tests inventé.
10. **STOP avant toute création de compte**. Ni activation, groupe/politique, ACL/owner/coffre, secret, service/tâche, SQL/migration, R18-B, B2/B3/B4 ou 143.C.

R20-B reste une consultation proposée, **NON AUTORISÉE**. Tout effet secondaire non maîtrisé, secret exposable ou besoin de mutation exclut la commande. La procédure n’autorise ni processus sous autre identité ni lancement de worker pour fournir un PID.

## 12. Critères GO / NO-GO

|Critère documentaire|État après complétion, sans résultat d’exécution|
|---|---|
|Sources et suite de cahier|Suite R20-A-C2 reçue ; ancienne réserve de cahier tronqué levée uniquement sur ce point|
|Commandes identifiées, syntaxe issue de R19|Revue C3 : 13 instructions descriptives liées à R19, 1 lacune (Q25) et 3 ambiguïtés (Q01/Q05/Q06). Les 14 autres formulations de commande de C2 sont hors des 17 marqueurs audités ; aucune validation technique nouvelle|
|Caractère non modificatif et effets maîtrisés|Revue prévue ; COM, méthodes/prérequis et collecte à borner ; exclusion C3 tant que non maîtrisés|
|Identité d’exécution définie|Rôles et exigences définis, opérateur humain/SID et contexte nominatif encore à désigner ; pas d’identité inventée|
|Secrets et preuves|Règles définies mais non testées ; canal/destination/runtime non établis|
|STOP et MAIN/TEST|Invariants définis, aucune preuve opérationnelle nouvelle ; dépendances de méthode conservées|

**NO-GO documentaire pour proposer en l’état l’exécution intégrale de R20-B ; verdict PARTIEL.** GO pour demander une autorisation ne sera possible que pour un périmètre précisément finalisé : syntaxe source, acteur identifié, droits/effets/divulgation maîtrisés, preuves et STOP définis, MAIN/TEST préservables. Un lot C1 réduit nécessiterait lui aussi sélection et accord explicites ; il n’est pas autorisé par cette conclusion.

NO-GO si commande à effets incertains, élévation implicite, opérateur ambigu, secret exposable, dépendance critique non comprise ou contradiction LOCKED. Aucun assouplissement des critères R17/R19. Même un futur GO documentaire n’autorisera aucune exécution ni création.

## 13. Risques résiduels — faits et hypothèses distingués

|Risque|Fait disponible / portée|Ce qui reste non démontré|
|---|---|---|
|Jeton élevé non vérifié|R18-A a observé Medium/deny-only ; aucun nouveau jeton contrôlé ici|Existence d’un opérateur et contexte élevé futurs autorisés|
|Services incomplets|R18-A :291 visibles, identités CIM refusées0x80041003|Cause fine du refus et couverture complète ; amélioration par admin = hypothèse|
|Tâches incomplètes|R18-A : consultation refusée ; COM seulement proposé en R19|Dossiers cachés/inaccessibles, identités et dépendances exhaustives|
|Runtime/maintenance non isolés|R11/R19 documentent frontières non démontrées ; aucune isolation appliquée ici|Pouvoirs réels des workers, publication protégée, absence de broker ou d’accès privilégié|
|Compte maintenance inexistant|Absent au dernier inventaire R18-A ; pas de création depuis dans nos interventions|Absence actuelle non recontrôlée ; aucun SID futur valide|
|Coffre inexistant|PathNotFound R18-A ; aucun coffre créé par ces lots|État actuel non recontrôlé et sécurité d’une création future|
|Droits effectifs incomplets|ACL parent antérieurement lue ; pas d’essai sous futurs vrais jetons|Droits indirects, parent/enfant, privilèges/owners et politiques résultantes|
|Tests négatifs non exécutés|Aucun test d’isolation dans cette complétion|Refus effectif sous identité runtime distincte, sans vrai secret|
|Dépendances inconnues|Inventaires incomplets et acteurs/ressources futurs non définis|Absence de dépendances MAIN/TEST ; pas d’inférence d’absence par silence|
|Commandes et méthode|17 formulations indépendantes absentes de R19 ; deux autres avec prérequis non prêts|Chaîne complète sans commande inventée, effets COM et nécessité C2|
|B1 bloqué|Décisions conservées, aucun correctif système ou runtime appliqué|Séparation des capacités privilégiées ; un compte distinct seul n’y suffit pas|

Aucun de ces risques n’est déclaré résolu par le seul ajout de sections ou la réception du cahier complet. Les règles de collecte minimales elles-mêmes ne sont pas une preuve d’absence de fuite globale.

## 14. Autorisations supplémentaires distinctes

|Lot|Autorisation à obtenir séparément|Limite|
|---|---|---|
|A — R20-B consultations administrateur|Opérateur/SID/machine, commandes finalisées, nécessité C2 par objet, contexte humain, preuves et STOP|Aucune permission de création/mutation ; refus respecté sans contournement|
|B — R18-B compte ant143b_maint|Après préflight requis, création directement disabled et preuve par SID, saisie privée humaine séparément approuvée|Pas activation/groupe/politique implicite, aucun secret connu de Codex|
|C — Coffre C:\ANT-ACL-143B|Chemin exact, sécurité dès création et plan R14, métadonnées/tests/retour arrière bornés|Pas de déplacement de cluster ou adoption d’un coffre existant ambigu|
|D — ACL NTFS futures|Objets/SID/ACE précis, baseline protégée et rollback autorisés|Pas modification globale C:\ANT ou ressources MAIN/TEST|
|E — Identité runtime distincte|Compte/jeton/lanceur/environnement/code protégé précisément bornés|Aucun changement permanent improvisé sur travailleurs historiques|
|F — Tests négatifs d’isolation|Vrais comptes autorisés, ressources factices sans secrets, preuves et nettoyage bornés|Pas lecture de vrais credentials, pas PASS obtenu sous admin à la place du runtime|
|G — PostgreSQL éventuel|Cluster/base dédiés, identité positive, opérations SQL/privilèges/retour arrière et tests expressément autorisés|Aucun accès PostgreSQL dans R20-A-C2 ou R20-B ; déploiement multiprocessus non déduit|

**Aucune autorisation A–G n’est accordée par R20-A-C2.** La documentation complémentaire nécessaire pour les lignes À DOCUMENTER ne vaut pas permission d’exécution. Le scheduler et les contrats métier restent hors périmètre.

## 15. Confirmation des opérations non réalisées

Cette complétion a lu le cahier joint, le rapport R20-A existant, R19 et R18-A par accès documentaire, comparé du texte et modifié uniquement le fichier R20-A existant. Aucun second rapport ni script exécutable créé. Les commandes Windows préparées n’ont pas été invoquées et aucune commande système n’a été exécutée pendant cette complétion.

Aucune commande privilégiée, UAC, autre identité, création/activation/désactivation/suppression de compte, modification de groupe/politique/ACL/owner, coffre ou sauvegarde. Aucun secret lu, généré, copié, déplacé, saisi ou stocké. Aucun service/tâche modifié ou lancé, aucun PostgreSQL démarré/arrêté/contacté, aucune migration, installation, code/configuration/test A.N.T. changé. MAIN/TEST non touchés ; aucune vérification technique exhaustive ou disponibilité dynamique revendiquée.

Les rapports R18-A et R19 restent des sources historiques, sans réécriture. La préservation des sections 1–5 et de la checklist 6 du présent fichier est contrôlée par comparaison documentaire, pas par commande système. Les valeurs opérationnelles antérieures ne sont pas recalculées. Aucun processus applicatif/de test créé à nettoyer.

## 16. Verdict documentaire, contrôle final et STOP

**Bilan de consolidation 143.B-R20-A-C10 — 11 novembre 2026 : COMPLETE dans le seul périmètre d’intégration documentaire ; R20-A : PARTIEL.** Deux notes ajoutées, en §7 et §16, pour référencer les décisions D8-01-B/D8-02-A et les contrats/verdicts du [registre C9](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:261). Le détail figure dans la note C10 de §7 : Q01 PARTIEL, Q05/Q06 DOCUMENTAIREMENT FINALISÉ — CONTRAT CIBLE UNIQUEMENT ; E7-01 et E7-03 CLOS DOCUMENTAIREMENT, E7-02 PARTIELLEMENT TRAITÉ. Les bilans C6 et antérieurs ci-dessous restent historiques et ne sont pas réécrits. Les 16 sections, A01–A10 NOT RUN, résultats P01–P10, lignes Q/X, commandes, STOP et restrictions restent inchangés ; aucun résultat Windows ni PASS nouveau. Les dépendances Q25/T01/T06/T09 et CAT-A/B/C restent maintenues. Seul R20-A est modifié par ces ajouts ; aucun fichier créé, aucune source C3–C9/R19 modifiée, aucune commande système ni modification technique. Cette intégration ne vaut ni READY, ni validation opérationnelle, ni autorisation d’exécution. **R20-B NON AUTORISÉ ; R18-B NO-GO ; B1 BLOCKED ; multiprocessus persistant NO-GO ; 143.C non engagé. STOP après C10.**

**Verdict après C6 — 11 novembre 2026 : PARTIEL.** Les sept arbitrages sont consignés comme décisions documentaires validées dans le [registre C6](REGISTRE-ARBITRAGES-143B-R20A-C6.md), dont le verdict CONSIGNATION COMPLETE ne valide aucune technique. Q01 reste CONTRAT À FINALISER ; Q05/Q06 restent CONTRAT PARTAGÉ À FORMALISER ; Q25 reste MÉTHODE NON DOCUMENTÉE / NON VALIDÉE ; T01/T06/T09 restent en report validé. Les quatre cellules Q restent ouvertes et leurs marqueurs conservés. Opérateur, source de politique et chaîne de preuves ne sont pas désignés. Le décompte officiel C4 demeure 7 CAT-A / 5 CAT-B / 4 CAT-C ; les regroupements de travaux C6 ne le remplacent pas. Aucun PASS, READY ou accord d’exécution nouveau. R20-B NON AUTORISÉ ; R18-B NO-GO ; B1 BLOCKED ; multiprocessus persistant NO-GO ; 143.C non engagé.

**Verdict après C4 — 11 novembre 2026 : PARTIEL.** Les quatre formulations restent insuffisamment définies (Q01/Q05/Q06 D6 ; Q25 D3), sans contradiction critique LOCKED nouvelle. Le [rapport C4](CONSOLIDATION-BLOCAGES-143B-R20A-C4.md) distingue 16 unités ouvertes : 4 formulations et 12 blocages transversaux, soit 7 CAT-A, 5 CAT-B, 4 CAT-C en catégories principales exclusives. Les observations Windows futures ne sont ni exécutées ni remplacées par un audit documentaire ; les configurations/tests restent hors R20-B. Identité nominative, méthodes/chaînes, politiques et collecte restent à finaliser. Aucun READY FOR R20-B AUTHORIZATION, aucun PASS nouveau. Les bilans C2/C3 précédents restent historiques. R18-B NO-GO ; R20-B NON AUTORISÉ ; B1 BLOCKED ; multiprocessus persistant NO-GO ; 143.C non engagé.

**Relecture C3 du 10 novembre 2026 — décision 143B-R20-A-C3 LOCKED.** Le rapport C3 et ses 13 instructions descriptives étaient déjà présents à l'ouverture de cette reprise. Le recomptage documentaire confirme 16 sections, A01–A10 NOT RUN, Q01–Q31, X01–X09, 13 consignes E3 et 4 cellules non résolues. Les mentions narratives C2 de 17 formulations retirées désignent l'état historique ; elles n'annulent pas les reclassements descriptifs de §7. Q25 ne dispose que d'une référence au parcours source (N1), sans N2 établi pour la méthode indépendante attendue. Aucun N3, changement de catégorie ou résultat technique nouveau. Cette note est la seule modification de R20-A dans cette reprise ; les 13 corrections antérieures ne sont pas comptées comme nouvellement réalisées.

**PARTIEL après audit R20-A-C3.** Les 16 sections sont conservées. Le motif C2 de 17 variantes signalées est précisé : 13 sont reclassées en instructions descriptives non exécutables (E3/N2), Q25 reste À DOCUMENTER (E4), Q01/Q05/Q06 restent À DOCUMENTER et bloquées pour ambiguïté (E5). Les syntaxes antérieures retirées ne sont pas reconstituées. Aucune ligne incertaine n’est corrigée sur supposition. L’opérateur nominatif, la chaîne de preuves, les droits/effets et les dépendances futures restent à établir ; aucun READY FOR R20-B AUTHORIZATION.

Traçabilité de mise à jour : les sections1–5 et6 cohérentes du dossier initial ont été conservées comme demandé. Leurs mentions « cahier interrompu / suite manquante » décrivent le premier état et sont **supplantées sur ce seul motif** par la réception de R20-A-C2 et la présente conclusion. Leur renvoi à Q05/Q06/Q01 ou autres lignes ne vaut plus commande disponible : la matrice corrigée de §7 fait foi. Le statut PARTIEL reste justifié par les lacunes distinctes ci-dessus, pas par une suite encore attendue.

|Contrôle final documentaire|Résultat de la complétion|
|---|---|
|Sections1 à16|Présentes ; aucune section opérationnelle validée par ce seul comptage|
|A01–A10|Checklist complète, critères/sources/méthodes/preuves/échecs et statut **NOT RUN** conservés|
|C1/C2/C3|Matrice présente ; lacunes explicitement marquées, C3 exclue ; aucune ligne C2 prête établie|
|Traçabilité|Références R18-A/R19 et comparaison textuelle des formulations ; normalisation des seuls espaces/échappements Markdown|
|Commandes non inventées|17 formulations non identiques retirées du champ exécutable ; aucun remplacement syntaxique inventé|
|Résultats et secrets|Aucun résultat d’exécution nouveau, aucun credential manipulé ou inclus|
|Système et MAIN/TEST|Aucune intervention réalisée dans cette complétion ; pas d’audit technique exhaustif prétendu|

**R18-B : NO-GO. B1 : BLOCKED. Multiprocessus persistant : NO-GO.** R20-B et143.C non engagés.

STOP : ne pas exécuter de commande préparée, demander d’élévation, créer/activer ant143b_maint ou le coffre, modifier Windows, manipuler de credentials, accéder à PostgreSQL, engager R20-B/R18-B, reprendre B2/B3/B4 ou143.C. Attendre une nouvelle autorisation explicite.
