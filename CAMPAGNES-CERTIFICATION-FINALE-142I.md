# 142.I — Rejeu des campagnes et continuité des preuves

**Statut actuel après142I-R1 : PASS du lot de continuité proposé à validation.** Deux campagnes Chrome intégrales et les vérifications complémentaires ont réussi sur une version SHA-256 stable. Résultats actuels aux sections6–17. Les sections1–5 conservent le STOP initial, désormais historique ; elles ne décrivent pas l'état après reprise. Aucune certification navigateur exhaustive automatiquement accordée ; déploiement persistant multiprocessus : **NO-GO**.

## 1. Demande et contrôles effectués

Le cahier des charges joint de 142.I a été lu intégralement. Il exige avant exécution le commit Git courant, l'état du working tree, les différences depuis 141.Z, l'identification des fichiers non suivis et une empreinte reproductible. Il impose : « Si l'état du dépôt ne permet pas d'identifier de manière fiable la version testée, STOP et demander arbitrage. »

Contrôles en lecture seule dans `C:\ANT` :

- `Get-Location` confirme `C:\ANT`.
- `Test-Path .git` renvoie **False**.
- `Get-Command git -ErrorAction SilentlyContinue` ne retourne aucune commande : Git n'est pas disponible dans le PATH de cette session. Cela ne prouve pas qu'aucune installation n'existe ailleurs.
- La recherche `rg --files -g AGENTS.md -g '*142I*'` n'a retourné aucun fichier correspondant avant création de ce rapport.

La commande groupée d'inspection a terminé avec le code1 en raison des recherches sans résultat ; ce n'est ni un test rouge ni un refus d'autorisation.

## 2. Identification de version : blocage

| Élément demandé | Résultat |
|---|---|
| Commit Git courant | **NON VÉRIFIABLE** dans l'environnement constaté |
| Working tree, fichiers suivis/non suivis | **NON VÉRIFIABLE** sans métadonnées Git accessibles |
| Différences exactes depuis 141.Z | **NON ÉTABLIES** ; les rapports et empreintes partiels ne remplacent pas cette comparaison |
| Empreinte de la version effectivement testée | **NON PRODUITE** : aucun test exécuté, aucune substitution de méthode autorisée décidée |

Une empreinte complète des sources actuelles serait techniquement envisageable, mais ne restituerait pas rétroactivement le commit, le statut suivi/non suivi ou les différences exactes depuis 141.Z. Aucun `git init`, installation, commit, tag ou changement de branche n'a été entrepris. Aucun hash historique n'a été inventé.

## 3. Exécutions et preuves

| Vérification prévue | Statut142.I |
|---|---|
| Préflight fonctionnel complet A/B, neuf rôles et neuf manches | NOT TESTED après le STOP de version |
| Campagne Chrome A | NOT TESTED |
| Campagne Chrome B | NOT TESTED |
| ACK normal/perdu/étranger, bandeau et double soumission | NOT TESTED |
| Vitest complet et tests WebSocket | NOT TESTED |
| TypeScript sans émission | NOT TESTED |
| Contrôles mobiles, confidentialité, CAS, idempotence | NOT TESTED |
| Captures, traces de manches, scores et GAME_ENDED actuels | Aucune nouvelle preuve |

Aucune commande de test n'a été demandée ou refusée. Les résultats antérieurs de 142.G-R1 et les campagnes de 141.Z restent des preuves historiques ; ils ne sont pas présentés comme exécutés en142.I. La lecture exhaustive des sources fonctionnelles et des helpers n'a pas été poursuivie après ce blocage préalable.

## 4. Arbitrage nécessaire pour reprendre

Deux possibilités à soumettre à l'utilisateur :

1. Fournir l'emplacement du véritable checkout contenant les métadonnées Git, avec la référence de 141.Z si disponible. Vérifier ensuite son identité avec les sources à tester avant toute exécution.
2. Autoriser explicitement un mode sans Git : manifeste complet SHA-256 des sources et configurations pertinentes, versions des outils, paramètres expurgés et comparaison avant/après exécution. Le rapport devra alors conserver **commit Git et différences exactes depuis141.Z : indisponibles**, sans prétendre les avoir reconstitués. Cette solution demande une dérogation explicite aux éléments Git du préflight actuel.

