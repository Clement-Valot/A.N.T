# Étape 132 — Audit de complétude du Marché MVP

## Verdict

**NO-GO pour déclarer le Marché MVP complet, tous pouvoirs et absences compris.** Le socle catalogue/achat/construction/Mécanicien est fonctionnel et validé sur le banc isolé. Ce verdict ne remet pas en cause les parcours effectivement réussis : il tient compte de chemins non exercés par ces scénarios, notamment le sabotage programmé en préparation et le déclenchement réel des timeouts.

Un test encadré avec neuf joueurs présents, catalogue officiel explicitement activé, achats normaux et Mécanicien peut continuer dans un environnement isolé. Il ne représente pas la complétude de toutes les règles du Marché ni une certification de production.

Audit en lecture seule du code, des contrats, des tests et des artefacts existants. **Seul ce rapport est créé.** Aucun test, serveur ou partie lancé à cette étape ; aucun code corrigé, aucun accès PostgreSQL. Dernière validation exécutée à l'étape 131 : 627 tests Vitest réussis, quatre parcours Playwright réussis et TypeScript sans émission réussi. Ces résultats ne sont pas présentés comme une nouvelle exécution de l'audit 132.

## Sources et portée de la preuve

Ordre appliqué : décisions LOCKED ultérieures, définitions historiques validées, contrats M2.x pertinents, puis implémentations et preuves de tests. Le cahier V1 intégral n'a pas été localisé comme document autonome dans les fichiers du dépôt examinés : les contrats M2.x déclarent en reprendre les règles validées. L'audit ne prétend pas avoir revérifié un document original indisponible. Le classeur historique est présent au chemin déjà fourni, mais ses onglets ne sont pas relus ici ; la transcription validée et ses tests de fidélité constituent la référence du catalogue pour cet audit.

| Réf. | Source ou preuve examinée |
|---|---|
| R1 | [DECISION-LOG.md](../decisions/DECISION-LOG.md) : M2.8.1, décisions de combat M2.13, cinq décisions Marché du 27/10/2026, cycle de vie étape 116, connexion unique étape 129 |
| R2 | [M2.3 Market/Craft](../technical/M2.3-market-craft.md), [M2.4](../technical/M2.4-military-programming.md) pour M2.3.1 : planification du Stratège et sabotage Marché |
| R3 | [M2.8](../technical/M2.8-role-engine.md), [M2.8.1](../technical/M2.8.1-role-engine-complete.md) : réductions et contournement du Mécanicien |
| R4 | [Catalogue source](CATALOGUE-SOURCE-9P.md), [mapping](CATALOGUE-MAPPING.md), [points à valider](CATALOGUE-POINTS-A-VALIDER.md) |
| R5 | [M3.5](../technical/M3.5-presence-timeouts-recovery.md), [M3.7](../technical/M3.7-server-lock.md), [gestion des connexions](../technical/WEBSOCKET-CONNECTIONS.md) |
| C1 | `packages/game-data/src/market-catalogue.ts`, `index.ts` : définitions, générateur et capacités |
| C2 | `packages/game-core/src/official-market-stock.ts` : mélange, installation et inspection |
| C3 | `packages/game-core/src/index.ts` : beginRound, passPreparation, enterMarket, recipeSatisfied, purchaseMarketCard, marketPurchaseCost, passMarket, timeoutMarket, projectGameView |
| C4 | `packages/protocol/src/index.ts` : commandes, GameView, recettes, piles et compteurs privés |
| C5 | `apps/server/src/index.ts`, `transport.ts`, `http.ts`, `timeouts.ts`, `automatic-phases.ts` |
| C6 | `apps/server/src/local-test-game.ts`, `local-game-creation.ts`, `persistence.ts`, `schema.sql`, `db-schema.ts`, `scripts/dev-server.ts` |
| C7 | React : main.tsx, MarketPanel, MarketPreparation, MarketRecipe, MechanicMarket, MarketResult, CommandRecoveryPanel ; helpers market-draft, market-command, mechanic, command-recovery, view-sync |

Les rapports 117–131 ont été confrontés aux implémentations et aux assertions, pas utilisés comme seules preuves.

### Tests consultés

