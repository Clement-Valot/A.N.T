# 143.B-R20-A-C4 — Consolidation des blocages documentaires et futurs

11 novembre 2026 — Europe/Paris. **AUDIT DOCUMENTAIRE UNIQUEMENT — STOP AVANT R20-B.**

## 1. Synthèse exécutive

**C4 : PARTIEL. R20-A : PARTIEL.** Les quatre identifiants correspondent aux sources. **0 formulation résolue, 4 ouvertes** : Q01/Q05/Q06 conservent leur ambiguïté E5, classée D6 en C4 ; Q25 conserve sa lacune E4, classée D3. Une meilleure description de l'objectif ne rétablit pas une commande retirée et ne suffit pas à clôturer la formulation.

Q25 concerne une consultation autonome et bornée d'un dossier de tâches dans le découpage R20-A, pas une seconde preuve statistiquement ou techniquement indépendante. R19 documente un parcours COM récursif et une alternative ScheduledTasks ; aucune méthode autonome Q25 suffisamment définie n'est retrouvée. Cette distinction est clarifiée, mais la lacune reste ouverte.

Le registre compte **16 unités ouvertes : 4 formulations et 12 blocages transversaux**, avec une catégorie principale exclusive par unité : **CAT-A 7, CAT-B 5, CAT-C 4**. Les dépendances secondaires sont explicitées et ne s'ajoutent pas au décompte. Les quatre formulations sont CAT-A en première étape ; leur utilisation éventuelle demanderait ensuite des preuves CAT-B.

R18-B NO-GO ; R20-B NON AUTORISÉ ; B1 BLOCKED ; multiprocessus persistant NO-GO ; 143.C non engagé. Aucun N3 nouveau et aucun résultat technique requalifié.

## 2. Autorisation C4

Le cahier C4 autorise les lectures/comparaisons Markdown, les clarifications justifiées, la mise à jour ciblée de R20-A et la création de ce rapport. Les décisions LOCKED sont conservées. Les cinq autres rapports obligatoires, y compris C3, restent historiques et inchangés.

Aucune commande Windows de consultation ou de modification, aucun test PowerShell/CMD des formulations, aucune élévation ni intervention système. La lecture initiale de la pièce jointe a utilisé uniquement Get-Content pour accéder au cahier ; après cette lecture, accès documentaire par fichiers et traitements de texte en mémoire, sans appel de commande système. Les citations ci-dessous ne sont jamais exécutées.

Aucune contradiction critique LOCKED nouvelle constatée. Les divergences de portée entre un bloc R19 et une ligne autonome R20-A sont maintenues comme ambiguïtés/lacunes, sans arbitrage implicite. Le statut D6 d'une ligne ne constitue pas à lui seul une contradiction critique imposant BLOCKED au dossier entier.

## 3. Sources consultées

Les six documents ont été lus intégralement, par portions lorsque l'affichage initial était tronqué. Tous sont accessibles. Références de ligne à base 1 sur l'état ouvert en C4 ; les quatre lignes Q ne changent pas de numéro après les ajouts effectués après la matrice.

|Source|Étendue lue et passages déterminants|
|---|---|
|[PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md)|Document intégral, 372 lignes de contenu ; §5–7, §8, §12–16 : exigences, exclusions et verdict|
|[AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md)|Document intégral, 615 lignes de contenu ; §4–7, §9–13 : inventaire, E4/E5 et niveaux de preuve|
|[PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md)|Document intégral, 368 lignes de contenu ; §6–7 C00/C01/C03, §8–13 : primitives, dépendances, droits et STOP|
|[EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md)|Document intégral, 198 lignes de contenu ; §4–6 : mesures historiques ; §8–10 : blocages|
|[PREFLIGHT-CREATION-COMPTE-143B-R17.md](PREFLIGHT-CREATION-COMPTE-143B-R17.md)|Document intégral, 265 lignes de contenu ; §5 C01/C02/C04, §7–11 : méthodes, tests et autorisations|
|[PLAN-COMPTE-MAINTENANCE-143B-R16.md](PLAN-COMPTE-MAINTENANCE-143B-R16.md)|Document intégral, 367 lignes de contenu ; §6–8, §10–12 : frontières, listes de primitives, tests et paliers|

R15–R11 non rouverts : aucune preuve historique supplémentaire nécessaire pour les quatre formulations n'a été identifiée. Les constats antérieurs repris par R16/R17/R19 restent attribués à ces sources et ne sont pas réattestés. Aucune source extérieure, aucun historique Git ni variante perdue reconstruite. La perte de syntaxe décrite en C3 ne peut pas être réparée par les seuls documents disponibles ici.

## 4. Inventaire exact Q01/Q05/Q06/Q25

Les lignes suivantes sont extraites sans paraphrase de R20-A §7. Le texte de remplacement est identique dans les quatre champs ; les IDs et le contexte distinguent quatre entrées, non quatre syntaxes connues. État initial : 18 occurrences globales du marqueur dans R20-A, dont 4 cellules Q ; les autres occurrences narratives ne sont pas de nouvelles formulations ciblées.

### Q01

