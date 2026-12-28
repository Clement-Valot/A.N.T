# 141.Z — Campagnes exploratoires Chrome du MVP

Date : 7 novembre 2026. **Campagnes et vérifications exécutées ; rapport proposé à validation utilisateur.** Ce lot n'autorise aucun déploiement.

## 1. Sources et hiérarchie

Audits 141.T et 141.M ; rapports 141.U/V/W/X/Y ; décisions LOCKED du dépôt, notamment 129, P1–P6, 138/139, versions I/J/L/S et 141X-R1 ; contrats M2.1/2/3/4/5/6/6.1/7/8/8.1/9/13 et M3.5 ; code game-data/core/protocol, service, transport, projection, client React et scripts Playwright.

Le cahier V1 autonome reste **introuvable**. Sa conformité intégrale n'est pas certifiée. Les décisions postérieures applicables prévalent sur les contrats historiques remplacés : exemples M2.8 « deferred » contre M2.8.1, ancien dénominateur 24 de M2.10 contre M2.13/141X-R1, délais « prototype » de M3.5 contre P1–P6/139. Aucun arbitrage nouveau ni changement de règle.

## 2. Préflight et méthode

| Point | Constat vérifié |
|---|---|
| Lobby / création | Provisionnement opérateur par `createLocalTestGame` : createGame, neuf addPlayer, startGame puis dealMissionDrafts. Pas de création autonome de lobby React. La campagne UI commence en MISSION_DRAFT. |
| Composition | Trois AIR, trois NAVAL, trois LAND ; six spéciaux distincts parmi huit et trois Soldats par partie. Deux compositions contrôlées couvrent les neuf types. Préflight Vitest exécuté et réussi. |
| Catalogue | Officiel explicitement activé, seed 133 ; aucun défaut global modifié. |
| Sessions Chrome | Neuf BrowserContext distincts, chacun avec sa page et son authentification. Ce ne sont pas neuf vues simulées dans une seule session. |
| Serveur | Vrai `createIsolatedServer`, InMemoryGameRepository, service/orchestrateur/projections réels, réseau loopback 3102 ; Vite 5174. |
| Scheduler | Activé seulement dans le banc mémoire attesté par un vrai processus Vitest. **Horloge réelle** pour les campagnes, aucun gel, accélération ou raccourci. |
| Délais | MISSION_DRAFT 90 s, PREPARATION 30 s, MARKET 20 s/tour, programmation 30 s, accusation/Stratège 25 s commune, Vérité 90 s. Source `deadline-policy.ts`, décisions P1–P6/139. |
| Actions | Tous les choix des neuf manches et de Vérité passent par les contrôles React, confirmation lorsqu'elle existe, puis vrai WebSocket. Aucun bot de jeu ou appel direct au moteur pour les remplacer dans A/B. |
| Phases automatiques | Exécutées par l'orchestrateur avant CAS. Des observateurs Vitest enregistrent nom, phase, manche et version ; ils appellent la fonction originale une seule fois et ne modifient pas son résultat. |
| Restauration | Copie JSON du vrai snapshot final A, restauration dans une autre partie mémoire A-R, nouvelles sessions privées, véritable projection/transport/rendu Chrome. Seul l'identifiant de cette copie de test change ; aucun état de partie réelle utilisé. |

L'outil hôte `campaign-server141.test.mjs` suit le banc de restauration 136B1 existant : manifeste de sessions temporaire privé, commandes de contrôle de test par fichiers locaux (stop/restore), aucune route administrative HTTP ni nouveau message du protocole joueur. Il ne fabrique aucune GameView. Le mode de contrôle mémoire du test ordinaire est distinct du mode réseau à horloge réelle des campagnes.

## 3. Parties anonymisées et matrice des joueurs

Les identifiants physiques éphémères portent un UUID inédit et le préfixe isolé imposé. Les preuves les désignent seulement par **A**, **B**, **A-R**. Aucun jeton, URL de session ou snapshot complet dans les livrables.

| Joueur | A : rôle / armée | B : rôle / armée |
|---|---|---|
| 1 | DIPLOMAT / AIR | STRATEGIST / NAVAL |
| 2 | SPY / AIR | SOLDIER / LAND |
| 3 | DOUBLE_AGENT / AIR | MECHANIC / AIR |
| 4 | MECHANIC / NAVAL | GENERAL / NAVAL |
| 5 | STRATEGIST / NAVAL | SABOTEUR / NAVAL |
| 6 | GENERAL / NAVAL | SOLDIER / LAND |
| 7 | SOLDIER / LAND | INTEL_OFFICER / AIR |
| 8 | SOLDIER / LAND | SOLDIER / LAND |
| 9 | SOLDIER / LAND | DIPLOMAT / AIR |

