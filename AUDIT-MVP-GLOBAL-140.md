# Étape 140 — Audit global de clôture du MVP fonctionnel

Date : 03/11/2026. Audit du dépôt actuel, après validation de 139.A/B/C. **Seul ce rapport est créé. Aucun code, test, configuration, dépendance, règle ou schéma modifié.**

## 1. Conclusion et trois verdicts indépendants

| Périmètre | Verdict | Justification et limite |
|---|---|---|
| 1. MVP fonctionnel dans le banc mémoire isolé | **GO CONDITIONNEL** | Le parcours authoritative à neuf joueurs atteint GAME_ENDED, y compris neuf absents dès le draft si le scheduler mémoire est explicitement activé. Marché, règles de combat, pouvoirs, scores et confidentialité disposent de tests. Ce GO concerne le socle et les parcours automatisés identifiés : il ne certifie ni toutes les combinaisons de gameplay ni un parcours humain complet. Catalogue officiel et scheduler restent opt-in, un seul propriétaire mémoire, états fictifs. |
| 2. MVP multijoueur utilisable en navigateur, avec le gameplay demandé | **NO-GO** | Le client permet un parcours simplifié et un Marché réellement joué dans Chrome. Il ne permet pas de choisir ATTACK, DEFENSE, JAMMER, INTEL_FORCE ou INTEL_ROLE et n'expose pas plusieurs pouvoirs de préparation. Une partie finissant par EXERCISE/PASS n'est pas une validation du MVP complet. Aucun parcours Chrome neuf manches → Vérité → classement n'est présent dans les scénarios examinés. |
| 3. MVP déployable avec persistance et plusieurs processus | **NO-GO** | CAS et création insert-only sont présents, mais ni propriété exclusive multiprocessus, ni coordination des hubs/sessions, ni scheduler historique raccordé. PostgreSQL réel, crash/reprise et audit durable atomique ne sont pas certifiés par les tests simulés. Le lanceur est local, pas une plateforme de déploiement durcie. |

Un test humain supervisé du sous-ensemble existant dans le banc mémoire reste envisageable ; ce n'est pas le GO du deuxième périmètre. Aucun de ces verdicts n'autorise une activation sur MAIN/TEST.

## 2. Sources, méthode et hiérarchie

Priorité : décisions LOCKED postérieures applicables, contrats validés non supplantés, référentiels de données validés, puis rapports historiques. Le code et les assertions prouvent un comportement, pas sa légitimité réglementaire.

Références examinées :

- [Journal LOCKED](../decisions/DECISION-LOG.md), notamment règles MVP-9, M2.13, décisions Marché, P1–P6, restriction du scheduler mémoire, 138-R1/R2/R3 et 139-R4.
- Contrats `docs/technical/M2.1` à `M2.13` pertinents : préparation, Marché, militaire, accusations, renseignement, rôles, missions, fin de partie ; M3.4, M3.5, M3.7 et contrats WebSocket. Les points de code précis sont indexés ci-dessous.
- [Audit 132](../market/AUDIT-COMPLETUDE-MARCHE-MVP-132.md), [133](../market/REPRODUCTION-SABOTAGES-133.md), [134](../market/CORRECTION-SABOTAGES-134.md), rapports 135 et [135.B](../market/ARBITRAGE-TIMEOUTS-135B.md), [135.C/A](../market/TIMEOUTS-PERSISTANCE-135C-A.md), [135.C/B](../market/TIMEOUTS-RACCORDEMENT-135C-B.md), [135.C/B.1](../market/TIMEOUTS-ISOLES-135C-B1.md).
- [136](../market/POUVOIRS-REACT-136.md), [136.A](../market/POUVOIRS-PRIVES-136A.md), [136.B](../market/POUVOIRS-REACT-136B.md), [136.B.1](../market/POUVOIRS-REACT-136B1.md), [137](../market/AUDIT-CLOTURE-MARCHE-MVP-137.md), [138](../market/ARBITRAGES-REGLES-138.md).
- [139.A](../missions/OFFRES-ADMISSIBLES-139A.md), [139.B](../missions/TIMEOUT-MISSIONS-139B.md), [139.C](../market/SABOTAGE-PERSISTANCE-139C.md), catalogue et contrats TypeScript actuels.

