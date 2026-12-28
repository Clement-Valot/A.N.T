# 143.C.4 — Préflight de certification intégrée réseau et navigateur

17 novembre 2026 — ANALYSE STATIQUE UNIQUEMENT.

**Verdict documentaire C4 : COMPLETE. Préparation opérationnelle : BLOCKED — PRÉCONDITIONS NON SATISFAITES. Aucun GO attribué.**

## 1. Objet et limites

Préparer le plus court parcours de certification du code actuel après C2/C3, avec preuves séparées en mémoire, réseau et navigateur. Ce document ne lance ni ne permet de lancer une commande. Seule sa création est autorisée. MAIN 3000, TEST 3001, client historique 5173, PostgreSQL 143.B 5543 / cluster C:\ANT.local\postgres-143b / base ant_143b_dev restent hors accès. L’arrêt du cluster est une donnée historique, pas une observation actuelle. Ports 3102/5174 candidats uniquement, disponibilité inconnue.

Aucune lecture de .env, credentials ou configuration privée ; aucune visite réseau ; aucune commande shell, aucun script, test, compilation, serveur ou processus projet exécuté. Lectures de fichiers et rédaction Markdown uniquement.

## 2. État technique hérité

C1 a établi le parcours mémoire neuf manches et le défaut post-commit. C2 a isolé les exceptions synchrones par destinataire : 95 tests ciblés et TypeScript PASS. C3 a traité les callbacks ws et erreurs plugin : 103 tests sur dix fichiers et TypeScript PASS. Ces résultats sont ceux du contexte validé fourni par l’utilisateur et des exécutions antérieures, pas des résultats C4.

Code actuel : index.ts construit la projection hors du catch d’envoi ; transport.ts transmet une callback à send, retourne void, termine le socket exact via WeakSet sans retransmission ; http.ts remplace le logger brut du plugin et conserve le nettoyage conditionnel. Le scheduler reste en mémoire avec ownership local et garde contre pilotes PostgreSQL. Les tests C3 mockent Fastify/plugin : ils ne prouvent pas l’intégration réelle du plugin.

142.J §§13–17 accorde historiquement un GO isolé supervisé à un gel identifié : deux campagnes 9×9, 1545 Vitest dont 39 WS, 12 Chrome, TypeScript. Le GO ne se transfère pas au code C2/C3. Révocation silencieuse, absence de lobby autonome et d’intention durable après destruction de page restent des limites, pas des fonctionnalités acquises.

## 3. Sources examinées

Sources prioritaires entièrement lues : index.ts, transport.ts, http.ts, isolated-scheduler.ts, broadcast-failure143c.test.ts, async-delivery143c.test.ts, complete-game.test.ts, reconnection.test.ts, command-idempotence.test.ts, deadlines.test.ts, isolated-scheduler.test.ts dans apps/server/src.

Compléments directement nécessaires : hôte/configuration mémoire, factories/horloge/délais, suites de régression locales, suites WS, conducteurs navigateur et leurs hôtes, scripts isolés, manifestes package, configuration Playwright/TS, scripts de manifeste et rapports 142.I/J. Liste exacte des fichiers lus en §14. Les références fonctionnelles détaillées sont les tests nommés ci-dessous ; références de bilan : [142.I §§6–16](CAMPAGNES-CERTIFICATION-FINALE-142I.md), [142.J §§13–17](DECISION-CERTIFICATION-NAVIGATEUR-142J.md).

## 4. Inventaire des commandes futures

**9 commandes identifiées ; 0 entièrement prête à exécuter.** Sept sélections de tests/compilation K01–K07 sont définies textuellement, mais leurs préconditions opérationnelles/accords restent ouverts. K08/K09 sont deux invocations du script historique de manifeste, explicitement NON PRÊTES en raison du périmètre de lecture et du placeholder. Elles ne doivent pas être exécutées telles quelles sur une racine dont les données privées ne sont pas exclues de manière démontrable.

Toutes les commandes : cwd **C:\ANT**. Invocation des CLI locaux présents, sans npx/téléchargement. Les sélections/flags reprennent les exécutions C2/C3 et 142.I §8 ou composent leurs sélections existantes explicitement ; aucun nouveau test ou lanceur n’est prétendu existant. Répertoire de travail, exécutables et fichiers sources ne sont pas à confondre avec une autorisation.

Règles communes K01–K09 : P01–P10 applicables avant lancement ; risque MAIN/TEST si environnement, cible ou portée d’écriture dérive ; aucune connexion ou inspection des ports protégés pour prouver l’isolation. STOP à toute cible non approuvée, port occupé, dépendance absente, fuite, résultat inattendu, cleanup incomplet ou gel divergent. Les droits supplémentaires éventuels concernent le bac à sable et demandent un accord distinct, jamais une élévation Windows.

### K01

```text
node node_modules/vitest/vitest.mjs run apps/server/src/async-delivery143c.test.ts apps/server/src/broadcast-failure143c.test.ts apps/server/src/reconnection.test.ts apps/server/src/transport.test.ts apps/server/src/deadlines.test.ts apps/server/src/command-idempotence.test.ts apps/server/src/security.test.ts apps/server/src/complete-game.test.ts apps/server/src/nine-rounds.test.ts apps/client/src/command-recovery.test.tsx --maxWorkers=1 --no-file-parallelism
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + CLI Vitest local|
|Effets|Dix suites locales ciblées ; référence C3 : 103 PASS, à réexécuter sur le gel courant.|
|Processus créés|Node/Vitest et workers ; aucun serveur applicatif.|
|Ports|Aucun port applicatif.|
|Écritures possibles|Cache éventuel Vitest/Vite sous node_modules ; sortie console à collecter sans données privées.|
|Réseau / PostgreSQL|Aucune connexion applicative attendue ; pas de PostgreSQL.|
|Sources / préconditions spécifiques|C2/C3 et dix fichiers nommés ; imports mémoire, doubles HTTP dans async-delivery ; configuration Vitest implicite à figer. ; P01–P10 selon portée|
|Succès|103 cas de référence, comptage réel à constater ; zéro échec/pending inattendu et zéro erreur non traitée.|
|Arrêt / nettoyage|Fin naturelle du runner ; interrompre seulement ses propres workers si bloqué, procédure bornée P09.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K02

```text
node node_modules/typescript/bin/tsc --noEmit
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + TypeScript local|
|Effets|Vérification statique du projet sans émission.|
|Processus créés|Node/compilateur.|
|Ports|Aucun.|
|Écritures possibles|Aucune émission demandée ; tsconfig.json et base lus, pas de mode build.|
|Réseau / PostgreSQL|Aucun réseau ou PostgreSQL attendu.|
|Sources / préconditions spécifiques|tsconfig.json/base ; invocation C2/C3. Ne pas employer le script package typecheck (tsc -b). ; P01–P10 selon portée|
|Succès|Exit 0, aucun diagnostic TypeScript.|
|Arrêt / nettoyage|Fin naturelle ; arrêt du seul compilateur lancé si nécessaire.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K03