| Réf. | Fichiers et portée réelle |
|---|---|
| T1 | `packages/game-data/src/market-catalogue.test.ts` : 87/117, valeurs des documents indépendantes des objets testés, références fixes, recettes, fixtures séparées |
| T2 | `packages/game-core/src/official-market-stock.test.ts` : capacités 1/2/3/4/5/9, mélange, conservation, épuisement des 63 composants, restauration et partitions |
| T3 | `packages/game-core/src/recipes-step113.test.ts`, `regressions-step87.test.ts`, `index.test.ts` : règles de recettes, jokers, piles distinctes, PM, alignement et moteur générique |
| T4 | `apps/server/src/official-market.test.ts`, `official-market-integration.test.ts`, `local-game-creation.test.ts` : création/restauration, achats, trois scénarios jusqu'à manche 5 ; **SQL simulé**, pas PostgreSQL réel |
| T5 | `apps/server/src/market-projection.test.ts`, `security.test.ts`, `transport.test.ts`, `command-idempotence.test.ts`, `reconnection.test.ts` : projections, identité, versions, CAS, commandes engagées et restauration |
| T6 | `apps/client/src/market.test.tsx`, `market-details.test.tsx`, `market-draft.test.tsx`, `market-command.test.tsx`, `command-recovery.test.tsx`, `view-sync.test.tsx`, `mechanic.test.tsx` : tests React/helpers et intégration mémoire, **pas navigateur** |
| T7 | `apps/server/src/official-market-network.test.ts`, `reconnection-network.test.ts`, `isolated-server.test.ts` : vrais WebSockets réseau, backend mémoire |
| T8 | `tests/browser/market.browser.mjs` : vrai React/Chrome, composant puis arme, refus, passage, ancienne connexion et ACK perdu ; desktop et mobile |
| T9 | `tests/browser/mechanic.browser.mjs`, `mechanic-server.mjs` : vrai React/Chrome, achat normal et contournement d'arme lourde, refus, charge zéro, reconnexion/reprise ; desktop et mobile |
| T10 | `apps/server/src/regressions-step104.test.ts` : verrouillage des pouvoirs après préparation ; `strategist-timeout.test.ts` : scheduler à horloge simulée pour l'accusation ; tests de neuf manches/partie complète pour orchestration |

## Catalogue : contrôle indépendant effectué pendant cet audit

Les lignes JSON des définitions ont été lues directement depuis `market-catalogue.ts` et agrégées en PowerShell, sans importer le moteur ni créer une partie.

| Catégorie | Définitions | Exemplaires N pour neuf joueurs |
|---|---:|---:|
| COMPONENT | 27 | 63 |
| WEAPON | 27 | 27 |
| HEAVY_WEAPON | 18 | 18 |
| FORBIDDEN_ARSENAL | 15 | 9 |
| **Total** | **87** | **117** |

Autres résultats directs : **24 définitions à quantité zéro**, **60 recettes structurées**, **30 définitions avec alternatives**. F et N restent distincts dans les documents source ; le générateur utilise quantity9P, donc N.

Le générateur forme les IDs `definitionId#copy` et exclut les quantités nulles. T1 vérifie tous les IDs uniques, la répartition physique et chaque valeur source, avec six références fixes supplémentaires. Ce n'est pas une simple comparaison d'un générateur à sa propre sortie.

Le mélange est Fisher-Yates par catégorie, alimenté par Mulberry32 et rejet pour éviter un biais modulo intentionnel. La graine uint32 est fournie par le serveur ; `dev-server.ts` utilise randomBytes. L'ordre résultant est conservé dans row.deck puis slots/piles : une restauration ne remélange pas. Le générateur n'est pas cryptographique ; aucune certification cryptographique ou de résistance à l'inférence de seed n'est revendiquée.

L'inspecteur contrôle les réserves et emplacements, pas à lui seul l'ensemble des piles de joueurs. T4 complète la preuve en vérifiant la partition de 117 instances, y compris les historiques de piles. Ne pas confondre les exemplaires hors réserve avec un registre persistant de ventes ou une défausse.

## Matrice de complétude

Légende de couverture : **U** unitaire/moteur ou rendu React simulé ; **I** intégration mémoire/SQL simulé ; **W** WebSocket réseau réel ; **D/M** Playwright desktop/mobile. `✓` = assertion/scénario pertinent retrouvé ; `—` = non couvert à ce niveau ; `n/a` = niveau non pertinent pour cette donnée pure. Une couverture de famille de recettes n'est pas une partie jouée avec chacune des 87 définitions. Confiance : forte sur les assertions déterministes ; moyenne sur la composition des scénarios ou faute d'original V1/validation PostgreSQL ; faible lorsqu'une exécution positive manque.

Le risque qualifie l'écart restant, pas la gravité intrinsèque d'un mécanisme valide.

