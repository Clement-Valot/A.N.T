# 143.B-R20-A-C12 — Addendum documentaire des six R-DOC C11

11 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT — STOP AVANT R20-B.**

## 1. Objet et autorisation

Addendum autonome limité aux six écarts effectivement classés R-DOC dans C11 : **C11-01 à C11-06**. Le cahier C12 autorise lectures, extraction, formalisation et évaluation documentaire, sans décision nouvelle, modification de source ou opération système.

**C12 : COMPLETE. Six fiches FORMALISÉ DOCUMENTAIREMENT dans la seule portée des correspondances sourcées.** Ce bilan ne signifie pas six besoins techniques résolus : la garde de couverture hors C00, les méthodes inconnues, droits, contextes et preuves futures restent distincts et ouverts. **E7-02 : PARTIELLEMENT TRAITÉ ; Q01 : PARTIEL ; R20-A : PARTIEL.**

La cible a été vérifiée absente avant préparation ; création exclusive prévue, sans écrasement. Seul fichier autorisé : docs/audits/ADDENDUM-RDOC-A04-C00-143B-R20A-C12.md.

## 2. Sources et décisions LOCKED

Lectures des sources prioritaires, successivement dans l’ordre du cahier :

1. [MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md)
2. [REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md)
3. [PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md)
4. [PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md)
5. [CONTRATS-DOCUMENTAIRES-143B-R20A-C7.md](CONTRATS-DOCUMENTAIRES-143B-R20A-C7.md)
6. [FICHE-ARBITRAGES-143B-R20A-C8.md](FICHE-ARBITRAGES-143B-R20A-C8.md)
7. [REGISTRE-ARBITRAGES-143B-R20A-C6.md](REGISTRE-ARBITRAGES-143B-R20A-C6.md)

C11 fait foi pour les six identifiants, catégories et modes ; R19 pour les primitives, chaînes et limites ; R20-A pour les IDs, objectifs et STOP historiques ; C9 pour les contrats cibles et décisions D8 ; C7/C8/C6 pour les réserves et décisions héritées. C4/C5 non rouverts : aucune dépendance contradictoire ne le requiert. Aucun recours externe, R16/R17/R18-A non modifiés. Les références par ligne sont à base 1 dans les fichiers lus.

Décisions inchangées : Q01-A, Q05-A, Q06-A, Q25-A, T01-B, T06-B, T09-B, D8-01-B, D8-02-A. Q05/Q06 restent DOCUMENTAIREMENT FINALISÉ — CONTRAT CIBLE UNIQUEMENT ; E7-01/E7-03 CLOS DOCUMENTAIREMENT ; C11 COMPLETE et ses verdicts historiques ne sont pas réécrits. Les notes C10 dans R20-A sont conservées.

Inventaire C00 L93 conservé intégralement : **whoami.exe, net.exe, Get-Service, Get-CimInstance, Invoke-CimMethod, Get-Acl, Get-ItemProperty, Get-LocalUser, Get-LocalGroup, Get-LocalGroupMember**. Dix noms, aucun supprimé ou ajouté. Get-LocalUser reste sans usage futur explicitement identifié ; absence d’usage ≠ inutilité. Get-Command, Select-Object, pscustomobject, PSVersionTable.PSVersion.ToString() et Environment.Is64BitProcess sont les cinq expressions support décrites dans C11, pas de nouvelles cibles. Les six familles hors liste ne sont pas ajoutées à Q01 par cet addendum.

## 3. Extraction des six R-DOC de C11

Contrôle effectué directement sur la table des modes de C11 §9 : **six lignes R-DOC**, exactement les IDs ci-dessous. Croisement avec les six lignes correspondantes de §8 : **G1 pour chacune**. Aucun identifiant forgé à partir des thèmes ; aucune anomalie de nombre ou de classification. Les six autres écarts restent hors périmètre.

|Identifiant exact|Thème repère|Catégorie et mode C11|Consultations|Preuve d’extraction|
|---|---|---|---|---|
|C11-01|Dépendances .NET|G1 / R-DOC|Q05/Q06, Q31|[classification](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:176) ; [mode](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:197)|
|C11-02|Métadonnées New-LocalUser|G1 / R-DOC|Q14|[classification](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:177) ; [mode](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:198)|
|C11-03|Get-Item|G1 / R-DOC|Q16/Q17/Q18|[classification](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:178) ; [mode](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:199)|
|C11-04|Get-FileHash|G1 / R-DOC|Q20|[classification](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:179) ; [mode](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:200)|
|C11-05|Get-ScheduledTask|G1 / R-DOC|Q22|[classification](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:180) ; [mode](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:201)|
|C11-06|Chaîne COM|G1 / R-DOC|Q23–Q27|[classification](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:181) ; [mode](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:202)|

