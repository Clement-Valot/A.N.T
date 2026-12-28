# Étape 137 — Audit de clôture du Marché MVP

## 1. Synthèse exécutive

**Pas de GO global pour une partie persistante tolérant les absences.** Le catalogue, les achats/constructions, les trois pouvoirs Marché et leurs interfaces ont des preuves substantielles et actuelles. Les corrections 134 et 136.A–B.1 sont présentes dans le code ; les réserves correspondantes de l'audit 132 ne doivent plus être présentées comme des défauts ouverts.

Restent notamment : le scheduler non raccordé au lanceur historique, l'absence de propriété exclusive d'une partie entre processus PostgreSQL et l'absence de fallback validé pour MISSION_DRAFT. Le sabotage d'une carte invendue conserve un comportement logiciel intermanches, mais sa durée réglementaire n'est toujours pas définie. Une persistance JSONB et un CAS écrits dans le code ne constituent pas une certification PostgreSQL réelle.

| Verdict indépendant | Conclusion | Périmètre exact |
|---|---|---|
| A — Complétude fonctionnelle du Marché | **GO CONDITIONNEL** | Catalogue, économie, construction et trois pouvoirs sur le chemin audité ; durée du sabotage invendu à arbitrer avant clôture normative complète. Les absences nécessitent le scheduler mémoire explicitement activé. |
| B — Fiabilité multijoueur du banc isolé | **GO CONDITIONNEL** | Une instance mémoire propriétaire, sessions éphémères, missions choisies normalement, scheduler explicitement activé si absences. Aucun GO pour une partie entièrement abandonnée dès MISSION_DRAFT, ni pour plusieurs propriétaires d'un stockage partagé. |
| C — Préparation au déploiement persistant | **NO-GO** | P0 de progression/ownership encore ouverts ; certification PostgreSQL réelle et conditions d'exploitation non acquises. |

Vérification exécutée pendant cet audit : **734 tests Vitest réussis, 47 fichiers, aucun échec ; TypeScript sans émission réussi.** Aucun navigateur relancé : inspection des scénarios et artefacts antérieurs, séparée de cette nouvelle exécution. Aucun code ou test modifié. Seul ce rapport est créé.

## 2. Périmètre et sources

### Priorité normative et documents manquants

Priorité : décisions utilisateur LOCKED ultérieures et journal de décisions correspondant ; contrats validés applicables non supplantés ; catalogue historique transcrit et consolidé ; documentation de réalisation ; code et tests comme preuves d'implémentation, jamais comme autorisation de créer une règle.

**Le cahier V1 complet et les documents M1 autonomes n'ont pas été localisés** dans les fichiers du dépôt recherchés, y compris une recherche de noms cachés hors node_modules/artifacts. Les contrats M2/M3 et le journal citent leur validation, mais cela ne remplace pas une relecture des originaux. Pas de certification exhaustive du cahier absent. Les contrats autonomes M2.3.1/M2.3.2 ne sont pas retrouvés ; l'intégration M2.3.1 est explicitement documentée dans M2.4. Le classeur n'est pas réinterprété et aucun autre onglet n'est consulté : le référentiel de comparaison est la transcription validée avec ses tests de fidélité.

Sources normatives :

- **S1** — [DECISION-LOG](../decisions/DECISION-LOG.md) : M1, M2.8.1, M2.13, M3.1–M3.7, décisions Marché du 27/10, connexion unique 129, P1–P6 de 135.C, restriction mémoire B.1 et option B de 136.A.
- **S2** — Contrats [M2.1](../technical/M2.1-game-player-round-engine.md), [M2.2](../technical/M2.2-mission-draft-preparation.md), [M2.3](../technical/M2.3-market-craft.md), [M2.4](../technical/M2.4-military-programming.md), [M2.8.1](../technical/M2.8.1-role-engine-complete.md), [M2.13](../technical/M2.13-game-core-lock.md).
- **S3** — Contrats [M3.4](../technical/M3.4-persistence-concurrency.md), [M3.5](../technical/M3.5-presence-timeouts-recovery.md), [M3.7](../technical/M3.7-server-lock.md), [connexions](../technical/WEBSOCKET-CONNECTIONS.md).
- **S4** — [Catalogue source](CATALOGUE-SOURCE-9P.md), [mapping](CATALOGUE-MAPPING.md), [points consolidés](CATALOGUE-POINTS-A-VALIDER.md).

Rapports confrontés au code : [132](AUDIT-COMPLETUDE-MARCHE-MVP-132.md), [133](REPRODUCTION-SABOTAGES-133.md), [134](CORRECTION-SABOTAGES-134.md), [135.B](ARBITRAGE-TIMEOUTS-135B.md), [135.C A](TIMEOUTS-PERSISTANCE-135C-A.md), [135.C B](TIMEOUTS-RACCORDEMENT-135C-B.md), [135.C B.1](TIMEOUTS-ISOLES-135C-B1.md), [136](POUVOIRS-REACT-136.md), [136.A](POUVOIRS-PRIVES-136A.md), [136.B](POUVOIRS-REACT-136B.md), [136.B.1](POUVOIRS-REACT-136B1.md). Leurs nombres de réussites décrivent leurs étapes, pas des exécutions de 137.

### Index des implémentations et preuves

Les références ci-dessous rendent la matrice lisible ; les noms de fonctions identifient les points précis sans dépendre de numéros de ligne qui changent.

| Réf. | Fichiers / fonctions examinés |
|---|---|
| K1 | `packages/game-data/src/market-catalogue.ts` : CANONICAL_MARKET_CATALOGUE, buildMvp9MarketDeck ; `index.ts` : familles, Recipe, MARKET_SLOTS_BY_ROUND |
| K2 | `packages/game-core/src/official-market-stock.ts` : shuffleOfficialMarketDecks, prepareOfficialMarketStock, inspectOfficialMarketStock |
| K3 | `packages/game-core/src/index.ts` : beginRound, enterMarket, recipeSatisfied, matchRequirement, purchaseMarketCard, marketPurchaseCost, passMarket, timeoutMarket, alignmentForceBonus, projectGameView |
| K4 | `packages/game-core/src/market-power-history.ts` : activation, observation des achats/passages/manches, projection privée sur liste blanche ; `packages/protocol/src/index.ts` : own.marketPowers, ressources, cartes, recettes et commandes |
| K5 | `apps/server/src/index.ts` : execute, setConnected, expireDeadline, ConnectionHub ; `transport.ts` : principal, validation Zod, isActive, receive, sendResult ; `http.ts` : liaison du socket |
| K6 | `apps/server/src/local-game-creation.ts`, `local-test-game.ts`, `persistence.ts`, `schema.sql` : insert-only, restauration, CAS ; `scripts/dev-server.ts` : composition historique |
| K7 | `deadline-policy.ts`, `deadlines.ts`, `isolated-scheduler.ts`, `isolated-server.ts`, `timeouts.ts`, `automatic-phases.ts` et `packages/game-core/src/deadline-state.ts` |
| K8 | `apps/client/src/MarketPanel.tsx`, `MarketPreparation.tsx`, `MarketRecipe.tsx`, `MechanicMarket.tsx`, `MarketResult.tsx`, `MarketPowersPanel.tsx`, styles.css et main.tsx |
| K9 | Helpers client `market-draft.ts`, `market-command.ts`, `mechanic.ts`, `market-powers.ts`, `command-recovery.ts`, `view-sync.ts` |

