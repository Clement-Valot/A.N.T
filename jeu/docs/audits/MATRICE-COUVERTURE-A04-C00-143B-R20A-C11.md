# 143.B-R20-A-C11 — Matrice de couverture A04 / R19 C00

11 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT — STOP AVANT R20-B.**

## 1. Objet et autorisation

Analyser uniquement E7-02, sans modifier contrat LOCKED, sélection A04, source historique ou système. **C11 : COMPLETE. E7-02 : PARTIELLEMENT TRAITÉ. Q01 : PARTIEL maintenu.** Une matrice exhaustive des correspondances n’est pas une couverture de disponibilité complète.

Inventaire : **31 identifiants historiques Q01–Q31**, représentés par **30 lignes cibles**, Q05/Q06 formant une unité partagée à deux objectifs. **10 noms cibles C00**, plus **5 expressions de support** recensées séparément, sans extension de la liste. **12 écarts regroupés par besoin** : G1/G2/G3/G4/G5 = **6/2/0/3/1** ; modes principaux R-DOC/R-ARB/R-WIN/R-CONF/R-UNK = **6/0/1/1/4**. Les regroupements ne sont ni un recomptage CAT-A/B/C ni douze commandes à produire.

**AUCUN NOUVEL ARBITRAGE UTILISATEUR NÉCESSAIRE À CE STADE.** Les décisions déjà acquises ne sont pas redemandées. L’absence de solutions suffisamment documentées ne constitue pas un choix à faire valider par l’utilisateur.

## 2. Sources et hiérarchie

Lectures par accès documentaire dans l’ordre imposé, achevées successivement :

1. [PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md)
2. [REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md)
3. [FICHE-ARBITRAGES-143B-R20A-C8.md](FICHE-ARBITRAGES-143B-R20A-C8.md)
4. [CONTRATS-DOCUMENTAIRES-143B-R20A-C7.md](CONTRATS-DOCUMENTAIRES-143B-R20A-C7.md)
5. [REGISTRE-ARBITRAGES-143B-R20A-C6.md](REGISTRE-ARBITRAGES-143B-R20A-C6.md)
6. [PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md)
7. [CONSOLIDATION-BLOCAGES-143B-R20A-C4.md](CONSOLIDATION-BLOCAGES-143B-R20A-C4.md)

R20-A réellement présent inclut les deux notes C10 (§7 et §16). C9 consigne les choix D8 et les contrats cibles ; C8 en expose réserves et conditions ; C7 garde l’origine des écarts ; C6 fixe les décisions initiales ; R19 fournit expressions/chaînes/STOP ; C4 fixe les dépendances et décomptes historiques. Aucune contradiction bloquante identifiée. Les différences entre cellules historiques et cible C9 sont expressément tracées, pas traitées comme mises à jour déjà faites des cellules.

C5/C3/R17/R16 non rouverts : aucune divergence supplémentaire justifiant leur consultation. Pas de source externe. Numéros de ligne à base 1 dans les versions lues ; liens R20-A après C10. Aucun constat Windows nouveau.

## 3. Décisions LOCKED

Q01-A, Q05-A, Q06-A, Q25-A, T01-B, T06-B, T09-B, D8-01-B, D8-02-A restent inchangés. [C6 §4](REGISTRE-ARBITRAGES-143B-R20A-C6.md:34), [C9 §4](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:33), [C9 §7](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:122) et [note C10 §7](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:169).

Inventaire C00 intact ; distinction inventaire/besoins ne réduit ni liste ni STOP. Q05/Q06 DOCUMENTAIREMENT FINALISÉ — CONTRAT CIBLE UNIQUEMENT ; E7-01 et E7-03 CLOS DOCUMENTAIREMENT selon C9. Get-LocalUser reste sans usage futur explicite, sans réouverture E7-01. Q25/T01/T06/T09 restent ouverts ou reportés selon leur statut. A01–A10 NOT RUN, P01–P10 historiques et R20-A PARTIEL inchangés.

## 4. Inventaire des consultations A04

[A04 L82](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:82) exige sélection d’ID, paramètres vérifiés, syntaxe/préconditions, liste fermée indépendante et outils présents à confirmer. Le recensement porte sur toutes les lignes Q01–Q31 de §7, y compris les lignes C3 exclues de l’exécution : aucune ligne n’est omise pour afficher une couverture artificielle. Toutes restent NON AUTORISÉE / NON EXÉCUTÉE. Le recensement n’est pas la sélection future.

|Ensemble historique|Finalité et source|Traitement C11|
|---|---|---|
|Q01|Disponibilité, A04 ; R19 C00|Inventaire inchangé, couverture encore partielle|
|Q02–Q07|Opérateur/jeton/membership, P02 ; R19 C01|Q05/Q06 regroupées uniquement dans cible C9 ; autres IDs conservés|
|Q08–Q10, Q21|Services/dépendances/configuration, P05 ; R19 C02|Correspondances d’objectifs, pas restauration des commandes E3|
|Q11–Q14|Politique partielle et groupes, P06/P07 ; R19 C05|Limite T06 explicite, pas nouvelle unité technique|
|Q15–Q17|Parent/coffre, P08 ; R19 C06|Analyse déclarative et métadonnées, pas création|
|Q18–Q19|Destination de preuves, P10 ; R19 C08|T09 non satisfaite, pas destination présumée|
|Q20|Empreintes, A07 ; R19 §9|Sept fichiers source, aucune lecture de ces fichiers réalisée ici|
|Q22–Q27|Tâches/COM, P05 ; R19 C03|Q25 autonome NON DOCUMENTÉ ; E3 et préconditions maintenues|
|Q28–Q31|Processus/owner/SID, P05/P09 ; R19 C04|Chaîne liée, pas preuve du jeton complet runtime|

Sources exactes par ID, dépendances, sorties et STOP : M11-A ci-dessous. État historique : Q01/Q05/Q06/Q25 marquées À DOCUMENTER ; 13 lignes E3 descriptives (Q08/Q09/Q10/Q15/Q20/Q21/Q23/Q24/Q26/Q27/Q28/Q30/Q31) ; Q22/Q29 restent exclues en l’absence de préconditions/qualification suffisantes. Ces états ne sont pas effacés par les références cibles C9.

Les **9 exclusions X01–X09** sont recensées au §11, séparément des 31 consultations. C05 politique complète/T06, C07 méthode du secret et C08 cohérence rollback sont des dépendances transversales déjà présentes dans les sources, pas de nouveaux IDs A04. Aucune consultation supplémentaire n’est créée.

## 5. Inventaire R19 C00

[R19 L93](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93) contient exactement dix noms, dans cet ordre : **whoami.exe, net.exe, Get-Service, Get-CimInstance, Invoke-CimMethod, Get-Acl, Get-ItemProperty, Get-LocalUser, Get-LocalGroup, Get-LocalGroupMember**. C00 L98 : garde du contexte réellement employé, présence et non exécution ; absence = BLOCKED sans installation. Aucun de ces noms n’est déclaré installé, accessible ou autorisé.

