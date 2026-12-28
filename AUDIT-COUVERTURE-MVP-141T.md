# 141.T — Audit de couverture fonctionnelle du MVP navigateur

Date : 6 novembre 2026. **Audit documentaire et statique ; aucune certification de partie complète dans Chrome.**

## 1. Synthèse exécutive

Les cinq commandes inventoriées en 141.O sont désormais raccordées : DIPLOMAT_PROTECT (O), SOLDIER_BOOSTED_ATTACK (P), SPY_CLANDESTINE_INTEL (Q), INTEL_OFFICER_REPLACE_MISSION (R), SABOTEUR_MILITARY (S). Ce constat ne signifie pas que toutes les interactions ont la même robustesse réseau ni qu'une partie complète a été jouée dans Chrome.

Deux lacunes transversales subsistent :

1. Le contre-renseignement de l'Espion est partiellement accessible, mais sa programmation personnelle n'est pas restituée dans GameView et son formulaire ne possède pas les garanties des nouveaux panneaux.
2. Accusations, intervention du Stratège et Instant de Vérité disposent de confirmations et de gardes locales, mais ne passent pas par la conservation de l'enveloppe originale utilisée pour les commandes incertaines des lots récents.

Aucun nouveau blocage certain du parcours nominal du moteur n'est établi par cet audit. En revanche, la jouabilité navigateur complète, la récupération de toutes les intentions après ACK perdu et la couverture de tous les rôles ne sont pas démontrées de bout en bout.

Une contrainte du protocole de campagne doit être corrigée : une partie légale comporte **six rôles spéciaux distincts et trois Soldats**, pas neuf types de rôles distincts. Couvrir les neuf types exige au moins deux parties complémentaires, sans changer les règles.

**Verdict : GO CONDITIONNEL pour préparer et lancer un test exploratoire supervisé ; NO-GO pour annoncer le MVP navigateur certifié. Déploiement persistant multiprocessus : NO-GO.**

## 2. Méthode, sources et portée des preuves

Ont été confrontés : audits 140 et 141.M, plans 141.A/C, rapports N à S, décisions LOCKED, contrats M2/M3, sources actuelles de game-data, game-core, protocol, serveur et client, tests Vitest et scripts réseau/Chrome. Les conclusions ci-dessous reposent sur les chemins de code et les assertions existantes, pas seulement sur les conclusions des rapports.

Le cahier de référence V1 autonome n'a pas été localisé dans le dépôt. Sa lecture originale n'est donc pas revendiquée ; l'exhaustivité de conformité à un document externe absent demeure non vérifiable.

Hiérarchie : décisions LOCKED postérieures applicables à la version de partie, contrats non remplacés, puis code comme constat. Les rapports ne créent aucune règle. Exemples de sources anciennes dépassées :

| Source ancienne | Source applicable / conséquence |
|---|---|
| M2.10 : ancien calcul de Vérité | M2.13 et code : +1/−1 par armée et rôle, sans bonus combiné ; conversion finale selon contrat consolidé |
| 141.M : cinq commandes sans UI | O à S et code actuel : ces cinq commandes sont présentes |
| 141.C/E : Général et désinformation incomplets | I/J/L et versions ultérieures : comportement versionné à contrôler, pas absence générale |
| Durée de sabotage invendu autrefois ouverte | 138-R2 / 139.C : attaché à l'exemplaire jusqu'au premier achat valide |

**Vérifié pendant 141.T :** lecture des sources, recherche des raccordements et inventaire des tests. **Non exécuté pendant 141.T :** Vitest, TypeScript, WebSocket, Playwright, serveur ou lecture de sauvegarde. Les résultats suivants sont des résultats antérieurs consignés dans le rapport S, non des relances : **1 283 Vitest, TypeScript sans émission, 27 tests réseau, quatre parcours Chrome desktop/mobile réussis**. Les captures de ces lots restent des preuves ponctuelles, pas celles d'une campagne complète.

### Index des preuves identifiables

