# Étape 135.C — Lot A : échéances persistantes authoritative

## Résultat et périmètre

Fondations implémentées et testées, **sans scheduler démarré ni raccordé à un lanceur**. Les six arbitrages validés dans la demande 135.C sont consignés dans le [journal LOCKED](../decisions/DECISION-LOG.md). Ils remplacent le statut prototype des durées décrit historiquement dans les rapports [135](TIMEOUTS-AUTHORITATIVE-135.md) et [135.B](ARBITRAGE-TIMEOUTS-135B.md).

Le moteur conserve ses fonctions pures. Son seul changement de production est un type de snapshot optionnel ; calculs, coûts, pouvoirs, achats et fallbacks sont inchangés. La réconciliation et l'horloge restent côté serveur.

## Modèle retenu

Champ interne optionnel `GameState.deadlines` :

```text
schemaVersion: 1
generation: entier persistant, croissant à chaque ouverture
window: null | {
  id, gameId, round, phase,
  scope: PHASE | TURN,
  activePlayerId?: identifiant du joueur actif au Marché,
  startedAt, expiresAt, durationMs,
  decisions: [{id, playerId, kind}]
}
```

Dates : millisecondes Unix, exclusivement fournies par l'horloge serveur injectable. Les identifiants de fenêtre combinent partie, génération persistée et nonce serveur (UUID par défaut). Ils ne reposent pas sur la seule `gameVersion` et survivent aux écritures de présence ou aux réponses d'autres joueurs. Les identifiants de décision combinent joueur et nature ; leur identité d'expiration complète comprend aussi l'identifiant de fenêtre.

Natures de décision : PREPARATION, MARKET, MILITARY, ACCUSATION, STRATEGIST, TRUTH. Accusation et intervention du Stratège sont deux entrées indépendantes de la même fenêtre, même date d'expiration. La liste conserve les décisions après verrouillage ; le statut encore attendu est toujours recalculé depuis le véritable état métier, sans deuxième compteur parallèle de décisions verrouillées.

Les durées sont centralisées dans `deadline-policy.ts` : PREPARATION 30 s, MARKET 20 s, MILITARY_PROGRAMMING 30 s, ACCUSATION_WINDOW 25 s, TRUTH_PHASE 90 s. Aucune durée pour les phases automatiques ou MISSION_DRAFT. Le nom historique `PROTOTYPE_TIMEOUTS` devient un alias de cette configuration pour compatibilité, sans duplication des valeurs.

## Éligibilité et compatibilité

- `withDeadlineTracking` est une fonction de création interne explicite : seulement LOBBY vide, version 0, sans métadonnées préexistantes. Elle initialise le suivi, sans ouvrir une fenêtre de jeu. Elle n'est appelée par **aucun lanceur ni factory de partie existante dans le lot A**.
- Une partie historique sans champ `deadlines` reste lisible. `expireDeadline` retourne INELIGIBLE sans écriture ; les commandes normales ne lui ajoutent pas de date, même lors d'un changement de phase.
- Aucun calcul depuis `updated_at`, version, chargement, événement ou connexion. Aucune activation administrative exposée ou exécutée.
- Une métadonnée invalide ou de version inconnue est refusée pour l'expiration, sans réparation ou date implicite. Les lectures/projections ne réécrivent rien.
- Les snapshots modernes sont restaurés avec leurs dates et durées originales. Le temps hors ligne compte ; une ancienne échéance dépassée peut être traitée par l'entrée explicite sécurisée. Les fenêtres suivantes reçoivent un nouveau départ au temps serveur de leur propre transition, jamais une date rétroactive déduite de l'ancienne échéance.
- Le stockage JSONB existant transporte le champ optionnel sans colonne ni migration SQL. Aucun adaptateur de persistance de production modifié. Le test d'adaptateur utilise uniquement un exécuteur SQL simulé et un document JSON en mémoire : ce n'est pas une certification PostgreSQL réel.

L'activation administrative d'une sauvegarde historique reste à développer dans un incrément autorisé distinct. La fonction de création n'est pas un raccourci de reprise administrative.

## Atomicité des fenêtres

`execute` applique la commande et l'orchestration existantes, puis prépare les métadonnées via `reconcileDeadlines`, avant le même `compareAndSwap` que la commande et son commandId.

