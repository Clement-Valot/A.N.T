# 142.A — Couverture complémentaire des effets du MVP

7–8 novembre 2026. Vérifications terminées, rapport proposé à validation. Résultats finaux et arrêt consignés en fin de document. Aucune certification PostgreSQL ou multiprocessus.

## 1. Sources et méthode

Sources confrontées : CAMPAGNES-CHROME-MVP-141Z (rapport intégral, tableaux et réserves), journaux A/B et traces authoritative, audit 141.T, rapports U/V/W/X/Y ; DECISION-LOG ; contrats M2.1 à M2.9, M2.6.1, M2.8.1, M2.12 et M2.13 ; code actuel core/data/protocol/service/projections/client ; tests ciblés cités ci-dessous et scripts Chrome existants.

Les journaux 141.Z confirment A : 356 acceptations, B : 357, chacune 110 transitions automatiques, GAME_ENDED manche 9. Ces campagnes ne sont **pas réexécutées** ici. Leurs captures de manche ne montrent que l'en-tête ; la capture finale B confirme notamment les 0 PM de rôle du Soldat/Officier/Général dans ce scénario. Les résultats rapportés auparavant ne sont pas comptés comme de nouvelles exécutions.

Hiérarchie : décision LOCKED postérieure applicable à la version de partie, contrat consolidé, puis code comme constat. M2.6.1 décrit encore les fausses valeurs manuelles : I/J ont versionné leur génération serveur. M2.10 contient l'ancien dénominateur 24 : M2.13 et 141X-R1 imposent 16. M2.8 incomplet est complété par M2.8.1. Aucun de ces documents anciens n'est réinterprété comme une nouvelle règle.

Le cahier V1 autonome reste non localisé. L'exhaustivité vis-à-vis d'un original absent n'est pas revendiquée.

Classement initial des preuves : **A** aucune preuve identifiée (pas affirmation universelle qu'aucun test n'a jamais existé) ; **B** moteur/service seulement pour l'effet précis ; **C** réseau réel sans effet démontré dans React ; **D** Chrome sans assertion du résultat précis ; **E** préconditions non réunies dans A/B. Plusieurs catégories peuvent coexister. MAJOR = preuve importante pour certification ; BLOCKING ne signifie pas forcément défaut moteur.

## 2. Inventaire initial exhaustif des réserves de 141.Z