| Réf. | Sources / fonctions à examiner |
|---|---|
| E1 | `packages/game-core/src/index.ts` : startGame, beginRound, spyPrepareCounterIntel, programmation militaire, résolution des renseignements, finalRolePM, projectGameView |
| E2 | `packages/protocol/src/index.ts` : ClientCommand, GameView, OwnPrivateView, PreparationView, ServerMessage |
| E3 | `apps/client/src/main.tsx` : submitCommand, formulaire SPY_COUNTER_INTEL, gardes accusation/Vérité, connexion et resynchronisation |
| E4 | `apps/client/src/MarketPanel.tsx`, panneaux militaires, accusations, Vérité, fin de partie et pouvoirs ; synchronisation de vues et récupération des commandes dans le client |
| E5 | `apps/server/src/automatic-phases.ts`, service authoritative, transport WebSocket, gestion des connexions, persistence et local-test-game |
| E6 | politique d'échéances et scheduler mémoire persisté ; `scripts/dev-server.ts` et lanceurs isolés |
| E7 | `tests/browser/*.browser.mjs` : stage, market, mechanic, military, soldier, diplomat, clandestine, officer, military-sabotage, general, cover, disinformation, repair, market-powers, legacy-powers |
| E8 | tests moteur/service de partie complète et neuf manches ; tests réseau du Marché officiel, reconnexion, projections et commandes de pouvoirs |
| E9 | `packages/game-data/src/index.ts` : versions de règles ; catalogue officiel et stock Marché dans game-data/game-core |

## 3. Matrice des interactions

COMPLET désigne une interaction bornée couverte par le code et ses tests ; il ne certifie pas le parcours complet. PARTIEL désigne un manque fonctionnel ou de robustesse. NON PROUVÉ désigne notamment une absence de preuve navigateur. Gravité appréciée pour un MVP navigateur, hors refonte cosmétique.