Attributions produites par la factory réelle : random contrôlé 0,999999 pour A et 0,25 pour B. Aucune réécriture manuelle des identités après création.

## 4. Campagne A — PASS

Dernière exécution : **90 023 ms**, neuf sessions et neuf manches complètes, GAME_ENDED manche 9. Premier passage exploratoire également réussi en 92 259 ms ; la relance ajoute les traces et la restauration. Ce ne sont pas deux compositions différentes.

- Neuf sélections de missions depuis React.
- 81 fins de préparation, 81 tours du Marché : **18 achats/constructions et 63 passages**. Chaque débit est comparé au prix personnalisé reçu et chaque PM construit est ajouté sans perte des PM précédents.
- 81 programmations : 80 PROGRAM_MILITARY et une attaque renforcée du Soldat. Défense, Intel ARMY et exercices ; une annulation du Stratège.
- 81 passages d'accusation ; huit passages et une intervention du Stratège.
- Neuf soumissions de Vérité complètes ; huit premières sans débrief, neuvième puis écran final. Tous les truthPM projetés valent **5** pour les seize hypothèses correctes, sans calcul local comme autorité.
- **356 commandId UI distincts et 356 entrées d'acceptation** dans le snapshot serveur. Pas de rejeu dans A ; les tests réseau complémentaires couvrent concurrence et idempotence.
- A-R : GAME_ENDED, ordre du classement et score privé identiques après sérialisation/restauration et affichage dans un nouveau contexte Chrome.

Les hypothèses de test sont saisies depuis les données connues par le conducteur de test, collectées séparément dans les neuf vues privées. React ne reçoit jamais une copie du catalogue d'identités adverses avant GAME_ENDED.

## 5. Campagne B — PASS

Premier passage : **PASS, 129 761 ms**, neuf manches et GAME_ENDED. Il comprend l'Officier, le Saboteur, un sabotage militaire suivi de réparation, un ACK perdu récupéré en manche 4 et un fallback réel de préparation en manche 9.

Le parcours enrichi a **réussi en 115 777 ms**. Il ajoute un combat non annulé, une accusation combinée et une mission réellement accomplie après remplacement par une option admissible authoritative :

- Manche 5 : attaque normale du joueur 2 sur le joueur 3 en défense, **DEFENDER_WIN**, enregistré par le vrai resolveCombats. L'attaque renforcée de manche 2 avait été annulée par le Stratège.
- Manche 4 : SUBMIT_ACCUSATION BOTH accepté du joueur 1 sur le joueur 9 ; les autres accusations sont passées. Aucun changement de validation/scoring.
- L'Officier sélectionne M_TEMPO_01 parmi les remplacements proposés par GameView ; mission accomplie, **2 PM missions** affichés au débrief. Le test exige au moins une mission accomplie dans les propres vues finales.
- **358 envois UI, 357 commandId distincts, 357 entrées dans le ledger serveur** : le seul envoi supplémentaire est la récupération duplicate de la même enveloppe. Le fallback de timeout est une opération interne, pas une commande UI inventée.
- 80 fins de préparation manuelles plus un fallback réel ; 18 achats/constructions, 63 passages Marché ; 80 passages d'accusation plus une accusation ; neuf Vérités. Sabotage de joueur, sabotage militaire et réparation acceptés depuis React.
- **110 transitions automatiques observées**, finalisation unique ; aucune manche supérieure à 9. Preuve supplémentaire dans `B/authoritative-summary.json`.

Le joueur 9 est **silencieux mais connecté** pendant la préparation de manche 9. Les huit autres répondent ; le scheduler ferme la fenêtre après les 30 s réelles. Les tests réseau complémentaires couvrent séparément des sockets réellement déconnectés.

## 6. Phases et journal des neuf manches

Pour chaque manche 1 à 9, A a effectivement affiché PREPARATION → MARKET → MILITARY_PROGRAMMING → ACCUSATION_WINDOW. Puis PREPARATION de la suivante, ou TRUTH_PHASE après la neuvième. Journal par joueur/version/manche dans `A/journal.json` ; même structure pour B.

Trace authoritative A : **110 appels automatiques observés** : neuf chacun de beginRound, revealMilitaryActions, resolveIntel, validateCombats, snapshotCombats, resolveCombats, resolveCombatTransfers, resolveDeferredEffects, resolveAccusations, closeRound, deliverIntel, advanceRoundEnd ; un resolveFinalScoring et un revealDebrief. Les phases avant/après et versions sont conservées dans `A/authoritative-summary.json`.

