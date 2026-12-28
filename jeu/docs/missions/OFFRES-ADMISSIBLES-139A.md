# Étape 139.A — Nouvelles offres privées de missions admissibles

## Bilan et portée

Lot **139.A implémenté**, vérification finale du 02/11/2026 : **755 tests Vitest réussis, 48 fichiers, aucun échec ; TypeScript sans émission réussi**. Parmi eux, **21 nouveaux tests** couvrent la génération, la sélection, la confidentialité et la compatibilité historique.

Chaque nouvelle offre contient au moins une paire légalement sélectionnable. Le joueur conserve son choix : aucune mission n'est automatiquement sélectionnée ou verrouillée par cette correction.

**139.B et 139.C non commencés.** Aucun timeout MISSION_DRAFT, aucune durée de draft, aucun fallback de sélection, aucune modification du cycle des sabotages ou du scheduler. Les trois arbitrages sont documentés, mais seul R3 fait l'objet de cet incrément.

## Sources et règles appliquées

Sources relues : [arbitrage 138](../market/ARBITRAGES-REGLES-138.md), [audit 137](../market/AUDIT-CLOTURE-MARCHE-MVP-137.md), [journal LOCKED](../decisions/DECISION-LOG.md), contrats M2.2, M2.4, M2.8, M3.4/M3.5, arbitrage 135.B et décisions P1–P6 qui lui succèdent, génération/sélection/projection actuelles et tests correspondants.

Le cahier V1 complet demeure non localisé dans le dépôt ; il n'est pas présenté comme relu. Les règles disponibles et la décision utilisateur explicite 138-R3 suffisent à cette adaptation ciblée, sans contradiction identifiée avec une règle LOCKED antérieure.

Décisions inscrites dans le journal, en conservant leur portée :

- **138-R1** : futur timeout de sélection = paire uniforme parmi les paires admissibles de l'offre privée. Implémentation différée à 139.B ; aucune durée n'est déduite.
- **138-R2** : sabotage carte actif tant que la carte est invendue, consommé au premier achat valide pendant la partie. Lot 139.C non réalisé ici ; aucun nouveau résultat terminal ni remboursement inventé.
- **138-R3** : toute nouvelle offre privée possède au moins une paire légalement sélectionnable. Seule adaptation implémentée.
- La récupération des anciennes offres impossibles **reste non arbitrée** et n'est pas réalisée.

Règles préservées : 21 définitions de missions, offre de trois normalement ou quatre pour l'Officier de renseignement, deux missions distinctes choisies dans l'offre propre, au maximum une collective, verrou après choix et passage de phase après les neuf verrouillages. Les récompenses, difficultés et autres règles ne changent pas.

## Audit préalable et point d'intégration

`dealMissionDrafts` mélange actuellement MISSIONS_V1 pour chaque joueur par le Fisher–Yates existant, puis prend le préfixe de trois/quatre définitions. Trois collectives sont présentes dans le catalogue ; le préfixe standard pouvait donc contenir uniquement ces trois collectives et n'offrir aucun choix légal.

La validation du choix était dans `selectMissionDraft`. Elle est maintenant partagée avec le générateur via les helpers internes de `mission-offers.ts` :

- `isDistinctMissionPair` : cardinalité de deux IDs distincts ;
- `missionPairError` : cardinalité, appartenance à l'offre, existence dans le catalogue, maximum d'une collective ;
- `admissibleMissionPairs` : énumération des paires utilisant ce même validateur ;
- `admissibleMissionOffer` : conservation du tirage initial ou génération bornée d'une offre valide.

`selectMissionDraft` conserve ses gardes de phase, joueur et verrou, ses erreurs existantes et sa mutation normale. Le générateur ne possède pas une deuxième règle de compatibilité divergente. Ces helpers ne constituent pas une nouvelle commande ou un nouveau contrat public exporté par l'index du package.

## Algorithme retenu

1. Exécuter le mélange Fisher–Yates existant du catalogue avec la source aléatoire injectée.
2. Examiner le préfixe normal de trois ou quatre missions.
3. S'il contient une paire admise par le validateur partagé, retourner **exactement ce préfixe**, dans le même ordre et sans consommation aléatoire supplémentaire.
4. Sinon, énumérer une fois les combinaisons non ordonnées de la taille requise dans le même catalogue ; ne conserver que celles possédant au moins une paire admissible.
5. Choisir uniformément une de ces offres admissibles, puis mélanger ses positions par Fisher–Yates pour ne pas privilégier un ordre de présentation.
6. Retourner uniquement l'offre retenue au chemin de persistance existant. Aucun choix de paire n'est effectué.

Il n'y a **aucune boucle de nouveaux tirages jusqu'à réussite**. Une source constante qui reproduirait éternellement un premier tirage impossible ne bloque pas le générateur.