| Réf. test | Assertions et niveau réel |
|---|---|
| T1 | `packages/game-data/src/market-catalogue.test.ts` : 25 tests, fidélité aux documents indépendante des objets, valeurs fixes, quantités, recettes et constructions canoniques |
| T2 | `packages/game-core/src/official-market-stock.test.ts` : 19 tests, ordres, conservation, épuisement des 63 composants, restauration |
| T3 | `recipes-step113.test.ts`, `regressions-step87.test.ts`, cas économiques pertinents de `index.test.ts` : moteur pur, recettes, piles, PM, alignement |
| T4 | Serveur `official-market.test.ts`, `official-market-integration.test.ts`, `local-game-creation.test.ts`, `command-idempotence.test.ts` : service réel, dépôt mémoire ou adaptateur SQL réel avec exécuteur simulé |
| T5 | `sabotage-loss133.repro.test.ts`, `sabotage133.test.ts`, `regressions-step104.test.ts`, `market-powers-private.test.ts` : vraies transitions et effets, refus, compteurs, restauration et confidentialité |
| T6 | `market-projection.test.ts`, `security.test.ts`, `transport.test.ts`, `reconnection.test.ts`, `index.test.ts` serveur : projections, sessions, CAS, commandes engagées et événements tardifs |
| T7 | `official-market-network.test.ts`, `reconnection-network.test.ts` : vrais sockets réseau, service/moteur réels, stockage mémoire uniquement |
| T8 | Client `market*.test.tsx`, `mechanic.test.tsx`, `command-recovery.test.tsx`, `view-sync.test.tsx`, `market-powers.test.tsx` : rendu React/helpers et intégration mémoire, pas Chrome |
| T9 | Serveur `deadlines.test.ts` (26), `isolated-scheduler.test.ts` (23), `strategist-timeout.test.ts` (14), tests neuf manches/finalisation ; horloges contrôlées et CAS, T7 pour réseau |
| B1 | `tests/browser/market.browser.mjs` : composant, construction d'arme, refus de recette, passage, remplacement d'onglet et reprise d'ACK perdu ; Chrome desktop/mobile |
| B2 | `mechanic.browser.mjs`, `mechanic-server.mjs` : remise normale, bypass d'arme lourde, refus, charge épuisée et récupération ; Chrome desktop/mobile |
| B3 | `market-powers.browser.mjs` : programmation Stratège, deux types Saboteur, perte d'ACK, reconnexion, résultats positifs réels ; Chrome desktop/mobile |
| B4 | `legacy-powers.browser.mjs`, `legacy-power-server.test.mjs`, `market-powers-legacy.fixture.ts` : fichier JSON lu, restauration existante, GameView réseau, Chrome, historique absent/partiel et confidentialité après reconnexion |

**V** dans la matrice = assertion existante relue et test réexécuté dans Vitest pendant 137. **H** = preuve d'exécution navigateur antérieure disponible, scénario et artefacts relus, pas rejoué dans 137. **L** = constat statique direct du code. **SQL simulé** ne signifie jamais PostgreSQL réel. « VALIDÉ » reste limité à l'environnement indiqué, pas une validation produit générale ou une approbation de déploiement.

## 3. Matrice de traçabilité

### Catalogue, règles et économie

| ID | Règle / comportement attendu | Source | Implémentation | Tests existants | Preuve | Environnement validé | Statut | Risque | Action nécessaire |
|---|---|---|---|---|---|---|---|---|
| C01 | 87 définitions, noms/coûts/PM/familles/provenance | S1 D112, S4 | K1 | T1 | V + agrégation indépendante | Données pures | VALIDÉ | V1 original absent | Conserver la portée de source validée |
| C02 | 117 instances, 63/27/18/9, IDs uniques | S1 D112 | K1 générateur | T1/T2/T4 | V + comptage direct | Moteur/mémoire/SQL simulé | VALIDÉ | Pas preuve DB réelle | E05 avant persistance certifiée |
| C03 | 24 définitions N=0 conservées, non distribuées | S1 D112 | K1 | T1/T2 | V | Données/moteur | VALIDÉ | Aucun écart identifié | Maintenir tests de fidélité |
| C04 | Mélange séparé par catégorie, seed serveur | S1 D116 | K2 ; K6 randomBytes | T2/T4 | V/L | Pur + service isolé | VALIDÉ | PRNG non cryptographique | E09, pas de promesse cryptographique |
| C05 | Ordre restauré sans remélange | S1 D116/S3 | K2/K6 restauration | T2/T4 | V | JSON/mémoire/SQL simulé | VALIDÉ | Crash DB non certifié | E05 |
| C06 | 7/6/0/0 puis 7/6/3/0 puis 7/6/3/1 | S2 M2.3 | K1/K3 fillRow | T2/T4/T8 | V | Manches 1–9 moteur, intégration jusqu'à 5 | VALIDÉ | Pas arsenal joué Chrome | E10 couverture complémentaire |
| C07 | Invendus conservés et seules places vacantes remplies | S1 D116 | K3 beginRound/enterMarket/fillRow | T2/T4/B1 | V/H | Moteur/service/Chrome partiel | VALIDÉ | Pas renouvellement automatique | Aucun correctif |
| C08 | Refill immédiatement après achat, sans retour au stock | S1 D116/S2 | K3 purchaseMarketCard | T2/T4/T7/B1/B2 | V/H | Moteur/WS/Chrome | VALIDÉ | Stock épuisé = place vide | Aucun correctif |
| C09 | Pas de défausse/retrait hors achat | S1 D116 | K3 ; aucune commande correspondante K4/K5 | T2 | V/L | API et moteur actuels | VALIDÉ | Éventuel futur effet hors contrat | Décision séparée si besoin futur |
| C10 | Officiel seulement opt-in ; historique non converti | Autorisations 117–118, S3 | K6 create/restore séparés | T4 | V/L | Mémoire/SQL simulé | VALIDÉ | Aucune preuve sur sauvegardes réelles | Ne pas activer sur simple restauration |
| C11 | Une seule création, pas d'écrasement concurrent | S3, étape 118 | K6 INSERT ON CONFLICT DO NOTHING, clé game_id | T4 | V/L | SQL simulé | PARTIEL | PostgreSQL multiprocessus non exécuté | E05 |
| R01 | / = une branche OU complète | S1 D112.4 | K3 recipeSatisfied branches.some | T1/T3/T8 | V | Catalogue/moteur/React simulé | VALIDÉ | Pas toutes alternatives jouées réseau | E10 |
| R02 | UNIVERSAL remplace AIR/NAVAL/LAND, pas quatrième armée | S1 D112.1 | K1 ARMIES/Requirement, K3 familyMatches | T1/T3 | V | Moteur | VALIDÉ | Aucun écart constaté | Aucun correctif |
| R03 | Carte physique/pile active distincte par emplacement | S1 D112.1, S2 | K3 IDs distincts, historiques, backtracking | T3/T4 | V | Moteur/service | VALIDÉ | Hypothèse snapshot sain hors garde sélection | Pas réparation implicite |
| R04 | Ingrédients liés individuellement à la cible | S1 D112.3, S4 | K1 recettes compilées ; K3 matching | T1/T3 | V | Catalogue validé/moteur | VALIDÉ | Pas compilateur de texte général | E10 pour arsenal représentatif |
| R05 | Jugement Dernier = trois armes AIR+NAVAL+LAND distinctes | S1 D112.2 | EACH_ARMY_WEAPON, permutations K3 | T1/T3/T8 | V | Moteur/présentation | VALIDÉ | Pas construction de cette carte dans Chrome | E10 |
| R06 | Arme lourde/composant : sommets consommés, pas de main | S2 M2.3 | K3 recipeSatisfied/purchaseMarketCard | T3/T4/T7/B1/B2 | V/H | Moteur/WS/Chrome | VALIDÉ | Aucun écart identifié | Aucun correctif |
| R07 | Fusion conserve tous IDs historiques et PM, sans double consommation | S2/S1 M2.13 | K3 mergedIds/totalPM | T3/T4/T7/B1/B2 | V/H | Moteur/WS/Chrome | VALIDÉ | Histoire complète non projetée intentionnellement | Ne pas la confondre avec ownStacks résumé |
| R08 | Alignement +1 par carte de famille réelle, consommées comprises | S1 M2.13 | K3 alignmentForceBonus/snapshot de Force | T3/T4 | V/L | Moteur/intégration | VALIDÉ | Pas effet vérifié dans combat Chrome | E10 ; UNIVERSAL seul reste 0 |
| E01 | Achat standard = construction/débit/refill/tour atomiques | S2/S3 | K3 + K5 execute avant CAS | T3/T4/T7/B1 | V/H | Mémoire/WS/Chrome | VALIDÉ | DB réelle non couverte | E05 |
| E02 | Refus phase/tour/carte/recette/piles/solde sans mutation | S2/S3 | K3 gardes puis K5 rejet | T3/T4/T5/T8/B1/B2 | V/H | Moteur/service/Chrome recettes | VALIDÉ | Insolvabilité surtout moteur/service | E10 si besoin navigateur dédié |
| E03 | Prix = base + sabotages − planification − remise, plancher 0 | S2 M2.4/M2.8.1 | K3 marketPurchaseCost | T3/T5/T8 | V | Moteur/service, sous-ensembles Chrome | VALIDÉ | Pas toutes combinaisons Chrome | Ne pas déduire débit adverse d'un résultat |
| E04 | Achat concurrent ou achat/pass : un seul effet de version | S3 CAS | K5 execute, K6 UPDATE conditionnel | T3/T4/T6 | V/L | Mémoire/SQL simulé | VALIDÉ | Limité à ces environnements | E05 pour PostgreSQL réel |
| E05 | commandId accepté rejoué sans second débit/consommation | S3 | K5 processedCommands avant contrôle de version | T4/T7/B1/B2/B3 | V/H | Mémoire/WS/Chrome | VALIDÉ | Ledger IDs, pas empreinte acteur/payload | E11, conserver enveloppe originale |
| E06 | Refus récupéré : nouvelle vue, pas faux reçu de succès | S3 | K5 rejection, K9 settle | T4/T8/B1/B2 | V/H | Mémoire/React/Chrome | VALIDÉ | Refus non archivés comme commandes acceptées | Ne pas promettre le reçu historique exact |
| E07 | Restauration conserve IDs acceptés, stock, charges et piles | S3 | K6 JSONB ; K5 registre dans snapshot | T2/T4/T5/B4 | V/H | JSON/mémoire/SQL simulé ; B4 histoires privées | PARTIEL | Pas certification PostgreSQL/crash | E05 |

