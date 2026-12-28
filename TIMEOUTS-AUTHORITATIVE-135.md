# Étape 135 — Audit des timeouts authoritative

## Conclusion

**Raccordement différé : arbitrages et autorisation structurelle nécessaires.** Aucun scheduler activé, aucune modification de production. Le P0 de progression en cas d'absence reste ouvert.

Deux obstacles empêchent un raccordement conforme à la demande : les durées disponibles sont explicitement des valeurs prototype, et aucune échéance ni date de début de décision n'est persistée. Il serait incorrect de choisir silencieusement ces durées ou de recommencer un délai complet après chaque restauration.

## Sources effectivement examinées

- [DECISION-LOG](../decisions/DECISION-LOG.md), M3.5 du 06/10/2026 : durées configurables/de test, **non LOCKED** ; joueurs absents conservés et ciblables ; fallback via moteur ; présence persistée par CAS.
- Même journal, décision LOCKED du 26/10/2026 : à expiration, intervention du Stratège passée sans charge ; accusation distincte. Note étape 107 : scheduler général non raccordé.
- [M3.5](../technical/M3.5-presence-timeouts-recovery.md) : correspondance phases/fallbacks et correction des réponses de Vérité manquantes.
- [M3.7](../technical/M3.7-server-lock.md) : architecture authoritative, CAS, projections individuelles, timeouts système.
- [M2.3](../technical/M2.3-market-craft.md), [M2.4](../technical/M2.4-military-programming.md), [M2.5](../technical/M2.5-accusation-strategist.md), [M2.10](../technical/M2.10-truth-final-scoring-debrief.md), [M2.1](../technical/M2.1-game-player-round-engine.md) ; les anciens statuts historiques ne remplacent pas l'inspection du code actuel.
- `apps/server/src/timeouts.ts`, `index.ts`, `automatic-phases.ts`, `transport.ts`, `http.ts`, `persistence.ts`, `isolated-server.ts`, `isolated-config.ts` ; `scripts/dev-server.ts`, `scripts/isolated-server.mjs` ; types et fallbacks de `packages/game-core/src/index.ts`, phases du protocole, tests existants.

Le cahier V1 complet n'a pas été identifié parmi les documents du dépôt examinés. Aucune durée LOCKED n'est déduite de son contenu supposé.

## Matrice des phases et délais

Les nombres ci-dessous proviennent uniquement de `PROTOTYPE_TIMEOUTS`. **Ce ne sont pas des durées validées pour activation.** Aujourd'hui le déclencheur réel est seulement un appel explicite à `TimeoutScheduler.arm` ; aucun lanceur examiné ne le fait. Les points d'armement indiqués sont les frontières à valider, pas des déclencheurs déjà raccordés.

