# Étape 117 — Raccordement local contrôlé

## Audit et point d'extension

| Chemin existant | Conclusion |
|---|---|
| `scripts/dev-server.ts` | Charge le dépôt par `ANT_GAME_ID` avant toute création ; création uniquement si absent. Aucune sélection de catalogue existante. |
| `createGame`, `addPlayer`, `startGame`, `dealMissionDrafts` | Création puis identités et missions ; comportement historique : stock vide. |
| `GameState.cards`, `market.rows` | Contiennent déjà définitions, instances, réserves ordonnées et emplacements ; suffisent à conserver le catalogue pour toute la partie. Aucun champ de mode ajouté. |
| `prepareOfficialMarketStock`, `shuffleOfficialMarketDecks` | Installation avant démarrage, 117 instances canoniques, mélange distinct par catégorie ; refus de réinstallation. |
| `beginRound`, `enterMarket`, `purchaseMarketCard` | Ouvertures 7/6 puis +3 à la manche 3 et +1 à la manche 5 ; conservation des invendus et remplacement du seul emplacement acheté. Aucun changement. |
| `advanceRoundEnd`, orchestrateur | Réutilisent le stock existant, sans recréer de paquet entre manches. Aucun changement. |
| `PostgresGameRepository.get`, `state_json` | Restauration directe du snapshot ; aucun nouveau mélange ni enrichissement. Aucun changement du schéma ou de l'adaptateur. |
| `projectGameView` | Définitions visibles résolues depuis les instances, coûts personnalisés, PM et familles ; réserve et autres piles privées absentes. Aucun changement. |

## Sélection interne

Le lanceur local accepte désormais `ANT_MARKET_CATALOGUE=official` pour une **nouvelle** partie explicitement désignée par `ANT_GAME_ID`. Une valeur absente ou `historical` conserve le comportement historique ; une valeur inconnue est refusée lors d'une création. Aucun sélecteur React, route HTTP ou commande joueur n'est ajouté.

`local-test-game.ts` est une fabrique interne, non réexportée par l'API serveur. Elle produit immédiatement une partie en MISSION_DRAFT ; elle ne reçoit aucun GameState à convertir. Le choix est représenté par le contenu du snapshot, sans deuxième registre ni champ persistant.

`restoreOrCreateLocalTestGame` retourne un snapshot existant tel quel, sans appel au fournisseur de graine et sans appliquer la configuration demandée. Le lanceur ne sauvegarde que si `created` est vrai. Un redémarrage avec un autre paramètre ne convertit donc pas une partie existante. Les fonctions d'installation existantes refusent aussi une installation en cours de partie ; aucune commande de changement de catalogue n'est exposée.

Pour une création officielle seulement, le lanceur fournit quatre octets issus de `node:crypto.randomBytes`. La fonction pure reçoit la graine numérique explicite ; les tests contrôlent cette valeur. Aucun paramètre de graine joueur n'est introduit. La graine n'est ni enregistrée ni journalisée ; l'ordre résultant reste dans les réserves du snapshot. La confidentialité est garantie par les projections existantes, pas par une propriété cryptographique de Mulberry32.

L'activation future nécessite un identifiant **nouveau et isolé**, le flag explicite et un lancement manuel autorisé. Aucune commande de démarrage n'a été exécutée dans cet incrément. Les paramètres de connexion PostgreSQL et les sorties de session du lanceur ne sont pas modifiés.

## Compatibilité et validation

- IDs physiques `definitionId#numéro` compatibles avec `installCardCatalog` ; 87 définitions conservées, 117 exemplaires, aucune instance des 24 définitions à zéro.
- Recettes inchangées : résolution par le moteur existant, y compris alternatives, UNIVERSAL, familles liées et piles distinctes (suites des étapes 113/114 conservées).
- Test de raccordement : achat réel d'un composant AIR puis construction du Chasseur Intercepteur via `AuthoritativeGameService` ; coût officiel de l'arme 1, PM ajoutés 2, pile fusionnée à 3 PM, bonus d'alignement AIR égal à 2. Aucun ingrédient ni caractéristique inventé ; seuls les états fictifs de phase et d'identité servent à isoler le scénario.
- Tests des six manches représentatives (1/2/3/4/5/9), coûts personnalisés et confidentialité pour neuf joueurs, maintien des invendus, remplacement, non-retour des cartes, restauration après achat et ouverture de manche.
- Les suites historiques restent exécutées sans remplacement de fixtures.

## Limites

Validation automatisée sur états fictifs uniquement : pas de navigateur, pas de processus serveur lancé, pas de connexion PostgreSQL. Les accès administratifs directs au GameState ne constituent pas une API joueur. La limite historique `get` puis `put` identifiée à l'étape 117 est corrigée à l'étape 118 : le lanceur utilise désormais une insertion atomique sans mise à jour en cas de conflit. Voir [l'audit de création](CREATION-PARTIES-SECURISEE.md). Aucun changement de schéma n'est nécessaire.

Aucun changement du moteur, du protocole, de React, du catalogue ou des données persistées existantes ; aucune migration ni interaction avec MAIN/TEST.
