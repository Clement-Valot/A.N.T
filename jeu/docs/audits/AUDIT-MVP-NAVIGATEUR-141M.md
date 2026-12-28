# 141.M — Audit de complétude du MVP navigateur

Date : 4 novembre 2026. Audit statique après validation de 141.L. Aucun développement de 141.N engagé.

## 1. Conclusion et méthode

Le parcours minimal est raccordé : choix des missions, préparation passée, Marché, sept actions militaires, accusations et intervention du Stratège, carnet, Vérité et classement. Cela ne constitue pas encore un MVP navigateur complet : cinq commandes de pouvoirs ne possèdent pas d'interaction React, le contre-renseignement reste partiel, et la partie complète de neuf clients Chrome n'est pas démontrée.

| Périmètre | Verdict | Motif déterminant |
|---|---|---|
| Moteur et service dans le banc mémoire isolé | **GO CONDITIONNEL** | Parcours complets automatisés et garanties ciblées disponibles ; nouvelles parties/version courante et historique connu. Ce verdict autorise la préparation des validations suivantes, pas une certification exhaustive des pouvoirs ni des sauvegardes anciennes. |
| MVP complet dans le navigateur | **NO-GO** | Pouvoirs inaccessibles/partiels, récupération inégale des commandes et absence de campagne neuf clients/neuf manches/Vérité/final depuis React. Un parcours simplifié est possible ; la complétude n'est pas établie. |
| Déploiement persistant multiprocessus | **NO-GO** | Pas de propriétaire exclusif distribué de partie/scheduler ; scheduler historique volontairement non raccordé, connexions et notifications locales au processus. Un CAS SQL ne résout pas ces limites. |

**Vérifié pendant cet audit :** lecture du code, contrats, assertions et scripts de tests cités ci-dessous ; comparaison aux décisions. **Non exécuté pendant cet audit :** Vitest, TypeScript, Playwright, serveur ou scénario réseau. Les résultats d'exécution antérieurs sont explicitement identifiés comme tels. Aucune conclusion ne repose sur un nouveau test navigateur prétendument exécuté.

Sources confrontées : audit 140 ; plans 141.A/C et cadrage E ; arbitrage K et rapport L ; rapports B/D, I.1/I.2/J ; `docs/decisions/DECISION-LOG.md` ; contrats `docs/technical/M2.*` et `M3.*` ; packages game-data/game-core/protocol, service/transport/persistance serveur, client et tests. Le cahier V1 autonome n'est pas retrouvé parmi les documents du dépôt : son contenu intégral reste **non vérifiable**. Les contrats et décisions disponibles ne remplacent pas artificiellement ce document absent.

Priorité : décisions LOCKED postérieures applicables à la version de partie, contrats non remplacés, puis code pour constater le comportement ; les rapports sont des synthèses et non des règles. Aucun conflit actuel entre deux décisions LOCKED retrouvées n'est établi. Les descriptions anciennes de couverture/désinformation manuelles, du Général non projeté ou de seulement deux actions militaires ne décrivent plus les nouvelles parties. Le bonus Vérité ancien sur 24 et le bonus combiné sont remplacés par les corrections ultérieures ; les mentions « deferred » de M2.8 sont remplacées par M2.8.1. L'Ordre public est incitatif : aucune interdiction d'action n'en découle.

## 2. Repères de preuve

| Repère | Fichiers/fonctions à consulter |
|---|---|
| CORE | `packages/game-core/src/index.ts` : `createGame`, `startGame`, `beginRound`, pouvoirs, achats, résolutions, `projectGameView`, `resolveFinalScoring`, `revealDebrief` ; `official-market-stock.ts` |
| DATA | `packages/game-data/src/index.ts`, `market-catalogue.ts` : domaines, versions, actions, catalogue et paramètres |
| VIEW | `packages/protocol/src/index.ts` : `ClientCommand`, `GameView`, `OwnPrivateView`, `PreparationView`, `OwnStrategistInterventionView`, recettes/piles/historiques |
| AUTH | `apps/server/src/index.ts`, `transport.ts`, `automatic-phases.ts`, `persistence.ts`, `local-test-game.ts` ; `scripts/dev-server.ts` |
| TIME | `apps/server/src/deadline-policy.ts`, `deadlines.ts`, `isolated-scheduler.ts`, `isolated-server.ts` ; décisions P1–P6, 139-R4 et rapports 135.C/B.1, 139.B |
| REACT | `apps/client/src/main.tsx`, panneaux/helpers spécialisés, `command-recovery.ts`, `view-sync.ts` et leurs tests |
| INTÉGRATION | `apps/server/src/complete-game.test.ts`, `nine-rounds.test.ts`, `finalization.test.ts`, `automatic-phases.test.ts`, `command-idempotence.test.ts` |
| CHROME | `tests/browser/*.browser.mjs`, `playwright.config.mjs`, rapports des lots correspondants |

Ces chemins désignent des preuves identifiables ; ils ne signifient pas que tous les chemins possibles sont couverts par chaque fichier.

## 3. Matrice du parcours joueur

Les phases automatiques sont détaillées séparément : leur absence de formulaire n'est pas une lacune. Une commande moteur existante n'est comptée comme interaction que si son appel est raccordé dans React.