- Entrée d'une phase temporisée : ouverture d'une fenêtre commune, sauf MARKET qui ouvre une fenêtre pour le tour actif.
- Changement de joueur au Marché : nouvelle génération/identité et délai entier pour le nouveau joueur.
- Décision individuelle dans une phase commune : même fenêtre et même échéance pour les autres décisions.
- Changement de manche : nouvelle fenêtre, même si le nom de phase redevient PREPARATION.
- Sortie vers une phase non temporisée/terminale : fenêtre close (`null`). Les phases automatiques intermédiaires restent dans le CAS de l'orchestrateur ; aucun timer pour ces états intermédiaires.
- Échec de commande, orchestration, préparation de fenêtre ou CAS : aucun état candidat partiel n'est enregistré ni diffusé. Un nonce candidat peut avoir été produit, mais aucun timer n'existe et aucune fenêtre perdante n'est publiée.
- Lecture, reconnexion et présence n'ouvrent ni ne renouvellent une fenêtre. Une réponse manuelle reçue après la date reste admissible selon les validations existantes tant qu'aucun timeout n'a commis sa décision.

L'instant d'ouverture est échantillonné pendant la préparation serveur de la tentative CAS qui ouvre la fenêtre ; seule la version gagnante rend cette date authoritative. Ce n'est ni une date de réception réseau cliente ni un timestamp SQL supplémentaire. La latence d'écriture ne donne pas lieu à un second ajustement de date après commit.

## Expiration sécurisée et concurrence

Nouvelle entrée **interne**, sans route HTTP/WebSocket :

```text
service.expireDeadline(gameId, windowId, decisionId)
```

À chaque tentative : relecture du snapshot, contrôle de version des métadonnées, partie/phase/manche/portée/tour, identité exacte de fenêtre et décision, heure serveur arrivée à l'échéance, décision encore attendue. Le fallback moteur correspondant est ensuite exécuté, suivi de l'orchestrateur et de la réconciliation des fenêtres, puis d'un unique CAS sur la version fraîche.

L'intervention du Stratège utilise `strategistPassIntervention` et n'agit pas sur son accusation ; le timeout de son accusation ne passe pas son intervention. Tous deux partagent la date commune. Aucun passage n'utilise une charge. Le Marché seul utilise un choix aléatoire de composant, avec source injectable ; le prix reste celui du moteur.

Statuts internes explicites : APPLIED, INELIGIBLE, NOT_DUE, STALE, NOT_PENDING, CONFLICT, ERROR, NOT_FOUND. Les erreurs de validation/résolution n'entraînent aucun CAS partiel. Les exceptions de stockage restent à traiter par l'appelant ; une perte d'accusé de commit se résout en relisant la même fenêtre/décision, pas en recréant un délai.

Les conflits CAS provoquent une relecture et une nouvelle validation de la **même** demande, jusqu'à 16 tentatives. Cela couvre les dix décisions possibles d'une accusation expirant ensemble dans les tests. Sous contention prolongée, CONFLICT est retourné : le futur ordonnanceur devra reprendre la même identité, sans remettre le délai à zéro. Après verrouillage, un doublon retourne NOT_PENDING ; après changement de fenêtre, STALE. Aucune seconde application économique ou militaire.

`applyTimeout` reste le point d'entrée interne historique utilisé par les tests/outils préexistants sur états non suivis. **Il ne traite plus les parties suivies**, qui doivent passer par les gardes de `expireDeadline`. Ce chemin historique n'est pas une autorisation d'activer des timeouts implicites sur des sauvegardes anciennes. Le scheduler relatif historique est encore non raccordé ; le lot B ne devra pas l'utiliser tel quel pour réarmer une fenêtre moderne ou historique.

## Tests ajoutés et résultats

Nouveau fichier `apps/server/src/deadlines.test.ts` : **26 tests**, horloge injectée, sans longue attente réelle ni scheduler actif.

Couverture :

- Ouverture PREPARATION avec le dernier choix de missions, même CAS ; absence de délai MISSION_DRAFT et de mutation sur lecture.
- CAS refusé : ni fenêtre ni commande persistée, aucune diffusion.
- Échéance commune conservée après passage individuel ; refus à une milliseconde avant expiration ; expiration valable sans client connecté.
- Neuf expirations de préparation concurrentes ; nouvelle fenêtre démarrant au temps réel de reprise avec son délai entier.
- Chaque nouveau tour Marché possède une date et une identité nouvelles ; ancien tour inopérant ; achat automatique facturé une fois au coût authoritative.
- Durée initiale conservée lors d'un changement de configuration ; nouvelle durée seulement pour la fenêtre suivante.
- Accusation et intervention indépendantes dans les deux ordres ; passage manuel du Stratège non rejoué ; charge conservée.
- Dix expirations concurrentes en accusation, puis transition atomique vers PREPARATION de la manche suivante.
- Courses CAS dans les deux ordres, commande tardive gagnante, deux expirations simultanées de la même décision avec un seul effet.
- Présence/reconnexion sans renouvellement ; course présence/expiration ; projection individuelle sans métadonnées ni ressources adverses.
- Restauration JSON moderne avec date dépassée ; historique lisible/inéligible ; garde contre l'ancien point d'entrée non qualifié ; métadonnées invalides/version inconnue ; retries bornés sans nouvelle date.
- Aller-retour du snapshot via le véritable adaptateur SQL, mais exécuteur JSON **simulé et isolé**, avec rejet d'un CAS périmé.
- Échec de préparation d'une nouvelle fenêtre : aucune sauvegarde partielle de la phase ou de l'achat ; idem en commande manuelle.
- Parcours fictif de neuf manches par expirations explicites, toutes les phases temporisées, Vérité 90 s, aucune révélation après huit soumissions, échec DIPLOMAT_HISTORY_UNKNOWN sans sauvegarde partielle, finalisation réussie ensuite dans la fixture, fermeture des échéances à GAME_ENDED.

