# 141.S — Tentative privée de sabotage militaire dans React

Date : 6 novembre 2026. **Implémentation et vérifications terminées sur le banc mémoire isolé, présentées pour validation utilisateur.** STOP avant l'étape suivante. Aucune certification globale du MVP navigateur.

## 1. Bilan et préflight

SABOTEUR_MILITARY est raccordée dans React. Le nouvel état privé restitue seulement la manche et le joueur ciblé, même après réparation. Pour les nouvelles parties, une tentative valide consomme un jeton et le verrou, qu'un effet soit applicable ou non ; aucune information de réussite effective n'est renvoyée au Saboteur.

Sources : rapports O/P/Q/R/M, préflight S, [étude 141.S-R2](../security/ARBITRAGE-SABOTAGE-MILITAIRE-141S-R2.md), arbitrages utilisateur R1 et R2.1–R2.6, contrat M2.8, Game Core/protocole/projection/service/transport/React et tests de réparation/confidentialité/idempotence. Le cahier V1 autonome reste non localisé ; sa lecture originale n'est pas revendiquée.

Le préflight confirme un versionnement existant dans GameState, fixé par createGame et conservé à la restauration. Aucun besoin de migration ou de scheduler. Le lanceur restaure une partie existante sans passer par la branche de création ; ce chemin n'a pas été modifié.

## 2. Décisions LOCKED appliquées

| Décision | Implémentation |
|---|---|
| R2.1 | Tentative valide : un jeton partagé consommé, même avec zéro pile admissible |
| R2.2 | saboteurUsedThisRound true dans les deux branches acceptées |
| R2.3 | Intention, jeton, verrou et éventuel effet réunis dans le même candidat, bump unique et CAS existant |
| R2.4 | Même ACK/vue propre/version/messages avec ou sans effet ; aucun champ de résultat, pile ou réparation communiqué au Saboteur |
| R2.5 | Quatre versions historiques : ancien refus NO_ELIGIBLE_ACTIVE_CARD sans coût conservé |
| R2.6 | Nouvelle version par défaut uniquement à la création ; aucune conversion à la restauration |

Ces décisions sont inscrites dans docs/decisions/DECISION-LOG.md. Le statut de proposition de l'étude R2 est remplacé par ces arbitrages explicites, pas par une décision de l'implémentation.

## 3. Versionnement nouveau/historique

Nouvelle constante : `PRIVATE_SABOTAGE_RULESET_VERSION = "ANT_MVP_1_PRIVATE_SABOTAGE"`. createGame l'utilise par défaut. Le type RulesetVersion et les helpers sont étendus ; la nouvelle version conserve les contrats antérieurs de couverture générée, désinformation générée et Ordre public sans auteur.

| Version persistée | Sabotage sans pile admissible |
|---|---|
| ANT_MVP_1 | Refus sans dépense |
| ANT_MVP_1_SERVER_COVER | Refus sans dépense |
| ANT_MVP_1_SERVER_IDENTITIES | Refus sans dépense |
| ANT_MVP_1_PUBLIC_GENERAL | Refus sans dépense |
| **ANT_MVP_1_PRIVATE_SABOTAGE** | **Tentative acceptée, jeton/verrou consommés, aucun effet** |

Le mode est lu depuis le snapshot, jamais choisi par une commande joueur. Aucun chemin de commande ou restauration ne réécrit cette valeur. Le test de restauration vérifie même objet/JSON inchangé et absence d'appel à l'entropie de création pour chaque ancienne version. Une nouvelle partie créée par le factory serveur reçoit la nouvelle règle ; aucune option du catalogue officiel n'est activée par défaut.

Les tests de couverture et Général qui vérifiaient littéralement l'ancienne version par défaut ont été adaptés à la nouvelle valeur exacte. Leurs assertions métier restent conservées. Les tests historiques explicites continuent à vérifier les anciennes politiques.

## 4. Contrat et commit authoritative

