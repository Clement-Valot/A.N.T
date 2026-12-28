# Étape 139.B — Timeout authoritative MISSION_DRAFT

## Bilan

**139.B implémenté et testé**, exclusivement raccordé au banc mémoire isolé autorisé. Une nouvelle partie de ce banc avec scheduler actif ouvre sa fenêtre commune de **90 secondes** dès l'enregistrement de ses offres. Les choix manquants sont verrouillés par tirage uniforme des paires admissibles ; aucune sélection manuelle commise n'est remplacée.

Vérification finale : **779 tests Vitest réussis, 49 fichiers, aucun échec ; TypeScript sans émission réussi**. **24 nouveaux tests/scénarios** : 23 dans le fichier dédié et un scénario WebSocket réel supplémentaire.

Le scénario mémoire avec **neuf joueurs absents dès MISSION_DRAFT** atteint GAME_ENDED après neuf manches. Le scénario réseau observe la progression de huit joueurs absents après un choix manuel, avec déconnexion/reconnexion du joueur témoin sans renouvellement du délai.

**139.C non engagé. Aucun scheduler historique/persistant raccordé.**

## Décisions et sources

139-R4 a été inscrit au [journal LOCKED](../decisions/DECISION-LOG.md) avant l'implémentation : fenêtre commune de 90 secondes, ouverture au commit d'entrée, continuité pendant déconnexion, premier CAS gagnant et aucune activation historique rétroactive.

Sources relues : [arbitrage de durée 139.B](ARBITRAGE-DUREE-MISSIONS-139B.md), [139.A](OFFRES-ADMISSIBLES-139A.md), [arbitrages 138](../market/ARBITRAGES-REGLES-138.md), [135.B](../market/ARBITRAGE-TIMEOUTS-135B.md), [135.C/A](../market/TIMEOUTS-PERSISTANCE-135C-A.md), [135.C/B.1](../market/TIMEOUTS-ISOLES-135C-B1.md), contrats M2.2/M3 et journal P1–P6, génération/sélection actuelles, système de deadlines et scheduler mémoire.

R1/R3 sont conservés : tirage uniforme des paires de l'offre propre ; nouvelles offres admissibles, sans réparation d'une ancienne offre impossible. Le cahier V1 autonome reste non localisé, comme indiqué aux étapes précédentes. Aucune contradiction identifiée avec les décisions LOCKED disponibles ; la nouvelle décision remplace explicitement l'absence antérieure de durée MISSION_DRAFT. Les cinq autres durées ne changent pas.

## Contrat d'échéance et ouverture

Le système `GameState.deadlines` existant est étendu, pas remplacé :

- `TimedPhase` et `DeadlineDecisionKind` incluent MISSION_DRAFT.
- `deadline-policy.ts` fixe MISSION_DRAFT à 90 000 ms.
- Une seule fenêtre PHASE contient les neuf décisions individuelles ; leur statut encore attendu provient de `missionDraft.locked`.
- `startedAt`, `durationMs`, `expiresAt`, identité partie/génération/nonce et décisions sont conservés dans le snapshot interne existant.
- Lecture, présence, reconnexion et restauration ne recalculent aucune date. Les métadonnées ne sont pas projetées dans GameView.

La création initiale demandait un raccordement spécifique : elle prépare les offres avant la première commande réseau. `createLocalTestGame` appelle donc la réconciliation existante entre l'état pré-draft et le candidat contenant les offres, **seulement si deadlineTracking est explicitement actif**. Le banc lui transmet l'horloge/source runtime du service. L'offre et la fenêtre sont ainsi enregistrées dans le même état initial, avant toute exposition de sessions.

Comme dans 135.C/A, l'heure est échantillonnée pendant la préparation du candidat qui sera commis, pas fournie par un navigateur ni réajustée après la latence du stockage. Aucun timer n'est armé pour un état initial non enregistré. Le scheduler réconcilie après l'enregistrement puis après chaque CAS gagnant.

Les factories avec scheduler désactivé et le lanceur historique restent sans cette activation. Cela n'autorise aucun raccordement à PostgreSQL partagé.

## Algorithme de sélection et preuve d'uniformité

Après les contrôles existants de fenêtre, échéance et décision attendue, `selectTimedOutMissions` :