| ID | Fonctionnalité | Règle / source | Moteur | Protocole | React | Tests / confiance | Statut | Risque |
|---|---|---|---|---|---|---|---|---|
| C01 | 87 définitions, noms/coûts/PM/familles exacts | R1/R4, C1 | Référentiel gelé | Champs visibles | Données serveur | T1 ; U✓ I✓ W sous-ensemble D/M sous-ensemble ; forte | VALIDÉ | P3 : pas de nouvelle lecture exhaustive XLSX |
| C02 | 117 copies, 63/27/18/9 | R1/R4, C1 | Générateur pur | Réserves non exposées | Pas de catalogue local | T1/T2/T4 ; U✓ I✓ W— D/M n/a ; forte | VALIDÉ | Aucun écart constaté |
| C03 | 24 définitions N=0 conservées, non distribuées | R1/R4, C1 | Exclues des instances | Pas de réserve | Aucune invention | T1/T2 ; U✓ I✓ W— D/M n/a ; forte | VALIDÉ | Aucun |
| C04 | Unicité physique et absence de recyclage | R1, C1/C2/C3 | Réserves/slots/piles, aucun retour | IDs visibles et propres | IDs réels proposés | T1/T2/T3/T4/T7 ; U✓ I✓ W✓ D/M sous-ensemble ; forte | VALIDÉ | Épuisement complet navigateur non testé |
| C05 | Mélange séparé, seed serveur, restauration fidèle | R1, C2/C6 | Ordres par catégorie persistés | Seed et ordres cachés | Aucun calcul | T2/T4 ; U✓ I✓ W indirect D/M indirect ; forte | VALIDÉ | P2 production : PRNG non cryptographique |
| C06 | Activation explicite et mode fixé à la création | C6 | Officiel opt-in | Pas de conversion joueur | Même vue générique | T4/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Historique vide par défaut, intentionnel |
| C07 | Création unique et restauration sans écrasement | R5, C6 | INSERT ON CONFLICT, CAS | Pas de commande joueur | Reconnexion seulement | T4/T5 ; U✓ I✓ W indirect D/M indirect ; moyenne | PARTIEL | P2 : PostgreSQL réel multi-processus non certifié |
| V01 | Capacités 7/6, +3 manche 3, +1 manche 5 | R2/R1, C1/C3 | Déblocages conservés | Rangées verrouillées/vides | États distincts | T2/T4/T6 ; U✓ I✓ W manches 1–2 D/M manches 1–4 ; forte | VALIDÉ | P2 : déblocage arsenal non joué dans Chrome |
| V02 | Invendus conservés entre manches | R1, fillRow/beginRound | Emplacements occupés conservés | Vue des cartes restantes | Rendu de la nouvelle vue | T2/T4 ; U✓ I✓ W partiel D/M indirect ; forte | VALIDÉ | Aucun renouvellement automatique |
| V03 | Réapprovisionnement du seul emplacement acheté | R1/R2, purchaseMarketCard | Tirage immédiat après achat | Nouvelle carte visible | Réconciliation de sélection | T2/T4/T7/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Stock épuisé : emplacement vide prévu |
| V04 | Pas de retrait hors achat/défausse | R1, C2/C3 | Pas d'opération de retrait joueur | Aucune commande de défausse | Aucun contrôle de défausse | T2 ; U✓ I✓ W— D/M indirect ; forte | VALIDÉ | Effets futurs hors périmètre |
| V05 | Nom/catégorie/familles/coût/PM | C4/C7 | Valeurs projetées | Champs existants | Affichage réel | T5/T6/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Aucun écart sur scénarios |
| V06 | Recettes simples, alternatives OU, distinctivité | R1/R4, C4/C7 | Projection structurée détachée | recipe null/undefined distincts | Détails à la demande | T1/T5/T6/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Toutes les descriptions non parcourues dans Chrome |
| V07 | Soldes personnels, inconnus et zéro | C4/C7 | own.resources uniquement | Additif, nullable | Aucune valeur inconnue forcée à 0 | T5/T6/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Aucun solde adverse exposé |
| V08 | Piles actives disponibles et sélection | R2, C4/C7 | ownStacks | Sommet/count/PM/sabotage | Sélection et récapitulatif | T3/T6/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | P2 : inventaire surtout accessible pendant préparation d'une recette |
| V09 | Chargement, hors ligne, refus, données manquantes | C7 | Refus authoritative | Vues optionnelles | États présents | T6/T8/T9 ; U✓ I✓ W✓ D/M erreur/reconnexion ; moyenne | PARTIEL | P2 : latence initiale contrôlée non testée |
| V10 | Desktop/mobile | C7 | n/a | Identique | 1440×900 / 390×844 | T8/T9 ; U rendu I✓ W✓ D✓ M✓ ; forte sur viewports | VALIDÉ | P2 : téléphone physique et audit accessibilité non réalisés |
| A01 | Achat = construction immédiate, pas de main | R2, purchaseMarketCard | Une mutation composée | PURCHASE_MARKET | Confirmation explicite | T3/T4/T7/T8 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Aucun |
| A02 | Coût personnalisé et solvabilité | R2/R3, marketPurchaseCost | Serveur calcule/débite | Prix reçu, pas de prix envoyé | Aucun recalcul local | T3/T4/T6/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte pour standard/Mécanicien | PARTIEL | P0 sur surcharge Saboteur perdue au changement de phase, voir E01 |
| A03 | Phase/tour/rangée/emplacement valides | R2, C3/C5 | Gardes avant mutation | Version et IDs | Garde achat/passage commune | T3/T5/T6/T7 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Aucun |
| A04 | Sommets actifs, propriété, piles/instances distinctes | R1/R2, recipeSatisfied | Contrôles et recherche d'affectation | IDs de piles seulement | Pas de validation locale concurrente | T3/T6 ; U✓ I✓ W construction D✓ M✓ ; forte | VALIDÉ | Toutes attaques malveillantes non jouées dans Chrome |
| A05 | Fusion des historiques et conservation des PM | R2, purchaseMarketCard | Nouvelle pile et cumul conservé | Vue du résultat sans GameState | Reçu et piles | T3/T4/T7/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Historique complet volontairement non projeté |
| A06 | Alignement +1 par carte construite correspondante | R1 M2.13, alignmentForceBonus | Historiques comptés, UNIVERSAL seul exclu | Pas de calcul concurrent envoyé | Pas de simulateur local | T1/T3/T4 ; U✓ I✓ W indirect D/M— ; forte | VALIDÉ | P2 : effet Force non certifié par un combat navigateur |
| A07 | UNIVERSAL remplace une famille sans réutilisation | R1 décision 1, familyMatches | Matching et backtracking | Familles/recettes | Explication du joker | T1/T3/T6/T9 ; U✓ I✓ W✓ D✓ M✓ partiel ; forte | VALIDÉ | Cas complexes surtout testés en moteur |
| A08 | Alternatives : une branche complète, pas un mélange | R1 décision 4, recipeSatisfied | some(branch) | Branches distinctes | OU explicite | T1/T3/T6 ; U✓ I✓ W sous-ensemble D/M sous-ensemble ; forte | VALIDÉ | Toutes alternatives non achetées dans Chrome |
| A09 | Chaque ingrédient lié à la cible, pas entre ingrédients | R1 décision 3, mapping/recipeSatisfied | Liens compilés dans les exigences/branches ; R08 cible UNIVERSAL | Ingrédients/familles | Règle vérifiée serveur | T1/T3 ; U✓ I✓ W— D— M— ; forte pour les recettes compilées | VALIDÉ | P2 : achat officiel de ces arsenaux non joué navigateur |
| A10 | Jugement Dernier : trois armes AIR/NAVAL/LAND distinctes | R1 décision 2, EACH_ARMY_WEAPON | Affectations/jokers | Exigence groupée | Texte spécifique | T1/T3/T6 ; U✓ I✓ W— D— M— ; forte en moteur | VALIDÉ | P2 : pas de construction réseau/navigateur de cette carte |
| A11 | Refus sans mutation partielle | R2/R5, execute/CAS | Calcul avant commit | DOMAIN_REJECTED + vue | Messages et brouillon | T3/T5/T6/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Un refus n'est pas enregistré comme acceptation |
| A12 | Passage et progression vers militaire | R2, passMarket/advanceMarketTurn | Un achat ou passage par tour | PASS_MARKET | Bouton protégé | T4/T7/T8 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Aucun |
| A13 | Fallback Marché achat composant abordable sinon passage | R2/R5, timeoutMarket/applyTimeout | Disponible et CAS | Action système, pas joueur | Aucun timer authoritative affiché | T3/T5/T10 partiel ; U/I surfaces, W— D— M— ; moyenne | PARTIEL | P0 : scheduler non raccordé aux lanceurs ; voir E02 |
| A14 | Synchronisation par version/partie/époque | R5, view-sync | Vues authoritative | gameVersion | Anciennes vues/anciens sockets filtrés | T5/T6/T7/T8 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Régression réseau et affichage séparés dans les tests |
| M01 | Deux réductions automatiques de composants | R3, marketPurchaseCost | Compteur existant décrémenté après achat | Prix personnel et compteur privé | Pas de remise recalculée | mechanic.test/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Composant de coût de base nul ne consomme pas la réduction |
| M02 | Une charge de contournement, pas de reset entre manches | R1/R3, private.role | Persistante, après achat accepté | own.mechanic privé | Compteur reçu uniquement | mechanic.test/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Ancien compteur absent reste inconnu |
| M03 | Arme/arme lourde, une exigence, autres obligatoires | R3, purchaseMarketCard | Validation existante | Index existant | Mode normal/Mécanicien | mechanic.test/T3/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Armes officielles à une exigence non contournables en entier |
| M04 | Position, pas branche choisie par le client | C3/C4, contrat M2.8.1 | Recherche de branche restante valide | Pas de branchId | Branches concernées expliquées | mechanic.test/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Limite contractuelle explicitée, pas nouvelle commande |
| M05 | Charges absentes/null/zéro et ancien client | C4/C7 | Projection nullable, aucune migration | Champ optionnel | Normal conservé, pouvoir désactivé si inconnu | mechanic.test ; U✓ I✓ W compteur valide D✓ M✓ ; forte | VALIDÉ | États inconnus volontairement non réparés |
| M06 | Reconnexion/JSON/restauration, ACK perdu sans double charge | R5, processedCommands | Charge et ID dans même snapshot | Enveloppe originale | Reprise explicite | mechanic.test/T7/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte mémoire | VALIDÉ | P2 : PostgreSQL officiel/Mécanicien réel non certifié |
| P01 | Planification Marché du Stratège | R2 M2.3.1, strategistPlanMarket | Programmation et remise présentes | Commande et availableActions présents | Aucun formulaire de programmation | T10 négatif/structure, W— D— M— ; moyenne | PARTIEL | P1 : interface + état privé de planification/charges/restauration manquants |
| P02 | Saboteur : surcharge sur carte | R2 M2.3.1, saboteurMarketCard | Programmée puis effacée par enterMarket | Commande présente | Aucun formulaire | T10 verrouillage ; U traversée de phase— I— W— D— M— ; forte sur défaut statique | BLOQUÉ | P0 E01 : charge consommée sans effet au Marché |
| P03 | Saboteur : surcharge sur joueur | R2 M2.3.1, saboteurMarketPlayer | Même effacement | Commande présente | Aucun formulaire | T10 verrouillage ; U traversée de phase— I— W— D— M— ; forte sur défaut statique | BLOQUÉ | P0 E01 ; interface P1 également absente |
| P04 | État privé fiable des pouvoirs Marché précédents | C3/C4 | Charges et cibles stockées | availableActions ne projette ni compteurs ni choix verrouillés | Ne peut restaurer un formulaire fiable | T5/T10 partiel ; W— D— M— ; forte sur absence des champs | PARTIEL | P1 : ne pas réutiliser les charges d'intervention militaire du Stratège |
| P05 | Réparation d'une pile sabotée, dépendance Préparation | R3 M2.8, repairSabotagedStack | Coût 1 pièce et validation | REPAIR_SABOTAGE présent | Pas d'action de réparation | T10 gardes, certains tests seulement typeof ; W— D— M— ; moyenne | PARTIEL | P1 si cette dépendance est incluse dans le parcours rôles ; pas une règle d'achat à réinventer |
| S01 | Authentification et projection individuelle | R5, gateway/projectGameView | GameState reste serveur | Principal vérifié | Vue de la session | T5/T7/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Modèle de session local, pas certification d'hébergement public |
| S02 | Réserves/ordre/charges adverses cachés | R1/R5, C3/C4 | Champs projetés explicitement | Pas de réserve dans GameView | Pas de copie locale | T2/T4/T5/T7 ; U✓ I✓ W✓ D/M parcours propres ; forte | VALIDÉ | Pas de preuve cryptographique sur le mélange |
| S03 | commandId et version/CAS | R5, execute | ID accepté atomique avec effets | Enveloppe existante | UUID et version courante | T5/T7/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte mémoire | VALIDÉ | P2 : ID non lié à une empreinte payload/acteur persistée |
| S04 | Connexion unique, anciens sockets, commandes engagées | R1 étape 129, transport/ConnectionHub | Référence active, suppression conditionnelle | UNAUTHORIZED sans vue sur socket révoqué | Époque + resynchronisation | T5/T7/T8 ; U✓ I✓ W✓ D✓ M✓ ; forte mono-serveur | VALIDÉ | P2 production : pas de coordination multi-processus pour un même jeu |
| S05 | ACK perdu et reprise explicite | R5/étape 126, CommandRecovery | Duplicate avant version | Même enveloppe | Aucun retry automatique | T6/T7/T8/T9 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | P2 : enveloppe mémoire perdue après rechargement complet |
| S06 | Refus/réponses tardives | C5/C7 | Refus sans effet ; ACK privé supprimé après révocation | Réponse de transport ≠ preuve de rejet moteur | Filtrage des anciennes vues | T5/T6/T7/T8 ; U✓ I✓ W✓ D✓ M✓ ; forte | VALIDÉ | Refus non mémorisés ; réponse originale non historisée |
| S07 | Restauration historique/officielle | C6, snapshots | Ne réinstalle ni ne remélange | Même GameView | Reconstruit depuis serveur | T4/T5/T6/T7/T8/T9 ; U✓ I✓ W✓ D✓ M✓ mémoire ; moyenne infrastructure | PARTIEL | P2 : tests SQL doubles/JSON ne certifient pas le serveur PostgreSQL réel |
| S08 | Journalisation et exploitation publique | R5, http.ts/dev-server.ts | Launcher local, logs pouvant inclure URL de session | Pas de durcissement de déploiement | Sans effet sur achats locaux | Lecture code ; W logs désactivés au banc ; confiance forte sur portée limitée | PARTIEL | P1 production : secrets dans logs locaux à traiter avant hébergement public |
| X01 | Renouvellement automatique, défausse, effets spéciaux inventés | R1/R4 | Aucun mécanisme requis | Aucune commande | Aucun contrôle | n/a | HORS PÉRIMÈTRE MVP | Ne pas les ajouter pour combler un stock épuisé |