Aucune de ces options n'est choisie à la place de l'utilisateur. Après décision seulement : lecture des sources restantes, gel de version, demandes d'autorisation puis vérifications prescrites. Aucun changement de sécurité ou contournement d'approbation proposé.

## 5. Isolation et verdict

Seule modification : création de ce rapport. Aucun code, test, configuration, dépendance, règle, scheduler, migration ou persistance modifié. Aucun serveur, Chrome ou processus de test lancé. Aucun accès PostgreSQL ni interaction MAIN/TEST.

Les ports3102/5174 et les processus historiques n'ont pas été interrogés : leur état courant n'est pas réattesté. Aucun processus de test142.I créé, donc aucun processus à nettoyer.

**Continuité des preuves142.I : BLOQUÉE, non démontrée. GO exploratoire supervisé antérieur inchangé ; NO-GO certification navigateur exhaustive et NO-GO déploiement persistant multiprocessus maintenus.**

STOP en attente d'arbitrage sur l'identification de version.142.J et chantier persistant non engagés.

---

## 6. Reprise142I-R1 et sources

8 novembre2026. L'utilisateur autorise explicitement le remplacement de l'identification Git par un manifeste SHA-256 complet, sans installation/init Git ni reconstitution d'historique. **Commit, branche, statut suivi/non suivi et différences historiques exactes : INDISPONIBLE.** Les contrôles actuels ne peuvent pas restaurer l'historique absent.

Références examinées : [142.H](CERTIFICATION-NAVIGATEUR-FINALE-142H.md), [141.Z](CAMPAGNES-CHROME-MVP-141Z.md), rapports [B](CERTIFICATION-NAVIGATEUR-READINESS-142B.md), [C](CLOTURE-CERTIFICATION-NAVIGATEUR-142C.md), [D](CLOTURE-CERTIFICATION-NAVIGATEUR-142D.md), [E et reprise](CLOTURE-CERTIFICATION-NAVIGATEUR-142E.md), [F](CLOTURE-CERTIFICATION-NAVIGATEUR-142F.md), [G et R1](CLOTURE-CERTIFICATION-NAVIGATEUR-142G.md) ; journal LOCKED, contrats de connexion/scoring/délais et scénarios/helpers existants. Le préflight confronte les vrais appels réseau et assertions des conducteurs, pas seulement les conclusions des rapports.

Les rôles/missions sont attribués par la factory authoritative ; six spéciaux distincts et trois Soldats par composition, trois joueurs par armée. La somme des deux compositions couvre les neuf types. Les choix des joueurs évalués passent par le véritable client React dans Chrome local et par les WebSocket du serveur mémoire. Pas de résultat accepté ou de GameView fabriqués dans React.

## 7. Gel reproductible et exclusions

Création de `scripts/certification-manifest142i.mjs`, utilitaire d'inventaire indépendant du moteur. Aucun conducteur existant ni code de production modifié. Le script parcourt le workspace, refuse les liens symboliques non classés et vérifie taille/date avant et après lecture de chaque fichier pour détecter une modification pendant son hachage. Il écrit uniquement dans `artifacts/step142I/`.

Le manifeste contient, pour chaque fichier retenu : chemin relatif avec séparateurs `/`, taille exacte en octets et SHA-256 des octets. Tri ordinal des chemins, sensible à la casse, sans tri dépendant de la locale. La chaîne canonique est une ligne `JSON.stringify([path,size,sha256])` par entrée, séparée par LF, avec LF final ; UTF-8 sans BOM. **L'empreinte globale est SHA-256 des octets de cette chaîne canonique.** Horodatage descriptif et liste des exclusions n'entrent pas dans cette empreinte ; les entrées sont comparées séparément. Les manifestes, contenus dans les artefacts exclus, ne se hachent pas eux-mêmes.