**Limite documentaire : le cahier de référence V1 intégral et les sources M1 autonomes ne sont pas retrouvés dans les documents du dépôt recherchés par nom.** Leurs règles sont citées par les contrats disponibles ; cela ne remplace pas une lecture de l'original absent. Les contrats autonomes M2.3.1/M2.3.2 ne sont pas retrouvés ; M2.4 documente l'intégration M2.3.1. Une conformité exhaustive au cahier absent est donc **non vérifiable**. Aucun contenu manquant n'est reconstruit.

### Index de preuves

Les chemins suivants sont relatifs à la racine du dépôt.

| Réf. | Implémentations et tests identifiables |
|---|---|
| C1 | `packages/game-data/src/index.ts`, `market-catalogue.ts` ; `market-catalogue.test.ts` ; `packages/game-core/src/official-market-stock.ts` et son test |
| C2 | `packages/game-core/src/index.ts` : createGame, startGame, dealMissionDrafts, selectMissionDraft, beginRound, advanceRoundEnd, projectGameView ; `mission-offers.ts`, `mission-offers139.test.ts` |
| C3 | Même index : recipeSatisfied, matchRequirement, marketPurchaseCost, purchaseMarketCard, timeoutMarket ; `recipes-step113.test.ts`, `regressions-step87.test.ts`, tests serveur `official-market*.test.ts` |
| C4 | Même index : commandes de pouvoirs, préparation, militaire, renseignement, accusations ; `market-power-history.ts` ; tests `regressions-step104`, `sabotage133`, `sabotage-loss133.repro`, `market-powers-private`, `sabotage-persistence139` |
| C5 | Même index : validateCombats, snapshotCombats, resolveCombats, resolveCombatTransfers, evaluateAndRewardMissions, resolveFinalScoring, revealDebrief ; tests moteur index/régressions, serveur `collective-combat-history`, `automatic-phases`, `nine-rounds`, `complete-game`, `finalization` |
| C6 | `apps/server/src/index.ts` : AuthoritativeGameService.execute/expireDeadline/reconnect, ConnectionHub ; `transport.ts`, `http.ts` ; tests `security`, `transport`, `command-idempotence`, `reconnection`, `reconnection-network` |
| C7 | Serveur `deadline-policy.ts`, `deadlines.ts`, `mission-timeout.ts`, `isolated-scheduler.ts`, `isolated-server.ts` ; tests `deadlines`, `strategist-timeout`, `isolated-scheduler`, `mission-timeout139`, `official-market-network` |
| C8 | Serveur `persistence.ts`, `local-game-creation.ts`, `local-test-game.ts`, `round-end-admin-cli.ts` ; `scripts/dev-server.ts`, `resume-round-end.mjs` ; tests `local-game-creation`, `round-end-admin`, `official-market-integration` |
| U1 | `apps/client/src/main.tsx`, `MarketPanel.tsx`, `MarketPreparation.tsx`, `MarketRecipe.tsx`, `MechanicMarket.tsx`, `MarketPowersPanel.tsx`, helpers et tests `market*`, `mechanic` |
| U2 | Client `MilitaryPanel.tsx`, `military.ts`, `AccusationPanel.tsx`, `accusation.ts`, `IntelNotebookPanel.tsx`, `TruthPanel.tsx`, `FinalResultsPanel.tsx` et leurs tests |
| U3 | Client `view-sync.ts`, `command-recovery.ts`, intégration main, tests `view-sync`, `command-recovery`, `market-command` |
| B1 | `tests/browser/market.browser.mjs`, `mechanic.browser.mjs`, `market-powers.browser.mjs`, `legacy-powers.browser.mjs` ; Chrome local desktop/mobile dans `playwright.config.mjs` |

## 3. Matrice de complétude

Statuts employés : **IT** = implémentée et testée dans le périmètre indiqué ; **IIT** = implémentée mais insuffisamment testée ; **PART** = partiellement implémentée ; **ABS** = absente ; **NV** = non vérifiable. Un statut IT moteur ne vaut pas IT navigateur.

