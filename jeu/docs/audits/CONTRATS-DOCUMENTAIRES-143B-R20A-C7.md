# 143.B-R20-A-C7 — Contrats documentaires Q01 et Q05/Q06

11 novembre 2026 — Europe/Paris. **DOCUMENTATION UNIQUEMENT — STOP AVANT R20-B.**

## 1. Objet et autorisation

C7 détaille le nouveau contrat Q01 et le contrat partagé Q05/Q06 adoptés en C6, sans restaurer les variantes historiques ni modifier A04. **Q01 : PARTIEL. Q05/Q06 : PARTIEL. C7 : COMPLETE**, au sens d’un examen et d’une documentation complets dans ce périmètre, non d’une finalisation de chaque contrat.

**Trois écarts documentaires résiduels empêchent la finalisation revendiquée** : E7-01 (usage futur Get-LocalUser non relié), E7-02 (couverture C00/A04 incomplète), E7-03 (unité partagée et découpage A04 non réconciliés). Les preuves Windows et nominations futures sont distinguées de ces écarts : l’absence d’exécution ne constitue pas à elle seule un motif de non-finalisation documentaire.

Seule création autorisée : ce Markdown. Aucune commande Windows, modification de source, application, configuration, script, migration ou test ; aucune élévation, aucun credential, PostgreSQL ou MAIN/TEST. Les blocs cités sont du texte de preuve et ne sont pas des scripts préparés à lancer. Aucun lot CAT-B/CAT-C ou R20-B engagé.

## 2. Sources et hiérarchie

Lecture intégrale par accès fichier, **dans l’ordre imposé**, chaque lecture achevée avant la suivante :

|Ordre|Source|Usage|
|---|---|---|
|1|[REGISTRE-ARBITRAGES-143B-R20A-C6.md](REGISTRE-ARBITRAGES-143B-R20A-C6.md)|Décisions LOCKED, réserves, ajustements restant à formaliser (§4–7)|
|2|[FICHE-ARBITRAGES-DOCUMENTAIRES-143B-R20A-C5.md](FICHE-ARBITRAGES-DOCUMENTAIRES-143B-R20A-C5.md)|Options adoptées et distinction contrat nouveau/original (§5, §11)|
|3|[CONSOLIDATION-BLOCAGES-143B-R20A-C4.md](CONSOLIDATION-BLOCAGES-143B-R20A-C4.md)|Exigences de méthode, catégories et dépendances (§5–10)|
|4|[AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md](AUDIT-TRACABILITE-COMMANDES-143B-R20A-C3.md)|Origine des E4/E5 et limites N1/N2/N3 (§4–7)|
|5|[PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md)|A01/A02/A04, matrice Q, expurgation, exclusions et PARTIEL|
|6|[PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md)|Source exclusive de la liste Q01 C00 ; source principale de la chaîne partagée C01 ; usages et STOP des autres blocs|

Les six textes sont accessibles ; aucune différence nouvelle avec leurs versions déjà examinées dans la conversation n’a été constatée. Le cahier C7 fixe le périmètre présent ; C6 fixe les choix documentaires ; C5/C4/C3 en tracent les limites ; R20-A conserve le découpage et les restrictions ; R19 fournit les expressions sources. Aucun verdict historique READY ne lève PARTIEL ou les interdictions actuelles.

R17/R16 non consultés à nouveau : aucune différence supplémentaire à établir ; l’interdiction de transposer leur garde/liste est déjà explicite dans C6. Aucune fusion, documentation extérieure, résultat technique additionnel ou preuve reconstruite. Numéros de ligne à base 1 dans les fichiers lus en C7 ; liens vers R20-A selon sa version après C6. Les références historiques contenues dans les sources ne sont pas corrigées.

## 3. Décisions LOCKED héritées de C6

|Décision|Application documentaire C7|Limite conservée|
|---|---|---|
|Q01-A|R19 C00 exclusivement, nouveau contrat|Pas de restauration historique, fusion de listes ou ajout de primitive ; A04 incomplet tant que correspondance incomplète|
|Q05-A / Q06-A|Un seul contrat : acquisition/restitution C01 et indicateur AdministratorActive|Pas de Q05 autonome ni booléen Q06 autonome ; pas de remplacement automatique A04 ; pas de P02 PASS|
|Q25-A|Hors finalisation C7 ; ouverte|Méthode non documentée/non validée, aucun périmètre P05 réduit|
|T01-B|Report inchangé|Aucun acteur/machine/SID/fenêtre désigné ou autorisé|
|T06-B|Report inchangé|Source complète de politique non identifiée ; aucun outil supposé disponible|
|T09-B|Report inchangé|Responsable/canal/destination non désignés ; aucune collecte autorisée|