|Expression support présente dans C00|Fonction et sorties documentaires|Limite de couverture|
|---|---|---|
|Get-Command|Recherche des dix noms, L93|N’est pas lui-même une onzième cible ; sa propre disponibilité n’est pas prouvée par la liste|
|Select-Object|Projection Name/Source, L94|Support également présent dans d’autres blocs ; pas une cible additionnelle|
|[pscustomobject]|Construction des métadonnées, L95|Ne couvre pas automatiquement les propriétés des objets de tous les blocs|
|$PSVersionTable.PSVersion.ToString()|Champ PSVersion, L95|Aucune version effective affirmée|
|[Environment]::Is64BitProcess|Champ Is64Bit, L95|Ne prouve pas disponibilité de toutes les API .NET ni droits fournisseurs|

Le décompte principal C00 reste **10 cibles** ; **5 expressions support** sont décrites pour éviter de les confondre avec des absences de C00. Des propriétés ou méthodes distinctes, telles que Environment.MachineName, ne sont pas assimilées à Is64BitProcess. Aucun écart G1 n’est créé pour une expression déjà présente dans C00. Fonctions, dépendances, STOP et correspondances des dix noms : M11-B.

## 6. Matrice M11-A — A04 vers C00

Deux volets reliés par les mêmes IDs : A1 donne outils/dépendances/couverture ; A2 donne sorties/STOP/lacunes. Ensemble, ils forment une seule matrice de 30 lignes cibles couvrant les 31 IDs historiques. **NOM COUVERT** signifie uniquement présence nominale dans les dix cibles, pas contrat autonome complet, accès ou succès. **HORS LISTE** n’implique aucune impossibilité technique. Les lacunes E3 restent telles quelles.

### M11-A1 — Finalités, sources et dépendances