| Périmètre inclus | Fichiers |
|---|---:|
| apps : client, serveur, assets et configurations |155|
| packages : core, protocol, data, tests et manifestes |21|
| scripts de lancement/test, dont générateur de manifeste |11|
| tests exécutables et fixtures navigateur |46|
| docs de référence, contrats et rapports antérieurs |103|
| Racine : manifestes/lockfile/workspace, Playwright/TypeScript et lanceurs historiques |9|
| **Total** |**345**|

Par prudence les documents et sauvegardes de scripts non générés sont inclus, même s'ils n'entrent pas directement dans le bundle. Les manifestes package.json, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `playwright.config.mjs` et configurations TS sont retenus. Aucun fichier `vitest.config.ts` ni `playwright.config.ts` n'existe ; Vitest emploie la configuration existante par défaut et Playwright son fichier `.mjs`, sans création d'une configuration supplémentaire.

Règles d'exclusion explicites dans le script : répertoires `node_modules`, `artifacts`, `test-results`, `playwright-report`, `coverage`, `dist`, `build`, `.vite`, `.cache`, `.git` ; répertoires privés `.aws`, `.codex`, `.agents`, `secrets`, `credentials` ; fichiers `.env`/`.env.*`, clés/certificats `.pem/.key/.pfx/.p12` ; `.log/.tsbuildinfo/.tmp/.temp` ; **ce rapport généré142.I**, qui n'est pas une entrée runtime. Les PNG d'assets hors de ces répertoires ne sont pas exclus comme de simples captures.

Six exclusions effectivement rencontrées, identiques avant/après :

- `node_modules`, `apps/client/node_modules`, `apps/server/node_modules` : dépendances installées générées ; leurs versions déclarées et lockfiles restent inclus.
- `artifacts` : sorties des tests, JSON, captures, copies historiques, manifestes et preuves générées ; leur modification attendue ne peut pas constituer une modification du code testé.
- `tsconfig.tsbuildinfo` : cache généré du compilateur.
- `docs/audits/CAMPAGNES-CERTIFICATION-FINALE-142I.md` : rapport de l'exécution, actualisé après les résultats.

Les éventuelles données sensibles ne sont ni imprimées ni incorporées au manifeste. Aucun fichier d'environnement sensible n'a été nécessaire à ce banc.

### Résultat avant/après

| Contrôle | Avant | Après |
|---|---|---|
| Fichiers retenus |345|345|
| Empreinte globale |`ad0a494d45e1cfad58d66af4d9efc547b8c98fa1949814f129f0cd9b26faf400`|identique|
| Ajouts/retraits/modifications de taille ou d'empreinte |—|**0 / 0 / 0**|

[Manifeste initial](../../artifacts/step142I/manifest-before.json), [manifeste final](../../artifacts/step142I/manifest-after.json), [comparaison](../../artifacts/step142I/manifest-comparison.json). Gel initial calculé **avant Vitest et toutes les campagnes**, final après toutes les vérifications navigateur. Aucun changement de comportement entre les exécutions.

Les17 entrées du manifeste antérieur G-R1 correspondent encore aux fichiers actuels : [comparaison bornée](../../artifacts/step142I/baseline-known-comparison.json). Cela établit une continuité sur ces fichiers, **pas** les différences exhaustives depuis141.Z. Le nouveau générateur de manifeste et les preuves142.I sont les seules créations du lot ; le rapport est actualisé. Aucun commit, tag, branche ou déplacement du projet.

## 8. Environnement, autorisations et commandes

Versions relevées : Node `v24.21.0`, Playwright `1.64.1`, TypeScript `5.9.3`, Chrome local `157.0.8103.38` ; autres valeurs dans [tool-versions.json](../../artifacts/step142I/tool-versions.json). `packageManager` déclare `pnpm@10.15.1`. Le contrôle de version pnpm dans le bac à sable a affiché `12.10.1` avec avertissement de verrou du magasin inaccessible ; il n'atteste pas une version effective distincte pendant les commandes autorisées. Aucun pnpm/package/browser installé ou mis à jour. Cette nuance d'outillage est conservée, sans inventer une version exécutée.

Chaque commande de test ci-dessous a été demandée normalement avec `require_escalated`, question explicite, et effectivement autorisée. Aucun refus d'autorisation utilisateur ni contournement ; `pnpm.cmd`, aucune modification d'ExecutionPolicy. Ordre réel : Vitest complet, réseau, TypeScript, A, B, ACK wrong, ACK mixed, six mobiles.