| Interaction | Contrat authoritative / GameView | React et tests identifiables | Statut / gravité | Correction ou vérification recommandée |
|---|---|---|---|---|
| Création, invitation, lobby autonome | Factory serveur ; pas de commande joueur de création/join/start | Connexion par partie/joueur/jeton ; pas de lobby de création React | ABSENT / MAJEUR | Provisionnement opérateur pour campagne ; définir séparément le parcours autonome |
| Entrée de neuf joueurs | Authentification serveur, projection individuelle | Formulaire de connexion ; neuf pages dans stage.browser | COMPLET, portée entrée / MINEUR | Vérifier neuf contextes distincts pendant toute la campagne |
| Attribution armées/rôles | startGame : trois armées, six spéciaux + trois Soldats ; identité propre | Identité personnelle affichée ; création automatisée en amont | COMPLET côté attribution, parcours autonome PARTIEL / MAJEUR | Ne pas inventer une sélection publique des identités |
| Offres et choix des missions | SELECT_MISSIONS ; missionDraft privé, offres admissibles | UI, confirmation, verrou et récupération N ; stage.browser | COMPLET, portée sélection / MINEUR | Rejouer au sein du parcours complet |
| Timeout missions | Échéance 90 s, fallback admissible authoritative | Countdown projeté ; tests 139.B/N | COMPLET en banc mémoire / MAJEUR hors banc | Vérifier absence et choix simultané dans campagne |
| Fin de préparation | PASS_PREPARATION, ready ; verrou moteur des pouvoirs | Confirmation/pending/récupération N ; stage.browser | COMPLET / MINEUR | Couvrir neuf joueurs et expiration concurrente |
| Compte à rebours préparation | decisionDeadline authoritative, 30 s, pas de prolongation | Affichage indicatif ; N | COMPLET pour les deux phases autorisées / MINEUR | Ne pas extrapoler d'échéance aux autres phases |
| Catalogue visible | Rows/slots/recipe ; aucune réserve projetée | Nom, familles, coût personnalisé, PM, recettes et alternatives | COMPLET, cartes représentatives / MINEUR | Étendre Chrome aux ouvertures lourdes/interdites |
| Achat et construction | BUY_MARKET_CARD, piles distinctes, prix et validation serveur | Sélection, confirmation, pending, refus, récupération ; market.browser | COMPLET, parcours représentatifs / MINEUR | Couvrir familles/alternatives complexes dans campagne |
| Recettes UNIVERSAL et Jugement Dernier | Matching distinct, branches OU, liens vers carte construite | Description structurée, aucune résolution métier locale | COMPLET moteur ; Chrome exhaustif NON PROUVÉ / MAJEUR | Scénarios déterministes représentatifs supplémentaires |
| Piles construites / fusion | ownStacks : sommet, nombre consommé, PM, sabotage | Sélection du sommet et résultat actualisé | COMPLET pour achat ; historique détaillé PARTIEL / MINEUR | Ne pas fabriquer la liste des anciens ingrédients absente de la vue |
| Stock et manches | Stock officiel unique, seed, invendus conservés, vacants réapprovisionnés | Seulement les cartes publiques ; tests stock/intégration | COMPLET en tests ; neuf manches Chrome NON PROUVÉ / MAJEUR | Contrôler identifiants physiques et absence de réserve dans traces |
| Passage Marché | PASS_MARKET, tour authoritative, verrou UI | MarketPanel + garde/récupération ; market.browser | COMPLET / MINEUR | Vérifier absence et changement de joueur actif |
| Sept actions militaires | PROGRAM_MILITARY, coûts/cibles/lock ; own.military | MilitaryPanel, confirmation, refus ; military.browser | COMPLET par action représentative / MINEUR | Croiser les actions entre vrais clients de campagne |
| Attaque renforcée | SOLDIER_BOOSTED_ATTACK, charge propre ; soldierAttack | UI P ; tests paired versions/messages, Chrome | COMPLET, portée P / MINEUR | Conserver non-régression des observations tiers |
| Défense et combat | DEFENSE programmée ; résolutions automatiques E5 | Programmation accessible ; pas de phase de réaction humaine à inventer | COMPLET moteur ; restitution PARTIELLE / MAJEUR | Audit minimal des résultats visibles avant d'ajouter un journal |
| Résultats des combats | Force et données internes non toutes projetées | Pas de journal détaillé couvrant tout le combat | PARTIEL / MAJEUR | Définir les seuls résultats autorisés ; ne pas déduire depuis les soldes |
| Renseignements militaires | INTEL_FORCE/ROLE/ARMY via PROGRAM_MILITARY ; carnet livré | MilitaryPanel et IntelNotebook ; tests résolution, Chrome militaire | COMPLET, portée commandes/carnet / MINEUR | Vérifier livraisons réelles interclients dans campagne |
| JAMMER | Action militaire générique, pas un rôle supplémentaire | MilitaryPanel ; tests prioritaires de blocage | COMPLET par action ; campagne NON PROUVÉE / MINEUR | Croiser avec couverture/contre-renseignement |
| Contre-renseignement Espion | SPY_COUNTER_INTEL, état interne non restitué complètement | Formulaire inline, envoi direct ; voir §5 | PARTIEL / MAJEUR | Premier lot recommandé 141.U |
| Accusation / passage | SUBMIT_ACCUSATION, PASS_ACCUSATION ; décision personnelle projetée | AccusationPanel, confirmation et garde ; tests unitaires/service | PARTIEL / MAJEUR | Récupération enveloppe + Chrome réel, simple/combinée/refus |
| Intervention Stratège | STRATEGIST_INTERVENE/PASS ; attaques admissibles privées | Panneau, charges, confirmation, restauration ; envoi direct | PARTIEL / MAJEUR | Rejeu exact après ACK perdu et Chrome sur véritable attaque |
| Fin de manche / neuf manches | Orchestrateur, advanceRoundEnd/beginRound, arrêt Truth après 9 | Vue suit phase/version, drafts réinitialisés | COMPLET moteur/service ; Chrome NON PROUVÉ / MAJEUR | Campagne réelle, pas de bouton avancer artificiel |
| Instant de Vérité | SUBMIT_TRUTH, huit cibles, canonical domains ; submitted privé | TruthPanel complet, confirmation ; garde locale directe | PARTIEL / MAJEUR | Récupération enveloppe et Chrome neuf soumissions |
| Finalisation | Neuvième soumission/fallback → scoring/debrief/ended, un CAS | Écran attend phase autorisée ; tests complete-game | COMPLET service ; Chrome NON PROUVÉ / MAJEUR | Huit réponses sans révélation puis neuvième réelle |
| Classement / égalités / scores | Ordre et rangs serveur, identités uniquement GAME_ENDED | Écran final responsive, propres catégories projetées ; tests client | COMPLET UI simulée ; Chrome NON PROUVÉ / MAJEUR | Vérifier résultats identiques sur neuf clients/reconnexion |
| Débrief détaillé | Identités, catégories de scores, identifiants missions disponibles | Affiche les données existantes ; pas de replay exhaustif | PARTIEL / MINEUR | Séparer débrief minimal et historique complet non projeté |
| Reconnexion / vues anciennes | Identité session + partie + gameVersion | Synchronisation anti-vues périmées, panneaux récents restaurés | COMPLET sur parcours testés ; couverture globale PARTIELLE / MAJEUR | Inclure tous les panneaux dans campagne |
| Commande incertaine | commandId + ledger serveur + CAS | CommandRecovery utilisé par nouveaux pouvoirs/Marché/N/militaire | PARTIEL transversal / MAJEUR | Étendre aux chemins directs identifiés §7 |
| Desktop/mobile | Contrôles et styles responsive | Tests ciblés Chrome 1440×900 / 390×844 | COMPLET ponctuel ; parcours global NON PROUVÉ / MAJEUR | Contrôler erreurs, scroll, boutons et neuf phases sur les deux formats |

