# 142.F — Missions et résolution d’accusations

Date : 8 novembre 2026. Statut proposé : **PASS du lot borné G07/G08, soumis à validation utilisateur**.

**GO exploratoire supervisé maintenu. NO-GO certification navigateur exhaustive maintenu. NO-GO déploiement persistant multiprocessus maintenu.** Aucun développement 142.G engagé.

## 1. Sélection et sources

Le premier lot ouvert après C/D/E est explicitement « 142.F — Missions et résolution d’accusations », dans le plan ordonné, §9 de [142.B](CERTIFICATION-NAVIGATEUR-READINESS-142B.md). La proposition finale de [142.E](CLOTURE-CERTIFICATION-NAVIGATEUR-142E.md), §16, le confirme. Aucun arbitrage de priorité nécessaire.

Sources contrôlées : rapports 142.B/C/D/E ; contrats [M2.9](../technical/M2.9-mission-round-closing.md) et [M2.5](../technical/M2.5-accusation-strategist.md) ; journal LOCKED, notamment le 26/10/2026 pour Campagne parfaite et le passage indépendant du Stratège ; `MISSIONS_V1` dans `packages/game-data/src/index.ts` ; `missionSatisfied`, `evaluateAndRewardMissions`, `closeRound`, `deliverIntel`, `submitAccusation`, `resolveAccusations` dans `packages/game-core/src/index.ts` ; orchestrateur/service authoritative ; panneaux React existants ; tests de cumul, régressions 104, récupération des accusations et réseau.

Le cahier V1 autonome reste une réserve documentaire héritée : ce lot ne prétend pas en certifier un original absent.

### Matrice initiale

| Exigence | État initial | Risque | Preuve attendue |
|---|---|---|---|
| G07 : 21 prédicats positifs/négatifs | PARTIEL | MAJOR : seuil ou condition secondaire non contrôlé | Attentes numériques indépendantes, totalité des IDs |
| G07 : mission sélectionnée, récompense réellement acquise | PARTIEL Chrome | MAJOR : action exercée confondue avec mission récompensée | Mission dans le snapshot, état En cours → Accomplie, score authoritative |
| Collectives et récompense unique | Moteur prouvé en partie, navigateur incomplet | MAJOR : cumul perdu ou gain répété | Six combats, participation personnelle, changement de manche et manche calme |
| G08 : types simples/combinés corrects/incorrects | Récupération déjà prouvée, résolution économique incomplète | MAJOR : pénalité/gain incorrect | Six décisions React et résolution serveur |
| G08 : solvabilité, plafond, fingerprint | Tests existants partiels | MAJOR : verrouillage ou débit indu | Frontières moteur et refus React réels |
| G10 | Renforcé en D et E | Limite de portée, pas nouveau défaut | Conserver les clôtures bornées ; ne pas relancer sans régression |

Critères annoncés avant écriture : matrice 21/21, références de PM indépendantes, récompenses uniques, preuves Chrome par famille, effets économiques et confidentialité, restauration/rejeu sans double effet. Aucun changement de production autorisé ni réalisé.

## 2. Fichiers créés

- `tests/browser/missions-closure142.test.mjs` : **63 nouveaux tests Vitest**, matrice indépendante, frontières, CAS, confidentialité appariée et hôte du banc mémoire.
- `tests/browser/missions-closure142.fixture.mjs` : scènes déterministes et préconditions déclarées.
- `tests/browser/missions-closure142.browser.mjs` : conducteur Chrome desktop/mobile avec véritable WebSocket et service authoritative.
- Ce rapport ; preuves sous `artifacts/step142F/`.

Aucun fichier de production, configuration, dépendance, règle, contrat ou test historique modifié. Les huit fichiers de production suivis dans les empreintes de 142.E sont inchangés : [empreintes](../../artifacts/step142F/source-hashes.json). Cette comparaison bornée ne remplace pas un historique Git exhaustif.

## 3. Préconditions et portée des fixtures