C11 §9 précise déjà que « la relation et la limite nominales existent dans R19 » et que leur rédaction ne remplit pas une garde supplémentaire. C12 développe cette correspondance en quinze champs par fiche. Information restant à formaliser ici : articulation explicite source → consultation, objets/dépendances, sorties, STOP et limites dans un document autonome ; pas découverte d’une méthode technique absente. Les travaux déjà réalisés dans C11 ne sont pas présentés comme nouvelle preuve technique.

## 4. Fiche R-DOC n°1 — C11-01

Source de classification : [C11 §8](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:176) ; mode R-DOC : [C11 §9](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:197). L’intitulé ci-dessous reproduit le besoin exact de C11, avant ses références sources.

|Champ obligatoire|Formalisation et limites|
|---|---|
|Identifiant C11|C11-01|
|Intitulé exact|Types et méthodes .NET identité/principal/environnement et NTAccount/Translate hors dix cibles|
|Catégorie G|G1 ; mode principal R-DOC inchangé|
|Consultation A04 concernée|Q05/Q06, Q31|
|Référence C00|Dix cibles L93 : aucune cible identité/principal/NTAccount/Translate. C00 L95 mentionne Environment.Is64BitProcess, qui ne prouve pas la disponibilité de Environment.MachineName. pscustomobject est un support déjà documenté, pas une cible ajoutée.|
|Source documentaire précise|[C01 L106–117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106) ; [C04 L205–212](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:205) ; [C9 §8](REGISTRE-CONTRATS-ARBITRES-143B-R20A-C9.md:137) ; [Q05](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:106) / [Q06](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:107) / [Q31](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:141)|
|Besoin couvert|Relier les dépendances .NET effectivement citées aux deux chaînes documentées, sans prétendre une couverture de garde supplémentaire.|
|Correspondance établie|Q05/Q06 : Security.Principal.WindowsIdentity.GetCurrent acquiert antR20Identity ; Security.Principal.WindowsPrincipal.new construit antR20Principal depuis cette identité ; Environment.MachineName et propriétés de l’identité alimentent la restitution, IsInRole avec Security.Principal.WindowsBuiltInRole.Administrator alimente AdministratorActive. Q31 : Security.Principal.NTAccount.new utilise Domain/User de l’owner, puis Translate vers Security.Principal.SecurityIdentifier et Value restitue le SID.|
|Dépendances|Documentaires : Q05/Q06 restent une seule unité cible avec deux objectifs ; Q31 dépend du propriétaire qualifié acquis et contrôlé Q28–Q30, même contexte approuvé. Environnement : types/méthodes source requis ; version .NET requise NON DOCUMENTÉE, aucune inventée. Disponibilité effective non vérifiée.|
|Sorties attendues|Q05/Q06 : Machine=Environment.MachineName ; Identity=antR20Identity.Name ; SID=antR20Identity.User.Value ; AdministratorActive issu du test de rôle sur le principal lié. Q31 : valeur SID issue de Translate(...).Value. Aucun nom, SID ou booléen observé fourni.|
|Conditions STOP|C01 L117 : SID/machine inattendus, Medium/deny-only dans une intervention administrative prévue, lecture refusée = STOP ; aucune relance élevée ni test d’écriture. C04 L212 : PID non attesté, méthode refusée, traduction impossible ou processus remplacé = BLOCKED. Règle générale d’erreur L84/L88 conservée.|
|Exclusions|Aucune syntaxe Q05 ou Q06 autonome, aucun garde R17, version .NET supposée, impersonation, autre authentification, token arbitraire ou activation de privilège. Aucun indicateur assimilé aux droits effectifs ou au jeton runtime.|
|Éléments non démontrés|Types disponibles localement, comportement réel, identité/contexte, traduction réussie et accès objets ; traitement global hors C00 C11-09 reste ouvert.|
|Vérifications techniques futures distinctes|Présence/comportement dans un contexte autorisé, concordance identité/machine et chaîne owner/SID, droits par objet ; aucune vérification exécutée.|
|Verdict documentaire|FORMALISÉ DOCUMENTAIREMENT — uniquement la correspondance source décrite, pas la disponibilité, une garde supplémentaire ou un contrat autonome manquant.|

**Justification du verdict :** le lien entre les primitives nommées et les consultations citées est entièrement localisé dans R19 et R20-A ; dépendances, sorties et limites sont explicitées ci-dessus. La portée reste celle du R-DOC C11 : relation documentaire, sans résolution des besoins C11-07 à C11-12. Aucun résultat local ni disponibilité effective ne découle de ce verdict.

## 5. Fiche R-DOC n°2 — C11-02

Source de classification : [C11 §8](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:177) ; mode R-DOC : [C11 §9](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:198). L’intitulé ci-dessous reproduit le besoin exact de C11, avant ses références sources.