## 4. Couverture des neuf types de rôles

Les bonus passifs restent authoritative. Leur calcul moteur n'est pas une preuve que leur explication ou leur résultat intermédiaire est entièrement visible dans React.

| Rôle | Pouvoirs / données et accès réels | Tests et limites | Bilan |
|---|---|---|---|
| SOLDIER | Passif de Force ; attaque renforcée, charge privée, verrou et action restaurés ; bonus final serveur | P : Vitest, réseau, Chrome et comparaison attaque normale/renforcée | COMPLET pour interaction ; partie entière NON PROUVÉE |
| MECHANIC | Réductions automatiques composants ; bypass d'un emplacement, pas recette entière ; compteurs propres | mechanic.browser, économie/recettes/idempotence ; bonus final testé moteur | COMPLET pour parcours représentatifs |
| STRATEGIST | Planification Marché en préparation, trois charges et une programmation/manche ; historique privé ; intervention sur attaque révélée | market-powers.browser ; intervention surtout tests client/moteur, récupération incomplète | PARTIEL : intervention et ACK perdu |
| SABOTEUR | Marché carte/joueur ; militaire privé versionné ; charges partagées et plafonds propres ; intention round/target sans pile ni réparation | S : quatre Chrome et réseau ; 139.C conservation invendu ; repair.browser | COMPLET pour interactions testées, pas certification globale |
| GENERAL | Ordre en préparation, restrictions existantes, visibilité publique sans auteur ; Commandements privés et score serveur | general.browser, L, tests projections ; pas de compteur adverse | COMPLET pour interaction |
| SPY | Renseignement clandestin Q, charges/cibles utilisées privées ; contre-renseignement inline ; bonus final serveur | clandestine.browser couvre clandestin, pas le formulaire contre-renseignement | PARTIEL : voir §5 |
| DOUBLE_AGENT | Couverture personnelle et désinformation générées serveur sous nouvelles règles ; programmation privée, valeur masquée ; passif final | cover/disinformation.browser, I/J, versions historiques | COMPLET pour nouvelles règles testées ; risques historiques explicites |
| DIPLOMAT | Protection d'un joueur en préparation, charge/cible propres, effet serveur ; historique allié pour score final | diplomat.browser et historique persistant ; inconnus historiques bloquent explicitement scoring | COMPLET sur nouvelle partie ; compatibilité ancienne conditionnelle |
| INTEL_OFFICER | Remplacement de mission parmi options privées admissibles serveur ; validation renouvelée au commit ; bonus final | officer.browser, R, CAS/ACK perdu/reconnexion | COMPLET pour interaction |

Réparation : action du propriétaire d'une pile sabotée en PREPARATION avant ready, coût authoritative d'une pièce ; UI et réseau/Chrome D. Ce n'est pas une exclusivité du Saboteur. Son résultat ne doit pas renseigner le Saboteur sur la réussite de sa tentative.