|ID et finalité|Source du contrat / correspondance|Outils ou primitives explicitement documentés|Dépendances non assimilables à un outil|Présence C00 et niveau|
|---|---|---|---|---|
|Q01 — Disponibilité A04|[Q01](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:102) ; [R19 L93](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93)|Get-Command ; Select-Object ; pscustomobject ; PSVersionTable.PSVersion.ToString ; Environment.Is64BitProcess ; dix noms cibles|Contexte réellement employé ; sélection A04|Les dix cibles appartiennent à C00 ; primitives support présentes dans son texte mais non auto-vérifiées ; PARTIEL ; C11-09|
|Q02 — Identité utilisateur|[Q02](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:103) ; [R19 L103](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:103)|whoami.exe /user|Jeton propre ; acteur/machine approuvés|Nom cible C00 ; NOM COUVERT ; C11-10/C11-11|
|Q03 — Groupes et intégrité|[Q03](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:104) ; [R19 L104](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:104)|whoami.exe /groups|Jeton propre, contexte attendu|Nom cible C00 ; NOM COUVERT ; C11-10/C11-11|
|Q04 — Privilèges listés|[Q04](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:105) ; [R19 L105](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:105)|whoami.exe /priv|Jeton propre ; aucune activation|Nom cible C00 ; NOM COUVERT ; C11-10/C11-11|
|Q05/Q06 — Identification opérateur / observation AdministratorActive|[Q05](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:106) / [Q06](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:107) ; [R19 L106](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106) ; [C9 §8–9](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:137)|WindowsIdentity.GetCurrent ; WindowsPrincipal.new ; Environment.MachineName ; propriétés Name/User.Value ; IsInRole/WindowsBuiltInRole.Administrator ; pscustomobject|Identité puis principal lié ; contexte autorisé ; aucune identité antérieure supposée|Dépendances .NET absentes des dix cibles ; construction support présente ailleurs dans C00 ; HORS LISTE / CONTRAT CIBLE FINALISÉ ; C11-01/C11-10/C11-11|
|Q07 — Membership Administrators P02/P06|[Q07](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:108) ; [R19 L114](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:114)|Get-LocalGroupMember ; Select-Object|Lecture SAM et groupe source, pas preuve du jeton actif|Nom cible C00 ; projection support dans C00 ; NOM COUVERT ; C11-10/C11-11|
|Q08 — Inventaire des services visibles|[Q08](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:109) ; [R19 L138](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:138)|Get-Service|SCM enumerate/query ; périmètre accessible|Nom cible C00 ; NOM COUVERT / E3 descriptif ; C11-11|
|Q09 — Dépendances du service approuvé|[Q09](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:110) ; [R19 L131](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:131)|Get-Service ; Select-Object ; ServicesDependedOn/DependentServices|Service identifié et approuvé ; droits query/enumerate dependents|Nom cible C00 ; projection support présente ; NOM COUVERT / E3 descriptif ; C11-11|
|Q10 — ObjectName des services approuvés|[Q10](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:111) ; [R19 L138](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:138)|Get-Service ; Get-ItemProperty ; pscustomobject|Clé dérivée du service approuvé ; ObjectName seulement ; ACL registre|Deux noms cibles C00 ; analyse/configuration ne prouve pas owner runtime ; NOMS COUVERTS / E3 descriptif ; C11-11|
|Q11 — Politique partielle de compte|[Q11](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:112) ; [R19 L219](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:219)|net.exe accounts|Lecture NetAPI ; code natif ; couverture limitée|Nom cible C00 ; politique complète non couverte ; PARTIEL ; C11-08/C11-11|
|Q12 — Groupes locaux|[Q12](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:113) ; [R19 L220](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:220)|Get-LocalGroup ; Select-Object|Lecture SAM ; couverture et groupes utiles|Nom cible C00 ; NOM COUVERT ; C11-11|
|Q13 — Membres directs du groupe source|[Q13](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:114) ; [R19 L222](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:222)|Get-LocalGroupMember ; Select-Object|Lecture SAM ; résolution membres|Nom cible C00 ; NOM COUVERT ; C11-11|
|Q14 — Métadonnée DisabledAvailable|[Q14](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:115) ; [R19 L223](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:223)|Get-Command visant Microsoft.PowerShell.LocalAccounts\New-LocalUser ; Select-Object ; Parameters.ContainsKey|Module/métadonnées disponibles ; aucune création|Cible qualifiée absente des dix noms ; Get-LocalUser ne la remplace pas ; HORS LISTE ; C11-02|
|Q15 — Owner/DACL/héritage du parent|[Q15](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:116) ; [R19 L238](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:238)|Get-Acl ; pscustomobject ; Select-Object ; propriétés ACL|READ_CONTROL ; jeton concerné ; analyse allow/deny/ordre et parent/enfant|Get-Acl cible ; expressions support dans texte C00 ; droits futurs non prouvés ; NOM COUVERT / E3 descriptif ; C11-11/C11-12|
|Q16 — Métadonnées de la racine|[Q16](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:117) ; [R19 L242](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:242)|Get-Item ; Select-Object|Attributs/chemin source ; réparse à examiner|Get-Item absent des dix cibles ; HORS LISTE ; C11-03/C11-11|
|Q17 — Métadonnées du coffre envisagé|[Q17](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:118) ; [R19 L243](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:243)|Get-Item ; Select-Object|Lecture attributs ; absent ≠ sécurisé, refus ≠ absence|Get-Item absent ; HORS LISTE ; C11-03/C11-11/C11-12|
|Q18 — Métadonnées destination de preuves|[Q18](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:119) ; [R19 L265](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:265)|Get-Item ; Select-Object|Destination existante désignée, placeholder résolu, T09|Get-Item absent ; HORS LISTE ; C11-03/C11-10/C11-11|
|Q19 — ACL destination de preuves|[Q19](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:120) ; [R19 L267](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:267)|Get-Acl ; Select-Object|READ_CONTROL ; destination approuvée ; pas lecture de fichiers|Nom cible C00 ; protection non prouvée par disponibilité ; NOM COUVERT ; C11-10/C11-11/C11-12|
|Q20 — Comparaison des sept fichiers de garde|[Q20](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:121) ; [R19 L308](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:308)|Get-FileHash ; Select-Object|Liste exacte R19 ; baseline autorisée ; données non secrètes|Get-FileHash absent ; HORS LISTE / E3 descriptif ; C11-04/C11-11|
|Q21 — Identités configurées des services|[Q21](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:131) ; [R19 L124](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:124)|Get-CimInstance Win32_Service ; Select-Object ; alternative source Get-Service/Get-ItemProperty|Accès WMI/SCM/registre selon voie préautorisée ; couverture, identités et dépendances|Noms principaux cibles C00 ; fournisseurs/accès distincts ; NOMS COUVERTS / E3 descriptif ; C11-11|
|Q22 — Inventaire tâches ScheduledTasks|[Q22](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:132) ; [R19 L155](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:155)|Get-ScheduledTask ; Select-Object ; Principal|Droits tâches/fournisseur ; contexte C2 non démontré historiquement|Get-ScheduledTask absent ; HORS LISTE ; C11-05/C11-11|
|Q23 — Client COM local de tâches|[Q23](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:133) ; [R19 L162](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:162)|New-Object ; Schedule.Service|Client local ; COM disponible ; aucun objet brut publié|New-Object/COM absents ; HORS LISTE / E3 descriptif ; C11-06/C11-11|
|Q24 — Connexion locale client COM|[Q24](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:134) ; [R19 L163](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:163)|Connect du client Schedule.Service|Q23 ; jeton courant ; aucune cible distante ni credential|Méthode COM hors cibles ; HORS LISTE / E3 descriptif ; C11-06/C11-11|
|Q25 — Dossier dans parcours des tâches|[Q25](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:135) ; [R19 L180](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:180)|GetFolder dans la chaîne source ; méthode autonome NON DOCUMENTÉ|Client connecté et objet dossier ; portée/droits/erreurs à documenter|Primitive COM hors cibles ; référence au parcours ne prouve pas autonomie ; INDÉTERMINÉ ; C11-06/C11-07|
|Q26 — Sous-dossiers et lacunes|[Q26](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:136) ; [R19 L176](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:176)|GetFolders ; Read-AntR20TaskFolder|Objet dossier de la chaîne Q23–Q25 ; récursion, pas saut silencieux|Méthodes/fonction hors cibles ; HORS LISTE / E3 descriptif ; C11-06/C11-07/C11-11|
|Q27 — Principaux des tâches accessibles|[Q27](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:137) ; [R19 L166](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:166)|GetTasks ; Definition.Principal ; Read-AntR20TaskFolder ; pscustomobject|Dossier/chaîne COM ; cachées accessibles ; pas Definition/Xml brut|Méthodes/fonction hors cibles ; HORS LISTE / E3 descriptif ; C11-06/C11-07/C11-11|
|Q28 — Processus attesté PID/date|[Q28](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:138) ; [R19 L192](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:192)|Get-CimInstance Win32_Process|PID existant vérifié ; processus non remplacé ; pas CommandLine/env|Nom cible C00 ; NOM COUVERT / E3 descriptif ; C11-11|
|Q29 — Propriétaire processus|[Q29](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:139) ; [R19 L194](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:194)|Invoke-CimMethod GetOwner|Objet Q28, droits méthode ; ReturnValue examiné ensuite ; C2 non démontrée|Nom cible C00 ; NOM COUVERT ; C11-11|
|Q30 — Retour et métadonnées owner|[Q30](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:140) ; [R19 L195](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:195)|ReturnValue ; propriétés processus/owner ; pscustomobject|Q28/Q29 ; ReturnValue zéro ; date/PID concordants|Pas nouveau cmdlet cible ; données dépendantes de deux noms C00 et support ; DÉPENDANCE / E3 descriptif ; C11-11|
|Q31 — Résolution owner qualifié vers SID|[Q31](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:141) ; [R19 L208](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:208)|NTAccount.new ; Translate(SecurityIdentifier).Value|Propriétaire qualifié Q30 ; même contexte approuvé ; résolution possible|Types/méthodes .NET absents des cibles ; HORS LISTE / E3 descriptif ; C11-01/C11-11|

### M11-A2 — Sorties, STOP et limites

Chaque STOP historique ci-dessous est conservé comme texte de référence. Les règles contextuelles R19 et les restrictions générales §11 s’y ajoutent sans les remplacer ; pour Q05/Q06, le STOP historique demeure dans R20-A tandis que la cible décrit aussi les STOP C01 L117.