```text
node node_modules/vitest/vitest.mjs run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts --maxWorkers=1 --no-file-parallelism
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + CLI Vitest local|
|Effets|Régressions vraies connexions WS, marché/rôles/confidentialité/ACK/fencing/scheduler.|
|Processus créés|Runner/workers, Fastify en mémoire, enfant isolated-server pour le test dédié.|
|Ports|3102 ; loopback éphémère attribué par listen(0) dans reconnection-network ; aucun port protégé.|
|Écritures possibles|Pas de fichier de session dans le test enfant CREATE_GAME=0 ; caches runner et collecte future.|
|Réseau / PostgreSQL|Loopback HTTP/WS ; pas de pilote/base PG dans le chemin isolé.|
|Sources / préconditions spécifiques|Les deux tests ; isolated-server/config/scheduler ; référence 142.I §8/15, 39 cas historiques. ; P01–P10 selon portée|
|Succès|Tous cas sélectionnés PASS ; compte courant à vérifier, aucune projection adverse/second effet, enfants terminés.|
|Arrêt / nettoyage|finally : clients et harness.close ; enfant par IPC ANT_ISOLATED_STOP, fallback kill du seul enfant si nécessaire. Pas d’arrêt global.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K04

```text
node node_modules/@playwright/test/cli.js test tests/browser/campaigns141z.browser.mjs --project=desktop --workers=1 --retries=0
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + CLI Playwright local|
|Effets|Deux campagnes A puis B, neuf contextes React × neuf manches.|
|Processus créés|Playwright, Chrome et sous-processus, client Vite, hôte Vitest campaign-server141.|
|Ports|3102/5174 ; vérifications free(port) par bind temporaire avant/après.|
|Écritures possibles|artifacts/step141Z/A et B (JSON/PNG) ; artifacts/step130/results ; tmp ant-campaign141z-* avec sessions ; cache ant-isolated-vite-* ; profil Chrome temporaire.|
|Réseau / PostgreSQL|Loopback filtré par context.route/routeWebSocket ; trafic propre à Chrome non attesté par ces filtres. Pas PG.|
|Sources / préconditions spécifiques|campaigns141z, campaign-server141, isolated-client ; options projet dans playwright.config ; référence 142.I §8–11. ; P01–P10 selon portée|
|Succès|2/2 campagnes PASS, GAME_ENDED manche9, zéro skipped/flaky, erreurs JS absentes, identités/score/rejeu conformes.|
|Arrêt / nettoyage|Fermer contextes ; IPC client ; fichier stop au seul handoff serveur ; attente des enfants ; suppression du seul dossier créé. Attentes non toutes bornées : P09.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K05

```text
node node_modules/@playwright/test/cli.js test tests/browser/expirations142.browser.mjs --grep 'wrong|mixed' --workers=1 --retries=0
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + CLI Playwright local|
|Effets|Quatre scènes Vérité/ACK : wrong et mixed sur desktop/mobile.|
|Processus créés|Playwright/Chrome, bots WS, hôte Vitest expirations142, Vite.|
|Ports|3102/5174 et sondes free dédiées.|
|Écritures possibles|artifacts/step142G-R1/{desktop,mobile}/{wrong,mixed} ; résultats step130 ; tmp ant-expiration142-* (sessions/requêtes/réponses) et cache/profil.|
|Réseau / PostgreSQL|Loopback ; aucune dépendance PG attendue ; même limite de trafic Chrome.|
|Sources / préconditions spécifiques|expirations142.browser/test ; grep regroupe deux sélections historiques 142.I §8 sans nouveau scénario. ; P01–P10 selon portée|
|Succès|4/4 PASS ; ACK étranger ne règle pas la demande courante ; replay exact ; résultats wrong/mixed conformes aux oracles ; attente retirée seulement sur ACK adéquat.|
|Arrêt / nettoyage|Contextes/bots fermés, IPC client, fichier stop hôte, suppression bornée du handoff ; P09.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K06

```text
node node_modules/@playwright/test/cli.js test tests/browser/stage.browser.mjs tests/browser/military.browser.mjs tests/browser/mechanic.browser.mjs tests/browser/counter-intel.browser.mjs tests/browser/strategist.browser.mjs --project=mobile --workers=1 --retries=0
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + CLI Playwright local|
|Effets|Six parcours mobiles : missions/préparation, militaire, Mécanicien, contre-Intel, intervention et passage Stratège.|
|Processus créés|Playwright/Chrome, bots et enfants Node isolated-server, mechanic-server ou diplomat-server, Vite.|
|Ports|3102/5174, séquentiellement.|
|Écritures possibles|artifacts/step141N, step141B, step131, step141U, step141W ; résultats step130 ; sessions temporaires ant-isolated-* et cache/profil.|
|Réseau / PostgreSQL|Loopback contrôlé par les conducteurs ; pas PG ; environnement partiellement hérité.|
|Sources / préconditions spécifiques|Les cinq tests ; mechanic-server/diplomat-server ; scripts isolés ; référence 142.I §8/12. ; P01–P10 selon portée|
|Succès|6/6 PASS ; commandes/UI/ACK/reconnexion et projections conformes ; aucune adaptation des règles.|
|Arrêt / nettoyage|finally contextes/bots, IPC ANT_ISOLATED_STOP ; délais de stop selon conducteur, kill ciblé en erreur de démarrage ; vérifier fichiers temporaires retirés.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K07