|Champ obligatoire|Formalisation et limites|
|---|---|
|Identifiant C11|C11-02|
|Intitulé exact|Cible qualifiée New-LocalUser pour métadonnées, absente des dix cibles|
|Catégorie G|G1 ; mode principal R-DOC inchangé|
|Consultation A04 concernée|Q14|
|Référence C00|Get-Command et Select-Object sont supports du texte C00 L93–94. La cible qualifiée Microsoft.PowerShell.LocalAccounts\New-LocalUser est absente des dix cibles. Get-LocalUser reste un nom distinct, non substituable et sans usage inventé.|
|Source documentaire précise|[C05 L223–227](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:223) ; [Q14](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:115) ; C9 §6 Q01-M2|
|Besoin couvert|Documenter la lecture de métadonnées concernant le paramètre Disabled, et non une création de compte.|
|Correspondance établie|R19 L223 vise les métadonnées de Microsoft.PowerShell.LocalAccounts\New-LocalUser via Get-Command. L224 sélectionne Name et le champ calculé DisabledAvailable, fondé sur Parameters.ContainsKey('Disabled'). Le lien Q14 est explicite dans R20-A.|
|Dépendances|Métadonnées du cmdlet/module accessibles dans le contexte futur ; projection limitée. Présence d’un paramètre dans la description ne prouve ni exécution, ni droit de création, ni disponibilité actuelle.|
|Sorties attendues|Name et DisabledAvailable. Q14 attend historiquement DisabledAvailable=true ; il s’agit d’un critère, pas d’un résultat observé. Aucun autre champ de métadonnées ajouté.|
|Conditions STOP|Q14 : absent/false/module indisponible ; ErrorAction Stop est présent dans la source. Erreur imprévue = interruption/décision selon R19 L84 ; restitution d’erreur minimale L88. Aucune installation ou création de compte pour vérifier.|
|Exclusions|Aucun appel de création New-LocalUser, compte témoin, mot de passe, activation, groupe ou politique ; pas de remplacement Get-LocalUser ; pas de déduction de politique complète depuis cette métadonnée.|
|Éléments non démontrés|Module/cmdlet et paramètre réellement présents, autorisation de les consulter, comportement de création, compte créé ; aucune de ces preuves fournie. Garde de cette cible toujours C11-09.|
|Vérifications techniques futures distinctes|Observation autorisée des seules métadonnées et des erreurs ; aucun test de création admissible dans cette fiche.|
|Verdict documentaire|FORMALISÉ DOCUMENTAIREMENT — uniquement la correspondance source décrite, pas la disponibilité, une garde supplémentaire ou un contrat autonome manquant.|

**Justification du verdict :** le lien entre les primitives nommées et les consultations citées est entièrement localisé dans R19 et R20-A ; dépendances, sorties et limites sont explicitées ci-dessus. La portée reste celle du R-DOC C11 : relation documentaire, sans résolution des besoins C11-07 à C11-12. Aucun résultat local ni disponibilité effective ne découle de ce verdict.

## 6. Fiche R-DOC n°3 — C11-03

Source de classification : [C11 §8](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:178) ; mode R-DOC : [C11 §9](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:199). L’intitulé ci-dessous reproduit le besoin exact de C11, avant ses références sources.

|Champ obligatoire|Formalisation et limites|
|---|---|
|Identifiant C11|C11-03|
|Intitulé exact|Get-Item hors dix cibles|
|Catégorie G|G1 ; mode principal R-DOC inchangé|
|Consultation A04 concernée|Q16/Q17/Q18|
|Référence C00|Get-Item est absent des dix cibles ; Select-Object est support présent L94. Get-Acl dans C00 concerne l’ACL, pas un substitut implicite à Get-Item.|
|Source documentaire précise|[C06 L242–246](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:242) ; [C08 L262–271](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:262) ; [Q16](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:117) / [Q17](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:118) / [Q18](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:119)|
|Besoin couvert|Relier Get-Item aux métadonnées des objets précisément désignés dans R19, sans lecture de contenu ni présomption d’accès.|
|Correspondance établie|Q16 : racine C:\, R19 L242. Q17 : chemin du coffre envisagé C:\ANT-ACL-143B, L243, sans présumer son existence. Q18 : seul répertoire de preuves existant à désigner dans une future autorisation, L265 ; placeholder non résolu conservé comme tel.|
|Dépendances|Chemins sources pour Q16/Q17 ; destination existante approuvée et T09 pour Q18 ; droits de métadonnées, état des attributs et réparse à examiner. Pas d’accès ou de protection présumé.|
|Sorties attendues|FullName, Attributes, LinkType, L242–243/L266 ; expurgation du chemin selon besoin. Q17 : PathNotFound peut établir absence, pas sécurité ; AccessDenied laisse l’état inconnu. Aucun état réel fourni.|
|Conditions STOP|Q16 : réparse inattendu/état inconnu. Q17 : AccessDenied=inconnu, existence inattendue=STOP ; R19 L246 interdit adoption/lecture de contenu. Q18 : placeholder/absence/refus BLOCKED ; L271 interdit fallback temp/repo ou création. Règles générales L84/L88 maintenues.|
|Exclusions|Aucune nouvelle commande, exploration récursive, lecture de fichiers présents, création de coffre, modification owner/ACL/ACE, écriture témoin ou destination choisie à la place de l’utilisateur.|
|Éléments non démontrés|Disponibilité Get-Item, accès réels, existence/absence actuelle, absence de réparse, sécurité du coffre ou de la destination ; garde hors C00 non ajoutée.|
|Vérifications techniques futures distinctes|Métadonnées et erreurs observées ultérieurement sous accord borné ; sûreté/configuration/tests restent des lots distincts.|
|Verdict documentaire|FORMALISÉ DOCUMENTAIREMENT — uniquement la correspondance source décrite, pas la disponibilité, une garde supplémentaire ou un contrat autonome manquant.|

