# Étape 118 — Création locale atomique

## Audit

| Opération | Chemin et garantie |
|---|---|
| Création avant correction | `dev-server.ts` : `get` puis `put`. Deux appels peuvent lire une absence et préparer des états différents. `put` réalise un UPSERT avec `DO UPDATE`, donc le second écrase le premier, y compris catalogue, ordre et identités. Risque dans un processus comme entre processus. |
| Unicité existante | `schema.sql` et `db-schema.ts` déclarent `ant_game_snapshot.game_id` comme clé primaire. Aucune migration nécessaire ; la garantie suppose que le stockage déployé respecte ce schéma. |
| Restauration | Lecture par identifiant puis retour du snapshot existant, sans écriture ni génération de graine. Aucun changement de catalogue. |
| Reconnexion | `AuthoritativeGameService.reconnect` charge l'état et produit une projection individuelle. Aucune création, installation de stock ou écriture de snapshot. |
| Commandes et timeouts | Écritures par compare-and-swap sur la version existante ; aucune modification à cette étape. |
| `GameRepository.put` | Méthode historique conservée sans changement de contrat, notamment pour les fixtures. N'est plus utilisée par le lanceur pour créer une partie. Ce n'est pas une API de création sûre. |

Les identifiants sont ceux du GameState et de la clé primaire : aucune normalisation nouvelle ni conversion d'identifiant n'est introduite. Un snapshot dont l'identifiant ne correspond pas à celui demandé reste refusé (`GAME_ID_MISMATCH`).

## Protection

Le module interne `local-game-creation.ts`, non réexporté par l'API serveur, ajoute deux opérations :

- `insertLocalGame` : une seule instruction paramétrée `INSERT ... ON CONFLICT(game_id) DO NOTHING`. Aucun UPDATE ni nouvelle tentative d'écrasement. `rowCount === 1` signifie création réussie ; sinon erreur `GAME_CREATION_CONFLICT`.
- `loadOrCreateLocalGame` : lecture puis restauration inchangée si la partie existe ; sinon préparation locale du candidat et tentative d'insertion atomique. Ne retourne jamais un candidat dont la sauvegarde a échoué. Le perdant d'une course échoue explicitement, sans continuer avec son état ni créer des sessions.

PostgreSQL arbitre la clé primaire indépendamment du nombre de processus ou de connexions, sans verrou en mémoire. Une seule instruction évite tout état partiellement inséré. Un échec SQL est propagé sans réessai automatique. Si la connexion se perd après un commit, le résultat peut être indéterminé pour l'appelant : une relance restaure l'état stocké, sans le remplacer.

Le lanceur conserve le mode historique par défaut. La configuration officielle et le fournisseur de graine sont consultés uniquement pour un nouvel état ; une restauration ne les applique pas. Aucun changement du moteur, des cartes, des vues ou de l'ordre du Marché. Aucun contrat public, schéma persistant, méthode de GameRepository ou mécanisme CAS modifié.

## Tests et limites

Les tests utilisent exclusivement une table fictive en mémoire et de véritables objets `PostgresGameRepository` raccordés à des exécuteurs SQL simulés. Les lectures concurrentes sont synchronisées pour forcer deux absences simultanées. Les insertions sont vérifiées comme insert-only ; les exécuteurs distincts partagent un arbitre d'unicité simulé.

Couverture : création unique ; conflit explicite sur identifiant existant ; deux créations simultanées du même identifiant avec catalogues opposés ; créations d'identifiants différents ; restauration historique/officielle en manche 3 avec conservation de toutes les données et de l'ordre ; défaut historique ; refus déterministes répétés ; erreur de stockage ; identifiant incohérent ; reconnexion sans écriture ; isolation des autres états fictifs. Les tests de raccordement du lanceur vérifient aussi l'absence de `repository.put` dans ce chemin.

Aucun test multi-processus sur un véritable PostgreSQL n'a été réalisé : aucune base isolée de test n'a été utilisée et l'accès aux bases actives est exclu. Le comportement SQL entre processus repose sur la clé primaire et la sémantique d'insertion PostgreSQL ; les doubles ne certifient pas le déploiement réel de cette contrainte. Aucun changement des bases actives n'a été effectué.

La protection s'applique au chemin de création local désormais raccordé. Un outil administratif qui invoquerait directement l'ancien `put` pourrait toujours remplacer un snapshot : cette méthode est préservée pour ne pas changer le contrat public. Toute future création doit passer par l'insertion exclusive, pas par `put`. Le module ne protège pas contre une suppression ou un UPDATE administratif volontaire et ne coordonne pas les ports d'écoute de deux serveurs.

Aucune partie réelle créée, aucun accès PostgreSQL, aucune migration ni aucun redémarrage. MAIN et TEST ne sont jamais utilisés par les tests.