```text
node node_modules/@playwright/test/cli.js test tests/browser/revoked-tab.browser.mjs --workers=1 --retries=0
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + CLI Playwright local|
|Effets|Trois onglets et ACK perdu, desktop/mobile ; erreur de connexion réelle après arrêt du seul serveur de test.|
|Processus créés|Playwright/Chrome, bots, diplomat-server et Vite.|
|Ports|3102/5174.|
|Écritures possibles|artifacts/step141Y/{desktop,mobile}/{three-tabs,lost-ack} ; résultats step130 ; sessions/cache/profil temporaires.|
|Réseau / PostgreSQL|Loopback ; aucun PG ; fermeture proxy délibérée distinguée du refus TCP après arrêt serveur.|
|Sources / préconditions spécifiques|revoked-tab.browser ; diplomat-server ; scripts isolés. Complément pertinent après C2/C3. ; P01–P10 selon portée|
|Succès|4/4 PASS ; anciens onglets privés de nouveaux messages ; reprise explicite et ID original ; panne distinguée de remplacement.|
|Arrêt / nettoyage|finally ferme contextes/bots/client/serveur ; scénario lost-ack arrête son propre serveur avant vérification d’erreur ; aucune autre instance.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K08

```text
node scripts/certification-manifest142i.mjs artifacts/step142I/<RUN_ID>/manifest-before.json
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + scripts/certification-manifest142i.mjs|
|Effets|Identifier le gel avant campagne : candidat historique NON PRÊT.|
|Processus créés|Node script seul.|
|Ports|Aucun.|
|Écritures possibles|Un manifeste exclusif flag wx, mkdir sous artifacts/step142I/<RUN_ID>.|
|Réseau / PostgreSQL|Pas de réseau/PG, MAIS parcours global du workspace : innocuité des lectures NON VALIDÉE pour C4.|
|Sources / préconditions spécifiques|Script existant et 142.I §6–7 ; placeholder RUN_ID non choisi ; périmètre de lecture à borner avant emploi. ; P01–P10 selon portée|
|Succès|Manifeste complet des sources autorisées, sans configuration privée lue ; aucun PASS sur le seul succès du script actuel.|
|Arrêt / nettoyage|Fin naturelle ; fichier préexistant = STOP ; aucune suppression automatique d’une preuve.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

### K09

```text
node scripts/certification-manifest142i.mjs artifacts/step142I/<RUN_ID>/manifest-after.json
```

|Champ|Description|
|---|---|
|Répertoire / exécutable|C:\ANT ; Node + scripts/certification-manifest142i.mjs|
|Effets|Identifier le gel après campagne : mêmes réserves que K08.|
|Processus créés|Node script seul.|
|Ports|Aucun.|
|Écritures possibles|Manifeste final exclusif au même RUN_ID.|
|Réseau / PostgreSQL|Même risque de parcours global ; aucune connexion PG.|
|Sources / préconditions spécifiques|K08 sécurisé et validé ; comparer ensuite listes/tailles/SHA256 avant/après. Commande de comparaison exhaustive prête : NON DOCUMENTÉE ici. ; P01–P10 selon portée|
|Succès|Identité du gel établi avant les tests ; différence inexpliquée = STOP, pas de certification de version mélangée.|
|Arrêt / nettoyage|Fin naturelle ; garder preuves avant/après ; aucun écrasement.|
|Risques MAIN/TEST et STOP|Aucune action prévue sur eux ; environnement/cible non démontrés = STOP. Ports/données protégés jamais réutilisés. Pour K08/K09, parcours de fichiers privés possible = NON PRÊT.|

Les lanceurs scripts/isolated-server.mjs et isolated-client.mjs sont inventoriés comme sous-processus de K03–K07, pas comme commandes manuelles supplémentaires : les conducteurs préparent sessions et arrêt. Ne pas démarrer un second serveur à côté. Les sondes free(port) sont des opérations réseau futures incluses dans les scripts et nécessitent autorisation ; elles n’ont pas été appelées dans C4.

## 5. Préflight d’isolation

**10 préconditions distinctes ouvertes : 5 NON SATISFAITES et 5 INCONNUES.** Comptage par lignes, pas par valeurs atomiques.