|ID|Sortie attendue sourcée, pas résultat|STOP historique / référence|Lacunes et réserves de contrat|
|---|---|---|---|
|Q01|Name/Source et PSVersion/Is64Bit dans la cible C9 ; historique Name/Source seulement|Q01 : STOP avant exécution ; aucune syntaxe de remplacement inventée ; [Q01](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:102)|PARTIEL ; C11-09 ; [R19 L93](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93) ; aucune disponibilité affirmée|
|Q02|Identité/SID utiles expurgés|Q02 : Compte/machine non conformes ou exit≠0 ; [Q02](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:103)|NOM COUVERT ; C11-10/C11-11 ; [R19 L103](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:103) ; aucune disponibilité affirmée|
|Q03|SID/attributs utiles, actif/deny-only, Medium/High|Q03 : Contexte inattendu ou lecture refusée ; [Q03](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:104)|NOM COUVERT ; C11-10/C11-11 ; [R19 L104](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:104) ; aucune disponibilité affirmée|
|Q04|Noms/états des privilèges|Q04 : Erreur ; ne jamais activer un privilège ; [Q04](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:105)|NOM COUVERT ; C11-10/C11-11 ; [R19 L105](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:105) ; aucune disponibilité affirmée|
|Q05/Q06|Machine, Identity, SID, AdministratorActive : une seule restitution composée|Q05 : STOP avant exécution ; aucune syntaxe de remplacement inventée ; Q06 : STOP avant exécution ; aucune syntaxe de remplacement inventée ; [Q05](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:106) / [Q06](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:107)|HORS LISTE / CONTRAT CIBLE FINALISÉ ; C11-01/C11-10/C11-11 ; [R19 L106](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106) ; aucune disponibilité affirmée|
|Q07|Name, SID, ObjectClass utiles et expurgés|Q07 : Erreur ou objet non résolu ; [Q07](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:108)|NOM COUVERT ; C11-10/C11-11 ; [R19 L114](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:114) ; aucune disponibilité affirmée|
|Q08|Compteur/candidats utiles ; preuve de couverture bornée|Q08 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q08](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:109)|NOM COUVERT / E3 descriptif ; C11-11 ; [R19 L138](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:138) ; aucune disponibilité affirmée|
|Q09|Name, Status, RequiredNames, DependentNames pertinents|Q09 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q09](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:110)|NOM COUVERT / E3 descriptif ; C11-11 ; [R19 L131](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:131) ; aucune disponibilité affirmée|
|Q10|Name, RunAsConfigured, State dans R19 ; nom qualifié/SID utile demandé historiquement, pas SID produit par ce seul bloc|Q10 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q10](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:111)|NOMS COUVERTS / E3 descriptif ; C11-11 ; [R19 L138](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:138) ; aucune disponibilité affirmée|
|Q11|Valeurs utiles et code ; aucune complexité déduite|Q11 : Exit≠0, encodage ambigu, ne pas déduire complexité ; [Q11](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:112)|PARTIEL ; C11-08/C11-11 ; [R19 L219](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:219) ; aucune disponibilité affirmée|
|Q12|Name, SID|Q12 : Erreur ou couverture insuffisante ; [Q12](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:113)|NOM COUVERT ; C11-11 ; [R19 L220](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:220) ; aucune disponibilité affirmée|
|Q13|Name, SID, ObjectClass ; membres directs|Q13 : Membre non résolu/refus, pas saut silencieux ; [Q13](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:114)|NOM COUVERT ; C11-11 ; [R19 L222](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:222) ; aucune disponibilité affirmée|
|Q14|Name, DisabledAvailable ; attendu historique true, aucun résultat affirmé|Q14 : Absent/false/module indisponible ; [Q14](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:115)|HORS LISTE ; C11-02 ; [R19 L223](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:223) ; aucune disponibilité affirmée|
|Q15|Owner, Protected ; IdentityReference, AccessControlType, FileSystemRights, IsInherited, InheritanceFlags, PropagationFlags|Q15 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q15](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:116)|NOM COUVERT / E3 descriptif ; C11-11/C11-12 ; [R19 L238](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:238) ; aucune disponibilité affirmée|
|Q16|FullName, Attributes, LinkType|Q16 : Reparse inattendu, état inconnu ; [Q16](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:117)|HORS LISTE ; C11-03/C11-11 ; [R19 L242](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:242) ; aucune disponibilité affirmée|
|Q17|FullName, Attributes, LinkType ou absence/erreur qualifiée|Q17 : AccessDenied=inconnu ; existence inattendue=STOP ; [Q17](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:118)|HORS LISTE ; C11-03/C11-11/C11-12 ; [R19 L243](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:243) ; aucune disponibilité affirmée|
|Q18|FullName, Attributes, LinkType, expurgation chemin si nécessaire|Q18 : Placeholder/absence/refus : BLOCKED ; pas création ; [Q18](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:119)|HORS LISTE ; C11-03/C11-10/C11-11 ; [R19 L265](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:265) ; aucune disponibilité affirmée|
|Q19|Owner, AreAccessRulesProtected, Access utiles|Q19 : Protection/exclusion runtime non démontrable : PARTIEL ; [Q19](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:120)|NOM COUVERT ; C11-10/C11-11/C11-12 ; [R19 L267](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:267) ; aucune disponibilité affirmée|
|Q20|Path, Hash ; aucune continuité métier déduite|Q20 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q20](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:121)|HORS LISTE / E3 descriptif ; C11-04/C11-11 ; [R19 L308](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:308) ; aucune disponibilité affirmée|
|Q21|Name, StartName, State, ProcessId pour voie CIM ; champs configurés alternatifs L142|Q21 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q21](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:131)|NOMS COUVERTS / E3 descriptif ; C11-11 ; [R19 L124](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:124) ; aucune disponibilité affirmée|
|Q22|TaskPath, TaskName, UserId, GroupId, LogonType, RunLevel|Q22 : STOP : classification C2 non démontrée ou prérequis incomplets ; exécution exclue ; [Q22](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:132)|HORS LISTE ; C11-05/C11-11 ; [R19 L155](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:155) ; aucune disponibilité affirmée|
|Q23|Objet mémoire client ; pas de sortie publique brute|Q23 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q23](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:133)|HORS LISTE / E3 descriptif ; C11-06/C11-11 ; [R19 L162](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:162) ; aucune disponibilité affirmée|
|Q24|Historique : code état seulement ; schéma de code propre à Connect NON DOCUMENTÉ dans R19, aucun ajouté|Q24 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q24](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:134)|HORS LISTE / E3 descriptif ; C11-06/C11-11 ; [R19 L163](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:163) ; aucune disponibilité affirmée|
|Q25|Historique : chemin utile ; contrat autonome exact NON DOCUMENTÉ|Q25 : STOP avant exécution ; aucune syntaxe de remplacement inventée ; [Q25](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:135)|INDÉTERMINÉ ; C11-06/C11-07 ; [R19 L180](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:180) ; aucune disponibilité affirmée|
|Q26|Liste utile et couverture demandées historiquement ; parcours sourcé, contrat autonome non restauré|Q26 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q26](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:136)|HORS LISTE / E3 descriptif ; C11-06/C11-07/C11-11 ; [R19 L176](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:176) ; aucune disponibilité affirmée|
|Q27|TaskPath, UserId, GroupId, LogonType, RunLevel ; couverture et lacunes|Q27 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q27](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:137)|HORS LISTE / E3 descriptif ; C11-06/C11-07/C11-11 ; [R19 L166](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:166) ; aucune disponibilité affirmée|
|Q28|Objet mémoire processus ; ne pas afficher brut ; PID/date comme préconditions de preuve|Q28 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q28](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:138)|NOM COUVERT / E3 descriptif ; C11-11 ; [R19 L192](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:192) ; aucune disponibilité affirmée|
|Q29|Objet mémoire owner ; résultat utile seulement après contrôle Q30|Q29 : STOP : classification C2 non démontrée ou prérequis incomplets ; exécution exclue ; [Q29](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:139)|NOM COUVERT ; C11-11 ; [R19 L194](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:194) ; aucune disponibilité affirmée|
|Q30|PID, Created, Name, OwnerDomain, OwnerUser utiles expurgés|Q30 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q30](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:140)|DÉPENDANCE / E3 descriptif ; C11-11 ; [R19 L195](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:195) ; aucune disponibilité affirmée|
|Q31|SID utile, aucune valeur inventée|Q31 : NON EXÉCUTABLE : instruction descriptive ; préconditions et autorisation inchangées ; [Q31](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:141)|HORS LISTE / E3 descriptif ; C11-01/C11-11 ; [R19 L208](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:208) ; aucune disponibilité affirmée|