### Pouvoirs, transport et interface

| ID | Règle / comportement attendu | Source | Implémentation | Tests existants | Preuve | Environnement validé | Statut | Risque | Action nécessaire |
|---|---|---|---|---|---|---|---|---|
| M01 | Mécanicien : deux réductions automatiques composants | S2 M2.8 | K3 compteur initial 2 ; prix puis débit après achat | T8/B2 + cas moteur | V/H | Service/Chrome desktop-mobile | VALIDÉ | Coût de base 0 ne dépense pas de remise | Ne pas changer cette sémantique |
| M02 | Bypass ×1 : une position, exigences restantes obligatoires | S1 M2.8.1/S2 | K3, K9 mechanicPositions | T8/B2 | V/H | Moteur/Chrome desktop-mobile | VALIDÉ | Pas suppression de recette entière ni arsenal | Aucun correctif |
| M03 | Charges Mécanicien privées, refus/doublon sans consommation | S3 | K4 own.mechanic, K5/K9 | T6/T8/B2 | V/H | Projections/WS/Chrome | VALIDÉ | Pas DB réelle | E05 |
| S01 | Stratège : 3 charges, une activation/manche en préparation avant PASS | S2 M2.4 | K3 strategistPlanMarket, preparationPlayerOrThrow | T5/T8/B3 | V/H | Moteur/service/Chrome desktop-mobile | VALIDÉ | Rôle peut ne pas être tiré | Aucun rôle ajouté artificiellement |
| S02 | Cible visible secrète, réduction 1 minimum 0 | S2 | K3/K4 projection propriétaire | T5/T6/B3 | V/H | Moteur/WS/Chrome | VALIDÉ | Prix personnel seul projeté | Aucun correctif |
| S03 | Résultat positif et sans effet restaurables | Autorisation 136.A/S1 | K4 observateurs, historique privé | T5/T8/B3/B4 | V/H | Négatif moteur/service ; positif Chrome | VALIDÉ | Négatif non joué dans Chrome | E10 complémentaire |
| S04 | Programme/cible/charges/verrou UI et reconnexion | S1 136.A/136.B | K8/K9 | T8/B3/B4 | V/H | Chrome desktop-mobile/mémoire | VALIDÉ | Aucun store Zustand runtime utilisé | Garder architecture réelle, pas hypothétique |
| S05 | Historique absent/partiel : pas de passé inventé | S1 136.A | K4 ; K8 détails d'historique | T5/T8/B4 | V/H | JSON lu + restauration mémoire + réseau + Chrome | VALIDÉ | Pas restauration de DB réelle | B4 ne vaut pas test PostgreSQL |
| B01 | Saboteur : deux usages Marché, jetons partagés et verrou de manche | S2 M2.4/M2.8 | K3 saboteurMarketCard/Player | T5/T8/B3 | V/H | Moteur/service/Chrome | VALIDÉ | Deux usages ≠ deux jetons totaux | Afficher les deux compteurs séparément |
| B02 | Carte/joueur en préparation, surcoût +1 ; charge à activation | S2 | K3 gardes et prix | T5/B3 | V/H | Moteur/service/Chrome programmation | VALIDÉ | Toutes économies Chrome non assertées | Ne pas surqualifier B3 |
| B03 | Marqueurs conservés à enterMarket puis consommés à achat valide | S2, correctif 134 | K3 enterMarket spread, purchaseMarketCard | T5/T9 | V | Vraie transition et scheduler mémoire | VALIDÉ | Ancien marqueur déjà perdu non réparable | Pas de reconstruction silencieuse |
| B04 | Durée d'un sabotage carte invendue réglementairement définie | Aucune source suffisante retrouvée | K3 conserve ; K4 ne ferme pas l'entrée | T5 teste comportement existant | V/L, pas preuve normative | Code actuel seulement | PARTIEL | P1 arbitre manquant | E04, décision produit requise |
| B05 | Historique personnel et confidentialité des résultats | S1 136.A | K4 filtre source/rôle et liste blanche | T5/T8/B3/B4 | V/H | Mémoire/Chrome desktop-mobile | VALIDÉ | APPLIED ne dévoile pas prix net adverse | Aucun correctif |
| N01 | Une connexion active/joueur/partie ; ancienne ne commande plus | S1 129 | K5 hub par processus, contrôle avant engagement | T6/T7/B1 | V/H | Une instance mémoire | VALIDÉ | Non distribué | E02 si stockage partagé multiprocessus |
| N02 | ACK tardif privé supprimé ; fermeture ancienne sans effet sur nouvelle | S1 129 | K5 sendResult, disconnect conditionnel, présence sérialisée | T6/T7 | V | Service + vrais sockets mémoire | VALIDÉ | Commande engagée peut aboutir | Pas de promesse d'annulation |
| N03 | Auth principal et validation d'enveloppe, pas confiance au corps | S3 | K5 transport Zod/receive | T6/T7 | V | Service/WebSocket mémoire | VALIDÉ | Politique d'exploitation des jetons séparée | E07 |
| N04 | Vues anciennes/session étrangère ne remplacent pas le privé courant | S3, M4.6 C | K9 view-sync + socketRef/époque K8 | T8/B1/B3/B4 | V/H | Helpers et scénarios Chrome ciblés | VALIDÉ | Pas chaos réseau arbitraire exhaustif | Maintenir tests d'ordonnancement |
| N05 | Reprise explicite de l'enveloppe originale ; aucun retry automatique | S1 129/126 | K9 CommandRecovery, K8 submitCommand | T4/T8/B1/B2/B3 | V/H | Mémoire/WS/Chrome | VALIDÉ | Enveloppe perdue au rechargement complet | E11, ne pas confondre reconnexion et F5 |
| N06 | Propriété et connexions uniques interprocessus PostgreSQL | S1 P6 ; portée 129 | K6 pas de réservation, hubs locaux | Contrôle statique, T4 création seulement | L | Aucun PostgreSQL partagé vérifié | NON IMPLÉMENTÉ | P0 si double propriétaire | E02 avant raccordement persistant |
| U01 | Marché nom/catégorie/familles/coût/PM, recettes, cases vides/verrouillées | Contrat GameView/S2 | K8, champs reçus K4 | T8/B1/B2 | V/H | React + Chrome desktop-mobile | VALIDÉ | Toutes cartes non parcourues dans Chrome | E10 |
| U02 | Ressources propres ; zéro distinct d'inconnu ; aucun solde adverse | Autorisation 121/S3 | K4 own.resources ; K8 | T6/T8/B1/B2 | V/H | Projection/React/Chrome soldes connus | VALIDÉ | Données partielles surtout Vitest | Pas valeur inventée |
| U03 | Sélection/piles/récapitulatif/confirmation/pending/refus/succès | Autorisations 123–126 | K8/K9, garde ref synchrone | T8/B1/B2/B3 | V/H | React et Chrome | VALIDÉ | Chargement lent et accessibilité non exhaustifs | E12 |
| U04 | Recettes calculées serveur ; pas de validation économique locale concurrente | S3 | K8 MarketRecipe, K9 contrôles de structure/cible | T8 + lecture | V/L | React | VALIDÉ | Pas simulateur de faisabilité | Aucun correctif |
| U05 | Refus propres aux pouvoirs, cibles invalides, zéro/indisponible | Contrats existants | K9 powerError/availability, K8 | T5/T8 | V | Moteur/service/React simulé | VALIDÉ | Pas ces refus spécifiques dans Chrome | E10 couverture complémentaire |