## 5. Audit du contre-renseignement

`spyPrepareCounterIntel` vérifie PREPARATION, joueur non prêt, cible existante, rôle et charge. Soi-même est admissible dans le contrat actuel. Une charge est consommée immédiatement ; la protection vise le premier renseignement correspondant pendant la manche. beginRound efface l'état temporaire, pas la charge consommée.

L'ordre de résolution est JAMMER, protection Espion, couverture Agent Double, désinformation, vérité. Un blocage par JAMMER n'use donc pas cette protection ; un renseignement intercepté par l'Espion n'est pas livré. Le timeout de préparation ne programme pas ce pouvoir à la place du joueur.

Dans main.tsx, le contrôle dépend de availableActions et ready, présente les joueurs publics et appelle submitCommand. Mais cette commande rejoint le chemin d'envoi direct : pas de confirmation spécifique, pas de garde pending synchrone propre, pas d'enveloppe récupérable dédiée. Deux clics rapides peuvent créer deux intentions ; les contrôles moteur/CAS limitent les effets, ce qui ne remplace pas la protection UI.

Après consommation de la charge, l'action disparaît de availableActions. La vue ne restitue pas explicitement charge, cible et utilisation personnelle. Le draft local est perdu à la reconnexion ; ce n'est pas une restauration authoritative. Le contrat clandestin distinct ne peut pas servir à reconstituer cette décision.

**Recommandation 141.U :** projection privée minimale des faits existants (charge, utilisation, cible, disponibilité), puis confirmation/garde/récupération communes. Ne pas projeter spontanément `spyProtectionConsumed` : ce fait pourrait signaler une tentative secrète adverse et exige une analyse de visibilité indépendante. Aucun nouvel effet ni renseignement ne doit être inféré du carnet. Tests propriétaire/cible/tiers, absence de renseignement, blocage préalable, expiration et ACK perdu nécessaires.

## 6. Confidentialité et versions

| Surface | Garantie présente / preuve | Limite ou risque restant |
|---|---|---|
| Identités, ressources, missions | own individuel ; ressources adverses absentes ; identité réelle finale gardée par GAME_ENDED | Pas de nouvelle campagne multi-clients complète exécutée |
| Réserves Marché | Uniquement slots visibles, pas d'ordre futur | Ne jamais lire un catalogue local pour compléter une vue |
| Programmations | Champs propres par rôle ; carnet uniquement livré ; intention sabotage sans pile/état réparation | La projection minimale Espion reste à établir |
| gameVersion | P supprime le second incrément redondant ; S tentative avec/sans effet comparable | Tests appariés ciblés ne prouvent pas tous les croisements de pouvoirs |
| Messages / ACK | ServerMessage : vues, résultat, resync ; pas de diffusion publique du journal interne ; socket révoqué non destinataire privé | Auditer la séquence exacte dans campagne ; ne pas confondre nombre de bump et nombre de commits |
| Général | Restriction publique sans auteur ; Commandements propres privés | Une restriction publique autorisée n'est pas une fuite à masquer |
| Couverture et désinformation nouvelles | Valeur générée serveur, différente de vérité, masquée au programmeur selon version | Ne pas extrapoler ces garanties aux versions historiques |
| Sabotage militaire nouveau | Tentative valide consomme jeton/verrou même sans pile ; un CAS ; pas de résultat effectif au Saboteur | Cible voit ses propres piles, sans droit de révéler ce résultat au Saboteur |
| Historique privé | Résultats Marché persistés ; indisponible/partiel explicite ; tests legacy-powers | Ne pas reconstruire artificiellement des résultats anciens |

Versions conservées à la restauration :

- `ANT_MVP_1` : couverture et désinformation historiques manuelles.
- `ANT_MVP_1_SERVER_COVER` : couverture générée, désinformation adverse encore historique.
- `ANT_MVP_1_SERVER_IDENTITIES` : valeurs générées ; visibilité Général antérieure.
- `ANT_MVP_1_PUBLIC_GENERAL` : Ordre public sans auteur, ancien contrat sabotage militaire.
- `ANT_MVP_1_PRIVATE_SABOTAGE` : nouvelles parties, tentative de sabotage privée sans oracle d'éligibilité, héritant des protections précédentes.

