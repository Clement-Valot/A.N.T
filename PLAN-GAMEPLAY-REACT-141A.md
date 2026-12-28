# Étape 141.A — Plan de complétude du gameplay React

Date : 03/11/2026. **Audit technique et UX uniquement. Seul ce rapport est créé.** Aucun développement 141.B engagé.

## 1. Conclusion et références

Le premier incrément utile est **141.B : exposer les sept actions militaires de base**, sans extension de protocole. Cinq choix manquent au formulaire et à son guard : ATTACK, DEFENSE, JAMMER, INTEL_FORCE et INTEL_ROLE. Les deux existants INTEL_ARMY/EXERCISE doivent être préservés.

Les pouvoirs absents ne sont pas tous de simples formulaires à ajouter : plusieurs charges, verrous, cibles et décisions ne sont pas projetés. Une interaction fiable après reconnexion exige d'abord un contrat privé validé. Les échéances et résultats de combat/accusation posent des besoins distincts, à ne pas résoudre par calcul local ou divulgation.

Sources consultées : [audit 140](../audits/AUDIT-MVP-GLOBAL-140.md), [journal LOCKED](../decisions/DECISION-LOG.md), contrats M2.2 à M2.10 et M2.13, M3.4/M3.5/M3.7, rapports 136.A/B/B.1 et 139.A/B/C ; code actuel détaillé ci-dessous. Les décisions postérieures priment sur les descriptions historiques. **Le cahier V1 intégral reste non retrouvé parmi les fichiers du dépôt recherchés** ; aucune lecture de cet original ou conformité exhaustive n'est revendiquée. Les règles manquantes ne sont pas reconstruites.

### Index des preuves actuelles

- **CORE** : `packages/game-core/src/index.ts` — fonctions homonymes des commandes, projectGameView/projectBaseGameView, orchestration des résolutions ; `mission-offers.ts`, `market-power-history.ts`.
- **WIRE** : `packages/protocol/src/index.ts` — ClientCommand, CommandEnvelope, GameView, OwnPrivateView ; `apps/server/src/transport.ts` — validation Zod, authentification et socket actif ; `apps/server/src/index.ts` — adaptateur, execute, CAS et expireDeadline.
- **MAIN** : `apps/client/src/main.tsx` — vrais points d'appel de submitCommand, connexion, état local et intégration des panneaux.
- **MIL** : client `MilitaryPanel.tsx`, `military.ts`, `military.test.tsx` : union à deux choix et guard qui refuse explicitement les autres ; tests actuels affirmant cette portée limitée.
- **MARKET** : client `MarketPanel.tsx`, `MarketPreparation.tsx`, `MarketRecipe.tsx`, `MechanicMarket.tsx`, `MarketResult.tsx`, `MarketPowersPanel.tsx`, helpers et tests market*, mechanic ; serveur official-market*, sabotage*, market-powers-private.
- **WINDOW** : client `AccusationPanel.tsx`, `accusation.ts`, `accusation.test.tsx` ; serveur `accusation-contracts.test.ts`, `strategist-timeout.test.ts`.
- **END** : client TruthPanel/truth et FinalResultsPanel/final-results et leurs tests ; serveur complete-game/finalization/nine-rounds.
- **SYNC** : client view-sync, command-recovery, CommandRecoveryPanel et tests ; serveur reconnection/reconnection-network/command-idempotence/security.
- **TIME** : serveur deadline-policy/deadlines/mission-timeout/isolated-scheduler et tests mission-timeout139, deadlines, isolated-scheduler, official-market-network.
- **CHROME** : `tests/browser/market.browser.mjs`, `mechanic.browser.mjs`, `market-powers.browser.mjs`, `legacy-powers.browser.mjs` ; Chrome desktop 1440×900 et mobile 390×844. Leur existence ne prouve pas un scénario absent de leurs assertions.

## 2. Convention de lecture de la matrice

**Complète** : interaction principale existante et raccordée, dans son périmètre actuel ; ne signifie pas couverture navigateur exhaustive. **Partielle** : interaction utilisable mais données, fiabilité ou restitution incomplètes. **Absente** : aucun parcours React correspondant retrouvé.

Le profil de refus/reconnexion/timeout de chaque ligne est précisé par les codes suivants :

| Profil | Refus, délais et restauration actuels |
|---|---|
| S | Connexion : principal authentifié, resynchronisation, refus du socket remplacé ; filtrage d'epoch/session et gameVersion. Ancien onglet pas nécessairement notifié spontanément. Aucune commande de jeu ne reconnecte le joueur. |
| D | Draft : rejet de paire incompatible côté moteur ; fallback uniforme à 90 s dans le banc mémoire activé. Verrou et missions conservées projetés. MAIN n'a pas de pending guard dédié comparable au Marché pour SELECT_MISSIONS ; pas de reprise originale dédiée. |
| P | Préparation : toutes ces commandes refusées après ready ; NO_CHARGES/ABILITY_ALREADY_USED/INVALID_TARGET et erreurs spécifiques selon fonction. Timeout 30 s = PASS des actions facultatives restantes, pas programmation inventée, pas annulation d'un effet déjà accepté. Pour les actions absentes, aucune gestion UI dédiée. |
| M | Marché/pouvoirs Marché : pending guard, erreurs dédiées, enveloppe incertaine conservée en mémoire, reprise explicite commandId/payload/version identiques ; coût et résultat serveur. Achat/PASS timeout par tour de 20 s. |
| A | Militaire : MilitaryCommandGuard, confirmation, erreurs, restauration de own.military.locked/action. Timeout commun 30 s = EXERCISE seulement si encore attendu. Aujourd'hui pas CommandRecovery pour PROGRAM_MILITARY ; reconnexion d'abord pour connaître le verrou. |
| W | Accusation/Stratège : guard par décision et réponse projetée ; erreurs dédiées, version courante ; 25 s communs mais deux décisions distinctes ; fallbacks PASS sans rejouer le verrou, charge Stratège non consommée par PASS. Pas récupération originale générique actuelle. |
| V | Vérité : huit cibles, confirmation/guard ; refus et resynchronisation ; 90 s = réponse vide verrouillée. Reconnexion restaure submitted, **pas les huit choix déjà soumis**, absents du contrat. |
| R | Résolution/lecture : aucune commande joueur à inventer. Mise à jour par GameView ; champs absents explicitement indisponibles. Pas de minuteur autonome de combat/renseignement à créer. |