Ainsi MILITARY_REVEAL, INTEL_RESOLUTION, COMBAT_VALIDATION/SNAPSHOT/RESOLUTION, TRANSFER_RESOLUTION, DEFERRED_EFFECTS, ACCUSATION_RESOLUTION, ROUND_CLOSING, INTEL_DELIVERY, ROUND_END/START, FINAL_SCORING et DEBRIEF ne sont pas prétendues visibles dans React : elles sont observées côté orchestrateur réel. La séquence finale est FINAL_SCORING → DEBRIEF → GAME_ENDED. Aucun état de manche 10 observé.

Dans A l'unique attaque est annulée : appeler resolveCombats ne prouve pas un combat effectif. B enrichie prouve distinctement le combat non annulé de manche 5. Aucun raccourci de phase ni transition locale.

## 7. Couverture des neuf rôles, sans assimilation à l'attribution

| Rôle | Attribution/UI dans les campagnes | Activation réellement exercée | Résultat / limite |
|---|---|---|---|
| SOLDIER | A/B, contrôle de renforcement visible | Attaque renforcée acceptée ; attaque normale en B | Charge/programmation, annulation et combat normal exercés. Conditions finales 2 victoires non couvertes exhaustivement. |
| DIPLOMAT | A/B, panneau privé | Protection acceptée manche 1 | Programmation effective ; aucun adversaire n'attaque cette cible pendant la fenêtre. Effet −2 en combat **NOT TESTED dans A/B**. |
| SPY | A, contre-renseignement | Protection acceptée | Pas d'Intel sur la cible protégée cette manche : blocage effectif **NOT TESTED dans A**. Réseau clandestin exercé dans le complément Chrome mobile, distinct de A/B. |
| DOUBLE_AGENT | A, couverture | Couverture générée acceptée | Pas d'Intel correspondant avant expiration : falsification livrée **NOT TESTED dans A**. Couverture/désinformation et confidentialité testées séparément sur mobile/réseau. |
| MECHANIC | A/B, Marché | Achats ; contournement exercé dans le complément mobile | Réductions et contournement ne sont pas déclarés exercés dans A/B seuls. Contrôle mobile validé après correction du test historique. |
| STRATEGIST | A/B, planification et intervention | Planification acceptée, une intervention et huit passages par partie | Annulation effective ; historique détaillé de la réduction non asserté dans A/B. Tests réseau contrefactuels distincts. |
| GENERAL | A/B, panneau d'ordre | GENERAL_ORDER EXERCISE accepté | Pas d'auteur dans la projection publique ; l'effet détaillé sur les Commandements n'est pas asserté dans la campagne. Ne pas déduire l'allié d'un compteur. |
| SABOTEUR | B | Sabotage joueur au Marché, sabotage militaire puis réparation par sa cible | Prix personnalisé respecté, réparation réellement envoyée ; succès caché au Saboteur. Sabotage de carte invendue **NOT TESTED dans B**, couvert séparément par tests réseau. |
| INTEL_OFFICER | B | Remplacement de mission depuis la liste privée serveur | Acceptation, M_TEMPO_01 accomplie et 2 PM missions visibles. Bonus final de deux missions réussies **NOT TESTED dans cette campagne**. |

Les neuf types sont attribués et disposent d'une interface effectivement visitée ; une ligne PARTIELLE n'est pas transformée en « rôle entièrement certifié ». Plusieurs branches de résultat restent explicitement non exercées dans les campagnes.

## 8. Classement et scoring

Classement A, lu dans la projection finale et le snapshot : joueur 1 rang 1, 11 PM ; joueur 8 rang 2, 8 PM ; joueurs 2/3/4/5/6/7/9 rang 3, 7 PM. L'écran utilise cet ordre/rang, y compris les égalités. Captures finales et JSON conservés.

Scoring Vérité **141X-R1 inchangé** : ±1 brut par armée et rôle ; 16 brut → 5 PM, sans bonus combiné. Aucune réécriture des scores historiques. Le conducteur vérifie les résultats projetés ; aucun classement ou PM concurrent injecté dans React.

Classement B enrichi : joueur 9 rang 1, 11 PM ; joueur 1 rang 2, 10 PM ; joueur 7 rang 3, 9 PM ; joueur 4 rang 4, 8 PM ; joueurs 2/3/5/6/8 rang 5, 7 PM. Le débrief visible confirme notamment 2 PM missions pour l'Officier, 3 PM rôle pour le Stratège et le Diplomate, et 5 PM Vérité pour chacun. Ces données proviennent du serveur, pas d'une reconstitution client.