Sources : [C6 §4, registre](REGISTRE-ARBITRAGES-143B-R20A-C6.md:36) et [C6 Q01 et contrat partagé, L58–76](REGISTRE-ARBITRAGES-143B-R20A-C6.md:58). Les décisions de base ne sont pas redemandées. Une éventuelle décision sur **l’unité de contrôle A04** est distincte et limitée au point non tranché par C6.

## 4. Contrat Q01

### Objectif et périmètre source

Garde de disponibilité dans le contexte réellement employé, sans installation : déterminer la présence des dix noms expressément listés par C00, restituer Name/Source, puis les métadonnées PSVersion/Is64Bit exactement sourcées. Get-Command vérifie la présence, pas l’exécution ni les droits des fournisseurs. C00 L98 précise l’acteur O, la lecture seule et l’absence de besoin admin intrinsèque ; aucune disponibilité réelle n’est affirmée.

Source exacte : [R19 §7 C00 L90–98](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:90). Citation intégrale du bloc L93–95, sans modification :

```text
Get-Command whoami.exe,net.exe,Get-Service,Get-CimInstance,Invoke-CimMethod,Get-Acl,Get-ItemProperty,Get-LocalUser,Get-LocalGroup,Get-LocalGroupMember -ErrorAction Stop |
  Select-Object Name,Source
[pscustomobject]@{ PSVersion=$PSVersionTable.PSVersion.ToString(); Is64Bit=[Environment]::Is64BitProcess }
```

Ce bloc définit la base nouvelle validée en C6, pas la variante Q01 perdue. Il comporte **deux restitutions documentées**. La cellule R20-A Q01 indique historiquement « Name/Source seulement » ; C7 distingue la sortie du contrôle des noms et les métadonnées de contexte de C00. Il ne modifie pas cette cellule ni ne prétend avoir réécrit le découpage A04. Les deux jeux de champs sont sourcés et ne constituent pas une fusion avec R16/R17.

### Liste exacte et correspondance d’usage

La liste contrôlée par Get-Command contient **exactement dix noms**, dans l’ordre source. Les autres blocs R19 servent seulement à tracer leur usage ; ils n’ajoutent rien à cette liste.

|Nom exact C00|Usage futur documenté dans R19|Contrôle et lien R20-A|Référence vérifiable|
|---|---|---|---|
|whoami.exe|C01 L103–105 : /user, /groups, /priv|P02 ; Q02–Q04 ; A02|[R19 L103](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:103)|
|net.exe|C05 L219 : accounts, couverture de politique limitée|P06 ; Q11|[R19 L219](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:219)|
|Get-Service|C02 L131–132 : dépendances du service approuvé ; L138 : services visibles utilisés par la voie registre|P05 ; objectifs Q08/Q09|[R19 L131](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:131)|
|Get-CimInstance|C02 L124–125 : services et identités ; C04 L192 : processus au PID vérifié|P05/P09 ; objectifs Q21/Q28|[R19 L124](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:124)|
|Invoke-CimMethod|C04 L194–195 : GetOwner et contrôle ReturnValue|P05/P09 ; Q29|[R19 L194](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:194)|
|Get-Acl|C06 L238–241 : parent ; C08 L267–268 : destination existante approuvée|P08/P10 ; objectifs Q15 et Q19|[R19 L238](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:238)|
|Get-ItemProperty|C02 L140–142 : valeur ObjectName des clés de services, pas clé entière|P05 ; objectif Q10|[R19 L140](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:140)|
|Get-LocalUser|Présent uniquement dans la liste C00 L93 ; aucun appel ni usage futur explicite dans les blocs C01–C08 ou §9 de R19|Non documenté pour une consultation future R19 ; aucun P/Q inventé|[R19 L93](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:93)|
|Get-LocalGroup|C05 L220 : Name,SID des groupes|P06/P07 ; Q12|[R19 L220](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:220)|
|Get-LocalGroupMember|C01 L114 et C05 L221–222 : membres des groupes documentés|P02/P06/P07 ; Q07/Q13|[R19 L114](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:114)|