| ID / réserve source | Préconditions / attente indépendante | Visibilité autorisée | Preuve initiale / catégorie | Risque / priorité |
|---|---|---|---|---|
| L01 Soldat : deux victoires et au plus une défaite | Seconde victoire réelle ; finalisation : +3 PM, sinon 0 | Compteurs serveur, PM seulement à la fin | soldier141.test, M2.13 ; B/E. A/B renforcée annulée, B une attaque perdante | Mauvais seuil final ; MAJOR |
| L02 Diplomate : protection sous attaque | Protection PREPARATION ; chaque attaque sur cible : −2 Force, charge perdue | Cible programmée au propriétaire, Force adverse non projetée | diplomat141.test « applies existing -2… » ; B/E | Charge sans effet ; MAJOR |
| L03 Espion : premier Intel bloqué | Deux Intel vers cible protégée : un seul bloqué, aucun carnet anticipé | Protection propre, pas de résultat d'interception ajouté à l'Espion | counter-intel141.test, Chrome U programmation seule ; B/D/E | Priorité/consommation ; MAJOR |
| L04 Clandestin : livraison effective | Programmation gratuite, vraie résolution/délivrance tardive | Carnet Espion seul, cible/type propres | clandestine141.test ; Chrome Q programmation/reprise seule ; B/D | Charge sans renseignement ; MAJOR |
| L05 Agent Double : couverture livrée ARMÉE/RÔLE | Deux Intel correspondants : une valeur fausse puis vérité ; aucune provenance | Valeur générée cachée au programmeur ; destinataire reçoit valeur seule | cover141.test, Chrome I programmation ; B/D/E | Fuite ou falsification répétée ; MAJOR |
| L06 Désinformation adverse livrée ARMÉE/RÔLE | Cible autre joueur ; une fausse valeur puis vérité, génération versionnée | Cible/type propres ; aucune provenance destinataire | disinformation141.test, Chrome J programmation ; B/D/E | Oracle/provenance ; MAJOR |
| L07 Mécanicien : deux réductions et bypass | Deux composants payants à −1, une exigence ignorée seulement, autres ingrédients obligatoires | Charges et coût propres | **Déjà couvert dans complément mobile 141.Z**, mechanic.browser assertions économiques ; D dans A/B seulement | Ne pas créer une fausse lacune globale ; MAJOR de non-régression |
| L08 Stratège : réduction/historique | Achat de carte planifiée : −1 minimum 0 ; échec connu si passage/autre acheteur | Historique propriétaire ; pas de prix privé adverse | market-powers-private.test, market-powers.browser ; résultat non asserté A/B : D | Économie/historique ; MAJOR |
| L09 Général : Commandements et score | Autre allié exécute ordre ; au plus 1/manche ; paire → 1 PM | Ordre public sans auteur, compteur propre | general141.test ; A/B activation seule : B/D | Double attribution ; MAJOR |
| L10 Saboteur : carte invendue intermanches | Même exemplaire, marqueur jusqu'au premier achat valide ; +1 unique | Programmation/résultat propres, aucune réserve privée | sabotage-persistence139.test, official-market-network 139.C ; C/E | Perte ou héritage sur autre exemplaire ; MAJOR |
| L11 Officier : deux missions terminées | Seconde mission accomplie et récompensée une fois ; +3 PM rôle fin | Missions propres puis débrief autorisé | Scoring moteur ; B/E. B a une seule mission terminée | Score final manquant ; MAJOR |
| L12 Recettes lourdes/interdites et fusion | Branches alternatives, cartes distinctes/UNIVERSAL, PM et alignement conservés | Recettes visibles et piles propres seulement | recipes-step113, intégration officielle ; heavy bypass mobile déjà prouvé ; B/C/E pour autres branches | Consommation/PM/duplication ; MAJOR |
| L13 Interactions de contre-mesures | JAMMER → Espion → couverture → désinformation → vérité, types FORCE/ROLE/ARMY | Pas d'exposition de la chaîne interne | counter-intel/cover/disinformation tests ; combinaisons non toutes Chrome : B/E | Consommation au mauvais niveau ; MAJOR |
| L14 Bonus de rôle autres branches | Prédicats Espion/Agent Double/Mécanicien/Saboteur, seuils négatifs, plafonds ; premier Intel livré du Diplomate : +1 pièce une fois | PM révélés à la fin, pièce personnelle à la livraison | core/complete-game/role tests ; non exhaustifs Chrome : B/D/E | Faux verdict « rôle couvert » ; MAJOR |
| L15 Toutes missions et recettes | 21 prédicats ; toutes définitions/branches utiles ; pas seulement une mission accomplie | Privé jusqu'à fin selon contrat | Tests structurés/collective history/recipes ; B/C, non exhaustifs Chrome | Couverture combinatoire ; MAJOR |
| L16 Courses, messages et canaux temporels | CAS perdant sans publication, replay unique, ACK perdu, sockets révoqués | Pas de secrets dans tiers/ACK/événements | Tests réseau U–Y appariés ; A/B non exhaustifs : C | Confidentialité/intégrité ; BLOCKING pour certification absolue |
| L17 Historiques et restauration ancienne persistante | Version historique inchangée ; inconnus non transformés en zéro | Champs anciens indisponibles explicites | legacy-powers Chrome mémoire ; tests inconnus Diplomate/combats ; PostgreSQL après arrêt NON TESTÉ | Fausse compatibilité ; BLOCKING pour déploiement |
| L18 Accueil autonome | Création/lobby/invitations navigateur | Authentification privée | Interface absente ; A | Pas de partie autonome sans opérateur ; BLOCKING hors MVP supervisé |
| L19 Onglet révoqué silencieux | Inactivité constatée au signal existant, pas de reprise automatique | Aucune nouvelle vue à l'ancien socket | Y corrigé après refus ; détection spontanée absente | Affichage ancien avant signal ; MINOR/limite protocole |
| L20 Référence V1 et outillage historique | Source originale et sélecteurs conformes | Sans objet | V1 absent ; ancien test Mécanicien corrigé dans Z | Réserve documentaire, tests anciens sensibles ; MINOR |