### Timeouts et exploitation

| ID | Règle / comportement attendu | Source | Implémentation | Tests existants | Preuve | Environnement validé | Statut | Risque | Action nécessaire |
|---|---|---|---|---|---|---|---|---|
| T01 | P1 : 30/20/30/25/90 s, Marché individuel | S1 135.C | K7 deadline-policy/expectedDecisions | T9 | V/L | Mémoire et réseau isolé | VALIDÉ | Pas actif historiquement | E01 |
| T02 | Intervention Stratège : même date, décision indépendante, sans charge au PASS | S1 26/10 et P1 | K7 décision STRATEGIST + expireDeadline | T9/T7 | V | Mémoire/WS | VALIDÉ | Pas délai supplémentaire à inventer | Aucun correctif |
| T03 | P2 : temps écoulé pendant arrêt ; nouvelles fenêtres au temps de reprise | S1 P2 | K7 dates absolues/reconcile | T9 | V | Snapshots JSON et horloge contrôlée | VALIDÉ | Pas vraie panne PostgreSQL | E05 |
| T04 | P3 : historique sans échéance non activé implicitement | S1 P3 | K7 checkedDeadlineState/reconcile ; K6 lecture seule | T9/B4 pour privé, pas timer Chrome | V/L | Mémoire/restauration | VALIDÉ | Pas outil d'activation administrative d'échéance | E08 |
| T05 | P4 : identité/date persistées avec transition CAS | S1 P4 | K7 reconcile + K5/K6 | T9 | V/L | JSON/SQL simulé | VALIDÉ | Pas certification transaction DB réelle | E05 |
| T06 | P5 : premier CAS gagnant, commande manuelle tardive encore admissible avant commit timeout | S1 P5 | K5 execute/expireDeadline | T9 | V | Concurrence mémoire contrôlée | VALIDÉ | Pas clôture stricte à l'instant du clic | Conserver la règle validée |
| T07 | Prématuré/obsolète/doublon sans effet, CAS réconcilié | S1 P4/P5 | K7 gardes fenêtre/tour/heure ; K5 retries bornés | T9 | V | Mémoire, WS pour course ciblée | VALIDÉ | Contention prolongée bloque explicitement | E12 diagnostic/reprise opérateur |
| T08 | Absents après missions : neuf manches jusqu'à GAME_ENDED | S1/S2 | K7 scheduler + orchestrateur | T9/T7 | V | Mémoire/WS horloge contrôlée | VALIDÉ | Pas absents dès MISSION_DRAFT | E03 |
| T09 | P6 : propriétaire unique du banc et arrêt propre | S1 P6/B.1 | K7 registre global, dépôt privé, stop/jobs | T9/T7 | V | Un processus mémoire + lancement dédié | VALIDÉ | Ce registre n'est pas distribué | E02 |
| T10 | Timeouts réellement déclenchés par le lanceur historique | Besoin tolérance d'absence ; restriction B.1 | K6 n'instancie aucun scheduler | Test statique T9 | V/L négative | Lanceur historique non démarré | NON IMPLÉMENTÉ | P0 progression persistante | E01 après E02 ; interdiction actuelle respectée |
| T11 | Fallback MISSION_DRAFT défini et exécuté | Pas de source LOCKED | Aucune branche K7, draft attend tous | T9 contrôle absence d'échéance | V/L négative | Moteur/banc | NON IMPLÉMENTÉ | P0 partie autonome dès le départ | E03, arbitrage avant code |
| P01 | Journal d'audit append-only raccordé au snapshot de commandes | S3 M3.4/M3.7 | Classe PostgresAuditLog isolée, aucun appel applicatif retrouvé | Pas parcours intégré | L | Aucun test réel de ce couplage | PARTIEL | P1 exploitation/contrat architectural | E06 |

## 4. Catalogue et règles

Agrégation indépendante effectuée en lecture seule sur les lignes JSON de `market-catalogue.ts`, sans instancier de partie :