| Phase/décision | Frontière d'armement à valider | Durée disponible | Action existante autorisée à expiration | État métier persisté |
|---|---|---|---|---|
| LOBBY / GAME_SETUP / SECRET_BRIEFING | Non définie | Aucune | Aucun fallback de service | Phase/joueurs/identités |
| MISSION_DRAFT | Non définie | Aucune | Aucun choix automatique de missions dans `applyTimeout` | Offres et sélection verrouillée |
| PREPARATION | Entrée de phase, pour décisions non terminées ? | Prototype 30 s | `timeoutPreparation` → PASS | `private.preparation.ready`, pouvoirs déjà programmés conservés |
| MARKET | Début du tour du joueur actif, pas de tous les joueurs à l'entrée ? | Prototype 20 s | `timeoutMarket` : composant visible admissible et abordable choisi aléatoirement, sinon PASS ; prix authoritative actuel | Achat/piles/ressources/compteurs, index actif |
| MILITARY_PROGRAMMING | Entrée de phase, pour actions non verrouillées ? | Prototype 30 s | `timeoutMilitaryProgramming` → EXERCISE | Action verrouillée et coût engagé |
| ACCUSATION_WINDOW, accusation | Ouverture de fenêtre, accusations non soumises ? | Prototype 25 s | `timeoutAccusation` → PASS | `private.accusation.submitted`, accusation éventuelle |
| ACCUSATION_WINDOW, Stratège | Ouverture de sa fenêtre ; partage du délai d'accusation à valider | Aucun délai distinct ; prototype de phase 25 s | `strategistPassIntervention` seulement si réponse attendue ; sans consommation de charge, indépendamment de l'accusation | Réponse/intervention et charges privées |
| TRUTH_PHASE (Instant de Vérité, distinct de l'accusation de manche) | Entrée de phase, soumissions manquantes ? | Prototype 90 s | `timeoutTruth` : soumission vide verrouillée `timedOut:true`, hypothèses manquantes incorrectes | Soumissions et évaluations ; finalisation après dernière réponse |
| ROUND_START / MILITARY_REVEAL | Pas de décision temporisée identifiée | Aucune | `beginRound` / révélation via orchestrateur | Effets et phase dans le CAS de la commande déclenchante |
| INTEL_RESOLUTION / INTEL_DELIVERY | Automatiques, aucun choix de renseignement supplémentaire à attendre | Aucune | Résolution puis livraison via orchestrateur ; pas de renseignement inventé | Tentatives, livraisons et carnets privés |
| COMBAT_VALIDATION / COMBAT_SNAPSHOT / COMBAT_RESOLUTION / TRANSFER_RESOLUTION | Automatiques | Aucune | Fonctions moteur de combat/transferts via orchestrateur | Combats, transferts, historiques et ressources |
| DEFERRED_EFFECTS / ACCUSATION_RESOLUTION / ROUND_CLOSING / ROUND_END | Automatiques | Aucune | Effets différés, résolution accusations, fermeture et transition de manche | Scores/effets/compteurs et phase |
| FINAL_SCORING / DEBRIEF | Automatiques après toutes les Vérités | Aucune | Calcul final puis débrief ; erreur = absence de CAS partiel | Scores, classement, débrief |
| GAME_ENDED | Aucun | Aucune | Aucune | État final |

Pour **toutes** les lignes, les décisions/effets sont sauvegardés, mais pas les échéances : `GameState` ne contient pas `deadline`, `phaseStartedAt` ou équivalent. Le dépôt sauvegarde le snapshot et sa version. Le timestamp SQL `updated_at`, modifié par toute écriture dont la présence, n'est pas un début de phase fiable et n'est pas exposé par `get`. Après restauration, les décisions restent connues mais le temps restant est inconnu. Une reconnexion ne doit pas créer ou renouveler un délai : elle restaure une projection et actualise la présence.

## Diagnostic du scheduler et du service

1. Aucun `new TimeoutScheduler` / `arm` hors tests retrouvé dans les lanceurs examinés. Absence de raccordement confirmée ; la déconnexion ne déclenche pas de fallback.
2. `arm` remplace le timer du couple partie/joueur et utilise un délai relatif. Réarmer à chaque commande ou reconnexion repousserait indûment l'échéance. `clock.now` existe, mais aucune échéance absolue n'est utilisée.
3. Seule ACCUSATION_WINDOW capture actuellement phase et manche avant expiration. Les autres timers appellent `applyTimeout` sans contexte : un ancien timer peut agir sur la décision courante dans une phase/manche ultérieure. Le moteur vérifie le tour Marché courant, mais cela ne protège pas un joueur redevenu actif ultérieurement.
4. `applyTimeout` ne vérifie aucune heure : c'est un point d'entrée système exécutant le fallback immédiatement. Le contrôle de maturité repose sur l'appelant. Ce n'est pas une commande publique accessible aux joueurs.
5. Les verrous moteur empêchent de rejouer des décisions déjà prises. Le service utilise le même orchestrateur et un CAS unique pour la décision et les phases automatiques : une erreur moteur empêche toute persistance intermédiaire.
6. Le CAS empêche deux écritures gagnantes à partir de la même version. Mais hors accusation, un conflit retourne simplement l'état courant sans réessayer l'autre décision. Plusieurs expirations simultanées de joueurs différents peuvent laisser des décisions attendues sans timer, puisque le callback a retiré son handle. La reprise doit vérifier à nouveau la décision et sa fenêtre ; un simple réarmement complet serait incorrect.
7. `cancel` / `cancelGame` existent ; pas de `stop/dispose` global ni de suivi des callbacks asynchrones déjà engagés. La suppression d'un handle ne garantit pas l'annulation d'un fallback déjà engagé. Les promesses de fallback ne disposent pas d'une gestion d'erreur complète dans le callback.
8. L'armement de l'accusation capture son contexte par lecture asynchrone ; annulation, remplacement et arrêt pendant cette lecture doivent être couverts avant activation. Les clés concaténées avec `:` et le filtrage par préfixe sont aussi à examiner pour des identifiants arbitraires.
9. Les schedulers seraient locaux à chaque processus. Il n'existe pas de coordination des échéances entre processus. Le CAS protège les écritures concurrentes, pas l'autorité à décider qu'une échéance est arrivée. Deux processus ayant des délais ou des départs différents ne seraient pas rendus cohérents par le seul CAS.

Les points 2–9 sont des constats de code et risques associés ; aucune reproduction supplémentaire de ces courses n'est présentée comme exécutée dans cette étape interrompue avant implémentation.

## Commande arrivant à expiration

Le CAS actuel laisse gagner une seule mutation de la version source. La commande manuelle perdante reçoit un conflit ; pour un timeout perdant, seule l'accusation bénéficie actuellement de reprises bornées dans la même phase/manche. Aucune règle explicite « priorité à la commande manuelle arrivée avant l'heure serveur » n'a été trouvée. Il ne faut pas la promettre ni l'introduire implicitement.

Une reconnexion ne change pas la décision ; elle peut écrire la présence et donc provoquer un conflit de version. Une ancienne échéance doit être liée à une identité stable de fenêtre/décision, et non à toute variation de `gameVersion` : une simple écriture de présence ne doit ni annuler ni repousser le délai.

## Décisions nécessaires avant raccordement

1. **Configuration temporelle et départ des délais** : valider les durées (éventuellement conserver 30/20/30/25/90 secondes comme configuration explicitement choisie), leur départ par phase ou tour, et si l'intervention du Stratège partage l'échéance d'accusation. Pas de fallback ajouté pour le brouillon de missions faute de règle.
2. **Restauration et anciens snapshots** : décider si le temps hors ligne compte. Pour reprendre fidèlement, autoriser une donnée serveur persistée d'échéance et d'identité de décision, enregistrée atomiquement avec le changement de fenêtre. Décider du traitement des snapshots dépourvus de date : refus/activation explicite, ou nouveau délai accordé par décision opérateur. Ne pas supposer qu'ils viennent d'entrer dans la phase.
3. **Périmètre des processus** : confirmer une seule instance propriétaire par partie ou autoriser une coordination partagée. La garantie multiprocessus complète ne peut être affirmée avec les seuls timers mémoire actuels.

Ces choix relèvent du point 7 de la demande (« Si une modification structurelle ou un arbitrage produit est nécessaire, s'arrêter avant cette modification »). Aucune extension de GameState, route, configuration de lanceur ou règle n'a donc été réalisée.

## Suite minimale proposée après validation

- Enregistrer l'échéance avec la transition et restaurer uniquement celles dont l'origine est connue ; aucune dépendance à React ni à une connexion.
- Un scheduler propriétaire par instance, réconcilié après CAS gagnant ; timer uniquement pour décisions attendues, séquentiel par partie lors des expirations simultanées.
- Vérifier heure, identité de fenêtre, phase/manche/joueur actif et décision encore attendue avant le fallback ; conserver la même échéance lors des conflits, reprendre uniquement la décision non faite.
- Arrêt explicite et annulation des timers, suivi des opérations engagées ; aucun arrêt ne promet l'annulation d'un CAS déjà accepté.
- Raccordement commun aux lanceurs historiques et isolés, avec configuration explicite et sans activer des parties existantes par surprise.
- Tests à horloge contrôlée : toutes les courses demandées, expiration avant/après restauration, commande/timeout, reconnexion, anciens timers, plusieurs absents, arrêt pendant callback ; puis test réseau isolé prouvant un fallback déclenché par le scheduler réel.

## Vérifications effectuées

Aucun test ajouté : le raccordement et ses tests d'acceptation sont bloqués par les décisions ci-dessus. Les tests **existants** ont été réexécutés pour distinguer les garanties déjà vérifiées de celles restant à construire.

| Exécution | Résultat / portée |
|---|---|
| `strategist-timeout.test.ts` | 14 réussites : décision séparée, charge, refus obsolète, courses manuelles, absence de mutation partielle, horloge simulée, annulation |
| `automatic-phases.test.ts` | 19 réussites : orchestration commune et transitions |
| `finalization.test.ts` | 15 réussites : fallbacks/finalisation, CAS et absence de persistance partielle |
| `reconnection-network.test.ts` | 3 réussites sur WebSocket réseau isolé ; ne démontre pas le raccordement du scheduler |
| Total ciblé | **51 réussites** |
| Suite complète Vitest, sans exclusion | **644 réussites, 42 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` | Réussi |

Après la fin des tests : MAIN 3000 PID 7336, TEST 3001 PID 5860 et client 5173 PID 18360 toujours à l'écoute, PID inchangés. Aucun listener sur 3102/5174 ; les commandes de test ont terminé. Aucun processus serveur temporaire restant n'est identifié par les ports du banc.

## Impact

Seul ce document est créé à l'étape 135. Aucun accès PostgreSQL partagé, aucune migration ni modification de partie réelle, aucun redémarrage MAIN/TEST, aucune dépendance installée. Les serveurs temporaires de la suite utilisent leurs bancs isolés existants. Aucun nouveau lanceur persistant n'a été démarré. Le P0 reste ouvert : les réussites des fallbacks ne prouvent pas leur déclenchement automatique dans les lanceurs actuels.