Source : [R20-A §7 L102](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:102) ; regroupement C1 historique, **catégorie réelle C3 — lacune documentaire, exclue de R20-B**.

```text
|Q01|A04|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|O0|lecture métadonnées outils|Audit/chargement de module possible ; aucune installation|Chemins/profils éventuels exclus par projection|Name/Source seulement|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
```

### Q05

Source : [R20-A §7 L106](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:106) ; regroupement C1 historique, **catégorie réelle C3 — lacune documentaire, exclue de R20-B**.

```text
|Q05|P02|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|O0|propre identité|Objet mémoire, pas logon|Nom personnel|Projection limitée, pas objet jeton brut|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
```

### Q06

Source : [R20-A §7 L107](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:107) ; regroupement C1 historique, **catégorie réelle C3 — lacune documentaire, exclue de R20-B**.

```text
|Q06|P02|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|O0|propre jeton|Aucune mutation|Booléen|Booléen seul|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
```

### Q25

Source : [R20-A §7 L135](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:135) ; regroupement C2 historique, **catégorie réelle C3 — lacune documentaire, exclue de R20-B**.

```text
|Q25|P05 alternative|**À DOCUMENTER** — formulation indépendante absente à l’identique de R19|C3 — lacune documentaire, exclue de R20-B|Oa|droit lecture dossier|Audit seulement|Chemin de dossier|Chemin utile|PARTIEL : formulation source et préconditions à préciser|STOP avant exécution ; aucune syntaxe de remplacement inventée|NON AUTORISÉE / NON EXÉCUTÉE|
```


|ID|Contrôle effectivement inscrit|Classification d'audit C3 et justification|Référence existante|Information manquante / conséquence|
|---|---|---|---|---|
|Q01|A04 ; aucun P unique inscrit, transversal P02/P05–P10|E5 : plusieurs listes candidates ; syntaxe retirée inconnue|[C3 §5, justification C3-01](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md:276) ; R19 C00 L90–98|Liste exacte, portée et chaîne de disponibilité à fixer ; A04 non finalisé|
|Q05|P02|E5 : affectation et projection composée connues, variante autonome non conservée|[C3 §5, justification C3-02](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md:289) ; R19 C01 L100–117|Champs exacts et dépendances de la lecture d'identité ; chaîne P02 non finalisée|
|Q06|P02|E5 : test IsInRole connu, expression autonome et contrat de restitution inconnus|[C3 §5, justification C3-03](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md:304) ; R19 C01 L106–117|Booléen autonome ou contrôle intégré, objets préalables ; P02 non finalisé|
|Q25|P05 alternative|E4 : méthode autonome par dossier non définie|[C3 §5, justification C3-12](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md:421) ; R19 C03 L164–185|Objet dossier, portée, erreurs et indépendance du parcours global ; P05 non finalisé|

La cellule initiale ne cite pas une ligne R19 : elle affirme seulement l'absence à l'identique. Les références précises ci-dessus proviennent de C3. Q25 est la seule E4 parmi ces quatre, mais **pas la seule lacune du dossier** : politiques P06/P07, chaînes Q22/Q29 et conditions de collecte restent ouvertes ([C3 §9](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md:536)).

## 5. Analyse individuelle

### Q01 — garde de disponibilité

|Question|Réponse étayée|
|---|---|
|A — Objectif|Établir la disponibilité des primitives sélectionnées pour A04 ; Name/Source seulement dans la ligne Q01. R20-A L82 et L102.|
|B — Nature|Emplacement de commande actuellement remplacé par un marqueur ; objectif de vérification, pas commande exécutable.|
|C — Manque|Liste exacte visée par la variante et préconditions de la garde ; absence de preuve de son identité.|
|D — Sources|R19 C00 L93–98 ; R17 C01 L68–71 ; R16 C01 L145–149.|
|E — Équivalence|Objectif commun documenté ; listes différentes, aucune identité textuelle ou opérationnelle complète démontrée avec la variante perdue.|
|F — Commande exacte nécessaire|Oui pour A04 exécutable ; une consigne de disponibilité ne clôt pas ce contrat.|
|G — Syntaxe documentée|Oui pour les listes sources ; non pour une Q01 autonome finalisée et prouvée identique.|
|H — Élévation|R19 L98 indique absence de besoin admin intrinsèque pour la garde ; ne prouve ni présence des outils ni accès fournisseurs.|
|I — Preuve Windows|Oui après finalisation, dans le contexte réellement autorisé ; R18-A L55–57 ne couvre pas toute la liste R19 ni une future session.|
|J — Statut|D6 principal, CAT-A ; D5 si adoption d'une portée nouvelle nécessaire, D3 pour finalisation, D4/CAT-B pour disponibilité future ; ouverte.|

Extraits exacts, cités séparément :

[R19 C00 L93–94](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93) :

```text
Get-Command whoami.exe,net.exe,Get-Service,Get-CimInstance,Invoke-CimMethod,Get-Acl,Get-ItemProperty,Get-LocalUser,Get-LocalGroup,Get-LocalGroupMember -ErrorAction Stop |
  Select-Object Name,Source
```

