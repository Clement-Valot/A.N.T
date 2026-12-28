# 143.B-R20-A-C8 — Fiche de deux arbitrages documentaires ciblés

11 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT. AUCUNE EXÉCUTION. STOP AVANT R20-B.**

## 1. Objet, portée et verdicts

Préparer D8-01 sur E7-01/E7-02 et D8-02 sur E7-03, sans audit général, choix à la place de l’utilisateur ni application des options. **D8-01 : READY FOR USER ARBITRATION. D8-02 : READY FOR USER ARBITRATION. C8 : COMPLETE.** Les options ci-dessous sont évaluées, non présumées admissibles du seul fait qu’elles figurent au cahier C8.

READY signifie que le choix documentaire et ses réserves sont présentés de manière exploitable. Cela ne signifie ni contrat finalisé, ni autorisation, ni disponibilité constatée. Les informations nécessaires à une future sélection ou exécution sont distinguées des informations nécessaires pour préparer cet arbitrage.

C7 reste COMPLETE dans son périmètre. Q01 et Q05/Q06 restent PARTIEL jusqu’à décision et rédaction ultérieures. **E7-01, E7-02 et E7-03 restent ouverts.** A01–A10 NOT RUN inchangés ; aucun P02 PASS.

## 2. Sources et règles de lecture

Les six sources ont été lues par accès fichier dans l’ordre demandé :

1. [C7 — contrats, §4–7 et §11–14](CONTRATS-DOCUMENTAIRES-143B-R20A-C7.md:1) : constats, conditions de clôture et verdicts.
2. [C6 — §4, décisions LOCKED et réserves](REGISTRE-ARBITRAGES-143B-R20A-C6.md:34) : autorité sur les choix déjà validés.
3. [C5 — fiches Q01, Q05 et Q06](FICHE-ARBITRAGES-DOCUMENTAIRES-143B-R20A-C5.md:122) : motifs et limites des options de base ; mentions historiques EN ATTENTE supplantées par C6 pour ces choix.
4. [R20-A — A01/A02/A04 et Q01/Q05/Q06](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:79) : découpage actuel conservé ; §9 pour expurgation.
5. [R19 — §6, C00 et C01](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:78) : liste et chaîne sources ; autres blocs seulement pour les écarts déjà constatés en C7.
6. [C4 — §6–7, ambiguïtés et distinction décision/preuve](CONSOLIDATION-BLOCAGES-143B-R20A-C4.md:199) : dépendances et limites historiques.

C3 non rouvert : aucune ambiguïté historique supplémentaire pertinente à résoudre. R16/R17 et sources externes non utilisés. La demande C8 autorise cette fiche seulement ; C6 demeure prioritaire pour les décisions. Les jugements d’admissibilité et recommandations sont l’évaluation documentaire C8, pas des citations ni des décisions nouvelles acquises.

Références par fichier, section et ligne à base 1. Seul fichier autorisé à créer : docs/audits/FICHE-ARBITRAGES-143B-R20A-C8.md.

## 3. Invariants LOCKED et constat précis

- Q01-A : nouveau contrat fondé sur R19 C00 ; pas restauration de variante historique, fusion des listes ou ajout implicite.
- Q05-A/Q06-A : acquisition et restitution composées C01, AdministratorActive dans le même contrat ; aucune commande autonome inventée, aucun garde de création R17 transposé, aucun remplacement automatique A04.
- Q25-A : méthode toujours non documentée/non validée. T01-B, T06-B et T09-B : reports inchangés. Aucun choix de périmètre ne réduit implicitement P05 ou les obligations de politique.

[C6 Q01](REGISTRE-ARBITRAGES-143B-R20A-C6.md:60) demande de relier chaque consultation retenue à ses outils documentés et d’expliciter les limites. Cela ne fournit pas un usage futur de chaque nom de la liste. [C6 Q05/Q06](REGISTRE-ARBITRAGES-143B-R20A-C6.md:68) réserve expressément l’articulation avec A04 et la réconciliation des champs. Ces deux réserves permettent de préparer un arbitrage de portée sans revenir sur les bases adoptées.

|Écart C7|Constat conservé|Ce qu’une décision ne peut pas prouver|
|---|---|---|
|E7-01|Get-LocalUser est dans C00 ; usage futur explicite non établi dans les consultations R19 considérées.|Un nouvel usage, une consultation manquante ou la présence locale de l’outil.|
|E7-02|Les dix noms C00 ne couvrent pas tous les outils des autres consultations ; correspondance A04 incomplète.|Une couverture exhaustive, la disponibilité, les droits ou la validité d’une méthode.|
|E7-03|La chaîne composée est sourcée ; son unité de sélection A04 et la mention Q06 « Booléen seul » ne sont pas réconciliées.|Deux commandes autonomes, une preuve de droits par AdministratorActive ou un accord d’exécution.|