Ces durées sont des garanties du scheduler **mémoire isolé explicitement activé**, pas du lanceur historique. Les clients ne déclenchent jamais ces fallbacks. Les profils portent la règle de reconnexion de base ; les manques propres à chaque pouvoir figurent dans les lignes suivantes.

## 3. Matrice des phases et interactions communes

| Phase / action attendue | Commande existante / données nécessaires | React actuel et état | Refus, délai, reconnexion et confidentialité | Tests existants → manquants |
|---|---|---|---|---|
| Accès, rejoindre la bonne session | Transport WebSocket ; identifiant saisi et jeton ; gameId reçu dans vue authentifiée, players/isConnected/phase | MAIN écran de connexion : **partielle** pour un MVP autonome ; pas création/invitation/lobby utilisateur | S. Ne pas afficher les jetons dans captures/logs, pas déduire identité depuis un rôle. Le joueur déconnecté reste ciblable. | SYNC, réseau et CHROME connexion → attente des neuf, erreurs d'accès et parcours opérateur/joueur clairement définis |
| LOBBY/GAME_SETUP/SECRET_BRIEFING | Pas de commande joueur de création/démarrage dans ClientCommand. startGame/attribution côté serveur ; own.armyId/roleId | Identité propre dans MAIN ; **partielle** pour onboarding ; pas attendre une action inexistante dans une phase normalement automatique | S/R. Aucun rôle/armée adverse, aucune commande START inventée. Pas timer de lobby déduit du draft. | CORE/création → vérification navigateur de briefing/attente, si ces états sont réellement exposés |
| MISSION_DRAFT : choisir deux missions | SELECT_MISSIONS `{missionIds}` ; own.missionDraft.offered/selected/locked, scope et identité propre | Cartes et confirmation dans MAIN : **partielle**. Deux choix possibles mais pas garde dédiée d'envoi ; refus d'une paire de collectives laissé au serveur | D. Afficher la contrainte « au plus une collective » ; ne pas montrer offres adverses. Présenter la sélection verrouillée, ne pas garder un brouillon comme fait serveur. | 139.A/B, complete-game → tests React du draft, double clic et paire interdite ; Chrome fallback/choix/reconnexion |
| ROUND_START : attendre revenus/préparation | Aucune commande, beginRound automatique ; round/phase, own.resources | MAIN indique phase/manche : **partielle** comme attente | R. Ne pas recréditer ou prédire les revenus côté client. | nine-rounds/complete-game/view-sync → état transitoire lisible navigateur |
| PREPARATION : terminer | PASS_PREPARATION `{}` ; own.preparation.ready, phase et éventuelles commandes incertaines | Bouton MAIN : **partielle** quant au guard uniforme/confirmation des pouvoirs abandonnés | P. Ne pas passer pendant une programmation incertaine ; confirmation claire de fermeture des actions facultatives sans modifier la règle | régressions 104, TIME → React double clic PASS et concurrence pouvoir/PASS, reconnexion avec ready |
| MARKET : consulter | Aucune commande ; market.rows/slots, instanceId, recipe, coût personnalisé/PM/familles, own.resources et ownStacks | MARKET : **complète** pour données présentes ; recettes à la demande, vides/verrouillées/inconnues | M/R. Pas de copie du catalogue ni réserve cachée. Zéro distinct d'inconnu. | MARKET, CHROME → cas avancés représentatifs et anciennes vues sans recette/ressources |
| MARKET : acheter/construire | PURCHASE_MARKET `{tier,slotIndex,prerequisiteStackIds,mechanicBypassRequirementIndex?}` ; joueur actif, carte visible et piles propres | MarketPreparation/MarketPanel/MarketResult : **complète** pour parcours représentatifs | M. Une commande = achat et construction ; coûts/recettes validés serveur. Le résumé ne doit pas promettre un succès. | MARKET + réseau réel + CHROME composant/arme → arsenal/Jugement Dernier/branches avancées |
| MARKET : passer | PASS_MARKET `{}` ; market.activePlayerId et propre session | MarketPanel : **complète** | M. Seulement mon tour, garde synchrone. Timeout peut acheter un composant, il n'est pas toujours équivalent à mon PASS manuel. | market/market-command/réseau/CHROME → conserver non-régression |
| MILITARY_PROGRAMMING : ATTACK, coût 1 | PROGRAM_MILITARY `{actionType:"ATTACK",targetPlayerId}` ; players sauf soi, own.military, own.resources | MIL : **absente** ; commande et moteur présents | A. Cible adverse même déconnectée ; ne pas filtrer selon armée secrète ou force supposée | CORE combat/validation, serveur dispatch → MIL/guard, réseau combat, Chrome sélection/confirme/verrou |
| Même phase : DEFENSE, coût 1 | PROGRAM_MILITARY `{actionType:"DEFENSE"}` ; aucune cible | MIL : **absente** | A. Bonus +2 calculé moteur, aucun bouton ultérieur de réaction à une attaque ; ne pas envoyer de cible | CORE M2.13 → rendu, payload sans cible, refus, réseau/Chrome |
| Même phase : JAMMER, coût 2 | PROGRAM_MILITARY `{actionType:"JAMMER"}` ; aucune cible | MIL : **absente** | A. Pas remboursement UI si aucun renseignement n'arrive ; blocages serveur | CORE renseignement → rendu/guard/réseau et aucun faux reçu de blocage |
| Même phase : INTEL_FORCE, coût 1 | PROGRAM_MILITARY `{actionType:"INTEL_FORCE",targetPlayerId}` | MIL : **absente** | A. Ne pas calculer/afficher la Force adverse ; seul renseignement livré est lisible ensuite | CORE Intel → nouvelle action React, réseau puis Chrome |
| Même phase : INTEL_ROLE, coût 2 | PROGRAM_MILITARY `{actionType:"INTEL_ROLE",targetPlayerId}` | MIL : **absente** | A. Le renseignement reçu peut être falsifié, aucune provenance révélée | CORE Intel/contre-mesures → React/réseau/Chrome |
| Même phase : INTEL_ARMY, coût 3 | PROGRAM_MILITARY `{actionType:"INTEL_ARMY",targetPlayerId}` | MIL : **complète** dans portée actuelle | A. Coût du référentiel partagé, jamais dans payload ; résultat reçu dans carnet, pas dans ACK de programmation | military.test.tsx avec service et Agent Double → Chrome dédié et extension sans régression |
| Même phase : EXERCISE, coût 0 | PROGRAM_MILITARY `{actionType:"EXERCISE"}` | MIL : **complète** | A. Aucune cible ; fallback militaire existant | MIL + neuf manches/service → preuve navigateur complète |
| MILITARY_REVEAL : attendre | Aucune commande ; phase et action personnelle/status ; pas de liste générale de programmations adverses | Indication phase/récapitulatif MIL limité à sa phase : **partielle** pour continuité | R. Ne pas créer un écran public de toutes les actions à partir du GameState | automatic-phases → attente et maintien du récapitulatif personnel autorisé |
| ACCUSATION_WINDOW : accuser | SUBMIT_ACCUSATION `{targetPlayerId,accusationType:"ARMY"|"ROLE"|"BOTH",armyId?,roleId?}` ; players, référentiels, own.accusation et ressources | AccusationPanel : **complète** dans contrat actuel | W. BOTH converti serveur en ARMY_AND_ROLE ; prérequis de pénalité et fingerprint validés moteur, pas exposer anciennes accusations adverses | WINDOW → Chrome accusation simple/combinée/refus/retour de connexion ; résultat dédié absent |
| Même fenêtre : passer accusation | PASS_ACCUSATION `{}` ; own.accusation | AccusationPanel : **complète** | W. Restaurer PASS distinct d'ACCUSE et de PENDING ; séparé du Stratège | WINDOW et timeout → navigateur réel |
| INTEL_RESOLUTION, COMBAT_VALIDATION/SNAPSHOT/RESOLUTION, TRANSFER_RESOLUTION, DEFERRED_EFFECTS, ACCUSATION_RESOLUTION | Aucune nouvelle commande. Le serveur résout ; GameView ne contient pas de journal complet de combats ou des conséquences d'accusation | MAIN phase et ressources/score courants : **partielle** pour compréhension | R. Le client ne déduit pas un combat d'une variation de pièces ni la vérité d'une hypothèse ; contrat de résultats à valider | CORE, automatic-phases, collective-combat-history → projection de résultats autorisés puis UI/réseau/Chrome |
| ROUND_CLOSING, INTEL_DELIVERY, ROUND_END | Aucune commande ; missions sélectionnées/completed, carnet, ressources propres ; passage automatique suivant | Carnet et missions : **partielle** pour bilan de manche | R. Pas bouton ADVANCE_ROUND inventé. Pas animation qui ralentit une phase authoritative ou retient une vue ancienne. | neuf manches, carnet → bilan consultable sans exiger une nouvelle phase ou un historique non reçu |
| TRUTH_PHASE : huit hypothèses | SUBMIT_TRUTH `{guesses:[{targetPlayerId,armyId,roleId}]}` ; players, own, truth.submitted, carnet | TruthPanel : **complète** pour contrat actuel | V. Les huit hypothèses verrouillées ne sont pas renvoyées ; afficher « réponse enregistrée », pas les recréer après F5 | truth.test.tsx/finalization/complete-game → véritable saisie Chrome, timeout/reconnexion |
| FINAL_SCORING/DEBRIEF : attendre | Aucune commande ; phase | FinalResultsPanel : **complète** pour attente | R. Pas d'identité/résultat affiché précocement ; pas classement local | final-results et finalization → Chrome transitions rapides |
| GAME_ENDED : consulter rang/PM/débrief | ranking/debrief projetés ; aucune commande pour recalculer | FinalResultsPanel : **complète** pour données disponibles | R. Ordre et rangs serveur, ex æquo ; missions uniquement IDs dans le contrat final, pas journal exhaustif de partie | final-results/complete-game → Chrome classement/reconnexion/mobile |