[R17 C01 L68–69](PREFLIGHT-CREATION-COMPTE-143B-R17.md:68) :

```text
Get-Command Get-LocalUser,Get-LocalGroup,Get-LocalGroupMember,New-LocalUser -ErrorAction Stop |
  Select-Object Name,Source
```

[R16 C01 L145–146](PLAN-COMPTE-MAINTENANCE-143B-R16.md:145) :

```text
Get-Command Get-LocalUser,New-LocalUser,Get-LocalGroupMember -ErrorAction Stop |
  Select-Object Name,Source
```

Interprétations : garde étendue R19, garde LocalAccounts R17 ou liste plus courte R16. Le contexte A04 favorise le sujet disponibilité mais ne démontre aucune liste originale. Aucun choix implicite. Une source retrouvée ou une décision explicite de portée permettrait d'avancer ; une mesure Windows ne retrouverait pas le texte perdu.

### Q05 — identité de l'opérateur

|Question|Réponse étayée|
|---|---|
|A — Objectif|Lire l'identité et le SID du processus opérateur ; C3-02 et R19 C01 L106–111.|
|B — Nature|Méthode de vérification attendue dans un champ de commande, actuellement non exécutable.|
|C — Manque|Variante autonome, champs retenus et initialisation exacte ; ni l'acteur nominatif ni sa session ne sont désignés.|
|D — Sources|R19 C01 L103–117 ; R17 C02 L77–86 ; R18-A §4 L35–49.|
|E — Équivalence|R19 documente acquisition puis restitution composée ; R17 utilise l'identité pour un garde. Objectif proche ne prouve pas même sortie.|
|F — Commande exacte nécessaire|Oui pour restaurer Q05 comme consultation ; une description suffit seulement à tracer l'objectif.|
|G — Syntaxe documentée|Oui dans les blocs sources ; pas de preuve de la variante indépendante Q05.|
|H — Élévation|Lecture du jeton courant, O/Oa selon autorisation R19 L117 ; l'élévation n'est pas déduite de cette lecture.|
|I — Preuve Windows|Oui, SID/machine/acteur effectifs après désignation. Les mesures de gauth R18-A ne désignent pas le futur opérateur ni les workers.|
|J — Statut|D6/CAT-A ; D5 pour arbitrage de portée si nécessaire et choix humain d'opérateur ; D4/CAT-B pour identité effective. Ouverte.|

[R19 C01 L106–113](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:106) :

```text
$antR20Identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$antR20Principal = [Security.Principal.WindowsPrincipal]::new($antR20Identity)
[pscustomobject]@{
  Machine=[Environment]::MachineName
  Identity=$antR20Identity.Name
  SID=$antR20Identity.User.Value
  AdministratorActive=$antR20Principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}
```

Interprétations restant distinctes : acquisition d'un objet identité ; restitution limitée nom/SID ; restitution composée avec machine et état administrateur. Le champ « propre identité » ne sélectionne pas à lui seul l'une de ces expressions. La source démontre le sujet, non l'identité syntaxique ni une sélection de champs approuvée. Q02 existe déjà, mais sa présence n'autorise pas à déclarer Q05 redondante et supprimable.

### Q06 — appartenance administrative active

|Question|Réponse étayée|
|---|---|
|A — Objectif|Obtenir l'indicateur d'appartenance Administrators active du jeton courant ; distinct de l'appartenance SAM et des droits sur objets.|
|B — Nature|Vérification produisant un booléen attendu, liée à une condition de sécurité P02 ; aucune commande actuelle.|
|C — Manque|Expression autonome, dépendance à l'identité/principal et traitement du résultat ; le contrat « Booléen seul » n'est pas celui du bloc composé entier.|
|D — Sources|R19 C01 L107–117 ; R17 C02 L80–86 ; R18-A L41–49.|
|E — Équivalence|Même test de rôle dans les sources ; R19 restitue un champ, R17 interrompt sur résultat négatif. Ces contrats ne sont pas identiques.|
|F — Commande exacte nécessaire|Oui pour exécuter la ligne Q06 ; une condition rédigée ne démontre pas sa syntaxe autonome.|
|G — Syntaxe documentée|IsInRole et initialisation figurent dans les sources ; aucune variante Q06 d'origine prouvée.|
|H — Élévation|Lire le propre jeton ne crée aucune élévation ; le contexte administratif futur doit être séparément autorisé et constaté.|
|I — Preuve Windows|Oui pour l'état réel, l'intégrité et les droits objets. IsInRole seul ne prouve ni les droits de toutes ressources ni l'isolation runtime.|
|J — Statut|D6/CAT-A ; D5 si arbitrage du contrat de sortie ; D4/CAT-B pour le jeton réel. Ouverte.|

[R17 C02 L80–85](PREFLIGHT-CREATION-COMPTE-143B-R17.md:80) :