```powershell
pnpm.cmd exec vitest run --reporter=json --outputFile=artifacts/step142I/vitest-results.json
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts --reporter=json --outputFile=artifacts/step142I/websocket-results.json
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/campaigns141z.browser.mjs --project=desktop --grep 'campaign A' --reporter=json > artifacts/step142I/chrome-A-runner.json
pnpm.cmd exec playwright test tests/browser/campaigns141z.browser.mjs --project=desktop --grep 'campaign B' --reporter=json > artifacts/step142I/chrome-B-runner.json
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs --grep wrong --reporter=json > artifacts/step142I/chrome-ack-wrong-runner.json
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs --grep mixed --reporter=json > artifacts/step142I/chrome-ack-mixed-runner.json
pnpm.cmd exec playwright test tests/browser/stage.browser.mjs tests/browser/military.browser.mjs tests/browser/mechanic.browser.mjs tests/browser/counter-intel.browser.mjs tests/browser/strategist.browser.mjs --project=mobile --reporter=json > artifacts/step142I/chrome-mobile-runner.json
```

Pas de nouveau mécanisme de scénario : conducteurs141.Z inchangés. Ils utilisent neuf BrowserContexts distincts, chacun authentifié comme un joueur, workers1/retries0. Seuls A puis B sont sélectionnés dans les deux premières commandes ; pas de scénarios skipped comptés comme réussis.

Les durées LOCKED90/30/20/30/25/90 secondes restent intactes. Les campagnes A/B utilisent l'horloge réelle ; B attend effectivement le timeout de30s en manche9. Les compléments wrong/mixed utilisent le mécanisme d'horloge contrôlée préexistant attesté en G, sans changement du scheduler ou des durées. Ce ne sont pas deux nouvelles campagnes intégrales.

## 9. Préflight fonctionnel et traces des manches

A/B partent de MISSION_DRAFT sur une partie fictive inédite `isolated-browser-campaign141z-<A/B>-<UUID>`, catalogue officiel opt-in et seed133. Pas d'identifiant MAIN/TEST. Tous les choix de missions et les neuf manches des neuf joueurs passent par React, sans auxiliaires moteur remplaçant un joueur de campagne. Le conducteur connaît les identités fictives pour renseigner les hypothèses, pas l'interface avant la fin.

Abréviations : P = PREPARATION, M = MARKET, MP = MILITARY_PROGRAMMING, A = ACCUSATION_WINDOW. Les phases automatiques intermédiaires sont consignées par l'hôte ; leur regroupement dans une projection ne devient pas un saut interactif.

| Manche | Campagne A : phases observées | Campagne B : phases observées | Transitions automatiques par campagne |
|---:|---|---|---:|
|1|P→M→MP→A|P→M→MP→A|12|
|2|P→M→MP→A|P→M→MP→A|12|
|3|P→M→MP→A|P→M→MP→A|12|
|4|P→M→MP→A|P→M→MP→A ; ACK perdu/récupéré|12|
|5|P→M→MP→A|P→M→MP→A ; combat résolu|12|
|6|P→M→MP→A|P→M→MP→A|12|
|7|P→M→MP→A|P→M→MP→A|12|
|8|P→M→MP→A|P→M→MP→A|12|
|9|P→M→MP→A→TRUTH_PHASE→GAME_ENDED|P avec joueur9 absent à expiration →M→MP→A→TRUTH_PHASE→GAME_ENDED|14|

Soit110 transitions chacune : neuf séries de douze, puis scoring/debrief finaux. Les [traces A](../../artifacts/step142I/A/phase-trace.json) et [B](../../artifacts/step142I/B/phase-trace.json) sont dérivées des journaux du joueur1 et des transitions serveur ; elles complètent, sans remplacer, les journaux complets des neuf destinataires et les résumés authoritative.