| Phase / étape | Actions, paramètres et raccordement réel | Données / retours / restauration | Couverture et manque actuel |
|---|---|---|---|
| LOBBY, GAME_SETUP, SECRET_BRIEFING | Création et attribution par opérateur/factory serveur ; connexion React avec identifiant et jeton. Pas d'écran React de création, invitation, remplissage de lobby ou lancement. | Identité propre dans `own.armyId/roleId`, adversaires limités à `PublicPlayerView`. Six spéciaux uniques parmi huit et trois Soldats ; trois armées. | Service testé ; connexion réelle dans les scripts Chrome. Entrée de neuf humains possible avec sessions fournies par l'opérateur, **pas** un parcours autonome d'accueil. États avant identité peu guidés. |
| MISSION_DRAFT | Deux choix parmi l'offre privée ; `SELECT_MISSIONS {missionIds}` réellement envoyé dans main. L'Officier reçoit quatre offres, autres trois ; moteur impose deux missions et au plus une collective. | `own.missionDraft.offered/selected/locked/replacementUsed`, état verrouillé restauré ; refus global. Pas de récapitulatif de confirmation séparé, pending propre ou récupération de l'enveloppe originale. Le client vérifie le nombre, pas toutes les restrictions. | Tests offres139/timeout139 et service ; les scripts Chrome inspectés choisissent les missions par bots réseau. **Choix complet dans le formulaire Chrome non démontré.** |
| ROUND_START | `beginRound` automatique ; aucun bouton requis. | Revenus plafonnés une fois, réinitialisation temporaire ; conservation cartes/PM, charges, renseignements et historiques. Le client réinitialise ses brouillons selon contexte/manche. | `nine-rounds`, `complete-game`, `view-sync` ; passage d'une manche dans Chrome Général avec autres décisions par bots, pas neuf manches UI. |
| PREPARATION | `PASS_PREPARATION` dans main ; pouvoirs accessibles listés §4, réparation dans RepairPanel. Après ready, refus authoritative des programmations tardives. | `own.preparation.ready/availableActions`, programmations privées autorisées. PASS direct sans garde pending dédiée, confirmation irréversible ni récupération originale commune. La liste textuelle des noms de commandes ne constitue pas un formulaire. | Régressions104/105, tests pouvoirs/réparation ; parcours ciblés Chrome. Pouvoirs manquants et fiabilité PASS à terminer. |
| MARKET | MarketPanel : sélectionner carte visible, piles propres, éventuel bypass Mécanicien, résumé/confirmation ; `PURCHASE_MARKET {tier,slotIndex,prerequisiteStackIds,mechanicBypassRequirementIndex?}` ; `PASS_MARKET`. Seulement son tour. | Prix personnalisé et recette serveur, pièces/énergie propres, `ownStacks`, catégories verrouillées/vacances ; succès seulement après réponse ; erreurs et reprise explicite avec même enveloppe. Stocks/réserves non projetés. | Vitest Marché/recettes/stock, réseau réel et Chrome Marché/Mécanicien. **Interaction complète ciblée**, pas preuve de toutes recettes dans Chrome. |
| MILITARY_PROGRAMMING | MilitaryPanel : ATTACK 1 énergie, DEFENSE 1, JAMMER 2, INTEL_FORCE 1, INTEL_ROLE 2, INTEL_ARMY 3, EXERCISE 0. Attaque et trois Intel ciblent un autre joueur ; défense/brouilleur/exercice sans cible. `PROGRAM_MILITARY` réellement raccordé. | `own.military` verrou/type/cible/coût/statut, ressources propres ; confirmation, pending, refus et CommandRecovery. Coûts engagés à programmation, dépensés à révélation par serveur. | 141.B : sept choix joués dans Chrome, desktop/mobile, refus réel/version et ACK perdu. **Attaque renforcée du Soldat absente** malgré commande spéciale existante. |
| MILITARY_REVEAL | Révélation automatique après neuf actions verrouillées ; aucun clic « résoudre » à inventer. | Projections filtrées ; pas de liste publique arbitraire des programmations ni de forces adverses. | Orchestrateur/service et réseau ; test militaire Chrome atteint la fenêtre suivante, pas journal détaillé de tous les combats. |
| ACCUSATION_WINDOW — accusation | AccusationPanel : PASS ou `SUBMIT_ACCUSATION`, autre joueur, type ARMY/ROLE/BOTH et hypothèses appropriées. Adaptateur BOTH → ARMY_AND_ROLE. | `own.accusation` décision/accusation personnelle restaurée, confirmation/garde de verrou et refus ; aucun accès aux accusations adverses. **Envoi direct**, pas CommandRecovery commun. | `accusation-contracts.test.ts`, `accusation.test.tsx`, service/résolution. Aucun script Chrome dédié de soumission d'accusation retrouvé. |
| ACCUSATION_WINDOW — Stratège | Même panneau, décision indépendante : `STRATEGIST_INTERVENE {attackerId}` ou `STRATEGIST_PASS`. Liste privée d'attaquant → cible révélés admissibles ; l'identifiant envoyé est l'attaquant, pas un combatId inventé. | Charges, réponse et décision propres restaurées. Aucune force, armée ou rôle adverses dans la liste. Liste vide distincte d'indisponible ; confirmation/refus/garde, transport direct comme accusation. | Contrats/projections et timeout testés ; PASS de certains parcours Chrome effectué par bot. **Intervention réelle depuis React sur attaque admissible non démontrée dans Chrome.** |
| INTEL_RESOLUTION | Automatique ; les trois Intel militaires et clandestins passent par les priorités métier. | JAMMER → contre-renseignement Espion → couverture personnelle → désinformation adverse → vérité. Un blocage antérieur ne consomme pas une falsification correspondante. Pas de résultat programmé affiché comme reçu. | Tests Intel, cover141/disinformation141, automatic-phases et réseau ; navigateur ciblé programme les pouvoirs, ne certifie pas toutes les livraisons. |
| COMBAT_VALIDATION, COMBAT_SNAPSHOT, COMBAT_RESOLUTION | Automatiques. Défense déjà choisie à programmation ; pas de réaction interactive supplémentaire prévue par ces contrats. Force/alignement/rôles/sabotage et départage cyclique résolus serveur. | Force exacte adverse privée. **Pas de compte rendu détaillé de combat projeté**, donc aucun panneau de résultats détaillés. | M2.7 complété par M2.13 ; tests moteur/réseau. Choisir ATTACK dans Chrome ne prouve pas tous ses résultats économiques affichés. |
| TRANSFER_RESOLUTION, DEFERRED_EFFECTS, ACCUSATION_RESOLUTION | Automatiques : transferts, pouvoirs différés/Commandements, résolution des accusations. | Soldes propres actualisés, compteur propre du Général ; pas d'événements privés adverses. Résultats détaillés d'accusation/contrefactuels absents de GameView. | Tests automatic-phases, general141, finalisation/accusation. UI d'explication des résultats **partielle**, ne pas reconstruire les causes à partir d'un delta de ressources. |
| ROUND_CLOSING, INTEL_DELIVERY, ROUND_END | Missions évaluées, renseignements livrés ; orchestrateur vers ROUND_START/PREPARATION manches1–8, TRUTH_PHASE après9. | Carnet IntelNotebookPanel : cible/type/valeur/manche réellement reçus, privé, actualisé et restauré ; missions accomplies projetées. Aucun bouton d'avance requis dans parcours normal. | Historiques combats/Diplomate, neuf manches, carnet et sérialisation testés. Livraison falsifiée dans carnet **pas un parcours Chrome complet dédié démontré par les scripts examinés**. |
| TRUTH_PHASE | TruthPanel : huit adversaires uniques, armée et rôle canoniques chacun ; saisie libre puis récapitulatif/confirmation ; `SUBMIT_TRUTH {guesses}`. Carnet conservé. | Complet obligatoire, garde double soumission, statut `truth.submitted` restauré ; refus version et attente. Envoi direct : consigne de reconnexion en cas d'incertitude, sans reprise originale commune. | `truth.test.tsx`, complete-game/finalization ; **pas de script Chrome Vérité retrouvé**. |
| FINAL_SCORING, DEBRIEF | Après dernière réponse/fallback : `resolveFinalScoring` puis `revealDebrief` dans l'orchestration atomique. React attend en DEBRIEF. | Pas de publication intermédiaire par le service normal. Nuance : `projectGameView` autorise le classement dès DEBRIEF, les identités seulement GAME_ENDED ; React réserve l'écran final à GAME_ENDED. Ne pas confondre cette règle de projection avec une fuite intermédiaire observée. | Tests finalization/complete-game, refus sans sauvegarde partielle si DIPLOMAT_HISTORY_UNKNOWN ; pas Chrome final. |
| GAME_ENDED | FinalResultsPanel : ordre/rangs serveur, égalités, PM par catégorie, identité propre mise en évidence, armées/rôles et missions de débrief autorisés. Aucun classement local concurrent. | Reconnexion restaure le résultat. Pas de détail absent inventé. Réponses Vérité adverses et historique complet de partie ne sont pas un débrief projeté disponible. | `final-results.test.tsx`, complete-game (correct/incorrect/mixte/concurrence/timeout/course/historique inconnu). **Rendu interactif final neuf joueurs Chrome non vérifié.** |