Les liens vers des Q reclassées E3 tracent un **objectif**, pas une identité de commande autonome restaurée. La mention historique du contrôle de comptes dans R19 ne donne pas un appel futur Get-LocalUser suffisamment explicite pour compléter cette matrice. Aucune attribution automatique à P03 ou P04, aucun usage tiré de R17/R16. **E7-01 reste ouvert.**

### Primitives de support et sorties

C00 emploie aussi, sans les inclure comme cibles dans la liste des dix noms : **Get-Command**, **Select-Object**, la construction **[pscustomobject]**, **$PSVersionTable.PSVersion.ToString()** et **[Environment]::Is64BitProcess**. Ce sont des expressions réellement présentes dans L93–95, pas de nouveaux outils ajoutés à la garde. Leur propre disponibilité n’est pas démontrée par la liste.

|Restitution source|Définition strictement documentaire|Limite|
|---|---|---|
|Name|Champ Name sélectionné sur les résultats Get-Command|Aucune valeur locale inventée|
|Source|Champ Source sélectionné sur ces résultats|Ne prouve pas à lui seul provenance de confiance, comportement ou droit d’exécution|
|PSVersion|Valeur issue de $PSVersionTable.PSVersion.ToString()|Aucune version actuelle affirmée|
|Is64Bit|Valeur issue de [Environment]::Is64BitProcess|Ne prouve ni droits fournisseurs ni réussite des consultations|

Aucun ordre d’affichage garanti, cardinalité de résultats, code de succès ou format supplémentaire non décrit par R19 n’est ajouté. Le champ Source n’autorise pas la lecture de profils ou chemins sensibles : restitution minimale et exclusions R19 L88/R20-A §9 applicables.

### A04, exclusions et dépendances

[R20-A A04 L82](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:82) exige sélection d’ID, paramètres vérifiés, syntaxe/préconditions, liste fermée indépendante et outils présents à confirmer par Q01. La garde C00 apporte une liste de présence, mais ne couvre pas à elle seule cette sélection ni les méthodes, valeurs, droits et sorties des autres consultations.

Outils explicitement employés **ailleurs dans R19 et absents de la liste C00** : Get-ScheduledTask (L155), New-Object pour COM (L162), Get-Item (L242–243 et L265), métadonnées du cmdlet qualifié Microsoft.PowerShell.LocalAccounts\New-LocalUser (L223, sans invoquer la création), Get-FileHash (L308). Les types/méthodes .NET C01 et C04, objets/fonction COM C03 et leurs préconditions ne sont pas davantage validés par la seule présence des dix noms. Ces mentions sont un **constat de couverture**, pas un ajout à Q01. **E7-02 reste ouvert ; A04 non finalisé.**

Exclusions explicites : aucune installation, exécution des outils pour en éprouver la présence, revalidation sans motif des PASS historiques, export/capture brute, script global, primitive ajoutée ou fusion de listes. Aucun compte créé par la garde ; aucune consultation de politique complète déduite de net accounts ; aucun accès fournisseur déduit de Get-Command.

Dépendances/préconditions documentaires : base C00 choisie (satisfaite par C6) ; sélection et périmètre final A04 (incomplets), contexte et acteur réellement employés (T01 reportée), collecte minimale approuvée (T09 reportée), absence de source exposant un secret. Ces reports empêchent toute exécution ; leur existence explicitement documentée n’est pas assimilée à une faute de syntaxe C00.

### Indisponibilité, erreurs et STOP

R19 L98 : **absence = BLOCKED sans installation**. Le bloc contient ErrorAction Stop pour Get-Command. R19 L84 : erreur non prévue = interrompre le bloc et demander une décision ; aucune méthode plus puissante improvisée. R19 L88 : publier seulement bloc, code/HRESULT et type, sans ErrorRecord/stack ni données imprévues. Aucun mécanisme de reprise, code particulier d’erreur ou comportement précis d’une API non documenté n’est inventé. A04 : outil/méthode non vérifié = BLOCKED ; script global, placeholder deviné ou variante hors liste = FAIL. A06 : risque secret/canal non maîtrisé = exclusion C3 et arrêt avant collecte.

Preuves futures : présence des noms et métadonnées sous le contexte autorisé, accès réel des fournisseurs et objets, couverture des outils retenus par A04 et conformité de collecte. Aucune de ces preuves n’est acquise par C7. **Verdict Q01 : PARTIEL**, pour E7-01 et E7-02, pas pour absence d’exécution.

## 5. Contrat partagé Q05/Q06

### Objectif et chaîne documentaire unique