## 4. D8-01 — Portée Q01 : E7-01 et E7-02 ensemble

### Base commune intangible

[R19 C00 L93–98](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93) contient exactement : **whoami.exe, net.exe, Get-Service, Get-CimInstance, Invoke-CimMethod, Get-Acl, Get-ItemProperty, Get-LocalUser, Get-LocalGroup, Get-LocalGroupMember**. Restitutions : Name/Source et contexte PSVersion/Is64Bit. Aucun outil n’est retiré ou ajouté par C8. Get-Command vérifie la présence, pas l’exécution ; absence = BLOCKED sans installation dans C00.

C7 §4 relie neuf noms à des usages R19 ; Get-LocalUser demeure sans usage futur explicite. C7 E7-02 cite notamment Get-ScheduledTask, New-Object pour COM, Get-Item, la consultation des métadonnées de Microsoft.PowerShell.LocalAccounts\New-LocalUser et Get-FileHash hors liste C00. La mention de métadonnées n’autorise aucune création de compte. Les dépendances .NET/COM ne sont pas validées par cette liste. Il s’agit de lacunes déjà recensées, pas d’un nouvel inventaire technique.

[A04](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:82) exige une liste fermée indépendante, paramètres vérifiés, outils présents à confirmer par Q01 et preuve de sélection. Aucune des options ne rend cette exigence satisfaite par le seul choix d’une portée.

### Option A — Conserver tous les outils C00, usages établis/non établis distingués

|Point à arbitrer|Évaluation C8|
|---|---|
|Compatibilité Q01-A C6|Admissible sous réserves : conserve intégralement la base adoptée et explicite ses limites. Ne doit pas être présentée comme couverture générale de toutes consultations.|
|Compatibilité R19 C00|Directe pour la liste, ses deux restitutions et le STOP d’indisponibilité ; aucune modification de comportement source proposée.|
|Get-LocalUser|Reste dans le contrat de disponibilité ; mention explicite « usage futur non établi ». Aucun appel ni lien à P03/P04 fabriqué.|
|A04|La portée des dix noms devient claire ; E7-02 demeure à traiter consultation par consultation. A04 ne peut pas être déclaré finalisé sur cette seule base.|
|Outils futurs|Neuf liens C7 conservés ; outils hors C00 restent signalés comme non couverts par cette garde, sans insertion dans celle-ci.|
|Exclusions/réserves|Pas d’installation, fusion, réduction implicite de contrôle, nouvelle garde ou disponibilité affirmée. Aucun effet sur Q25/T06.|
|Avantage|Fidélité simple et visible à la totalité C00 ; aucune omission du dixième nom.|
|Inconvénient et risque de couverture|Ne sépare pas aussi nettement ce qui est nécessaire à la sélection future de ce qui figure dans C00 ; risque de lire « tous les noms C00 » comme « tous les besoins A04 ».|
|Informations manquantes|Sélection future, correspondance exhaustive de ses besoins et traitement documentaire des besoins hors C00. Usage Get-LocalUser : non documenté, et non exigé artificiellement comme fait à inventer.|
|Conditions de finalisation|Décision explicite acceptant le maintien d’un outil sans usage relié, rédaction traçable de cette limite ; pour E7-02, sélection et couverture sourcées suffisantes ou limites de portée explicitement acceptées sans perte cachée. Vérifier ensuite les critères C7 §11.|
|Recommandation motivée|Alternative admissible si l’utilisateur veut que Q01 garde explicitement tous les noms comme un ensemble unique de disponibilité. Insuffisante seule pour finaliser la correspondance A04.|

### Option B — Distinguer besoins des consultations et inventaire documentaire C00