Le dernier test injecte délibérément un état d'erreur de score dans une copie mémoire pour vérifier le rollback. Aucun snapshot réel n'est réparé ou manipulé.

| Vérification | Résultat |
|---|---|
| Exécution ciblée intermédiaire échéances + sabotages + idempotence + Stratège | 65 réussites, avant ajout des trois derniers contrôles de concurrence |
| Fichier échéances dans la vérification finale | **26 réussites** |
| Suite complète `pnpm.cmd exec vitest run --maxWorkers 2` | **670 réussites, 43 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` | Réussi, sans émission |

La suite inclut les régressions Marché/sabotages et les tests réseau isolés préexistants. Aucun test navigateur supplémentaire. Les nouvelles expirations sont appelées explicitement dans les tests : leur exécution ne prouve pas un raccordement de scheduler, volontairement absent de ce lot.

## Fichiers créés ou modifiés

Créés :

- `packages/game-core/src/deadline-state.ts` : types internes de snapshot, aucune horloge.
- `apps/server/src/deadline-policy.ts` : durées MVP centralisées.
- `apps/server/src/deadlines.ts` : création opt-in, contrôle, réconciliation et types internes d'expiration.
- `apps/server/src/deadlines.test.ts` : 26 tests.
- Ce rapport.

Modifiés :

- `packages/game-core/src/index.ts` : champ optionnel `GameState.deadlines`, aucun changement fonctionnel des règles.
- `apps/server/src/index.ts` : réconciliation avant CAS et entrée d'expiration protégée ; dépendances horloge/identifiant/aléatoire injectables.
- `apps/server/src/timeouts.ts` : alias des durées vers la source centrale ; aucune instanciation ni activation supplémentaire.
- `docs/decisions/DECISION-LOG.md` : décisions P1–P6 LOCKED.

## Limites et prérequis du lot B

1. Pas de scheduler raccordé, pas de timers persistants armés en arrière-plan ; le P0 de déclenchement automatique dans les lanceurs reste donc ouvert jusqu'au lot B.
2. Lot B : réconciliation des timers depuis les fenêtres validées après commits/restauration ; réveils prématurés sur le reliquat exact, annulation des anciennes générations, traitement des retards selon les dates persistées. Aucune dépendance à React ou à la présence.
3. Activation explicite seulement sur la branche de création des nouvelles parties autorisées ; les factories/lanceurs actuels restent inchangés. Aucune reprise administrative historique dans A.
4. Propriétaire unique d'ordonnancement par partie : contrat d'exploitation à mettre en œuvre au raccordement. Aucun lease/élection distribuée fourni, aucune garantie distribuée revendiquée.
5. Lot B devra gérer arrêt propre, callbacks déjà engagés, reprises après CONFLICT/erreur de stockage, observabilité sans secrets, et tester ces comportements avec horloge simulée puis WebSocket isolé. Le CAS garantit l'atomicité ; il ne peut annuler un effet déjà accepté.
6. Horloge serveur fiable requise pour les dates absolues ; aucune synchronisation distribuée ou correction d'une horloge système erronée ajoutée.
7. Pas de certification PostgreSQL réel dans cette étape ; compatibilité vérifiée sur sérialisation et adaptateur isolé, sans modifier son schéma.

## Absence d'impact sur MAIN/TEST

Aucun accès PostgreSQL partagé, aucune migration, aucune partie persistante créée, aucun redémarrage ni commande de jeu sur MAIN/TEST. Aucune modification React, catalogue ou formule de prix. Aucun changement de lanceur, aucune activation de partie réelle.

Après la fin des tests : MAIN 3000 PID 7336, TEST 3001 PID 5860, client 5173 PID 18360 toujours à l'écoute ; PID inchangés. Aucun listener sur 3102/5174, commandes de test terminées, aucun serveur temporaire restant identifié sur les ports du banc.

**Arrêt à la fin du lot A. Lot B non engagé, en attente d'une nouvelle validation.**