**Justification du verdict :** le lien entre les primitives nommées et les consultations citées est entièrement localisé dans R19 et R20-A ; dépendances, sorties et limites sont explicitées ci-dessus. La portée reste celle du R-DOC C11 : relation documentaire, sans résolution des besoins C11-07 à C11-12. Aucun résultat local ni disponibilité effective ne découle de ce verdict.

## 7. Fiche R-DOC n°4 — C11-04

Source de classification : [C11 §8](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:179) ; mode R-DOC : [C11 §9](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:200). L’intitulé ci-dessous reproduit le besoin exact de C11, avant ses références sources.

|Champ obligatoire|Formalisation et limites|
|---|---|
|Identifiant C11|C11-04|
|Intitulé exact|Get-FileHash hors dix cibles|
|Catégorie G|G1 ; mode principal R-DOC inchangé|
|Consultation A04 concernée|Q20|
|Référence C00|Get-FileHash absent des dix cibles ; Select-Object support L94. Aucun ajout à Q01.|
|Source documentaire précise|[R19 §9 L301–312](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:301) ; [Q20](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:121) ; C9 §6/M2|
|Besoin couvert|Documenter la méthode de calcul/comparaison proposée pour les sept fichiers de garde, dans la preuve bornée de non-intervention.|
|Correspondance établie|R19 L305 propose comparaison avant/après ; L308 nomme Get-FileHash, l’algorithme SHA256 et une liste exacte de sept fichiers ; L309 limite la sortie à Path/Hash. Q20 reprend la finalité comme instruction descriptive E3, non commande indépendante restaurée.|
|Dépendances|Liste source fixe, lecture des seuls fichiers non secrets autorisés, référence de baseline avant/après et contexte de preuve. Aucun de ces sept fichiers n’a été ouvert par C12. Les chemins sources sont rappelés ci-dessous sans action.|
|Sorties attendues|Path et Hash. Méthode de calcul documentaire : sourcée. Empreinte de référence : aucune valeur extraite ou créée dans C12. Empreinte observée : aucune. Preuve de comparaison effective : aucune. Ne pas assimiler l’algorithme ou la liste à un résultat.|
|Conditions STOP|Q20 reste NON EXÉCUTABLE : instruction descriptive ; préconditions inchangées. R19 L308 comporte ErrorAction Stop ; L312 : toute différence inattendue documentée entraîne STOP avant suite, sans réparation MAIN/TEST. Accord absent et erreur imprévue : STOP selon règles générales.|
|Exclusions|Aucun hash inventé, aucun calcul ou lecture des fichiers, aucune baseline fabriquée, aucune réparation, backup ACL, récursion, données de parties ou accès PostgreSQL.|
|Éléments non démontrés|Disponibilité, valeurs de référence/observées, égalité avant/après, continuité métier, absence de mutation volatile ou configuration complète. L312 exclut ces conclusions excessives.|
|Vérifications techniques futures distinctes|Calculs et comparaison seulement sous périmètre autorisé, avec preuves datées/expurgées ; aucune observation réalisée ici.|
|Verdict documentaire|FORMALISÉ DOCUMENTAIREMENT — uniquement la correspondance source décrite, pas la disponibilité, une garde supplémentaire ou un contrat autonome manquant.|

**Justification du verdict :** le lien entre les primitives nommées et les consultations citées est entièrement localisé dans R19 et R20-A ; dépendances, sorties et limites sont explicitées ci-dessus. La portée reste celle du R-DOC C11 : relation documentaire, sans résolution des besoins C11-07 à C11-12. Aucune valeur de hash ni comparaison effective ne découle de cette description de méthode.

## 8. Fiche R-DOC n°5 — C11-05

Source de classification : [C11 §8](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:180) ; mode R-DOC : [C11 §9](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:201). L’intitulé ci-dessous reproduit le besoin exact de C11, avant ses références sources.