Précisions de lecture : Q10 ne reçoit pas un champ SID nouveau sous prétexte que l’historique souhaite un nom qualifié/SID ; R19 L142 donne la configuration et L148 exige une qualification suffisante. Q24 ne reçoit pas de code spécifique Connect inventé ; la règle générale de restitution d’erreur R19 L88 demeure. Q26 a une finalité de couverture, pas un contrat autonome de sortie restauré. Ces limites sont conservées dans le traitement de chaîne C11-06/07 et de contrat C11-09 ; elles ne justifient ni nouveau code ni arbitrage de commande.

La disponibilité future concerne les noms, les primitives réellement employées et leurs fournisseurs ; les droits, identités, objets et canaux sont séparés. La correspondance vers un bloc source n’autorise jamais sa réutilisation isolée ou globale.

## 7. Matrice M11-B — C00 vers A04

Chaque nom a pour source d’appartenance [R19 L93](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93) et pour STOP commun [R19 L98](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:98) : absence BLOCKED sans installation. Les liens d’usage ci-dessous complètent la source d’inventaire ; nom présent ≠ disponibilité, accès ou autorisation.

|Nom exact|Consultation associée / usage sourcé|Source d’usage|Dépendances et STOP pertinents|Couverture démontrée / réserve|
|---|---|---|---|---|
|whoami.exe|Q02/Q03/Q04 — /user, /groups, /priv|[R19 L103](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:103)|Jeton propre, contexte approuvé ; codes natifs et identité concordants ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|net.exe|Q11 — accounts, politique limitée|[R19 L219](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:219)|Lecture NetAPI ; code retour ; pas preuve de complexité ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Get-Service|Q08/Q09/Q10 — Inventaire visible, dépendances et chaîne registre|[R19 L131](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:131)|Service identifié pour dépendances ; couverture SCM et droits ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Get-CimInstance|Q21/Q28 — Win32_Service / Win32_Process|[R19 L124](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:124)|Fournisseur/accès, PID attesté pour Q28 ; pas objet brut ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Invoke-CimMethod|Q29 — GetOwner sur processus préalablement acquis|[R19 L194](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:194)|Q28 et droits méthode ; ReturnValue contrôlé via Q30 ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Get-Acl|Q15/Q19 — ACL parent/destination|[R19 L238](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:238)|READ_CONTROL, chemin approuvé, jeton concerné ; pas preuve isolation ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Get-ItemProperty|Q10 — ObjectName seulement|[R19 L141](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:141)|Clé service approuvé, accès registre ; valeur absente ≠ absence identité ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Get-LocalUser|NON DOCUMENTÉ — Usage futur NON DOCUMENTÉ ; aucune preuve d’inutilité|[R19 L93](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93)|Conservé dans garde et STOP d’absence, pas de consultation inventée ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|NON DOCUMENTÉ pour usage futur ; pas NON REQUIS ; E7-01 reste clos sur la portée|
|Get-LocalGroup|Q12 — Name/SID des groupes|[R19 L220](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:220)|Lecture SAM et couverture utile ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|
|Get-LocalGroupMember|Q07/Q13 — Membres groupes source|[R19 L114](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:114)|Lecture SAM, membres résolus ; membership ≠ jeton actif ; STOP d’indisponibilité C00 conservé et STOP des lignes M11-A|Lien source nominal démontré ; aucune couverture technique ni autonomie E3 déduite|

Compléments exacts : Get-Service inventaire L138 ; Get-CimInstance processus L192 ; Get-Acl destination L267 ; membres groupe Q13 L222. M11-A1 indique séparément les projections/supports nécessaires. Get-LocalUser n’est ni supprimé, ni remplacé par New-LocalUser, ni affecté à une consultation fabriquée.

Les cinq expressions de support du §5 font partie du texte C00 ; elles ne sont pas des cibles de disponibilité supplémentaires. Leurs usages dans d’autres blocs sont ceux indiqués dans M11-A. Aucune relation supplémentaire n’est inférée du seul partage d’un nom de type.

## 8. Classification G1–G5

Unité de comptage : **un besoin regroupé stable**, pas chaque occurrence ni chaque propriété de code. Six familles de besoins hors liste, deux méthodes/moyens insuffisamment déterminés, trois familles de préconditions et une articulation de portée. Chaque écart a une seule catégorie principale. Les trois G4 sont séparés pour ne pas transformer des préconditions de décision/collecte, observations et configurations futures en outils manquants.