## 4. Matrice des neuf rôles et pouvoirs

Les passifs et PM ne nécessitent pas un bouton d'activation. Ils nécessitent une explication et des résultats autorisés, sans calculer un score concurrent. MVP-9 utilise six rôles spéciaux parmi huit et trois Soldats : ne pas supposer tous les rôles présents ensemble.

| Rôle / interaction | Commande exacte et cible | Données projetées suffisantes ou manquantes | Écran / état ; refus, timeout, reconnexion, secret | Tests existants → à ajouter |
|---|---|---|---|---|
| Soldat : passif +1 et PM de rôle | Aucun bouton | own.roleId et score ; détail de Force propre absent | **Partielle** restitution ; R, aucune estimation adverse | CORE M2.13/score → texte explicatif conforme et résultats autorisés |
| Soldat : attaque renforcée | SOLDIER_BOOSTED_ATTACK `{targetPlayerId}` en programmation militaire | players et own.military disponibles ; **charge restante et indicateur de boost personnel absents**. L'action projetée ressemble à ATTACK ordinaire | **Absente** ; P/A selon validation de phase militaire, pas nouvelle préparation. Précontrat privé requis pour restauration du boost, pas déduction par disparition de bouton | CORE/rejets/role scoring → charge/verrou privé puis formulaire et réseau/Chrome |
| Diplomate : protection, passifs et PM | DIPLOMAT_PROTECT `{targetPlayerId}` en PREPARATION | players/ready disponibles ; **charge, cible protégée et état personnel non projetés**. Le moteur n'interdit pas ici de se cibler : ne pas imposer « autre joueur » par défaut | **Absente** ; P. Ne pas révéler l'armée des alliés ni attribuer une cause cachée au changement de ressources | CORE protection/régressions Diplomate → projection propriétaire/restauration puis UI réelle |
| Espion : contre-renseignement | SPY_COUNTER_INTEL `{targetPlayerId}` ; liste players incluant soi | availableActions annonce l'action ; **charge/cible/consommation personnelles non exposées** | Formulaire MAIN **partiel** : envoi direct, pas résumé privé restaurable ni guard dédié/confirmation uniforme ; P, retrait d'availableActions ne prouve pas une cible précise | CORE contre-mesures, view-sync → récapitulatif privé et double clic/refus/reconnexion/Chrome |
| Espion : clandestin | SPY_CLANDESTINE_INTEL `{targetPlayerId,intelType:"FORCE"|"ROLE"|"ARMY"}` | **Charges, cibles déjà utilisées, programmation et usage de manche absents** ; availableActions ne liste pas cette action. Players disponibles, pas leurs secrets | **Absente** ; P, autres joueurs seulement, CLANDESTINE_TARGET_ALREADY_USED côté moteur. Ne pas créer un renseignement dans le carnet avant livraison | CORE rôle/clandestin → contrat/restauration, choix des trois types, refus et réseau/Chrome |
| Agent Double : couverture | DOUBLE_AGENT_COVER `{intelType:"ARMY"|"ROLE",value}` ; soi implicitement | own.preparation.doubleAgentCover fournit type/value/consumed/chargesRemaining ; own identité et availableActions | MAIN **partiel** sur UX/fiabilité : formulaire et restauration des champs authoritative présents, mais pas guard/confirmation dédiée comme pouvoirs Marché ; P. Garder la fausse valeur privée ; pas indication chez destinataire | CORE Intel, tests militaires avec couverture → UI double clic, charge/refus et Chrome réel |
| Agent Double : désinformation | DOUBLE_AGENT_DISINFORMATION `{targetPlayerId,intelType:"ARMY"|"ROLE",value}` | availableActions annonce ; **charge, cible, type/valeur programmés et consommation absents**. Identité véritable de la cible volontairement inconnue | **Absente** ; P. Le moteur vérifie que la valeur est fausse ; **risque de canal d'inférence via refus DISINFORMATION_MUST_BE_FALSE**, voir §6. Ne pas filtrer les valeurs selon une identité cachée | CORE désinformation → audit sécurité ciblé des refus avant UI, contrat privé/restauration, réseau/Chrome |
| Mécanicien : deux remises automatiques | PURCHASE_MARKET standard ; aucun bouton d'activation de remise | own.mechanic.componentDiscountsRemaining et coût personnalisé ; null = inconnu | MechanicMarket/MarketPanel : **complète**, M. Pas promettre 2 remises restantes depuis un compteur local | mechanic.test.tsx, CHROME mechanic → non-régression |
| Mécanicien : bypass unique d'un emplacement | PURCHASE_MARKET avec mechanicBypassRequirementIndex + autres piles nécessaires | own.mechanic.bypassCharges, recette et piles propres | **Complète** pour parcours testés ; M. Pas bypass de toute recette ni d'arsenal interdit | recettes/mécanicien réseau/Chrome → branches avancées représentatives |
| Stratège : planification Marché | STRATEGIST_PLAN_MARKET `{cardInstanceId}` PREPARATION | own.marketPowers.strategist + programming/history et market visibles | MarketPowersPanel : **complète** pour contrat ; M/P. Trois charges distinctes de l'intervention militaire ; restauration documentée | market-powers, market-powers-private, CHROME pouvoirs/historique → résultat négatif navigateur |
| Stratège : intervention ou passage | STRATEGIST_INTERVENE `{attackerId}` / STRATEGIST_PASS `{}` | own.strategistIntervention : charges, décision, cible, eligibleAttacks attaquant→cible ; uniquement fenêtre autorisée | AccusationPanel : **complète** ; W. Pas game.combat.id à envoyer ; liste vide explicite, pas forces/identités secrètes ; PASS même sans attaque | WINDOW, strategist-timeout → véritable attaque puis intervention Chrome |
| Général : ordre | GENERAL_ORDER `{order:"ATTACK"|"DEFENSE"|"INTEL"|"EXERCISE"}` | **Ordre courant, verrou, points de commandement et résultat personnel absents** ; availableActions ne propose pas GENERAL_ORDER | **Absente** ; P. N'implique pas de sélectionner/reconnaître des alliés secrets. La mention historique d'ordre « public » nécessite de vérifier la visibilité réglementaire avant toute projection aux autres | CORE resolveGeneralOrders/score → clarification visibilité/contrat, restauration et UI |
| Saboteur : sabotage carte | SABOTEUR_MARKET_CARD `{cardInstanceId}` PREPARATION | own.marketPowers.saboteur, cibles/historique ; carte physique visible | MarketPowersPanel : **complète** ; M/P. R2 persiste jusqu'au premier achat valide, même intermanches ; pas inventer expiration/remboursement | sabotage133/134, 139.C, CHROME pouvoirs → conserver acquis |
| Saboteur : sabotage joueur Marché | SABOTEUR_MARKET_PLAYER `{targetPlayerId}` PREPARATION | mêmes compteurs, playerTargets avec round/consumed | **Complète** ; M/P. Autre joueur même absent ; ne pas confondre durée carte avec durée joueur | idem + historique privé/Chrome → non-régression |
| Saboteur : sabotage militaire | SABOTEUR_MILITARY `{targetPlayerId}` PREPARATION ; pile choisie serveur | Jetons partagés et verrou partagé **déjà disponibles via own.marketPowers.saboteur** ; **résultat/cible militaire personnels non restitués**. Stacks adverses cachées, constructedCardCount ne certifie pas une cible admissible | **Absente**, P. Ne pas appliquer le plafond de deux usages Marché à ce pouvoir. Ne pas afficher les piles adverses pour faciliter la sélection. NO_ELIGIBLE_ACTIVE_CARD géré après réponse | CORE/régressions 104 → restitution privée minimale validée, refus et reconnexion réseau/Chrome |
| Réparer une pile sabotée (tout joueur) | REPAIR_SABOTAGE `{stackId}` PREPARATION, coût existant 1 pièce | **Données d'action déjà suffisantes** : ownStacks[].id/sabotaged, own.resources.coins, own.preparation.ready ; restauration reflète sabotaged=false | **Absente** ; P. Ne pas proposer de réparer pile adverse ni demander source du sabotage ; coût moteur, pas débit optimiste | CORE/104, vieux typeof insuffisant → vraie économie/refus/reconnexion/UI/Chrome |
| Officier : quatrième offre | SELECT_MISSIONS identique | offered contient quatre entrées si rôle concerné, rôle propre | MAIN rendu dynamique : **complète** dans le contrat ; D | 139.A → Chrome quatre cartes sans supposer quatre missions à garder |
| Officier : remplacer une mission | INTEL_OFFICER_REPLACE_MISSION `{currentMissionId,replacementMissionId}` PREPARATION | selected/completed/replacementUsed présents ; **liste authoritative des remplaçantes admissibles non projetée**. offered n'est pas tout le catalogue admissible du moteur | **Absente** ; P. Ne pas limiter arbitrairement aux offres initiales, ni reconstruire une offre officielle autorisée depuis une fixture | CORE fonction et 104 → liste de remplacement validée, refus/paires/reconnexion/Chrome |

