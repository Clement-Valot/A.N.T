# 141.X — Instant de Vérité : ACK perdu et reconnexion

7 novembre 2026. Reprise après arbitrage utilisateur **141X-R1**. **141.X terminée techniquement, proposée à validation utilisateur.**

## 1. Scoring et arbitrage 141X-R1

Le premier préflight a arrêté le lot : le cahier 141.X disait « +1 PM / −1 PM » par réponse, alors que les sources authoritative distinguent le brut des PM finaux. 141X-R1 préserve M2.13 et interprète provisoirement cette phrase comme **±1 point brut**. Aucun contrat de gameplay n'est modifié.

| Source vérifiée | Contenu et priorité |
|---|---|
| Cahier V1 autonome | Non localisé dans le dépôt ; aucune comparaison directe de son original revendiquée. |
| `docs/technical/M2.10-truth-final-scoring-debrief.md` | Contient encore « formula floor(raw * 5 / 24), capped naturally by raw <= 24 » malgré raw maximum 16, et « Timeout submits no guesses, therefore scores 0 ». Le dénominateur 24 est explicitement remplacé par les décisions du 04/10 et M2.13 ; le timeout donne 0 PM, avec brut −16 dans le code actuel. Ce document historique ne prime pas sur ces sources postérieures. |
| `docs/decisions/DECISION-LOG.md`, 04/10, « scoring correction LOCKED » et « combined-answer correction (supersedes prior Truth entries) » | Brut −16..16 ; +2/0/−2 par adversaire ; aucun bonus combiné ; conversion sur 5, dénominateur 16. Les anciennes valeurs max 24 sont remplacées. |
| `docs/technical/M2.13-game-core-lock.md`, Truth ; verrouillage du 06/10 au journal | « MVP-9 raw range = -16..16. TruthPM is 0 for raw <= 0, otherwise max(1, floor(raw*5/16)). » |
| `packages/game-data/src/index.ts`, `truthPm` | Conversion identique ; validation de l'intervalle entier −16..16. |
| `packages/game-core/src/index.ts`, `evaluateTruthFor`, `resolveFinalScoring` | ±1 brut par armée/rôle ; conversion puis ajout de truthPM au total. Aucun bonus combiné. |
| `apps/server/src/complete-game.test.ts`, `finalization.test.ts` | Références indépendantes : 16 brut → 5 PM ; −16 → 0 ; mixte 4 → 1 ; égalités et finalisation atomique. Tests réexécutés dans ce lot. |
| 141X-R1 | Décision utilisateur actuelle conservant moteur, conversion et scores historiques ; enregistrée au journal sans réécrire les anciennes décisions. |

La divergence identifiée est terminologique dans le cahier 141.X. Aucune contradiction mécanique restante entre M2.13, les décisions applicables, le code et ses tests. Limite documentaire : original V1 indisponible.

Correction documentaire minimale : nommer les ±1 « points bruts », réserver « PM » à la conversion. Les contrats historiques ne sont pas réécrits.

| Brut | PM convertis |
|---:|---:|
| −16 | 0 |
| 0 | 0 |
| 2 | 1 |
| 4 | 1 |
| 8 | 2 |
| 12 | 3 |
| 16 | 5 |

Ces sept valeurs sont des références explicites dans le nouveau test serveur, pas des attentes recalculées avec la fonction testée.

## 2. Contrat authoritative inchangé

- SUBMIT_TRUTH pendant TRUTH_PHASE : exactement les huit adversaires uniques, chacun avec une armée AIR/NAVAL/LAND et un rôle canonique. Soi-même, cibles absentes, doublons, valeurs invalides et réponses incomplètes manuelles sont refusés.
- Acceptation = verrouillage irréversible. Autre intention refusée TRUTH_ALREADY_SUBMITTED ; même commandId reconnu comme doublon avant le contrôle de version.
- Fenêtre commune **90 s**, échéance authoritative existante. Aucun timer local ne soumet ni ne fait avancer la phase.
- Fallback : verrou sans hypothèses, réponses manquantes incorrectes, −16 brut → 0 PM. Aucun changement du scheduler ou du fallback.
- Huit premières réponses : TRUTH_PHASE. Neuvième réponse ou dernier fallback : FINAL_SCORING → DEBRIEF → GAME_ENDED, même traitement/CAS. Aucune finalisation sur connexion/lecture.
- `GameView.truth.submitted` restaure seulement le propre verrou pendant TRUTH_PHASE/FINAL_SCORING. Les hypothèses acceptées ne sont pas retransmises, même au propriétaire ; l'interface indique leur indisponibilité.
- Identités du débrief uniquement en GAME_ENDED. Aucun calcul local des PM ou du classement.

## 3. Défaillance initiale et correction