| Fonctionnalité / référence de règle | Moteur et serveur : état réel | React / preuve utilisateur | Statut global et priorité |
|---|---|---|---|
| Création MVP-9, identités, trois armées — M2.1, journal | C2/C8 : neuf joueurs, répartition des armées et six rôles spéciaux uniques parmi huit + trois Soldats. Les neuf types de rôles ne sont donc pas tous présents simultanément. Tests moteur/création. | Connexion par identifiant/jeton ; aucun lobby navigateur de création/invitation neuf personnes trouvé. | **PART**, P1 pour un accès autonome ; lanceur supervisé possible. |
| Création concurrente / restauration | C8 : INSERT ON CONFLICT DO NOTHING ; conflit explicite, restauration distincte de création, pas de conversion catalogue. Tests SQL simulé et mémoire. | Pas outil de création utilisateur. | **IT** en simulation ; **IIT** sur PostgreSQL réel, P0/P1 déploiement. |
| Offres et choix des missions — 138-R3, M2.2 | C2 : offre 3/4, paire admissible garantie à la création, deux missions distinctes, au plus une collective. 21 tests 139.A dont générations multiples et combinaisons. | main : choix privé et SELECT_MISSIONS, restauration du verrou. Pas preuve Chrome complète dédiée au draft. | **IT** moteur ; **IIT** navigateur, P1 validation. |
| Absence au draft — 138-R1, 139-R4 | C7 : 90 s communs, tirage uniforme dans les paires privées admissibles, événement privé avec tirage stable, CAS ; 23 tests 139.B + réseau. | Pas besoin d'un client connecté pour expirer. | **IT**, exclusivement mémoire opt-in. Ancienne offre impossible : blocage explicite, pas réparation. |
| Neuf manches et fin — M4.6/M4.7 | C5/C7 : PREPARATION à chaque manche, phase Vérité après 9, jamais 10 ; finalisation après neuf soumissions/fallbacks, un CAS par commande avec orchestration. Trois tests neuf manches, sept tests de partie complète, scénario neuf absents dès le draft. | Panneaux correspondants présents ; aucun Chrome neuf manches et classement. | **IT** service ; **IIT** parcours utilisateur complet, P1. |
| Préparation verrouillée — étape 105 | C4 : garde preparation.ready appliquée aux pouvoirs, refus avant mutation, tests de régression 104. | PASS, contre-renseignement Espion et couverture Agent Double ; pouvoirs Marché dédiés. | **IT** verrou ; **PART** ensemble des actions accessibles. |
| Catalogue officiel — décisions 110–117 | C1 : 87 définitions, 24 quantités zéro, 117 instances, 63/27/18/9 ; seed serveur, mélange par catégorie, stock conservé ; tests de conformité indépendants. | Affiche uniquement cartes projetées, prix/PM/familles/recettes, ressources propres. Chrome B1. | **IT** ; officiel toujours opt-in, pas activation par défaut. |
| Marché et construction — M2.3, décisions 113/116 | C3 : achats atomiques, ingrédients distincts, alternatives OU, UNIVERSAL, cartes liées au construit, Jugement Dernier, fusion et maintien des PM ; invendus conservés et seul emplacement acheté rempli. | Sélection de carte/piles, confirmation et refus, B1 réellement réseau. | **IT** parcours représentatifs ; **IIT** Chrome arsenaux/Jugement Dernier, P2. |
| Économie / prix | C3 : modificateurs autoritaires, solde vérifié, débit au CAS, rejet sans effet. Tests refus/dupliqués/races. | Coût reçu, aucune validation de recette concurrente côté React. | **IT** dans les cas testés, pas toutes combinaisons possibles. |
| Mécanicien — M2.8.1 et décisions | C3/C4 : deux remises composants, bypass d'un emplacement avec charge unique, recettes restantes contrôlées. | U1 et B1 : remise/bypass/refus/charge/reprise, desktop/mobile. | **IT**, couverture représentative. |
| Stratège Marché — M2.3.1/136 | C4 : trois charges, une programmation PREPARATION/manche, −1 minimum zéro, historique privé. | U1, B1 : programmation, confirmation, résultat, reconnexion. | **IT** ; résultat négatif surtout tests mémoire, P2 Chrome. |
| Saboteur Marché — M2.3.1, 138-R2 | C4 : deux usages Marché, jetons partagés distincts, carte/joueur +1. Marqueur physique conservé, CAS perdant/refus/PASS sans consommation. 14 tests dédiés 139.C + réseau. | U1/B1 : deux ciblages, verrous, historique ; aucune nouvelle UI nécessaire pour R2. | **IT**. La durée de carte n'est **plus ouverte**. |
| Soldat — passif et attaque renforcée | C4/C5 : +1 Force, attaque +2 une fois, validation et scoring. Commande SOLDIER_BOOSTED_ATTACK côté protocole/service. | Attaque ordinaire et renforcée non proposées. | **PART**, P1. |
| Diplomate — protection et passifs | C4/C5 : DIPLOMAT_PROTECT et effets/renseignement, historique d'attaque alliée pour score final ; régressions 87. | Pas de formulaire de protection. | **PART**, P1. |
| Général — ordre et PM | C4/C5 : GENERAL_ORDER, résolution différée, compteurs, PM plafonnés. | Aucun formulaire d'ordre. | **PART**, P1. |
| Espion — contre-renseignement / clandestin | C4 : SPY_COUNTER_INTEL et SPY_CLANDESTINE_INTEL, blocages, charges ; couverture moteur inégale selon scénario. | Contre-renseignement dans main ; réseau clandestin absent. | **PART**, P1 ; état privé à auditer avant UI fiable. |
| Agent Double — couverture / désinformation | C4 : couverture et désinformation, consommation et livraison avec valeur reçue sans provenance interne. | Couverture accessible ; DOUBLE_AGENT_DISINFORMATION sans formulaire. | **PART**, P1. |
| Officier de renseignement | C2/C4 : quatrième offre, INTEL_OFFICER_REPLACE_MISSION, conditions et score. | Quatrième offre affichable ; aucune interaction de remplacement retrouvée. | **PART**, P1. |
| Saboteur militaire / réparation | C4/C5 : SABOTEUR_MILITARY, pile admissible tirée côté serveur, −2 ; REPAIR_SABOTAGE à 1 pièce et verrous. | Ni sabotage militaire ni réparation proposés. | **PART**, P1 ; vieux tests insuffisants seuls. |
| Militaire : sept actions — M2.4 | C4 : ATTACK, DEFENSE, JAMMER, INTEL_FORCE, INTEL_ROLE, INTEL_ARMY, EXERCISE reconnus et servis. | U2 : union MilitaryChoice et guard limités explicitement à **INTEL_ARMY / EXERCISE**. | **PART**, P1 bloquant la jouabilité complète. |
| Combats / défense — M2.7/M2.13 | C5 : snapshots de Force, alignement +1 par instance construite liée à l'armée réelle, défense +2, Soldat/sabotage/protection, égalités cycliques, transferts plafonnés, compteurs. `snapshotCombats(current,{})` utilise les valeurs LOCKED internes. | Pas sélection d'attaque/défense ; GameView ne livre pas de journal complet de combats ni bilan personnel détaillé dédié. | **IT** moteur pour cas testés ; **PART** utilisateur, P1. |
| Renseignement et carnet — M2.6/136 | C4/U2 : FORCE/ROLE/ARMY, coûts 1/2/3, JAMMER et contre-mesures, livraison différée ; carnet propre projeté. | INTEL_ARMY seulement à programmer, carnet tous types reçus. | **PART** programmation, **IT** carnet/rendu simulé. |
| Accusations et intervention Stratège — M2.5/B2.1 | C4 : accusations simples/combinées, conversion BOTH, pénalités, verrous, sélection par attackerId ; intervention requise et PASS indépendant. | U2 : formulaires, confirmation, cible, charges et restauration, tests React. Pas Chrome spécifique trouvé. Résultats détaillés de résolution non exposés comme journal dédié. | **IT** contrats/rendu testé ; **IIT** parcours réseau/Chrome humain, P1. |
| Missions : progression/récompenses — M2.9 | C5 : 21 prédicats, récompenses uniques ; cumul des combats et participation pour M_COLLECTIVE_01, historique persistant ; Campagne parfaite refuse 3e victoire/2e défaite simultanées. Régressions 104 et 13 tests cumul. | Missions privées affichées ; progression fine chiffrée pas systématiquement projetée. | **IT** cas couverts ; **IIT** toutes missions sur une partie riche réelle, P1/P2. |
| Vérité, calcul, classement — M2.13 | C5 : huit cibles uniques, réponses privées verrouillées ; +1/−1 par armée et rôle sans bonus combiné. PM = 0 si raw≤0 sinon max(1,floor(raw×5/16)). Rangs 1,1,3. | U2 : formulaire et classement reçus, débrief identités uniquement GAME_ENDED ; tests truth/final-results. | **IT** service/rendu ; **IIT** navigateur complet, P1. |
| Confidentialité globale — M3 et décisions privées | C2–C7 : projection par destinataire, pas GameState envoyé, missions/ressources/actions/carnets/journaux propres seulement, forces adverses cachées ; hypothèses Vérité privées. Attaquant/cible révélés uniquement au Stratège admissible. | Données reçues seules utilisées ; tests croisés et vrais sockets. | **IT** périmètres testés ; pas audit de sécurité externe/exhaustif. |
| Connexions concurrentes — décision 129 | C6 : un socket actif par joueur/partie ; ancien refusé, fermeture tardive sans déconnecter nouveau, ACK privé tardif masqué ; commande déjà engagée peut committer. | U3 et B1 : remplacement/reconnexion/reprise ; pas forcément notification spontanée de révocation au vieil onglet. | **IT** mono-processus ; **ABS** coordination globale multiprocessus. |
| CommandId/CAS/récupération | C6/U3 : déduplication avant version, un CAS gagnant ; enveloppe incertaine conservée en mémoire et reprise explicite. | Marché/pouvoirs avec pending guard et récupération ; autres panneaux ont gardes mais pas tous le même parcours de reprise explicite. | **IT** périmètres existants ; **PART** généralisation UX, P1/P2. |
| Sauvegardes et historiques | C8 : JSONB snapshot, ordre conservé, pas conversion implicite ; résultats privés versionnés, indisponible/partiel explicites ; outil local ROUND_END versionné. | Reconnexion restaure décisions/données ; Chrome historique pouvoirs déjà rapporté. | **IT** fixtures/mémoire ; **IIT** DB réelle. |
| Exploitation persistante et distribuée | C8 : adaptateur CAS/insert ; pas propriétaire distribué ; PostgresAuditLog défini sans raccordement applicatif retrouvé ; lanceur sans scheduler. | Aucun mécanisme React ne peut corriger cette absence. | **PART**, P0 déploiement. |