Le statut ABSENT ne s'applique pas au module achat central. Les formulaires des pouvoirs P01–P03 sont **absents dans React**, mais leurs fonctionnalités globales sont classées PARTIEL/BLOQUÉ car des commandes et fonctions moteur existent déjà. Cette distinction évite de confondre absence d'interface et absence totale de fonctionnalité.

## Écarts constatés et contradictions

### E01 — P0 : effets de sabotage perdus entre préparation et Marché

Preuve statique directe dans `packages/game-core/src/index.ts` :

1. `saboteurMarketCard` / `saboteurMarketPlayer` exigent PREPARATION et inscrivent respectivement `game.market.cardSabotages` / `playerSabotages`.
2. Elles consomment un token et incrémentent l'usage Marché.
3. `passPreparation`, après le dernier joueur prêt, appelle `enterMarket`.
4. `enterMarket` reconstruit le marché avec `cardSabotages:{}` et `playerSabotages:[]`.
5. `marketPurchaseCost` ne peut donc plus appliquer les surcharges programmées normalement pendant cette préparation.

Cela contredit l'effet +1 décrit dans M2.4/M2.3.1. Le plan du Stratège est stocké dans l'état privé du joueur et **n'est pas effacé par ce même code** : ne pas généraliser le défaut à tous les pouvoirs.