|Champ obligatoire|Formalisation et limites|
|---|---|
|Identifiant C11|C11-05|
|Intitulé exact|Get-ScheduledTask hors dix cibles|
|Catégorie G|G1 ; mode principal R-DOC inchangé|
|Consultation A04 concernée|Q22|
|Référence C00|Get-ScheduledTask absent des dix cibles ; Select-Object est support présent. Aucune disponibilité induite de Get-Service ou de la chaîne COM.|
|Source documentaire précise|[C03 L150–156](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:150) ; [R19 L185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:185) ; [Q22](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:132)|
|Besoin couvert|Relier Q22 à la consultation ScheduledTasks décrite dans R19 et à ses seuls champs de principaux de tâches.|
|Correspondance établie|L155 utilise Get-ScheduledTask ; L156 projette TaskPath, TaskName et les propriétés Principal.UserId/GroupId/LogonType/RunLevel. La voie est décrite comme utilisable si autorisée et disponible, sans présumer ces conditions satisfaites.|
|Dépendances|Commande/fournisseur disponibles, droits de lecture des tâches et contexte autorisé ; justification de contexte/prérequis Q22 historiquement non établie. Inventaire documentaire ne vaut ni accès ni exhaustivité.|
|Sorties attendues|TaskPath, TaskName, UserId, GroupId, LogonType, RunLevel ; champs utiles expurgés, couverture ou lacunes nommées. Aucun nom de tâche ni résultat Windows produit.|
|Conditions STOP|Q22 : classification C2 non démontrée ou prérequis incomplets, exécution exclue. R19 L185 : service ne permettant pas la lecture = BLOCKED, aucun changement Scheduler ; droits/autorisation manquants restent bloquants. Règles erreur/secret L84/L88 conservées.|
|Exclusions|Pas XML/Actions/Arguments complets, export, lancement de tâche, changement de service, installation ou passage automatique à COM après refus utilisateur. Pas de copie des critères GetTasks(1) vers ScheduledTasks sans source.|
|Éléments non démontrés|Disponibilité de la commande, accès aux tâches, nombre d’objets visibles, couverture des tâches cachées par cette voie et exhaustivité effective. Aucun inventaire Windows déclaré complet.|
|Vérifications techniques futures distinctes|Observation autorisée de disponibilité, accès, champs et lacunes ; justification de contexte et revue d’expurgation séparées.|
|Verdict documentaire|FORMALISÉ DOCUMENTAIREMENT — uniquement la correspondance source décrite, pas la disponibilité, une garde supplémentaire ou un contrat autonome manquant.|

**Justification du verdict :** le lien entre les primitives nommées et les consultations citées est entièrement localisé dans R19 et R20-A ; dépendances, sorties et limites sont explicitées ci-dessus. La portée reste celle du R-DOC C11 : relation documentaire, sans résolution des besoins C11-07 à C11-12. Aucun résultat local ni disponibilité effective ne découle de ce verdict.

## 9. Fiche R-DOC n°6 — C11-06

Source de classification : [C11 §8](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:181) ; mode R-DOC : [C11 §9](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:202). L’intitulé ci-dessous reproduit le besoin exact de C11, avant ses références sources.

|Champ obligatoire|Formalisation et limites|
|---|---|
|Identifiant C11|C11-06|
|Intitulé exact|New-Object, client COM et méthodes/fonction du parcours hors dix cibles|
|Catégorie G|G1 ; mode principal R-DOC inchangé|
|Consultation A04 concernée|Q23–Q27|
|Référence C00|New-Object, Schedule.Service et les méthodes/fonction du parcours ne sont pas les dix cibles de C00. pscustomobject est support déjà présent L95 ; il ne valide pas les objets COM.|
|Source documentaire précise|[C03 L159–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:159) ; [Q23](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:133) / [Q24](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:134) / [Q25](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:135) / [Q26](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:136) / [Q27](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:137) ; [C6 §5, méthode Q25 ouverte](REGISTRE-ARBITRAGES-143B-R20A-C6.md:77)|
|Besoin couvert|Formaliser la relation entre Q23–Q27 et la chaîne COM déjà écrite, sans produire de méthode Q25 autonome ni restaurer les commandes E3.|
|Correspondance établie|Q23 : New-Object construit le client Schedule.Service, L162. Q24 : Connect sur ce client, L163, sans arguments et donc machine locale/jeton courant selon L183. R19 définit Read-AntR20TaskFolder avec paramètre Folder, L164–165. Q25 : GetFolder de la racine est appelé comme entrée du parcours L180 ; cette référence ne fournit pas le contrat autonome manquant. Q27 : GetTasks(1), puis Definition.Principal et projection L166–174. Q26 : GetFolders(0), puis appels récursifs de la fonction L176–178. Aucun objet ni méthode supplémentaire.|
|Dépendances|Client local connecté ; objet dossier valide ; fonction/parcours définis ; droits sur chaque niveau ; service permettant lecture. Objets client, Folder, tâche, principal et sous-dossier viennent uniquement de cette chaîne. Wrapper non testé selon L183. Q25 autonome reste C11-07 R-UNK, hors périmètre.|
|Sorties attendues|Objet client en mémoire, aucun objet brut publié ; Q24 a historiquement une attente de code état, mais code propre à Connect NON DOCUMENTÉ dans R19 et non ajouté. Parcours : TaskPath, UserId, GroupId, LogonType, RunLevel. Couverture/lacunes et nombre parcouru sont à indiquer selon L185, sans format ni compteur inventé. Aucun contrat autonome de sortie Q25 ou Q26 créé.|
|Conditions STOP|R19 L183 : erreur à un niveau, compteur incohérent ou refus = interrompre et couverture incomplète ; aucun saut silencieux. Liaison/COM en erreur = BLOCKED, pas installation/variante improvisée. L185 : service ne permettant pas lecture BLOCKED, pas changement Scheduler. STOP historique Q25 avant exécution, E3 non exécutables maintenus.|
|Exclusions|Aucun ProgID nouveau : uniquement Schedule.Service ; aucun credential/cible distante, Run/Register/Delete/Set, XML/Actions/Arguments/mot de passe, lancement de tâche, démarrage de service ou bloc global autorisé. Ne pas transformer cette reconstitution en script exécutable.|
|Éléments non démontrés|Disponibilité/autorisation COM, connexion réussie, validité effective des objets, accès à tous dossiers, wrapper opérationnel, couverture exhaustive et autonomie Q25. GetTasks(1) inclut les tâches cachées accessibles selon source, pas toute tâche inaccessible.|
|Vérifications techniques futures distinctes|Disponibilité, accès, comportement du parcours et omissions après méthode/prérequis/autorisations suffisants ; aucune consultation ni test effectué.|
|Verdict documentaire|FORMALISÉ DOCUMENTAIREMENT — uniquement la correspondance source décrite, pas la disponibilité, une garde supplémentaire ou un contrat autonome manquant.|