Les scènes sont restaurées par `createIsolatedServer().testing.restore` dans `InMemoryGameRepository`, après sérialisation JSON. Le test compare le snapshot restauré à l’entrée. Les sessions fraîches passent ensuite par le transport réseau réel et les projections de production. Aucun résultat de commande fabriqué n’est injecté dans React.

Les snapshots portent des missions sélectionnées explicitement. Le choix initial de ces missions n’est pas rejoué dans Chrome ici ; il s’agit d’un état d’entrée déclaré, pas d’une preuve supplémentaire du formulaire de draft.

La matrice moteur utilise des compteurs/historiques déclarés et des cartes techniques pour isoler les seuils. Elle ne prétend pas reproduire chaque acquisition antérieure. Les scènes navigateur utilisent les compositions fictives légales existantes ; elles ne prétendent pas représenter les neuf types de rôles dans une seule composition.

Préconditions particulières :

- Combat : une victoire préalable déclarée, puis victoire réelle du Soldat via ATTACK sur une cible sans construction.
- Intel : une réception préalable déclarée, puis Intel FORCE réel, résolu et livré en fin de manche.
- Économie/tempo : un Exercice préalable déclaré, sept pièces/trois énergies ; Exercice réel donnant deux énergies, puis évaluation des deux missions.
- Collective combats : **aucun combat préalable déclaré**. Joueur 7 → 2, joueur 8 → 3, joueur 9 → 4, durant chacune des manches 1 et 2. Six combats au total, deux participations du propriétaire. Manche 3 calme : neuf Exercices, compteur toujours six et récompense toujours trois PM. Seuls les trois combats de la manche 2, puis aucun de la manche 3, sont dans la collection de manche ; aucun combat historique réintroduit.
- Collective Intel : six tentatives bloquées déclarées aux manches 1 à 6, compteur personnel cohérent du joueur 2 ; deux demandes réelles du propriétaire aux manches 7 et 8. Les entrées utilisent le champ canonique `status: BLOCKED`. L’historique initial est une précondition, pas six scènes Chrome supplémentaires.
- Construction : catalogue officiel isolé et opt-in ; achat réel de Lame de Dieu, trois armes distinctes consommées ; missions Programme interdit et Diversification industrielle. Les constructions antérieures sont déclarées.
- Collective armes lourdes : quatre exemplaires canoniques lourds relocalisés depuis la réserve vers les piles d’un autre joueur, sans copie ; achat réel du Bombardier furtif par le propriétaire. Les quatre acquisitions antérieures ne sont pas revendiquées comme jouées dans Chrome.
- Accusations : une réussite préalable déclarée pour Profilage ; les nouvelles décisions visent le joueur 2, AIR/ESPION (`SPY`). Les variantes fausses utilisent NAVAL/SOLDIER. Le cas fingerprint contient une accusation antérieure effectivement passée par les fonctions de soumission/résolution, puis une nouvelle fenêtre.

## 4. Matrice des 21 missions — preuve moteur

Chaque ligne dispose d’un test positif, d’un négatif, d’une attente indépendante de PM, d’une deuxième évaluation sans double récompense et d’une restauration JSON. Les ressources/compteurs sont des données de fixture, pas des règles recopiées dans React.

