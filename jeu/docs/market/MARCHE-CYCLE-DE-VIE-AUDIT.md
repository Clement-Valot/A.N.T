# Étape 115 — cycle de vie du Marché officiel, hors activation

## Périmètre

Préparation pure et additive. Aucune activation dans MAIN/TEST, aucun appel ajouté au lanceur, aucune modification des contrats publics, des schémas persistés, du catalogue, de React ou de PostgreSQL. Les fonctions internes sont importées explicitement depuis `packages/game-core/src/official-market-stock.ts` ; elles ne sont pas réexportées par l'index public du moteur.

## Audit du système existant

| Fonction / type | Responsabilité observée | Source |
|---|---|---|
| `CardDefinition`, `Recipe` | Caractéristiques et prérequis d'une définition ; sans quantité ni propriétaire | game-data/src/index.ts |
| `buildMvp9MarketDeck` | 117 instances physiques, listes par catégorie, ordre déterministe de référence ; aucun mélange | game-data/src/market-catalogue.ts |
| `CardInstance`, `CardRuntimeState` | Références physiques et définitions dans `GameState.cards` | game-core/src/index.ts |
| `MarketState`, `MarketRow`, `MarketSlot` | Réserve `deck` distincte des emplacements `slots`, verrouillage de rangée | game-core/src/index.ts |
| `installCardCatalog` | Installation seulement en LOBBY/SECRET_BRIEFING ; copie des tableaux et création des instances | game-core/src/index.ts |
| `fillRow` | Remplit uniquement les trous depuis le début de la réserve ; conserve les autres emplacements | game-core/src/index.ts |
| `beginRound`, `enterMarket` | Appliquent la forme visible de la manche et `fillRow` ; pas de suppression globale des invendus | game-core/src/index.ts |
| `purchaseMarketCard` | Validation, débit, construction, fusion et PM ; l'exemplaire acheté quitte son emplacement et un remplacement est pris immédiatement dans la réserve | game-core/src/index.ts |
| `cards.instances` après achat | L'instance demeure dans le registre ; elle n'est plus dans la réserve ni les emplacements, et le moteur la conserve dans la pile construite | game-core/src/index.ts |
| `projectGameView` | Expose les cartes des emplacements, jamais le `deck` ; les piles du joueur sont dans `ownStacks` | game-core/src/index.ts |
| Dépôt serveur / CAS | Sauvegarde atomique du GameState ; l'ajout d'un second registre persistant n'est pas nécessaire | server/src/index.ts et persistence.ts, lecture de code seulement |

Le réapprovisionnement utilise `shift()` ; une réserve épuisée laisse un emplacement vide. Aucun recyclage ou mélange du Marché n'existe dans ce chemin. Les achats/constructions et les fusions restent exclusivement ceux du moteur existant.

## Règles trouvées et limites des références

- [M2.3](../technical/M2.3-market-craft.md) décrit explicitement l'ouverture progressive des rangées, le remplissage à l'ouverture et le remplacement immédiat après achat.
- Les [décisions LOCKED](../decisions/DECISION-LOG.md) fixent les quantités 63/27/18/9 et les 87 définitions, indépendamment des emplacements.
- Les sources examinées ne définissent pas explicitement le mélange initial, une purge/remise en jeu des invendus entre manches, ni un recyclage lorsque la réserve est épuisée. Le [mapping](CATALOGUE-MAPPING.md) laisse également l'ordre/mélange à définir.
- La conservation actuelle des invendus est un comportement du code, pas une nouvelle décision LOCKED ajoutée à l'étape 115. Les tests la caractérisent sans modifier le comportement historique.

### Arbitrages historiques de l'étape 115 — résolus à l'étape 116

Avant activation, préciser : ordre/mélange initial et source d'aléa éventuelle ; maintien ou renouvellement des invendus ; moment exact d'un renouvellement éventuel ; destination des invendus retirés ; éventuel recyclage. Aucun de ces comportements n'est créé ici. Une activation future devra aussi choisir le moment de préparation des rangées par rapport à la préparation des pouvoirs ; le code existant les remplit dans `beginRound`, puis vérifie les trous dans `enterMarket`.