|Point à arbitrer|Évaluation C8|
|---|---|
|Compatibilité Q01-A C6|Admissible seulement comme distinction documentaire de portée, avec C00 intégralement conservé comme base du contrat. Une liste opérationnelle réduite substituée à C00 ne serait pas couverte par cet arbitrage.|
|Compatibilité R19 C00|Liste, champs et STOP conservés ; la distinction besoins/inventaire décrit leur relation, elle ne réécrit pas C00.|
|Get-LocalUser|Conservé dans l’inventaire source et la base C00 ; usage futur non établi. Ne devient ni supprimé de la garde, ni requis pour une consultation inventée, ni dispensé implicitement du STOP source.|
|A04|Permet de distinguer couverture des consultations effectivement retenues et contenu de la source. La correspondance reste à compléter ; aucune sélection ni exclusion de consultation n’est décidée ici.|
|Outils futurs|Pour chaque consultation retenue, identifier les besoins déjà sourcés, leur couverture ou leur absence dans C00. Ceux hors liste ne sont pas ajoutés ; leur traitement reste à documenter séparément, sous autorisation future.|
|Exclusions/réserves|B ne signifie pas « exécuter seulement un sous-ensemble C00 ». Aucun nouveau comportement d’absence, aucune fusion, aucun outil ajouté, aucune obligation P05/P06/P07 supprimée.|
|Avantage|Sépare explicitement fidélité à la source et couverture des besoins ; permet d’assumer l’absence d’usage relié sans la masquer ni l’inventer.|
|Inconvénient et risque de couverture|Rédaction plus exigeante ; risque que « inventaire » soit interprété comme optionnel ou que seuls les besoins déjà couverts soient retenus pour afficher une complétude artificielle. Les réserves ci-dessus interdisent ces lectures.|
|Informations manquantes|Sélection future et matrice complète besoins/couverture/omissions ; méthode de garde complémentaire si requise : non documentée ici. Aucun usage nouveau Get-LocalUser disponible.|
|Conditions de finalisation|Décision acceptant exactement cette distinction sans réduction de C00 ; rédaction future avec liste intacte, statut d’usage explicite et matrice de couverture bornée. E7-02 ne se clôt pas tant que les besoins retenus et leur traitement restent incomplets.|
|Recommandation motivée|**B recommandée conditionnellement** à ces réserves : elle traite conjointement le nom sans usage et les besoins hors liste, sans changer la base LOCKED. Elle prépare la résolution, elle ne prouve pas encore la couverture.|

### Option C — Maintenir la portée non arbitrée

|Point à arbitrer|Évaluation C8|
|---|---|
|Compatibilité Q01-A C6|Admissible comme report de la portée résiduelle uniquement. Le choix de R19 C00 comme base reste LOCKED ; aucun retour au choix historique C5-B.|
|Compatibilité R19 C00|Source inchangée, aucune interprétation opérationnelle supplémentaire.|
|Get-LocalUser|Présence documentaire conservée ; usage futur toujours non documenté.|
|A04 et outils futurs|E7-01/E7-02 et correspondance incomplète maintenus ; aucune disponibilité supposée ou sélection réalisée.|
|Exclusions/réserves|Pas de contrat de remplacement ni recherche historique générale autorisée par ce report.|
|Avantage|Préserve les contraintes si l’utilisateur estime A/B incompatibles avec la portée qu’il entend conserver.|
|Inconvénient et risque de couverture|Aucun progrès de finalisation ; couverture inconnue conservée explicitement, sans perte introduite.|
|Informations manquantes|La précision de portée refusée ou jugée insuffisante, et les éléments de sélection/couverture manquants.|
|Conditions de finalisation|Un apport documentaire ou un arbitrage ultérieur reste nécessaire ; C n’est pas une condition suffisante de clôture.|
|Recommandation motivée|Solution de repli si les réserves A/B ne sont pas acceptées. Pas recommandée comme moyen de finaliser ; ne transforme pas le report en contradiction démontrée.|

### Décision exacte attendue D8-01

Choisir **A**, **B avec toutes ses réserves**, ou **C**. Formulation proposée pour B, à confirmer ou refuser par l’utilisateur : « Je conserve intégralement R19 C00 comme base Q01 et j’accepte de distinguer son inventaire documentaire des besoins sourcés des consultations futures. Get-LocalUser reste présent avec usage futur non établi. Aucun outil ni STOP source n’est supprimé, aucune primitive ajoutée. La sélection et la couverture A04 restent à documenter avant finalisation. »

Cette proposition n’est pas une décision enregistrée. **D8-01 : READY FOR USER ARBITRATION.** A et B sont admissibles sous les conditions décrites ; C est un report admissible. Les variantes qui retranchent Get-LocalUser, étendent C00 ou déclarent A04 couvert sont écartées comme contraires aux réserves C6.

## 5. D8-02 — Unité Q05/Q06 dans A04 : E7-03

### Base et obligations communes aux trois options