| ID | Frontière positive / négative | PM | Statut moteur |
|---|---|---:|---|
| M_BUILD_01 | chaîne terminée / non terminée | 2 | PASS PROUVÉ |
| M_BUILD_02 | trois / deux armes AIR construites | 3 | PASS PROUVÉ |
| M_BUILD_03 | trois armes distinctes AIR/NAVAL/LAND / deux ; une hybride seule refusée | 3 | PASS PROUVÉ |
| M_BUILD_04 | deux / une arme lourde construite | 3 | PASS PROUVÉ |
| M_BUILD_05 | arsenal construit / absent | 4 | PASS PROUVÉ |
| M_BUILD_06 | trois / deux sommets militaires actifs | 4 | PASS PROUVÉ |
| M_COMBAT_01 | une / zéro victoire | 2 | PASS PROUVÉ |
| M_COMBAT_02 | deux / une victoire | 3 | PASS PROUVÉ |
| M_COMBAT_03 | deux / une victoire en attaque | 3 | PASS PROUVÉ |
| M_COMBAT_04 | deux / une victoire en défense | 3 | PASS PROUVÉ |
| M_COMBAT_05 | trois victoires et une défaite / troisième victoire avec deuxième défaite | 4 | PASS PROUVÉ |
| M_INTEL_01 | deux / une réception | 2 | PASS PROUVÉ |
| M_INTEL_02 | trois réceptions et deux types / un seul type ; deux réceptions insuffisantes | 3 | PASS PROUVÉ |
| M_INTEL_03 | une / zéro accusation combinée réussie | 3 | PASS PROUVÉ |
| M_INTEL_04 | deux / une accusation réussie | 4 | PASS PROUVÉ |
| M_ECO_01 | trois / deux tiers construits | 3 | PASS PROUVÉ |
| M_ECO_02 | sept pièces et quatre énergies / six pièces ; trois énergies insuffisantes | 2 | PASS PROUVÉ |
| M_TEMPO_01 | deux / un Exercice | 2 | PASS PROUVÉ |
| M_COLLECTIVE_01 | six / cinq combats ; participation personnelle exigée | 3 | PASS PROUVÉ |
| M_COLLECTIVE_02 | cinq / quatre lourdes globales ; construction personnelle exigée | 3 | PASS PROUVÉ |
| M_COLLECTIVE_03 | huit / sept tentatives, bloquées incluses ; deux personnelles exigées | 4 | PASS PROUVÉ |

Les régressions existantes de `apps/server/src/regressions-step104.test.ts` et `collective-combat-history.test.ts` ont aussi été exécutées : simultanéité Campagne parfaite, cumul 3+3, participation, absence de double attribution, sérialisation et historique ancien inconnu. Aucun historique manquant n’est converti silencieusement en zéro dans le code de production.

## 5. Chrome : 16 scènes par format, 32 au total

| Scène | Interaction React et résultat authoritative | PM missions | Statut D/M |
|---|---|---:|---|
| army-true / army-false | accusation ARMÉE correcte / fausse, delta +1 / −1 | 4 / 0 | PASS PROUVÉ |
| role-true / role-false | accusation RÔLE correcte / fausse, delta +1 / −1 | 4 / 0 | PASS PROUVÉ |
| both-true / both-false | accusation combinée correcte / fausse, delta +2 / −2 | 7 / 0 | PASS PROUVÉ |
| tempo-economy | EXERCISE ; Réserves stratégiques et Préparation méthodique | 4 | PASS PROUVÉ |
| combat | ATTACK ; deuxième victoire | 3 | PASS PROUVÉ |
| intel | INTEL_FORCE ; deuxième réception livrée | 2 | PASS PROUVÉ |
| collective-combat | trois combats en manche 1, trois en manche 2, manche 3 calme | 3, une fois | PASS PROUVÉ |
| collective-intel | deux tentatives réelles ajoutées aux six antérieures | 4 | PASS PROUVÉ |
| build | achat/construction d’un arsenal ; troisième tier | 7 | PASS PROUVÉ |
| collective-heavy | cinquième lourde globale et première personnelle | 3 | PASS PROUVÉ |
| cap | accusation correcte à huit pièces ; plafond conservé | 4 | PASS PROUVÉ |
| insolvent | refus `INSUFFICIENT_COINS_FOR_PENALTY`, puis passage volontaire | 0 | PASS PROUVÉ |
| fingerprint | refus `ACCUSATION_FINGERPRINT_ALREADY_USED`, puis passage | 0 | PASS PROUVÉ |

Pour les accusations, le solde final vérifié tient compte de la séparation des étapes : résolution ±1/±2, puis revenu unique de la manche suivante, plafonné à huit. Les tests moteur vérifient séparément le solde immédiatement après résolution, avant revenu. Les variantes combinées avec **une seule moitié correcte** sont aussi testées au moteur : −2, aucune réussite combinée.