T10 vérifie le verrouillage après préparation et l'acceptation des commandes avant verrouillage, mais pas la conservation de leurs effets au passage des neuf joueurs. Plus précisément, dans `packages/game-core/src/index.test.ts`, le test nommé « applies card + player sabotage - strategist planning with floor zero » contient seulement `expect(true).toBe(true)` : **il ne vérifie aucun prix ni effet**. D'autres anciens tests de pouvoirs vérifient seulement l'existence d'une fonction. Les 627 réussites ne constituent donc pas une preuve sur ce chemin absent de la couverture ; le titre de ce test ne doit pas être comptabilisé comme couverture économique positive. La reproduction suivante doit remplacer ou compléter explicitement cette assertion vide, sans masquer un éventuel échec.

**Pas de reproduction exécutée ni nouveau test créé en 132.** Défaut confirmé par le chemin de code ; prochaine étape recommandée : reproductions minimales séparées carte/joueur, puis correction autorisée des réinitialisations aux frontières de manche. La durée exacte d'un sabotage de carte invendue doit être reliée au texte normatif avant de choisir une nouvelle expiration ; ne pas inventer cette durée dans une correction.

### E02 — P0 pour une partie tolérant les absences : timeouts non déclenchés par les lanceurs

`TimeoutScheduler` et `AuthoritativeGameService.applyTimeout` existent, mais la recherche des usages hors tests ne retrouve aucun `new TimeoutScheduler` ni armement dans `scripts/dev-server.ts`, le gateway ou le banc isolé. Une déconnexion met à jour la présence, pas une échéance de tour. Un joueur absent peut donc bloquer le Marché indéfiniment dans ces parcours lancés.