Avant : envoi direct de SUBMIT_TRUTH, garde volatile réinitialisée à la reconnexion, sans enveloppe conservée dans le mécanisme partagé.

Après :

1. `submitCommand` utilise `sendRecoverableCommand` : capture immuable du commandId, des hypothèses et de la version d'origine.
2. Confirmation conservée ; garde synchrone et pending commun empêchent doubles clics et nouvelle intention tant que la demande reste à résoudre.
3. Envoi interrompu : demande incertaine. Reconnexion puis récupération **explicite**, jamais un nouvel identifiant pour la même intention.
4. ACK matching exploitable : règlement par CommandRecovery et message succès/refus adapté.
5. `TruthCommandGuard.observe` retire le pending UI obsolète après verrou, sortie de phase ou changement de contexte. L'enveloppe reste récupérable, y compris en GAME_ENDED.
6. Filtrage existant des anciennes connexions et vues périmées conservé. Aucun deuxième mécanisme réseau.

L'enveloppe est en mémoire et liée à la session. Une actualisation complète restaure le verrou mais ne promet ni conservation de l'enveloppe volatile ni restitution des hypothèses non projetées.

## 4. Confidentialité et robustesse

| Observation | Preuves exécutées |
|---|---|
| Propriétaire | Hypothèses opposées : mêmes ACK, versions et vues avant finalisation ; seul le propre submitted est restauré. |
| Cible / tiers | Ni hypothèses, évaluations brutes, identités adverses, classement ou débrief avant GAME_ENDED. |
| Messages | Comparaison des traces complètes et de leur ordre sur vrais WebSocket ; une GAME_VIEW au tiers pour l'acceptation ; rejeu sans nouvel effet. |
| Événements / historiques | Aucun nouveau champ/événement ; comparaison des objets réseau accessibles et des projections restaurées. Aucun journal events fictif ajouté aux tests. |
| Reconnexion / snapshot | Sérialisation JSON et restauration mémoire réelle : verrou et confidentialité conservés. |
| Remplacement pendant CAS | Commande engagée terminée une seule fois ; ACK tardif ancien socket expurgé UNAUTHORIZED/CONNECTION_REPLACED ; récupération idempotente nouveau socket ; fermeture ancienne sans déconnexion du nouveau. |
| Refus | Incomplet, propre cible, doublon, mauvaise phase, déjà verrouillé : snapshot inchangé. CAS perdu : aucune mutation/diffusion partielle. |
| Historique | Trois versions de règles existantes restaurées sans changer leur version ni leur scoring. |
| Timeout | Horloge contrôlée : TRUTH_PHASE à 89 999 ms ; GAME_ENDED à 90 000 ms. Demande jamais reçue : ancienne version refusée. Déjà acceptée : même enveloppe duplicate, aucun recalcul. |

Le verrou personnel est volontairement visible au propriétaire. Les tests comparent des hypothèses différentes à action et contexte observables équivalents, pas soumission contre absence de soumission. Aucune garantie temporelle au niveau des microsecondes revendiquée.

## 5. Vérifications réellement exécutées

Toutes les commandes utilisent pnpm.cmd, sans changement d'ExecutionPolicy ni installation.

| Vérification | Résultat |
|---|---|
| Ciblé : truth.test.tsx, deux truth-recovery141, complete-game, finalization | **70/70** initialement ; test supplémentaire de remplacement pendant commit ensuite vert dans la suite complète. |
| `pnpm.cmd exec vitest run` | **1 417/1 417**, 79 fichiers, aucun échec. **28 nouveaux tests** : 6 client + 19 service/scoring + 3 réseau. |
| `pnpm.cmd exec tsc --noEmit` | Succès, puis succès final après le dernier test. Aucun fichier émis. |
| official-market-network + reconnection-network | **37/37** = 34 + 3, vrais WebSocket mémoire isolés ; également verts dans la suite complète. |
| `pnpm.cmd exec playwright test tests/browser/truth.browser.mjs tests/browser/accusation.browser.mjs tests/browser/strategist.browser.mjs` | **12/12**, Chrome installé, desktop/mobile, 5,3 minutes : 4 nouveaux Vérité + 4 accusations/passage + 4 intervention/passage Stratège. Aucun échec ni correction supplémentaire nécessaire. |

Les sept parcours existants complete-game couvrent notamment tout correct, tout incorrect, mixte, concurrence, dernier timeout et historique Diplomate inconnu sans écriture partielle. Ce sont des tests du service, pas des parcours navigateur.

## 6. Chrome et captures

Deux scénarios Vérité, chacun desktop 1440×900 et mobile 390×844 :