**Justification du verdict :** le lien entre les primitives nommées et les consultations citées est entièrement localisé dans R19 et R20-A ; dépendances, sorties et limites sont explicitées ci-dessus. La portée reste celle du R-DOC C11 : relation documentaire, sans résolution des besoins C11-07 à C11-12. Les lacunes du contrat autonome Q25 et les sorties isolées E3 restent déclarées ; elles ne sont pas présentées comme formalisées par la description de la chaîne source.

## 10. Matrice synthétique de formalisation

Exactement six lignes, une par fiche, mêmes IDs et catégories. La colonne C00 décrit la relation à la source, jamais un ajout de cible. Pour chaque ligne, les préconditions/STOP généraux du §11 s’ajoutent aux conditions spécifiques référencées.

|ID C11|Thème|Consultation A04|Élément C00|Catégorie|Source|Correspondance formalisée|Dépendances|STOP|Limites|Verdict|
|---|---|---|---|---|---|---|---|---|---|---|
|C11-01|.NET|Q05/Q06, Q31|Primitives hors dix cibles ; Environment.Is64BitProcess et pscustomobject ne prouvent pas les autres API|G1|[L106–117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106), [L208–212](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:208)|Identité → principal → quatre champs ; owner qualifié → NTAccount/Translate → SID|Objets et contexte ; owner Q28–Q30|Discordance/refus/Medium-deny-only contextuel ; PID/traduction inconnus|Aucune version, disponibilité, identité ou droit démontré|FORMALISÉ DOCUMENTAIREMENT|
|C11-02|Métadonnées New-LocalUser|Q14|Cible absente ; Get-Command/Select-Object supports|G1|[L223–227](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:223)|Name et DisabledAvailable issu de Parameters.ContainsKey('Disabled')|Métadonnées/module/contextes|Absent/false/module indisponible|Pas création ni disponibilité déduite|FORMALISÉ DOCUMENTAIREMENT|
|C11-03|Get-Item|Q16/Q17/Q18|Absent ; Select-Object support, Get-Acl non substitué|G1|[L242–246](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:242), [L265–271](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:265)|Métadonnées racine/coffre envisagé/destination approuvée|Chemins, droits, T09|Réparse/état inconnu ; existence inattendue ; destination non résolue|Aucun accès, état ou sûreté démontré|FORMALISÉ DOCUMENTAIREMENT|
|C11-04|Get-FileHash|Q20|Absent ; Select-Object support|G1|[L305–312](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:305)|Méthode SHA256, sept chemins source, Path/Hash|Liste et baseline autorisées|Erreur ou différence inattendue, pas réparation|Aucun hash référence/observé ni comparaison ; continuité non prouvée|FORMALISÉ DOCUMENTAIREMENT|
|C11-05|Get-ScheduledTask|Q22|Absent ; Select-Object support|G1|[L155–156](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:155), [R19 L185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:185)|Six champs de tâche/principal projetés|Commande/fournisseur/droits/contexte|Prérequis/C2 non établis ; lecture impossible|Disponibilité, accès, exhaustivité distincts et non démontrés|FORMALISÉ DOCUMENTAIREMENT|
|C11-06|Chaîne COM|Q23–Q27|Client/méthodes hors dix cibles ; pscustomobject support|G1|[L162–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:162)|Client → Connect → dossier/parcours → principaux/sous-dossiers|Objets liés, droits de chaque niveau ; Q25 toujours ouvert|Erreur/refus/compteur incohérent/liaison ; pas saut silencieux|Pas méthode Q25 autonome, wrapper testé ou accès exhaustif|FORMALISÉ DOCUMENTAIREMENT|