Les assertions DOM contrôlent les missions « En cours » puis « Accomplie », les confirmations et les messages de refus. Les soldes et PM exacts sont contrôlés dans les GameView réellement reçues et dans le snapshot authoritative final ; ce rapport ne prétend pas que React affiche un détail économique de résolution absent de son écran. Aucun nouvel écran de résultat ajouté.

Chaque scène a trois captures (avant/résultat/reconnexion), plus les captures des deux refus par format : **100 PNG**. Pas d’erreur JavaScript ; largeur documentaire ≤ largeur viewport +1 px aux contrôles réalisés. Desktop 1440×900, mobile 390×844, Chrome local.

Preuves : [manifeste des 32 scènes](../../artifacts/step142F/scenes-manifest.json), [collective combats desktop](../../artifacts/step142F/desktop/collective-combat/journal.json), [résultat authoritative du groupe collectif](../../artifacts/step142F/desktop/authoritative-group-3.json), [refus mobile](../../artifacts/step142F/mobile/insolvent/04-refused.png), [mission accomplie desktop](../../artifacts/step142F/desktop/collective-combat/02-result.png). Les deux dernières captures ont été examinées visuellement en complément des assertions.

## 6. Confidentialité, CAS et récupération

| Surface | Preuve | Limite |
|---|---|---|
| Missions et scores privés | Propriétaire : missions sélectionnées/états/PM ; tiers : leurs seules missions, aucune identité/ressource dans `players` | Pas de preuve absolue de tous canaux temporels |
| Récompense privée positive/négative | Test apparié `142F private mission reward...` : ACK du Stratège, traces complètes de deux tiers, versions et vues restaurées identiques | Deux mondes nommés, pas toutes combinaisons |
| Accusation avant résolution | Vues privées des autres joueurs inchangées lors du verrouillage | Leur évolution normale ultérieure reste autorisée |
| Choix secrets et nombre/ordre des messages | Tests appariés de récupération 141.V et test réseau réel réexécutés | Aucune nouvelle politique de visibilité |
| ACK perdu | ACK réel coupé par le proxy de test ; reprise React explicite ; enveloppes strictement identiques ; reçu `duplicate` | Aucun résultat injecté, aucune nouvelle intention |
| Double clic | Deux clics DOM sur confirmation ; une commande acceptée, puis seul rejeu identifié par le même commandId | Pas un test de toutes cadences matérielles |
| Reconnexion | Nouveau login ; égalité complète de `own`, état de mission conservé | Intentions non envoyées après rechargement toujours hors garantie héritée |
| Résolution atomique | Dernier STRATEGIST_PASS : un seul CAS, accusations et PM dans le même état ; replay sans deuxième CAS | Mémoire, aucune garantie PostgreSQL distribuée nouvelle |
| CAS perdant | Refus VERSION_CONFLICT, snapshot intégralement inchangé | Pas de sauvegarde réelle consultée |
| Timeout | Tests existants d’accusation/scheduler/réseau conservés et réexécutés | Pas de nouvelle expiration Chrome ici : G09 reste au lot G |
| Versions historiques | Tests existants de récupération et d’historique inconnu passent | Anciennes failles conservées ≠ confidentialité historique certifiée |

Le compteur de mission est observé côté serveur, jamais calculé par React. Les bots de préparation des autres joueurs utilisent des commandes réseau normales. L’horloge contrôlée du banc ne provoque aucune expiration dans ces nouvelles scènes.

## 7. Exécutions et autorisations

Chaque exécution a fait l’objet d’une demande normale d’autorisation Codex via `require_escalated`. Toutes les demandes de ce lot ont été accordées ; aucun refus contourné. Utilisation de `pnpm.cmd`, sans modification d’ExecutionPolicy.