Sur le catalogue actuel : 1 330 combinaisons de trois, dont une seule impossible ; 5 985 combinaisons de quatre, toutes possédant une paire admissible puisque seules trois missions sont collectives. L'énumération est bornée par la taille finie du catalogue et les tailles internes autorisées 3/4. La réparation actuelle concerne donc le rare préfixe des trois collectives ; l'offre de quatre n'est pas artificiellement réduite.

Si aucune offre admissible n'existe, ou si le catalogue fourni est insuffisant/non unique pour une offre, erreur explicite `NO_ADMISSIBLE_MISSION_OFFER`. Une valeur aléatoire de réparation non finie ou hors [0,1[ est refusée par `INVALID_MISSION_RANDOM_SOURCE`. Aucun message ne contient les tentatives ou des données secrètes.

Les transformations restent pures : le catalogue, le tableau mélangé fourni et l'état d'entrée ne sont pas modifiés. `dealMissionDrafts` ne produit son nouvel état qu'après la génération des offres ; il n'écrit aucun état intermédiaire.

## Équité et préservation des probabilités

Le préfixe initial admissible reste inchangé. Pour le préfixe impossible, la réparation choisit parmi **toutes** les offres admissibles, pas uniquement celles comportant deux missions personnelles ou des missions réputées faciles.

Sous l'hypothèse habituelle d'une source de hasard uniforme, les préfixes ordonnés du mélange initial sont équiprobables. Chaque combinaison d'une taille donnée possède le même nombre d'ordres. Choisir uniformément une combinaison admissible puis son ordre donne donc une offre ordonnée uniforme parmi les offres valides.

Le mélange entre « tirage initial conservé si valide » et « réparation uniforme après invalidité » conserve cette même distribution conditionnelle sur les offres admissibles. Les probabilités d'un tirage invalide deviennent nécessairement nulles conformément à R3 ; les probabilités relatives des offres admissibles ne sont pas intentionnellement favorisées.

Cette justification ne transforme pas Math.random ou une PRNG de test en générateur cryptographique. Les tests contrôlent les intervalles de sélection et les permutations, pas une prétendue preuve statistique à partir de quelques tirages.

## Gestion du hasard, des seeds et de la persistance

La signature publique `dealMissionDrafts(game, random)` reste inchangée ; la source injectée par l'appelant est réutilisée. Même état initial et même séquence aléatoire donnent les mêmes offres. Une offre initiale valide consomme exactement le même nombre de tirages qu'avant la correction ; une réparation consomme un choix de combinaison et le mélange des trois/quatre positions, sans retries.

Le moteur ne crée ni seed globale ni horloge. La seed du stock Marché reste distincte et n'est pas détournée pour les missions. Les tests utilisent une PRNG déterministe locale contrôlée ; les lanceurs conservent leur mécanisme de hasard existant.

L'offre finale reste persistée dans `players[id].private.missionDraft.offeredMissionIds`, avec `selectedMissionIds:[]` et `locked:false`. Aucun champ de snapshot, colonne SQL, migration, événement ou métadonnée de génération supplémentaire. L'offre retenue et le code déterministe permettent d'inspecter la décision finale ; aucun journal complet de tentatives rejetées n'est revendiqué. Le raccordement de l'audit SQL identifié en 137 reste hors périmètre.

## Tests ajoutés et résultats

Fichier `packages/game-core/src/mission-offers139.test.ts`, **21 tests** :

- préfixe ordinaire conservé octet pour octet au niveau des IDs, sans appel supplémentaire au hasard ;
- trois collectives détectées, offre remplacée par une offre valide et entrée non mutée ;
- paire unique et plusieurs paires admises par le même validateur ;
- égalité des intervalles de choix pour les 19 combinaisons valides d'un petit catalogue technique, avec référence indépendante ;
- six ordres possibles d'une combinaison de trois effectivement accessibles ;
- source constante : réparation bornée, trois appels au hasard ;
- catalogue sans offre admissible ou insuffisant : erreur explicite, aucun retry ;
- valeurs de RNG invalides refusées ;
- erreurs de sélection conservées : doublons, hors offre, collectives, définition inconnue ;
- préfixe des trois collectives forcé dans le véritable `dealMissionDrafts`, sélection toujours libre ensuite ;
- reproductibilité et variation des offres à seeds contrôlées ;
- offre de quatre de l'Officier conservée et admissible ;
- **2 048 générations de neuf joueurs, 18 432 offres vérifiées** : taille, unicité, présence d'une paire valide, aucune sélection/verrou automatique ;
- **1 330 combinaisons de trois exhaustivement vérifiées**, y compris le préfixe impossible ;
- projections privées : champs publics stricts, absence d'offres adverses ou métadonnées de génération ;
- lecture/restauration mémoire d'une offre historique impossible, sans régénération et sans mutation lors des refus de sélection ;
- règles de choix et transition vers ROUND_START inchangées après neuf sélections normales.