L'oracle de désinformation **adverse** des deux premières versions et celui d'éligibilité du sabotage des quatre premières restent des risques historiques volontairement conservés par les arbitrages. La couverture personnelle manuelle ne doit pas être assimilée sans preuve à l'oracle adverse. Pas de migration ni conversion implicite proposée. La campagne de confidentialité doit utiliser explicitement la nouvelle version ; les tests historiques sont un volet distinct.

## 7. Robustesse réseau et timeouts

### Réseau

Le service vérifie la version et reconnaît le commandId accepté avant un nouveau traitement ; le candidat et ses transitions automatiques sont sauvegardés par CAS. Un candidat perdant n'est pas publié. Une seule connexion active est autorisée par joueur et partie ; fermeture tardive et événements d'une ancienne connexion ne doivent pas invalider la nouvelle. Une commande déjà engagée peut finir : la révocation ne promet pas son annulation.

La synchronisation client utilise partie/session/joueur et gameVersion. Les chemins récupérables conservent l'enveloppe en mémoire pour un rejeu explicite. Cette garantie n'est pas un stockage durable d'intentions après destruction complète de la page.

Les chemins **SPY_COUNTER_INTEL, SUBMIT_ACCUSATION, PASS_ACCUSATION, STRATEGIST_INTERVENE, STRATEGIST_PASS et SUBMIT_TRUTH** restent directs dans submitCommand. Accusation et Vérité ont des gardes locales et restaurent le verrou via la vue, mais pas l'enveloppe originale. Un ACK de refus perdu alors que le socket reste ouvert pourrait laisser la garde en attente : c'est un risque statique identifié, **pas un défaut nouvellement reproduit ici**. Le contrôle de resynchronisation n'est pas déclenché par ces pending spécifiques. Ne pas confondre protection moteur contre double effet et récupération UX complète.

### Délais

| Décision | Durée / fallback existant | Portée de la preuve |
|---|---|---|
| MISSION_DRAFT | 90 s ; sélection admissible automatique | Échéance persistée, tests 139.B/N |
| PREPARATION | 30 s ; passage des absents, aucun pouvoir inventé | Tests scheduler mémoire ; countdown React |
| MARKET | 20 s par tour ; composant admissible abordable selon règle, sinon passage | Prix authoritative y compris modificateurs ; tests timeout |
| MILITARY_PROGRAMMING | 30 s ; EXERCISE pour non-programmés | Pas de boost/pouvoir automatique supplémentaire |
| ACCUSATION_WINDOW | 25 s ; fallback accusation et passage Stratège indépendants, sans charge | Ne rejoue pas décision verrouillée |
| TRUTH_PHASE | 90 s ; fallback existant, puis finalisation si tous terminés | Pas de réponse secrète inventée |

Échéances absolues persistées, contrôle d'identité d'échéance/version, réconciliation CAS et arrêt propre sont couverts dans le banc mémoire. Reconnexion ne prolonge pas le délai. Les snapshots sans échéance ne reçoivent pas arbitrairement un décompte neuf. Seuls draft/préparation ont actuellement un deadline autorisé dans GameView.

**Trois garanties distinctes :** (A) scheduler explicitement activable et testé dans le banc InMemory ; (B) scheduler non raccordé à dev-server historique ; (C) propriété exclusive multiprocessus PostgreSQL absente. A ne valide ni B ni C. L'absence de joueur peut toujours bloquer une instance historique sans scheduler, indépendamment de la présence des boutons React.

## 8. Lacunes de tests et blocages

Les scripts Chrome existants couvrent des interactions ciblées : Marché/Mécanicien, sept actions militaires, réparation, pouvoirs Marché, Général, couverture/désinformation, missions et préparation, puis O à S. Le script stage utilise réellement neuf pages, mais pas neuf manches complètes. Les parcours de pouvoirs utilisent aussi des joueurs auxiliaires automatisés ; ils ne prouvent pas que leurs actions sont accessibles dans React.

