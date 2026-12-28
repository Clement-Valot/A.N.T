# Étape 119 — Validation isolée du Marché officiel

## Environnement observé, sans lecture des sauvegardes

- `netstat` : écoute locale 3000/PID 7336, 3001/PID 5860, 5173/PID 18360. Aucun arrêt, redémarrage ni connexion applicative.
- Le lanceur local utilise par défaut `ANT_GAME_ID=ant-local-m3`, `ANT_PORT=3000`. Le couple TEST 3001 / `ant-dev-m4` est celui fourni dans le contexte ; l'identifiant réellement chargé par les processus n'est pas revérifié, car aucune sauvegarde ni session active n'est consultée.
- Les variables de création sont `ANT_GAME_ID`, `ANT_PORT`, `ANT_MARKET_CATALOGUE`. Catalogue historique par défaut, officiel seulement sur demande explicite lors d'une création. Graine officielle générée côté lanceur, sans paramètre de session joueur.
- Le lanceur configure PostgreSQL local, port 5432, base `ant_db` et lit `PGPASSWORD`. `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` ne remplacent pas ces paramètres codés dans ce lanceur.
- Les huit variables ci-dessus sont absentes de l'environnement de commande d'audit. Cela ne décrit **pas** l'environnement des processus actifs, qui n'a pas été extrait. Aucune valeur sensible affichée.
- Persistance : snapshots JSONB, création insert-only sur clé primaire `game_id`, écritures de commandes par compare-and-swap. Aucun de ces chemins n'a été exécuté contre une base réelle.
- Aucun PostgreSQL explicitement dédié aux tests n'a été identifié dans les fichiers de configuration examinés. Aucune découverte par connexion ou tentative d'utilisation du PostgreSQL partagé.

## Isolation démontrée du scénario

`official-market-integration.test.ts` ne charge ni `pg`, ni le lanceur, ni les variables d'environnement. Il ne démarre aucun serveur et n'ouvre aucune connexion réseau. Chaque test crée sa propre Map de snapshots sérialisés. Les seuls identifiants acceptés commencent par `isolated-step119-` ; toute autre requête est refusée par l'exécuteur simulé.

Le véritable `PostgresGameRepository` utilise cet exécuteur SQL indépendant : lectures clonées, insertion exclusive et compare-and-swap simulés. Le véritable service authoritative, les commandes du protocole et l'orchestrateur sont utilisés. Aucun deuxième stockage de production ni nouveau contrat n'est introduit.

## Parcours réellement exécutés

Trois ordres de stock reproductibles permettent à chacune des trois armées de trouver un composant et une arme simple correspondants. Les identités et offres de missions utilisent une source contrôlée uniquement pendant la création fictive. Aucun prix, PM, recette, revenu, ingrédient ou état de phase n'est modifié manuellement dans le scénario.

Pour chacun des trois parcours :

1. Création officielle explicite à neuf joueurs ; 117 instances et une seule insertion.
2. Choix de deux missions légales par joueur, puis PREPARATION de manche 1.
3. PASS_PREPARATION pour les neuf joueurs ; visibilité 7 composants/6 armes.
4. Achat d'un composant aligné via PURCHASE_MARKET : coût personnalisé exact, PM et remplacement par la tête de réserve.
5. PASS_MARKET, EXERCISE, PASS_ACCUSATION et STRATEGIST_PASS si requis ; l'orchestrateur atteint la préparation suivante.
6. Manche 2 : construction d'une arme officielle avec la pile réellement achetée en manche 1. Vérification du débit, des ingrédients fusionnés, du maintien des PM et du bonus d'alignement de 2.
7. Même progression jusqu'à la manche 5 : trois armes lourdes accessibles à partir de 3, un arsenal interdit à partir de 5 ; aucune ouverture prématurée.
8. À chaque cycle, destruction/recréation des adaptateurs de service et restauration du snapshot, même avec une configuration historique demandée : aucun changement, aucune nouvelle graine ni insertion.

Les emplacements invendus restent identiques, seules les nouvelles rangées puis les emplacements achetés prélèvent la réserve. Après chaque cycle, les 117 instances se trouvent exactement une fois dans la réserve, les emplacements ou les historiques de piles. Les cartes achetées ne reviennent jamais au Marché.