|ID / catégorie / consultations|Besoin exact et sources|Preuve existante|Preuve manquante|Risque / conséquence E7-02|Condition de résolution|
|---|---|---|---|---|---|
|C11-01 — G1 — Q05/Q06, Q31|Types et méthodes .NET identité/principal/environnement et NTAccount/Translate hors dix cibles ; R19 L106–113, L208–212 ; C9 §8/M2|Chaînes et champs explicitement sourcés ; correspondance reproduite M11-A|Présence et fonctionnement réels ; traitement de disponibilité dans la couverture globale|Assimiler présence whoami à disponibilité .NET ou inventer un appel autonome ; Lien documentaire explicitable ; couverture globale renvoyée C11-09|Correspondance source décrite, sans élargir C00 ; observations distinctes ensuite|
|C11-02 — G1 — Q14|Cible qualifiée New-LocalUser pour métadonnées, absente des dix cibles ; R19 L223–227 ; R20-A Q14|Get-Command vise la métadonnée et DisabledAvailable ; aucune création|Disponibilité réelle et couverture de cette cible par une garde documentée|Confondre Get-LocalUser avec New-LocalUser ou lancer une création ; Besoin hors liste identifié ; pas ajouté à Q01|Référence et différence explicites ; couverture future selon C11-09|
|C11-03 — G1 — Q16/Q17/Q18|Get-Item hors dix cibles ; R19 L242–246/L265–271 ; R20-A Q16–Q18|Métadonnées et chemins/placeholder source définis|Disponibilité réelle, destination T09, traitement de couverture|Conclure accès/absence/sûreté du seul nom cité ; Couverture nominale hors C00 établie, pas disponibilité|Correspondance écrite et limites conservées ; traitement global C11-09|
|C11-04 — G1 — Q20|Get-FileHash hors dix cibles ; R19 L305–312 ; R20-A Q20|Sept chemins source et Path/Hash|Disponibilité, baseline autorisée et couverture de garde|Faire d’un hash une preuve de continuité ou exécuter une comparaison non autorisée ; Besoin source hors liste identifié|Référence exacte, limites de preuve et traitement global C11-09|
|C11-05 — G1 — Q22|Get-ScheduledTask hors dix cibles ; R19 L155–156/L185 ; R20-A Q22|Champs et fournisseur source|Disponibilité et droits/qualification C2 ; couverture de garde|Confondre nom et accès exhaustif aux tâches ; Besoin source hors liste identifié|Référence documentée ; préconditions techniques distinctes ; C11-09|
|C11-06 — G1 — Q23–Q27|New-Object, client COM et méthodes/fonction du parcours hors dix cibles ; R19 L162–185 ; C6 §5 ; R20-A Q23–Q27|Connect/GetFolder/GetFolders/GetTasks et wrapper décrits dans chaîne|Autonomie Q25, contrats isolés E3, comportement et accès réels|Transformer le parcours global en commandes indépendantes ou contourner refus ; Cartographie possible, pas validation de méthode autonome|Chaîne sourcée explicitée ; Q25 séparée C11-07 et couverture C11-09|
|C11-07 — G2 — Q25 et dépendances Q26/Q27|Méthode autonome de dossier et contrat suffisant encore indéterminés ; C6 §5 ; C9 §6/15 ; R19 L180–185 ; R20-A Q25|GetFolder dans parcours, exigence autonome Q25-A documentée|Périmètre/objets/droits/erreurs/effets/couverture/STOP de la méthode autonome|Assimiler référence au parcours et contrat indépendant ; Empêche correspondance complète de ce besoin dans E7-02|Apport documentaire suffisant dans un lot autorisé ; aucune sélection de commande non sourcée|
|C11-08 — G2 — Q11–Q14, dépendance transversale T06/P06/P07|Moyen complet de consultation des politiques non identifié ; R19 L229–233 ; C6 T06-B ; R20-A X04|Besoin et couverture partielle des moyens cités établis|Source/moyen déjà disponible et approuvé, règles couvertes et omissions|Présumer politiques par défaut, exporter/installer ou réduire la couverture ; Limite transversale, sans création d’une unité Q supplémentaire|Identifier un moyen/une attestation conforme et sa portée ; aucun collecteur choisi ici|
|C11-09 — G5 — Q01/A04, besoins hors liste de M11-A|Sélection finale et articulation du contrôle des besoins hors C00 avec la garde bornée ; A04 L82 ; C9 §11/16 ; C8 §4-B|Base C00 LOCKED et distinction inventaire/besoins ; matrice source disponible|Contrat suffisant du traitement hors liste et périmètre retenu, sans réduction cachée|Fusionner implicitement, ajouter une garde ou annoncer couverture totale ; Ambiguïté résiduelle empêche clôture E7-02|Documenter une articulation suffisamment sourcée ; arbitrer seulement si plusieurs portées admissibles sont ensuite établies|
|C11-10 — G4 — Transversal, notamment Q02–Q07 et Q18/Q19|Nomination/accord et chaîne de collecte non établis, T01/T09 ; C6 §6 ; R19 L80/L88/L271 ; A01/A06/A10|Exigences explicites et reports LOCKED|Désignations et informations de portée, destination/canal/responsable|Prendre identité ou chemin historique pour autorisation actuelle ; Précondition d’emploi, pas nouvel outil ni motif suffisant seul de non-clôture documentaire|Apport des désignations et accord dans un lot distinct ; reports inchangés ici|
|C11-11 — G4 — Transversal Q01–Q31 selon droits et objets|Disponibilité effective, jeton, accès fournisseurs/objets et couverture réelle ; R19 L98/L117/L148/L183/L212/L246 ; A02–A05|Critères documentaires établis, aucune observation actuelle|Mesures réelles dans contexte autorisé, erreurs/omissions|Confondre présence textuelle et exécution réussie, ou admin et accès ; Blocage technique distinct ; n’exige pas à lui seul maintien E7-02 ouvert|Observations ultérieurement autorisées et preuves expurgées ; aucun changement implicite|
|C11-12 — G4 — Limites Q15/Q17/Q19 et P08/P09/P10|Identités/protections/coffre/frontière runtime et essais futurs non établis ; R19 L246–256/L260–271 ; C6 §7 CAT-C|Limites déclaratives et dépendances futures sourcées|Configuration/protection réelle et essais négatifs sous vraies identités, hors consultation|Faire des ACL lues une preuve d’isolation ou créer pour tester ; Hors couverture nominale C00 ; pas critère supplémentaire artificiel pour clore E7-02|Lots de configuration/tests explicitement autorisés séparément ; pas de vrai secret comme sonde|

Catégories secondaires sans double compte : C11-01 à C11-06 dépendent aussi de G4 pour présence/droits réels et de G5 pour leur place dans la couverture globale ; C11-07 a aussi des limites G4/G5 de chaîne/contrat ; C11-08 comporte une dépendance G4 de source approuvée ; C11-09 ne fournit pas de nouvelles options de contrat. **G3 = 0** : les relations d’usage revendiquées sont explicitement référencées ; les relations non démontrées ne sont pas affirmées. Get-LocalUser demeure un nom sans usage documenté, déjà traité par E7-01/D8-01-B ; il n’est pas recréé comme nouveau G3.

**Décompte principal : G1 6 ; G2 2 ; G3 0 ; G4 3 ; G5 1 — total 12.** Cette exhaustivité porte sur les besoins documentés dans le périmètre recensé, pas sur des exigences techniques implicites recherchées hors sources.

## 9. Modes de résolution R-DOC/R-ARB/R-WIN/R-CONF/R-UNK