La recherche dans les scripts `*.browser.mjs` ne trouve pas de parcours dédié à SPY_COUNTER_INTEL, SUBMIT_TRUTH ou STRATEGIST_INTERVENE. Les accusations passées par des auxiliaires ne sont pas une preuve de sélection/confirmation depuis le panneau. Pas de campagne Chrome complète jusqu'à GAME_ENDED trouvée. Les scénarios moteur/service de neuf manches et de fin complète ne remplacent pas cette preuve.

| Priorité | Blocage / manque | Nature | Suite recommandée |
|---|---|---|---|
| P0 pour certification | Aucune partie complète neuf clients/neuf manches prouvée dans Chrome | Preuve absente, pas anomalie moteur démontrée | Campagne finale après lots ci-dessous |
| P0 de protocole de campagne | Tous les types de rôles impossibles dans une seule partie légale | Exigence de test à préciser, pas règle à changer | Deux parties complémentaires |
| P0 déploiement uniquement | Scheduler historique absent, propriété multiprocessus non garantie | Infrastructure hors périmètre de cet audit | Maintenir NO-GO ; lot séparé autorisé ultérieurement |
| P1 | Contre-renseignement incomplet et non restaurable proprement | Interface/projection | 141.U |
| P1 | Chemins directs accusation/Stratège/Vérité non récupérables comme les nouveaux pouvoirs | Robustesse réseau et tests | Lots V/W séparés |
| P1 | Absence de Chrome sur accusation réelle, intervention et fin | Validation fonctionnelle | Scénarios représentatifs puis campagne |
| P1 MVP autonome | Pas de création/lobby/invitation dans React | Fonction absente | Cadrage ultérieur ; provisionnement opérateur admis pour banc |
| P1 compréhension | Restitution combat/accusation détaillée limitée aux projections actuelles | UX/projection à cadrer | Inventaire de visibilité, sans exposer Force cachée |
| P2 | Échéances non affichées hors deux phases autorisées | UX, pas transition locale manquante | Extension éventuelle sur arbitrage, pas urgence moteur |
| P2 | Couverture Chrome de toutes recettes/cartes, historique complet des piles | Preuve/ergonomie | Cas représentatifs et vérifications structurelles séparés |
| Résiduel documentaire | V1 autonome absent et anciennes formulations dépassées | Conformité non exhaustive | Fournir/localiser original ; ne pas modifier les règles par interprétation |

## 9. Campagne E2E proposée et critères d'acceptation

### Prérequis

1. Banc mémoire exclusivement, ports 3102/5174 libres avant lancement ; partie éphémère inédite, catalogue officiel opt-in, dernière version de règles vérifiée.
2. Chrome local et Playwright déjà disponibles ; neuf contextes isolés avec neuf sessions. Pas de second observateur authentifié comme le même joueur qui révoquerait sa page.
3. Deux compositions légales complémentaires couvrant les huit spéciaux et les Soldats ; trois joueurs de chaque armée. Seeds et scénarios consignés sans jetons dans captures/logs publics.
4. Serveur réel, restauration réelle de fixture isolée si nécessaire ; aucune GameView ou acceptation de commande injectée dans React. Les fixtures initiales peuvent préparer ressources/piles, mais ne remplacent pas les achats et interactions à démontrer.
5. Scheduler mémoire activé avec ses garde-fous et durées LOCKED. Pour les tests déterministes de temps, n'utiliser qu'une horloge de test serveur existante et autorisée ; aucune modification de durée ni réussite simulée. Exécuter les interactions de neuf pages en parallèle pour respecter les fenêtres.
6. Fermer les lacunes de récupération U/V/W pour prétendre couvrir ACK perdu sur toutes les décisions. Un test exploratoire nominal peut précéder ces corrections, avec exclusion explicite de cette certification.

### Parcours à enregistrer