Acquérir l’identité du processus opérateur courant puis restituer les quatre champs composés de R19 C01 ; inclure l’indicateur AdministratorActive dans cette même restitution. La vérification P02 plus large inclut aussi intégrité/groupes/privilèges, concordance avec l’autorisation et droits objets : ces éléments ne sont pas tous produits par le seul objet composé.

Sources : [R19 §6 L78–88](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:78), [C01 L100–117](PROTOCOLE-INTERVENTION-ADMIN-WINDOWS-143B-R19.md:100), [C6 contrat partagé L62–76](REGISTRE-ARBITRAGES-143B-R20A-C6.md:62). Citation exacte du noyau L106–113 :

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

Chaîne, sans nouvelle expression :

1. R19 L106 : l’objet $antR20Identity provient de WindowsIdentity.GetCurrent(). La source borne la lecture au jeton courant, sans autre identité.
2. R19 L107 : $antR20Principal est construit à partir de cet objet identité, avec WindowsPrincipal.new.
3. R19 L108–113 : une seule restitution composée utilise l’environnement machine, les propriétés de l’identité et le test de rôle du principal. Q05 et Q06 ne sont pas deux appels indépendants générés par C7.

Dépendances de donnée identifiées : Identity/SID dépendent de $antR20Identity ; AdministratorActive dépend de $antR20Principal, lui-même lié à cette identité. Machine provient de Environment.MachineName. La présence et le comportement locaux de ces types/méthodes ne sont pas testés. Aucun SID, opérateur, machine ou booléen de résultat fourni.

### Champs effectivement sourcés

|Champ exact|Origine exacte dans C01|Définition documentaire|Ce qu’il ne démontre pas|
|---|---|---|---|
|Machine|[Environment]::MachineName, L109|Nom machine restitué par cette expression|Machine approuvée par l’utilisateur : T01 reportée|
|Identity|$antR20Identity.Name, L110|Nom issu de l’identité acquise L106|Identité runtime, habilitation ou nomination future|
|SID|$antR20Identity.User.Value, L111|Valeur User.Value de l’identité acquise|SID d’un compte maintenance futur ou preuve de provenance d’une création|
|AdministratorActive|$antR20Principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator), L112|Indicateur du test du rôle Administrator sur le principal construit L107|Intégrité complète, ensemble des privilèges, accès réel aux objets, isolation runtime ou autorisation d’action|

Aucun cinquième champ ajouté ; aucun Select-Object autonome Q05 ou expression booléenne autonome Q06 inventés. Les commandes voisines C01 L103–105 et L114 restent des éléments du contexte P02, pas des champs ajoutés à l’objet. Elles correspondent à Q02–Q04 et Q07, inchangées : whoami /user, /groups, /priv et appartenance locale Administrators, selon R20-A A02 et sa matrice.

### Distinctions et liaison aux contrôles

**Appartenance administrative locale** : la liste de membres R19 L114 n’établit pas à elle seule l’état actif du groupe dans le jeton. **Jeton courant** : intégrité, groupes/attributs, privilèges et IsInRole doivent être distingués selon R19 L82/L117. **Droits objets** : l’accès de lecture effectif sur chaque ressource n’est pas prouvé par un jeton élevé ou AdministratorActive. **Autorisation** : elle est nominative, bornée et distincte de tout résultat observé ; un terminal déjà élevé n’est pas un accord. **Runtime** : aucune identité ni frontière des workers déduite du jeton opérateur.

[A01 L79](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:79) impose accord machine/O/SID/commandes/contexte/fenêtre/preuves/STOP ; [A02 L80](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:80) renvoie Q02–Q06 et Q07 si appartenance à confirmer ; [A04 L82](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:82) impose sélection et liste indépendante. C6 adopte le contrat partagé tout en réservant l’articulation A04. Les sources prouvent la chaîne et ses champs, **pas une décision sur l’unité opérationnelle qui remplace ou regroupe les deux lignes autonomes**. Aucune réécriture A04 ici : E7-03 reste ouvert.

### STOP, erreurs et expurgation

R19 L117 : SID/machine inattendus ; Medium/deny-only **dans une intervention administrative prévue** ; lecture refusée = STOP, sans relance élevée automatique. La condition contextuelle ne devient pas un garde de création R17 appliqué à toute consultation. Une valeur observée, quelle qu’elle soit, n’autorise aucune action. Codes de sortie natifs des commandes voisines à vérifier selon L117.