| Catégorie | Définitions | Exemplaires neuf joueurs |
|---|---:|---:|
| COMPONENT | 27 | 63 |
| WEAPON | 27 | 27 |
| HEAVY_WEAPON | 18 | 18 |
| FORBIDDEN_ARSENAL | 15 | 9 |
| Total | **87** | **117** |

**24 définitions à quantité zéro, 60 recettes structurées, 30 définitions avec alternatives.** N reste distinct de F et du nombre de places visibles. Les tests de fidélité lisent les documents source/mapping, plus des références fixes ; ils ne comparent pas seulement le générateur à lui-même. Le nombre de recettes ne signifie pas 60 achats joués dans Chrome.

Mélange Fisher–Yates, Mulberry32 uint32, rejet modulo ; aucune modification du catalogue gelé. Le serveur de création fournit la seed ; l'ordre résultant persiste dans les decks/slots/piles. Ni seed ni réserve projetées. Limite : pas de garantie cryptographique contre la prédiction/inférence de seed, aucune attaque démontrée dans cet audit.

Les catégories s'ouvrent selon 1/3/5. `fillRow` conserve les places occupées ; `purchaseMarketCard` ne remplace que l'emplacement acheté. Pas de recyclage ni de commande de défausse. L'inspecteur de stock ne vérifie pas à lui seul toutes les piles de joueurs : T4 complète en contrôlant la partition de 117 IDs sur réserves, places et historiques de piles.

Les recettes sont structurées, pas interprétées depuis le nom ou le texte Excel à l'exécution. Les liens aux cibles sont compilés dans les branches/familles validées ; les deux R08 à cible UNIVERSAL n'imposent pas un lien mutuel des ingrédients. Jugement Dernier utilise une affectation de trois armes distinctes, avec permutations/jokers. Les exigences groupées actuelles sont supportées seules dans leur branche ; le moteur n'est pas présenté comme prenant en charge arbitrairement une branche mélangeant exigences groupées et unitaires, non utilisée par le catalogue validé.

Alignement : +1 par instance construite correspondant à l'armée réelle, sous les piles comprise. UNIVERSAL seul ne donne pas de bonus ; une hybride contenant une famille réelle peut en donner. Les achats/fusions conservent les IDs sans répéter la même instance ; la Force utilise ce calcul dans le snapshot de combat. Pas de Force ou bonus local calculé dans React.

## 5. Économie et constructions

Le serveur recalcule le prix depuis l'état frais ; le client n'envoie ni solde ni prix autoritaire. Formule constatée :

`max(0, coût de base + sabotage carte + sabotage joueur applicable − planification propre − remise Mécanicien applicable)`.

Les modificateurs sont combinés avant le plancher zéro, pas plusieurs débits/remboursements séquentiels. Les gardes de phase, tour, rangée, emplacement et solvabilité précèdent la construction. Les prérequis viennent des sommets des piles propres, chaque pile et carte physique ne pouvant être réutilisée dans la sélection. Les anciennes piles fusionnent sous la nouvelle, leurs PM restent comptés ; le sommet actif est remplacé.

La commande complète, l'orchestration automatique éventuelle, l'observation d'historique, les échéances et l'ajout de commandId sont préparés avant **un seul CAS** sur la version source. Un refus de règle/score n'enregistre aucun candidat partiel. Un CAS perdant relit puis refuse ou reconnaît le même ID déjà accepté. T3/T4 vérifient des courses achat/pass et des constructions concurrentes ; T7/B1/B2 prouvent en plus les effets sur transport réel. Ces preuves ne certifient pas deux connexions PostgreSQL réelles.

Le registre persiste les **IDs acceptés**, pas les refus ni une empreinte d'acteur/payload. Un ID déjà accepté renvoie un succès duplicate avec la vue courante, pas le reçu immuable original. Ce n'est pas une exécution du nouveau payload présenté sous le même ID. L'usage client conforme préserve l'enveloppe entière. Les tests rendent explicitement cette limite visible.

## 6. Pouvoirs

### Mécanicien

Deux remises automatiques de composant, une charge de bypass, conservées entre manches. Un composant de coût de base nul ne consomme pas de remise. Le bypass désigne un index d'exigence d'une branche, exige une branche de longueur supérieure à un et vérifie toutes les exigences restantes. C'est conforme à M2.8.1 qui interdit de retirer toute une recette, et exclut FORBIDDEN_ARSENAL. Aucun achat refusé ne dépense le bypass. B2 le vérifie par vrai achat, arme lourde, refus, charge épuisée et récupération sur les deux viewports.

### Stratège

Trois charges de planification distinctes de sa charge d'intervention militaire. Activation seulement en PREPARATION avant ready, une fois par manche, carte visible non verrouillée. Débit à activation. Achat ciblé : réduction 1, plancher 0. Les cas cible achetée par un autre, achat d'une autre carte, passage et prix plancher sont observés sans inventer un remboursement. T5 exerce les résultats négatifs ; B3 exerce un résultat positif et la reprise du formulaire ; B4 restaure les formats historiques dans Chrome.

### Saboteur

**Deux usages Marché maximum**, pas une réserve autonome de deux jetons : trois jetons initiaux partagés avec le sabotage militaire et un verrou de sabotage par manche. Carte ou autre joueur, en préparation avant ready ; cible déconnectée encore valide. Le prix applique le supplément prévu. `enterMarket` conserve maintenant les deux collections ; l'achat supprime le marqueur carte et marque consommés ceux de joueur applicables. Le changement de manche filtre les anciens marqueurs joueur, pas ceux de carte.

**Durée carte invendue : non arbitrée.** La conservation intermanches du code et son test de non-régression ne sont pas une nouvelle décision LOCKED. Ne pas la traduire en « valable jusqu'à achat » comme règle définitivement validée, ni ajouter une expiration à cet audit. Les historiques non résolus sont affichés sans date inventée. APPLIED du sabotage signifie déclenchement dans un achat, sans dévoiler le prix net ou une réduction secrète adverse.

## 7. Multijoueur et confidentialité

La session authentifiée fixe gameId/playerId ; Zod valide le transport et le moteur la légalité. Le hub conserve une seule référence par joueur/partie **dans une instance**. Le gateway vérifie cette référence immédiatement avant l'engagement. Une commande déjà engagée peut aboutir après remplacement ; son ACK privé n'est pas envoyé à l'ancien socket. La fermeture tardive de l'ancien ne déconnecte pas le nouveau. Les tests comprennent les courses de présence et les vrais sockets réseau.

Les projections sont construites par destinataire ; réserves, ordre futur, identités adverses et programmations secrètes ne sont pas sérialisés. `own.resources`, ownStacks, charges et journaux restent propres au destinataire. Le journal applique une liste blanche et retire les métadonnées internes ainsi que toute économie adverse. Des tests croisés et B4 vérifient le cas restauré et reconnecté ; aucune fuite de GameView adverse n'a été identifiée dans les chemins contrôlés.

La synchronisation client repose sur la version, l'identité de partie, le joueur et l'époque de connexion ; une vieille réponse ne régresse pas la vue. Les demandes incertaines restent en mémoire du client, récupérables explicitement avec les mêmes octets ; elles ne sont pas persistées au F5. Le serveur conserve les effets et IDs acceptés, pas le brouillon ou la certitude locale d'un ancien reçu.

