# Étape 135.B — Arbitrage des timeouts

Document de travail du 01/11/2026. **Aucune décision nouvelle n'est LOCKED par ce rapport. Aucun raccordement ni changement de code.**

## 1. Ce qui existe réellement

Les cinq valeurs de `PROTOTYPE_TIMEOUTS` sont 30/20/30/25/90 secondes. Leur commentaire et le journal M3.5 disent explicitement qu'elles ne sont pas LOCKED. Aucune de ces valeurs n'est donc présentée comme une durée réglementaire.

Le scheduler actuel n'a pas de chronomètre global de phase : ses handles sont indexés par partie/joueur. Le nom de phase sert à choisir la durée. Le seul démarrage réel est l'appel `TimeoutScheduler.arm(gameId,playerId,phase)` ; les lanceurs examinés n'en font aucun. Il n'existe pas encore d'événement métier raccordé qui démarre automatiquement le délai.

Dans ce mécanisme non raccordé, un timer s'arrête par expiration, `cancel`, `cancelGame`, ou remplacement par un nouvel `arm` du même couple. Une décision manuelle ou une transition ne l'annule pas automatiquement. Une reconnexion ne l'arme ni ne l'annule. Un arrêt de processus détruit les handles mémoire ; aucune échéance n'est restaurable aujourd'hui.

Les colonnes « démarrage proposé » et « arrêt proposé » ci-dessous constituent donc une **proposition précise à valider**, distincte du fonctionnement actuel.

## 2. Références et portée des sources

| Référence | Source locale exacte | Ce qu'elle établit |
|---|---|---|
| D | `apps/server/src/timeouts.ts`, `PROTOTYPE_TIMEOUTS`, `arm`, `cancel`, `cancelGame` | Valeurs de prototype et comportement mécanique actuel, pas une règle de durée |
| L1 | [DECISION-LOG](../decisions/DECISION-LOG.md), M3.5 du 06/10/2026 ; [M3.5](../technical/M3.5-presence-timeouts-recovery.md) | Fallbacks de phase existants, absence conservant le joueur dans la partie, durées non LOCKED |
| L2 | [DECISION-LOG](../decisions/DECISION-LOG.md), M3.7 ; [M3.7](../technical/M3.7-server-lock.md) | Architecture LOCKED : autorité serveur, CAS et projections privées ; ne fixe pas les durées |
| L3 | [M2.3](../technical/M2.3-market-craft.md), règles Marché validées | À expiration : composant abordable aléatoire, sinon passage |
| L4 | [M2.4](../technical/M2.4-military-programming.md) | Programmation simultanée privée, fallback EXERCISE |
| L5 | [M2.5](../technical/M2.5-accusation-strategist.md) | Accusations privées, passage/timeout et intervention parallèle du Stratège |
| L6 | [DECISION-LOG](../decisions/DECISION-LOG.md), décision LOCKED du 26/10/2026, timeout Stratège | Passage automatique sans charge, accusation et intervention distinctes |
| L7 | [M3.5](../technical/M3.5-presence-timeouts-recovery.md), « Truth timeout correction » ; journal M3.5 | Hypothèses manquantes incorrectes ; soumission vide en timeout |
| C | `apps/server/src/index.ts`, `applyTimeout` et `execute` ; `packages/game-core/src/index.ts`, fonctions `timeout*` et validations | Comportement exécutable actuel, pas création d'une règle produit |
| A | `apps/server/src/automatic-phases.ts`, `resolveAutomaticMilitaryPhases` ; phases de `packages/protocol/src/index.ts` | Résolutions automatiques et arrêts interactifs actuels |

Le tableau cite les références LOCKED disponibles et leurs documents techniques d'application ; il ne transforme pas une simple valeur de code en décision LOCKED. Le cahier V1 complet n'a pas été identifié dans les documents examinés. M2.10 contient encore une ancienne présentation du score de Vérité : pour le fallback, retenir la correction ultérieure M3.5, pas un raw nul déduit de la vieille mention « scores 0 ». Aucun barème n'est modifié ici.

## 3. Phases interactives : matrice d'arbitrage

**Durée/source actuelle :** D pour chaque valeur numérique ; aucune configuration active dans les lanceurs. **Responsable proposé :** service authoritative et scheduler serveur, jamais React, connexion ou client.