Pour chaque rôle, les PM finaux restent issus de `own.score` puis `debrief.score`. Aucun suivi UI ne doit annoncer un bonus acquis à partir d'un raisonnement local sur des événements cachés.

## 5. Écarts de contrats : décisions nécessaires avant les lots concernés

| Besoin | État actuel | Proposition à valider, sans implémentation |
|---|---|---|
| Sept actions militaires ordinaires | COMMAND actionType est string ; transport accepte string non vide, moteur contrôle les sept valeurs. Liste canonique MILITARY_ACTIONS déjà importée par military.ts | Étendre uniquement les choix/guards React aux sept valeurs connues, sans élargir permissivement à une chaîne arbitraire. Aucun changement WIRE requis pour 141.B. |
| Préparation « actions disponibles » | availableActions couvre certaines actions mais pas Général/Diplomate/clandestin/réparation/militaire ; quelques annonces ne suffisent pas à connaître toutes les charges | Ne pas traiter cette liste comme un inventaire complet des commandes moteur. Cadrer disponibilité authoritative cohérente pour les pouvoirs à ajouter, sans déduire une permission d'un nom de rôle seul. |
| Charges/verrous et programmations manquantes | Soldat, Diplomate, clandestin, contre-renseignement et désinformation insuffisamment projetés | Extension additive privée par capacité, strictement au propriétaire, compteurs inconnus explicites ; statut et cible restaurables. Noms/types exacts à proposer dans un lot contrat dédié. Pas de copie brute de private.role/intelRole. |
| Sabotage militaire | Jetons/verrou déjà connus mais pas résultat privé | Ne pas ajouter un second compteur partagé. Séparer historique militaire de l'historique Marché existant ; définir les faits autorisés et leur conservation avant nouveau résultat. |
| Remplacement mission | Remplaçantes possibles non fournies | Projeter uniquement les choix réglementairement accessibles au propriétaire ou faire valider l'usage d'un référentiel public déjà officiel. Pas supposer le catalogue importable équivalent à une liste autorisée. |
| Temps restant | Aucune échéance, durée active ou heure serveur dans GameView | Si compte à rebours voulu : contrat autorisé d'échéance publique/individuelle et référence de temps serveur ; pas fenêtre interne/id/tirage. Avant cela : attente sans secondes et aucune promesse qu'un scheduler est actif. |
| Résultats de résolution | own.military.action, carnet, scores/ressources et historique Marché ; pas bilan dédié combats/accusations/ordres | Définir par règle les résultats propres et éventuellement publics, puis un modèle additif stable/reconnectable. Pas déduire « victoire » ou « accusation correcte » d'un delta de solde. |
| Vue Vérité après soumission | submitted seulement, hypothèses non projetées | Contrat actuel suffisant pour afficher verrou. Restituer les huit réponses est une option ultérieure distincte, pas un prérequis du premier lot. |

