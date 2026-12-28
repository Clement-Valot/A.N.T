# 142.J — Décision finale de certification navigateur MVP

**Verdict actuel après142J-R1 : GO — CERTIFICATION NAVIGATEUR MVP, PÉRIMÈTRE ISOLÉ ET SUPERVISÉ UNIQUEMENT.** La décision utilisateur accepte explicitement la limitation de révocation silencieuse dans ce seul périmètre. Revue finale, matrice et limites aux sections13–17. Aucun déploiement autorisé ; exploitation publique NON AUTORISÉE, architecture persistante multiprocessus NO-GO.

Les sections1–12 et le texte initial ci-dessous sont conservés comme historique du premier verdict ; leurs mentions « arbitrage manquant », « version candidate » et NO-GO navigateur sont remplacées, pour le périmètre accepté seulement, par la décision des sections13–17. Aucun résultat de test ni critère technique n'est modifié.

8 novembre 2026. Audit statique initial exclusivement. **Décision initiale C : NO-GO CERTIFICATION NAVIGATEUR en l'état des arbitrages de portée avant142J-R1.**

Les critères techniques finis de142.B sont démontrés dans leurs périmètres validés ;142.I-R1 clôt la réserve de continuité des campagnes après142.G-R1. Aucun nouveau défaut fonctionnel ou défaut de confidentialité n'est démontré. La réserve restante est l'acceptation de la révocation silencieuse **pour la certification**, distincte de l'acceptation déjà accordée à l'exploration supervisée. Ce rapport ne transforme pas cette dernière en une autorisation plus large.

| Périmètre | Décision142.J |
|---|---|
| MVP exploratoire supervisé, nouvelles parties mémoire | **GO maintenu**, limites142B-R1 inchangées |
| Certification navigateur sur banc mémoire isolé | **NO-GO avant arbitrage explicite de portée multi-onglets** ; critères techniques favorables ci-dessous |
| Déploiement public persistant multiprocessus | **NO-GO indépendant et maintenu** |

Il ne s'agit pas de déclarer le jeu prêt pour un lancement public. Aucun test n'a été relancé, aucun serveur lancé ni aucune donnée de partie consultée pendant142.J. Seule création : ce rapport.

## 1. Sources et hiérarchie

Les rapports ci-dessous ont été lus dans leur intégralité ; les contenus déjà examinés lors de H/I ont été confrontés aux fichiers présents, aux références et aux empreintes. Les sections historiques BLOCKED/FAIL de E/G/I sont distinguées des reprises ultérieures effectivement validées.

| Source | Utilisation |
|---|---|
| [142.B — readiness](CERTIFICATION-NAVIGATEUR-READINESS-142B.md) | Grille obligatoire §8, G01–G16, règle de décision et réserve de portée |
| [142.H — revue finale](CERTIFICATION-NAVIGATEUR-FINALE-142H.md) | G11 après modification du handler commun ; arbitrage de portée encore nécessaire |
| [142.I et R1](CAMPAGNES-CERTIFICATION-FINALE-142I.md) | Gel345, campagnes A/B sur source actuelle, compléments ACK/mobile et limites |
| [141.Z](CAMPAGNES-CHROME-MVP-141Z.md) | Scénarios de référence, rosters, phases et limites initiales ; ses preuves d'origine restent historiques |
| [142.C](CLOTURE-CERTIFICATION-NAVIGATEUR-142C.md) | Seuils/passifs G01/G02 |
| [142.D](CLOTURE-CERTIFICATION-NAVIGATEUR-142D.md) | Diplomate, chaîne Intel, portion Intel deG10 |
| [142.E et R1](CLOTURE-CERTIFICATION-NAVIGATEUR-142E.md) | Économie, classes de recettes, portion ressources/piles deG10 |
| [142.F](CLOTURE-CERTIFICATION-NAVIGATEUR-142F.md) |21 missions, participation et récompense unique, accusations |
| [142.G et R1](CLOTURE-CERTIFICATION-NAVIGATEUR-142G.md) | Six délais, expirations, wrong/mixed et correction réelle du bandeau |
| [Journal LOCKED](../decisions/DECISION-LOG.md), [M2.13](../technical/M2.13-game-core-lock.md), [M2.6.1](../technical/M2.6.1-intel-role-countermeasures.md), [WebSocket](../technical/WEBSOCKET-CONNECTIONS.md) | Barème final, priorités Intel, versionnement et connexion unique ; P1–P6 et décisions139/141 applicables |
| Manifestes, index, résultats natifs, journaux et sources de tests cités | Concordance source/assertion/exécution ; pas de PASS depuis une capture seule |

Priorité : décision utilisateur LOCKED postérieure applicable à la version de partie, contrat consolidé, code comme constat, rapport comme preuve d'exécution. Les anciens textes manuels de désinformation restent historiques ; I/J imposent le faux généré caché sur les nouvelles versions. M2.13/141X-R1 remplacent les anciennes formulations de scoring : ±1 brut par champ, sans bonus combiné, conversion sur16. Les durées prototypes sont remplacées par P1–P6/139.B. Aucune contradiction mécanique LOCKED non résolue identifiée ; aucune règle arbitrée dans142.J.