### Marché et recette : acquis maintenus

DATA/CORE conservent 87 définitions, dont 24 à quantité zéro, et 117 exemplaires 63/27/18/9. Mélange séparé par catégorie/seed, identité physique stable, 7 composants/6 armes en manches1–2, +3 lourdes en3, +1 arsenal en5 ; invendus conservés, seules vacances réapprovisionnées. Catalogue officiel toujours opt-in ; pas de copie locale du catalogue pour afficher React. Alternatives OU, ingrédients distincts, UNIVERSAL sans quatrième armée, liaison de chaque ingrédient à la construction et AIR/NAVAL/LAND de Jugement Dernier sont structurés serveur. Fusion conserve l'historique des cartes/PM ; alignement de Force reste calculé serveur selon M2.13. Les UI ne certifient pas localement une recette.

Preuves : tests game-data/catalogue, stock officiel, recettes/régressions, `official-market-integration.test.ts`, `official-market-network.test.ts`, `sabotage-persistence139.test.ts` et helpers/tests client Marché. 138-R2 est maintenant décidée et implémentée : sabotage d'exemplaire invendu conservé entre manches jusqu'au premier achat valide ; refus/CAS perdant ne le consomment pas. Ce n'est plus un arbitrage ouvert. Ne pas appliquer cette durée au sabotage de joueur.

## 4. Matrice des neuf rôles

Légende demandée : **A** interaction complète et preuve Chrome ciblée antérieure ; **B** implémentée mais preuve Chrome de cette interaction absente ; **C** partiellement accessible ; **D** inaccessible dans React ; **E** contrat/projection/règle bloquant une UI fiable. A ne certifie ni tous les cas limites dans Chrome ni une partie entière. Les passifs ne nécessitent pas de bouton ; leur score final reste B tant que la fin complète dans Chrome n'est pas démontrée.