Il ne s'agit pas d'un échec démontré du fallback pur : c'est l'absence du raccordement qui le déclencherait. Les durées PROTOTYPE_TIMEOUTS sont explicitement non LOCKED, donc un raccordement ne doit pas les transformer silencieusement en règle produit.

Point associé avant raccordement : `TimeoutScheduler.arm` capture phase/manche pour ACCUSATION_WINDOW seulement ; les autres callbacks appellent applyTimeout sans ce contexte. Un ancien timer Marché non annulé pourrait appliquer un fallback dans une phase/manche ultérieure. **Risque latent de raccordement**, pas incident observé sur une instance actuellement sans scheduler. Protéger et tester les fenêtres, l'annulation, le tour actif et les conflits CAS avant activation.

### E03 — P1 : pouvoirs Marché non accessibles et état privé incomplet

Le protocole et le dispatcher exposent STRATEGIST_PLAN_MARKET, SABOTEUR_MARKET_CARD et SABOTEUR_MARKET_PLAYER. `preparation.availableActions` annonce ces actions, mais main.tsx les rend comme libellés génériques et ne fournit pas leurs sélecteurs, confirmations ou résumés restaurés. MarketPanel lui-même ne s'affiche que pendant MARKET alors que ces programmations se font en PREPARATION.

Les cibles visibles sont déjà dans GameView.market pendant la préparation d'une partie officielle, mais les charges de planification, tokens/usages Marché du Saboteur, choix déjà programmés et états de verrouillage propres ne sont pas projetés. Les charges de `own.strategistIntervention` concernent le **pouvoir militaire distinct**, pas les trois planifications Marché ; les réutiliser serait incorrect.