Pour les neuf projections : pas de réserve, graine, définitions complètes, identité privée adverse ou pile adverse ; seule la pile du destinataire est projetée. Les suites antérieures de confidentialité restent également exécutées. Le scénario s'arrête en manche 5 après le passage du Marché : il ne prétend pas couvrir neuf manches ni un parcours navigateur.

## Création concurrente

Un quatrième test force deux lectures d'absence simultanées par des connexions SQL simulées distinctes vers le même stockage de test. Une création officielle et une historique se disputent le même identifiant : une seule réussit ; l'autre reçoit GAME_CREATION_CONFLICT. Le snapshot est exactement celui du gagnant.

Les douze tests de création de l'étape 118 sont conservés. **Aucune validation PostgreSQL réelle ou multi-processus n'est revendiquée.** Si une base explicitement dédiée aux tests devient disponible, une validation avec deux processus et connexions indépendants pourra être proposée, avec autorisation distincte ; la base partagée MAIN/TEST ne convient pas.

## Audit React en lecture seule

| Élément | État observé et manque |
|---|---|
| Affichage Marché | MarketPanel limité à MARKET ; joueur actif et tour personnel affichés. Catégories, familles, noms historiques, prix personnalisés, PM, emplacements vides et rangées verrouillées présents. Grille responsive existante. |
| Recettes | Absentes de MarketCardView ; aucune recette affichée. Il faut décider comment projeter les recettes structurées autorisées, y compris alternatives et familles, avant de concevoir une sélection fiable. Ne pas charger les réserves privées pour contourner le manque. |
| Ressources | Les soldes coins/energy ne sont pas dans OwnPrivateView et ne sont pas affichés. Une interface ne peut pas prévalider un budget à partir des seules données projetées actuelles. |
| Achat | PURCHASE_MARKET existe dans le protocole et le dispatcher, mais aucun bouton ni flux d'achat dans React. Le panneau annonce explicitement que les achats viendront dans un prochain incrément. |
| Construction | Aucun sélecteur de piles actives, aucune présentation des ingrédients distincts ou des alternatives, aucun récapitulatif des piles consommées/fusionnées et des PM conservés. OwnStackView existe, mais n'est pas exploité par le panneau Marché. |
| Mécanicien | Le paramètre optionnel mechanicBypassRequirementIndex existe dans la commande, mais aucun contrôle de sélection ni état de charges projeté pour cette action. Le prix personnalisé des composants est déjà calculé par le moteur. |
| Attente/doubles clics | PASS_MARKET dispose de MarketPassGuard, d'un état pending, d'un bouton désactivé et d'une resynchronisation par gameVersion. Pas de garde spécifique pour achat/construction, ni verrou commun achat/passage. |
| Refus | main.tsx affiche les erreurs serveur génériques et traite les vues reçues. Il manque un retour contextualisé pour recette, piles, budget, tour et version périmée lors d'un achat, ainsi que la réconciliation d'un envoi d'achat incertain. |
| Après achat/reconnexion | Synchronisation de GameView existante ; il reste à afficher la pile construite et les nouveaux emplacements, restaurer l'état authoritative et réinitialiser les sélections temporaires devenues invalides. |
| Historique/officiel | Même GameView et même panneau : noms, familles, prix et PM proviennent des définitions chargées, sans branche locale ni détection de mode. Il n'est pas nécessaire de recalculer les caractéristiques dans React. Le mode historique par défaut du lanceur a un stock vide ; les fixtures restent des données techniques distinctes. |

Ces manques sont un audit, pas une autorisation de modifier le protocole, React ou les règles. Aucun changement de production n'est effectué à cette étape.

## Périmètre de certification

Validation automatisée de l'intégration moteur/service/orchestrateur/adaptateur SQL avec stockage simulé. Aucun test navigateur, WebSocket réel ou PostgreSQL réel. Aucun accès aux sauvegardes MAIN/TEST ; aucune partie réelle créée ; aucun serveur modifié. Le catalogue officiel reste désactivé par défaut.

Résultats : 16 tests ciblés réussis (4 nouveaux et 12 de création), 434 tests réussis dans 28 fichiers sur la suite complète, TypeScript sans émission réussi. Aucun échec. Contrôle final des écoutes : PID inchangés sur 3000 (7336), 3001 (5860) et 5173 (18360).