|ID|Objet|État|Vérification future / condition|
|---|---|---|---|
|P01|Autorisation|NON SATISFAITE|Aucun lancement autorisé par C4. Accord futur sur commandes, périmètre, destinations, processus et arrêt.|
|P02|Gel du code|INCONNUE|Manifeste actuel avant/après, dépendances/outillage identifiés ; C2/C3 distincts du gel 142.J. Aucun hash historique repris comme actuel.|
|P03|Méthode de manifeste admissible|NON SATISFAITE|Le script 142I parcourt toute la racine ; exclusions nominatives ne prouvent pas absence de données/configurations privées ailleurs. Borner les lectures et la comparaison avant toute autorisation ; RUN_ID absent.|
|P04|Ports candidats|INCONNUE|3102/5174 non sondés. Future vérification autorisée exclusivement de ces ports ; occupation = STOP, pas tuer un processus préexistant ni changer de port. Port éphémère de K03 à inclure dans l’accord.|
|P05|Outils installés et lancement|INCONNUE|Entrées CLI présentes, fonctionnement/version effective Node/Chrome/Playwright non vérifiés. Aucun téléchargement/installation implicite ; spawn EPERM nécessite accord séparé, jamais modification Windows.|
|P06|Environnement enfant|INCONNUE|Définir une sélection bornée des variables nécessaires ; ne pas imprimer les valeurs privées. Retirer influences PG/DATABASE_URL/ANT historiques et injection NODE_OPTIONS/chargeurs non autorisés. Les scripts héritent encore de process.env.|
|P07|Confidentialité des temporaires|INCONNUE|Sessions/ready.json contiennent des jetons neufs ; mode 0600 dans le code ne prouve pas une ACL Windows effective. Destination privée, accès et rétention à approuver sans modifier ACL dans ce lot.|
|P08|Conservation des artefacts|NON SATISFAITE|Plusieurs sorties sont fixes sous step141Z/142G-R1/141Y/etc. Décider destination propre ou conservation autorisée des preuves antérieures avant réexécution ; outputDir CLI ne redirige pas ces écritures internes.|
|P09|Arrêt et récupération bornés|NON SATISFAITE|finally/IPC existants, mais plusieurs attentes d’exit sans borne et chemins d’erreur peuvent empêcher la suite du nettoyage. Préparer récupération par handles/PID/chemins propres, pas kill/delete global ni données historiques.|
|P10|Portée et scénarios manquants|NON SATISFAITE|Décider si certification vise le provisionnement supervisé existant ou exige lobby autonome ; préparer la preuve intégrée S-M02 avant de revendiquer le traitement réel des erreurs C3. Aucun critère obligatoire supprimé automatiquement.|

### Contraintes techniques observées

- isolatedConfig impose opt-in ANT_ISOLATED=1, loopback, mémoire, refuse ANT_GAME_ID/ANT_PORT. Pour la campagne : ports explicitement 3102/5174, catalogue official, création neuve par hôtes. Le défaut de catalogue est historical : ne pas lancer un hôte manuel avec paramètres implicites.
- Les listes de refus génériques de isolated-config.ts, client-endpoint.ts et isolated-vite.ts omettent **5543**. Les conducteurs étudiés fixent 3102/5174 : ce constat ne prouve pas une connexion actuelle à 5543, mais interdit de considérer ces validateurs suffisants pour une valeur arbitraire. Aucun override de port autorisé par ce protocole.
- Vite dédié : configFile:false, envFile:false, strictPort:true, cache temporaire propre, URL ws loopback injectée. Le client historique sait viser 3000/3001 hors mode isolé : le bundle isolé doit être démontré avant toute connexion.
- Le scheduler nécessite le repository réellement mémoire, le lanceur attesté et l’absence de pilote PG chargé. K04 hôte campaign-server141 utilise network-test et temps réel ; K05 utilise horloge contrôlée dans un hôte réseau ; K03 combine plusieurs modes. Pas de raccordement du scheduler historique.
- Filtres navigateur limitent HTTP à 5174 et WS à 3102/5174 pour les pages instrumentées. Ce ne sont pas une politique Origin côté serveur ni un confinement du trafic propre de Chrome. L’absence de filtrage Origin serveur démontré interdit de revendiquer une sécurité publique.
- Les enfants héritent souvent de process.env puis retirent PG*, DATABASE_URL, ANT_GAME_ID/ANT_PORT ; certains retirent davantage (VITEST/scheduler). Ce n’est pas une allowlist complète et ne neutralise pas toutes injections de runtime. P06 reste ouvert, valeurs sensibles non lues.
- Les wrappers masquent/suppriment des sorties enfants stdout/stderr : un code PASS du scénario ne constitue pas un scan de diagnostics serveur. La corrélation expurgée d’erreurs C3 reste à préparer.
- Artefacts de campagne contiennent rôles/armées de test, captures de vues propres, parfois classement. Ce sont des preuves privées, pas automatiquement publiables. Les jetons dans les handoffs ne sont pas des annexes de rapport.

## 6. Matrice C01–C22

Lecture : EXISTANTE = scénario réutilisable identifié, **pas PASS courant**. PARTIELLE = limites ou scénario absent explicités. Pour toutes les lignes : préconditions P01–P10 applicables ; mode de vérification = assertions du test nommé et comparaison des preuves serveur/client/DOM selon ce test. PASS futur uniquement si ces assertions et l’isolation réussissent ; échec d’une assertion obligatoire = FAIL ; dépendance non satisfaite = BLOCKED ; non exécuté reste NOT RUN.