R19 L84 : toute erreur non prévue interrompt le bloc et appelle une décision, sans méthode plus puissante improvisée. R19 L88 : restitution d’erreur limitée au bloc/code ou HRESULT/type, pas ErrorRecord/stack contenant des données imprévues. Les affectations L106–113 n’ont pas de gestionnaire d’erreur autonome documenté ni code de repli fourni : **non documenté**, aucun ajouté. Le STOP général suffit à conserver une règle d’arrêt documentaire ; aucune garantie technique sur le comportement précis en exception n’en est déduite.

R19 L88/L117 et [R20-A §9 L257–267](PREFLIGHT-INTERVENTION-ADMIN-WINDOWS-143B-R20A.md:257) : métadonnées utiles seulement, masquer adresse personnelle/noms superflus, SID nécessaire dans le périmètre approuvé ; pas objet jeton brut, token d’authentification, credential, variables sensibles, profils, arguments ou dump. Conserver les quatre champs sourcés comme schéma ne signifie pas publier des valeurs personnelles brutes. Revue humaine des seuls champs autorisés avant restitution ; si une source peut exposer un secret, ne pas la lire pour expurger ensuite. Canal non maîtrisé = C3/STOP ; T09 reste reportée.

### Préconditions et preuves manquantes

Choix de base partagé acquis par C6 ; acteur/machine/SID de référence, contexte, droits, fenêtre et accord A01 non désignés (T01-B) ; chaîne de collecte non établie (T09-B) ; articulation A04 ouverte E7-03. P02 historique reste BLOCKED ; aucun PASS nouveau ; A01–A10 NOT RUN.

Preuves Windows futures : concordance réelle de l’identité et de la machine avec l’accord, sorties de groupe/intégrité/privilèges et indicateur cohérents avec le contexte approuvé, accès effectifs par objet, codes d’erreurs/sorties, collecte expurgée. L’absence de ces mesures n’est pas un défaut documentaire nouveau et n’autorise pas leur acquisition. **Verdict partagé Q05/Q06 : PARTIEL**, à cause de E7-03, pas du simple NOT RUN.

## 6. Matrice de correspondance A04

|ID|Source R19 / contrat C6|Élément A04|Outils/champs requis|Correspondance prouvée|Restant à documenter|Dépendances / STOP|Verdict|
|---|---|---|---|---|---|---|---|
|Q01|C00 L90–98 ; nouveau contrat exclusivement C00|Outils présents à confirmer ; sélectionner liste fermée|Dix noms exacts ; Name/Source et contexte PSVersion/Is64Bit distincts|Neuf usages futurs explicitement reliés ; dixième nom présent sans usage futur retrouvé ; champs source exacts|E7-01 usage Get-LocalUser ; E7-02 portée complète de garde face aux autres outils R19|Sélection de consultations, T01/T09 ; absence BLOCKED sans installation, outil/méthode non vérifié bloque A04|PARTIEL|
|Q05|C01 L106–113 ; acquisition/restitution partagée C6|Lire syntaxe et préconditions, choisir ID/unité|Identité puis principal ; Machine/Identity/SID dans l’objet composé|Ordre et origine des données sourcés ; A02 renvoie Q05|E7-03 unité commune Q05/Q06 et découpage A04 ; aucune projection autonome à fabriquer|Q06 groupée, T01/T09 ; erreur/refus/identité discordante STOP|PARTIEL, verdict partagé|
|Q06|C01 L107/L112/L117 ; indicateur dans le contrat partagé|Même unité et contrôle des préconditions|AdministratorActive issu du principal lié à l’identité|Indicateur et STOP contextuel sourcés ; aucun accès objet garanti|Même E7-03, compté une fois ; restitution composée face à « Booléen seul »|Q05 groupée ; contexte requis/autorisé, intégrité et droits distincts ; pas de garde R17|PARTIEL, verdict partagé|

La proximité de vocabulaire ne sert pas de preuve d’équivalence des anciennes syntaxes. Les relations prouvées sont des relations entre expressions présentes et objectifs sourcés ; aucune catégorie C1/C2/C3 ni sélection d’exécution modifiée.

## 7. Écarts documentaires résiduels

**Trois écarts documentaires, tous bloquants pour la finalisation revendiquée.** Leur « formulation du manque » est l’énoncé précis du constat C7 ; les citations entre guillemets sont les formulations sources exactes. Les préconditions Windows futures sont recensées séparément aux §8/10, sans gonfler ce décompte.