## 6. Confidentialité : points d'attention spécifiques

1. **Ne pas enrichir la liste des cibles avec armées/rôles/forces réels.** Utiliser les identifiants et noms publics ; déconnexion n'interdit pas une cible. Les restrictions soi/autrui varient par commande : protection Diplomate et contre-renseignement ne doivent pas hériter du filtre d'attaque.
2. **Ne pas publier toutes les actions « révélées ».** La permission explicitement existante concerne les attaques admissibles présentées au seul Stratège dans sa fenêtre. Toute autre visibilité nécessite sa source réglementaire.
3. **Désinformation : canal de validation à examiner.** Le moteur compare la fausse valeur proposée à l'identité secrète de l'autre joueur et refuse `DISINFORMATION_MUST_BE_FALSE` avant consommation. Le message de refus est aujourd'hui renvoyé par le service. Une UI peut faciliter des essais révélant une égalité ; rendre le libellé générique ne supprime pas forcément l'inférence succès/échec. C'est un **risque identifié statiquement**, pas une attaque exécutée ni une nouvelle règle approuvée. Audit de sécurité et arbitrage sur la validation/visibilité avant le lot UI correspondant ; ne pas corriger le moteur sous prétexte d'UX.
4. **Renseignement reçu : valeur seulement.** Le carnet ne doit jamais révéler qu'une couverture/désinformation a été consommée, la provenance réelle ou une valeur corrigée calculée localement. Une programmation n'est pas une livraison.
5. **Données manquantes : inconnu, pas zéro ou disponible.** Exemples : charge boost Soldat, cible Espion historique. Un ACK réussi sans cible reprojetée ne garantit pas une restauration durable de ce détail.
6. **Commandes engagées lors d'un remplacement de socket.** Le serveur peut déjà avoir accepté l'action ; ne pas annoncer son annulation. Préserver la récupération et les filtres d'epoch/session/gameVersion, sans laisser une vieille réponse écraser une vue privée récente.
7. **Captures et traces** : uniquement profils et sessions éphémères du banc mémoire, pas de jetons/URL de session/full snapshots. Aucune ouverture d'un journal MAIN/TEST pour compléter la matrice.