## 2. Version candidate et traçabilité vérifiée

**Aucune version n'est formellement certifiée par cette décision NO-GO.** La version candidate évaluée est celle de142.I-R1 : nouvelles parties `ANT_MVP_1_PRIVATE_SABOTAGE`, catalogue officiel opt-in, provisionnement opérateur, serveur mémoire unique et Chrome local.

Identifiant de source autorisé142I-R1 :

```text
ad0a494d45e1cfad58d66af4d9efc547b8c98fa1949814f129f0cd9b26faf400
```

[Manifeste initial345](../../artifacts/step142I/manifest-before.json), [manifeste final345](../../artifacts/step142I/manifest-after.json), [comparaison avant/après](../../artifacts/step142I/manifest-comparison.json), [index des preuves](../../artifacts/step142I/evidence-index.json).

### Contrôles statiques effectués dans142.J

- Recalcul indépendant en mémoire de l'empreinte canonique : lignes JSON `[chemin relatif,taille,sha256]` triées selon l'ordre archivé, LF final, UTF-8 sans BOM, puis SHA-256. Empreinte globale identique à celle annoncée, avant et après.
- Les345 chemins, tailles et SHA-256 correspondent toujours aux fichiers présents. Inventaire actuel selon les exclusions autorisées :345 ; aucun ajout/retrait avant création de ce rapport.
- Les100 fichiers indexés de preuve142.I existent et leurs empreintes correspondent ; aucun fichier manquant ou modifié détecté.
- Correspondance des empreintes de sources suivies C7/7, D8/8, E11/11, F8/8, G-R1 17/17 avec la version figée I. C'est une continuité bornée des suivis anciens, pas la reconstruction d'une empreinte intégrale rétroactive de C–G.
- Journaux actuels C14, D12, E26, F32, G-R1 24 :108 statuts PASS retrouvés. Les assertions et leur portée sont celles référencées dans la matrice suivante ; le statut seul ne suffit pas à généraliser un résultat.
- Résultats natifs I :1545 Vitest réussis/0 échoué/0 pending ;39 réseau réussis/0 échoué ; Chrome A1, B1, wrong2, mixed2, mobile6, chacun0 unexpected/0 skipped/0 flaky.

Les dépendances installées/caches, artefacts générés, fichiers sensibles et rapport I sont exclus conformément à142I-R1. Les sources/tests/assets, manifestes de dépendances/lockfile, scripts/configurations et documents de référence sont inclus. La création du présent rapport J ajoute un document d'audit sans effet runtime ; elle ne modifie pas les345 entrées figées ni l'identifiant archivé. Aucun nouveau manifeste ou index n'est écrit pendant J.

Commit, branche, différences exactes depuis141.Z et classement suivi/non suivi : **INDISPONIBLE**, conformément à l'arbitrage sans Git. Le gel identifie les sources, pas une image exhaustive de la machine ou de `node_modules`. Node/Chrome/Playwright/TypeScript relevés dans I ; nuance conservée sur la version effective pnpm, dont la requête sandbox avait produit un avertissement. Ce point n'est pas converti en différence de source ni en test échoué.

## 3. Nature des preuves

- **D — directe conservée** : résultat natif d'exécution, observation authoritative ou assertion DOM/réseau et journal associé, inspectés statiquement ici. Cela ne signifie pas une nouvelle exécution142.J.
- **I — indirecte/composée** : conclusion issue de plusieurs niveaux, par exemple seuil moteur + rendu Chrome représentatif, ou TypeScript attesté par l'exécution validée I et son résumé sans sortie native dédiée.
- **N — non démontrée ou exclue** : pas de preuve revendiquée. Une absence de preuve n'est pas un bug démontré.

M = moteur/service, W = WebSocket réel, B = vrai client React dans Chrome ; D/M = desktop/mobile. Un CAS interne reste une preuve M/W : le navigateur ne l'observe pas directement. Les préconditions de seuils, compteurs et possessions historiques des fixtures restent déclarées ; elles ne deviennent pas des acquisitions Chrome passées.

## 4. Matrice G01 à G10

PASS signifie satisfaction du critère fini de142.B dans sa portée, pas toutes les permutations de parties, pouvoirs ou cartes. Les compléments M/W ne sont pas présentés comme un parcours B.