Les matrices M11-A/M11-B dans C11 restent inchangées. Les références au chemin racine, au coffre envisagé et aux sept fichiers de garde sont des références sources, pas une sélection ou autorisation de lecture nouvelle.

## 11. Frontière documentaire / technique

|Niveau|Ce que signifie la notion|État dans C12|
|---|---|---|
|A — Correspondance documentaire sourcée|Un texte relie explicitement une primitive, des données et une consultation|Formalisée dans les six fiches, dans leur portée nominale et leurs limites|
|B — Disponibilité effective|Outil/API/module/fournisseur présents et utilisables dans le contexte réel|Non vérifiée ; ne résulte pas de A|
|C — Autorisation d’utilisation|Accord explicite avec acteur/machine/portée/contexte/fenêtre/preuves|Aucune autorisation de consultation accordée par C12|
|D — Résultat observé|Sortie/erreur réellement obtenue et traçable|Aucun résultat Windows produit|
|E — Exhaustivité de couverture|Tous besoins/objets du périmètre effectivement couverts, omissions établies|Non démontrée ; matrice complète de liens ≠ inventaire Windows exhaustif ou garde complète|
|F — Validation de sécurité|Garanties de droits, isolation, protections et limites réellement éprouvées|Non acquise ; aucun PASS ni B1 résolu|

**La formalisation ne démontre que A. Elle ne démontre pas automatiquement B, C, D, E ou F.** Les champs attendus, paramètres nommés, critères historiques true ou ReturnValue zéro restent des spécifications, jamais des valeurs observées dans C12.

STOP commun : [R19 §6 L80–88](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:80) et [C00 L98](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:98) ; accord absent/ambigu = aucun lancement ; présence vérifiée ne vaut pas exécution ; absence = BLOCKED sans installation. Erreur imprévue = interrompre et demander décision, pas méthode plus puissante improvisée. Publication d’erreur limitée au bloc/code ou HRESULT/type, sans ErrorRecord/stack ou données sensibles. [A01–A10](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:79) : méthode/outil non vérifié BLOCKED, placeholder deviné/variante hors liste/script global FAIL ; canal non maîtrisé ou secret exposable = exclusion/STOP. Refus utilisateur/outillage = STOP global ([R19 L319](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:319)). Aucune relance élevée, contournement, installation, export, mutation ou test d’écriture.

## 12. Écarts hors périmètre

Les six lignes suivantes sont reprises uniquement pour préserver leur identité et leur mode historique ; aucune réévaluation, résolution ou reclassification réalisée.

|ID C11|Catégorie / mode inchangés|Dépendance conservée|
|---|---|---|
|C11-07|G2 / R-UNK|Méthode autonome Q25 et dépendances Q26/Q27 encore insuffisamment déterminées|
|C11-08|G2 / R-UNK|Moyen complet de politique T06/P06/P07 non identifié|
|C11-09|G5 / R-UNK|Sélection finale et traitement de couverture hors C00 non définis suffisamment ; aucun arbitrage ici|
|C11-10|G4 / R-UNK|Nomination/accord et chaîne T01/T09 non établis|
|C11-11|G4 / R-WIN|Disponibilité réelle, jeton, droits fournisseurs/objets et couverture à observer ultérieurement|
|C11-12|G4 / R-CONF|Identités/protections/coffre/frontière runtime et essais futurs, hors consultation|

Source : [C11 §8, C11-07 à C11-12](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:182) et [§9, modes restants](MATRICE-COUVERTURE-A04-C00-143B-R20A-C11.md:203). **R-WIN 1 / R-CONF 1 / R-UNK 4 conservés.** Aucun R-UNK transformé en R-DOC, aucune méthode Q25 ni moyen T06 choisis, aucun opérateur/machine T01 ou canal/destination/responsable T09 désigné. Aucun arbitrage de couverture hors C00.

## 13. Bilan des six verdicts

|Verdict individuel|Nombre|
|---|---:|
|FORMALISÉ DOCUMENTAIREMENT|6|
|PARTIELLEMENT FORMALISÉ|0|
|NON FORMALISABLE AVEC LES SOURCES ACTUELLES|0|
|BLOCKED|0|
|Total|6|

Justification : pour chaque fiche, les primitives, liens d’usage, données produites et limites sont explicitement ancrés dans une source primaire. Le verdict porte sur la correspondance R-DOC, pas sur un mécanisme de disponibilité, un contrat autonome E3, une méthode Q25 ou une garantie technique. **Six fiches formalisées ne signifient donc pas six écarts techniques résolus.**

Aucune fiche n’est partiellement formalisée dans ce périmètre nominal : pas de tableau de source manquante à inventer pour ces six correspondances. Les lacunes documentaires de couverture, méthode autonome, moyen de politique ou désignations restent celles du §12. Les mentions NON DOCUMENTÉ relatives au code propre à Connect, au contrat autonome Q25 ou aux sorties isolées ne sont pas comblées ; elles bornent la portée et ne deviennent pas des résultats sourcés par simple rédaction.

## 14. Impact limité sur E7-02 et Q01