Deux processus servant le même gameId partagé ont chacun leur hub, leurs sessions et leurs diffusions. Le CAS de la base ne distribue ni remplacement de connexion ni notification de projection. Ce scénario est permis par les paramètres indépendants gameId/port du lanceur : risque statiquement établi, non exécuté sur MAIN/TEST. Aucun test mémoire ne ferme ce besoin d'ownership partagé.

## 8. Timeouts

### Matrice des délais réellement définis

| Phase/décision | Délai LOCKED | Ouverture/remplacement | Fallback existant | Particularités |
|---|---:|---|---|---|
| PREPARATION | 30 s commune | Transition gagnante d'entrée ; sorties quand tous prêts | PASS des non prêts | Réponse individuelle et reconnexion ne renouvellent pas |
| MARKET | 20 s par tour | Entrée puis chaque changement d'actif | Composant admissible abordable aléatoire, sinon PASS | Prix authoritative avec pouvoirs ; pas neuf timers initiaux |
| MILITARY_PROGRAMMING | 30 s commune | Entrée jusqu'au dernier verrouillage | EXERCISE des non verrouillés | Action existante non rejouée |
| ACCUSATION_WINDOW/accusation | 25 s commune | Entrée après révélation | PASS des accusations attendues | Pas de nouvelle accusation inventée |
| ACCUSATION_WINDOW/Stratège | Même échéance | Même fenêtre, décision distincte | strategistPassIntervention si requis | Sans charge ; son accusation reste séparée |
| TRUTH_PHASE | 90 s commune | Entrée après manche 9 | Soumission vide timedOut/locked | Hypothèses manquantes incorrectes ; finalisation à la dernière |
| MISSION_DRAFT | **Aucune** | Aucune échéance | **Aucun fallback validé** | Attend les neuf sélections ; absence bloquante |
| Automatiques / GAME_ENDED | Aucune | Orchestrateur / fenêtre nulle | Aucun nouveau timeout | Pas de timer de combat, de livraison ou de débrief ajouté |

P1–P6 sont bien inscrits après l'arbitrage 135.B. Les formulations anciennes « prototype non LOCKED » de M3.5 et 135.B sont supplantées pour les cinq durées. P4 fixe la date dans le candidat serveur qui gagne le CAS ; ce n'est pas un timestamp SQL pris après accusé de commit. Aucune seconde correction de date n'est effectuée après latence de stockage.

P2 conserve le temps d'arrêt ; une date déjà passée est traitée à la reprise de cette fenêtre, puis la suivante démarre au nouveau temps serveur avec son délai entier. P3 interdit toute date déduite pour l'historique. P5 conserve le premier CAS valide : un clic reçu après échéance peut encore gagner tant que l'expiration n'a pas commis. Pas de garantie de priorité au clic ou au timer.

### A — Scheduler validé dans le banc mémoire isolé

Opt-in explicite, dépôt mémoire réel privé, provenance de lanceur autorisée, port 3102 ou test sans écoute, propriétaire unique, pas de pilote PostgreSQL. Armement après CAS commis, réconciliation fraîche, contrôle d'identité fenêtre/tour/phase/manche/date et décision encore attendue. Reprise CAS bornée, ancien timer inopérant, reliquat préservé, arrêt qui attend les jobs engagés.

T9/T7 prouvent présence/reconnexion sans renouvellement, restaurations modernes futures/dépassées, refus historique sans date, races, neuf manches avec absents **après choix des missions**, finalisation GAME_ENDED et arrêt propre. Les grandes avances sont des horloges contrôlées ; pas des attentes réelles ni une panne PostgreSQL. En erreur métier/conflit persistant, le jeu se suspend explicitement plutôt que boucler ou persister un état partiel.

### B — Scheduler non raccordé au lanceur historique

`scripts/dev-server.ts` compose repository/service/gateway/app, sans scheduler ni deadlineTracking. La recherche et le test statique confirment cette absence. L'ancien TimeoutScheduler relatif reste non raccordé et ne constitue pas une voie de secours sûre : hors accusation, ses callbacks ne capturent pas tous les contextes requis. **Ne pas l'activer directement.** Cette absence respecte la restriction B.1, mais laisse un P0 pour l'objectif d'une partie persistante tolérant les absences.

### C — Aucune propriété exclusive multiprocessus PostgreSQL

INSERT ON CONFLICT protège la création initiale ; UPDATE WHERE version protège un commit. Aucun des deux ne réserve la gestion de la partie au processus courant. Le registre singleton du banc ne s'étend pas à la base partagée. P6 reste donc non démontré/non garanti pour ce déploiement. Pas de faux raccourci via un port différent, une variable d'environnement ou un simple verrou en mémoire.

## 9. UI/UX et portée réelle de Chrome

Les panneaux actuels lisent les champs reçus, pas une copie du catalogue. Marché en MARKET ; programmation des pouvoirs en PREPARATION ; récapitulatifs personnels et historiques consultables ensuite. Sélection de carte, piles d'ingrédients, mode Mécanicien, récapitulatif, envoi unique, reçus et messages sont raccordés à submitCommand. Les champs de recette différencient null (sans prérequis), undefined (indisponible), branches OU, joker et cartes distinctes. Les ressources inconnues ne deviennent pas zéro.

| Famille | Réellement joué dans Chrome avant 137 | Seulement moteur/service/React simulé ou non démontré dans Chrome |
|---|---|---|
| Standard B1 | Achat composant, arme avec consommation, refus recette, passage, ressources, remplacement d'onglet, perte d'ACK et reprise | Achat de chaque arsenal, Jugement Dernier, toutes alternatives, refus d'insolvabilité dédié |
| Mécanicien B2 | Remise composant, bypass arme lourde, refus, charge 0, reconnexion/reprise | Toutes branches/cartes et toutes configurations de prix |
| Pouvoirs B3 | Deux formulaires, carte et joueur Saboteur, confirmations, compteurs/verrous, reconnexion, reprise même ID, résultats positifs | Refus spécifiques des pouvoirs, résultat négatif Stratège déclenché par utilisateur navigateur |
| Historique B4 | JSON ancien réellement lu/restauré ; UNAVAILABLE/PARTIAL ; propriétaires et témoin après reconnexion ; zéro erreur JS | Pas snapshot MAIN/TEST, pas restauration PostgreSQL, pas journal corrompu/futur |
| Absences T7/T9 | **Pas navigateur** pour scheduler jusqu'à GAME_ENDED | Vrais WebSockets + moteur/service/scheduler/horloge contrôlée, après missions normales |

Deux viewports 1440×900 et 390×844 ; pas validation sur téléphone physique ni audit exhaustif d'accessibilité. Les captures montrent la présentation d'un état, pas la preuve de son débit : la preuve économique vient des assertions de trames/vues/états dans les tests.

Artefacts disponibles : `artifacts/step130/results/.last-run.json` et `artifacts/step136B1/results/.last-run.json` indiquent passed. Les scripts B1/B2/B3 correspondent aux six parcours antérieurs annoncés ; B4 à quatre. Les fichiers `verification.json` B4 attestent lecture/restauration, cohérence et confidentialité, et **zéro commande de jeu navigateur** pour ces scénarios de lecture. Un dernier marqueur passed ne remplace pas un journal détaillé ou un rejeu ; les limites historiques d'échec ponctuel de B1 restent consignées en 136.B.

## 10. Compatibilité historique et contradictions