| ID | Exigence et résultat attendu | Preuve exacte et niveau | Décision technique et limites |
|---|---|---|---|
| G01 | Soldat ≥2 victoires et ≤1 défaite ; Officier deux missions ; Général points0/1/5/6/7 et plafond3 | C `passive-score142.test.mjs`, `passive-scores142.browser.mjs` ; `step142C/{desktop,mobile}/{zero,below-half,half,above-half,cap}/journal.json`, résumés authoritative ; finalisation réelle | **PASS**, D M/W/B D/M pour frontières nommées ; compteurs antérieurs déclarés |
| G02 | Passifs Espion, Agent Double, Mécanicien, Saboteur ; contrefactuel Stratège | C `sabotage-changes/control`, seuils Espion0/1/2 et DA0/3/4/5, armes Mécanicien distinctes/consommées ; W et N141W contrefactuel ; [half](../../artifacts/step142C/desktop/half/journal.json) | **PASS borné**, D/I ; certaines activations réalisées ailleurs, pas toutes dans une même scène finale |
| G03 | Première pièce Diplomate seulement si livré, plafond8, seconde+0 ; −2 par attaquant protégé | D `diplomat-deliveries`, `diplomat-cap`, `diplomat-multiple` D/M ; [journal livraisons](../../artifacts/step142D/desktop/diplomat-deliveries/journal.json) ; test service CAS livraison | **PASS**, D ; revenus séparés, deux vrais combats B ; contrôle sans protection M, pas second Chrome apparié |
| G04 | FORCE construite5 ; JAMMER→Espion→couverture→désinformation→vérité ; faux unique après blocage | AI contre-couverture ; D `spy-disinformation-ARMY/ROLE`, `jammer-disinformation` D/M ; [ROLE](../../artifacts/step142D/desktop/spy-disinformation-ROLE/journal.json), assertions des clés du carnet/propriétaire/tiers | **PASS sur chaînes nommées**, D ; aucun renseignement bloqué livré ni charge remboursée ; pas toutes combinaisons temporelles |
| G05 | Planification autre acheteur/autre carte/plancher ; cumul ; épuisement ; débit unique | E `other-buyer`, `other-card`, `floor`, `cumulative`, `exhaustion` D/M ; [cumul](../../artifacts/step142E/mobile/cumulative/journal.json), résumés inventory117 ; N concurrence et reprise | **PASS borné**, D ; cumul2 et plancher0 ; épuisement changement de manche également M, pas nouvelle campagne B dédiée |
| G06 | Alternatives complètes, familles, UNIVERSAL, ingrédients distincts et liés à la cible, fusion/PM/alignement | E `heavy-first`, `linked`, `same-family`, `universal-three`, `explicit-universal`, `arsenal-first/second`, `three-slots` D/M ; AR branche lourde complémentaire ; [Jugement](../../artifacts/step142E/desktop/universal-three/journal.json), `recipes-step113.test.ts` | **PASS par classes**, D/I ; refus sans mutation B, doublon de pile malformé M/W ; R11 quantité0 exclue. Pas87 achats requis |
| G07 |21 missions ±, conditions personnelles, six combats cumulés, récompense unique | F `missions-closure142.test.mjs` matrice21/21 ; [32 scènes](../../artifacts/step142F/scenes-manifest.json) et [collective combat](../../artifacts/step142F/desktop/collective-combat/journal.json) ; trois combats en manche1 puis trois en2, manche3 calme | **PASS selon grille B**, D/I ; M21/21 et B par famille. Campagne parfaite simultanée M/régression, pas21 campagnes B |
| G08 | Accusations ARMY/ROLE/BOTH vraies/fausses, ±1/±2, cap, solvabilité et fingerprint | F D/M `army-true/false`, `role-true/false`, `both-true/false`, `cap`, `insolvent`, `fingerprint` ; N141V ; I B accusation combinée réelle en manche4 | **PASS borné**, D ; combinée moitié correcte M ; revenus distingués des gains/pénalités |
| G09 |90/30/20/30/25/90s, fallbacks, dates stables, Stratège indépendant, derniers absents | G-R1 [24 scènes](../../artifacts/step142G-R1/scenes-manifest.json), `expirations142.test.mjs` et conducteur ; duration−1/+1/+0, nouvel hôte restauré, accepted/unreceived-prep, market-pass/accusation-locked ; N scheduler ; I B vrai timeout30s | **PASS mémoire isolée**, D/I ; horloge contrôlée G ne calibre pas le décompte local pendant ses sauts ; scheduler historique exclu |
| G10 | Carnet entier, propres ressources/charges/piles/instances après reconnexion et rejeu | D exactOwn/ownStacks/champs carnet ; E26 achats avec ACK perdu + login neuf ; F missions ; G et I ACK vrai/étranger ; N reprise, conflits, versionnement | **PASS sur reprises nommées**, D/I ; histoire profonde arbitraire et intention locale durable après destruction de page non promises |

La fermeture G01–G10 n'efface pas les réserves de portée. Elle repose sur les équivalences et niveaux de preuve acceptés par B, sans exiger rétroactivement21 parties complètes,87 achats ou neuf clients mobiles sur neuf manches.

## 5. Campagnes intégrales actuelles et neuf rôles

Preuves I : [runner A](../../artifacts/step142I/chrome-A-runner.json), [journal A](../../artifacts/step142I/A/journal.json), [résumé A](../../artifacts/step142I/A/authoritative-summary.json), [trace A](../../artifacts/step142I/A/phase-trace.json) ; [runner B](../../artifacts/step142I/chrome-B-runner.json), [journal B](../../artifacts/step142I/B/journal.json), [résumé B](../../artifacts/step142I/B/authoritative-summary.json), [trace B](../../artifacts/step142I/B/phase-trace.json).