|ID / contrat|Formulation du manque et source|Effet sur finalisation|Type de résolution / dépendances|Risque|Condition de clôture|
|---|---|---|---|---|---|
|E7-01 — Q01|« Get-LocalUser » figure R19 L93 ; aucun usage futur explicite ou appel correspondant dans les consultations R19 C01–C08/§9. C6 L60 exige de relier chaque consultation à ses outils documentés.|Empêche de documenter l’usage attendu de chacun des dix outils sans supposition ; n’est pas une absence locale d’outil.|Rédaction documentaire avec référence suffisante, si elle devient disponible dans le périmètre autorisé ; sinon décision de portée distincte nécessaire. Aucune attribution tirée de R16/R17.|Inventer un lien P03/P04 ou ajouter une consultation non documentée.|Usage futur explicitement sourcé et rattaché, ou décision explicite définissant la portée de cet outil sans modifier implicitement la base C00. Rien de tel acquis ici.|
|E7-02 — Q01/A04|C00 L93 omet des outils employés par R19 L155/L162/L223/L242/L265/L308 ; A04 L82 demande « Liste fermée indépendante, paramètres vérifiés, outils présents à confirmer par Q01 ; preuve de sélection ».|La garde bornée C00 est décrite, mais n’établit pas la correspondance complète A04 ; aucune promesse de couverture générale.|Rédaction du périmètre de sélection et, si une couverture hors C00 est requise, nouvelle décision utilisateur sur des gardes séparées à documenter dans un autre lot. C7 n’ajoute aucun outil ; dépend Q25/T06 et choix final des consultations.|Confondre présence des dix noms et disponibilité de toutes méthodes futures.|Sélection approuvée explicitant, pour chaque consultation retenue, une garde sourcée suffisante ou une exclusion de portée acceptée ; aucune réduction automatique ni fusion des listes.|
|E7-03 — Q05/Q06/A04|C6 L68 demande « Définir comment le contrat partagé s’articule avec les lignes Q05/Q06 et les consultations indépendantes exigées par A04, sans remplacer automatiquement ce découpage ni autoriser un bloc global. » R20-A Q06 L107 conserve « Booléen seul » face à la restitution composée C01.|Chaîne et champs entièrement décrits ; unité de sélection A04 et forme de restitution ne peuvent être réputées remplacées par C7.|Nouvelle décision utilisateur limitée à l’articulation A04, puis rédaction sourcée ; Q05/Q06 restent groupées. Dépend T01/T09 pour emploi futur, pas pour comprendre le schéma.|Déclarer indépendants des appels dépendants, inventer un booléen autonome ou autoriser un bloc global.|Décision acceptant une unité composée bornée sous deux IDs, avec maintien des dépendances et des quatre champs, ou maintien explicite du découpage actuel et du contrat PARTIEL jusqu’à solution sourcée cohérente. Aucune option appliquée.|

**Décision précisément nécessaire pour E7-03 :** l’utilisateur accepte-t-il que Q05/Q06 soient, pour la future sélection A04, une seule unité composée bornée couvrant l’acquisition et les quatre champs de C01, identifiée par les deux IDs, sans exécution globale de R19 ; ou maintient-il l’exigence actuelle de lignes autonomes, ce qui laisse le contrat partagé PARTIEL faute de décomposition sourcée admissible ? C6 a choisi la base partagée mais interdit son remplacement automatique du découpage ; C7 ne tranche pas cette articulation.

Pour Q01, une décision de portée pourrait également devenir nécessaire : préciser comment les outils sans usage futur relié et les consultations hors garde C00 sont traités dans la sélection A04, **sans autoriser une fusion ou extension implicite**. C7 ne propose ni nouvelle syntaxe ni liste enrichie. Les décisions de base Q01-A/Q05-A/Q06-A restent acquises.

Éléments clôturés par **rédaction sourcée seule dans C7** : liste C00 et ses deux restitutions ; neuf correspondances d’usage explicites ; limites de couverture ; chaîne identité/principal ; quatre champs, leur origine et dépendances ; STOP contextuels, exclusions et règle générale d’erreur. Cela ne clôt aucun des trois écarts ci-dessus. Aucun écart bloquant restant n’est prétendu soluble par reformulation seule des mêmes sources : E7-01 exige une référence suffisante, E7-02 une sélection/couverture explicitée, E7-03 une décision A04.

## 8. Dépendances CAT-A/B/C