## 9. Robustesse et confidentialité

- Neuf contextes et identités de transport distincts ; seules leurs projections privées respectives, contrôle des PublicPlayerView sans rôles, armées, ressources ou private.
- Aucun débrief avant GAME_ENDED ; pas de faux résultat ou de GameView fabriquée. Le proxy de test relaie le véritable serveur et ne coupe que les messages prévus pour l'ACK perdu.
- B : enveloppe originale réémise strictement identique, reçu duplicate exigé, sans nouvelle intention pour la demande déjà acceptée.
- Timeout B : attendu depuis l'échéance existante, pas de timer de transition React. Une reprise n'allonge aucun délai.
- Les vérifications compare-and-swap, refus sans mutation, connexions révoquées, ACK tardif et oracles de versions/messages relèvent aussi des tests réseau ciblés. Les campagnes n'exercent pas toutes les courses simultanées possibles.
- Aucun contrôle ne démontre l'absence de tous les canaux temporels. Les programmations adverses et les valeurs de désinformation générées ne sont pas ajoutées aux journaux réseau publics.
- Réserve maintenue : ancien onglet silencieux non notifié spontanément. Après CONNECTION_REPLACED, état inactif et reprise volontaire vérifiés dans les deux contrôles mobiles 141.Y.

## 10. Vérifications et incident d'outillage

| Vérification | Résultat |
|---|---|
| Préflight Vitest hôte | **1/1 PASS** : deux compositions légales, union neuf types, création/échéances en mémoire. |
| Chrome A | Deux passages PASS ; dernier inclut restauration A-R et trace authoritative. |
| Chrome B | Deux passages PASS ; le dernier inclut combat non annulé, accusation et mission accomplie, avec trace authoritative. |
| Compléments mobiles : clandestin, couverture ARMY, désinformation ARMY, Mécanicien, deux multi-onglets | Premier lot **5 PASS / 1 FAIL**. Mécanicien corrigé puis **1/1 PASS** ; donc six scénarios distincts finalement réussis, pas sept scénarios différents. |
| TypeScript `pnpm.cmd exec tsc --noEmit` | **PASS**, aucune émission. |
| Suite Vitest complète `pnpm.cmd exec vitest run` | **1 428/1 428 PASS**, 81 fichiers ; un test préflight supplémentaire. |
| Tests réseau utiles | **39/39 PASS** dans cette même exécution complète : official-market-network (36) et reconnection-network (3), vrais WebSocket et mémoire. Pas de nouvelle validation PostgreSQL. |

Comptage Chrome : **huit scénarios distincts finalement réussis** (A/B desktop, six compléments mobiles). Les deux passages par campagne sont des itérations de consolidation, pas quatre compositions distinctes. Historique des exécutions : quatre campagnes PASS, lot mobile initial cinq PASS/un FAIL, puis relance Mécanicien PASS. L'échec initial n'est pas effacé.

Incident réel : l'ancien test Mécanicien appelait encore `ui('Terminer ma préparation',...)` en manche 4, alors que 141.N impose vérification puis confirmation. Timeout global 120 s ; aucun échec moteur établi. **Seule correction locale** : cliquer « Vérifier la fin de préparation », puis conserver le helper d'envoi et toutes les assertions sur « Confirmer la fin de préparation ». Pas de timeout augmenté, d'assertion retirée, de dépendance ou de production changée. Relance mobile : PASS en **14,6 s**. Échec initial conservé dans `artifacts/step141Z/errors/mechanic-before.md`.

## 11. Preuves et fichiers

- `tests/browser/campaign-server141.test.mjs` : préflight et hôte mémoire/scheduler, observateurs, restauration de test, arrêt propre.
- `tests/browser/campaigns141z.browser.mjs` : deux scénarios de neuf contextes React, journaux et contrôles.
- `tests/browser/mechanic.browser.mjs` : correction locale d'un ancien bouton de test, aucune assertion affaiblie.
- Ce rapport ; aucune modification du moteur, serveur de production, protocole, projection, React, scheduler ou persistance.

Preuves sous `artifacts/step141Z/A/` et `B/` : journal.json (actions/résultats/phases/durée), authoritative-summary.json lorsque collecté, captures round-1/5/9 et final.png ; A ajoute final-restored.png. Les captures de manche sont limitées à l'en-tête de phase, pas présentées comme des captures détaillées de toutes les actions.