La liste availableActions n'est pas une restauration détaillée de décision et ne suffit pas comme garantie d'éligibilité économique : l'autorité demeure dans les gardes du moteur. Toute nouvelle interface doit préparer une projection privée minimale autorisée, après traitement d'E01.

### E04 — P2 : couverture encore partielle des constructions de fin de partie

Jugement Dernier, les contraintes « liées », les jokers et les armes de même famille sont testés en moteur/rendu. L'intégration officielle atteint la manche 5, mais les achats de ses trois scénarios portent sur composant et arme, pas une construction d'arsenal interdit. Les quatre parcours Chrome couvrent le standard et une arme lourde avec Mécanicien, pas toutes les recettes d'arsenal ni l'épuisement des réserves dans le navigateur.

Ajouter de petits parcours représentatifs réseau puis navigateur, pas 87 copies de tests tautologiques. Le stock de 117, la conservation des invendus et l'épuisement restent conformes aux décisions validées ; aucun rééquilibrage silencieux à neuf manches n'est requis par ce manque de couverture.

Précision sur les liens : le moteur ne déduit pas un lien à partir du texte historique ou du seul nom de la carte. T3 compile les liens d'une cible hybride en alternatives de familles explicites ; les deux cartes officielles R08 ont une cible UNIVERSAL, ce qui justifie les exigences sans famille supplémentaire. La garantie porte sur cette représentation validée du catalogue, pas sur un compilateur universel de textes de recettes.

### E05 — P2 : certification PostgreSQL spécifique au Marché non établie

`PostgresGameRepository` exécute un UPDATE conditionnel de version. `insertLocalGame` utilise INSERT ON CONFLICT DO NOTHING ; schema.sql et db-schema.ts déclarent la clé primaire game_id. Ces mécanismes sont cohérents avec la garantie attendue, mais T4 utilise un SqlExecutor simulé et une Map, sans driver ou serveur PostgreSQL.

Les parcours W/D/M utilisent InMemoryGameRepository. Ils ne certifient ni crash/reprise d'un processus PostgreSQL, ni transactions sur deux connexions réelles, ni création multi-processus, ni restauration réelle du stock officiel et des charges Mécanicien depuis PostgreSQL. Les audits PostgreSQL historiques mentionnés dans la conversation ne sont pas une preuve équivalente sur ce nouveau scénario officiel.

Une base de test **indépendante** devra être autorisée et dédiée pour cette certification. Ne pas utiliser MAIN/TEST ni en déduire que PostgreSQL serait défaillant.

### E06 — P2/P1 production : garanties de reprise et d'exploitation à ne pas surpromettre

- Les IDs acceptés, pas les refus ni l'intégralité du reçu original, sont conservés. L'ID n'est pas lié à une empreinte persistante de payload/acteur. La reprise normale conserve ses octets et est validée, mais le registre n'est pas un journal cryptographiquement lié à chaque demande arbitraire.
- L'enveloppe incertaine reste en mémoire du client ; recharger complètement la page la perd. La nouvelle vue restaure l'état du jeu, pas la certitude d'un ancien reçu disparu.
- La connexion unique est gérée dans un hub par processus. Servir le même jeu depuis plusieurs processus demanderait une coordination supplémentaire ; la configuration actuelle d'un serveur propriétaire par partie doit être maintenue.
- Le banc désactive les logs HTTP et protège ses sessions. Le lanceur historique utilise le logger HTTP par défaut et écrit des URLs de session en console : ce fonctionnement local ne doit pas être considéré prêt pour une exposition publique ou une collecte de logs partagée.

Ces limites sont distinctes d'une fuite de GameView adverse : aucune fuite de ce type n'a été identifiée dans les chemins audités. Ne pas lancer une refonte de persistance ou d'authentification au seul motif de cet audit ; cadrer séparément les exigences de production.

### E07 — P2/P3 : documentation et UX

Les mentions « catalogue non raccordé », « pouvoir différé » ou « runtime non testé » dans des documents M2/M3 anciens décrivent leurs incréments historiques ; elles sont dépassées par les étapes 117–131. À lire chronologiquement, pas comme une nouvelle interdiction. Le défaut E01 est en revanche une contradiction fonctionnelle actuelle, pas une simple note historique.

Restent : défilement long sur petit écran, aperçu des piles principalement pendant la préparation d'achat, ancien onglet révoqué non notifié spontanément, latence de chargement initial non isolée dans un test, absence de téléphone physique/audit accessibilité exhaustif. Ce sont des travaux de couverture ou d'ergonomie, pas des raisons de modifier la DA ou de retarder les corrections P0/P1.

L'astérisque PM* du tableur reste une observation documentaire non expliquée dans l'onglet autorisé ; aucun bonus ou effet ne doit en être déduit. Les valeurs chiffrées validées sont conservées.

## Réponses explicites aux sept questions