| Rôle / pouvoir | Contrat, activation, charges/coûts et cibles | GameView / React / confidentialité | État et preuves / limites |
|---|---|---|---|
| SOLDIER — attaque renforcée | `SOLDIER_BOOSTED_ATTACK {targetPlayerId}`, MILITARY_PROGRAMMING, autre joueur, une charge/partie ; attaque normale 1 énergie, +2 Force supplémentaire. | MilitaryPanel propose seulement ATTACK normal. Charge restante et indication du boost verrouillé absentes de `own.military`. | **D+E** ; CORE/dispatch/validations présents. Aucun appel client ni Chrome correspondant. Extension privée minimale puis UI, refus sans débit, rejeu/restauration à couvrir. |
| SOLDIER — passif/score | +1 Force permanent ; +3PM si ≥2 victoires et ≤1 défaite, nuls neutres. | Moteur automatique ; propre rôle/score disponible, pas détail de Force/historique dans UI. | **B** restitution ; tests combats/score, pas score final de ce rôle joué intégralement dans Chrome. |
| DIPLOMAT — protection | `DIPLOMAT_PROTECT {targetPlayerId}`, PREPARATION avant ready, une charge/partie, cible existante (pas d'exclusion de soi inventée) ; −2 Force à toutes attaques contre elle cette manche. | Pas formulaire ; charge et cible privée absentes de GameView. | **D+E** ; `diplomatProtectPlayer`, régressions préparation ; aucun Chrome. |
| DIPLOMAT — passifs/score | Code : +1 pièce plafonnée à première livraison Intel reçue ; +3PM si aucune attaque alliée admissible sur la partie. | Automatique ; historique authoritative, pas recalcul client. Ancien historique inconnu peut bloquer le calcul final explicitement. | **B** ; tests Diplomat/history/finalisation. Source normative détaillée du bonus de pièce non retrouvée dans les contrats courts : comportement observé, pas nouvelle règle déclarée. |
| SPY — contre-renseignement | `SPY_COUNTER_INTEL {targetPlayerId}`, PREPARATION, une charge/partie, soi autorisé ; premier Intel de la manche bloqué après JAMMER, charge immédiatement dépensée. | Formulaire inline dans main ; pas compteur/cible/consommation privée restaurable. Envoi direct, pas confirmation/pending/reprise originale spécifiques. | **C+E** ; `spyPrepareCounterIntel`, contre-mesures et verrou testés. Pas script Chrome dédié. |
| SPY — clandestin | `SPY_CLANDESTINE_INTEL {targetPlayerId,intelType}`, PREPARATION, FORCE/ROLE/ARMY, gratuit en énergie, deux charges/partie, une programmation/manche, deux adversaires distincts sur la partie. | Pas formulaire ni charges/cibles déjà utilisées/programmation projetées. Le carnet reçu ne remplace pas une programmation restaurable. | **D+E** ; `spyPlanClandestineIntel`, Intel et régressions104 ; réseau/Chrome propre à cette UI à créer. |
| SPY — score | +3PM si au plus un autre joueur le reconnaît comme SPY à la Vérité. | Serveur seulement ; pas accès aux réponses adverses. | **B** ; finalRolePM/service, pas fin Chrome. |
| DOUBLE_AGENT — couverture | PREPARATION, ARMY ou ROLE, soi implicite ; deux charges/partie, max1/manche ; premier Intel correspondant non bloqué. Nouvelles versions : aucune valeur manuelle, fausse valeur uniforme serveur cachée au programmeur. | CoverPanel, propre type/charges/consommation autorisée, valeur null générée ; confirmation, refus, récupération exacte et reconnexion. | **A** versions générées : cover141, réseau, `cover.browser.mjs` ARMÉE/RÔLE × desktop/mobile. Le parcours historique manuel est conservé, pas assimilé au contrat généré. |
| DOUBLE_AGENT — désinformation adverse | PREPARATION, `DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType}`, autre joueur ARMY/ROLE, une charge/partie ; valeur serveur cachée sur versions récentes. | DisinformationPanel, compteur/verrou et seuls choix personnels ; aucune valeur générée ni consommation/résultat adverse publiés. | **A** versions générées : disinformation141, réseau et quatre Chrome ciblés. **E sécurité héritée** : oracle des contrats manuels conservé sur anciennes versions, §6. |
| DOUBLE_AGENT — score | +2PM si moins de la moitié des hypothèses adverses sur son armée sont correctes ; +1 si aucune, selon `finalRolePM`. | Score authoritative ; aucune liste de devineurs inventée. | **B**, tests score/finalisation, pas fin Chrome. |
| MECHANIC — réductions | Deux réductions automatiques sur composants selon contrat existant ; prix serveur et compteur privé. | MarketPanel/own.mechanic ; ne pas déduire un compteur d'un prix. | **A** ciblé : tests économiques et `mechanic.browser.mjs`. |
| MECHANIC — bypass | Une charge/partie, WEAPON ou HEAVY_WEAPON ; un index exact d'exigence, pas recette entière ni arsenal. Même commande d'achat, autres ingrédients obligatoires. | Sélection/confirmation et résultat économique serveur, reprise originale ; aucune pile adverse. | **A** ciblé : recette refusée/valide et ACK perdu dans Chrome desktop/mobile. |
| MECHANIC — score | +3PM si trois armes de même famille ou une AIR/NAVAL/LAND selon helpers de score. | Automatique ; ne pas confondre condition de score et validation de recette. | **B** fin Chrome manquante. |
| STRATEGIST — planification Marché | PREPARATION, carte visible, trois charges/partie, max1/manche ; −1 sur achat personnel cible, plancher0. | MarketPowersPanel, `own.marketPowers` programmation/résultat privé APPLIED/NO_EFFECT, disponibilité d'historique explicite. | **A** ciblé : market-powers-private et scripts pouvoirs/anciens snapshots ; catalogue actuel non déduit d'une fixture UI. |
| STRATEGIST — intervention | ACCUSATION_WINDOW, une charge distincte, attaquant admissible révélé ; PASS indépendant de l'accusation et sans charge. | AccusationPanel et `own.strategistIntervention`, seules identités attaquant/cible autorisées ; verrou restauré. | **B** : implémentée/testée contrats et timeout ; manque Chrome d'une véritable INTERVENE depuis React. Transport direct/recovery à compléter. |
| STRATEGIST — score | +3PM si annulation a changé une attaque qui aurait gagné ; comparaison serveur. | Pas d'affichage de force/armée secrète pour justifier ce score. | **B** ; tests contrefactuels, pas fin Chrome. |
| GENERAL — ordre | PREPARATION, ATTACK/DEFENSE/INTEL/EXERCISE, une programmation/manche, aucune cible/coût/charge ; au plus un Commandement par manche via autre allié exécutant l'ordre. | GeneralOrderPanel ; nouvelles parties : ordre public sans auteur après commit, état de programmation privé au Général ; chaque joueur voit seulement ses Commandements. | **A** ciblé version PUBLIC_GENERAL : general141/React/réseau et `general.browser.mjs` desktop/mobile. Anciennes versions volontairement sans cette projection. |
| GENERAL — score | min(floor(Commandements/2),3), points persistants, ordre réinitialisé. | Compteur propre visible, pas allié exécutant ni résultat individuel public. | **A** gain/reconnexion ciblés ; **B** classement final Chrome. Compteur agrégé n'est pas une promesse d'absence de toute inférence contextuelle. |
| SABOTEUR — carte Marché | PREPARATION, carte visible, +1 à achat valide ; marqueur physique persistant jusqu'à achat, 138-R2. | MarketPowersPanel et historique propre persistant ; résultat connu seulement. | **A** ciblé ; tests133/134/139C et pouvoirs Chrome. Conservation intermanches/refus/CAS surtout prouvée moteur/service/réseau, pas toutes variantes Chrome. |
| SABOTEUR — joueur Marché | PREPARATION, autre joueur, +1 sur achat applicable de la manche. | Même UI ; aucun coût privé adverse ajouté à son historique. | **A** ciblé. Avec carte : max2 usages Marché/partie, jetons partagés et verrou de sabotage/manche ; ne pas transformer en deux utilisations totales tous pouvoirs confondus. |
| SABOTEUR — militaire | `SABOTEUR_MILITARY {targetPlayerId}`, PREPARATION ; trois jetons initiaux partagés, max1 sabotage/manche, autre joueur ; serveur tire une pile active admissible non déjà sabotée, −2 Force. | Pas formulaire. Jetons/verrou partagé déjà dans own.marketPowers, mais programmation/résultat militaire personnel non restitués. Jamais demander au client de choisir dans les piles secrètes adverses. | **D+E** ; `saboteurMilitarySabotage`, tests sabotage/verrou ; pas interaction Chrome. Le plafond2 Marché ne s'applique pas à ce pouvoir. |
| SABOTEUR — score | +3PM si son sabotage a changé le résultat militaire selon contrefactuel serveur. | Un surcoût Marché ne prouve pas la condition de score. | **B** ; moteur/test, pas fin Chrome. |
| INTEL_OFFICER — quatrième offre | MISSION_DRAFT : quatre offres, deux gardées et max1 collective. | Offre dynamique rendue par main, choix verrouillé/restauré. | **B/C** : moteur et rendu existants ; fiabilité commune du draft partielle et vrai choix UI Chrome non démontré. |
| INTEL_OFFICER — remplacement | `INTEL_OFFICER_REPLACE_MISSION {currentMissionId,replacementMissionId}`, PREPARATION, une fois/partie ; mission propre non terminée, remplaçante admissible non détenue, max1 collective. | Selected/completed/replacementUsed présents ; **liste de remplaçantes admissibles absente**, pas formulaire. `availableActions` seul n'est pas une liste de missions. | **D+E** ; `intelOfficerReplaceMission`, tests validation/verrou ; extension minimale préalable. |
| INTEL_OFFICER — score | +3PM si deux missions finales accomplies. | Faits propres et score serveur, aucun calcul local concurrent. | **B** fin Chrome manquante. |

**Commun à tous :** réparation `REPAIR_SABOTAGE {stackId}` en PREPARATION avant ready, pile propre sabotée, coût1 pièce. RepairPanel + ownStacks/resources, confirmation/récupération ; **A ciblé** depuis141.D, réseau et Chrome desktop/mobile avec refus, ACK perdu et débit unique. Ce pouvoir commun est terminé ; il ne rend pas accessible la programmation du sabotage militaire.

## 5. Absences, timeouts et récupération

| Fenêtre | Début / durée / expiration authoritative |
|---|---|
| MISSION_DRAFT | Offres et entrée commises, échéance commune90s ; paire tirée uniformément parmi paires admissibles de chaque offre non verrouillée. |
| PREPARATION | Entrée commise, commune30s ; PASS des décisions restantes, pas invention de pouvoir/cible. |
| MARKET | Début du tour actif, **20s par tour**, pas20s pour tout le Marché ; sélection aléatoire du composant admissible/achetable selon fallback existant, modificateurs et achat normaux, sinon PASS. |
| MILITARY_PROGRAMMING | Entrée commise, commune30s ; EXERCISE pour non verrouillés. |
| ACCUSATION_WINDOW | Entrée commise, commune25s ; accusation restante passée, intervention Stratège passée séparément sans charge. Décisions déjà commises préservées. |
| TRUTH_PHASE | Entrée commise, commune90s ; fallback Vérité existant pour non soumis, puis finalisation commune. |

TIME et tests `deadlines.test.ts`, `mission-timeout139.test.ts`, `strategist-timeout.test.ts`, `isolated-scheduler.test.ts` vérifient dates absolues persistées, temps écoulé pendant arrêt, absence de renouvellement en lecture/reconnexion, anciens snapshots sans échéance non réarmés, vieux timers rejetés et premier CAS valide gagnant. Réconciliation après conflit et arrêt propre existent dans le banc autorisé. Les phases de combat/Intel automatiques ne sont pas des fenêtres interactives auxquelles ajouter arbitrairement un délai.

Trois niveaux **non interchangeables** :

1. Scheduler raccordé uniquement à InMemoryGameRepository, activation explicite restrictive/propriétaire local, réseau3102 ou tests mémoire sans écoute autorisés. Test d'absents jusqu'à GAME_ENDED à horloge contrôlée : preuve de mécanisme isolé.
2. Lanceur historique `scripts/dev-server.ts` PostgreSQL : **scheduler non raccordé**. Un absent peut bloquer ; une reconnexion client ne remplace pas ce raccordement.
3. Plusieurs processus partageant PostgreSQL : **pas de propriété exclusive démontrée**. P6 inchangée ; CAS seul ne fournit pas le propriétaire, les notifications ou les sessions distribuées.

GameView ne contient **aucun horodatage d'échéance** ; React ne peut donc pas afficher un compte à rebours exact. Les scripts Chrome ciblés n'établissent pas à eux seuls le fonctionnement des timeouts : `mechanic-server.mjs` utilise le banc isolé, sans activer explicitement le scheduler par défaut. Une campagne avec échéances doit déclarer et vérifier son mode d'activation.

Récupération actuelle : achats/PASS Marché, pouvoirs Marché, programmation militaire, réparation, couverture, désinformation et Général passent par `sendRecoverableCommand`, avec intention originale conservée et reprise explicite. Missions, PASS préparation, contre-renseignement, accusations/intervention et Vérité utilisent encore `sendCommand` directement ; certaines ont une garde spécialisée, **pas** la même garantie de récupération d'ACK perdu. Une commande refusée peut être reformulée après resynchronisation ; une intention acceptée mais incertaine ne doit pas être renvoyée comme une nouvelle intention.

La conservation d'enveloppe est en mémoire du client : un rechargement complet restaure les données authoritative mais n'est pas une persistance durable de l'enveloppe incertaine. Ce point doit être distingué d'une reconnexion dans la même page. Les réponses hors ordre sont filtrées par `view-sync.ts` avec version et contexte de session ; le serveur reste la source des décisions verrouillées.

## 6. Confidentialité, versions et concurrence

| Sujet | Constat actuel et limite |
|---|---|
| Identités/ressources | PublicPlayerView contient id, nom, nombre construit, présence ; pas armée/rôle/solde adverse. Own et ownStacks filtrés au destinataire. Identités adverses de débrief seulement GAME_ENDED. Tests projection/security/complete-game ; pas audit exhaustif de toutes combinaisons dans neuf DOM simultanés. |
| Programmations/missions/Intel | Offres, accusations personnelles, militaires, pouvoirs et historiques sont propres au destinataire. Carnet ne contient ni provenance réelle ni signal de falsification. Pas de réserve ni ordre futur du paquet projeté. Liste d'attaques autorisée uniquement au Stratège dans sa fenêtre. |
| Couverture/désinformation nouvelles | Génération uniforme parmi domaines canoniques hors vérité, serveur seulement ; pas de valeur générée dans ACK/GameView/historique du programmeur. Réutilisation d'une valeur acceptée après restauration/rejeu, pas nouveau tirage. Tests cover141/disinformation141 et réseau/Chrome ciblés. |
| Domaines runtime | ARMIES=AIR/NAVAL/LAND et neuf rôles canoniques ; validation runtime transport/core, pas simple confiance TypeScript. UNIVERSAL n'est jamais armée. `domains141.test.ts` et malformés réseau. |
| Ordre public | V4 : ordre/manche sans auteur après commit ; Commandements seulement propres, pas allié ou résultat individuel public. `general141.test.ts` compare projections adverses, publications avant/aprèsCAS et versions ; Chrome propriétaire/observateur. Pas promesse d'anonymat absolu face aux corrélations, à la collusion ou à une divulgation volontaire. |
| WebSocket unique | Hub/transport limitent un actif par joueur/partie ; nouvelle connexion remplace l'ancienne, commande tardive refusée, ACK privé tardif masqué, fermeture ancienne n'invalide pas nouvelle. Commande déjà engagée peut commettre. `reconnection-network.test.ts`, transport et Chrome Marché. |
| Ancien onglet | Révocation serveur n'implique pas fermeture instantanée ni notification spontanée du socket ; ancienne UI peut rester visuellement connectée jusqu'à action/actualisation. Plus de projection privée autorisée, mais état visuel potentiellement périmé. |
| CommandId/CAS | Service idempotent avant vérification de version pour commandes acceptées ; un gagnantCAS, commande et transitions atomiques. Ledger d'IDs acceptés, pas garantie générale d'égalité de payload pour mêmeID, ni annulation d'une commande déjà engagée. |
| Restauration/historique | Mode catalogue et ordre restaurés, pas conversion implicite. Historiques pouvoirs AVAILABLE/PARTIAL/UNAVAILABLE et ancien historique combat/Diplomate inconnu distingués du zéro. Pas reconstitution d'événement manquant. Pas reprise automatique générale au chargement. |
| SQL | Création nouvelle protégée par INSERT ON CONFLICT DO NOTHING ; CAS version pour mutations du service. Cela ne signifie pas que toute méthode de sauvegarde brute est sans écrasement : l'adaptateur contient aussi un upsert. Parcours applicatifs et droits d'administration restent à examiner avant déploiement. Aucun essai PostgreSQL réel effectué ici. |

### Versions à ne pas fusionner

| rulesetVersion | Couverture | Désinformation adverse | Ordre public nouvelle projection |
|---|---|---|---|
| ANT_MVP_1 | Manuelle historique | Manuelle historique | Non |
| ANT_MVP_1_SERVER_COVER | Générée/masquée | Manuelle historique | Non |
| ANT_MVP_1_SERVER_IDENTITIES | Générée/masquée | Générée/masquée | Non |
| ANT_MVP_1_PUBLIC_GENERAL | Générée/masquée | Générée/masquée | Oui |

`createGame` utilise désormais PUBLIC_GENERAL par défaut ; restauration conserve la version sauvegardée. Cela n'active ni catalogue officiel ni scheduler par défaut. Les tests historiques conservent leurs contrats explicites.

**Risque résiduel prouvé :** l'oracle adverse manuel des deux premières versions demeure par décision de compatibilité. `disinformation-oracle141.test.ts` et 141.G démontrent le refus quand la valeur proposée égale la vérité adverse et l'acceptation/charge sinon. Ne pas annoncer « oracle supprimé pour toutes les parties ». La couverture manuelle personnelle n'était pas cet oracle adverse. Aucune migration, réécriture ou politique de traitement des anciennes parties n'est décidée par cet audit.

## 7. Inventaire des tests et portée réelle

| Preuve existante inspectée | Ce qu'elle établit / ce qu'elle n'établit pas |
|---|---|
| Suite complète de 141.L : **1054/1054, 59 fichiers**, TypeScript sans émission réussi | Résultat **antérieur rapporté** dans ORDRE-PUBLIC-GENERAL-141L.md ; sources des tests inspectées ici, aucune nouvelle exécution. Pas une certification navigateur complète. |
| `complete-game.test.ts` : sept scénarios | Correct, incorrect, mixte, concurrence, dernier timeout, course commande/timeout, historique inconnu ; vrai moteur/service/orchestrateur/projections, neuf manches. Les réponses utilisent les identités de fixture pour vérifier le score ; ce n'est pas de l'UI ni une fuite de ces identités vers les clients. |
| `nine-rounds.test.ts`, `finalization.test.ts` | Phases, revenus, resets, conservation, neuvième manche sans dixième, dernière Vérité/fallback, blocage sans persistance partielle ; actions simplifiées ne valident pas tous les pouvoirs joués. |
| `official-market-network.test.ts`, `reconnection-network.test.ts` | Réels WebSockets isolés, achats/recettes, idempotence, commandes incertaines et remplacement de socket, pouvoirs ciblés. Pas neuf navigateurs. |
| Tests React `*.test.tsx` | Rendu, helpers, guards, valeurs partielles, contrats de commandes, synchronisation ; ne pas assimiler tous ces tests à des clics DOM réels dans Chrome. |
| Scripts Chrome Marché/Mécanicien/pouvoirs/historiques anciens | Interactions métier réelles et réseau authoritative ciblées, résultats antérieurs130/131/136B/B1. Non relancés en141.M, donc pas certification fraîche sous tous les changements récents. |
| `military.browser.mjs`, `repair.browser.mjs` | Deux parcours desktop/mobile chacun, résultats antérieurs141B/D ; sélection/confirmation/refus réel/ACK perdu/reconnexion/effet unique. Ne couvrent ni tous pouvoirs ni neuf manches UI. |
| `cover.browser.mjs`, `disinformation.browser.mjs`, `general.browser.mjs` | Dernière passe141.L : **10/10 antérieurs** (4+4+2). Relations réelles avec serveur, conflit/reprise, confidentialité ciblée et observateur. Général : passage de manche largement assuré par bots WS, pas neuf clients React. |
| Configuration Playwright | Chrome local via channel chrome, desktop1440×900 et viewport mobile390×844 ; mobile émulé, pas appareil physique. Captures/artifacts historiques des lots, pas nouvelles captures141.M. |

Pas de script actuel retrouvé pour une intervention Stratège réellement confirmée dans Chrome, un choix de missions/accusation/Vérité complet depuis leurs formulaires jusqu'au classement, ou neuf clients React accomplissant neuf manches. Pas de nouvelle preuve exhaustive de carnet livré dans ce parcours. Les bots qui préparent les parties dans les tests ne comptent pas comme utilisateurs React de ces étapes.

## 8. Backlog actualisé et dépendances

| Priorité | Travail restant | Dépendance / critère de clôture |
|---|---|---|
| P0 sécurité de déploiement | Anciennes versions avec oracle ; propriétaire exclusif absent, scheduler historique non raccordé | Empêchent un GO global/persistant. Traitements à arbitrer/lots séparés ; **aucun déblocage implicite** dans un lot React. N'empêchent pas un banc mémoire neuf V4 correctement isolé. |
| P1 fiabilité commune | Draft/PASS préparation/contre-renseignement/accusation-Stratège/Vérité : homogénéiser confirmation nécessaire, pending, refus, resynchronisation/reprise d'enveloppe | Réutiliser mécanisme réseau, aucune nouvelle règle. Séparer petits lots ; ne pas ajouter de réexécution automatique après incertitude. |
| P1 gameplay | Soldat renforcé, protection Diplomate | Projection privée additive pour charge/verrou/cible/boost, puis commandes/formulaires et Chrome. Ne pas prétendre tout résoudre côtéclient sans extension. |
| P1 gameplay | Espion contre-renseignement fiable et clandestin | Charges/choix/usage des cibles/restauration privés ; puis UI. Priorité JAMMER, deux cibles distinctes et aucun choix automatique nouveau. |
| P1 gameplay | Sabotage militaire, remplacement de mission Officier | Extensions ciblées programmation/résultat militaire ; choix de missions admissibles serveur. Tests adversaires/anciennes données avant UI. |
| P1 preuve | Intervention réelle Stratège, draft/accusation/Vérité/classement dans Chrome, neuf clients et plusieurs configurations de rôles | Après contrats/UI manquants et fiabilisation ; pas de GO complet sur scénario PASS/EXERCISE uniquement. |
| P1 utilisabilité | Résultats personnels combat/accusation compréhensibles, accueil opérateur et procédure de fourniture des sessions | Inventaire de ce qui peut être expliqué depuis données actuelles ; toute extension privée/politique de révélation à valider. Au minimum distinguer attente, refus et résultat connu, sans déduire secrets ou raisons absentes. |
| P2 | Compte à rebours exact, explications passives/progression fine, signal d'ancien onglet révoqué, accessibilité et confort de lecture | Échéance absente de GameView : extension validée avant compteur exact. Pas de priorité cosmétique ou refonte générale. |

Il n'y a pas de nouveau P0 de corruption ou fuite des **nouvelles parties V4 isolées** démontré ici. Absence de preuve E2E et pouvoirs manquants sont des **P1 de clôture bloquant la revendication de MVP complet**, et non des bugs moteur prouvés. Les deux P0 ci-dessus concernent le périmètre historique/déploiement ; ne pas les résoudre en activant le scheduler historique.

### Proposition de 141.N — Fiabiliser les deux décisions de début de partie/manche

Premier lot recommandé : **SELECT_MISSIONS et PASS_PREPARATION**, sans nouvelle règle ni nouvelle projection. Ces actions communes à neuf joueurs précèdent tous les pouvoirs ; elles peuvent être traitées indépendamment des futures extensions privées.

Critères d'acceptation proposés, à valider avant implémentation :

1. Réutiliser CommandRecovery/submitCommand et la version courante ; aucune seconde couche réseau.
2. Confirmation explicite avant verrou de missions/fin de préparation, pending immédiat et double clic donnant une seule intention ; les contraintes restent validées serveur.
3. Refus réel, notamment version périmée ou combinaison de missions interdite, sans faux succès ni mutation ; nouvelle confirmation après resynchronisation.
4. ACK perdu : conserver exactement commandId/enveloppe, reconnecter, restaurer décision authoritative puis récupérer explicitement la demande ; aucun deuxième effet ni double transition.
5. Choix verrouillés/ready restaurés ; brouillons isolés par partie/joueur/manche ; respecter offre4 Officier et anciens états partiels sans reconstruction.
6. Vitest ciblés et suite, réseau isolé, Chrome desktop/mobile : vrai choix dans le formulaire puis vrai PASS, refus et ACK perdu contrôlés au transport. Aucun résultat accepté fabriqué dans React.
7. Confidentialité des missions adverses ; banc mémoire seul, nettoyage ports3102/5174, aucun impact MAIN/TEST.

Ensuite : petits lots de contrats privés Soldat/Diplomate puis leurs UI ; Espion ; Saboteur militaire ; Officier ; récupération des autres décisions ; résultats/validation ciblée finale. Les lots indépendants peuvent être ordonnés selon les validations de contrat, sans attendre une refonte générale. Les noms/numéros après N sont à décider, pas déjà engagés.

## 9. Protocole de campagne complète à préparer après les blocages

Cette campagne **n'est pas exécutée dans 141.M**.

- Partie fictive inédite, mémoire uniquement, catalogue officiel explicite et V4 vérifiée, neuf sessions distinctes/neuf contextes Chrome ; aucun identifiant existant. Identités/credentials de fixture uniquement côté runner, jamais dans rapport/captures. L'opérateur de test peut provisionner les sessions tant que ce prérequis est déclaré.
- Déclarer le mode scheduler : campagne UI sans échéances ne prouve pas les absences ; campagne complémentaire avec activation mémoire autorisée et horloge contrôlée si disponible, mêmes durées/actions LOCKED. Pas de changement arbitraire des délais pour faire passer les tests.
- Toutes les décisions revendiquées comme navigateur doivent venir des formulaires React. Bots WS seulement pour des tests complémentaires explicitement séparés, pas pour remplacer huit joueurs dans la campagne complète. Aucune injection de GameView/réponse acceptée dans React.
- Au moins deux configurations légales : une seule partie contient six spéciaux parmi huit ; elle ne peut pas tester tous les rôles actifs. Inclure chaque pouvoir, pas seulement PASS/EXERCISE : construction/bypass, attaques/défenses, blocages, Intel reçu, couverture/désinformation sans provenance, sabotage/réparation, intervention Stratège, Général et mission remplacée.
- Neuf manches avec resets et persistance de données vérifiés sur vues reçues. Pas de manche10. Confirmation des huit premières Vérités sans révélation, neuvième entraînant GAME_ENDED ; classement/rangs/PM strictement authoritative, contrôle indépendant des valeurs attendues et égalités.
- Déconnexion/récupération d'ACK accepté, commande refusée, course de version et ancien onglet révoqué ; tester sans rejouer une intention incertaine sous un nouvelID. Reconnexion en fin de partie.
- Vérifier DOM **et messages reçus par destinataire** : aucune ressource/cible/programme/mission/valeur générée privée adverse, aucun auteur d'ordre public. Ne pas chercher des secrets inexistants dans le seul texte visible en ignorant les trames réseau.
- Captures desktop/mobile représentatives, assertions d'absence d'erreurJS/de débordement, résultats et traces sans secrets. Rapporter séparément client réel, réseau et calcul moteur. Critère final : neuf clients peuvent accomplir chaque décision requise et les pouvoirs retenus, atteindre/consulter GAME_ENDED, puis se reconnecter sans double effet ni fuite.

Un échec fonctionnel ou une projection manquante impose un lot correctif validé ; pas de désactivation du test ni de contournement par une commande bot pour annoncer le parcours UI réussi.

## 10. Isolation, limites et arrêt

Seul ce rapport est créé par 141.M. Aucun code de production, test, configuration, dépendance, règle ou migration modifié. Aucun accès PostgreSQL, lecture de snapshot réel, commande de jeu ou ouverture de session MAIN/TEST. Aucun serveur démarré/arrêté ; aucun scheduler activé. MAIN/TEST et leurs parties sont préservés par absence d'intervention.

Aucun processus de test n'a été créé par cet audit, donc aucun nettoyage de processus n'est nécessaire. Les ports3102/5174 et les PID MAIN/TEST n'ont pas été recontrôlés ici : leur dernier état libre/préservé figure dans141.L, sans prétendre qu'une ancienne mesure est une vérification courante. Aucun jeton, mot de passe, URL de session ou snapshot complet reproduit.

Limites : cahier V1 autonome absent ; résultats exécutés repris comme antérieurs et non rerun ; aucune campagne neuf navigateurs, aucune certification PostgreSQL réel/multiprocessus. Ces limites motivent les verdicts séparés et empêchent un GO global de complétude.

**Arrêt après 141.M. 141.N proposé seulement, non commencé ; validation explicite attendue.**