« Commit d'entrée » signifie le CAS gagnant qui rend la nouvelle phase ou le nouveau tour authoritative, et non la réception de sa projection par un navigateur. L'instant de départ devra être préparé côté serveur et sauvegardé atomiquement dans ce commit ; un CAS refusé ne doit créer aucune échéance active.

| Phase exacte / décision | Durée prototype et source | Nature proposée | Événement exact de démarrage proposé | Événement exact d'arrêt/remplacement proposé | Action automatique existante à expiration | Source de l'action | Plusieurs joueurs | Conflit avec commande en cours |
|---|---|---|---|---|---|---|---|---|
| `PREPARATION` / fin de préparation | 30 s, D | Échéance commune de phase, décisions individuelles | Commit d'entrée en PREPARATION après `beginRound`, pour tous les joueurs non prêts | Pour un joueur : commit de `PASS_PREPARATION` ou fallback ; pour tous : sortie de PREPARATION. Prochaine manche = nouvelle fenêtre | `timeoutPreparation` → `passPreparation`, sans inventer de programmation de pouvoir | L1, C ; rattachement architectural L2 | Même échéance proposée pour neuf joueurs ; ne traiter que `ready:false`, séquentiellement depuis l'état frais | Pouvoir/Pass déjà en traitement peut gagner le CAS. Après relecture, ne pas rejouer une fin de préparation ni perdre une décision concurrente validée |
| `MARKET` / tour courant | 20 s, D | **Délai individuel de tour**, pas délai global du Marché | Commit d'entrée au MARKET pour le premier joueur, puis commit de chaque changement de joueur actif pour le suivant | Commit d'un achat valide ou PASS du joueur actif, y compris fallback ; nouveau joueur = nouveau délai complet ; sortie MARKET = annulation | `timeoutMarket` : achat d'un composant visible, admissible et abordable choisi aléatoirement ; sinon PASS. Prix calculé par `marketPurchaseCost`, avec modificateurs applicables | L3, L1, C ; formules économiques existantes M2.4 | Un seul joueur actif. Ne pas armer neuf délais depuis l'ouverture de MARKET ; chaque absent dispose de son tour | Achat/Pass manuel et achat automatique peuvent viser la même version : un seul CAS gagnant ; relecture de l'identité du tour avant toute reprise |
| `MILITARY_PROGRAMMING` / verrouillage d'action | 30 s, D | Échéance commune de phase, décisions individuelles | Commit d'entrée en MILITARY_PROGRAMMING après le dernier tour du Marché | Pour un joueur : commit de son action ; pour tous : révélation après dernier verrouillage | `timeoutMilitaryProgramming` → EXERCISE ; ne pas remplacer une action déjà verrouillée | L4, L1, C | Neuf joueurs simultanés, uniquement actions non verrouillées ; même échéance proposée | Action manuelle et EXERCISE concurrentes : une seule décision verrouillée, aucun coût ou effet doublé |
| `ACCUSATION_WINDOW` / accusation de manche | 25 s, D | Échéance commune de fenêtre, décisions individuelles | Commit qui révèle les actions et entre en ACCUSATION_WINDOW | Pour le joueur : commit SUBMIT_ACCUSATION ou PASS ; pour la fenêtre : toutes les accusations terminées **et** intervention requise terminée | `timeoutAccusation` → PASS, sans fabriquer d'accusation ni pénalité | L5, L1, C | Ne traiter que les accusations non soumises. Le Stratège est aussi un joueur ayant sa propre accusation | Accusation manuelle gagnante conservée ; expiration ne remplace pas une accusation existante ; reprise CAS actuelle bornée dans cette fenêtre |
| `ACCUSATION_WINDOW` / intervention du `STRATEGIST` (sous-décision, pas phase protocole) | Pas de durée dédiée ; 25 s seulement via la phase D | Décision privée distincte ; **partage proposé** de l'échéance d'accusation | Même commit d'ouverture après révélation ; uniquement si rôle présent, charge > 0 et réponse non verrouillée | Commit STRATEGIST_INTERVENE ou STRATEGIST_PASS ; clôture après toutes les décisions. PASS_ACCUSATION seul n'arrête pas cette sous-décision | `strategistPassIntervention`, sans charge ; ne pas rejouer une intervention déjà verrouillée | **L6 explicite LOCKED**, L5, C | Un seul rôle Stratège s'il est attribué. Deux décisions logiques pour ce joueur ; aucune sous-fenêtre supplémentaire de 25 s proposée | Intervention manuelle gagnante conservée. Le fallback de l'accusation ne doit pas masquer l'intervention encore attendue, et réciproquement |
| `TRUTH_PHASE` / Instant de Vérité | 90 s, D | Échéance commune de phase, soumissions individuelles | Commit d'entrée en TRUTH_PHASE après ROUND_END manche 9 | Pour un joueur : commit SUBMIT_TRUTH ou soumission de timeout ; pour tous : dernière soumission, puis finalisation | `timeoutTruth` : soumission vide `locked:true`, `timedOut:true` ; absences d'hypothèses incorrectes. Finalisation existante après dernière soumission | L7, L1, C ; architecture L2 | Neuf soumissions indépendantes ; aucune révélation après seulement une à huit réponses | Soumission manuelle/fallback : une seule gagnante. Calcul final en erreur : aucun CAS partiel ; signaler l'erreur, ne pas boucler silencieusement |