| Contrôle | A | B |
|---|---|---|
| Clients et parcours |9 contextes Chrome, choix de missions puis9 manches réelles|Identique, composition complémentaire|
| Phases par manche |PREPARATION→MARKET→MILITARY_PROGRAMMING→ACCUSATION_WINDOW, puis vérité/fin en9|Identique ; timeout préparation joueur9 en manche9|
| Transitions automatiques |110|110|
| Envois / commandId uniques / ledger accepté |356/356/356|358/357/357, ACK perdu/rejeu en manche4|
| Achats / passages Marché |18/63|18/63|
| Accusations |81 passages|80 passages et1 BOTH|
| Combat |Attaque renforcée annulée, pas de combat effectif inventé|Attaque normale player2→player3 en manche5, DEFENDER_WIN ; renforcée annulée en2|
| Final |GAME_ENDED manche9, neuf résultats|GAME_ENDED manche9, mission accomplie et neuf résultats|
| Erreurs journalisées |0|0|

Scores serveur : A rang1 joueur1=11, rang2 joueur8=8, autres rang3=7 ; B joueur9=11/rang1, joueur1=10/rang2, joueur7=9/rang3, joueur4=8/rang4, autres7/rang5. Tous les formulaires corrects donnent16 brut→5 PM vérité ; aucun bonus combiné. Classement authoritative affiché, pas de tri concurrent client. A restaure le snapshot final en mémoire et retrouve classement/score identiques dans un nouveau client ; pas preuve PostgreSQL.

Union de rôles : A Diplomate/Espion/Agent Double/Mécanicien/Stratège/Général +trois Soldats ; B Stratège/Soldat/Mécanicien/Général/Saboteur/Officier/Soldat/Soldat/Diplomate. Chaque partie a six spéciaux distincts, trois Soldats et trois joueurs de chaque armée. Neuf types couverts sur les deux rosters, pas neuf rôles uniques simultanés imposés artificiellement.

Attribution n'est pas effet démontré : passifs/charges/résultats des neuf rôles sont rattachés à C/D/E/W/AI et N dans G01–G04, pas déduits du seul roster. Les cinq commandes O–S sont exercées dans leurs parcours ciblés/N ; I n'est pas présenté comme les exerçant toutes.

## 6. Confidentialité, résilience et ACK

**D :** projections de campagne sans rôle/armée/ressources privées dans les joueurs publics avant fin ; aucun debrief précoce ; carnets privés D et ressources/piles propres E. Les39 tests W archivés dans I comparent les surfaces nommées : GameView, gameVersion, ACK/refus, événements accessibles, nombre/ordre des messages, reconnexion/restauration. Exemples :141P normal/renforcé ;141S admissible/non admissible et réparation ;141I/J faux généré ;141U/V/W/X choix secrets ; remplacement ancien/nouveau socket. Les suites historiques qui reproduisent un oracle ne sont pas une preuve de correction rétroactive.

**D/I :** C/F ajoutent des mondes appariés de découvertes, contrefactuel et récompense privée ; CAS unique, perdant sans mutation partielle, concurrence/idempotence. Ces assertions M/W sont conservées et réexécutées dans la suite I ; la présence d'un formulaire B ne suffirait pas à les prouver. Aucune assurance absolue de tous canaux temporels n'est revendiquée.

ACK142.G-R1 : I B rejoue la même enveloppe après ACK accepté perdu. Les quatre compléments wrong/mixed D/M reçoivent un **vrai ACK duplicate d'une ancienne commande** pendant l'attente courante ; celle-ci doit rester affichée. Puis l'ACK courant règle la demande, bouton et bandeau d'attente disparaissent. [ACK étranger mobile](../../artifacts/step142I/ack/mobile/mixed/foreign-ack-observation.json), [règlement mobile](../../artifacts/step142I/ack/mobile/mixed/recovery-observation.json) : attente conservée avant, enveloppes égales, GAME_ENDED, PM2, `waitingMessageVisible:false` après. Wrong donne0 PM, mixed2 PM ; aucun résultat accepté fabriqué dans React.

Les13 tests command-recovery du runner I couvrent également ACK normal/récupéré, étranger/invérifiable, refus, garde anti-remplacement et enveloppe immuable. Double soumission ne devient pas une nouvelle intention après reconnexion. Les commandes engagées avant révocation peuvent aboutir et se récupérer ; elles ne sont pas annoncées annulées par la fermeture.

## 7. Desktop/mobile et résultats antérieurs vérifiés

| Preuve | Résultat conservé, non réexécuté dans J |
|---|---|
| [Vitest natif I](../../artifacts/step142I/vitest-results.json) |1545 PASS,0 FAIL,0 pending,88 fichiers|
| [WebSocket natif I](../../artifacts/step142I/websocket-results.json) |39 PASS,0 FAIL,2 fichiers ; inclus dans1545|
| TypeScript |PASS code0 selon exécution I validée et [résumé](../../artifacts/step142I/verification-results.json) ; preuve indirecte, pas nouveau runner TS ni relance J|
| Chrome intégral I |2 PASS desktop, zéro skipped/flaky ; neuf joueurs×neuf manches chacun|
| Compléments ACK I |4 PASS, wrong/mixed desktop et mobile|
| [Six mobiles I](../../artifacts/step142I/chrome-mobile-runner.json) |stage neuf joueurs ; sept actions militaires ; Mécanicien ; contre-Intel ; Stratège INTERVENE/PASS, tous PASS|
| C–G conservés |108 journaux PASS D/M, dont24 expirations R1 ; représentants par classe/mécanisme, pas108 parties complètes|