Apport C12 : six correspondances déjà repérées en C11 détaillées en fiches autonomes avec preuves textuelles, dépendances, sorties, STOP et exclusions. Aucun outil ajouté au contrat Q01, aucune nouvelle consultation ou garde conçue, aucun verdict historique modifié.

**E7-02 : PARTIELLEMENT TRAITÉ. Q01 : PARTIEL. R20-A : PARTIEL.** La couverture hors C00 C11-09, la méthode Q25 et le moyen T06 restent ouverts, de même que désignations/collecte et preuves techniques distinctes. Une formalisation A ne prouve pas E.

Aucun nouvel arbitrage n’est demandé à ce stade. Un éventuel choix de portée futur ne pourra être préparé que dans un lot autorisé disposant de solutions suffisamment sourcées ; aucune préférence ou validation de couverture n’est déduite de cet addendum. Q05/Q06 et E7-01/E7-03 demeurent exactement dans leurs statuts hérités.

## 15. Dépendances et preuves futures

Q25-A : méthode autonome encore à documenter/valider. T01-B : opérateur/machine non désignés. T06-B : source de politique non identifiée. T09-B : chaîne de preuves non établie. Décompte historique C4 **7 CAT-A / 5 CAT-B / 4 CAT-C**, repris par C6/C9/C11, non recalculé ici. Ni observations CAT-B ni configurations/tests CAT-C autorisés.

Preuves futures distinctes : présence des API/cmdlets/modules, accès réels et contexte approuvé ; sorties utiles datées/expurgées ; état des objets, couverture/omissions et erreurs ; configurations et essais d’isolation sous autorisations propres. Ne pas demander de secret ou créer de compte/coffre pour combler une preuve.

**Prochaine action documentaire ciblée recommandée, non exécutée :** si un nouveau lot est autorisé, établir pour **C11-09** la liste précise des informations nécessaires à un contrat de couverture hors C00, en réutilisant les six fiches comme références. Conserver Q25/T06 comme dépendances nommées ; ne proposer ni garde supplémentaire ni arbitrage tant que des solutions suffisamment sourcées ne sont pas disponibles. Cette recommandation ne reclassifie ni ne traite C11-09 dans C12.

## 16. Contrôle qualité

Extraction directe C11 : six R-DOC exacts C11-01–C11-06, tous G1 ; six fiches avec quinze champs, une matrice à six lignes, identifiants et intitulés préservés. Les références lient les sources et leurs passages précis ; aucune correspondance reconstruite depuis un résultat supposé.

Dix cibles C00 conservées, Get-LocalUser intact et sans usage inventé ; six familles hors liste non ajoutées à Q01. Aucun nouvel outil, champ de sortie, commande, ProgID, version .NET, hash, SID, nom d’opérateur, tâche ou résultat Windows inventé. Aucun secret ajouté. Décisions LOCKED, Q05/Q06, A01–A10 NOT RUN et verdicts historiques inchangés.

Aucune modification des six écarts hors périmètre ; E7-02 toujours PARTIELLEMENT TRAITÉ, Q01 PARTIEL. Sources comparées intégralement au texte chargé au début C12, notamment C11 et R20-A ; elles restent identiques. Cible créée exclusivement et relue, sans autre création ni écriture. Aucun contrôle système, installation, test ou mesure technique effectué.

## 17. Verdict C12

**COMPLETE.** Les six R-DOC ont été identifiés, examinés, formalisés dans la portée des sources et évalués individuellement. **Six FORMALISÉ DOCUMENTAIREMENT**, aucun autre verdict individuel. Ce résultat ne signifie ni clôture globale E7-02, ni Q01 finalisé, ni préparation opérationnelle R20-A achevée.

R-WIN/R-CONF/R-UNK restent inchangés ; aucune décision supplémentaire prise. Aucun READY ni PASS de sécurité ou d’exécution créé.

## 18. Traçabilité des fichiers et STOP

**Seul fichier créé : docs/audits/ADDENDUM-RDOC-A04-C00-143B-R20A-C12.md. Aucun fichier existant modifié.** C11, C9, R20-A, R19, C7, C8 et C6 comparés à leur état d’ouverture : inchangés. Aucun autre fichier documentaire ou technique créé/écrit ; aucun accès aux fichiers de garde de Q20 pour calcul ou comparaison.

Opérations effectuées : lecture de la demande et des sept sources, vérification d’absence de la cible, extraction/comparaisons textuelles en mémoire, création exclusive de cet addendum et relecture. **Aucune commande Windows ou système exécutée**, aucune élévation, compte, ACL/coffre, credential, PostgreSQL, MAIN/TEST, code/configuration, migration, test, CAT-B/CAT-C, R18-B/R20-B, B2/B3/B4 ou 143.C.

**STOP après C12. R20-A : PARTIEL. R20-B : NON AUTORISÉ. R18-B : NO-GO. B1 : BLOCKED. Multiprocessus persistant : NO-GO. 143.C : NON ENGAGÉ.**