Le partage d'une date commune ne fusionne pas les décisions. Les joueurs déjà prêts/verrouillés restent exclus des fallbacks ; leur décision peut permettre une sortie de phase avant la date limite. Les décisions non terminées restent temporisées même si le joueur est connecté. Une déconnexion/reconnexion ne redonne pas de temps dans la proposition.

## 4. Autres phases : couverture exhaustive

« — » signifie **aucune durée ni source de durée dans D**, aucun `arm` métier, aucun fallback de timeout défini pour cette phase dans C. Pour les phases automatiques, l'entrée/sortie ci-dessous décrit le traitement normal, pas un chronomètre à créer. Source A pour les résolutions automatiques ; L2 pour le CAS et la confidentialité. Il n'existe pas de source LOCKED autorisant un nouveau fallback dans ces lignes.

| Phase exacte | Durée/source | Démarrage d'un chronomètre | Arrêt/remplacement d'un chronomètre | Traitement normal / action de timeout | Source de l'action automatique | Plusieurs joueurs | Conflit avec commande en cours |
|---|---|---|---|---|---|---|---|
| `LOBBY` | — | Aucun défini | Sans objet | Attente/création ; aucun fallback | Aucun contrat de timeout identifié | Pas d'auto-ajout de joueur absent | Aucun timer autorisé à concurrencer la gestion du lobby |
| `GAME_SETUP` | — | Aucun défini | Sans objet | Pas de fallback ; phase déclarée, pas de branche dédiée de l'orchestrateur courant | Type protocole, pas règle de timeout | Aucun choix automatique déduit | Ne pas inventer une transition en cas de blocage |
| `SECRET_BRIEFING` | — | Aucun défini | Sans objet | Pas de fallback ; chemin de démarrage existant | M2.1, pas règle de timeout | Identités privées | Aucun timer ne doit forcer une révélation |
| `MISSION_DRAFT` | — | Aucun défini | Sans objet | Choix et verrouillage des missions ; **aucune sélection automatique définie** | Moteur et M2.1/M2.2, pas règle de timeout | Un absent peut encore bloquer cette étape ; arbitrage séparé requis | Ne pas utiliser le PASS de PREPARATION pour choisir des missions |
| `ROUND_START` | — | Aucun | Sans objet | `beginRound` : revenus et entrée PREPARATION | A, règles de manche existantes | Mise à jour collective dans un état | Même CAS que la transition déclenchante, pas de revenus par joueur/timer |
| `MILITARY_REVEAL` | — | Aucun | Sans objet | `revealMilitaryActions` puis fenêtre d'accusation | A, L4 | Révélation selon les projections autorisées | Pas de délai artificiel ; effets de révélation atomiques |
| `INTEL_RESOLUTION` | — | Aucun | Sans objet | `resolveIntel` | A, moteur renseignement existant | Tentatives déjà programmées ; aucune nouvelle réponse client attendue | Pas de timer livrant prématurément un renseignement |
| `COMBAT_VALIDATION` | — | Aucun | Sans objet | `validateCombats` | A | Combats de la manche | Résolution avant CAS ; pas de fallback qui saute un combat |
| `COMBAT_SNAPSHOT` | — | Aucun | Sans objet | `snapshotCombats` | A | Instantanés authoritative | Pas de chronomètre individuel de force/défense |
| `COMBAT_RESOLUTION` | — | Aucun | Sans objet | `resolveCombats` | A | Ensemble des combats admissibles | CAS unique ; aucun second calcul sur expiration |
| `TRANSFER_RESOLUTION` | — | Aucun | Sans objet | `resolveCombatTransfers` | A | Transferts calculés | Ne pas répéter les transferts |
| `DEFERRED_EFFECTS` | — | Aucun | Sans objet | `resolveDeferredEffects` | A | Pouvoirs/effets différés existants | Ne pas remplacer une condition de pouvoir par un timeout |
| `ACCUSATION_RESOLUTION` | — | Aucun | Sans objet | `resolveAccusations` ; ce n'est pas une nouvelle fenêtre de choix | A, L5 | Accusations précédemment verrouillées | Pénalités/récompenses appliquées une fois |
| `ROUND_CLOSING` | — | Aucun | Sans objet | `closeRound` | A | Fermeture collective | Même transaction logique ; pas de double récompense |
| `INTEL_DELIVERY` | — | Aucun | Sans objet | `deliverIntel` dans les carnets privés | A | Livraisons aux destinataires uniquement | Aucune nouvelle échéance de consultation ; livraison unique |
| `ROUND_END` | — | Aucun | Sans objet | `advanceRoundEnd` vers ROUND_START ou TRUTH_PHASE | A, transitions M4.6 existantes | Transition commune | Pas de reprise automatique d'un ancien snapshot arrêté ici, ni nouvelle opération admin implicite |
| `FINAL_SCORING` | — | Aucun | Sans objet | `resolveFinalScoring` | A | Neuf scores, seulement après fin des Vérités | Erreur métier : pas de sauvegarde partielle ni contournement par timeout |
| `DEBRIEF` | — | Aucun | Sans objet | `revealDebrief` → GAME_ENDED | A | Débrief de fin | Pas de fenêtre temporisée de révélation nouvelle |
| `GAME_ENDED` | — | Aucun | Tous les timers de la partie doivent être retirés | Aucune action de timeout | État terminal, A | Résultats finaux | Toute ancienne expiration doit être inopérante |