## 7. Organisation UI proposée

### Vue principale et éléments permanents

Conserver la shell, couleurs sombres, hiérarchie militaire et composants actuels ; pas de nouvelle DA, framework, dépendance ou refonte générale. Le choix de l'armée peut personnaliser des accents à partir de **own.armyId**, jamais colorer les adversaires selon une armée secrète.

- Bandeau : partie/manche/phase, état de connexion, attente d'une réponse et action de resynchronisation. Ressources exclusivement propres, disponibles ou inconnues.
- Zone centrale : actions de la phase courante. Le Marché reste son panneau existant ; le militaire réutilise MilitaryPanel ; l'accusation et l'intervention restent deux décisions identifiables.
- Zone personnelle consultable : missions conservées, piles propres, carnet et programmations/résultats effectivement projetés. Sur mobile, sections repliables, sans cacher le bouton de confirmation ni un refus.
- Zone de fin : FinalResultsPanel, classement authoritative et identité réelle seulement à la phase autorisée.

### Actions, cibles, confirmation et refus

Chaque formulaire suit : choisir action → cible si nécessaire → récapitulatif clair → confirmation → pending bloqué synchroniquement → réponse et vue serveur. Une action sans cible efface le brouillon de cible et **omet** targetPlayerId du payload. Les règles d'éligibilité restent spécifiques à la commande ; mutualiser une présentation de cible est possible, pas une règle « autre joueur » universelle.