## 4. Timeouts : trois niveaux distincts

### A. Scheduler mémoire effectivement validé

`deadline-policy.ts` contient MISSION_DRAFT 90 s, PREPARATION 30 s, MARKET 20 s **par tour**, MILITARY_PROGRAMMING 30 s, ACCUSATION_WINDOW 25 s, TRUTH_PHASE 90 s. Stratège : même échéance d'accusation mais décision séparée.

Fallbacks : paire admissible au draft ; PASS préparation ; composant abordable aléatoire au prix normal modifié, sinon PASS Marché ; EXERCISE militaire ; PASS accusation et PASS Stratège sans charge ; Vérité vide verrouillée et évaluée selon les règles actuelles. Aucun délai de résolution automatique supplémentaire inventé pour combats ou renseignements.

P1–P6 conservés : ouverture au commit de phase/tour, temps continu pendant arrêt, pas d'échéance rétroactive historique, métadonnées persistées avec CAS, premier commit valide gagnant même pour une réponse manuelle tardive, propriétaire unique. Le banc réconcilie après commit, relit le contexte, refuse expiration prématurée/obsolète, reprend après CAS et ferme ses timers. Les tests d'arrêt/restauration sont des horloges contrôlées et snapshots fictifs, pas une panne réelle de serveur de production.