|ID / critère|Scénario précis|Test réutilisable|Preuve / PASS attendu|Préconditions / dépendances|Limites|Couverture préparée|
|---|---|---|---|---|---|---|
|C01 — Démarrage isolé serveur/client|Lancer les seuls hôtes possédés ; attendre READY, ouvrir React à 5174.|K03 test enfant ; K04 ; isolated-client/server|READY, adresse loopback, stockage mémoire, arrêt propre.|Entrées/env P04–P09 ; aucun repli de port.|Pas de preuve de disponibilité actuelle ni d’isolation OS hostile.|EXISTANTE|
|C02 — Création et accès au lobby|Créer une partie neuve avec neuf joueurs provisionnés, puis accéder au draft.|local-test-game ; campaign-server141 ; stage.browser|Création neuve puis neuf connexions/draft ; aucun historique modifié.|Décision P10 sur périmètre : lobby autonome absent.|MANQUANTE pour création/rejoindre/démarrer via lobby autonome ; ne pas appeler le draft un lobby.|PARTIELLE|
|C03 — Connexion de neuf joueurs|Neuf contextes navigateur distincts avec leurs sessions de test.|K04 A/B ; K06 stage|Neuf vues propres et neuf acteurs capables de commander.|C01 ; sessions privées P07.|Un serveur en mémoire, pas neuf processus propriétaires.|EXISTANTE|
|C04 — Attribution et confidentialité des identités|Comparer projections propres et tiers avant débrief.|K04 A/B ; K03 ; security.test|Aucune identité adverse dans projections avant révélation autorisée.|Catalogue/ruleset sécurisés ; version gelée.|Oracles de test peuvent connaître les identités ; leurs journaux restent privés.|EXISTANTE|
|C05 — Sélection des missions|Chaque joueur choisit deux offres admissibles et verrouille.|K04 ; K06 stage|Commande acceptée, vue restaurée, sélection unique ; refus invalide préservé.|Création neuve et offres serveur.|Pas toutes les combinaisons possibles de missions en navigateur.|EXISTANTE|
|C06 — Préparation et pouvoirs|Rôles complémentaires A/B ; contre-Intel/Stratège et reprise mobile.|K04 ; K03 ; K06|Effets/charges/verrous et visibilité conformément aux assertions existantes.|Couverture complémentaire des rôles A/B ; oracles 142.J.|Pas une reprise exhaustive de tous les anciens tests de pouvoirs.|EXISTANTE|
|C07 — Marché et construction|Achat composant puis arme avec ingrédient, coûts/PM ; bypass Mécanicien.|K04 ; K03 ; K06 mechanic|Débit unique, bonne construction, reprise exacte sans second coût.|Catalogue officiel explicite et stock neuf.|Classes de recettes couvertes, pas achats exhaustifs du catalogue.|EXISTANTE|
|C08 — Programmation militaire|Programmer les choix réels et préserver les choix privés.|K04 ; K03 ; K06 military|Actions admises/refusées correctement, révélation au bon moment.|Vues propres et phase authoritative.|Couverture par scénarios, pas toutes interactions de cartes.|EXISTANTE|
|C09 — Combats et résolution|Attaque/défense, intervention puis résolution automatique.|K04 B notamment ; K03 ; complete-game.test|Transitions et effets uniques ; aucune résolution intermédiaire publiée.|Commandes/CAS et oracles inchangés.|Preuves métier historiques servent de référence ; aucun GO PG.|EXISTANTE|
|C10 — Renseignements et confidentialité|Intel armée, clandestin et contre-Intel ; observer propriétaire/cible/tiers.|K04 ; K03 ; K06 counter-intel|Vues individuelles, valeurs et traces non révélatrices selon assertions.|Rôles disponibles ; version de règles sécurisée.|Pas de preuve universelle de tous canaux temporels.|EXISTANTE|
|C11 — Accusations|Accusation BOTH en B ; passages et reprise après expiration réseau.|K04 B ; K03|Verrouillage/effets et révélation conformément au moteur ; duplicate sans répétition.|Phase et données du seul oracle de test.|Campagne ne remplace pas toutes permutations d’accusations.|EXISTANTE|
|C12 — Neuf manches complètes|A et B traversent 1 à 9 jusqu’à Vérité puis fin.|K04 ; K01 complete-game/nine-rounds|GAME_ENDED, manche9, chaîne des transitions sans saut.|P01–P10 levées dans leur portée.|Deux campagnes distinctes, pas une certification d’endurance persistante.|EXISTANTE|
|C13 — Instant de Vérité|A/B réponses exactes ; wrong/mixed avec ACK perdu et étranger.|K04 ; K05 ; K03|Verrouillage, scores oracle, attente non résolue par mauvais ACK.|Formulaire réel et identité test privée.|Quatre scènes ACK ne sont pas quatre campagnes 9×9.|EXISTANTE|
|C14 — Classement et débriefing|Neuf classements, révélation finale ; restauration JSON en A.|K04 ; complete-game.test|Classement/debrief corrects ; état final restauré sans nouveau calcul divergent.|Fin effective et historique de combat adéquat.|Restauration mémoire/JSON, pas reprise disque/PG.|EXISTANTE|
|C15 — Reconnexion après perte|Coupure contrôlée, reconnexion volontaire et vue fraîche.|K03 ; K04 B ; K05–K07|Vue courante, état conservé et absence de nouvelle action implicite.|Gardes client époque/socket/version.|Coupure proxy ≠ panne physique ; intention détruite avec page non durable.|EXISTANTE|
|C16 — Remplacement et fencing|A→B→C, commandes et closes tardifs des anciens sockets.|K03 ; K07 ; async-delivery/reconnection|Seule référence active reçoit les projections et commande ; remplaçant préservé.|Connexion unique LOCKED.|Révocation silencieuse encore acceptée seulement isolée ; pas fencing distribué.|EXISTANTE|
|C17 — Même commandId|Couper ACK accepté, rejouer exactement enveloppe originale.|K03–K07 ; command-idempotence/recovery|duplicate et aucun second débit/effet ; refus non mémorisé comme succès.|ID/version/payload identiques ; gel commun.|Pas d’ACK de réception client fourni par ws.send.|EXISTANTE|
|C18 — Expirations et scheduler|B attend vrai timeout ; réseau avec horloge contrôlée, absence/reconnexion/course.|K04 B ; K03 scheduler ; K01 deadlines/C2/C3|Date inchangée, effet unique, fenêtres suivantes, zéro timer final.|Guard mémoire et propriété locale du scheduler.|Horloge contrôlée distinguée du temps réel ; scheduler historique non raccordé.|EXISTANTE|
|C19 — Erreurs synchrones d’envoi|Faire lever send par destinataire ; vérifier autres vues et ACK.|K01 broadcast-failure143c ; K03/K07 pour transport réel normal/déconnexions|T1–T9 et continuité 9 manches ; connexions réelles ne régressent pas.|Double compatible ; comparaison des résultats par niveau.|Pas de garantie d’injection de cette exception via navigateur réel.|EXISTANTE|
|C20 — Erreurs asynchrones d’écriture|Callback différée en double ; réception/fermeture réelles à corréler séparément.|K01 async-delivery143c ; K03/K07 voisins mais sans assertion du callback réel en échec|A1–A10 en mémoire ; pour intégration instrumentée, preuve du handler réel, socket exact et autres joueurs servis.|Scénario S-M02 à préparer sous mandat distinct.|MANQUANTE : preuve intégrée du callback réel en échec et de la voie error du plugin ; fermeture seule ne la remplace pas.|PARTIELLE|
|C21 — Isolation des projections|Comparer propriétaire/cible/tiers et anciennes connexions sur le même gel.|K03 ; K04 ; security.test ; K07|Aucune projection adverse ou ACK privé tardif ; vues conformes à chaque joueur.|Sessions distinctes, pas de log brut publiable.|Périmètre testé, pas isolation interprocessus persistante.|EXISTANTE|
|C22 — Absence de fuite privée|Contrôler messages et diagnostics, captures et artefacts avant restitution.|K03/K04 ; C2/C3 diagnostics doubles ; scripts de collecte inspectés|Zéro secret/session token dans preuves publiées ; erreurs expurgées, journaux privés non diffusés.|P07/P08 ; S-M02 pour logger/plugin réel en faute.|PARTIELLE : screenshots et rôles sont volontairement privés ; nettoyage/expurgation actuelle non exécutés, erreur réelle plugin non certifiée.|PARTIELLE|