Décompte officiel C4 **7 CAT-A / 5 CAT-B / 4 CAT-C conservé**. Les trois E7 sont des écarts de contrats, pas trois nouvelles unités C4.

|Catégorie|Dépendances conservées|Portée C7|
|---|---|---|
|CAT-A|Q01 ; Q05/Q06 groupées ; Q25 ouverte ; T01 nomination reportée ; T06 source de politique non identifiée ; T09 chaîne de preuves reportée|C7 détaille seulement Q01 et Q05/Q06 ; aucune autre unité résolue|
|CAT-B|T02 jeton, T03 droits, T04 services, T05 tâches, T07 protections ; politiques effectives comme dépendance secondaire de T06|Observations futures non autorisées ; absence de résultat ne crée pas un écart de rédaction artificiel|
|CAT-C|T08 frontière credentials, T10 identités, T11 coffre, T12 essais négatifs|Aucune création/configuration/test ; ne sont pas requis pour seulement décrire C00/C01, mais restent bloquants pour leurs propres garanties|

T01/T09 empêchent toute consultation future dans l’état actuel, même si un schéma documentaire était finalisé. T06/Q25 empêchent certaines couvertures ultérieures, sans être une raison d’inventer des primitives dans Q01. Les preuves de frontière runtime ne sont pas produites par la lecture de l’identité opérateur.

## 9. Conditions STOP

- R19 §6 L80–84 : accord nominatif nécessaire ; contexte existant ≠ autorisation ; aucun code privilégié importé depuis dépôt partagé non fiable ; erreur non prévue = interruption du bloc et décision.
- R19 C00 L98 : absence = BLOCKED sans installation ; aucun résultat de disponibilité supposé.
- R19 C01 L117 : identité/machine discordantes, Medium/deny-only dans le contexte administratif prévu, refus de lecture = STOP ; aucun essai d’écriture ni relance élevée automatique.
- R19 L88 et R20-A A06/§9 : données minimales, pas de secret ou objet brut ; collecte/canal non maîtrisés = exclusion/STOP avant exposition.
- R20-A A01/A04 : accord absent/ambigu = aucun lancement ; outil/méthode non vérifié = BLOCKED ; placeholder deviné, variante hors liste ou script global = FAIL.
- R19 §10 L319 : refus utilisateur/outillage = STOP global ; refus d’accès Windows = contrôle BLOCKED, suite indépendante seulement si autorisée. Aucune suite n’est autorisée ici.

Aucune nouvelle condition technique supposée ni traitement d’erreur exécutable ajouté. Aucune contradiction LOCKED empêchant de décrire fidèlement les contrats ; les écarts empêchent de les déclarer finalisés, sans rendre leur analyse globale BLOCKED.

## 10. Preuves techniques futures

|Preuve future non obtenue|Contrat/contrôle|Limite et précondition|
|---|---|---|
|Présence effective des outils, version et architecture du contexte réellement employé|Q01/A04|Ne garantit pas droits fournisseurs ; acteur et autorisation à définir|
|Identité/machine/SID réels, intégrité/groupes/privilèges et rôle actif concordants|Q05/Q06/P02/A02|Aucune valeur inventée ; ne décrit pas le runtime ; T01 en report|
|Accès effectif aux objets et couverture des consultations retenues|A04/P05–P10 selon périmètre|AdministratorActive et présence d’un cmdlet insuffisants ; chaîne à finaliser|
|Collecte minimale expurgée, destination et protection réelles|A06/A10/P09/P10|T09 en report ; aucun secret demandé ; pas coffre créé implicitement|

Ces quatre regroupements de preuves ne sont pas quatre écarts documentaires supplémentaires. La finalisation documentaire n’exige pas leur exécution. Toute observation CAT-B, configuration ou essai CAT-C restera soumis à une autorisation distincte ; aucune technique validée dans C7.

## 11. Critères de finalisation et évaluation