```text
$antOperatorIdentity = [Security.Principal.WindowsIdentity]::GetCurrent()
$antOperatorPrincipal = [Security.Principal.WindowsPrincipal]::new($antOperatorIdentity)
if (-not $antOperatorPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'STOP_CONTEXTE_CREATION_NON_AUTORISE_OU_INSUFFISANT'
}
```
```

L'interprétation « appartenance administrative locale » peut être écartée comme équivalent suffisant : R18-A L41–45 constate précisément membership et jeton filtré simultanés. Restent le booléen autonome attendu et les contrôles intégrés sources ; aucun n'est adopté comme restauration de Q06.

### Q25 — dossier de tâches

|Question|Réponse étayée|
|---|---|
|A — Objectif|Obtenir un dossier approuvé dans le parcours P05 alternatif, pour préparer couverture des sous-dossiers et principaux des tâches Q26/Q27.|
|B — Nature|Méthode de consultation manquante, non une simple condition de sécurité.|
|C — Manque|Procédure autonome bornée, objet d'entrée/sortie, dossier autorisé, dépendances au client connecté, erreurs, droits et effets.|
|D — Sources|R19 C03 L155–185 ; C3-12 L421–431 ; R20-A L133–143 et A04 L82.|
|E — Équivalence|GetFolder racine intégré à une fonction récursive n'est pas la méthode autonome attendue. ScheduledTasks n'est pas une preuve d'indépendance ni un substitut de Q25.|
|F — Commande exacte nécessaire|Oui avant de proposer cette ligne à l'exécution ; actuellement méthode insuffisante.|
|G — Syntaxe documentée|Un appel racine source existe, sans contrat autonome Q25 complet. Aucune extraction ou substitution de chemin inventée.|
|H — Élévation|R19 L185 prévoit O avec droits, Oa seulement si autorisé et nécessaire ; l'étiquette Oa de Q25 ne prouve pas ce besoin.|
|I — Preuve Windows|Oui, ultérieurement pour disponibilité COM, accès au dossier et couverture ; aucune lecture future ne remplace la définition préalable manquante.|
|J — Statut|D3/CAT-A principal ; D4/CAT-B pour validation future, D5 pour approbation du périmètre d'exécution. E4 et marqueur conservés.|

## 6. Classification D1–D6 et matrice de décision

D1 = référence existante suffisante ; D2 = clarification descriptive suffisante ; D3 = documentation technique à compléter ; D4 = observation Windows future ; D5 = décision utilisateur ; D6 = ambiguïté ou contradiction bloquante. Ici D6 qualifie l'ambiguïté de formulation, sans contradiction LOCKED démontrée.

|ID|Classification C3|Résolution C4 principale|Preuve|Action suivante et autorisation C4|Statut / catégories|
|---|---|---|---|---|---|
|Q01|E5, catégorie C3|D6|R19 L93–98, R17 L68–71, R16 L145–149 : listes différentes|Fournir trace de la variante ou décision de portée, puis finaliser la garde. Comparaison permise ; choix utilisateur non pris ici|OUVERTE ; CAT-A, puis CAT-B/D4|
|Q05|E5, catégorie C3|D6|R19 L106–117 : acquisition et sortie composée ; C3 L289|Fixer acquisition/projection et preuve de correspondance ; D5 si nouveau contrat. Référencement permis, substitution non justifiée interdite|OUVERTE ; CAT-A, puis CAT-B/D4|
|Q06|E5, catégorie C3|D6|R19 L107–117 ; R17 L80–86 : sortie et arrêt différents|Fixer booléen/traitement et dépendances, sur source ou arbitrage D5. Aucun choix implicite en C4|OUVERTE ; CAT-A, puis CAT-B/D4|
|Q25|E4, catégorie C3|D3|R19 L180–185 ; C3 L421 : parcours global seul|Documenter le contrat autonome et ses preuves techniques ; C4 autorise le constat et les exigences, pas une syntaxe inventée ni des essais|OUVERTE ; CAT-A, puis CAT-B/D4|

Répartition principale D1/D2/D3/D4/D5/D6 = **0/0/1/0/0/3**. Des clarifications partielles sont établies, mais aucune formulation entière ne satisfait D1/D2. D4 et D5 sont des dépendances secondaires, pas des résolutions réalisées. N1 confirmé sur les sources citées ; aucun N2 nouveau pour les variantes autonomes, aucun N3.

## 7. Traitement des ambiguïtés

Clarifications acquises : Q01 porte sur les outils et non un test de création ; Q05 porte sur l'opérateur et non le runtime ; Q06 vise le rôle actif du jeton et non la seule liste SAM ; Q25 doit être bornée dans le découpage R20-A et ne réclame pas implicitement une seconde technologie de corroboration.

Ambiguïtés maintenues : liste Q01, contrat acquisition/restitution Q05, contrat booléen/arrêt Q06. Les sources permettent de proposer des candidats, pas de choisir à la place de l'utilisateur une nouvelle portée présentée comme l'original. Pour avancer, une trace documentaire précise ou une décision explicitant l'adoption d'un contrat nouveau est nécessaire. Répéter la lecture des mêmes sources sans cet apport ne les résoudra pas. Aucun arbitrage n'est demandé comme préalable à la production de cet audit ; les décisions à prendre sont consignées pour le lot suivant.

## 8. Analyse de la méthode indépendante Q25

[R19 C03 L180](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:180) contient exactement :

```text
Read-AntR20TaskFolder -Folder $antR20Scheduler.GetFolder('\')
```

Ce texte dépend du client créé/ connecté L162–163 et de la fonction L164–179, qui parcourt tâches puis sous-dossiers. La racine sert d'entrée au parcours ; ce n'est ni une consultation autonome de dossier approuvé ni une preuve issue d'une autre source. R19 L155–156 propose ScheduledTasks et L159–185 COM comme alternatives consultatives ; leur existence ne démontre ni indépendance des données ni égalité de couverture. R17 C04 L107–113 ne fournit pas davantage de méthode autonome par dossier ; R16 ne la définit pas.

L'exigence d'indépendance opérationnelle découle de A04 ([R20-A L82](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:82)) et de la décomposition Q23–Q27 ([R20-A L143](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:143)) : sélectionner des consultations bornées, avec préconditions explicites, sans script global. Elle ne signifie pas absence de toute dépendance : Q25 suppose nécessairement un contexte et les objets préalables documentés. Aucune exigence source de deux mesures indépendantes de corroboration n'est retrouvée.

**Lacune D3 conservée.** Une future méthode devra documenter : dossier exact approuvé et exclusion de toute cible distante ; acquisition/validité de l'objet dossier ; dépendance au client local connecté ; distinction accès au dossier, énumération de ses enfants et lecture des principaux ; limites de récursion/couverture ; sorties minimales non secrètes ; codes d'erreur et absence de saut silencieux ; droits de lecture requis et justification éventuelle de Oa ; effets COM et arrêt si démarrage de service nécessaire ; interdiction de XML/Actions/Arguments, credentials, création et lancement de tâche.

La validation future devra établir que la syntaxe retenue est sourcée et revue, puis constater dans un lot autorisé le contexte réel, l'accès, les erreurs et la couverture. Refus, objet absent, cible non approuvée, effets non maîtrisés ou risque de divulgation = STOP/BLOCKED selon la portée. Cette fiche d'exigences n'est pas une méthode inventée ni une validation. Un changement de variable ou de chemin du même appel source ne fournit pas une méthode indépendante. **À DOCUMENTER ; R20-A PARTIEL.**

## 9. Matrice des blocages transversaux

Les T01–T12 ci-dessous sont les **blocages C4**, pas les tests T01–T12 de R16/R17. Les deux tables partagent les mêmes IDs et constituent une seule matrice. « Démontré » désigne une preuve documentaire ou une mesure historique explicitement datée, jamais une mesure C4.

|ID / description|Source précise|État démontré|Information manquante|Résolution documentaire possible|
|---|---|---|---|---|
|T01 — opérateur administrateur futur|[R20-A §5 L54–71](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:54) ; [R19 §6 L78–84](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:78)|Rôle O/Oa défini, aucune nomination future|Personne, SID, machine, responsabilité et fenêtre approuvés|Désignation et accord explicites ; gauth non présumé. CAT-A encore incomplet faute de décision|
|T02 — élévation effective|[R18-A §4 L33–49](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:33) ; [R19 C01 L100–117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:100)|R18-A : Medium, deny-only, IsInRole=false|Jeton de la session future réellement approuvée|Protocole du jeton déjà décrit ; Q05/Q06 restent à finaliser. Une réécriture ne fournit pas le résultat|
|T03 — droits par consultation|[R19 matrice L273–285](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:273) ; [R20-A A03–A06 L81–84](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:81)|Droits génériques décrits ; aucune ligne C2 prête établie|Association acteur/objet/commande, nécessité d'élévation, droits effectivement accordés|Finaliser sélection, cibles, chaînes Q22/Q29 et consignes E3 avant usage ; pas promotion C1/C2 automatique|
|T04 — services et dépendances|[R18-A P05 L73–79](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:73) ; [R19 C02 L119–148](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:119)|291 visibles historiquement, identités CIM refusées ; filtre non exhaustif|Couverture, comptes/SID, dépendances et indépendance MAIN/TEST|Protocole R19 existant ; borner périmètre et restitution. Une absence de résultat ne prouve pas absence de service|
|T05 — tâches et dossiers|[R18-A L79](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:79) ; [R19 C03 L150–185](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:150)|Refus ScheduledTasks historique ; COM proposé, non testé|Couverture y compris cachés/inaccessibles, identités ; méthode autonome Q25|Q25 D3 à compléter ; ne pas remplacer une preuve d'accès par la simple présence du parcours R19|
|T06 — politiques locales pertinentes|[R19 C05 L214–233](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:214) ; [R18-A P06/P07 L81–103](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:81)|Net accounts partiel ; Home observé ; droits Allow/Deny et complexité inconnus|Source effective disponible/approuvée, filtres et politiques complètes|Identifier un moyen existant et une attestation traçable ; source non désignée. CAT-A incomplet, puis CAT-B ; pas collecteur improvisé|
|T07 — droits effectifs des ressources|[R19 C06 L235–250](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:235) ; [R18-A P08 L105–119](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:105)|Parent lu historiquement ; analyse déclarative bornée ; coffre absent alors|DACL/owner, groupes et privilèges du vrai jeton sur objets approuvés|Analyse parent/enfant et limites déjà précisées ; ne pas assimiler ACL déclarée à test effectif|
|T08 — protection des credentials|[R19 C07 L252–256](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:252) ; [R17 §7 L179–183](PREFLIGHT-CREATION-COMPTE-143B-R17.md:179) ; [R16 §6 L98–111](PLAN-COMPTE-MAINTENANCE-143B-R16.md:98)|Méthode sans valeur littérale ; séparation effective non démontrée|Canal humain, stockage, code protégé, frontière runtime et pouvoirs indirects|Attestations et conception possibles sans ouvrir de secret ; frontière effective exige lots futurs, pas simplement une meilleure phrase|
|T09 — collecte, expurgation et preuves|[R20-A §9 L254–264](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:254) ; [R19 C08 L258–271](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:258) ; [R19 §9 L301–312](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:301)|Schéma et interdictions définis ; destination non désignée|Canal privé, responsable, destination existante, baseline et conservation de preuves/rollback|Compléter fiche et attestations ; pas stockage temporaire implicite. CAT-A incomplet faute d'acteur/destination ; ensuite métadonnées CAT-B|
|T10 — identités inexistantes / non établies|[R19 §8 L287–299](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:287) ; [R18-A P03 L63–71](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:63) ; [R17 C07 L150–171](PREFLIGHT-CREATION-COMPTE-143B-R17.md:150)|Maintenance absente en R18-A ; runtime dédié non établi, owner actuel insuffisant|SID neufs, vrais jetons, restrictions et séparation effectives|Définir paliers ; inventaire actuel peut relever de CAT-B, existence/configuration future de CAT-C|
|T11 — futur coffre ACL|[R18-A L119](EXECUTION-PREFLIGHT-COMPTE-143B-R18A.md:119) ; [R19 C06 L250](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:250) ; [R16 §9, phase F](PLAN-COMPTE-MAINTENANCE-143B-R16.md:253)|PathNotFound historique ; aucun coffre créé par ces lots|Sécurité dès création, owner/DACL et preuves sous identités réelles|Conception/périmètre futur possible ; aucune sûreté actuelle à certifier. Réinspection d'absence ne crée pas le coffre|
|T12 — tests négatifs runtime|[R17 §8 L185–204](PREFLIGHT-CREATION-COMPTE-143B-R17.md:185) ; [R16 §10 L266–285](PLAN-COMPTE-MAINTENANCE-143B-R16.md:266)|Tests futurs NOT RUN/NOT TESTED ; B1 non levé|Refus réels sous runtime, ressources factices, contrôle positif, absence d'accès indirect|Plan des essais et preuves à finaliser par lot ; l'admin ne remplace pas le runtime et aucun vrai secret ne sert de sonde|

|ID|Preuve Windows future / privilèges éventuels|Autorisation future nécessaire|Impact R20-B|Impact B1|Statut / CAT principale|
|---|---|---|---|---|---|
|T01|Vérifier SID/machine sous l'acteur choisi ; lecture propre jeton|Décision nominative puis accord de consultation|Bloque préparation finalisée sans acteur|Ne démontre aucune isolation runtime|OUVERT — CAT-A ; secondaire B|
|T02|Intégrité/groupes/rôle/privilèges réels ; contexte élevé seulement si requis et approuvé|Accord distinct sur session/contexte ; aucun UAC C4|Aucune session réputée élevée ; bloque conclusion P02|Jeton opérateur différent du runtime|NON PROUVÉ actuel — CAT-B ; préalable A|
|T03|Accès objet réel : SCM/WMI, tâches, registre, SAM, READ_CONTROL selon ligne ; pas droits admin génériques supposés|Liste fermée/cibles/droits ; tout niveau supérieur séparément approuvé|Chaînes non finalisées exclues ; refus reste BLOCKED|Aucun nouveau pouvoir runtime accordé|PARTIEL — CAT-B ; préalable A|
|T04|Inventaire borné complet et erreurs ; query/enumerate ou registre selon voie approuvée|Consultation des seuls services/métadonnées autorisés|P05 ne peut être clôturé sans couverture|Dépendances/brokers privilégiés non exclus|PARTIEL — CAT-B ; préalable A|
|T05|Dossiers/tâches/identités et lacunes ; droits de lecture objets, COM local si retenu|Méthode finalisée, périmètre et effet COM approuvés|Q25 bloque sa voie autonome ; aucune substitution Q22 automatique|Tâches privilégiées non exclues|PARTIEL — CAT-B ; préalable A/Q25|
|T06|Politique effective via source approuvée ; droits à préciser selon moyen, pas élévation présumée|D'abord méthode/source ; consultation future dédiée ; collecteur éventuel hors lot|Lacune documentaire réelle empêche couverture P06/P07 promise|Privilèges/logons résultants non établis|PARTIEL — CAT-A ; secondaire B|
|T07|Métadonnées des seuls chemins approuvés ; READ_CONTROL. Tests d'accès futur sous vrais jetons hors lecture seule|Consultations bornées ; tests/configuration distincts|Conclusion R20-B limitée au déclaratif ; aucune écriture témoin|Frontière effective non démontrée|PARTIEL — CAT-B ; secondaire C|
|T08|Attestations et métadonnées sans secret ; preuves de séparation/sondes factices après configuration. Droits par lot à définir|Canal/stockage, publication et tests séparément approuvés ; aucune manipulation ici|Collecte présentant un risque de secret reste exclue|Blocage direct de la frontière de credentials|NON PROUVÉ — CAT-C ; préalables A/B|
|T09|Protection de destination et baseline via métadonnées approuvées ; lecture/READ_CONTROL|Désigner canal/destination puis lectures exactes ; aucun coffre implicite|A06/A10 et comparaison MAIN/TEST non finalisées|Fiabilité des preuves insuffisante pour lever B1|OUVERT — CAT-A ; secondaire B|
|T10|Création/configuration puis vérifications sous vrais SID ; administration temporaire pour actes autorisés seulement|Compte, activation/logon, runtime et tests en lots distincts, R18-B toujours NO-GO|Dépendance future à déclarer ; ne bloque pas par nature toute lecture indépendante déjà finalisée|Blocage direct ; compte distinct seul insuffisant|NON ÉTABLI — CAT-C ; préalables A/B|
|T11|Création fermée et contrôles parent/enfant ; droits bootstrap ciblés, non accordés au runtime|Coffre/ACL/owner et essais distincts|R20-B ne peut prouver la sécurité d'un coffre absent ; absence ne commande aucune création|Dépendance de sécurité non satisfaite|NON ÉTABLI — CAT-C ; préalables A/B|
|T12|Tests sous runtime réel, ressources factices équivalentes, traces et nettoyage bornés ; aucun admin substitué|Identités, aire d'essai, actions et retour arrière séparément approuvés|Hors R20-B ; aucune preuve d'isolation promise par lecture seule|B1 reste BLOCKED sans preuve de frontière|NOT RUN — CAT-C ; préalables A/B|

Les chaînes des 13 consignes E3 et Q22/Q29 relèvent de T03/T05/T07 ; leur absence du groupe des quatre marqueurs ne les rend pas exécutables. La preuve des dépendances MAIN/TEST et du rollback P10 relève de T04/T05/T09/T10 : ni provenance d'un SID neuf ni absence de dépendance ne sont inventées. Aucun blocage ouvert du périmètre n'est déclaré satisfait par son rangement dans cette matrice.

## 10. Séparation CAT-A / CAT-B / CAT-C

|Catégorie principale|Unités comptées une fois|Nombre|Pourquoi elles restent ouvertes|
|---|---|---:|---|
|CAT-A — sans exécution Windows|Q01, Q05, Q06, Q25, T01, T06, T09|7|Variantes/contrats non prouvés, méthode autonome manquante, choix opérateur, source de politique et canal/destination non désignés|
|CAT-B — consultation Windows future en lecture seule|T02, T03, T04, T05, T07|5|Les observations actuelles manquent ; protocoles sources existants mais certaines chaînes/cibles doivent d'abord être finalisées en CAT-A|
|CAT-C — configuration ou test négatif futur|T08, T10, T11, T12|4|Frontière effective, identités/coffre et refus sous vrais jetons ne peuvent être produits par un audit textuel|

Pour les quatre formulations seules : **CAT-A 4, CAT-B 0, CAT-C 0 en catégorie principale**, avec dépendances secondaires CAT-B pour toute validation future. Pour les douze T : **A 3 / B 5 / C 4**. La catégorie principale suit le travail restant déterminant de l'unité ; les composantes documentaires, observationnelles et expérimentales des unités mixtes restent distinguées au §9.

Les protocoles déjà définis pour lire le jeton ou les métadonnées ne deviennent pas des lacunes de syntaxe du seul fait qu'ils n'ont pas été exécutés. Inversement, Q25 et la méthode complète de politique restent de vraies lacunes documentaires préalables. Aucun CAT-B n'est autorisé en C4. Aucun CAT-C n'est un prérequis satisfait ou une permission implicite.

Pour éviter une boucle d'audits : prochain apport utile CAT-A = preuve/choix de contrat, désignation et méthodes manquantes ; prochain apport utile CAT-B = résultats datés d'une consultation expressément autorisée après préparation ; prochain apport utile CAT-C = lot propre de configuration/tests après ses prérequis. La relecture des mêmes rapports ne remplace aucun de ces apports.

## 11. Corrections apportées à R20-A

**Deux ajouts ciblés**, sans remplacement de commande :

1. Une note C4 en fin de §7, après le rectificatif C3, relie Q01/Q05/Q06 à leurs sources candidates et Q25 au parcours source ; elle consigne D6/D3, les limites d'indépendance et le renvoi aux T01–T12 de ce rapport.
2. Une note de verdict C4 en §16 maintient PARTIEL, distingue les catégories de travaux et rappelle l'absence d'autorisation R20-B.

Les quatre lignes Q restent intégralement inchangées ; le marqueur est conservé. Les références ajoutées ne sont pas des remplacements exécutables. C3 historique n'est pas modifié. Les mentions antérieures de 13 reclassements restent attribuées à C3, pas à C4.

Contrôles documentaires avant/après : 16 titres de sections identiques ; A01–A10 et leurs NOT RUN identiques ; 31 lignes Q et 9 lignes X intégralement identiques ; résultats historiques P01–P10 et catégories C1/C2/C3 inchangés ; aucune citation exécutable ajoutée à R20-A ; restrictions et LOCKED conservés. Les quatre cellules et 18 occurrences globales du marqueur restent présentes dans R20-A. Les cinq rapports historiques sont vérifiés identiques au texte chargé à l'ouverture C4. Les deux ajouts décalent les lignes ultérieures, pas les quatre références L102/L106/L107/L135 de l'inventaire.

## 12. Formulations non résolues

Q01, Q05, Q06 et Q25 restent ouvertes, C3 exclues, NON AUTORISÉE / NON EXÉCUTÉE. Les objectifs clarifiés ne comptent pas comme clôtures. Aucun D1/D2 attribué à une formulation entière.

Preuves manquantes prioritaires : identité/contrat source des trois variantes ; méthode autonome Q25 sourcée et bornée ; sélection finale des chaînes ; acteur nominatif ; source effective de politiques ; canal et destination des preuves. Les résultats Windows et frontières futures resteront ensuite à produire dans leurs lots autorisés.

## 13. Risques résiduels

Une substitution de portée pourrait être confondue avec la restauration d'un original. Un booléen IsInRole pourrait être confondu avec des droits effectifs. Une variante COM pourrait être prise pour une preuve indépendante. Une classification CAT-B pourrait être lue comme une autorisation. Les marqueurs, catégories C3 et STOP empêchent explicitement ces conclusions.

Risques non résolus : divulgation par champs/canaux, effets COM non maîtrisés, inventaires incomplets, droits et politique inconnus, code partagé, identité runtime et brokers non établis, coffre et essais manquants. R19 §12 L342–348 et R16 §6/§13 les décrivent ; aucune réussite technique C4 n'est revendiquée. Les anciens constats ne sont pas des mesures du 11 novembre.

## 14. Autorisations futures nécessaires

Décisions documentaires possibles : adopter explicitement un contrat de portée pour Q01/Q05/Q06 si la variante d'origine ne peut être prouvée ; faire définir/revoir Q25 et les moyens de politique ; désigner opérateur, cibles et destination. Aucune de ces décisions n'est prise par substitution dans C4.

R20-B demanderait un dossier finalisé, une liste fermée de consultations, acteur/SID/machine, droits et contexte, périmètre, collecte et STOP approuvés. Le présent état PARTIEL n'est pas une demande d'exécution prête. Aucune ouverture de session élevée n'est demandée.

Création R18-B, activation/logon, runtime dédié, coffre/ACL/owner, publication protégée, tests factices, gestion de credentials et PostgreSQL restent des autorisations distinctes. Les dépendances CAT-C ne sont pas intégrées à une consultation R20-B. Aucun assouplissement des critères de R17/R19.

## 15. Confirmation des opérations non réalisées

Actions C4 : lecture du cahier et des six Markdown, comparaison/extraction/comptage de texte, deux ajouts à R20-A et création de ce rapport. Aucun script exécutable ni script de remédiation créé. Les blocs sources sont des données documentaires.

Aucune commande système Windows de consultation ou modification exécutée ; aucun test des formulations, UAC, processus sous autre identité, création/modification/suppression de compte ou groupe, ACL/owner, coffre, credential, service ou tâche. Aucun accès PostgreSQL, modification MAIN/TEST, code applicatif, installation ou test métier. Aucun processus applicatif à nettoyer. La lecture initiale du cahier par Get-Content est signalée au §2 et n'est pas présentée comme une observation système.

Fichiers : [R20-A](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md) mis à jour ; [rapport C4](CONSOLIDATION-BLOCAGES-143B-R20A-C4.md) créé. C3, R19, R18-A, R17 et R16 inchangés. Aucune preuve de disponibilité technique ou d'absence globale de modification de la machine n'est déduite de cette comparaison documentaire.

## 16. Verdict documentaire

**C4 : PARTIEL. R20-A : PARTIEL.** Q01/Q05/Q06 restent D6, Q25 D3 ; **0 résolue, 4 ouvertes**. Le classement des dépendances ne remplit pas les conditions READY : contrats et méthode nécessaires manquants, acteur et chaîne de collecte non finalisés. Aucune contradiction critique nouvelle ne justifie un verdict global BLOCKED ; les blocages individuels restent explicites.

**STOP FINAL.** Ne pas exécuter de commande Windows, demander d'élévation, créer ant143b_maint, modifier groupes ou ACL, créer C:\ANT-ACL-143B, manipuler credentials, modifier services/tâches, accéder à PostgreSQL, modifier MAIN/TEST, engager R18-B/R20-B, reprendre B2/B3/B4 ou engager 143.C. Attendre une nouvelle autorisation explicite.

**R18-B : NO-GO. R20-B : NON AUTORISÉ. B1 : BLOCKED. Multiprocessus persistant : NO-GO. 143.C : non engagé.**