| Point | Confrontation actuelle | Conclusion / priorité |
|---|---|---|
| 132 : sabotages effacés | K3 enterMarket conserve maintenant l'état ; T5 passe avec coûts réels | Défaut fermé par 134, pas P0 actuel |
| 132/136 : pouvoirs React et champs privés absents | K4/K8 présents ; T5/T8 et B3/B4 | Réserve fermée au périmètre mémoire/Chrome, pas certification DB |
| 133 : quatre tests it.fails | Fichier actuel comporte quatre tests ordinaires réussis | Rapport historique avant correction, pas tests encore masqués |
| M2.3 : pouvoirs différés | M2.4 et implémentation ultérieure les intègrent | Lire chronologiquement ; pas absence actuelle |
| M3.5/135.B : durées non LOCKED | Journal 135.C + deadline-policy les fixent | Décision postérieure prioritaire |
| 135.C B arrêté puis B.1 réalisé | K7 limité mémoire ; K6 historique inchangé | Pas contradiction : restriction de portée toujours active |
| S3 : architecture snapshot + journal d'audit append-only | Classe PostgresAuditLog définie, aucun appel applicatif retrouvé dans serveur/scripts | Couplage non implémenté ; ne pas affirmer audit durable complet |
| Versions de Truth contradictoires dans anciens documents | Dernières décisions imposent +1/−1 par armée/rôle, sans bonus combiné | Corrections ultérieures prioritaires ; pas réouverture de score ici |
| Commentaire de fixture 136.B.1 « première préparation sans stock visible » | K3 beginRound appelle fillRow dès round 1 | Commentaire inexact ; la première erreur réelle était un MarketSlot passé au lieu de son ID. Le cycle supplémentaire de fixture reste valide, sans impact production |
| Compteurs Saboteur « deux utilisations » versus trois jetons | M2.4 limite les usages Marché, M2.8 partage les jetons | Pas contradiction, deux compteurs distincts nécessaires |

Snapshots historiques : restauration ne remélange ni ne convertit le catalogue. Pas de nouveau journal à la lecture ; activation nouvelle produit PARTIAL, résolution d'un ancien marqueur sans entrée n'invente pas son passé. UNAVAILABLE reste explicite. Les anciens sabotages déjà perdus avant correctif ne sont pas reconstitués. Les fenêtres absentes ne sont pas déduites et aucun scheduler ne se déclenche à une connexion.

L'historique Diplomate/combat ancien inconnu peut encore empêcher le calcul final avec une erreur explicite ; les tests couvrent l'absence de sauvegarde partielle. C'est un risque de compatibilité de fin de partie, pas une raison d'assimiler « inconnu » à zéro ou d'altérer une sauvegarde pendant l'audit.

## 11. Écarts P0/P1/P2

Les priorités sont relatives au périmètre : un P0 de déploiement n'est pas un défaut reproduit dans le banc mémoire privé. Aucun incident sur une partie existante n'est inféré.

| Écart | Cause et conséquence | Reproduction sûre / preuve | Correctif proposé et dépendances | Critère de fermeture |
|---|---|---|---|---|
| E01 — **P0 persistant**, progression sans joueur | Scheduler historique non raccordé : une décision attendue peut bloquer | Composition K6 et test statique ; aucun essai sur partie réelle | Après E02, raccordement dédié sur fenêtres persistées, shutdown et observabilité, dans un incrément autorisé | Partie fictive persistante autonome après missions, toutes phases, redémarrage et concurrence sans doublon |
| E02 — **P0 persistant**, propriétaire partagé absent | Deux processus peuvent gérer le même gameId ; hubs et timers non coordonnés | Raisonnement statique K5/K6 ; insert-only n'exclut pas la restauration parallèle | Décider puis implémenter une propriété exclusive démontrable par partie et la perte de propriété ; pas singleton mémoire seul | Deux processus sur stockage indépendant : un propriétaire unique, ancien révoqué incapable d'agir/diffuser, reprise et arrêt sûrs |
| E03 — **P0 partie autonome depuis préparation initiale**, MISSION_DRAFT | Aucun délai/fallback validé ; tous les tests d'absence commencent après choix normaux | T9 montre fenêtre absente ; draft attend tous les verrous | Arbitrage produit explicite de durée/action/absence avant toute implémentation | Scénario fictif avec absent au draft progresse selon la nouvelle règle, sans missions inventées ni fuite |
| E04 — **P1 clôture normative**, sabotage carte invendue | Pas de durée LOCKED ; le code conserve et le journal reste en attente | T5 conservation intermanches, sources 133/134/136 | Retrouver la source ou décider durée et résolution à expiration ; aucune règle choisie ici | Décision référencée, cycle moteur/historique et UI cohérents, tests achat tardif/non-achat |
| E05 — **P1 certification persistante**, PostgreSQL non démontré | SQL simulé ne vérifie pas serveur, transactions, crash, deux connexions/processus | T4/T9 exécuteurs isolés relus ; aucun accès DB réelle dans l'audit | Base PostgreSQL de test indépendante explicitement autorisée, sans MAIN/TEST ; dépendances E02/E01 pour scheduler | Inserts concurrents, CAS, crash/restauration catalogue/charges/journaux/IDs, aucun double effet, résultats conservés |
| E06 — **P1 exploitation**, journal d'audit non raccordé | Classe append-only sans appel ; pas de couplage durable événement/snapshot | Recherche des usages : uniquement définition de PostgresAuditLog | Cadrer garantie d'audit/atomicité et raccorder selon décision autorisée, sans journal fantôme après CAS perdant | Événement unique par acceptation, pas d'événement de candidat refusé, comportement sur panne testé dans stockage indépendant |
| E07 — **P1 exposition/logs**, lanceur local non durci | Logger HTTP par défaut et émission de liens de session ; sessions recréées au lancement | Lecture K6/http uniquement, aucune sortie sensible d'une instance | Avant logs partagés ou exposition distante : politique explicite d'auth/session et masquage, sans publier les journaux actuels | Tests de non-divulgation des jetons et de reconnexion après redémarrage ; périmètre local/public explicite |
| E08 — **P1 reprise historique avec absences**, activation d'échéance absente | P3 interdit l'activation implicite, outil ciblé d'activation non trouvé | withDeadlineTracking réservé à nouvelle partie ; restore garde undefined | Opération admin de prévisualisation/version/confirmation à autoriser séparément ; E02 avant exploitation | Ancienne fixture peut être activée une fois explicitement, aucun effet sur lecture, redémarrage ou autre partie |
| E09 — **P2 confidentialité prédictive**, PRNG non cryptographique | Seed 32 bits / Mulberry32 ; pas garantie contre inférence de l'ordre | Lecture K2, aucune attaque exécutée | Évaluer modèle de menace avant exposition compétitive ; ne pas rééquilibrer ni changer aléatoirement sous audit | Garantie d'aléa choisie explicitement et tests de reproductibilité/confidentialité adaptés |
| E10 — **P2 couverture réseau/Chrome avancée** | Arsenal, Jugement Dernier, certaines alternatives et refus/résultats négatifs de pouvoirs surtout unitaires | Inspection des assertions B1–B4/T1/T3/T5 | Petits scénarios représentatifs isolés, pas 87 copies tautologiques | Au moins arsenal et exemple de résultat négatif/solvabilité au réseau puis Chrome, avec assertions économiques réelles |
| E11 — **P2 limites de récupération**, mémoire locale/ledger réduit | F5 perd l'enveloppe ; IDs sans empreinte et reçus refusés non archivés | K5/K9, T4/T8 explicitent ces limites | Clarifier UX/contrat avant extension ; ne pas annoncer restauration d'un reçu immuable | Comportement F5 et réutilisation d'ID documentés et testés dans périmètre convenu |
| E12 — **P2 UX/exploitation**, limites restantes | Chargement lent non isolé, ancien onglet pas spontanément notifié, diagnostic scheduler bloqué après erreur, pas accessibilité exhaustive | Lecture K7/K8 et couverture des scénarios | Tests ciblés et diagnostic opérateur ; aucune refonte DA prioritaire | États compréhensibles, erreurs observables, reprise explicitement définie sans retries incontrôlés |
| E13 — **P2 qualité de preuve/documentation** | Certains vieux tests restent des placeholders ; originaux V1/M1 manquants ; commentaires/statuts anciens | `index.test.ts` contient encore expect(true) sur charges Intel et tests typeof ; ce n'est plus le test économique corrigé en 133 | Retrouver/archiver les références ; dans une étape dédiée remplacer les assertions vides et actualiser la traçabilité | Chaque revendication rattachée à une assertion réelle ; ne pas changer les tests pendant 137 |