Desktop1440×900, mobile390×844.64 captures renouvelées dans I : campagnes9, ACK20, mobiles35 ; leurs empreintes figurent dans l'index vérifié. Les assertions sur rendu/absence d'erreur et contrôles de débordement sont celles des conducteurs ; aucune nouvelle revue ergonomique exhaustive J. Les images seules ne prouvent ni un CAS ni une confidentialité.

## 8. Grille obligatoire de142.B : décision par critère

| Critère de B §8 | Statut142.J | Preuve / réserve |
|---|---|---|
|9 joueurs×9 manches jusqu'à fin, sans saut interactif|**PASS**|I A/B, traces110 et GAME_ENDED ; preuve actuelle désormais liée au gel|
|Neuf types de rôles, au moins deux compositions légales|**PASS**|Rosters I et effets ciblés C–G|
|Pouvoirs, charges, verrous et résultats critiques|**PASS borné**|G01–G04/G10 ; M/W/B séparés|
|Marché, économie, construction et recettes par classes|**PASS**|G05/G06,117 instances, alternatives/familles/PM|
|Missions, progression et gain unique|**PASS**|G07,21/21 M et B par famille selon B|
|Combats, défense, transferts et scores|**PASS borné**|C/D/F, W contrefactuels, I combat réel et scores|
|Confidentialité des surfaces nommées|**PASS borné**|N/C/D/F/I, nouvelles versions ; pas garantie universelle|
|CAS, idempotence et rollback|**PASS M/W**|Résultats natifs I, invariants rattachés aux parcours ; pas coordination distribuée|
|ACK perdu, reconnexion, même commandId|**PASS**|G10 et I campagnes/compléments ; pas intention durable après reload total|
|Délais et joueurs absents|**PASS isolé**|G09/T/N, B timeout réel ; dates non renouvelées|
|Desktop et mobile critiques|**PASS borné**|C–G +I ; fullmobile9×9 non exigé par B|
|Aucun défaut bloquant connu actuel|**PASS du diagnostic**|Aucun FAIL nouveau démontré ; ne signifie pas absence absolue de bug|
|Traçabilité/version G11|**PASS selon142I-R1**|345 sources stables, global recalculé,100 preuves intègres ; Git indisponible explicitement autorisé|
|Réserve multi-onglets acceptée dans le périmètre certifié|**PARTIEL — arbitrage manquant**|Acceptation142B-R1 limitée à l'exploration ; pas d'acceptation distincte pour certification|
|Anciennes versions, original V1, persistance|**NOT TESTED/exclus de la certification candidate**|Anciens contrats non sécurisés rétroactivement ; conformité à V1 autonome non vérifiable ; PG/multiprocessus hors mandat|

Aucun FAIL technique actuel découvert. Une réserve d'acceptation non levée n'est pas masquée en PASS. Les limitations combinatoires explicitement hors grille ne deviennent pas de nouvelles exigences. La preuve de G11 ne signifie pas que tous les critères et acceptations de B sont automatiquement satisfaits.

## 9. Révocation silencieuse : seule décision de portée restante

Constat contractuel [WebSocket](../technical/WEBSOCKET-CONNECTIONS.md) : la nouvelle connexion remplace la référence active ; l'ancien socket ne reçoit plus de nouvelles projections et ses nouvelles commandes sont refusées. Il peut rester ouvert sans notification spontanée. Avant réception du signal existant `UNAUTHORIZED/CONNECTION_REPLACED`, son affichage « Connecté » et sa dernière vue peuvent donc rester figés. Après constat, le client désactive l'activité ; pas de reconnexion automatique qui reprendrait la place du nouveau client.

Les garanties d'autorité sont démontrées sur les scénarios Y/N. Le défaut n'est pas un droit résiduel d'agir ni une fuite privée prouvée. Il demeure une limitation UX de notification, **acceptée uniquement pour exploration supervisée** par142B-R1. Aucune règle ne promet déjà une notification instantanée ; ce rapport n'invente pas un heartbeat ou une nouvelle obligation protocolaire.

La grille B exige une acceptation du périmètre/exclusion. Le mandat142.J §3 précise : « Ne pas étendre cette acceptation à une exploitation publique ou à une certification plus large sans arbitrage explicite. » L'autorisation de réaliser l'audit ne remplace pas cet arbitrage.

Par conséquent, il n'est pas possible d'accorder ici A ou B en faisant implicitement de l'exploration une certification. Un GO CONDITIONNEL serait prématuré s'il présentait cette acceptation future comme déjà acquise. **La décision actuelle est C, NO-GO avant décision utilisateur ; le résultat technique favorable est conservé.**

### Question exacte à arbitrer avant tout GO