| Vérification | Commande / portée | Résultat réel |
|---|---|---|
| Ciblés finaux | `pnpm.cmd exec vitest run tests/browser/missions-closure142.test.mjs apps/server/src/collective-combat-history.test.ts apps/server/src/accusation-recovery141.test.ts apps/server/src/regressions-step104.test.ts` | **140/140**, quatre fichiers, 1,45 s |
| Suite complète finale | `pnpm.cmd exec vitest run` | **1 534/1 534**, 87 fichiers, 19,65 s ; **63 nouveaux** par rapport aux 1 471 de E |
| TypeScript | `pnpm.cmd exec tsc --noEmit` | Code sortie 0 ; aucun diagnostic |
| WebSocket dédiés | `pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts` | **39/39**, 13,25 s |
| Chrome | `pnpm.cmd exec playwright test tests/browser/missions-closure142.browser.mjs` puis compléments `--grep 'group [34]'` | Groupes 0–2 D/M conservés de l’exécution **8/8** ; groupes 3–4 D/M du complément final **4/4** ; **10 tests/groupes distincts, 32 scènes PASS** |

Le conducteur comporte cinq groupes par format. Il n’est pas prétendu qu’une seule commande finale ait exécuté les dix groupes simultanément : les six groupes 0–2 déjà verts n’ont pas été relancés après ajout des seules scènes de frontière. Le groupe 3 a été repris après normalisation de la fixture d’historique Intel et ajout de la manche calme ; le groupe 4 apporte les trois frontières supplémentaires. Les dix résumés authoritative et les 32 journaux correspondent aux scènes conservées.

Une première suite complète était déjà verte à 1 533 tests. La dernière exécution ajoute le test apparié de confidentialité, sur la source finale. Les durées ne sont pas additionnées pour gonfler le nombre de preuves.

## 8. Échecs initiaux et corrections du test

1. Première matrice : **59 PASS / 6 FAIL** sur 65 ciblés. Les six appels d’accusation passaient des arguments scalaires au lieu de l’objet `guess`. Signature du test corrigée ; assertions économiques inchangées. Relance : **65/65**.
2. Première campagne complète : **6 groupes PASS / 2 FAIL**, `NOT_MARKET_TURN` dans le passage des bots après achat. Le conducteur ne devait pas conserver une vue d’observation périmée : attente de la version authoritative reçue et conservation de la vue la plus récente. Aucun masquage de version ou de réponse produit.
3. Relance groupe 3 : **0 PASS / 2 FAIL**, `ROLE_NOT_ALLOWED`. Le conducteur supposait joueur 5 Stratège, alors que la fixture Marché utilise joueur 1. Identification via la projection privée de chaque session fictive ; quand le propriétaire est Stratège, passage via React. Relance : **2/2**.
4. Correction structurelle des fixtures : anciens Intel déclarés avec `status: BLOCKED`, six manches antérieures explicites dans la scène collective. Aucun résultat métier changé.

Contextes conservés sous `artifacts/step142F/errors/first-*.md` et `second-*.md`. Aucune assertion supprimée, aucun `skip`, `fails` ou test désactivé. Aucun défaut de production démontré par ces échecs du conducteur. Aucun changement de moteur, protocole ou projection nécessaire.

## 9. Matrice finale et lacunes restantes