1. **Catalogue officiel complet ? Oui**, au regard des 87 définitions et décisions validées : 117 copies, répartition correcte, 24 définitions N=0 conservées, recettes structurées et références indépendantes. Pas de certification supplémentaire d'un cahier V1 intégral non localisé.
2. **Règles d'achat/construction couvertes ? Oui pour le socle déterministe**, avec tests forts sur recettes, piles, PM et coûts standard/Mécanicien ; **pas complètement pour les pouvoirs de prix**, puisque le sabotage est perdu au changement de phase. Tous les modèles ne sont pas joués en navigateur.
3. **Mécanicien complet ? Oui dans le périmètre actuel** : remises, mode, index, restrictions, charge privée, refus et reprise sont implémentés et testés. Persistance PostgreSQL réelle spécifique et totalité des combinaisons de cartes restent des limites de certification, pas une règle nouvelle à développer.
4. **Marché React fonctionnel ? Oui**, standard et Mécanicien sont joués réellement desktop/mobile. Les programmations Marché Stratège/Saboteur ne le sont pas.
5. **Prêt pour une partie MVP complète ? Non**, tant que les écarts P0/P1 ci-dessus subsistent. Un parcours contrôlé où tous passent ces pouvoirs et restent présents ne valide pas leur complétude.
6. **Lacunes réellement bloquantes ?** E01 pour le respect des effets du Saboteur ; E02 pour la progression en cas d'absence ; E03 pour accéder aux pouvoirs Marché prévus depuis un navigateur. Pas de blocage constaté sur le catalogue ou le parcours d'achat normal/Mécanicien.
7. **Prochaine étape à plus forte valeur ?** Reproduction ciblée de la perte des sabotages carte/joueur à la fin de PREPARATION, avec assertions de surcharge et charges, avant toute correction ; ensuite sécuriser/raccorder les échéances et compléter les interfaces de pouvoirs avec leurs projections privées.

## Plan minimal priorisé, sans implémentation dans cet audit

| Priorité | Incrément proposé | Preuve d'acceptation attendue |
|---|---|---|
| 1 — P0 | Tests de reproduction E01, puis correction séparément autorisée du cycle de vie des modificateurs | Deux parcours complets préparation → Marché ; surcharge +1 carte/joueur, débit exact, charge unique ; plan du Stratège et remise Mécanicien préservés ; confidentialité |
| 2 — P0 | Audit/validation des durées et du raccordement scheduler ; sécurisation phase/manche/tour avant armement | Pas d'effet avant échéance, timer périmé ignoré, annulation correcte, course réponse humaine/CAS, un seul achat/passage, joueur absent ne bloquant plus |
| 3 — P1 | Projection privée et formulaire de planification du Stratège | Charges restantes/choix personnel restaurés, carte visible en préparation, refus, -1 réellement appliqué sur achat valide, aucun détail adverse |
| 4 — P1 | Projection privée et formulaires Saboteur carte/joueur après E01 | Tokens/usages/pouvoir déjà programmé, confirmations, limite de manche, surcharge conservée, refus après PASS_PREPARATION, reconnexion sans double consommation |
| 5 — P2 | Un arsenal représentatif et Jugement Dernier, réseau puis Chrome ; épuisement/chargement ciblés | Recettes et distinctivité vérifiées par serveur, ressources et PM corrects, desktop/mobile, pas de réserve exposée |
| 6 — P2 technique / P1 avant production | Certification sur PostgreSQL de test indépendant, puis cadrage des logs et d'un éventuel déploiement | Deux connexions réelles, CAS/création unique, restauration sans remélange ou double charge ; aucune donnée MAIN/TEST utilisée |

Réparation de sabotage militaire : programmer un incrément séparé si le périmètre Préparation/rôles est ouvert, sans la confondre avec la surcharge d'achat. Aucun rééquilibrage du catalogue, nouvelle défausse ou refonte générale n'est proposé.

## Synthèse par dimension et sécurité de l'audit

- **Complétude fonctionnelle :** socle achat/Mécanicien terminé ; pouvoirs Marché et absence encore incomplets/défectueux.
- **Fiabilité technique :** forte sur les mécanismes testés en mémoire et réseau ; gardes des timers et certification PostgreSQL à compléter.
- **UI/UX :** utilisable et testée aux deux viewports pour les parcours existants ; pas d'audit exhaustif d'accessibilité ou d'appareil physique.
- **Production :** non certifiée ; ne pas assimiler les preuves du banc mémoire à un déploiement durci.

Écoutes observées pendant l'audit : 3000/PID 7336, 3001/PID 5860, 5173/PID 18360 ; aucune écoute 3102/5174. Aucun processus lancé ou interrompu, aucune dépendance installée, aucune migration et aucun accès PostgreSQL ou aux sauvegardes existantes. Seul `docs/market/AUDIT-COMPLETUDE-MARCHE-MVP-132.md` est créé.

Arrêt pour validation avant l'étape 133.