**22/22 critères renseignés : 19 avec couverture existante au niveau indiqué ; 3 partiels (C02, C20, C22). Zéro critère exécuté dans C4.**

Deux scénarios manquants distincts, sans compter plusieurs fois leurs critères :

- **S-M01, C02 : lobby autonome.** Création/join/start utilisateur non couvert et décrit absent par 142.J §16. Si obligatoire à la livraison visée, développement et test nécessaires avant GO. Si la portée reste le provisionnement supervisé historique, décision explicite permettant de marquer ce sous-objectif hors portée ; aucune décision prise ici.
- **S-M02, C20 et partie C22 : erreur asynchrone intégrée avec vrai ws/plugin.** Les doubles C3 prouvent les callbacks, le mock du plugin et le nettoyage. Les suites réseau prouvent déconnexion, messages, reprises et fencing, mais ne vérifient pas l’erreur réelle du callback/plugin et ses diagnostics. Aucun test existant exact trouvé ; méthode déterministe et observation expurgée à préparer, sans promettre qu’un navigateur provoquera cette branche.

## 7. Régressions C2/C3 : trois niveaux distincts

**A — Exception synchrone.** K01 broadcast-failure143c injecte l’exception dans le double d’envoi après le commit ; vérifie destinataires B/C, ACK et ID, expiration et non-masquage des autres erreurs. Aucune preuve réseau intrinsèque.

**B — Callback différée.** K01 async-delivery143c utilise la sémantique void + callback de ws ; signaux déterministes, fermeture exacte, plusieurs signalements, succès callback/close normal distincts, initialisation et erreurs de cleanup, partie complète. Fastify/plugin mockés : ne pas revendiquer leur intégration réelle. Callback réussie = écriture locale, pas réception navigateur.

**C — Réseau réel.** K03 reçoit des trames par de vrais clients WS ; K04/K05/K07 utilisent routes/proxy et transport réels, coupures délibérément provoquées, puis reconnexion. K07 arrête son seul hôte pour provoquer une erreur de connexion réelle. Ces faits ne prouvent pas nécessairement A/B. Nommer toute injection/proxy dans le rapport ; ne pas présenter une réponse fabriquée comme venant du serveur.

Pour S-M02 : préparer un scénario distinct avec clients A/B/C sur hôte mémoire et instrumentation bornée ; choisir seulement un mécanisme attesté par le ws installé. Corréler alias de connexion non secret, scénario, commandId technique, version, étape commit/envoi/callback/close, résultat observé par B/C et état final. Ne pas enregistrer token, URL avec query, payload, GameState ou projection complète. Conserver preuve de réception B/C et d’idempotence séparée du signal callback. Si la branche d’échec réelle ne peut être provoquée de manière déterministe, conserver MANQUANTE/PARTIELLE, ne pas convertir une fermeture réseau en PASS de callback. Aucun mécanisme nouveau implémenté dans C4.

## 8. Campagne neuf joueurs × neuf manches

Minimum proposé : **deux campagnes intégrales complémentaires A et B**, réutilisant K04 sur le même gel, plus les lots ciblés ; pas neuf campagnes ni relance documentaire générale.

A/B provisionnent neuf sessions isolées, neuf contextes React, identités connues du seul oracle, missions puis phases répétées. Les achats vérifient pièces/PM et ingrédients ; les actions des rôles et leurs traces sont comparées. A restaure le résultat final par JSON dans une nouvelle partie mémoire ; ce n’est pas une reprise PostgreSQL. B complète rôles/effets, attaque normale, accusation BOTH, ACK de préparation perdu en manche4 puis duplicate exact, et vrai timeout de préparation du neuvième joueur en manche9. Les deux terminent à GAME_ENDED et affichent le classement. Références : campaigns141z.browser, campaign-server141 ; 142.I §§9–12.

À réexécuter sur le code actuel : K01–K07. Les compteurs historiques ne deviennent résultats courants qu’après exécution. Les deux campagnes couvrent continuité et vrais ACK, pas toutes les combinaisons mécaniques. K03 mutualise rôles, confidentialité, reconnexion et scheduler ; K05 complète Vérité fausse/mixte et ACK étranger ; K06 garde les six parcours mobiles ; K07 ajoute les erreurs/onglets pertinents aux changements transport.

Nouveau besoin après C3 : S-M02. S-M01 est une lacune de portée préexistante, pas une régression C2/C3. Non certifiables dans ce lot : lobby autonome tant qu’exigé mais absent ; durabilité d’intention après destruction de page ; garanties PostgreSQL/interprocessus ; disponibilité publique.

## 9. Preuves et critères de GO futur

Structure du rapport d’exécution à remplir ultérieurement, sans créer de second document dans C4 :