- **early** : vraie commande concurrente rendant la première tentative périmée ; refus ; nouvelle confirmation ; double clic et ACK coupé après acceptation ; reconnexion, verrou restauré et récupération identique ; autres joueurs puis finalisation.
- **last** : huit autres réponses ; même refus périmé préalable ; neuvième réponse provoquant GAME_ENDED ; ACK coupé puis récupération depuis l'écran final.

Lanceurs isolés existants. Les neuf manches de préparation sont jouées par bots WebSocket PASS/EXERCISE, **pas dans React**. Formulaire, confirmation, refus, reconnexion et récupération sont exercés dans le vrai React via transport réel. Seuls les défauts réseau sont provoqués ; aucun résultat authoritative fabriqué.

**Les quatre parcours Vérité ont réussi.** Le premier refus est réellement produit par le service après une autre soumission réseau ; chaque récupération renvoie strictement l'enveloppe précédente. Les tests vérifient trois tentatives réseau : intention périmée, intention acceptée, puis rejeu identique duplicate. Le double clic n'ajoute pas de quatrième intention. L'ancien socket est refusé après remplacement et le nouvel onglet restaure GAME_ENDED. Aucune erreur JavaScript relevée ; absence de débordement horizontal vérifiée sur l'onglet principal et le nouvel onglet.

Le score final projeté du propriétaire est explicitement vérifié à **5 truthPM** pour ses seize hypothèses correctes. L'écran final réel est rendu à partir de GameView ; aucun score synthétique injecté dans React. Les vues reçues avant GAME_ENDED sont contrôlées sans hypothèses, rawScore, évaluations, classement, débrief ou identités adverses.

**16 captures produites** : quatre par scénario et format, dans `artifacts/step141X/{desktop,mobile}/{early,last}/` : `01-confirmation.png`, `02-refused.png`, `03-reconnected.png`, `04-final.png`. Exemples :

- [Confirmation desktop](../../artifacts/step141X/desktop/early/01-confirmation.png).
- [Refus mobile](../../artifacts/step141X/mobile/early/02-refused.png).
- [Verrou restauré mobile](../../artifacts/step141X/mobile/early/03-reconnected.png).
- [Fin après récupération desktop](../../artifacts/step141X/desktop/last/04-final.png).

Revue visuelle effectuée : confirmation desktop, refus et verrou mobile, résultats finaux desktop. Lisibilité correcte, retour de refus explicite, verrou sans choix inventés, contrôles accessibles. Le formulaire mobile nécessite un défilement vertical normal. Aucun formulaire de connexion, jeton ou secret réel dans les captures. Pas de trace navigateur collectée (configuration existante trace off).

## 7. Fichiers du lot

- `apps/client/src/main.tsx` : raccordement récupération, réponses et pending.
- `apps/client/src/truth.ts` : observation du pending UI.
- `apps/client/src/truth-recovery141.test.ts` : six tests garde/enveloppe/contexte.
- `apps/server/src/truth141.fixture.ts` : fixture de phase fictive neuf joueurs, helper de soumission ; pas une simulation des neuf manches.
- `apps/server/src/truth-recovery141.test.ts` : dix-neuf tests scoring, service, confidentialité, CAS, remplacement et versions.
- `apps/server/src/official-market-network.test.ts` : trois tests ajoutés, précédents conservés.
- `tests/browser/truth.browser.mjs` : deux scénarios, desktop/mobile.
- `docs/decisions/DECISION-LOG.md` : clarification 141X-R1.
- Ce rapport et captures générées sous artifacts/step141X.

Aucun changement du moteur, game-data, scoring, protocole, catalogue, durées, scheduler ou persistance.

## 8. Limites, isolation et arrêt

- **CERT-UX-141V maintenue** : ancien onglet pouvant afficher « Connecté » après révocation effective. Non corrigée ici ; backlog de certification.
- Aucune campagne complète neuf joueurs/neuf manches dans Chrome ; aucune certification globale du MVP navigateur.
- NO-GO persistant multiprocessus inchangé ; aucun scheduler historique raccordé.
- Aucun accès PostgreSQL partagé, aucune sauvegarde réelle lue/modifiée, migration ou interaction MAIN/TEST.
- Listeners initiaux et finaux identiques : **3000 PID 7336, 3001 PID 5860, 5173 PID 18360**. **3102/5174 libérés** après arrêt IPC des seuls lanceurs créés. Contrôle CIM ciblé : **zéro processus isolé résiduel** ; Playwright terminé avec code 0. Aucun arrêt forcé ni intervention sur les processus historiques.

Proposition sans exécution : traiter séparément la réserve UX de révocation, puis préparer la campagne complète Chrome selon 141.T. Aucune étape suivante engagée.

**STOP après 141.X. Aucune étape suivante engagée. Validation utilisateur attendue.**