[R19 C01 L106–113](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106) documente acquisition WindowsIdentity, construction WindowsPrincipal à partir de cette identité, puis restitution composée de **Machine, Identity, SID, AdministratorActive**. Machine vient de Environment.MachineName ; Identity et SID de l’identité acquise ; AdministratorActive du test IsInRole du principal ainsi construit. Aucun champ ajouté, aucune projection autonome créée.

[R19 L117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:117) impose la concordance identité/machine et le contexte approprié ; SID/machine inattendus, Medium/deny-only dans une intervention administrative prévue ou lecture refusée = STOP, sans relance élevée automatique ni test d’écriture. [R19 L84–88](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:84) : erreur imprévue, interruption et décision ; erreurs publiées limitées au bloc/code ou HRESULT/type, sans objet brut. Expurgation et T09 demeurent nécessaires ; aucune collecte autorisée.

[A01/A02](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:79) restent inchangés : autorisation nominative et contexte à définir ; vérification opérateur incluant Q02–Q06, Q07 si nécessaire. Le noyau partagé ne remplace pas les autres observations P02. Appartenance administrative, jeton actif, accès effectifs aux objets et identité runtime restent distincts. AdministratorActive ne suffit pas à prouver des droits ; aucun P02 PASS.

### Option A — Une unité documentaire partagée, deux objectifs identifiables

|Point à arbitrer|Évaluation C8|
|---|---|
|Compatibilité Q05-A/Q06-A|Admissible sous décision explicite sur l’articulation A04, conformément à la réserve C6. Conserve le contrat partagé ; ne le remplace pas automatiquement.|
|Correspondance C01|Une chaîne source et une restitution composée ; Q05 identifie l’objectif identité, Q06 l’objectif indicateur actif dans cette même chaîne.|
|Découpage A04|Propose pour un lot ultérieur une unité bornée référencée par Q05 et Q06, avec deux objectifs traçables ; ne confond pas unité composée et bloc global R19. A04 actuel inchangé.|
|Champs de restitution|Les quatre champs source ensemble, avec expurgation ; « Booléen seul » devra être réconcilié explicitement dans la future rédaction. Pas de cinquième champ ou format autonome.|
|Dépendances d’acquisition|Identité puis principal puis restitution ; aucune sélection de Q06 détachée de cette chaîne.|
|STOP|Tous les STOP contextuels et règles d’erreur du socle ci-dessus conservés pour l’unité ; aucune reprise automatique ou garantie technique inventée.|
|A01/A02/P02|Future autorisation devra identifier l’unité bornée et les deux objectifs ; A02 conserve les autres contrôles ; P02 non validé. T01/T09 reportés.|
|Avantage|Représente directement la chaîne sourcée et réduit l’ambiguïté entre deux objectifs et deux appels autonomes.|
|Risques de duplication/consultation partielle|Faibles si l’unité commune est explicitement sélectionnée ; risque de présenter tout C01 ou R19 comme autorisé, ou de perdre la traçabilité distincte Q05/Q06. L’unité doit être bornée au noyau et aux préconditions référencées.|
|Modifications futures nécessaires|Dans un lot autorisé : consigner la décision, expliciter dans A04 et les lignes Q les deux objectifs et l’unité commune, réconcilier champs/STOP/préconditions ; tracer l’écart avec les anciennes cellules. Aucun de ces fichiers modifié en C8.|
|Conditions de finalisation|Décision explicite puis rédaction cohérente des références, unité, champs, dépendances, exclusions et STOP ; contrôle des critères C7. Aucune mesure Windows exigée pour cette seule finalisation.|
|Recommandation motivée|**A recommandée conditionnellement** : correspond le plus directement à C01 et au choix partagé LOCKED, tout en rendant explicite l’ajustement A04 que C6 n’a pas décidé.|

### Option B — Deux unités de sélection distinctes référant au même contrat composé