1. Gel exact : fichiers autorisés, empreintes avant/après, méthode, limites Git, versions installées et changements C2/C3.
2. Environnement : stockage mémoire, adresses/ports explicitement approuvés, aucun accès protégé ; acteurs et autorisations, identifiants propres des processus.
3. Préflight P01–P10 : preuve datée, résultat et limites ; absence non convertie en succès.
4. Commandes effectivement autorisées/exécutées, cwd, sélection, début/fin/code de sortie et sorties natives expurgées.
5. Matrice C01–C22 : scénario, résultat PASS/FAIL/NOT RUN/BLOCKED, référence de preuve et niveau double/réseau/DOM.
6. Logs/observations minimaux, captures privées contrôlées, inventaire des omissions ; aucun fichier de sessions annexé.
7. Anomalies avec gravité, effet sur critères obligatoires et réserves explicitement acceptées.
8. Nettoyage : arrêt des seuls enfants/contextes créés, fichiers temporaires exacts, cache/profils, preuve de fin ; résidus connus = pas de fin propre prétendue.
9. Verdict distinct du verdict documentaire C4.

GO ISOLÉ — CODE ACTUEL exige gel cohérent, critères obligatoires tous couverts et PASS sur leurs niveaux, isolation/cleanup attestés. GO ISOLÉ AVEC RÉSERVES EXPLICITES n’est possible que si aucune exigence obligatoire de la portée approuvée n’est manquante. Pas d’exception automatique pour C02/C20/C22. NO-GO ISOLÉ si une garantie obligatoire échoue. BLOCKED — PRÉCONDITIONS NON SATISFAITES si campagne non admissible. Aucun résultat C4 ne permet d’attribuer l’un des GO. Même un futur GO isolé ne vaut autorisation publique ni GO persistant.

## 10. Risques et conditions STOP

Ports occupés, binding inattendu, stockage/driver PG, demande d’accès 3000/3001/5173/5543, source privée requise, héritage de chargeur non contrôlé, manifeste trop large, artefacts historiques écrasables, secret en sortie, dépendance/téléchargement non autorisé, identité de processus incertaine, nettoyage bloqué, erreur métier/projection/stockage, ancienne connexion recevant une vue nouvelle, duplicate avec second effet, scheduler bloqué, gel divergent : STOP sur le lot. Ne pas modifier droits, configuration ou données pour poursuivre.

Arrêt futur préparé : demander les arrêts gracieux déjà implémentés uniquement via handles/IPC ou fichiers stop des répertoires créés par la campagne. Attendre la fin des seuls enfants. En erreur, ne jamais tuer tout node/Chrome ni supprimer des chemins reconstruits sans vérifier leur appartenance ; une récupération bornée avec délai/identité/chemins doit être approuvée P09. Aucune commande Windows de nettoyage inventée ou exécutée. Les sondes finales des ports candidats, si autorisées, ne sont pas un contrôle de MAIN/TEST.

## 11. Chemin minimal de certification

1. Fermer les manques de préparation pratiques P03/P06–P10 et la portée C02 ; ne pas produire un nouvel inventaire documentaire identique. Toute adaptation future de harnais doit viser des faits nouveaux : sortie propre/protection des preuves, environnement borné, cleanup déterministe, preuve S-M02.
2. Obtenir autorisation de gel et de préflight limité, puis de K01–K07 et de la méthode de manifeste devenue admissible ; disponibilité/outillage constatés seulement sous cet accord.
3. Geler les sources ; exécuter K01 et K02, potentiellement parallèles après validation de leurs écritures distinctes.
4. Exécuter **séquentiellement** K03 puis K04–K07 : partage de 3102/5174 et de sorties fixes, donc aucune parallélisation de ces campagnes. K04 mutualise deux campagnes dans une seule invocation ; K05 mutualise quatre scènes, K06 six, K07 quatre.
5. Exécuter S-M02 une fois préparé et autorisé ; comparer gel final, preuves et cleanup ; décision de GO bornée.

Les 1545 tests historiques servent d’oracle et d’indication de couverture, pas d’obligation de relancer une commande globale non maîtrisée. Les changements sont transport : la sélection C2/C3 + réseau + campagnes de continuité est le minimum proposé, à élargir seulement si un changement ou un échec justifie une nouvelle couverture. Aucun report d’une règle LOCKED au motif d’accélération. Cosmétiques, Vertical Slice et enrichissements non requis ne conditionnent pas cette certification.

## 12. Autorisations futures nécessaires

C4 n’autorise aucune action. Prochaine action minimale recommandée : **un lot ciblé de préparation du harnais**, afin de rendre la collecte non destructive pour les preuves existantes, borner environnement/manifeste/nettoyage et ajouter S-M02. Ce lot nécessitera autorisation explicite de modifier seulement les fichiers de tests/scripts identifiés après bornage ; il ne nécessite pas de remédiation B1, accès PG ou privilèges administrateur. L’utilisateur doit aussi décider la portée C02 : provisionnement supervisé existant ou lobby autonome obligatoire.

Une simple permission de lancer les commandes actuelles ne résoudrait ni les lectures trop larges de K08/K09 ni les écritures historiques ni le scénario manquant. L’exécution réseau/navigateur, les sondes des seuls ports candidats, la création de sessions éphémères, les captures privées, les sorties et la récupération de ressources devront ensuite être autorisées séparément. Ne pas demander une autorisation globale de Windows/PG.

## 13. Verdict documentaire et contrôle qualité

**C4 COMPLETE** : protocole produit, commandes sourcées, 22 critères couverts par la matrice, limites et deux scénarios manquants explicites. Il n’est pas affirmé que la campagne est exécutable : **0/9 commande entièrement prête ; 10 préconditions ouvertes (5 non satisfaites/5 inconnues)**. La couverture préparée est 19 critères avec scénarios existants, 3 partiels ; aucun PASS actuel attribué.

Aucune commande exécutée, aucun processus projet lancé, aucun port ouvert/sondé, aucun test/typecheck, accès PostgreSQL ou MAIN/TEST, secret affiché, modification Windows/configuration/code. Un seul document créé. Les invocations de §4 sont du texte. Aucun GO attribué.