| Parcours | A | B |
|---|---:|---:|
| Choix de missions React |9|9|
| PASS_PREPARATION : envois réseau |81|81, dont un rejeu ;80 intentions manuelles +1 fallback serveur |
| Achats / passages Marché |18 /63|18 /63|
| Programmations militaires normales / renforcée |80 /1|80 /1|
| Passages / accusation combinée |81 /0|80 /1|
| Intervention / passages Stratège |1 /8|1 /8|
| Soumissions Vérité |9|9|
| Envois / IDs uniques / acceptations ledger |356 /356 /356|358 /357 /357|
| GAME_ENDED / manche finale |Oui /9|Oui /9|
| Erreurs consignées |0|0|

A programme Général, Diplomate, couverture, contre-Intel et planification. B programme Général, Diplomate, remplacement de mission, planification, sabotage joueur, sabotage militaire et réparation, puis accusation combinée. A et B annulent l'attaque renforcée en manche2 ; **aucun combat effectif dans A** n'est inventé depuis cette annulation. B réalise une attaque normale contre Défense en manche5 : `player-2 → player-3`, DEFENDER_WIN. Les effets et branches absents de ces campagnes gardent les preuves ciblées C–G ; les deux campagnes ne remplacent pas toute cette couverture.

## 10. Rôles, résultats et scores

| Joueur | A rôle / armée | B rôle / armée |
|---|---|---|
|1|DIPLOMAT /AIR|STRATEGIST /NAVAL|
|2|SPY /AIR|SOLDIER /LAND|
|3|DOUBLE_AGENT /AIR|MECHANIC /AIR|
|4|MECHANIC /NAVAL|GENERAL /NAVAL|
|5|STRATEGIST /NAVAL|SABOTEUR /NAVAL|
|6|GENERAL /NAVAL|SOLDIER /LAND|
|7|SOLDIER /LAND|INTEL_OFFICER /AIR|
|8|SOLDIER /LAND|SOLDIER /LAND|
|9|SOLDIER /LAND|DIPLOMAT /AIR|

Union des neuf types, composition légale par campagne. Le roster n'est pas réécrit après création. B comporte au moins une mission accomplie, vérifiée dans les vues ; le choix/remplacement vise notamment Préparation méthodique.

Les dix-huit formulaires Vérité sont remplis depuis React. Réponses correctes :16 brut →5 PM chacun, sans bonus combiné ajouté. Le serveur finalise jusqu'à GAME_ENDED, classement neuf joueurs affiché dans chaque client. Pas de manche10. Les rangs et totaux suivants viennent des projections/résumés authoritative, pas d'un classement recalculé dans React :

| A rang | Joueur(s) | Total PM | B rang | Joueur(s) | Total PM |
|---:|---|---:|---:|---|---:|
|1|1|11|1|9|11|
|2|8|8|2|1|10|
|3|2,3,4,5,6,7,9|7 chacun|3|7|9|
|—|—|—|4|4|8|
|—|—|—|5|2,3,5,6,8|7 chacun|

Les captures finales rendent les ex æquo et catégories projetées. Dans A, le snapshot final est sérialisé/restauré en mémoire sous un identifiant fictif dérivé, puis un nouveau client Chrome authentifié retrouve exactement le classement et son score ; aucune réinitialisation du catalogue ou du ledger. Ce n'est pas un redémarrage PostgreSQL. Les attentes sont celles des conducteurs existants et les résultats indépendants conservés ci-dessus ; aucune assertion renforçant artificiellement la couverture des scores non exercés.

## 11. Vérification spécifique ACK142.G-R1

**Preuves de campagnes :** A/B exercent les ACK normaux. B manche4 coupe le véritable ACK d'un PASS_PREPARATION accepté ; resynchronisation explicite puis retransmission strictement égale de l'enveloppe originale ; reçu duplicate, commandId inchangé.358 envois pour357 acceptations, pas de double passage ni de coût/effet supplémentaire.

**Compléments distincts, sur le même manifeste :** wrong et mixed, desktop1440×900 et mobile390×844, soit quatre scènes. Le propriétaire remplit le vrai formulaire Vérité après huit réponses réseau auxiliaires ; ce ne sont pas neuf joueurs Chrome×neuf manches supplémentaires. L'ACK accepté est coupé, puis la récupération courante retenue avant livraison. Le proxy rejoue une ancienne commande réellement acceptée du même joueur ; le serveur produit un vrai ACK duplicate étranger. Les tests exigent que l'attente et les contrôles restent présents. Puis l'enveloppe courante est libérée ; son ACK retire le panneau et le bandeau générique.