Cette matrice couvre les 24 phases du protocole, avec deux sous-décisions distinguées pour ACCUSATION_WINDOW. Aucun délai de combat, de livraison de renseignement ou d'accusation « finale » distinct de TRUTH_PHASE n'est ajouté.

## 5. Arbitrages produit proposés

### P1 — Durées et portée

**Recommandation à valider :** conserver provisoirement les cinq valeurs existantes comme configuration explicite de développement, sans les qualifier de durées LOCKED définitives. Valider simultanément les déclencheurs des tableaux : échéance commune pour PREPARATION/MILITARY_PROGRAMMING/ACCUSATION_WINDOW/TRUTH_PHASE, tour individuel pour MARKET, intervention du Stratège parallèle sous la même échéance que l'accusation.

Conséquences : un Marché à neuf joueurs peut consommer jusqu'à neuf délais de 20 s, hors latences ; une phase simultanée n'accorde pas neuf fois son délai. Une réponse individuelle n'allonge pas le temps des autres. Les 90 s du formulaire Vérité restent une valeur de prototype à évaluer, pas une recommandation d'équilibrage démontrée. Valider l'autre option (durées différentes ou sous-délai Stratège distinct) nécessite des valeurs explicites avant codage.

### P2 — Temps pendant l'arrêt serveur

| Option | Conséquence | Conditions |
|---|---|---|
| **A — Le temps continue (recommandation technique minimale)** | Une échéance absolue déjà dépassée est traitée à la reprise, même si le joueur n'a pu agir pendant la panne ; aucun nouveau délai gratuit | Acceptation produit explicite de ce coût de disponibilité ; heure serveur fiable ; échéances persistées |
| B — Pause pendant l'indisponibilité | Préserve le temps de jeu, mais oblige à déterminer le début de l'indisponibilité et le temps restant après crash | Politique de pause/reprise et mécanisme persistant supplémentaire ; le simple nettoyage SIGTERM ne couvre pas un crash |
| C — Délai complet à chaque redémarrage | Facile à comprendre mais prolonge arbitrairement le temps et rend les redémarrages exploitables | Déconseillé comme règle automatique générale ; éventuelle mesure opérateur explicite seulement |