Commande existante : `SABOTEUR_MILITARY {targetPlayerId}`. Rôle SABOTEUR, PREPARATION avant ready ; autre joueur existant, jeton disponible et aucun sabotage déjà utilisé cette manche. Ces gardes indépendantes de l'éligibilité cachée sont inchangées et restent des refus sans mutation.

Trois jetons initiaux partagés avec les sabotages Marché ; maximum un sabotage/manche. Le plafond de deux usages Marché reste distinct. Aucune pièce ou énergie supplémentaire. Le marqueur reste −2 Force, sans cumul, choisi aléatoirement serveur parmi les piles non sabotées lorsqu'il en existe. Réparation inchangée : propriétaire, PREPARATION avant ready, une pièce, sans remboursement au Saboteur.

Dans saboteurMilitarySabotage :

1. Gardes personnelles/publiques existantes.
2. Évaluation interne de la liste des piles non sabotées ; refus de liste vide uniquement sous les anciennes versions.
3. Tirage interne si la liste est non vide ; aucun tirage et aucune pile modifiée sinon.
4. Construction d'un **seul candidat** : charge −1, verrou et décision personnelle dans tous les cas acceptés, éventuel marqueur dans le même objet.
5. Le service ajoute processedCommands, orchestre les transitions/délais existants et effectue un CAS contre la version source. Diffusion uniquement après réussite.

L'ordre des opérations locales pures ne publie rien entre ces étapes. Il n'existe pas d'état « accepté » durable avant la résolution, de second commit, de résolution différée ou de nouveau timer.

Le replay d'un ID accepté est reconnu avant la version : pas de nouveau tirage, débit ou effet. **Une tentative acceptée sans effet ne recommence jamais son évaluation après une réparation ultérieure**, y compris après restauration. Un CAS perdant ne sauvegarde ni ne publie le candidat.

## 5. État privé R1 et projection

État optionnel dans RoleRuntimeState :

```ts
saboteurMilitaryDecision?: {
  round: number;
  targetPlayerId: PlayerId;
} | undefined;
```

Renseigné dans le candidat de toute acceptation, jamais après refus. Réparation indépendante ; beginRound efface seulement cette décision de manche et réinitialise le verrou, sans recharger les jetons ou modifier la durée du marqueur.

Projection optionnelle OwnPrivateView :

```ts
militarySabotage?: { round: number; targetPlayerId: PlayerId };
```

Uniquement au Saboteur propriétaire et pour la manche correspondante. Pas de stackId, carte, composition, statut APPLIED/NO_EFFECT, consommation du marqueur ou réparation. Aucune reconstruction depuis les piles adverses. Aucune nouvelle donnée publique ou historique tiers.

Ancienne sauvegarde sans ce champ : décision indisponible, même si un marqueur subsiste. Les jetons et verrous existants restent la source de disponibilité. Aucune charge, intention passée ou réussite d'effet inventée.

## 6. React finalisé

MilitarySabotagePanel en PREPARATION uniquement au Saboteur : adversaires publics, confirmation explicite, jetons/verrou partagés, pending et garde synchrone contre les doubles clics. Aucun filtrage local par pile, Force ou identité secrète. Aucun choix de pile.

Le texte de confirmation précise la dépense à l'acceptation même sans effet. Succès affiché : **« Tentative de sabotage acceptée »**, jamais une preuve qu'une pile a effectivement été sabotée. Décision restaurée : manche/cible, pas état courant du marqueur.

main réutilise submitCommand/sendRecoverableCommand/CommandRecovery. Refus de version : vue actualisée et nouvelle confirmation. ACK incertain : resynchronisation et récupération explicite avec même commandId, expectedGameVersion et payload. Pending partagé libéré au règlement. La clé partie/manche/joueur restaure correctement les brouillons ; après rechargement, le verrou vient de GameView.