- Connexion des neuf joueurs, identités privées et choix des missions réellement depuis React.
- Neuf manches commençant en PREPARATION : choix privés, pass, achats/constructions représentatifs, invendus et catégories ouvertes aux manches 3/5.
- Attaque, défense, exercice, trois types de renseignement et JAMMER ; pouvoirs actifs des rôles sur les deux parties ; réparation sans révélation au Saboteur.
- Accusations simple/combinée, passage, refus contrôlé, intervention réelle du Stratège et passage lorsque requis.
- Livraison carnet, protection/blocage, désinformation générée et absence de provenance de falsification.
- Reconnexion, ACK perdu avec rejeu exact, remplacement de socket, ancien onglet inactif et concurrence entre joueurs. Les perturbations transport ne doivent pas fabriquer un résultat de commande.
- Après manche 9 : pas de manche 10 ; huit Vérités sans révélation, neuvième puis GAME_ENDED ; classement serveur, égalités, scores et identités cohérents entre les pages et après reconnexion.
- Scénario d'absents distinct : délais réels/horloge contrôlée, aucune double charge, transition obsolète ou livraison répétée ; finalisation sans décision humaine manquante.

Critères : aucun deadlock, erreur JavaScript ou débordement majeur ; commandes réellement reçues serveur ; refus sans mutation ; ledger/CAS sans double effet ; comparaisons de vues/messages appariées pour les secrets ; règles de score vérifiées indépendamment ; neuf comptes ne voient jamais les ressources/programmations privées adverses. Captures desktop/mobile, traces expurgées et résultats exacts doivent être conservés. Ne pas prétendre mesurer l'absence de tout canal auxiliaire temporel par de simples comparaisons de payloads.

## 10. Ordre proposé des prochaines étapes

- **141.U : contre-renseignement Espion** — audit du contrat privé minimal, restauration, confirmation/pending/récupération ; Vitest, WebSocket et Chrome desktop/mobile. STOP si nouvelle visibilité du déclenchement requise.
- **141.V : accusations et intervention Stratège** — intégrer la récupération existante, tester refus/ACK perdu et véritables interactions Chrome sur attaques admissibles.
- **141.W : Vérité et fin** — récupération de soumission, huit/neuf réponses, fallback, égalités et reconnexion en Chrome.
- **141.X : campagne complète** — deux compositions complémentaires, neuf clients et neuf manches chacune, scénarios nominal et perturbé, verdict sur preuves réelles.

Ces lots sont des propositions, pas des travaux engagés. La restitution des résultats et le lobby autonome peuvent être découpés séparément après cadrage de leur nécessité pour le MVP supervisé ou autonome.

## 11. Verdicts et isolation

| Objet | Verdict | Motif |
|---|---|---|
| Moteur isolé sur parcours déjà testés | GO CONDITIONNEL | Couverture importante rapportée ; aucun nouveau test exécuté ici, pas preuve exhaustive de tous croisements |
| Lancement d'une campagne exploratoire supervisée | GO CONDITIONNEL | Possible sur nouvelles parties isolées, compositions légales, limites réseau explicites ; aucune certification anticipée |
| Acceptation exhaustive du MVP navigateur | NO-GO à ce stade | Contre-renseignement partiel, récupération hétérogène, Chrome accusations/fin et campagne complète manquants |
| Déploiement persistant multiprocessus | NO-GO | Pas de propriétaire exclusif du scheduler PostgreSQL ni validation distribuée de sessions/diffusion ; création SQL unique ne suffit pas |

Les garanties CAS et création `INSERT ON CONFLICT DO NOTHING` sont distinctes de la propriété du scheduler, de la diffusion interprocessus et d'une validation PostgreSQL réelle. Les tests SQL simulés ne sont pas présentés comme des tests sur une base indépendante réelle. Les anciens historiques inconnus, notamment Diplomate, peuvent bloquer explicitement le calcul final ; ne pas les considérer comme des historiques vides ni les migrer implicitement.

**Isolation 141.T :** aucune connexion PostgreSQL, aucun serveur lancé ou arrêté, aucune interaction avec MAIN/TEST ou leurs sauvegardes, aucune activation de scheduler, aucune dépendance installée. Aucun processus de test créé ; aucune occupation des ports 3102/5174 par cet audit. Leur disponibilité courante n'a pas été mesurée dynamiquement et n'est pas attestée. Seul ce rapport a été créé ; aucun code, test ou configuration modifié.

**STOP après 141.T. Attente de validation explicite avant 141.U.**