Pour A, recommandation complémentaire : rattraper **uniquement les décisions dont l'échéance enregistrée est dépassée**. Les nouvelles fenêtres créées par ce rattrapage commencent au nouveau commit et disposent de leur délai entier. Ne pas simuler rétroactivement neuf manches pendant une panne. Un nouveau tour Marché après reprise ne doit pas hériter d'un départ fictif situé pendant l'arrêt. Ces conséquences sont à valider, non implémentées.

### P3 — Snapshots historiques sans échéance

**Recommandation :** ne déduire aucune date depuis `updated_at`, la version, la présence ou le dernier message. Refuser l'activation automatique des timeouts pour cette fenêtre historique et fournir un diagnostic administratif explicite. Prévoir ultérieurement une activation opérateur avec partie/version ciblées et prévisualisation ; si l'opérateur accorde un délai complet, en faire une décision enregistrée une seule fois, pas un comportement de chaque reconnexion.

Conséquences : les parties historiques restent intactes mais peuvent rester bloquées jusqu'à cette intervention. Cette opération n'est ni développée ni exécutée ici ; MAIN et TEST ne deviennent pas implicitement éligibles aux timeouts. Il faut valider si un nouveau délai est autorisé ou si la reprise exige une autre consigne opérateur.

### P4 — Persistance authoritative

**Recommandation à autoriser avant implémentation :** conserver côté serveur l'identité de fenêtre/décision, sa portée (phase ou tour), manche, phase, joueur/tour si nécessaire, instant de départ et échéance absolue ; garder la politique applicable à cette fenêtre stable même si la configuration future change. Choix de représentation exact à examiner dans un incrément technique dédié : pas de nouveau schéma adopté par ce document.

Écriture atomique avec le CAS qui ouvre/remplace/clôt la fenêtre. Aucune date authoritative venant du navigateur. L'heure n'a pas sa place dans les fonctions pures de règle : elle doit être fournie par l'orchestration serveur. Aucun détail privé de pouvoir/accusation n'est nécessaire pour identifier publiquement une phase ; les métadonnées internes ne doivent pas être projetées sans contrat autorisé.

Conséquences : extension du snapshot interne et tests de compatibilité/restauration nécessaires, même si aucune nouvelle colonne SQL n'est requise avec JSONB. **Absence de migration SQL ne signifie pas absence de changement du schéma de l'état.** Aucune modification de GameView ou du protocole client n'est requise par principe pour le raccordement serveur seul.

### P5 — Commande manuelle au même instant

**Recommandation minimale à valider :** conserver l'arbitrage par CAS : commande et timeout peuvent être engagés, un seul effet de décision est accepté ; le perdant recharge l'état. Un timeout ne s'engage qu'une fois l'échéance authoritative atteinte. Si la commande a déjà verrouillé la décision, aucun fallback ne la remplace.

Conséquence à accepter : sans nouvelle règle d'admission temporelle, une commande arrivée après la date mais avant le commit du timeout peut gagner. Il n'existe pas aujourd'hui de priorité garantie fondée sur l'instant de clic, de réception réseau ou sur une horloge client. Si le produit veut une clôture stricte à l'heure serveur ou une priorité à certaines commandes déjà reçues, il faut la décider avant d'ajouter des rejets temporels au traitement des commandes. Cette option dépasse un simple branchement de timer.

### P6 — Multiprocessus

**Recommandation de portée minimale :** une seule instance propriétaire de l'ordonnancement d'une partie. Valider cette contrainte d'exploitation ou demander une coordination partagée avant de promettre la haute disponibilité multiprocessus.

Le CAS reste obligatoire même avec un propriétaire unique. Avec plusieurs schedulers, il empêche deux commits de la même version mais ne garantit ni une horloge cohérente, ni l'unicité d'autorité, ni la reprise d'un timeout perdant. La contrainte doit être démontrable, pas seulement supposée parce que deux ports existent. Aucun verrou distribué ou mécanisme d'élection n'est proposé comme déjà disponible.

## 6. Protections techniques à valider pour le futur incrément