Les trois décisions LOCKED de l'étape 116 remplacent cette attente : mélange initial par catégorie, maintien des invendus, aucun retrait hors achat et aucune réintégration. Aucun renouvellement ni recyclage n'est donc à développer. Le comportement existant de remplissage conserve ces invariants et reste inchangé.

## Complément étape 116 — mélange interne sans activation

`shuffleOfficialMarketDecks(seed)` reçoit une graine entière explicite sur 32 bits non signés (0 inclus). Un générateur Mulberry32 alimente un Fisher-Yates par catégorie, dans l'ordre fixe COMPONENT, WEAPON, HEAVY_WEAPON, FORBIDDEN_ARSENAL. Un tirage avec rejet évite le biais de réduction modulo de chaque indice. Aucun appel à `Math.random`, aucune mutation du catalogue, aucune distribution aux joueurs.

Le résultat peut être transmis explicitement à `prepareOfficialMarketStock`. Aucun branchement au lanceur, au serveur, à l'index public ou aux parties n'est ajouté. L'activation future devra fournir une graine initiale côté serveur ; ce générateur n'est pas cryptographique et la graine ainsi que les réserves ne doivent pas être projetées aux joueurs.

L'ordre est conservé dans `market.rows[].deck`, les cartes visibles dans `slots`, et les cartes achetées dans les piles existantes. La restauration utilise le snapshot, sans rejouer le mélange et sans réinstaller le catalogue. Il n'est pas nécessaire d'ajouter une graine au schéma persistant. Le mécanisme de sauvegarde reste inchangé.

Les tests supplémentaires vérifient les graines identiques/différentes et leurs bornes, la permutation exacte des quatre catégories, l'absence d'aléa implicite, le maintien intégral des rangées pleines, les ouvertures 3/5, et la poursuite identique après achat, sérialisation et changement de manche. Le test d'épuisement et les fixtures historiques restent conservés. Le contrôle d'inventaire constate les retraits ; il n'est pas un validateur d'historique permettant de prouver l'origine d'une modification arbitraire du snapshot. Les transitions authoritative existantes restent les seules opérations d'achat/retrait utilisées.

## Utilitaires indépendants des politiques

- `prepareOfficialMarketStock(game, orderedDecks)` : exige un ordre explicite, permutation exacte des 117 instances par catégorie ; refuse une installation répétée, puis délègue à `installCardCatalog`. Aucun ordre implicite de pioche ni mélange.
- `officialMarketCapacity(round)` : réutilise `MARKET_SLOTS_BY_ROUND` pour les manches 1–9 ; refuse une manche 10.
- `inspectOfficialMarketStock(game)` : vérifie les instances, caractéristiques canoniques, rangées, positions et absence de doublons. Renvoie, par catégorie, les IDs en réserve, visibles et retirés du Marché, les emplacements vides et les états d'épuisement.

« Retiré » désigne le complément des réserves et emplacements dans les 117 références physiques. Il ne révèle ni propriétaire, ni pile, ni identité ; l'utilitaire ne lit jamais `players`. Ce calcul n'est pas un second registre de ventes et ne permet pas de reconstruire la propriété d'une sauvegarde arbitrairement altérée. La cohérence avec les piles reste sous la responsabilité des opérations authoritative existantes ; aucun outil d'édition/import de sauvegardes n'est ajouté.

Les fonctions ne réintroduisent aucun ID retiré : l'installation répétée est refusée et les transitions/achats utilisent les réserves restantes du moteur, jamais un nouveau paquet généré pour remplacer une réserve épuisée. Les contrôles ne sont pas installés dans les chemins actifs.

## Validation isolée

Les tests utilisent uniquement des GameState fictifs, un ordre de paquet explicitement fourni et les fonctions existantes d'achat/remplissage. Ils couvrent 117 IDs, quantités, définitions à zéro, ouverture des catégories, transitions 2→3 et 4→5, retrait, double tentative, épuisement et sérialisation/restauration. Le scénario de neuf cycles isole le stock : il fournit un budget de test pour épuiser les 63 composants ; il ne prétend pas simuler l'économie ni une partie entière.

La frontière 9→fin est testée avec `advanceRoundEnd` vers TRUTH_PHASE, sans manche 10 ni reconstitution du stock. Les tests historiques du moteur et la suite complète vérifient les comportements préexistants. Aucun navigateur, serveur actif ou base de données n'est utilisé.