Précision sur le cas « exactement une paire admissible » : avec trois IDs distincts connus et seulement la restriction actuelle des collectives, une offre valide possède au moins deux paires ; avec quatre, au moins trois. Le test de paire unique utilise donc une **offre technique/historique de deux IDs**, sur le validateur partagé. Le générateur de production reste strictement à trois/quatre et ce test ne crée pas une nouvelle règle d'offre à deux.

| Vérification exécutée | Résultat |
|---|---|
| Passage ciblé initial : génération/sélection + index moteur + confidentialité serveur | **67 réussites**, avant le dernier contrôle explicite Officier |
| Nouveau fichier dans la suite finale | **21 réussites** |
| Première suite complète | 754 réussites, avant ajout du test Officier |
| Suite complète finale `pnpm.cmd exec vitest run --maxWorkers 2` | **755 réussites, 48 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` final | **Réussi** |

Les tests préexistants de deadline, sabotages, historique privé, restauration, créations concurrentes et neuf manches restent réussis. La génération ne dépend pas du transport ; aucun nouveau scénario réseau n'est nécessaire pour cette correction pure. La suite complète exécute néanmoins ses tests réseau mémoire isolés préexistants, sans PostgreSQL partagé. Aucun navigateur ni parcours React supplémentaire revendiqué.

## Confidentialité

Les nouvelles offres restent dans les conteneurs privés existants. `projectGameView` n'est pas modifié. Aucune offre adverse, seed, tentative rejetée ou compteur interne de génération n'est exposé. Les tests contrôlent les clés des joueurs publics, les offres propres réellement projetées et l'absence de métadonnées ajoutées.

Une réparation d'offre ne choisit pas de missions au nom du joueur et ne publie pas le fait qu'une tentative a été rejetée. Les choix restent privés jusqu'aux phases déjà autorisées par les règles existantes.

## Compatibilité historique

`restoreOrCreateLocalTestGame` et les repositories ne sont pas modifiés. Charger un snapshot existant ne rappelle pas `dealMissionDrafts`, ne retire pas de mission et ne change pas l'offre. La phase MISSION_DRAFT refuse également un nouvel appel au distributeur prévu pour SECRET_BRIEFING.

Le test restaure une copie JSON fictive avec les trois collectives, vérifie la même offre au travers du service et confirme que les trois paires restent refusées selon la règle existante, sans mutation. Ce blocage historique est volontairement **non réparé**, conformément à la décision utilisateur. Aucune procédure administrative nouvelle n'est inventée.

La correction ne remplace ni le catalogue Marché ni son ordre, ne modifie aucun snapshot de partie en cours et ne rajoute pas d'échéance implicite.

## Fichiers créés et modifiés

Créés :

- `packages/game-core/src/mission-offers.ts` : validateur partagé et générateur interne borné.
- `packages/game-core/src/mission-offers139.test.ts` : 21 tests locaux et mémoire isolée.
- Ce rapport.

Modifiés :

- `packages/game-core/src/index.ts` : contrôle du préfixe tiré et recours au validateur partagé ; signatures et mutations existantes conservées.
- `docs/decisions/DECISION-LOG.md` : R1/R2/R3 consignées avec portée 139.A et reports explicites de B/C.

Aucun fichier React, protocole public, serveur de production, scheduler, persistance, catalogue Marché, configuration ou dépendance modifié.

## Risques résiduels et isolation

- Anciennes offres impossibles toujours bloquantes : récupération non arbitrée, aucun traitement silencieux.
- MISSION_DRAFT reste sans timeout dans ce lot. R1 attend 139.B et les paramètres/contrats nécessaires ; aucune durée n'est supposée.
- R2 est consignée mais 139.C n'est pas entrepris. Aucun nouvel effet, remboursement ou résultat de fin de partie ajouté.
- Une modification future des contraintes de sélection doit passer par le validateur partagé et ses tests, pas par une deuxième logique de génération.
- L'énumération est adaptée au catalogue actuel de 21 et aux tailles 3/4. Une croissance importante du catalogue demanderait une nouvelle évaluation de coût ; pas de garantie de performance pour des catalogues arbitrairement grands.
- Aucun original V1 autonome retrouvé ; aucune certification supplémentaire de ce document absent revendiquée.

**Aucun accès PostgreSQL partagé, aucune migration, aucune partie réelle lue ou modifiée, aucun redémarrage MAIN/TEST, aucune installation, aucun scheduler historique activé.** Les états et stockages de tests sont fictifs et isolés.

Contrôle final : MAIN 3000/PID **7336**, TEST 3001/PID **5860** et client 5173/PID **18360** toujours en écoute avec les mêmes PID. Ports **3102/5174 libres**. Inspection filtrée des PID : aucun processus Node correspondant à Vitest, Playwright ou aux lanceurs de test isolés restant. Aucune ligne de commande ou session sensible affichée.

**Arrêt après 139.A. Validation explicite attendue avant 139.B ou 139.C.**