Pour E13, l'absence du V1 intégral empêche une certification exhaustive de la référence (réserve documentaire de niveau **P1 pour cette certification**), sans constituer en soi un nouveau bug moteur. Les tests réels plus récents protègent de nombreux comportements ; les 734 réussites ne doivent pas être traitées comme 734 preuves de force égale.

## 12. Trois verdicts indépendants

**A — GO CONDITIONNEL.** Le socle demandé est présent : catalogue conforme à la transcription, achats/constructions autoritaires, conservation, trois pouvoirs et interfaces. Les pertes 133 sont corrigées, l'ancienne lacune navigateur 136.B est couverte par B4. Conditions : résoudre E04 pour clôture réglementaire ; limiter l'exploitation aux conditions connues ; ne pas appeler cette conclusion certification exhaustive du V1 absent ou des absences en stockage historique.

**B — GO CONDITIONNEL.** Réseau réel, remplacement des connexions, confidentialité, récupération et absence de doublons sont démontrés pour une instance mémoire isolée. Les deadlines B.1 permettent une progression avec absents après missions, sur horloge contrôlée. Conditions : missions verrouillées normalement, opt-in scheduler si requis, un propriétaire privé. **Pas de GO pour une partie autonome de bout en bout dès MISSION_DRAFT** : E03 reste P0 dans ce périmètre élargi. Aucun GO distribué déduit de cette preuve.

**C — NO-GO.** E01/E02 empêchent de promettre progression automatique et propriété unique sur le chemin persistant. E05/E06/E07/E08 ajoutent des réserves de certification et d'exploitation. Un test humain local supervisé avec neuf joueurs présents n'est pas une validation de déploiement persistant autonome. Aucun accès à la base partagée n'est autorisé par ce verdict.

## 13. Plan de fermeture priorisé

1. **Arbitrages courts et indépendants** : durée de sabotage invendu E04 ; politique d'absence MISSION_DRAFT E03 ; récupération de la référence V1/M1. Produire décisions explicites avant code, sans modifier les autres règles.
2. **Propriété de partie persistante** E02 : choisir une garantie compatible avec P6, tester perte/reprise et plusieurs processus sur stockage fictif indépendant. Préciser aussi la portée de connexion unique et des diffusions.
3. **Raccordement persistant contrôlé** E01/E08 : reprendre fenêtres existantes, ne pas activer implicitement les historiques, traiter arrêt/erreur ; tests de progression avec absents et aucun double revenu/achat/effet.
4. **Certification PostgreSQL et exploitation** E05/E06/E07 : base de test dédiée à autoriser, CAS/insert/crash/restauration, journal d'audit et logs sans secrets. Aucun usage des parties MAIN/TEST comme fixtures.
5. **Couverture complémentaire ciblée** E10–E13 : arsenal représentatif, résultat négatif de pouvoir en Chrome, insolvabilité réelle, F5, chargement et notification d'onglet. Maintenir la direction artistique et éviter une refonte générale.

Ce plan est une proposition, pas l'engagement de l'étape 138 ni une autorisation de correction.

## 14. Risques résiduels

- Les horloges absolues supposent une horloge serveur fiable ; pas de coordination de temps distribuée démontrée.
- Des erreurs métier ou de contention peuvent suspendre une partie plutôt que contourner une règle. Le comportement est sûr pour l'intégrité mais nécessite une exploitation explicite.
- Les journaux v1 sont supposés structurellement cohérents ; pas de migration/réparation automatique d'une sauvegarde corrompue ou future.
- Snapshots anciens avec historique de combats inconnu : pas de classement fabriqué, échec final possible et connu.
- Règles testées avec le catalogue validé, pas certification de tous les Recipe arbitraires autorisés par le type ni de toute combinaison de pouvoirs.
- Pas de test à neuf navigateurs humains simultanés, téléphone physique, accessibilité exhaustive, charge longue durée ou redémarrage PostgreSQL réel.
- Les durées LOCKED sont implémentées ; cet audit ne certifie pas leur confort utilisateur ou l'équilibrage des 117 cartes sur neuf manches.

## 15. Tests exécutés et limites de preuve

Commandes réellement exécutées dans 137, sans modifier les tests :

```powershell
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
```

Résultat : **734 tests réussis, 47 fichiers, aucun échec, durée Vitest 33,65 s** ; TypeScript terminé avec code 0. La suite inclut les réseaux mémoire isolés et leurs tests de fermeture, le test B4 en mode mémoire sans écoute, les assertions réelles de sabotages et les parcours de neuf manches. L'exécuteur SQL simulé n'ouvre pas PostgreSQL.

Les comptages du catalogue ont également été recalculés en lecture seule via PowerShell, sans importer un lanceur. Aucun test ajouté, désactivé ou modifié. Le total de réussites n'efface pas les placeholders hérités explicitement exclus des preuves pertinentes.

**Aucune exécution Playwright dans 137.** Les résultats antérieurs six parcours B1–B3 et quatre B4 sont des preuves historiques dont les scripts/assertions et artefacts ont été inspectés. Aucun nouveau test navigateur de neuf manches ou de production n'est revendiqué. Aucun classement global de sécurité ou audit cryptographique n'est établi par une capture d'écran.

## 16. Confirmation d'isolation

Aucun accès PostgreSQL partagé, aucune partie MAIN/TEST lue ou modifiée, aucun redémarrage de leurs serveurs, aucune activation du scheduler historique, aucune installation ou migration. Seul ce rapport est créé ; aucune correction des écarts.

Les tests existants utilisent des IDs fictifs, dépôts mémoire privés/exécuteurs SQL simulés et le banc réseau isolé autorisé. Les sessions et sorties sensibles des lanceurs ne sont pas exposées dans le rapport.

Contrôle des écoutes après les tests : MAIN **3000/PID 7336**, TEST **3001/PID 5860**, client historique **5173/PID 18360** toujours présents ; aucun listener sur **3102/5174**. Les commandes Vitest et TypeScript sont terminées. Aucun serveur historique n'a reçu de commande de jeu.

**Arrêt après le rapport. Pas de correction, pas d'étape 138, pas de déploiement ou d'activation. Validation explicite attendue.**