Les refus historiques restent traités, notamment NO_ELIGIBLE_ACTIVE_CARD sur les anciennes parties. Le nouveau contrat ne produit pas ce refus pour une cible valide. Les styles military-panel/military-confirmation existants sont conservés, sans refonte ni dépendance.

## 7. Oracle : preuve rouge puis correction réelle

Avant correction, le test conservé **does not reveal a hidden repair through acceptance/refusal after the round lock resets** a été relancé et a réellement échoué : mêmes vues initiales/version213, puis acceptation214 contre refus213.

Après changement de règle versionné, **le corps et les assertions de ce test sont inchangés**. Les fixtures créent désormais naturellement une nouvelle partie avec la nouvelle version. Le test passe : les deux tentatives sont acceptées avec même version et coût. Aucun masquage de gameVersion, neutralisation d'ACK ou suppression d'assertion.

Les tests qui vérifiaient un refus sur pile vide/toutes piles sabotées ont été conservés sous une version historique explicite ; de nouveaux tests vérifient l'acceptation sans effet sur la nouvelle version. Le risque historique est préservé et documenté, pas déclaré corrigé rétroactivement.

## 8. Matrice de confidentialité

| Surface / destinataire | Preuves exécutées |
|---|---|
| Saboteur, pile admissible ou non | ACK complet, GameView, charge/verrou/intention, version et reçu duplicate identiques |
| Pile tirée | Deux tirages différents : mêmes vues complètes Saboteur/tiers et même version ; aucune donnée de pile dans la décision |
| Réparation pendant la manche | Même décision personnelle avant/après ; vues Saboteur/tiers indiscernables d'un commit privé équivalent |
| Réparation après verrou réinitialisé | Test rouge initial désormais vert sous nouvelle règle, coût et réponse égaux |
| Tiers non affectés | Mêmes contenus, nombre et ordre des GAME_VIEW et reçus propres de sondes ; aucun événement/historique révélateur |
| Joueur ciblé | Voit légitimement son propre marqueur/sa réparation et sa dépense de réparation. Cette différence d'effet autorisée n'est pas masquée dans ownStacks |
| Reconnexion/restauration | Mêmes intentions/charges ; replay original duplicate ; absence d'effet non révélée à la reconnexion |
| Anciennes versions | Ancienne acceptation/refus et économie conservées ; oracle historique non corrigé par choix LOCKED |

Comparaisons service et réseau à états observables initiaux équivalents. Pour les parties réseau fictives distinctes, seul gameId est normalisé, jamais gameVersion ou contenu des messages. Aucun nouveau résultat public ; processedCommands contient l'ID une seule fois.

Ce sont des garanties sur les surfaces testées, pas une certification contre les microtimings CPU/réseau ou toute inférence contextuelle à partir des résultats de combat futurs. Le rôle et les résultats finaux suivent les fenêtres existantes. Les informations propres de la victime restent accessibles à elle.

## 9. Tests réellement exécutés

| Vérification | Résultat |
|---|---|
| Test rouge inchangé avant correction | **1 échec**, 22 hors filtre ; écart214/213 conservé comme preuve |
| Même test après correction | **1 réussite**, mêmes assertions |
| Ciblage final moteur/React/Général/couverture | **116 réussis, 0 échec** : 32 + 15 + 40 + 29 |
| Suite complète Vitest | **1 283 réussis, 0 échec**, 71 fichiers, 23,58s |
| TypeScript `tsc --noEmit` | Réussi, aucune émission |
| Passe WebSocket dédiée + reconnexion réseau | **27 réussis, 0 échec** : 24 + 3 |
| Chrome desktop/mobile | **4 réussis, 0 échec**, 1,8min |

**49 nouveaux tests Vitest depuis R** : 32 moteur/service/projection, 15 React, deux scénarios réseau. Quatre nouveaux parcours Chrome hors total Vitest. Les chiffres de ciblage/réseau sont des sous-ensembles réexécutés, pas des tests à additionner au total de la suite.