> Acceptez-vous explicitement, pour une certification navigateur strictement limitée au banc mémoire isolé et supervisé, l'absence de notification spontanée de révocation d'un ancien onglet, avec refus serveur de ses commandes, arrêt des nouvelles projections privées et absence de reconnexion concurrente automatique, sans étendre cette acceptation à l'exploitation publique ?

Il s'agit d'une proposition, **pas d'une nouvelle décision LOCKED enregistrée**. Si l'utilisateur accepte, une clôture documentaire peut examiner un GO limité sur les preuves actuelles, sans campagne supplémentaire arbitraire tant que les sources restent identiques. Si l'utilisateur exige la notification spontanée, un cadrage séparé du contrat sera nécessaire avant correction ; le NO-GO reste en vigueur. Aucune option choisie à sa place.

## 10. Conditions et exclusions exactes

La version candidate est limitée aux nouvelles parties sécurisées, mémoire unique privée, catalogue opt-in, sessions fictives ou de test provisionnées, Chrome local aux tailles testées. Les assertions concernent la grille finie et les représentants par mécanisme de B. Elles ne valent pas pour :

- Exploitation publique, PostgreSQL réel, plusieurs processus servant une partie, propriété distribuée du scheduler/hub/sessions, ou disponibilité après panne d'une infrastructure réelle.
- Autonomie de création/lobby/invitations sans opérateur, ni déploiement.
- Historiques manuels à oracle, restauration d'offre ancienne impossible, calcul depuis historique inconnu reconstitué ; aucune migration implicite.
- Survie durable d'une intention locale après destruction de la page ; notification instantanée de révocation ; tous canaux temporels ou toutes combinaisons de parties.
- Conformité à l'original V1 autonome absent, ni identité complète des binaires et de la machine au-delà des versions relevées/lockfile.

Scheduler : A mémoire isolée démontré, B lanceur historique non raccordé, C propriété multiprocessus PostgreSQL non démontrée. **A n'apporte aucune preuve de B/C.** Le NO-GO déploiement public persistant multiprocessus est maintenu indépendamment d'un futur verdict navigateur favorable.

## 11. Proposition143.A, sans exécution

**143.A proposé : arbitrage explicite de portée et clôture documentaire de la certification isolée.** Premier objectif : répondre à la question §9, sans modification de gameplay, moteur, protocole, scheduler ou persistance. Puis vérifier que la version candidate reste identique et formaliser, si les conditions sont réunies, un verdict strictement borné. Aucun nouveau test n'est prescrit simplement pour gonfler les totaux ; toute évolution runtime nécessiterait une analyse de l'impact sur les preuves.

Si la notification spontanée devient une exigence,143.A devra seulement cadrer le besoin et ses options avant autorisation d'implémentation. Un audit d'architecture persistante serait un mandat distinct, pas la suite automatique d'une certification navigateur.

Aucun143.A engagé. Aucune déclaration de jeu prêt au lancement public.

## 12. Isolation et arrêt

142.J a uniquement lu les sources/artefacts et calculé des inventaires/empreintes en mémoire. Aucun import de tests ou exécution de l'application, Vitest, TypeScript, WebSocket, Playwright ou Chrome ; aucun serveur lancé ; aucune requête PostgreSQL ; aucune inspection active des processus ou listeners MAIN/TEST. Aucune migration, dépendance, règle, test, source de production, configuration, scheduler ou déploiement modifié.

Les ports libres/processus nettoyés de I restent des preuves historiques ; leur état courant n'a pas été réattesté. Aucun processus de test J créé. Les manifestes et preuves anciens ne sont pas modifiés. Seul fichier créé : `docs/audits/DECISION-CERTIFICATION-NAVIGATEUR-142J.md`.

**STOP : NO-GO certification avant arbitrage de portée ; GO exploratoire supervisé maintenu ; NO-GO persistant multiprocessus maintenu. Attente de décision/validation explicite.143.A non engagé.**

---

## 13. Décision formelle142J-R1 et levée de l'unique réserve

**Arbitrage utilisateur142J-R1 : ACCEPTÉ.** La limitation de révocation silencieuse d'un ancien onglet WebSocket est acceptée pour la certification navigateur **sur banc mémoire isolé et supervisé uniquement**. Cette acceptation ne concerne ni production ni déploiement public ; elle ne modifie ni protocole, ni garanties serveur et ne supprime pas la limitation technique. Elle ne constitue aucune autorisation de déploiement.

Description exacte : après remplacement par une nouvelle connexion du même joueur dans la même partie, l'ancien socket peut rester ouvert sans signal spontané. Son dernier état « Connecté » et sa dernière vue peuvent rester affichés jusqu'au signal existant ou à une interaction. Cela ne lui rend aucun droit serveur. La certification n'affirme donc pas que tout onglet constate immédiatement sa révocation.

Garanties inchangées et obligatoires :