### B. Lanceur historique non raccordé

`scripts/dev-server.ts` compose dépôt/service/gateway sans scheduler ni activation des échéances. `withDeadlineTracking` est réservé aux nouvelles parties explicitement créées ainsi. L'ancien TimeoutScheduler relatif existe mais son existence ne prouve aucun raccordement sûr. **Ne pas l'activer directement.** Un absent peut donc toujours bloquer une partie de ce chemin.

### C. Propriété PostgreSQL multiprocessus absente

CAS empêche deux commits de même version, pas deux processus propriétaires d'une partie. INSERT protège une création, pas deux restaurations. Hubs, sessions et notifications sont locaux aux processus ; le singleton mémoire ne coordonne pas deux machines/processus. Il faut une décision d'architecture et des preuves dédiées avant de promettre P6, connexion unique globale ou diffusion cohérente en environnement partagé.

## 5. Vérifications réellement exécutées pendant 140

| Vérification | Résultat actuel, distinct des rapports antérieurs |
|---|---|
| `pnpm.cmd exec vitest run --maxWorkers 2` | **794 tests réussis, 50 fichiers, aucun échec**, durée 35,04 s |
| `pnpm.cmd exec tsc --noEmit` | Code de sortie 0, sans émission |
| Réseau dans cette suite | Tests `official-market-network` (5), `reconnection-network` (3), banc isolé et scénarios scheduler réussis ; vrais WebSockets, stockage mémoire |
| Scénarios de partie complète | Sept scénarios `complete-game` réussis ; trois `nine-rounds` ; scénario neuf absents dès MISSION_DRAFT dans `mission-timeout139` |
| 139.C | Quatorze tests dédiés + parcours réseau réussi ; conservation trois manches, achat manche 4 et CAS/refus/restauration ; réseau achat manche 2 |
| Processus / ports après vérifications | Aucun processus Node correspondant aux tests/lanceurs isolés/Playwright restant ; pas de listener 3102/5174 |
| MAIN / TEST / client historique | Écoutes respectives 3000/7336, 3001/5860, 5173/18360 inchangées aux contrôles passifs |