|Écart|Mode principal|Action documentaire ou preuve requise, sans autorisation d’exécution|
|---|---|---|
|C11-01|R-DOC|La relation et la limite nominales existent dans R19 : explicitées dans M11-A/B. Ce travail de rédaction est réalisé ici ; il ne remplit pas une garde supplémentaire ni ne prouve disponibilité/accès. C11-09 et C11-11 restent distincts.|
|C11-02|R-DOC|La relation et la limite nominales existent dans R19 : explicitées dans M11-A/B. Ce travail de rédaction est réalisé ici ; il ne remplit pas une garde supplémentaire ni ne prouve disponibilité/accès. C11-09 et C11-11 restent distincts.|
|C11-03|R-DOC|La relation et la limite nominales existent dans R19 : explicitées dans M11-A/B. Ce travail de rédaction est réalisé ici ; il ne remplit pas une garde supplémentaire ni ne prouve disponibilité/accès. C11-09 et C11-11 restent distincts.|
|C11-04|R-DOC|La relation et la limite nominales existent dans R19 : explicitées dans M11-A/B. Ce travail de rédaction est réalisé ici ; il ne remplit pas une garde supplémentaire ni ne prouve disponibilité/accès. C11-09 et C11-11 restent distincts.|
|C11-05|R-DOC|La relation et la limite nominales existent dans R19 : explicitées dans M11-A/B. Ce travail de rédaction est réalisé ici ; il ne remplit pas une garde supplémentaire ni ne prouve disponibilité/accès. C11-09 et C11-11 restent distincts.|
|C11-06|R-DOC|La relation et la limite nominales existent dans R19 : explicitées dans M11-A/B. Ce travail de rédaction est réalisé ici ; il ne remplit pas une garde supplémentaire ni ne prouve disponibilité/accès. C11-09 et C11-11 restent distincts.|
|C11-07|R-UNK|Les sources fixent le manque mais ne donnent pas un traitement complet ou les données attendues ; pas de solution inventée. Apport documentaire suffisant dans un lot autorisé ; aucune sélection de commande non sourcée|
|C11-08|R-UNK|Les sources fixent le manque mais ne donnent pas un traitement complet ou les données attendues ; pas de solution inventée. Identifier un moyen/une attestation conforme et sa portée ; aucun collecteur choisi ici|
|C11-09|R-UNK|Les sources fixent le manque mais ne donnent pas un traitement complet ou les données attendues ; pas de solution inventée. Documenter une articulation suffisamment sourcée ; arbitrer seulement si plusieurs portées admissibles sont ensuite établies|
|C11-10|R-UNK|Les sources fixent le manque mais ne donnent pas un traitement complet ou les données attendues ; pas de solution inventée. Apport des désignations et accord dans un lot distinct ; reports inchangés ici|
|C11-11|R-WIN|Observation réelle ultérieure après autorisation ; aucun diagnostic exécuté. Les critères sont décrits, les valeurs non obtenues.|
|C11-12|R-CONF|Configuration/protection et essais futurs hors périmètre ; aucune action autorisée et aucune exigence de test ajoutée pour une clôture purement documentaire.|

**Décompte des modes principaux : R-DOC 6 ; R-ARB 0 ; R-WIN 1 ; R-CONF 1 ; R-UNK 4 — total 12.** Ce ne sont pas des quantités d’opérations à lancer. Les effets secondaires de preuve des R-DOC ne sont pas recomptés comme six observations supplémentaires : ils sont regroupés dans C11-11.

R-DOC signifie ici que la correspondance source peut être écrite fidèlement ; les six correspondances sont désormais visibles. Cela ne signifie pas que les six besoins disposent d’un mécanisme de garde suffisant et autorisé. Les futurs contrats/gardes manquants relèvent C11-09, non d’un ajout implicite à C00.

## 10. Arbitrages nécessaires

**AUCUN NOUVEL ARBITRAGE UTILISATEUR NÉCESSAIRE À CE STADE.** Aucun écart n’est classé R-ARB ; aucune fiche d’arbitrage artificielle n’est créée.

Les choix Q01-A/D8-01-B et D8-02-A sont acquis. Les six liens d’usage hors liste sont prouvés par texte et ne réclament pas de préférence utilisateur. Q25/T06 nécessitent un apport documentaire, pas une sélection de commande inconnue. T01/T09 restent des reports validés ; C11 ne les rouvre pas comme nouveaux arbitrages. Les valeurs Windows ne se choisissent pas par décision.

Pour C11-09, C9 envisageait une éventuelle décision de portée **si nécessaire**. À ce stade, les sources ne définissent pas plusieurs contrats complets et admissibles de couverture à départager. Classer R-UNK préserve cette limite : d’abord documenter le traitement suffisamment sourcé ; seulement si plusieurs portées admissibles subsistent, préparer alors un arbitrage dans un autre lot. Cela ne prend pas le choix à la place de l’utilisateur et ne supprime pas l’exigence future de sélection/autorisation A04.

Recommandation : conserver la liste C00 intacte, utiliser les correspondances rédigées et compléter les lacunes documentaires précisément identifiées. Ne pas demander de valider une couverture non démontrée, une exclusion nouvelle ou une commande sans source. Aucune décision supplémentaire n’est sollicitée par C11.

## 11. Conditions STOP et exclusions

Sources communes : [R19 L80](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:80), [R19 L84](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:84), [R19 L88](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:88), [R19 L98](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:98), [R19 L117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:117), [R19 L319](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:319) et [A01–A10](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:79). Accord absent/ambigu : aucun lancement. Outil/méthode non vérifié : BLOCKED. Script global, placeholder deviné ou variante hors liste : FAIL. Erreur imprévue : interrompre et demander décision ; pas de méthode plus puissante improvisée. Refus utilisateur/outillage : STOP global ; suite après refus Windows uniquement si indépendante et autorisée, aucune ici.

C01 : SID/machine inattendus, Medium/deny-only dans une intervention administrative prévue, refus de lecture = STOP ; pas de relance élevée ni test d’écriture. C02 : couverture inaccessible/ambiguë = PARTIEL/BLOCKED ; absence de valeur ≠ absence d’identité. C03 : erreur de parcours/lien COM/refus = arrêt et couverture incomplète, pas saut silencieux, installation ou démarrage de Scheduler. C04 : PID/owner/traduction non établis = BLOCKED, sans debug ou token arbitraire. C05 : moyen absent/incomplet = PARTIEL/BLOCKED, pas export/collecteur improvisé. C06/C08 : chemin inconnu/refus, coffre inattendu, destination non approuvée = blocage/STOP selon source ; pas création de secours.

|Exclusion historique|Périmètre maintenu|
|---|---|
|[X01 / P02](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:151)|UAC, RunAs, processus autre identité ou élévation automatique ; Changement de contexte non autorisé par ce dossier|
|[X02 / P03,P07,P10](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:152)|Créer/activer/désactiver/supprimer compte ou modifier groupes/droits ; Mutation ; SID/provenance et dépendances critiques|
|[X03 / P08,P10](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:153)|Coffre, ACL/owner, backup/restauration, écriture/suppression de sonde ; Mutation NTFS ; aucun test négatif sans lot propre|
|[X04 / P06,P07](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:154)|Dump/export SAM/SECURITY, secedit export, XML complet, nouvel outil/collecteur de politique ; Fichiers sensibles/effets non bornés ; méthode absente|
|[X05 / P05,P09](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:155)|PathName/CommandLine/Arguments/env, clés service complètes, credentials, logs bruts, sc qc brut ; Divulgation possible avant expurgation|
|[X06 / P05](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:156)|Run/Register/Delete tâche ; Start/Stop/Change service ; lecture exigeant démarrage non maîtrisé ; Mutation/effet service|
|[X07 / P09](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:157)|Saisie/lecture/génération/rotation/stockage de credentials ; Secrets non nécessaires à une consultation de faisabilité|
|[X08 / tous](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:158)|SQL, port/base PostgreSQL, migration, accès partie MAIN/TEST, test métier ; Hors périmètre et risque de mutation/données|
|[X09 / A04](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:159)|Script global R19 exécuté depuis dépôt modifiable, wrapper ou export généré ; Actions non contrôlées/risque code privilégié|