|Critère du cahier|Q01|Contrat partagé Q05/Q06|
|---|---|---|
|Source identifiée|Oui : C00 exclusivement|Oui : C01 et règles contextuelles|
|Périmètre explicite|Oui : dix noms et contexte ; limite A04 déclarée|Oui : acquisition et restitution unique à quatre champs, opérateur courant|
|Champs/outils définis|Noms/champs exacts oui ; usage Get-LocalUser non relié E7-01|Oui : quatre champs et leurs expressions sources|
|Dépendances identifiées|Oui, sélection T01/T09 et accès futurs explicités|Oui, identité → principal → indicateur ; T01/T09 explicites|
|Correspondance A04 établie dans portée revendiquée|Non complète : E7-01/E7-02 ; pas de couverture générale revendiquée|Non finalisée : unité partagée versus découpage E7-03|
|Exclusions documentées|Oui, pas fusion/ajout/install/exécution|Oui, pas autonomisation ni garde R17 ni preuve de droits par indicateur|
|STOP requis définis|Oui, absence/erreur/autorisation/collecte|Oui, contextualité et règle générale d’erreur sourcées|
|Aucune contradiction bloquante|Pas de contradiction LOCKED nouvelle ; lacunes de correspondance|Pas de contradiction LOCKED nouvelle ; articulation réservée à décision|
|Résultat|PARTIEL|PARTIEL|

Les valeurs Windows inconnues, l’absence de nouvelle mesure ou le maintien NOT RUN ne motivent pas seuls ces verdicts. Les écarts sont documentaires et identifiés précisément. Aucune exigence de test dynamique ajoutée pour finaliser un texte.

## 12. Verdict Q01

**PARTIEL.** Base nouvelle C00, dix noms, deux restitutions, exclusions, STOP et neuf usages futurs sont traçables. E7-01 et E7-02 empêchent la correspondance complète attendue avec A04 sans inventer un usage ou élargir la garde. Aucune liste R16/R17 ajoutée, aucune primitive nouvelle. La disponibilité réelle demeure une preuve future distincte.

## 13. Verdict Q05/Q06

**PARTIEL — verdict unique partagé.** Acquisition, quatre champs, origine de AdministratorActive, dépendances et STOP sont documentés. E7-03 demeure : l’adoption de la base composée n’a pas tranché son unité de sélection dans A04 ni remplacé les anciennes cellules. Une décision ciblée puis sa traduction documentaire sont nécessaires ; aucune consultation autonome inventée. P02 non déclaré PASS ; A01–A10 NOT RUN inchangés.

## 14. Verdict global C7

**COMPLETE**, exclusivement au sens du cahier : les contrats ont été examinés et documentés avec correspondances, écarts, dépendances et critères vérifiables. **Deux contrats évalués PARTIEL** : Q01 et Q05/Q06 partagé. **Trois écarts documentaires résiduels empêchant finalisation : E7-01, E7-02, E7-03.** Aucun accord supplémentaire pris à la place de l’utilisateur ; aucune preuve N3 produite.

R20-A reste PARTIEL ; Q25-A inchangée, méthode non validée ; T01-B/T06-B/T09-B en report. Aucun décompte C4 ni statut technique changé.

## 15. Restrictions et prochaines étapes non autorisées

Le présent document n’autorise ni nouvelle rédaction des sources, ni extension de garde, ni modification A04. Les décisions de portée identifiées et les éventuelles preuves supplémentaires doivent être apportées explicitement dans un périmètre ultérieur. Aucune relance automatique d’audit ou de consultation.

STOP absolu après ce rapport : aucune commande Windows, élévation, modification Windows, création de compte ou coffre, ACL, credential, PostgreSQL, MAIN/TEST, R18-B/R20-B, opération CAT-B/CAT-C ou 143.C. Aucun lancement B2/B3/B4 ni déploiement persistant.

**R20-A : PARTIEL. R20-B : NON AUTORISÉ. R18-B : NO-GO. B1 : BLOCKED. Multiprocessus persistant : NO-GO.**

## 16. Traçabilité des fichiers

**Seul fichier créé : docs/audits/CONTRATS-DOCUMENTAIRES-143B-R20A-C7.md.** Aucun fichier existant modifié. Six sources relues dans l’ordre imposé et comparées intégralement au texte chargé au début C7 ; toutes restent identiques, notamment R20-A et C6. Les deux extraits de commandes cités correspondent exactement aux lignes R19 indiquées ; aucun champ ni outil inventé. Les liens internes identifient fichier/section/ligne et les limites des conclusions.

Contrôle documentaire : 16 sections C7 ; Q05/Q06 groupées ; trois écarts stables ; R20-A conservé avec ses 16 sections, A01–A10 NOT RUN, Q01/Q05/Q06/Q25 marquées et résultats historiques inchangés. Aucun secret reproduit, aucune commande Windows ou système lancée, aucun fichier exécutable ni script de remédiation créé. Accès fichiers documentaires, comparaison en mémoire et création du seul Markdown C7 ; aucune observation technique nouvelle.