**Aucun Playwright exécuté dans 140.** Les scripts existants et les marqueurs `artifacts/step130/results/.last-run.json` et `artifacts/step136B1/results/.last-run.json` ont été inspectés : ils indiquent passed. Les six parcours desktop/mobile Marché/Mécanicien/pouvoirs et quatre historiques sont des résultats **antérieurs rapportés**, pas dix nouvelles exécutions d'audit. Ils utilisent Chrome réel et réseau, contrairement aux tests React simulés. Ils ne couvrent ni toute la partie, ni neuf navigateurs humains simultanés, ni tous les pouvoirs.

Les tests `complete-game` emploient notamment des identités préparées et un carnet fictif pour cibler des branches ; leurs neuf manches utilisent PASS/EXERCISE, pas une campagne riche d'attaques et de constructions. Les scénarios SQL emploient un exécuteur simulé : pas de certification PostgreSQL réel. Certains vieux tests moteur restent faibles (`expect(true)` pour un intitulé sur les charges Intel, tests `typeof` de pouvoirs) ; leur réussite ne démontre pas le comportement annoncé. Les tests économiques récents ne sont pas ces placeholders.

## 6. Contradictions et compatibilité : conclusions actuelles

| Source ancienne / constat | Source prioritaire et conclusion |
|---|---|
| Audit 137 : draft absent bloquant | 139.A garantit les nouvelles offres ; 139.B applique le fallback 90 s dans le banc mémoire. Réserve fermée pour ce périmètre, pas pour le lanceur historique. |
| Audit 137 : durée du sabotage invendu ouverte | 138-R2 puis 139.C : jusqu'au premier achat valide de l'exemplaire. Plus d'arbitrage de durée à demander. Pas de résultat terminal ni remboursement inventé. |
| 135.C/B.1 : brouillon des missions sans timer | Description historique remplacée par 139-R4/139.B, sans étendre la portée au stockage partagé. |
| M2.10 / ancienne ligne du journal : conversion Vérité /24 et absence assimilée à zéro brut | M2.13 et code actuels : +1/−1, raw −16..16, conversion /16 ; soumission vide sans bonnes réponses obtient −16 brut, 0 PM. Ne pas réintroduire l'ancien barème. |
| Ancienne note M2.7 : valeurs Force non fixées | M2.13 verrouille alignement +1 et défense +2, calculés maintenant dans le moteur ; passer `{}` au resolver ne les supprime pas. |
| M3.7 : snapshot + audit append-only décrit | Snapshot/CAS présent ; classe PostgresAuditLog non intégrée au commit de commande. Garantie d'audit atomique durable non acquise. |
| Restauration compatible | Lecture sans conversion/régénération ; ne signifie pas que tout ancien état est jouable sans intervention. Offre impossible : NO_ADMISSIBLE_MISSION_PAIR. Historique Diplomate inconnu : DIPLOMAT_HISTORY_UNKNOWN ; historique collectif inconnu peut produire COMBAT_HISTORY_UNKNOWN. Refus sûr plutôt qu'invention de zéro, aucune sauvegarde partielle. |