|Point à arbitrer|Évaluation C8|
|---|---|
|Compatibilité Q05-A/Q06-A|Possible seulement si les deux unités conservent intégralement le contrat commun et ses dépendances ; non démontrée pour deux unités réellement sélectionnables séparément. Une séparation en commandes autonomes serait contraire à C6.|
|Correspondance C01|Le contrat commun est sourcé ; le protocole de deux sélections distinctes, de leur acquisition et de leur restitution n’est pas documenté dans C01. Deux étiquettes ne constituent pas deux consultations indépendantes prouvées.|
|Découpage A04|Conserve visuellement deux entrées, mais leur indépendance opérationnelle reste à établir. Une sélection nécessairement groupée revient à A, pas à une preuve de B.|
|Champs de restitution|Les quatre champs demeurent ceux du contrat ; aucun fondement pour ne produire que le booléen lors de Q06 ou une projection autonome Q05.|
|Dépendances d’acquisition|Chaque sélection ne peut omettre identité/principal. Réacquisition, partage d’un résultat et conditions de validité entre deux sélections : non documentés ; aucune règle inventée.|
|STOP|Socle R19 applicable ; articulation des erreurs/STOP entre les deux unités : non documentée au-delà du contrat source. Aucun saut silencieux ou continuation supposée.|
|A01/A02/P02|Périmètre d’une autorisation portant sur une seule des deux unités ambigu tant que B n’est pas défini ; A01/A02 NOT RUN et P02 non validé.|
|Avantage hypothétique|Préserve deux entrées de sélection visibles et le référencement au même contrat. Ce bénéfice ne prouve pas la cohérence de leur sélection séparée.|
|Risques de duplication/consultation partielle|Double acquisition ou double comptage d’une même preuve ; restitution partielle ; dépendance implicite à un objet antérieur ; résultats de contextes différents assimilés. Ce sont des risques documentaires, pas des comportements Windows observés.|
|Modifications futures nécessaires|Documenter d’abord une sémantique de sélection suffisamment sourcée, acquisition/restitution et lien des STOP ; ensuite seulement envisager une rédaction A04/Q sous autorisation. Aucune syntaxe nouvelle ni recherche externe ici.|
|Conditions de finalisation|Source et cohérence suffisantes pour deux unités distinctes, décision explicite puis rédaction. Conditions non remplies dans les sources présentes ; choisir le nom B ne les fournit pas.|
|Recommandation motivée|**B non retenue comme solution finalisable en l’état.** Si deux unités distinctes sont impératives, maintenir E7-03 ouvert et demander l’apport documentaire nécessaire dans un lot ultérieur ; ne pas prétendre B validée.|

### Option C — Maintenir E7-03 ouvert

|Point à arbitrer|Évaluation C8|
|---|---|
|Compatibilité Q05-A/Q06-A|Admissible comme report de l’articulation A04 ; le contrat partagé adopté reste LOCKED.|
|Correspondance C01|Chaîne et champs conservés comme base ; aucune autre formulation substituée.|
|Découpage A04|Aucun changement ; contradiction de forme entre restitution composée et ancienne cellule « Booléen seul » reste signalée.|
|Champs et acquisition|Quatre champs source et chaîne identité/principal conservés ; pas de commande autonome inventée.|
|STOP|Règles contextuelles et erreurs du socle maintenues ; aucune exécution ni gestion de découpage ajoutée.|
|A01/A02/P02|Inchangés, aucune nomination ou autorisation, aucun PASS.|
|Avantage|Préserve les limites si A n’est pas accepté ou si une exigence de deux sélections distinctes subsiste sans source suffisante.|
|Risques de duplication/consultation partielle|Aucun nouveau découpage appliqué ; les ambiguïtés demeurent et interdisent de présenter une sélection prête.|
|Modifications futures nécessaires|Préciser l’exigence qui empêche A, obtenir l’apport utile à B ou reconsidérer l’articulation dans un lot documentaire autorisé.|
|Conditions de finalisation|Une décision et une rédaction cohérente ultérieures restent nécessaires ; C ne clôt pas E7-03.|
|Recommandation motivée|Repli admissible si A est refusé. Le défaut de preuve pour B ne rend pas A contradictoire ; il ne justifie pas un BLOCKED global de préparation.|

### Décision exacte attendue D8-02

Choisir **A avec ses réserves**, ou **C** si cette articulation n’est pas acceptée. Une préférence pour B peut être exprimée comme demande de documentation complémentaire, pas comme validation d’une solution déjà suffisamment sourcée.

Formulation proposée pour A : « J’accepte que la future rédaction A04 traite Q05/Q06 comme une unité documentaire composée bornée, conservant les deux objectifs et IDs identifiables, la chaîne d’acquisition C01 et ses quatre champs. Ce choix ne permet ni commande autonome, ni bloc global, ni exécution ; les sources devront être réconciliées dans un lot ultérieur expressément autorisé. »

**Décision non prise. D8-02 : READY FOR USER ARBITRATION.** A est admissible sous réserves ; C est un report admissible ; B demeure insuffisamment sourcée pour finalisation.

## 6. Matrice synthétique de décision