- Le serveur refuse toute nouvelle commande provenant d'une connexion révoquée ; aucune nouvelle projection privée n'est envoyée à cette référence.
- Une fermeture tardive de l'ancien socket ne retire pas la nouvelle connexion active.
- Une commande engagée avant remplacement peut aboutir ; une commande acceptée n'est pas annulée. L'ACK tardif est expurgé sur le socket révoqué ; sa récupération conserve commandId et enveloppe d'origine.
- Le client cesse de présenter la session comme active après constat du signal existant ; aucune reconnexion automatique concurrente ne reprend la place du nouvel onglet.

Les suites réseau129/141Y archivées dans [le résultat natif I](../../artifacts/step142I/websocket-results.json) couvrent remplacements, refus, fermetures tardives et récupération ; la décision ne remplace pas ces garanties par une simple tolérance UX. Aucun signal, heartbeat, retry ou fermeture forcée n'est ajouté.

### Vérification que la réserve était unique

La grille initiale §8 avait tous les critères techniques applicables en PASS, et une seule ligne PARTIEL interne : acceptation multi-onglets dans le périmètre certifié. H avait deux sujets : continuité de source G11 et portée de cette acceptation. I-R1 a traité G11 par le gel et les deux campagnes actuelles.142J-R1 traite maintenant la seconde question.

La relecture de H, I, des matrices et des preuves ne relève **aucun autre critère obligatoire ouvert dans la grille finie et le périmètre accepté**. Les exclusions déjà explicites de B restent exclues ; aucun critère n'est supprimé, assoupli ou remplacé par le seul total de tests. Les tests moteur, réseau et Chrome restent distingués, ainsi que les preuves directes et composées des sections3–7.

### Contrôles statiques de reprise

- Les345 fichiers des manifestes I sont toujours présents avec les mêmes tailles et SHA-256 ; aucune divergence détectée. Empreintes globales avant/après toujours identiques.
- Les100 fichiers de preuve indexés sont présents et correspondent à leurs empreintes ; aucun fichier de preuve modifié ou manquant.
- Les résumés A/B confirment GAME_ENDED, manche9,110 transitions chacun,356/357 acceptations. Les résultats natifs conservés et les matrices de G01–G10 restent ceux examinés en J ; aucun nouveau PASS dynamique n'est inventé.
- La seule différence documentaire hors des345 entrées est ce rapport J, créé puis actualisé pour enregistrer la décision. Le gel de sources I n'est ni modifié ni recalculé pour y incorporer ce rapport.

Aucune nouvelle exécution de test, serveur, Chrome, connexion réseau ou inspection de MAIN/TEST. Ces contrôles ne sont pas une nouvelle campagne.

## 14. Matrice finale des critères après142J-R1

| Critère inchangé de142.B | Statut final dans le périmètre certifié | Preuve / borne maintenue |
|---|---|---|
|9 joueurs×9 manches, sans saut interactif, jusqu'à GAME_ENDED|**PASS**|I A/B actuelles sur même gel ; neuf contextes React chacune,110 transitions et fin manche9|
|Neuf types de rôles via deux compositions légales|**PASS**|Six spéciaux distincts +trois Soldats par partie ; union des neuf types, effets ciblés séparés|
|Pouvoirs/charges/verrous/résultats critiques|**PASS borné**|G01–G04/G10, C–G et réseau ; préconditions historiques déclarées|
|Marché/économie/construction/recettes par classes|**PASS**|G05/G06,117 instances, refus, fusion et PM ; pas87 achats Chrome exigés|
|Missions/progression/récompense unique|**PASS**|G07,21 prédicats ± M et Chrome par mécanisme selon B|
|Combats/défense/transferts/scoring|**PASS borné**|C/D/F, contrefactuels W, vrai combat B et scores finaux ; pas toutes configurations B|
|Confidentialité sur les surfaces nommées|**PASS borné**|Vues, versions, ACK/refus, événements/messages et reconnexions appariés ; nouvelles versions sécurisées|
|CAS/idempotence/rollback|**PASS M/W**|Assertions service/réseau réexécutées dans I ; pas garantie distribuée|
|ACK perdu/reconnexion/commandId stable|**PASS**|G10 et I : mêmes enveloppes, duplicate, ACK étranger, bandeau réglé ; gardes anti-double soumission|
|Délais/expirations/absents|**PASS isolé**|G09/T/N, six durées inchangées et dernier fallback ; timeout réel de30s dans B|
|Desktop/mobile critiques|**PASS borné**|Campagnes intégrales desktop, C–G D/M et compléments mobiles I ; pas campagne intégrale neuf mobiles revendiquée|
|Aucun défaut bloquant actuel connu|**PASS du diagnostic**|Aucun FAIL actuel démontré dans ces preuves ; pas affirmation d'absence absolue de bug|
|Traçabilité de la version G11|**PASS selon142I-R1**|345 fichiers, manifeste initial/final identique, preuves liées ; Git explicitement indisponible|
|Acceptation de la réserve multi-onglets pour cette certification|**PASS documentaire142J-R1**|Limitation acceptée uniquement en mémoire isolée supervisée ; garanties serveur maintenues, aucune correction technique prétendue|
|Historiques non sécurisés/V1 autonome/persistance publique|**HORS PÉRIMÈTRE ; NON CERTIFIÉS**|Exclusions de B inchangées, aucune conversion en PASS et aucune migration|