| Situation | Protection requise / conséquence | État actuel |
|---|---|---|
| Expiration prématurée | Recharger la fenêtre et vérifier `now >= échéance` avant engagement ; si réveil trop tôt, attendre le reliquat | `applyTimeout` ne contrôle pas l'heure ; contrôle aujourd'hui délégué au scheduler non raccordé |
| Ancien timer après phase, manche ou tour suivant | Comparer identité de fenêtre, phase/manche et tour/joueur actif ; callback obsolète sans effet | Contexte phase/manche capturé uniquement en accusation par `arm` ; insuffisant ailleurs |
| Reconnexion ou écriture de présence | Même échéance, aucune remise à zéro ; conflit de version réconcilié sans perdre l'expiration | Présence utilise CAS, échéance inexistante |
| Deux expirations de la même décision | Après le premier commit, constater décision verrouillée ; aucune seconde application | Verrous moteur/CAS existants ; gestion uniforme de fenêtre à ajouter |
| Plusieurs joueurs expirent ensemble | Traiter les décisions encore attendues depuis l'état frais, séquentiellement par partie ; conserver la date d'origine après conflit | Reprises bornées seulement pour ACCUSATION_WINDOW ; autres callbacks peuvent être perdus après CAS refusé |
| Commande manuelle en cours | Politique P5 ; un seul CAS gagnant ; ne pas annuler une commande déjà acceptée | CAS et verrous disponibles ; pas de priorité temporelle supplémentaire |
| Restauration | Relire les métadonnées persistées, réarmer le temps restant ou traiter les retards selon P2 ; ne pas réécrire au simple GET | Échéances absentes ; aucun raccordement |
| Arrêt avec timer/callback actif | Arrêter nouveaux engagements, annuler handles, suivre/attendre opérations déjà engagées avant fermeture du dépôt | `cancel`/`cancelGame`, pas de stop global ni suivi complet |
| Erreur de résolution ou stockage | Pas de CAS partiel ; remontée contrôlée et reprise identifiée, pas boucle silencieuse ni saut de phase | Atomicité de résolution existante ; traitement d'erreur du callback incomplet |
| Changement de configuration | Fenêtre déjà ouverte conserve sa date ; nouvelle configuration pour fenêtres suivantes seulement | Aucun contrat d'échéance persistée |

Annuler un timer ne retire pas un effet déjà commis. L'identité de fenêtre doit être distincte de la seule `gameVersion` : celle-ci change aussi lors de décisions d'autres joueurs et de présence. Aucune de ces protections ne doit révéler une accusation, un rôle ou un renseignement privé.

## 7. Liste de validation attendue

1. Approuver ou remplacer les cinq durées et les points de départ/arrêt de la matrice ; confirmer l'échéance commune du Stratège et des accusations.
2. Choisir P2 A/B/C, et la règle proposée des nouvelles fenêtres après rattrapage.
3. Autoriser ou refuser le nouveau délai explicite pour une fenêtre historique sans échéance ; pas d'activation implicite de MAIN/TEST.
4. Autoriser l'extension interne persistée P4 et sa compatibilité, avant tout code de raccordement.
5. Choisir CAS premier commit gagnant ou clôture temporelle stricte selon P5.
6. Confirmer le propriétaire unique par partie ou demander une coordination multiprocessus.

Les protections de la section 6 devront ensuite être vérifiées par horloge contrôlée et banc réseau isolé. Les phases sans fallback, notamment MISSION_DRAFT, restent hors automatisation : une éventuelle règle d'absence à cet endroit constitue une décision séparée. Ce raccordement, même réalisé, ne suffirait pas à garantir une partie complète sans aucun joueur au brouillon de missions.

## 8. Vérifications et périmètre de 135.B

Lecture des contrats et du code uniquement, puis création de ce rapport. Aucun code, règle LOCKED, lanceur ou configuration modifié. Aucun scheduler raccordé. Aucun accès PostgreSQL partagé, aucune interaction avec MAIN/TEST, aucune commande de jeu ni redémarrage.

Pas de nouvelle exécution de tests : modification documentaire seule. Les résultats **644 Vitest, 51 ciblés et TypeScript réussis** sont ceux de l'étape 135 ; ils ne sont ni une exécution 135.B ni une validation d'un scheduler raccordé.

Arrêt pour validation avant implémentation.