## 7. Backlog priorisé

P0 ci-dessous concerne le périmètre de déploiement visé, pas une panne affirmée du banc mémoire.

| ID / priorité | Manque, preuve et conséquence | Critère de fermeture proposé |
|---|---|---|
| D01 — **P0** | Aucun propriétaire exclusif partagé, hubs/sessions locaux (C6/C8). Deux restaurations peuvent gérer le même gameId. | Deux processus sur stockage de test dédié : un propriétaire autorisé, révocation/perte de propriété sûre, commandes/diffusions de l'ancien propriétaire maîtrisées. Décision préalable nécessaire. |
| D02 — **P0** | Scheduler historique absent ; joueur absent peut bloquer malgré les fallbacks existants. | Après D01, raccordement autorisé, échéances persistées, crash/reprise et stale timers, aucune transition/dépense en double. Aucun raccourci consistant à activer l'ancien scheduler. |
| D03 — **P0 avant exposition distante** | Lanceur local émet les liens de session ; logger HTTP par défaut ; pas cycle de distribution/révocation durable de sessions démontré. | Politique d'accès et logs explicitement décidée, secrets absents des logs partagés, redémarrage/reconnexion sécurisés testés. Aucun incident de fuite réelle inféré ici. |
| F01 — **P1** | Militaire React limité à deux actions, attaques/défenses/brouilleur et deux renseignements inaccessibles (U2). | Commandes existantes exposées avec cibles/coûts/verrou/refus/reconnexion ; tests réels réseau et Chrome desktop/mobile, sans nouvelle règle. |
| F02 — **P1** | Soldat renforcé, Général, Diplomate, clandestin Espion, désinformation, remplacement mission, sabotage militaire/réparation sans formulaires. | Petits incréments par pouvoir ; auditer d'abord charges, verrous, décisions privées et restauration disponibles dans GameView. Extension additive à faire valider si nécessaire, jamais déduire un état privé absent. |
| F03 — **P1** | Pas de bilan utilisateur complet des combats et résultats d'accusation dans GameView ; manque de retours exploitables après résolutions. | Définir les seuls résultats autorisés selon les règles, projection privée/publique validée puis UI. Aucune force cachée ou identité divulguée par commodité. |
| F04 — **P1** | Parcours Chrome complet draft → neuf manches → Vérité → classement non démontré. | Scénario déterministe réel avec choix riches représentatifs, assertions économiques/confidentielles et reconnexion ; ne pas remplacer le serveur par des réponses fabriquées. |
| F05 — **P1** | Accès par jetons et lancement supervisés ; pas lobby/invitation utilisable par neuf personnes autonomes. | Flux minimal de rejoindre/attendre les neuf et erreurs d'accès claires, politique de création et de sessions autorisée. Un outil opérateur explicite peut être choisi plutôt qu'un lobby complet. |
| P01 — **P1** | PostgreSQL réel non certifié ; audit durable non raccordé ; put reste une opération d'écrasement générale même si le lanceur utilise insert-only et les commandes CAS. | Base de test indépendante explicitement autorisée : insert/CAS concurrents, crash, restauration, événement atomique unique et absence de voie d'écrasement accidentel. Pas MAIN/TEST. |
| P02 — **P1 compatibilité historique** | Anciens historiques inconnus/offres impossibles/échéances absentes ne sont pas récupérés implicitement. | Prévisualisation et politique administrative ciblée/versionnée à arbitrer pour chaque cas ; pas de reconstruction de faits ni d'activation sur lecture. |
| Q01 — **P1 certification** | Cahier V1/M1 complets indisponibles ; correspondance exhaustive non vérifiable. | Références originales accessibles, traçabilité des décisions postérieures et matrice des assertions réelles. |
| Q02 — **P2** | Couverture navigateur avancée Marché et résultats négatifs incomplète ; vieux placeholders. | Cas représentatifs arsenaux/Jugement Dernier/insolvabilité/résultats négatifs et remplacement ciblé des assertions vides. |
| Q03 — **P2** | CommandRecovery mémoire : F5 perd l'enveloppe ; ledger stocke IDs sans empreinte du payload/reçu immuable. | Contrat de récupération clarifié, tests changement de session/F5/réutilisation d'ID ; ne pas promettre ce qui n'est pas conservé. |
| Q04 — **P2** | Pas tests de charge/endurance, accessibilité exhaustive, téléphone physique ; aléa stock reproductible non cryptographique. | Validation ciblée du modèle de menace et des performances après jouabilité, sans refonte cosmétique ni nouveau catalogue. |