L01–L15 couvrent les lignes de rôles et le backlog « effets manquants » ; L16–L20 couvrent les limites transversales et le NOT TESTED historique explicite des sections 9/12/13 de 141.Z. Aucun « rôle attribué » n'est assimilé à un effet prouvé.

## 3. Scénarios complémentaires et traçabilité

### Intel, protection et Commandement

`tests/browser/intel-effects142.browser.mjs` : douze scénarios, chacun desktop 1440×900 et mobile 390×844. Les lanceurs mémoire existants produisent neuf identités légales, seed contrôlée, catalogue opt-in ; aucune ressource, GameView ou acceptation fabriquée. Missions et joueurs auxiliaires passent par WebSocket. **Le pouvoir évalué est programmé dans React**, puis la manche est résolue avec les vraies commandes ; destinataires authentifiés dans Chrome pour vérifier les carnets et leur stabilité après nouvelle connexion.

1. Contre-Intel : deux demandes ARMY, une seule livraison vraie.
2–5. Couverture et désinformation ARMY/ROLE : deux demandes, exactement une valeur fausse et une vraie ; chaque entrée contient uniquement attemptId, round, targetPlayerId, type, displayedValue.
6. Clandestin : renseignement supplémentaire réellement livré au carnet Espion, trois variantes ARMY/ROLE/FORCE (Force brute zéro en l'absence de construction).
7. Espion + couverture : premier bloqué, renseignement restant falsifié ; charge de protection zéro, charge de couverture un.
8. JAMMER + Espion + couverture : aucune livraison ; charges d'activation non remboursées à la nouvelle manche.
9. Diplomate : Soldat sans carte attaque un joueur sans carte protégé ; passif +1 contre pénalité −2, défaite et transfert réel. Cible : +1 transfert +1 revenu ; attaquant : −1 transfert +1 revenu. La valeur −2 elle-même est comparée au contrôle sans protection dans le test moteur existant, pas exposée par React.
10. Général : plusieurs alliés font EXERCISE, exactement un Commandement ; compteur zéro chez les autres, valeur un affichée/restaurée chez le Général.

Tous : carnet vide avant fermeture de fenêtre ; aucune donnée de provenance dans les vues, aucun carnet chez le témoin ; même enveloppe rejouée après remplacement, duplicate sans changement de propre état/version depuis la nouvelle connexion. Le changement de présence préalable est distingué du rejeu.

### Marché : effet négatif, persistance, effet positif

`market-effects142.browser.mjs`, deux formats : planification et sabotage de carte depuis React ; ACK sabotage coupé, récupération exacte ; tous passent le Marché de manche 1. La planification est sans effet ; le sabotage reste en attente. En manche 2, la **même instance** est encore visible. Nouvelle planification, achat depuis React : base 1 + sabotage 1 − planification 1 = **1 pièce**, solde 5 → 4. Un seul résultat APPLIED pour le sabotage ; historique Stratège avec un NO_EFFECT puis un APPLIED/économie 1. Captures et journal chiffré, sans identifiants de session.

### Scores de rôle : snapshot ciblé déclaré

`effect-score-server142.test.mjs` et `effect-scores142.browser.mjs` : la fixture dérive de officerFixture (distribution légale), round 9, et prépare explicitement Soldat avec une victoire antérieure, Général avec un Commandement, Officier avec Baptême du feu déjà récompensé (2 PM), Préparation méthodique non terminée et un exercice antérieur. Ce sont des **préconditions synthétiques déclarées**, pas huit manches prétendument jouées.

Vraie restauration JSON dans InMemory, projection et transport réels. Attaque renforcée du Soldat depuis React, victoire réelle contre Mécanicien sans carte ; EXERCISE de l'Officier/alliés, seconde mission récompensée, deuxième Commandement. Huit Vérités auxiliaires sans révélation ; neuvième depuis React. Le serveur donne Soldat **3 PM rôle**, Officier **4 PM missions + 3 PM rôle**, Général **1 PM rôle** ; écran final et reconnexion Chrome contrôlés. L'hôte vérifie aussi les compteurs persistés, pas seulement les textes.

### Recettes officielles

`recipe-server142.test.mjs` et `recipe-effects142.browser.mjs` : fixture officielle opt-in à seed sélectionnée pour Bombardier Furtif et Jugement Dernier visibles ; inventaire des 117 instances vérifié avant/après. Trois piles historiques déclarées, chacune un composant UNIVERSAL et une arme (NAVAL, UNIVERSAL, UNIVERSAL), et deux composants UNIVERSAL libres. Instances retirées de leur ancien emplacement, jamais copiées ; PM initial 6 ; solde préparé 8. Pas de prétention que ces possessions ont été acquises dans Chrome.

Les achats évalués restent soumis au tour, au prix et à la recette du moteur. La seconde branche du Bombardier consomme deux composants distincts en manche 5 (8 → 5 pièces, 6 → 10 PM cartes). Une vraie résolution puis préparation conduisent à la manche 6 : Jugement Dernier requiert trois armes distinctes, affectables AIR/NAVAL/LAND ; coût zéro, 10 → 20 PM cartes, pile finale de 16 PM dont six cartes consommées. Les armes/ingrédients consommés restent dans la pile fusionnée. L'alignement NAVAL vaut un avant/après : UNIVERSAL seul n'ajoute rien, l'arme NAVAL consommée continue de compter. Aucune extension de projection pour voir l'historique caché : consumedCardCount est vérifié côté client, identités physiques et alignement côté hôte.

## 4. Confidentialité et portée

| Surface | Vérification nouvelle / complément existant | Limite |
|---|---|---|
| Carnet | Propriétaire uniquement ; pas de provenance, résultat bloqué non livré, témoin vide | Valeur fausse seulement connue du conducteur des comptes fictifs ; aucune attribution réelle divulguée |
| Piles | ownStacks de l'acheteur seulement ; adversaires vides dans fixture recettes | Historiques physiques contrôlés côté serveur de test |
| Versions / replay | Version stable pendant replay ; état propre et charge inchangés | Présence déconnexion/reconnexion peut faire deux incréments légitimes avant replay |
| CAS / messages / ACK | Régressions appariées existantes U–Y, soldier141, military-sabotage141, official-market-network réexécutées | Ne pas présenter les nouveaux tests de carnet comme une preuve exhaustive d'indiscernabilité temporelle |
| Score | Pas de rolePM/débrief avant finalisation, valeurs finales serveur | Seuils préparés, pas nouvelle campagne complète |
| Historique | Fixtures JSON, version conservée ; tests legacy et inconnus existants | Aucun accès ni essai sur sauvegarde PostgreSQL réelle |

## 5. Fichiers du lot

Uniquement tests et documentation :

- tests/browser/intel-effects142.browser.mjs
- tests/browser/market-effects142.browser.mjs
- tests/browser/effect-score-server142.test.mjs
- tests/browser/effect-scores142.browser.mjs
- tests/browser/recipe-server142.test.mjs
- tests/browser/recipe-effects142.browser.mjs
- ce rapport et preuves sous artifacts/step142A/.

Aucun fichier de production, contrat, règle, dépendance ou configuration modifié. Les tests historiques restent conservés.

## 6. Résultats finaux, matrice finale et arrêt

| Vérification exécutée dans 142.A | Résultat |
|---|---|
| Vitest ciblés finaux | **262/262 PASS**, 12 fichiers : recettes, Intel, pouvoirs, scores, CAS et deux préflights nouveaux |
| Suite Vitest complète | **1 430/1 430 PASS**, 83 fichiers, 25,86 s ; deux tests supplémentaires par rapport à 141.Z |
| Réseau dédié final | **39/39 PASS**, official-market-network 36 et reconnection-network 3, 14,85 s ; sockets réels, dépôts mémoire |
| TypeScript final | **PASS**, `pnpm.cmd exec tsc --noEmit`, code 0, aucune émission |
| Chrome nouveaux effets | **30 parcours distincts PASS** : 15 scénarios × desktop/mobile |
| Chrome non-régression | **6 parcours distincts PASS** : Mécanicien et historiques indisponible/partiel × desktop/mobile |
| Total Chrome distinct finalement vert | **36**, obtenus dans plusieurs commandes ; pas une exécution unique de 36, ni 36 parties complètes |

Exécutions Chrome finales pertinentes : 20/20 (dix premiers effets Intel/protection/Général), 6/6 (clandestin ARMY/FORCE/ROLE, dont deux déjà comptés), 4/4 (scores/Marché), 8/8 (recettes/Mécanicien/historiques), puis 4/4 (historiques Marché et recettes ouverts) et 2/2 (cohérence finale de la fixture scores). Les relances ne sont pas additionnées comme de nouveaux scénarios. Les 39 tests réseau existants sont inclus dans la suite complète, pas ajoutés au total Vitest.

Dernière correction purement documentaire du résumé de test recettes : `initialRound: 5` et `round: final.round` remplacent un champ de manche codé à 5. **Deux parcours recettes relancés et réussis en 24,6 s** après cette correction ; aucun comportement de jeu ou assertion métier changé. Les 30 journaux des nouveaux effets ont également été relus automatiquement et portent tous PASS. Le contrôle processus/ports a été renouvelé après cette dernière relance.

### Incidents et défauts

Historique conservé dans [incidents-outillage.md](../../artifacts/step142A/incidents-outillage.md). Aucun échec ancien supprimé, aucun `skip`/`it.fails` ajouté pour masquer une lacune, aucun timeout augmenté. Échecs rencontrés : filtrage cmd, lecture asynchrone sans await, ligne résiduelle de helper, sélecteur CSS ambigu, attentes erronées de présence et d'EXERCISE, préparation d'instance déjà visible, synchronisation des auxiliaires et tentative de deuxième achat dans une même manche. Corrections limitées aux nouveaux tests ; **aucun défaut de production nouveau reproduit**. Ces incidents ne constituent donc pas un test rouge moteur justifiant une correction de gameplay.

### Matrice finale des réserves

| ID | Résultat final 142.A | Lacune restante exacte |
|---|---|---|
| L01 | **PASS** seuil positif dans Chrome, score serveur 3 | Branches négatives deux défaites/seule victoire : Vitest, pas nouvelles campagnes Chrome |
| L02 | **PASS** activation React, combat/transfert réel ; différence −2 couverte moteur | Plusieurs attaquants simultanés : testé moteur, pas nouveau Chrome |
| L03 | **PASS** premier blocage et livraison restante, propriétaire/carnet/reconnexion | Pas de preuve de tous les ordres temporels possibles |
| L04 | **PASS** trois types livrés dans Chrome | Toutes permutations avec désinformation et blocages non exhaustives |
| L05–L06 | **PASS** livraison ARMY/ROLE, une falsification seulement, pas de provenance | Versions anciennes à contrat manuel ne sont pas corrigées ni certifiées par ces tests |
| L07 | **PASS** non-régression Chrome desktop/mobile avec véritables débits, charge unique et ACK perdu | Score final de rôle Mécanicien trois armes : pas de nouveau Chrome dédié |
| L08 | **PASS** échec par passage puis réduction réelle et historique restauré | Autre acheteur/autre carte et prix plancher : tests moteur/service, pas nouveau Chrome dédié |
| L09 | **PASS** un point maximum par manche et paire → 1 PM final | Autres ordres et plafond 3 PM : Vitest, pas nouveau Chrome dédié |
| L10 | **PASS** instance invendue conservée, premier achat React en manche suivante et résultat unique | Trois manches invendues/refus/CAS et achats automatiques : moteur/réseau, pas nouvelle campagne complète |
| L11 | **PASS** deuxième mission récompensée puis bonus de rôle final dans Chrome | Fixture avec première mission déjà acquise : ne prouve pas les deux accomplissements depuis la manche 1 dans React |
| L12 | **PASS** branche lourde, refus, Jugement Dernier/UNIVERSAL, fusion et PM, alignement hôte, ACK perdu | Toutes les branches des 87 définitions ne sont pas parcourues dans Chrome |
| L13 | **PASS** JAMMER + Espion + couverture et Espion avant couverture ; trois types clandestins | Combinaisons légales restantes, notamment désinformation après blocage, encore **NOT TESTED dans ces nouveaux Chrome** ; tests moteur existants préservés |
| L14 | **PARTIEL** seuils Soldat/Officier/Général ajoutés ; Stratège gagnant/non-gagnant et Diplomate déjà visibles dans Z | Passifs Espion/Agent Double, condition d'armes Mécanicien, succès contrefactuel Saboteur, assertion dédiée de première pièce Intel du Diplomate : **NOT TESTED exhaustivement dans Chrome** |
| L15 | **PARTIEL** missions tempo/combat et construction représentative | 21 missions et toutes recettes : **NOT TESTED exhaustivement dans Chrome**, aucune généralisation depuis les cas verts |
| L16 | **PASS pour les courses/observations testées**, tests appariés réseau réexécutés | Indiscernabilité de tous canaux temporels et tous croisements : **NON PROUVÉ** |
| L17 | **PASS** restauration mémoire d'historiques privés partiels/indisponibles | Reprise PostgreSQL après arrêt : **BLOCKED par le périmètre**, aucune autorisation d'accès à données partagées ; besoin d'un environnement dédié ultérieur |
| L18 | **ABSENT**, inchangé | Lobby autonome : hors couverture d'effets, lot produit séparé nécessaire |
| L19 | **Limite connue**, inchangée | Notification spontanée de révocation : nouveau cadrage protocolaire nécessaire, pas ajoutée ici |
| L20 | **Réserve maintenue** | Original V1 absent ; aucun texte externe reconstitué |

Les variantes restantes sont identifiées comme NOT TESTED ou NON PROUVÉ, **pas BLOCKED artificiellement parce qu'elles demanderaient davantage de scénarios**. Les cas représentatifs à risque prioritaire ont été exécutés ; cette matrice ne prétend pas épuiser la combinatoire des règles.

## 7. Captures et preuves

Preuves nouvelles sous `artifacts/step142A/{desktop,mobile}/{counter,cover-ARMY,cover-ROLE,disinformation-ARMY,disinformation-ROLE,clandestine,clandestine-FORCE,clandestine-ROLE,counter-cover,jammer-cover,diplomat,general,market,scores,recipes}/` : confirmations, programmations, carnets, scores, recettes et journaux expurgés. Les deux hôtes ajoutent un résumé authoritative contrôlant les compteurs ou les 117 instances. Pas de snapshot complet, jeton ou URL de session.

- [Journal de livraison falsifiée](../../artifacts/step142A/desktop/cover-ARMY/journal.json)
- [Commandement privé mobile](../../artifacts/step142A/mobile/general/04-commandment.png)
- [Historique sabotage déclenché en manche 2](../../artifacts/step142A/mobile/market/06-sabotage-applied.png)
- [Recette Jugement Dernier mobile](../../artifacts/step142A/mobile/recipes/03-jugement.png)
- [Résumé authoritative des recettes](../../artifacts/step142A/desktop/recipes/authoritative-summary.json)
- [Scores finaux ciblés](../../artifacts/step142A/desktop/scores/02-final.png)

Copies des preuves de non-régression **réellement renouvelées dans ce lot** sous `artifacts/step142A/non-regression/legacy-{desktop,mobile}` et `mechanic-{desktop,mobile}`. Les anciens fichiers de résultats non renouvelés ne sont pas copiés. Ces tests ne sont pas de nouveaux tests unitaires.

Revue visuelle effectuée des captures de carnet bloqué, Commandement mobile, historique sabotage développé, sélection et recette Jugement Dernier desktop/mobile, ainsi que du classement B antérieur. Les détails sont ouverts par clic réel dans les nouveaux tests. Texte et boutons lisibles, pas de débordement horizontal détecté sur les pages contrôlées. Les captures seules ne remplacent pas les assertions de valeurs et de transport.

## 8. Verdict et backlog proposé, sans exécution

| Objet | Verdict |
|---|---|
| Parcours exploratoire supervisé sur nouvelles parties mémoire, avec effets ciblés décrits | **GO**, couverture renforcée par de vrais effets, sans défaut de production nouveau établi |
| Certification navigateur exhaustive de tous effets, missions, recettes et croisements | **NO-GO** : L12–L16 comportent encore des branches explicitement non prouvées |
| MVP autonome avec création/lobby sans opérateur | **NO-GO**, L18 inchangé |
| Déploiement persistant multiprocessus | **NO-GO indépendant** : propriété exclusive distribuée du scheduler/sessions et validation PostgreSQL hors périmètre |

Proposition 142.B, soumise à validation :

1. **MAJOR/P1** : seuils négatifs de rôle et passifs Espion/Agent Double/Mécanicien/Saboteur dans Chrome, avec attentes indépendantes et finalisation réelle. Compléter les interactions de désinformation après blocage sans étendre leur visibilité.
2. **MAJOR/P1** : planification autre acheteur/prix plancher, recettes de même famille et cartes liées représentatives ; prioriser des branches différentes plutôt que recopier 87 tests identiques.
3. **MAJOR/P1** : mission collective avec participation réelle et six combats intermanches depuis React, puis absence de deuxième récompense. Scoring simultané de Campagne parfaite : conserver les références LOCKED et tests actuels.
4. **BLOCKING hors banc** : environnement persistant dédié, propriété exclusive et cycle arrêt/reprise ; aucune utilisation de MAIN/TEST ni de PostgreSQL partagé implicitement autorisée.
5. **Produit séparé** : cadrage lobby autonome et notification d'onglet silencieux ; original V1 à fournir pour conformité documentaire exhaustive.

Il s'agit d'un backlog proposé ; aucune correction ni campagne 142.B engagée.

## 9. Commandes et isolation finale

Exécutions principales, avec `pnpm.cmd` et approbations normales ; aucune modification d'ExecutionPolicy :

```powershell
pnpm.cmd exec playwright test tests/browser/intel-effects142.browser.mjs
pnpm.cmd exec playwright test tests/browser/intel-effects142.browser.mjs --grep clandestine
pnpm.cmd exec playwright test tests/browser/market-effects142.browser.mjs tests/browser/effect-scores142.browser.mjs
pnpm.cmd exec playwright test tests/browser/recipe-effects142.browser.mjs tests/browser/mechanic.browser.mjs tests/browser/legacy-powers.browser.mjs
pnpm.cmd exec playwright test tests/browser/market-effects142.browser.mjs tests/browser/recipe-effects142.browser.mjs
pnpm.cmd exec playwright test tests/browser/effect-scores142.browser.mjs
pnpm.cmd exec vitest run
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts
pnpm.cmd exec tsc --noEmit
```

Le ciblé final de 262 tests comprend recipes-step113, counter-intel141, cover141, disinformation141, diplomat141, general141, market-powers-private, sabotage-persistence139, soldier141, strategist-recovery141 et les deux nouveaux hôtes. Aucun navigateur ou résultat réseau simulé présenté comme une preuve Chrome. Les tests SQL existants de la suite utilisent leur stockage de test indépendant simulé, pas une connexion PostgreSQL réelle. Les trois tests historiques reconnection-network utilisent leur port loopback éphémère existant ; les nouveaux parcours utilisent uniquement 3102/5174.

Bancs créés explicitement en mémoire, paramètres PG retirés des enfants, aucune lecture de sauvegarde MAIN/TEST, aucune connexion PostgreSQL partagée ou création persistante. Les fixtures de seuils/recettes sont restaurées via le vrai chemin de test attesté InMemory ; aucune GameView injectée dans React. Horloge contrôlée existante dans ces hôtes de fixtures ; les durées et le scheduler ne sont pas modifiés. Les autres lancements réutilisent les lanceurs mémoire existants.

Tous les runners sont terminés. Seuls les enfants créés ont été arrêtés par IPC ou fichier de contrôle privé de test. Manifestes de sessions temporaires nettoyés ; aucune fermeture globale de Node/Chrome. Contrôle CIM final en lecture seule : **0 processus serveur/client isolé résiduel**, **0 Chrome à profil Playwright résiduel**. Contrôle final des listeners, vérifié séparément en JSON pour éviter le formatage mixte PowerShell :

| Port | État final |
|---|---|
| 3000 MAIN | En écoute, PID **7336**, identique au contrôle initial |
| 3001 TEST | En écoute, PID **5860**, identique au contrôle initial |
| 5173 historique | En écoute, PID **18360**, identique au contrôle initial |
| 3102 / 5174 | **Libres** |

**MAIN/TEST préservés.** Aucune intervention sur leurs parties, aucun redémarrage, migration, raccordement du scheduler historique, multiprocessus, catalogue, dépendance, règle ou code de production modifié.

**STOP après 142.A. Rapport présenté à validation ; 142.B non engagé.**