Quatre `foreign-ack-observation.json` : ACK étranger reçu, attente courante conservée, retransmission retenue avant livraison. Quatre `recovery-observation.json` : enveloppes égales, duplicate reçu, GAME_ENDED, bouton absent, `waitingMessageVisible:false`. Wrong−16→0 PM ; mixed8→2 PM, données serveur et DOM. Pas de réponse authoritative simulée dans React.

Les13 tests `command-recovery.test.tsx` passent dans la suite complète : dont équivalence ACK normal/récupéré, ACK étranger, ACK invérifiable, garde d'une commande déjà en attente et préservation de l'enveloppe. Les parcours mobiles Military/Mécanicien/contre-Intel/Stratège complètent clics, pending/refus, replay et reconnexion. Aucune nouvelle commande métier à la seule reconnexion. L'assertion initialement rouge G `expect(stale).toHaveCount(0)` est conservée et verte dans les deux wrong, ainsi que dans les variantes mixed. Aucun test supprimé, ignoré, affaibli ou converti en `fails`.

## 12. Confidentialité, CAS et idempotence

| Surface | Vérification réellement effectuée | Borne |
|---|---|---|
| Identités/ressources adverses | Chaque projection de campagne avant la fin : pas d'armyId/roleId/resources/private dans les joueurs publics, pas de debrief ; erreurs JS recueillies | Pas de preuve absolue de tous canaux temporels |
| Rôles secrets, versions et messages |39 W réexécutés : mondes appariés I/J/P/S/Q/U/V/W/X/Y, ACK, versions, séquences/messages, réparation cachée et restauration | Versions sécurisées et comparaisons nommées ; historiques conservés explicitement |
| CAS et rollback | Suite complète +39 W : conflit, un gagnant, aucune mutation partielle, ledger et rejouement | Mémoire/test ; pas un test PostgreSQL réel ni preuve multiprocessus |
| Reconnexion d'une commande acceptée | B ACK perdu puis duplicate original ; A restauration finale ; quatre compléments ACK, six mobiles | Intention conservée en mémoire de page ; aucune durabilité locale après destruction totale promise |
| Timeout | B préparation joueur9 expirée à la vraie date sans reconnexion qui prolonge ; suites deadlines/scheduler existantes vertes | Pas nouveau rejeu des24 scènes de G ; leurs preuves restent conservées |
| Nouvelle connexion/remplacement |39 W dont reconnection-network ; six mobiles incluent les scénarios de remplacement existants | La révocation spontanément silencieuse reste limitée au périmètre accepté |

Les événements/ACK/projections ne sont pas enrichis par142.I. Les journaux livrés omettent jetons, URL de session, snapshots intégraux et valeurs secrètes inutiles. Les programmes propriétaires et états temporaires ne deviennent pas publics pour produire la preuve. La connaissance des comptes fictifs par le conducteur n'est pas une exposition à l'interface avant la phase autorisée.

## 13. Résultats techniques réels

| Vérification142.I-R1 | Résultat | Preuve |
|---|---|---|
| Vitest complet |**1545/1545**,0 échec,0 pending,88 fichiers|[résultat natif](../../artifacts/step142I/vitest-results.json)|
| WebSocket dédiés |**39/39**,0 échec,2 fichiers ; déjà inclus dans1545|[résultat natif](../../artifacts/step142I/websocket-results.json)|
| TypeScript sans émission |**PASS**, sortie0, aucun diagnostic|Exécution autorisée, résumé des vérifications ; pas de fichier runner TS natif prétendu existant|
| Campagne A |**1/1 PASS**,0 skipped/flaky ; runner91,33s, scénario87,253s|[runner A](../../artifacts/step142I/chrome-A-runner.json), [journal](../../artifacts/step142I/A/journal.json), [serveur](../../artifacts/step142I/A/authoritative-summary.json)|
| Campagne B |**1/1 PASS**,0 skipped/flaky ; runner106,80s, scénario103,892s|[runner B](../../artifacts/step142I/chrome-B-runner.json), [journal](../../artifacts/step142I/B/journal.json), [serveur](../../artifacts/step142I/B/authoritative-summary.json)|
| ACK wrong D/M |**2/2 PASS**,20,35s|[runner](../../artifacts/step142I/chrome-ack-wrong-runner.json)|
| ACK mixed D/M |**2/2 PASS**,18,40s|[runner](../../artifacts/step142I/chrome-ack-mixed-runner.json)|
| Six mobiles complémentaires |**6/6 PASS**,110,33s|[runner mobile](../../artifacts/step142I/chrome-mobile-runner.json)|
| Manifeste final |**IDENTIQUE** : liste, tailles, empreintes, global|[comparaison](../../artifacts/step142I/manifest-comparison.json)|