Aucune exclusion nouvelle décidée, aucun outil hors C00 déclaré impossible ou non requis. Les refus et limites ne sont pas des preuves de couverture. Sorties minimales expurgées ; aucun secret, objet jeton brut, argv/env/XML/dump. Get-LocalUser reste soumis au STOP C00 même sans usage futur relié.

## 12. Évaluation E7-02

|Critère de clôture C11|État vérifié|
|---|---|
|Consultations recensées|Oui : 31 IDs, 30 lignes cibles ; neuf exclusions séparées et dépendances transversales signalées|
|Besoins documentés classés|Oui, douze regroupements avec catégorie et mode principal uniques ; supports C00 distingués|
|Correspondances sourcées|Oui pour les liens revendiqués ; NON DOCUMENTÉ explicite pour contrats/moyens manquants, aucune inférence de non-besoin|
|Exclusions explicites et autorisées|Exclusions historiques conservées ; aucune nouvelle réduction de portée approuvée ou supposée|
|STOP conservés|Oui : textes historiques par ID et règles contextuelles source|
|Absence d’ambiguïté bloquante de portée|Non : C11-09, articulation de couverture hors C00 et sélection ; méthode Q25 et moyen T06 incomplets|

**E7-02 : PARTIELLEMENT TRAITÉ.** La cartographie source est approfondie et les six correspondances R-DOC explicitées, mais ni la couverture effective des besoins documentaires hors C00 ni les méthodes encore indéterminées ne sont finalisées. La décision seule, le nombre de lignes ou l’existence d’une matrice ne ferme pas cet écart.

La non-clôture n’est pas motivée par l’absence d’exécution Windows : C11-11/R-WIN et C11-12/R-CONF sont des preuves techniques distinctes. Les préconditions T01/T09 sont identifiées comme telles ; leurs valeurs manquantes ne deviennent pas des outils absents. Pas de contradiction imposant BLOCKED global.

## 13. Conséquences sur Q01

**Q01 reste PARTIEL.** Inventaire et distinction D8-01-B fidèles ; M11-A/B explicitent besoins/limites mais ne constituent ni extension ni garde complémentaire. Les lacunes C11-07/08/09 empêchent de revendiquer une couverture A04 complète. Aucun champ, cmdlet ou STOP Q01 modifié.

E7-01 et E7-03 restent clos documentairement dans la portée C9 ; le contrat cible Q05/Q06 reste finalisé. Les dépendances .NET hors cibles ne rouvrent pas son schéma documentaire : elles relèvent de la couverture globale et de la disponibilité future distinctes. R20-A reste PARTIEL, A01–A10 NOT RUN, aucun résultat P02/P05/P06/P07 ou statut de sécurité amélioré.

## 14. Dépendances CAT-A/B/C

[C6 §7](REGISTRE-ARBITRAGES-143B-R20A-C6.md:102) et [C9 §15](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:241) : **décompte historique C4 7 CAT-A / 5 CAT-B / 4 CAT-C**, non recalculé après C9/C10/C11. Les douze regroupements G n’en sont pas un remplacement.

CAT-A : Q01, Q05, Q06, Q25, T01, T06, T09. Q25-A : méthode autonome encore à documenter/valider ; T01-B : opérateur/machine non désignés ; T06-B : source de politique non identifiée ; T09-B : chaîne de collecte non établie. Aucun report levé.

CAT-B : T02 jeton, T03 droits, T04 services, T05 tâches, T07 protections ; T06 conserve sa dépendance secondaire d’observation de politique. CAT-C : T08 frontière credentials, T10 identités, T11 coffre, T12 essais négatifs. Aucune consultation, configuration ou test autorisé.

## 15. Travaux futurs non autorisés

Apports documentaires : méthode Q25 et ses dépendances, moyen de politique T06, articulation de couverture hors liste et future sélection A04 ; préciser les contrats encore descriptifs sans rétablir une syntaxe supposée. Les six liens R-DOC sont déjà explicités dans C11 ; ils peuvent être référencés dans un futur lot autorisé, pas transcrits automatiquement dans Q01/R20-A.

Observations Windows : présence des outils/API, contexte, identité/jeton, droits et couverture par objet, données expurgées. Configurations/tests : identités/protections/frontière runtime selon lots séparés. Aucun de ces travaux n’est engagé, aucune autorisation demandée comme préalable à la production C11. Aucune commande ou outil nouveau proposé pour combler les trous.

## 16. Verdict C11

**COMPLETE**, au sens d’une matrice exhaustive du périmètre documentaire et d’une analyse des traitements possibles. E7-02 **PARTIELLEMENT TRAITÉ**, Q01 **PARTIEL**, aucun arbitrage nouveau suffisamment fondé à présenter à ce stade. Six liens résolubles par rédaction seule explicités ; quatre besoins R-UNK conservés ; observations/configurations distinctes non exécutées.

**R20-A : PARTIEL. R20-B : NON AUTORISÉ. R18-B : NO-GO. B1 : BLOCKED. Multiprocessus persistant : NO-GO.** STOP après C11, aucun engagement 143.C ni reprise B2/B3/B4.

## 17. Traçabilité des fichiers

**Seul fichier créé : docs/audits/MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md. Aucun autre fichier créé ou modifié.** Les sept sources lues sont comparées au texte chargé à l’ouverture et restent identiques, notamment R20-A après C10. Aucun document C3–C10 ni R16/R17/R18-A écrit ; aucun fichier applicatif/technique touché.

Contrôle documentaire : 17 sections ; 31 IDs historiques recensés en 30 lignes cibles, neuf exclusions distinctes ; dix cibles C00 exactes et cinq supports séparés ; 12 écarts et 12 modes principaux, décomptes cohérents ; liens source précis ; Get-LocalUser conservé ; Q05/Q06 groupées uniquement dans la cible ; STOP conservés ; A01–A10 NOT RUN et résultats historiques inchangés. Relecture du fichier créé conforme au texte préparé.

Opérations limitées aux lectures documentaires, comparaisons en mémoire et création de ce Markdown. **Aucune commande système ou Windows exécutée**, aucune élévation, compte/coffre/ACL, credential, PostgreSQL, MAIN/TEST, code/configuration/migration/environnement, test système, CAT-B/CAT-C, R18-B/R20-B ou 143.C.