Les coûts affichés des actions militaires proviennent de MILITARY_ACTIONS existant, comme aujourd'hui ; le payload ne porte ni coût ni solde calculé. Ressource inconnue : état explicite. Le serveur décide de la solvabilité et des coûts engagés ; pas de débit optimiste. Les erreurs de version retirent la confirmation et imposent de relire la vue avant un nouveau choix confirmé. Aucun nouvel envoi automatique.

La préparation doit montrer que PASS ferme les actions facultatives pour la manche. Une confirmation d'activation consommant une charge doit être distincte de PASS ; ne pas laisser ce dernier dépasser une commande incertaine.

### Synchronisation et récupération

Réutiliser submitCommand, AuthoritativeViewSync, gardes en ref et CommandRecovery. L'état actuel de MAIN repose sur useState/useRef et un reducer auxiliaire : **ne pas imposer une migration Zustand**, ni introduire un store concurrent sous couvert de ce plan. Découper progressivement les formulaires existants quand un lot les concerne.

Les brouillons sont locaux et sessionnés par partie/joueur/manche/phase ; à un verrou authoritative ils cèdent au récapitulatif reçu. La reconnexion ne doit pas effacer une décision serveur. Les commandes incertaines restent explicitement « résultat à vérifier » ; préserver l'ID original si le mécanisme de récupération est étendu dans un lot autorisé. Le stockage mémoire actuel ne survit pas à F5 : ne pas promettre le contraire.

Pas de compte à rebours fondé sur l'heure de réception ou un nombre de secondes codé dans React. Sans contrat d'échéance : « En attente de votre décision » ou « Réponse du serveur attendue ». Les phases automatiques n'exigent ni bouton « résoudre », ni accusé de lecture qui bloquerait le serveur.

## 8. Backlog et dépendances

Les priorités demandées ici sont **celles de la jouabilité React**, distinctes des P0 de déploiement distribué de l'audit 140.

| Lot proposé | Priorité | Portée courte / dépendances / sortie vérifiable |
|---|---|---|
| **141.B — Militaire de base** | **P0** | Sept choix, cibles, confirmation, garde, refus et restauration ; contrats actuels suffisants. Tests MIL + vrais commandes réseau/Chrome. Soldat renforcé hors lot. |
| **141.C — Draft et fin de préparation fiables** | **P0** | Pending/refus/confirmation des deux points MAIN, contrainte de collective et verrou reçu ; aucune nouvelle commande. Course timeout/soumission sur banc mémoire. Ne pas réécrire les pouvoirs non concernés. |
| **141.D — Contrats privés de capacités manquantes** | **P1**, prérequis | Proposition additive séparée à valider : Soldat, Diplomate, Espion, Général, Agent Double, remplacements et résultats strictement autorisés. Isoler le risque de désinformation dans un sous-lot de sécurité avant UI. Ne rien modifier tant que le périmètre contrat n'est pas approuvé. |
| **141.E — Soldat renforcé** | **P1** | Après charge/verrou projetés : option explicite de boost dans militaire, commande dédiée, pas substitution silencieuse d'ATTACK. Test consommation/reconnexion. |
| **141.F — Diplomate et Général** | **P1** | Deux petits sous-lots indépendants après contrats privés/visibilité décidés ; choix de protection et choix d'ordre, gardes et récapitulatifs. |
| **141.G — Espion** | **P1** | Compléter contre-renseignement existant puis clandestin dans deux sous-lots ; charges, cibles déjà utilisées, choix du type et restauration. |
| **141.H — Agent Double** | **P1** | Fiabiliser la couverture puis désinformation seulement après traitement validé du risque d'inférence et contrat privé fiable. |
| **141.I — Officier / remplacement mission** | **P1** | Après choix de remplacement authoritative autorisé ; mission inachevée, remplacement unique et compatibilité de paire ; aucun générateur local de fausse offre. |
| **141.J — Sabotage militaire et réparation** | **P1** | Réparation peut constituer un premier sous-lot avec contrat actuel ; sabotage après restitution privée minimale approuvée. Préserver compteurs partagés et plafond propre au Marché. |
| **141.K — Résultats de manche** | **P1** | Après validation de visibilité et contrat reconnectable : résultats personnels combat/accusations/ordres, sans forces ou identités adverses. Pas journal fabriqué depuis variations de ressources. |
| **141.L — Validation globale navigateur** | **P0 de clôture** | Après B/C et capacités nécessaires : draft → neuf manches riches → Vérité → classement, reconnexion, refus et jeux de rôles alternatifs ; pas neuf rôles spéciaux simultanés. Inclure intervention réelle du Stratège et carnet falsifié sans révélation. |
| **141.M — Temps et ergonomie complémentaire** | **P2** | Après contrat d'échéance validé pour le compte à rebours ; attente lisible possible sans celui-ci. Accessibilité, clavier, états vides et écrans étroits. Pas nouvelle règle de timeout. |
| Accès neuf joueurs / exploitation | **P1**, chantier distinct | Clarifier création opérateur/invitation et attente, sans route publique inventée. La propriété multiprocessus, la persistance et le scheduler historique restent dans un autre chantier autorisé, pas une dépendance technique du lot B mémoire. |

Cet ordre et ces noms ne constituent pas une autorisation d'implémentation. Les lots peuvent être renumérotés après validation. Les interactions Marché/Mécanicien/Stratège/Saboteur existantes ne doivent pas être réimplémentées.

## 9. Proposition précise de 141.B

### Portée et fichiers candidats, non modifiés