Total Chrome : **12 tests distincts réussis**, dont **2 campagnes intégrales**, **4 scènes ACK ciblées** et **6 parcours mobiles**. Aucun échec de test ni correction de fixture pendant cette reprise. Les résultats Vitest/Chrome ne sont pas additionnés comme une même métrique.

## 14. Captures, journaux et liaison des preuves

[Résumé machine](../../artifacts/step142I/verification-results.json) relie les résultats à l'empreinte globale du gel. [Index des100 fichiers de preuve courants](../../artifacts/step142I/evidence-index.json) contient chemin, taille et SHA-256 ; son propre contenu n'est pas auto-haché. Les répertoires de sauvegarde `previous-*` sont séparés des preuves nouvelles et exclus de cet index.

**64 PNG renouvelées** : A5, B4, compléments ACK20, mobiles35. Les dates des64 captures sont postérieures au début de leur exécution respective ; aucune ancienne image simplement présente n'est comptée comme une preuve nouvelle. Captures représentatives :

- [Classement A](../../artifacts/step142I/A/final.png), [classement A restauré](../../artifacts/step142I/A/final-restored.png).
- [Classement B](../../artifacts/step142I/B/final.png), [manche9 B](../../artifacts/step142I/B/round-9.png).
- [ACK réglé desktop](../../artifacts/step142I/ack/desktop/wrong/02-ack-settled.png), [ACK réglé mobile](../../artifacts/step142I/ack/mobile/mixed/02-ack-settled.png).
- [Observation ACK étranger mobile](../../artifacts/step142I/ack/mobile/mixed/foreign-ack-observation.json), [récupération mobile](../../artifacts/step142I/ack/mobile/mixed/recovery-observation.json).

Classement A et ACK réglé mobile ont été examinés visuellement : hiérarchie/rangs lisibles et bandeau obsolète absent. Les assertions DOM/réseau apportent les résultats, pas les images seules. Les captures de phases de Z restent des en-têtes, pas une assertion visuelle exhaustive de tous panneaux.

Les conducteurs existants écrivent toujours dans leurs dossiers historiques. Avant exécution, `step141Z`, `step142G-R1` et les dossiers mobiles concernés ont été sauvegardés sous `step142I/previous-*`. Après chaque exécution, seuls les résultats du périmètre rejoué sont copiés vers A/B/ack/mobile-non-regression. Les autres scénarios G non rejoués ne sont pas revendiqués comme résultats142.I. Aucun changement du conducteur pour réorienter ses sorties n'a été nécessaire.

## 15. Incidents, nettoyage et isolation

Incidents d'outillage conservés :

1. Les fichiers de configuration `.ts` initialement recherchés n'existent pas ; les configurations réellement présentes ont été lues, sans en créer d'autres.
2. Le contrôle pnpm sandbox a signalé un verrou du magasin inaccessible ; les commandes de tests ont ensuite été soumises avec autorisation normale. Aucune installation ni modification de sécurité.
3. L'inspection CIM finale initiale a échoué avec « Accès refusé » dans le bac à sable. Les compteurs zéro calculés après cet échec n'étaient **pas une preuve valide** ; ils ont été remplacés par une inspection en lecture seule explicitement autorisée, avec arrêt sur erreur. Cette seconde inspection a réellement réussi. Il ne s'agissait pas d'un refus d'approbation utilisateur ; aucun refus contourné.