1. Lit l'offre privée persistée du joueur.
2. Appelle `admissibleMissionPairs` de 139.A, donc le même validateur de cardinalité, appartenance et maximum d'une collective que la sélection manuelle.
3. Obtient un unique nombre serveur `draw` dans [0,1[ via la source aléatoire injectable du runtime.
4. Choisit la paire d'index `floor(draw × nombreDePaires)`.
5. Appelle `selectMissionDraft`, sans contourner ses validations.
6. Ajoute le constat privé de sélection automatique dans le même candidat, puis laisse l'orchestrateur et la réconciliation préparer le CAS commun.

Pour N paires énumérées une fois sans doublon, chaque index correspond à un intervalle de même longueur 1/N. Aucune mission n'est tirée indépendamment, aucune paire de deux collectives n'est produite, aucune préférence de difficulté ou de récompense ajoutée.

La source reste `DeadlineRuntime.random`, injectable selon les conventions existantes ; aucune nouvelle dépendance ou seed publique. Les tests utilisent des valeurs contrôlées. Le `draw` accepté est conservé **strictement dans le snapshot privé**, permettant de reproduire le choix depuis l'offre d'origine et l'ordre d'énumération de l'algorithme courant. Aucune garantie cryptographique supplémentaire n'est revendiquée pour la source de hasard.

Preuves ciblées : six paires possibles d'une offre technique de quatre personnelles atteintes exactement via les six intervalles ; mélange d'une personnelle et deux collectives donnant seulement les deux paires admissibles ; paire unique technique ; reprise du tirage enregistré donnant le même état. Ce sont des contrôles exhaustifs des choix/intervalles, pas une déclaration d'équité statistique issue d'un faible échantillon.

## Événement privé persisté

Ajout interne optionnel à `MissionDraftState` :

```text
timeoutSelection?: {
  id: JSON.stringify([gameId, windowId, decisionId]),
  windowId,
  draw
}
```

La paire choisie est déjà conservée dans `selectedMissionIds` et les missions normales du joueur ; elle n'est pas dupliquée dans un second registre. Cet événement unique par draft n'est ajouté qu'au candidat de sélection automatique. Un choix manuel n'en possède pas.

Événement, missions, verrouillage, éventuelle entrée en PREPARATION/revenus et nouvelle fenêtre sont commis ensemble par le CAS existant. Aucune écriture d'événement après commit, aucun incrément de version supplémentaire pour la seule observation et aucune route ou commande publique ajoutée.

Il s'agit d'un événement interne au snapshot, **pas d'un raccordement de PostgresAuditLog**. La certification du journal SQL et du stockage partagé reste hors périmètre. Le champ optionnel est additif dans l'état interne ; aucune migration SQL ni modification du contrat public GameView/ClientCommand.

## Concurrence, idempotence et erreurs

- `expireDeadline` recharge et valide l'identité de fenêtre, la phase/manche, la date et le verrou avant chaque tentative.
- Sélection manuelle avant expiration : conservée. Même après l'heure, elle peut gagner avant le commit du timeout selon P5.
- Course CAS : premier commit valide gagnant. Après perte, le service relit et revérifie la même fenêtre ; un choix verrouillé n'est jamais remplacé.
- Le tirage candidat est réutilisé pendant les reprises CAS. Les invocations qui se chevauchent sur la même identité partie/fenêtre/décision partagent ce tirage dans l'instance du service. Le cache est libéré après la dernière invocation, y compris en erreur ; ce n'est pas un mécanisme de propriété distribuée.
- Deux expirations concurrentes ne commettent qu'un choix/événement ; le perdant constate NOT_PENDING ou STALE. Le test concurrent vérifie aussi un seul appel au hasard.
- Après une sélection commise, répétition et restauration n'appellent plus la RNG. Après un conflit persistant sans commit, la tentative échoue sans choix enregistré ; une invocation ultérieure peut retenter, sans promesse de résultat déjà accepté.
- L'identité de l'événement dépend de la fenêtre/décision stable, pas de la version d'une écriture de présence. Une ancienne fenêtre ne peut agir sur PREPARATION.
- Au dernier draft verrouillé, l'orchestrateur existant ouvre PREPARATION ; revenus et délai de préparation ne sont appliqués qu'une fois.

Les erreurs de résolution ne produisent aucun CAS partiel. Les exceptions de stockage restent traitées selon les conventions existantes ; la mémoire isolée n'est pas une certification des pannes PostgreSQL.

## Compatibilité historique et offres impossibles

Deux formes historiques sont conservées :

1. **`deadlines` absent** : aucune fenêtre créée à la lecture, reconnexion, sélection manuelle ou restauration.
2. **Ancien état suivi avec `window:null` en MISSION_DRAFT** : format valide avant 139.B ; il reste sans timer de draft. Une sélection manuelle partielle ne lui crée pas tardivement une fenêtre. Une fois cette ancienne phase quittée normalement, les échéances des phases suivantes restent régies par sa politique existante.

Cette exception ne répare pas un état ni ne déduit une date depuis sa version. Les validations des fenêtres non nulles et des autres phases temporisées restent en place. Pour un nouveau jeu isolé suivi, la factory enregistre explicitement la fenêtre de draft dès la création.

Si une offre impossible est rencontrée dans une fenêtre qualifiée, le service retourne `ERROR` et le code interne stable `NO_ADMISSIBLE_MISSION_PAIR`, sans tirage ni mutation de l'offre. Le scheduler suspend cette partie avec `EXPIRATION_NO_ADMISSIBLE_MISSION_PAIR`, retire son timer et ne boucle pas. Le diagnostic ne contient pas les missions ni la RNG. Les choix légitimement commis auparavant ne sont pas annulés.

Un ancien snapshot sans échéance reste inéligible : la détection d'une offre impossible n'autorise pas à l'activer rétroactivement. Aucune procédure de récupération n'est inventée. Un redémarrage d'une fixture impossible qualifiée peut constater à nouveau son erreur une fois ; il ne la répare pas automatiquement.

## Confidentialité et reconnexion

Le propriétaire reçoit ses missions et son verrou selon la projection existante, pas la RNG, l'ID de fenêtre ou l'événement interne. Les autres joueurs ne reçoivent aucune offre ou mission adverse. Les tests vérifient explicitement l'absence des clés `timeoutSelection`, `draw`, `windowId`, `deadlines` et `seed` dans les vues projetées.

Reconnexion : même date, pas de nouveau tirage, résultat restauré depuis l'état authoritative. Présence et consultation ne changent pas l'offre ou sa décision. React n'est pas modifié : les champs de missions verrouillées existants restent ceux qui sont reçus. Aucun parcours Chrome n'est revendiqué dans ce lot.

## Scénarios et résultats

### Nouveau fichier — 23 tests

`apps/server/src/mission-timeout139.test.ts` couvre :

- fenêtre initiale commune, durée exacte, projection/présence/reconnexion sans renouvellement ;
- refus à 89 999 ms sans RNG ni écriture ; choix manuel conservé ;
- un, cinq et neuf absents, verrouillage et revenus uniques ;
- toutes paires atteignables, intervalles égaux, replay du tirage accepté, rejet des deux collectives, paire unique ;
- courses CAS dans les deux ordres avec barrière contrôlant le premier commit ;
- CAS perdant puis reprise avec le même tirage, conflit soutenu sans état partiel ;
- expirations simultanées : un tirage, une version commise, un événement ;
- offre impossible : échec explicite non destructif, diagnostic scheduler unique sans boucle ;
- historique sans métadonnées ou ancien draft suivi à fenêtre nulle : pas d'activation implicite ;
- événement et métadonnées absents des projections, choix privé correctement restauré ;
- restaurations avant et après date : reliquat d'origine, fenêtre suivante démarrant au temps de reprise ;
- ancien callback après choix manuels et restauration d'un choix automatique commis sans nouvel effet ;
- **création mémoire suivie, neuf absents dès le draft, neuf manches jusqu'à GAME_ENDED**, mêmes neuf événements de draft conservés, aucun timer final.

La paire unique utilise une offre technique/historique de deux IDs, pas une nouvelle offre de production : les offres normales 3/4 validées en 139.A possèdent au moins deux/trois paires lorsqu'elles sont admissibles.

### Nouveau scénario réseau réel

Ajout dans `official-market-network.test.ts`, afin de conserver la sérialisation des tests sur le port fixe 3102 :

- création mémoire avec scheduler activé et vraie fenêtre initiale ;
- un joueur connecté par WebSocket soumet sa paire manuellement ; huit ne soumettent rien ;
- à 40 secondes, déconnexion/reconnexion réelle du témoin, date inchangée ;
- à 89 999 ms, toujours MISSION_DRAFT ; à 90 000 ms, les huit absents sont sélectionnés, la vue réseau passe en PREPARATION ;
- huit événements automatiques, aucun pour le choix manuel, paire manuelle intacte ;
- nouvelle échéance PREPARATION de 30 secondes, aucune métadonnée secrète dans les trames ;
- fermeture des seuls sockets/serveur isolés et retrait de tous les timers.

Les durées sont accélérées par horloge contrôlée, pas remplacées par des délais plus courts. Le transport, le moteur, le service et le scheduler sont réels. La suite comprend également le test de lancement/arrêt du processus dédié existant ; aucun lancement de MAIN/TEST.

| Vérification | Résultat |
|---|---|
| Passage ciblé deadlines + scheduler + missions + réseau, avant dernier parcours neuf absents | **75 réussites** |
| Nouveau fichier dans la suite finale | **23 réussites** |
| Fichier réseau existant étendu | **4 réussites**, dont une nouvelle |
| Première suite complète, avant dernier parcours neuf absents | 778 réussites |
| Suite complète finale `pnpm.cmd exec vitest run --maxWorkers 2` | **779 réussites, 49 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` final | **Réussi** |

Échecs intermédiaires corrigés sans masquer de test : un ancien contrôle de nombre de callbacks supposait l'absence du timer de draft ; il vérifie désormais une seule création supplémentaire au CAS gagnant, avec toujours un seul timer actif. Le test d'ancien timer de préparation cible désormais le dernier callback pertinent. Deux nouvelles mises en scène ont été corrigées : ordre de lancement asynchrone remplacé par une barrière CAS, et réveil déjà échu exécuté explicitement à zéro milliseconde par l'horloge figée. Les attentes métier sont conservées.

## Fichiers créés/modifiés

Créés :

- `apps/server/src/mission-timeout.ts` : choix uniforme et événement privé dans le candidat.
- `apps/server/src/mission-timeout139.test.ts` : 23 tests.
- Ce rapport.

Modifiés :

- `docs/decisions/DECISION-LOG.md` : décision 139-R4 avant implémentation.
- `packages/game-core/src/deadline-state.ts` : phase/décision interne MISSION_DRAFT.
- `packages/game-core/src/index.ts` : événement optionnel privé dans MissionDraftState, aucune règle de sélection modifiée.
- `apps/server/src/deadline-policy.ts`, `deadlines.ts` : durée, décisions et compatibilité des anciennes fenêtres nulles.
- `apps/server/src/index.ts` : branche d'expiration, partage du tirage candidat, code d'erreur stable.
- `apps/server/src/local-test-game.ts`, `isolated-server.ts` : ouverture initiale avec le runtime serveur dans le banc activé.
- `apps/server/src/isolated-scheduler.ts` : remontée sûre du diagnostic d'offre impossible.
- `apps/server/src/isolated-scheduler.test.ts` : assertions adaptées au nouveau timer initial, sans perte de contrôle des CAS perdants/anciens callbacks.
- `apps/server/src/official-market-network.test.ts` : scénario réseau ajouté.

Aucun fichier React, protocole public, catalogue Marché, lanceur historique, SQL ou configuration de dépendances modifié. Aucun nouveau système d'ordonnancement ou propriétaire distribué.

## Limites, risques résiduels et isolation

- Scheduler toujours limité au banc mémoire isolé opt-in ; aucune exploitation des parties persistantes MAIN/TEST ni coordination PostgreSQL. Les blocages d'ownership/audit SQL identifiés en 137 ne sont pas résolus ici.
- Pas de réparation d'offre historique impossible, pas de date inventée pour un ancien draft sans fenêtre. Le besoin d'arbitrage de récupération reste ouvert.
- Le cache de tirage ne coordonne que les invocations d'une instance autorisée ; l'unicité de propriétaire du banc est conservée. Aucun résultat spéculatif perdant n'est publié comme accepté.
- Événement privé additif au snapshot, pas journal externe complet. Les valeurs persistées sont supposées cohérentes ; aucune migration automatique de document corrompu.
- L'énumération et son ordre font partie de la reproductibilité du choix ; une évolution future doit préserver les décisions commises et son interprétation historique.
- Une connexion tardive ne redonne pas 90 secondes : départ à création/entrée commise, conformément à 139-R4. Aucun temps supplémentaire inventé pour l'Officier.
- **139.C non engagé**, aucun changement de prix, durée de sabotage, recette ou catalogue.

Aucun accès PostgreSQL partagé, aucune migration, installation, lecture/écriture de partie réelle ou activation historique. États fictifs et dépôts mémoire privés uniquement ; les tests SQL préexistants de la suite utilisent leurs exécuteurs simulés.

Contrôle final : MAIN **3000/PID 7336**, TEST **3001/PID 5860**, client historique **5173/PID 18360**, toujours en écoute avec les mêmes PID. **3102/5174 libres**. Inspection filtrée des PID : aucun processus Node Vitest, Playwright ou lanceur isolé restant. Aucune ligne de commande, jeton ou chaîne de connexion affichée.

**Arrêt après 139.B et attente de validation explicite. Aucun lot 139.C, scheduler persistant ou déploiement engagé.**