## 8. Proposition des étapes suivantes — aucune exécution

1. **141 : audit des contrats privés militaires et des résultats de résolution**, avec liste exacte des commandes/UI manquantes et des projections nécessaires. Fermer les questions de confidentialité avant toute extension ; aucune règle nouvelle.
2. **142 : interface militaire de base**, ATTACK/DEFENSE/JAMMER/INTEL_FORCE/INTEL_ROLE, confirmations et verrou authoritative ; réseau puis Chrome desktop/mobile.
3. **143 et petits lots suivants : pouvoirs restants**, un groupe de commandes à la fois, états privés fiables et tests de reconnexion ; commencer par Soldat/Diplomate/Général puis autres pouvoirs selon contrats disponibles.
4. **Étape de validation globale navigateur**, après couverture des actions : neuf joueurs, partie riche jusqu'au débrief, erreurs/récupération et confidentialité ; traiter les défauts uniquement dans des lots autorisés.
5. **Chantier de déploiement séparé, à autoriser** : décision de propriété unique et sessions/logs, stockage PostgreSQL de test indépendant, puis raccordement persistant du scheduler et certification crash/CAS/audit. Il peut être priorisé plus tôt si l'objectif devient le déploiement ; il ne doit pas être mélangé à l'activation du banc mémoire.

La numérotation après 141 est indicative et soumise à validation ; aucun périmètre d'implémentation n'est implicitement autorisé par cette proposition.

## 9. Risques résiduels et isolation

Les horloges absolues supposent une horloge serveur fiable. Les erreurs métier ou contentions persistantes peuvent suspendre le scheduler plutôt que contourner une règle ; cela protège l'intégrité mais nécessite une procédure opérateur. Les nouveaux snapshots valides sont couverts, pas tous formats corrompus/futurs. Les succès ne prouvent ni équilibre des 117 exemplaires, ni confort des délais, ni sécurité distribuée.

**Aucun accès PostgreSQL partagé, aucune partie MAIN/TEST consultée ou modifiée, aucun redémarrage, migration, installation ou activation du scheduler historique.** Les seules commandes exécutables ont été les lectures locales, tests existants isolés, TypeScript sans émission et contrôles passifs de ports/processus. Les tests ont fermé leurs seuls serveurs éphémères ; MAIN/TEST restent aux PID indiqués, 3102/5174 sont libres et aucun processus de test résiduel n'a été trouvé. Aucun secret, chaîne de connexion, lien de session ou snapshot complet publié.

**Arrêt après ce rapport. Étape 141 non engagée. Validation explicite attendue.**