Les hôtes utilisent exclusivement `InMemoryGameRepository`, nouvelles sessions temporaires et catalogue officiel opt-in. Les lanceurs retirent PG/DATABASE_URL/identifiants de lancement historiques des environnements enfants ; le contexte scheduler mémoire interdit les pilotes PostgreSQL. Les routes navigateur sont limitées au loopback3102/5174. Les trois tests historiques reconnection-network emploient leur loopback éphémère isolé existant, pas MAIN/TEST ni PostgreSQL partagé.

Après chaque campagne, les contextes sont fermés, le client arrêté par son IPC, l'hôte par son fichier de contrôle privé et sa fermeture normale ; ses timers s'arrêtent et ses fichiers temporaires possédés sont nettoyés. Les conducteurs assertent aussi la libération des ports. Aucun arrêt global de Node/Chrome.

[Contrôle final autorisé](../../artifacts/step142I/isolation-final.json) : **0 listener3102/5174,0 processus Node isolé correspondant aux lanceurs de test,0 Chrome à profil Playwright résiduel**. Aucun processus historique arrêté ou redémarré. MAIN/TEST et leurs parties n'ont été ni consultés ni commandés ; aucun accès PostgreSQL partagé, migration, déploiement, multiprocessus, dépendance, catalogue, règle ou scheduler modifié. Aucun PID historique inchangé n'est inventé : la preuve est l'absence d'intervention, les gardes d'isolation et le contrôle des seuls processus/ports de test.

## 16. Lacunes résiduelles et verdict limité

**PASS proposé pour142.I : continuité des preuves démontrée sur le manifeste SHA-256 autorisé.** Deux vraies campagnes complémentaires neuf joueurs×neuf manches ont atteint GAME_ENDED sur les mêmes345 fichiers, avec scores/rangs, transport réel, confidentialité testée et récupération ACK. Les compléments sur la même version confirment le correctif G-R1. La lacune de preuve « pas de campagne intégrale actuelle après R1 » identifiée en H est traitée, sans prétendre reconstruire l'historique Git.

Réserves inchangées :

- Périmètre de certification finale à confirmer indépendamment ; la révocation silencieuse est acceptée seulement pour l'exploration supervisée, pas automatiquement pour exploitation publique.
- Pas neuf clients mobiles pendant neuf manches complètes ; mobile ciblé explicitement distinct. Pas toutes les combinaisons de pouvoirs, recettes et missions dans ces deux campagnes.
- Pas de création/lobby autonome ; provisionnement par le banc/opérateur.
- Historique Git et V1 autonome indisponibles ; compatibilité historique ne signifie pas correction rétroactive des anciens oracles.
- Dépendances installées/caches exclus du manifeste selon l'autorisation ; manifestes/lockfile et versions outils relevés. Pas une image complète du système ni garantie d'identité de chaque binaire installé.
- Intention incertaine conservée en mémoire de page, sans durabilité locale après destruction totale ; limites du transport documentées.
- Aucun essai sur PostgreSQL réel, scheduler historique non raccordé, propriété exclusive distribuée non démontrée.

**GO exploratoire supervisé conservé. Aucune certification navigateur exhaustive automatiquement accordée par142.I. NO-GO déploiement persistant multiprocessus maintenu.** La suite éventuelle est une validation indépendante de la grille et du périmètre à partir de ces preuves ; elle requiert un mandat utilisateur distinct.

## 17. Fichiers et arrêt

- Créé : `scripts/certification-manifest142i.mjs`.
- Actualisé : ce rapport, STOP initial conservé comme historique.
- Créés : manifestes, comparaisons, index, résultats natifs, copies de journaux/captures et sauvegardes sous `artifacts/step142I/`. Sorties générées des conducteurs historiques renouvelées, antérieures sauvegardées.
- **Aucun fichier de production, test existant, configuration, dépendance, règle, protocole, projection privée, catalogue ou scheduler modifié.**

**STOP après142.I-R1 et ce rapport. Attente de validation explicite ;142.J et chantier persistant non engagés.**