|ID / écarts|Options admissibles|Options écartées et justification|Recommandation et réserves|Décision exacte attendue|Rédaction ultérieure nécessaire|Preuves futures distinctes|
|---|---|---|---|---|---|---|
|D8-01 / E7-01, E7-02|A ou B sous réserves ; C comme report|Suppression d’un nom, extension/fusion C00, usage Get-LocalUser fabriqué ou couverture A04 proclamée : contraires à C6 et aux sources|B : distinguer inventaire et besoins sans réduire la base ni ses STOP ; aucune couverture acquise|A/B/C ; pour B accepter explicitement liste intacte, usage non établi et couverture restante|Décision traçable, portée Q01, matrice consultations/outils/omissions ; traitement séparé des besoins hors C00 à documenter, sans nouvelle garde implicite|Présence réelle, contexte, fournisseurs/accès et couverture réelle après autorisation ; aucune installation|
|D8-02 / E7-03|A sous réserves ; C comme report|B non retenue en l’état : sémantique de deux sélections indépendantes insuffisamment sourcée ; séparation autonome contraire au contrat partagé|A : unité commune bornée, deux objectifs/IDs, quatre champs et dépendances conservés ; pas de bloc global|Accepter A avec ses réserves ou C ; préférence B = besoin documentaire supplémentaire|Décision puis articulation A04/Q05/Q06, réconciliation des sorties et STOP dans un autre lot autorisé|Identité/machine/SID, jeton/intégrité, droits effectifs par objet, preuves expurgées ; aucun P02 PASS par décision|

Aucune contradiction avec C6 n’empêche cette préparation. Les interprétations incompatibles ont été explicitement écartées : base C00 altérée, contrat partagé défait, remplacement automatique A04, booléen isolé ou disponibilité déduite. Les recommandations ne révisent pas C6 ; elles portent sur ses réserves encore ouvertes.

## 7. Décision, rédaction et preuve : trois étapes distinctes

1. **Décision utilisateur à venir** : ID/option, portée et réserves explicitement acceptées, auteur et date de confirmation à consigner lors d’un lot autorisé. Aucune acceptation déduite du silence ou de la création C8.
2. **Rédaction ultérieure** : appliquer seulement l’arbitrage confirmé, dans les fichiers alors autorisés ; vérifier les critères C7 et les références. Un choix de portée peut traiter E7-01 sans produire un usage absent, mais uniquement en assumant et documentant cette limite. E7-02 nécessite encore une correspondance suffisante. E7-03 nécessite la réconciliation textuelle de l’unité et des sorties. Aucun écart fermé ici.
3. **Preuves futures** : disponibilité effective, identité/jeton et droits réels, collecte protégée. Elles exigent nomination, chaîne de preuves et autorisation distinctes ; leur absence ne rend pas par elle-même le schéma documentaire impossible à finaliser. Elles ne sont jamais produites par une décision.

T01/T06/T09 restent reportés ; Q25 demeure ouverte et techniquement non validée. Aucune réduction de P05 ni modification des catégories CAT-A/B/C. Le présent document n’est pas une destination approuvée de collecte Windows.

## 8. Contrôle documentaire, fichiers et STOP

Les six sources ont été comparées à leur texte d’ouverture avant création ; elles sont inchangées. Relecture du fichier C8 créé : contenu conforme au texte préparé, deux arbitrages et six options présents, références aux sources conservées. Aucun résultat Windows, identité locale, SID réel nouveau, secret ou commande autonome inventé. Aucun fichier existant modifié.

**Seul fichier créé : docs/audits/FICHE-ARBITRAGES-143B-R20A-C8.md.** Aucun autre fichier créé ou modifié. Opérations limitées aux lectures documentaires, comparaisons de texte en mémoire et création de ce Markdown. Aucune commande Windows, aucun processus de commande système lancé, aucune élévation, modification système, compte/coffre/ACL, credential, PostgreSQL, MAIN/TEST, code/configuration, opération CAT-B/CAT-C, R18-B/R20-B ou 143.C.

**C8 : COMPLETE. D8-01 et D8-02 : READY FOR USER ARBITRATION.** C7 COMPLETE conservé ; Q01 et Q05/Q06 PARTIEL ; E7-01/E7-02/E7-03 ouverts. STOP après cette fiche et son rapport ; aucune application automatique des recommandations.

**R20-A : PARTIEL. R20-B : NON AUTORISÉ. R18-B : NO-GO. B1 : BLOCKED. Multiprocessus persistant : NO-GO.**