La seule évolution de statut de critère entre la grille initiale et cette grille est la ligne d'acceptation142J-R1. Aucun autre PASS n'est obtenu par modification de règle ou relance sélective ; les preuves validées sont conservées.

## 15. Verdict actualisé et version certifiée

**GO — CERTIFICATION NAVIGATEUR MVP**  
**PÉRIMÈTRE ISOLÉ ET SUPERVISÉ UNIQUEMENT.**

La version certifiée est identifiée par le manifeste SHA-256 des345 fichiers de142.I-R1 :

```text
ad0a494d45e1cfad58d66af4d9efc547b8c98fa1949814f129f0cd9b26faf400
```

Fondement : G01–G10 clôturés dans leurs classes et niveaux de preuve acceptés ; continuité G11 prouvée ; deux campagnes réelles complémentaires **9 joueurs×9 manches** terminées à **GAME_ENDED** ; **1545 Vitest**, **39 WebSocket**, **TypeScript** et **12 tests Chrome** réussis dans I. Les12 Chrome sont deux campagnes complètes, quatre scènes ACK desktop/mobile et six parcours mobiles, pas douze campagnes. Les39 réseau sont inclus dans1545 ; les résultats sont antérieurs, validés et vérifiés statiquement, **non relancés dans J-R1**.

L'acceptation de la limitation142J-R1, désormais explicite pour cette certification, lève le dernier critère bloquant. Le passage de NO-GO initial à GO est donc une évolution de **l'acceptation du périmètre**, appuyée sur les mêmes preuves techniques ; il ne résulte ni d'une suppression du défaut UX accepté ni d'une extension de garanties serveur.

Conditions exactes : nouvelles parties à version sécurisée `ANT_MVP_1_PRIVATE_SABOTAGE`, catalogue officiel opt-in, provisionnement opérateur, repository mémoire privé, instance authoritative unique, Chrome local desktop/mobile aux tailles testées, supervision et limitations documentées. Toute évolution runtime pertinente doit être évaluée contre ce gel et sa couverture ; ce GO n'est pas une certification perpétuelle de versions futures.

| Périmètre | Décision finale142J-R1 |
|---|---|
|A. Exploration supervisée|**GO**|
|B. Certification navigateur isolée et supervisée|**GO**, limité à la version et aux conditions ci-dessus|
|C. Exploitation publique|**NON AUTORISÉE** ; aucune autorisation de mise en production ou de déploiement|
|D. Architecture persistante multiprocessus|**NO-GO**, indépendant et inchangé|

B ne prouve ni n'autorise C/D. Le jeu n'est pas annoncé prêt au lancement public.

## 16. Réserves de production et proposition143.A

Restent non certifiés et bloquants pour prétendre à une exploitation publique persistante : propriété exclusive du scheduler/hub/sessions entre processus ; restauration/arrêt/reprise PostgreSQL réelle sur infrastructure dédiée ; raccordement historique du scheduler ; périmètre de sécurité et d'exploitation public. L'absence de notification spontanée n'est pas acceptée pour la production par142J-R1. Les anciens oracles versionnés ne sont pas corrigés rétroactivement.

Les autres exclusions sont conservées : lobby autonome absent ; intention locale non durable après destruction de page ; original V1 autonome non retrouvé ; dépendances installées non intégralement hachées ; combinatoire exhaustive et canaux temporels universels non prouvés. Ces limites ne deviennent pas des fonctions réalisées par la certification isolée.

**Proposition143.A actualisée, sans l'engager : cadrage statique des exigences d'une éventuelle exploitation future et de l'architecture de persistance.** Identifier le périmètre produit souhaité, les garanties d'exploitation, de notification et de propriété nécessaires, les risques et les lots d'évaluation séparés. Ce serait un nouveau mandat ; ni implémentation, ni accès PostgreSQL, ni migration, ni raccordement de scheduler, ni déploiement ne sont autorisés par la présente certification. L'ancien objectif143.A d'arbitrage de portée est satisfait ici par142J-R1 ; il n'est plus à redemander.

## 17. Isolation et arrêt après actualisation

Seul fichier modifié pendant142J-R1 : `docs/audits/DECISION-CERTIFICATION-NAVIGATEUR-142J.md`. Le verdict initial et sa justification restent traçables dans les sections1–12 ; les sections13–17 portent la décision actuelle. Aucun changement de code, test, règle de gameplay LOCKED, protocole, configuration, catalogue, dépendance, scheduler ou persistance. La décision de portée utilisateur est consignée ici sans modifier le journal historique des règles.

Aucun test ou serveur lancé, aucun accès PostgreSQL, aucune intervention MAIN/TEST, aucun déploiement. Les anciennes preuves de nettoyage sont conservées, sans annoncer un nouveau contrôle des processus/ports. Manifestes et artefacts inchangés.

**STOP après142J-R1. GO certification navigateur isolée et supervisée ; exploitation publique NON AUTORISÉE ; multiprocessus persistant NO-GO. Attendre validation ;143.A non engagé.**