Couverture nouvelle : zéro pile et toutes piles sabotées, absence de tirage/effet dans ces cas, coût/verrou/décision uniques, refus personnels/publics sans mutation, ancien contrat sur quatre versions, création/restauration sans conversion, reprise après réparation sans nouveau tirage, CAS concurrent/perdant, reset réel de manche, timeout sans tentative, historique absent et indépendance du choix de pile.

La première passe de non-régression a signalé une attente littérale de l'ancienne version par défaut dans general141.test.ts. L'attente exacte a été mise à jour vers la nouvelle constante ; contrôles métier et versions historiques conservés. L'attente équivalente de cover141.test.ts a aussi été adaptée. Aucun échec de confidentialité après la correction R2, aucun test supprimé, désactivé ou affaibli.

Les défauts techniques du lot partiel précédent — préfixe du nouvel identifiant réseau corrigé — ne sont pas présentés comme une fuite ou comme un résultat final. Les scénarios réseau corrigés sont désormais réellement exécutés et verts.

Toutes les non-régressions Vitest et WebSocket des pouvoirs O à R sont exécutées dans ces passes. Leurs anciens scripts Chrome n'ont pas été relancés dans ce lot ; aucune affirmation contraire.

## 10. WebSocket réel et Chrome

WebSocket3102 : deux parties fictives comparant pile admissible/toutes piles déjà sabotées, ACK complets et publications, ACK ignoré au gestionnaire client, remplacement de connexion, fermeture tardive, original-envelope replay, restauration et duplicate. Deuxième scénario compare réparation/PASS privé équivalent, même décision propre avant/après, absence de fuite vers tiers.

Chrome local : vrai React5174 → WebSocket3102 → service/moteur → projection, sans acceptation injectée dans React. Serveur de fixture mémoire existant officer-server.mjs réutilisé, catalogue officiel explicitement activé, seed133 et distribution légale par entropie contrôlée. Bots pour draft/manche initiale ; trois pages pour Saboteur, victime et tiers. Aucune partie persistante.

Deux scénarios chacun en desktop1440×900 et mobile émulé390×844 :

1. Victime avec une pile : tentative acceptée, reconnexion avant réparation, réparation depuis son vrai RepairPanel, reconnexion du Saboteur après réparation ; décision toujours conservée, sa vue privée inchangée.
2. Victime sans pile : tentative acceptée et jeton consommé, aucun marqueur, même message générique/charge/verrou/intention restaurés ; aucun résultat d'absence d'effet affiché.

Dans chaque parcours : sélection/confirmation, conflit de version provoqué par une vraie commande concurrente, refus sans dépense, nouvelle confirmation, double clic, ACK accepté perdu au transport, resynchronisation, récupération originale et duplicate. Trois enveloppes constatées : refusée, acceptée, retransmission identique de l'acceptée. Aucune erreur JavaScript ; absence de débordement horizontal vérifiée sur les trois pages.

Quatorze captures dans artifacts/step141S :

- `{desktop,mobile}/with-repair/01-confirmation.png`, `02-refused.png`, `03-reconnected.png`, `04-after-repair.png` ;
- `{desktop,mobile}/no-effect/01-confirmation.png`, `02-refused.png`, `03-reconnected.png`.

[Confirmation mobile](../../artifacts/step141S/mobile/with-repair/01-confirmation.png) et [reconnexion desktop sans effet](../../artifacts/step141S/desktop/no-effect/03-reconnected.png) inspectées : lisibilité, boutons et DA sombre conservés, aucune indication de réussite effective. Résultats dans artifacts/step141S/results.

Ce n'est pas une campagne de neuf personnes jouant neuf manches dans Chrome, ni un téléphone physique. Les règles de combat et scores restent couvertes par la suite métier, pas par une simulation d'affichage de résultats.

## 11. Fichiers créés et modifiés sur l'ensemble de S

Créés :