Client : `military.ts`, `MilitaryPanel.tsx`, intégration minimale `main.tsx` si nécessaire, `military.test.tsx` et tests de synchronisation/récupération concernés ; styles existants adaptés seulement si un défaut de lisibilité est reproduit. Ajouter un scénario réseau isolé et un scénario Chrome ciblé en réutilisant les lanceurs 3102/5174, sans dépendance nouvelle. Aucun moteur, protocole, catalogue, persistance ou scheduler historique à modifier.

Les coûts du référentiel actuel sont ATTACK 1, DEFENSE 1, JAMMER 2, INTEL_FORCE 1, INTEL_ROLE 2, INTEL_ARMY 3 et EXERCISE 0. Les quatre actions ciblées sont ATTACK et les trois INTEL ; les trois autres omettent la cible. Le serveur contrôle énergie, phase, cible et verrou. La programmation engage l'énergie ; le débit du moteur intervient à la révélation : ne pas exiger une baisse immédiate du solde affiché au simple ACK de programmation.

### Critères d'acceptation

1. Le panneau apparaît uniquement en MILITARY_PROGRAMMING ; les **sept actions connues** sont disponibles, avec libellés et coûts tirés du référentiel existant.
2. ATTACK/INTEL exigent un autre joueur existant ; un joueur déconnecté reste sélectionnable. DEFENSE/JAMMER/EXERCISE ne présentent aucune cible et leur payload n'en contient pas après changement d'action.
3. L'envoi utilise PROGRAM_MILITARY, version de la dernière vue accepted, identifiants de la session et commandId unique. Aucun coût, identité cachée ou réserve inventée dans le payload.
4. Avant confirmation, l'action et la cible restent modifiables. Le récapitulatif indique le verrou irréversible après acceptation ; une vue qui invalide le contexte ferme la confirmation.
5. Une garde synchrone empêche double clic/envoi pendant la requête. Énergie insuffisante, cible invalide, verrou déjà pris, phase terminée et version périmée produisent un message compréhensible et la resynchronisation appropriée, sans nouvelle tentative automatique.
6. Une interruption d'envoi est traitée comme incertaine, jamais comme preuve de refus. Après reconnexion, own.military décide : récapitulatif si locked, possibilité d'agir si encore libre. Toute extension de reprise explicite conserve l'enveloppe originale et ne duplique pas les effets ; si une décision de récupération dépasse ce lot, la documenter avant extension.
7. La restauration affiche action/type/cible/coût/status **reçus**, y compris une action verrouillée avant l'ouverture du client. Aucun nouveau choix après verrouillage.
8. Les changements de partie/joueur/manche et les messages tardifs respectent AuthoritativeViewSync ; aucun brouillon privé d'une autre session, aucune ancienne réponse n'écrase une vue récente.
9. Timeout avant confirmation : si EXERCISE a été committé, remplacer le formulaire par cet état reçu. Course manuel/timeout : un seul état accepté, aucun débit ou effet en double. Pas de timer local concurrent.
10. Tests unitaires/rendu : matrice des sept actions, cibles, payloads, coûts, confirmations, verrous, refus, double clic, valeurs manquantes et confidentialité. **Mettre à jour les tests actuels affirmant « seulement deux actions »**, en les remplaçant par la nouvelle assertion positive/sept choix et rejet des types inconnus, sans supprimer la couverture.
11. Test service/réseau : vrais PROGRAM_MILITARY, au minimum attaque + défense dans une résolution et un renseignement/brouilleur représentatif ; versions et énergie vérifiées aux moments moteur corrects. Pour scénario déterministe ne pas supposer les rôles/armées réellement secrets connus du client.
12. Chrome desktop/mobile : l'utilisateur sélectionne et confirme réellement les cinq nouveaux choix au travers de scénarios fictifs isolés distincts, constate le verrou et un refus authoritative pertinent, puis se reconnecte ; aucune réponse de commande injectée dans React. L'absence de fuite et les payloads sans cible sont explicitement vérifiés.
13. Tests ciblés, suite Vitest, TypeScript sans émission, Playwright pertinents ; non-régression Marché, Mécanicien, pouvoirs Marché, accusation, carnet, Vérité et classement. Nettoyage des seuls enfants de test ; 3102/5174 libres.

Le lot 141.B ne développe ni boost Soldat, ni résultats complets de combat, ni contrats de pouvoirs manquants, ni compte à rebours, ni scheduler persistant. Si une correction structurelle du moteur/protocole apparaît indispensable à ses tests, arrêter le volet concerné pour validation.

## 10. Résultats de cet audit et arrêt

Aucune suite automatisée relancée : audit de sources, contrats et assertions existantes. Le résultat **794 Vitest / TypeScript réussi** appartient à la vérification exécutée en 140, pas à une nouvelle exécution 141.A. Les parcours Chrome existants couvrent le Marché, le Mécanicien, les pouvoirs Marché et leurs historiques ; ils ne valident pas les formulaires militaires ou de pouvoirs encore absents.

Aucun serveur ou navigateur lancé, aucune lecture PostgreSQL partagé, aucun accès aux sauvegardes MAIN/TEST, aucune migration ou installation. Aucun raccordement du scheduler historique, aucun travail multiprocessus. Aucune règle ou partie modifiée. **Seul `docs/ux/PLAN-GAMEPLAY-REACT-141A.md` est créé.**

**Arrêt après le rapport. 141.B non implémenté, validation explicite attendue.**