C17 COMPLETE documentaire ; C2 COMPLETE en mémoire ; C3 COMPLETE en mémoire ; M04/M05 ouverts ; R20-A PARTIEL ; R20-B NON AUTORISÉ ; R18-B NO-GO ; B1 BLOCKED ; multijoueur persistant NO-GO ; branche persistante 143.C NON ENGAGÉE.

## 14. Traçabilité

Mandat : demande utilisateur 143.C.4 jointe, lue intégralement ; date de rédaction issue du contexte utilisateur. Cible vérifiée absente avant création ; écriture exclusive sans écrasement. Sources statiques lues, sans import/exécution du code du projet :

- [apps/client/package.json](../../apps/client/package.json)
- [apps/client/src/client-endpoint.ts](../../apps/client/src/client-endpoint.ts)
- [apps/client/src/command-recovery.test.tsx](../../apps/client/src/command-recovery.test.tsx)
- [apps/client/src/isolated-vite.ts](../../apps/client/src/isolated-vite.ts)
- [apps/server/package.json](../../apps/server/package.json)
- [apps/server/src/async-delivery143c.test.ts](../../apps/server/src/async-delivery143c.test.ts)
- [apps/server/src/broadcast-failure143c.test.ts](../../apps/server/src/broadcast-failure143c.test.ts)
- [apps/server/src/command-idempotence.test.ts](../../apps/server/src/command-idempotence.test.ts)
- [apps/server/src/complete-game.test.ts](../../apps/server/src/complete-game.test.ts)
- [apps/server/src/deadline-policy.ts](../../apps/server/src/deadline-policy.ts)
- [apps/server/src/deadlines.test.ts](../../apps/server/src/deadlines.test.ts)
- [apps/server/src/deadlines.ts](../../apps/server/src/deadlines.ts)
- [apps/server/src/http.ts](../../apps/server/src/http.ts)
- [apps/server/src/index.ts](../../apps/server/src/index.ts)
- [apps/server/src/isolated-config.ts](../../apps/server/src/isolated-config.ts)
- [apps/server/src/isolated-scheduler.test.ts](../../apps/server/src/isolated-scheduler.test.ts)
- [apps/server/src/isolated-scheduler.ts](../../apps/server/src/isolated-scheduler.ts)
- [apps/server/src/isolated-server.ts](../../apps/server/src/isolated-server.ts)
- [apps/server/src/local-test-game.ts](../../apps/server/src/local-test-game.ts)
- [apps/server/src/nine-rounds.test.ts](../../apps/server/src/nine-rounds.test.ts)
- [apps/server/src/official-market-network.test.ts](../../apps/server/src/official-market-network.test.ts)
- [apps/server/src/reconnection-network.test.ts](../../apps/server/src/reconnection-network.test.ts)
- [apps/server/src/reconnection.test.ts](../../apps/server/src/reconnection.test.ts)
- [apps/server/src/scheduler-test.fixture.ts](../../apps/server/src/scheduler-test.fixture.ts)
- [apps/server/src/security.test.ts](../../apps/server/src/security.test.ts)
- [apps/server/src/timeouts.ts](../../apps/server/src/timeouts.ts)
- [apps/server/src/transport.test.ts](../../apps/server/src/transport.test.ts)
- [apps/server/src/transport.ts](../../apps/server/src/transport.ts)
- [docs/audits/CAMPAGNES-CERTIFICATION-FINALE-142I.md](../../docs/audits/CAMPAGNES-CERTIFICATION-FINALE-142I.md)
- [docs/audits/DECISION-CERTIFICATION-NAVIGATEUR-142J.md](../../docs/audits/DECISION-CERTIFICATION-NAVIGATEUR-142J.md)
- [node_modules/@playwright/test/cli.js](../../node_modules/@playwright/test/cli.js)
- [node_modules/typescript/bin/tsc](../../node_modules/typescript/bin/tsc)
- [node_modules/vitest/vitest.mjs](../../node_modules/vitest/vitest.mjs)
- [package.json](../../package.json)
- [playwright.config.mjs](../../playwright.config.mjs)
- [scripts/certification-manifest142i.mjs](../../scripts/certification-manifest142i.mjs)
- [scripts/isolated-client.mjs](../../scripts/isolated-client.mjs)
- [scripts/isolated-server.mjs](../../scripts/isolated-server.mjs)
- [tests/browser/campaign-server141.test.mjs](../../tests/browser/campaign-server141.test.mjs)
- [tests/browser/campaigns141z.browser.mjs](../../tests/browser/campaigns141z.browser.mjs)
- [tests/browser/counter-intel.browser.mjs](../../tests/browser/counter-intel.browser.mjs)
- [tests/browser/diplomat-server.mjs](../../tests/browser/diplomat-server.mjs)
- [tests/browser/expirations142.browser.mjs](../../tests/browser/expirations142.browser.mjs)
- [tests/browser/expirations142.test.mjs](../../tests/browser/expirations142.test.mjs)
- [tests/browser/mechanic-server.mjs](../../tests/browser/mechanic-server.mjs)
- [tests/browser/mechanic.browser.mjs](../../tests/browser/mechanic.browser.mjs)
- [tests/browser/military.browser.mjs](../../tests/browser/military.browser.mjs)
- [tests/browser/revoked-tab.browser.mjs](../../tests/browser/revoked-tab.browser.mjs)
- [tests/browser/stage.browser.mjs](../../tests/browser/stage.browser.mjs)
- [tests/browser/strategist.browser.mjs](../../tests/browser/strategist.browser.mjs)
- [tsconfig.base.json](../../tsconfig.base.json)
- [tsconfig.json](../../tsconfig.json)

Les liens depuis ce fichier pointent au dépôt ; références de sections 142.I/J ci-dessus. Aucune source externe ni configuration privée consultée. Sources relues à l’issue pour contrôler leur conservation ; aucune modification de code pour rendre une commande artificiellement prête.

**STOP après ce document et le rapport.**