- apps/client/src/MilitarySabotagePanel.tsx ;
- apps/client/src/military-sabotage.test.tsx ;
- apps/server/src/military-sabotage141.fixture.ts ;
- apps/server/src/military-sabotage141.test.ts ;
- tests/browser/military-sabotage.browser.mjs.

Modifiés :

- packages/game-data/src/index.ts : nouvelle version et héritage des politiques existantes, aucun contenu de carte modifié ;
- packages/game-core/src/index.ts : état personnel R1, reset/projection, branche versionnée de tentative privée ;
- packages/protocol/src/index.ts : deux champs de décision personnelle via militarySabotage ;
- apps/client/src/main.tsx : panneau et commande récupérable, message de tentative ;
- apps/server/src/official-market-network.test.ts : deux scénarios S ;
- apps/server/src/cover141.test.ts et general141.test.ts : attentes exactes du nouveau défaut ;
- docs/decisions/DECISION-LOG.md : décisions R2.1 à R2.6 ;
- docs/ux/POUVOIR-REACT-141S.md : présent rapport.

L'étude docs/security/ARBITRAGE-SABOTAGE-MILITAIRE-141S-R2.md reste le document d'arbitrage antérieur. Artefacts sous artifacts/step141S. Aucun lanceur historique, scheduler, persistance PostgreSQL, dépendance, catalogue ou prix Marché modifié.

## 12. Isolation finale

| Port | Relevé final en lecture seule |
|---|---|
| MAIN3000 | En écoute PID7336, inchangé par rapport au relevé avant réseau/Chrome |
| TEST3001 | En écoute PID5860, inchangé |
| Client historique5173 | En écoute PID18360, inchangé |
| 3102/5174 | Aucun listener ; libération également vérifiée par les finally des parcours Chrome |

Aucun processus Node de test/lanceur isolé/Vitest/Playwright résiduel détecté. Seuls les processus créés pour le banc ont été arrêtés. Aucun accès aux parties/snapshots MAIN/TEST ou PostgreSQL partagé, aucune commande sur ces instances, aucun redémarrage historique. Imports pg interdits dans les tests concernés ; variables PostgreSQL exclues des enfants navigateur ; tests SQL préexistants simulés, aucune base réelle.

Aucune migration, installation, activation multiprocessus ou modification de scheduler. Aucun déploiement ou activation de cette fonctionnalité sur MAIN/TEST. Aucun secret publié.

## 13. Risques résiduels et inventaire final

L'oracle est fermé pour la nouvelle politique selon les observations testées. **Les parties historiques conservent intentionnellement l'ancien contrat et son risque d'inférence** ; aucune correction rétroactive ou certification de confidentialité historique revendiquée. Les données personnelles absentes ne sont pas réparées.

CommandRecovery reste en mémoire de page ; un rechargement restaure l'état serveur, pas une file durable de commandes. Les garanties PostgreSQL réel/multiprocessus, scheduler historique et campagne complète de neuf clients restent hors lot. Le cahier original non localisé reste une limite documentaire.

| Commande inventoriée en 141.O | État dans le code testé |
|---|---|
| DIPLOMAT_PROTECT | Accessible dans React, O |
| SOLDIER_BOOSTED_ATTACK | Accessible dans React, P |
| SPY_CLANDESTINE_INTEL | Accessible dans React, Q |
| INTEL_OFFICER_REPLACE_MISSION | Accessible dans React, R |
| SABOTEUR_MILITARY | **Accessible dans React, S ; nouvelle politique privée et contrat historique testés** |

**Oui, les cinq commandes de cet inventaire sont désormais accessibles dans React. Cela ne certifie pas globalement le MVP navigateur**, ni les autres interactions partiellement couvertes par l'audit M, ni les instances existantes non redémarrées.

Prochaine étape proposée, après validation explicite : audit court de complétude actualisé puis protocole de campagne E2E multi-joueurs complète, avec critères d'acceptation et limites de persistance séparés. Aucune de ces étapes n'est engagée.

**STOP après 141.S et ce rapport. Attendre validation utilisateur.**