| Exigence | Statut final | Portée |
|---|---|---|
| 21 missions, seuils positifs/négatifs et PM indépendants | **PASS PROUVÉ moteur** | 21 IDs ; pas 21 campagnes navigateur complètes |
| Récompenses après action, Chrome par famille | **PASS PROUVÉ borné** | Construction, combat, Intel, économie/tempo, accusations et trois collectives |
| Six combats intermanches et participation personnelle | **PASS PROUVÉ M/W/Chrome D/M** | Trois attaques par manche, deux manches ; troisième manche calme sans nouveau gain |
| Campagne parfaite simultanée | **PASS PROUVÉ moteur/régression** | Pas de nouvelle scène Chrome simultanée revendiquée |
| Accusations simples/combinées correctes/fausses | **PASS PROUVÉ M/W/Chrome D/M** | ±1/±2, gain de mission, résolution différée |
| Plafond, solvabilité et fingerprint | **PASS PROUVÉ M/W/Chrome D/M** | Refus sans mutation puis passage ; plafond huit |
| Combinée partiellement correcte | **PASS PROUVÉ moteur** | Deux moitiés testées ; pas deux scènes Chrome supplémentaires |
| Confidentialité, CAS et idempotence | **PASS PROUVÉ sur scénarios nommés** | Appariements exacts, ACK perdu, replay, restauration |
| G10 Intel et recettes/ressources/piles | **Clôtures bornées D/E conservées** | Non rouvertes ; toutes profondeurs/combinaisons historiques non certifiées |
| G09/G12 expirations et branches Vérité | **PARTIEL / reste ouvert** | Prochain lot 142.G |
| G11 revue consolidée de traçabilité | **PARTIEL / reste ouvert** | Lot 142.H après G |
| Parties historiques, V1 autonome, lobby autonome, multiprocessus | **Hors assurance ou BLOCKED selon exigence** | Réserves B inchangées, aucune migration |

L’absence de preuve Chrome de chaque variante des 21 missions n’est pas transformée en PASS exhaustif : le critère de B autorise des représentants par mécanisme et exige l’inventaire moteur complet. Les preuves des acquisitions antérieures, des six Intel historiques et des victoires déjà inscrites restent explicitement des préconditions. Les affichages économiques détaillés non présents dans React ne sont pas inventés dans ce rapport.

## 10. Isolation finale

- Aucun accès PostgreSQL partagé, aucune lecture de sauvegarde MAIN/TEST, aucune commande de jeu envoyée à leurs instances.
- Banc mémoire existant uniquement ; nouvelles scènes réseau/Chrome sur **3102/5174**. Les trois tests historiques de reconnexion utilisent leur loopback éphémère isolé existant ; ils ne visent aucun service partagé.
- Paramètres PG/DATABASE_URL et identifiants de lancement historiques retirés de l’environnement des enfants ; import `pg` interdit dans le nouvel hôte.
- Aucun serveur historique arrêté ou redémarré. MAIN3000 **PID7336**, TEST3001 **PID5860**, client historique5173 **PID18360**, identiques avant/après.
- Aucun changement de scheduler, durée LOCKED, catalogue, règle, migration, dépendance ou multiprocessus.
- Contextes et sockets fermés, client arrêté via IPC et hôte via son arrêt contrôlé ; répertoires temporaires de sessions nettoyés dans leur préfixe vérifié.
- Contrôle final autorisé en lecture seule : **0 processus Node isolé résiduel, 0 Chrome Playwright résiduel**. **3102 et 5174 libres**, vérifiés par les tests et par inventaire final des listeners.
- Les artefacts livrés ne contiennent ni jeton, ni URL de session réelle, ni snapshot complet. Les résumés contiennent uniquement les résultats fictifs nécessaires.

## 11. Verdict du lot et proposition suivante

**142.F : PASS dans la portée G07/G08 décrite, proposé à validation.** Aucun FAIL fonctionnel restant démontré. Cette conclusion ne certifie pas globalement le MVP navigateur.

Toutes les exigences navigateur ne sont pas encore couvertes : proposition conforme à B, **142.G — Expirations et expérience mobile**, G09/G12. Vérifier les fallbacks de chaque décision et leur réception React, les frontières avant/après échéance, les pending/récupérations, les branches de Vérité correcte/incorrecte/mixte et le dernier fallback jusqu’à la fin. Réutiliser l’horloge contrôlée attestée, sans modifier le scheduler ni les durées. STOP si défaut nécessitant moteur/protocole/projection/règle non autorisés. Après G seulement : revue indépendante de la grille et des preuves au lot H.

Réserve 142B-R1 de révocation silencieuse inchangée : limitation acceptée du périmètre exploratoire supervisé, sans nouveau signal serveur. **NO-GO persistant multiprocessus maintenu.**

**STOP après 142.F. Attendre validation explicite ; 142.G non engagé.**