Les nouveaux contrôles mobiles réutilisent leurs chemins historiques : artifacts/step141Q/mobile, step141I1/mobile/ARMY, step141J/mobile/ARMY, step131/mobile et step141Y/mobile. Ne considérer comme preuve de ce lot que les fichiers dont la date correspond à ces relances ; les anciens fichiers présents ne sont pas promus en résultats nouveaux. Les huit captures Mécanicien ont été renouvelées lors de la relance réussie.

Exemples de preuves : [final A restauré](../../artifacts/step141Z/A/final-restored.png), [final B](../../artifacts/step141Z/B/final.png), [journal A](../../artifacts/step141Z/A/journal.json), [trace B et combat résolu](../../artifacts/step141Z/B/authoritative-summary.json), [refus Mécanicien mobile](../../artifacts/step131/mobile/03-refus.png). Revue visuelle effectuée des deux classements finaux et de la restauration ; rangs partagés, détails PM et identités sont lisibles et cohérents avec les projections.

## 12. Limites et backlog

- **P0 : aucun défaut nouveau de sécurité/état prouvé dans les campagnes.** NO-GO persistant multiprocessus maintenu : absence de propriété exclusive distribuée du scheduler et des sessions, aucune validation PostgreSQL réelle dans ce lot.
- **P1 : couverture des effets manquants** : protection Diplomate sous attaque, contre-Intel effectivement déclenché, couverture/désinformation livrées, sabotage carte invendue dans une partie complète, deux missions réussies de l'Officier, résultats de planification, bonus de rôle et recettes lourdes/interdites dans une campagne neuf clients.
- **P1 : accueil autonome** : lobby/création/invitations non disponibles dans React ; le parcours prouvé reste supervisé avec provisionnement opérateur.
- **P2 : révocation silencieuse** : limitation connue du protocole, nécessite cadrage distinct pour notification spontanée ; aucun nouveau signal ajouté ici.
- **P2 : documentation/outillage** : cahier V1 absent ; ancien test corrigé, autres tests historiques à inventorier sans changement préventif ni suppression.

Réserves historiques : les nouvelles parties utilisent les versions de règles sécurisées actuelles. Les anciens contrats de désinformation et leurs oracles connus ne sont pas migrés ni déclarés corrigés par ces campagnes. Les anciens historiques Diplomate/combats inconnus restent explicitement inconnus et peuvent bloquer un calcul final : aucun test ici ne convertit une sauvegarde réelle en historique vide. **NOT TESTED** dans Chrome : partie persistée ancienne et reprise après arrêt d'un serveur PostgreSQL.

## 13. Isolation et verdicts

Aucun accès PostgreSQL partagé ni sauvegarde MAIN/TEST, aucune migration, règle ou durée modifiée, aucune activation du scheduler persistant, aucun multiprocessus ou dépendance ajoutés. Paramètres PG retirés des enfants ; seules les interfaces 3102/5174 autorisées.

Contrôles initial et final identiques : **MAIN 3000 PID 7336, TEST 3001 PID 5860, client 5173 PID 18360** restent en écoute. **3102/5174 libres**, **0 processus isolé résiduel** et **0 Chrome à profil Playwright résiduel** dans l'inventaire CIM ciblé. Tous les runners ont terminé ; seuls les enfants créés ont été arrêtés par les mécanismes de contrôle existants, sans arrêt global de Node/Chrome. Sessions et snapshots temporaires privés supprimés après fermeture des hôtes. Aucune action sur les parties persistantes existantes.

| Verdict | Décision motivée |
|---|---|
| Parcours navigateur exploratoire supervisé, nouvelles parties mémoire, périmètre A/B décrit | **GO** : deux compositions légales, neuf clients et neuf manches, actions React réelles, combats/construction/mission/accusation, fin et restauration démontrés. Aucun blocage nominal nouveau ni fuite nouvelle prouvée sur ces parcours. |
| Certification exhaustive de tous les pouvoirs, recettes et combinaisons du MVP navigateur | **NO-GO à ce stade** : effets NOT TESTED du tableau, recettes complexes et cas historiques non couverts. Un total de tests vert ne comble pas ces lacunes. |
| Parcours autonome création/lobby par neuf utilisateurs sans opérateur | **NO-GO** : accueil et provisionnement autonomes absents de React ; aucun contrat inventé dans ce lot. |
| Déploiement persistant multiprocessus | **NO-GO**, indépendamment des réussites Chrome. |

Prochaine étape proposée, sans exécution : une campagne ciblée sur les effets et conditions non exercés, avec attentes indépendantes et trace de leur résolution, puis cadrage séparé de l'accueil autonome si requis. Ne pas engager cette étape automatiquement.

**STOP après le rapport final 141.Z ; aucune étape suivante autorisée.**
