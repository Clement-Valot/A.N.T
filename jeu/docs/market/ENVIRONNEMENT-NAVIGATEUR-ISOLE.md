# Étape 127 — Banc navigateur/WebSocket prêt, sans validation fonctionnelle lancée

## Audit et architecture

Écoutes observées avant travaux : 3000/PID 7336, 3001/PID 5860, 5173/PID 18360. Aucune écoute observée sur 3102 et 5174. Aucun processus existant interrompu, aucune session ni sauvegarde MAIN/TEST consultée. La disponibilité d'un port reste à recontrôler à chaque lancement ; un occupant n'est jamais arrêté.

Le lanceur historique `dev-server.ts` et ses paramètres restent inchangés. Les nouveaux scripts sont distincts et nécessitent `ANT_ISOLATED=1`. Aucun de ces scripts n'a été lancé durablement à cette étape.

### Serveur dédié

`createIsolatedServer` construit son propre InMemoryGameRepository, ConnectionHub, service authoritative, gateway, sessions et serveur Fastify/WebSocket réels. Aucun import de pg ou du dépôt PostgreSQL, aucune lecture de paramètres PG, aucun accès à une sauvegarde ou migration. La configuration est figée après validation et le bind est limité à 127.0.0.1. Les logs HTTP sont désactivés dans ce banc pour éviter de journaliser les URLs contenant un token ; le comportement par défaut de buildServer reste inchangé.

Le mode refuse : opt-in absent, stockage différent de memory, hôte différent du loopback exact, ports protégés 3000/3001/5173/5432, ports invalides ou confondus, variables ANT_GAME_ID/ANT_PORT du lanceur partagé, catalogue inconnu. Le port 0 n'est accessible que par appel explicite du helper de tests, jamais par la configuration CLI.

Créer une partie n'est pas automatique : `ANT_ISOLATED_CREATE_GAME` vaut 0 par défaut. Une création explicitement demandée utilise un ID `isolated-browser-…` neuf, neuf joueurs et les fonctions existantes du moteur. Le catalogue reste historical par défaut ; official exige un choix explicite. Les sessions proviennent de crypto.randomBytes dans le script. Le helper protège aussi les créations simultanées dans son propre processus. Les processus ne partagent aucun dépôt mémoire, donc aucune sauvegarde commune n'est à arbitrer entre eux.

La fermeture termine seulement les sockets appartenant à ce Fastify, ferme le listener, vide sa table de sessions et son propre dépôt mémoire. Le redémarrage crée un périmètre vide ; aucune restauration disque n'est tentée. Une reconnexion au même périmètre mémoire utilise les vues et commandId existants tant que le serveur reste vivant.

### Client dédié

Le véritable main.tsx accepte un mode isolé explicite via `VITE_ANT_ISOLATED=1` et `VITE_ANT_ISOLATED_WS_URL`. Il utilise alors cet endpoint exclusivement et remplace le sélecteur MAIN/TEST par l'indication du banc. Sans ces deux variables, le mode historique conserve ses ports et sa valeur initiale. Une configuration isolée incomplète ou dirigée vers un port protégé échoue, sans fallback.

L'endpoint doit être `ws://127.0.0.1:<port>/ws`, sans identifiants, query ni fragment. Le token de session est ajouté par le client seulement lors de la connexion, comme dans le protocole existant. L'identité de connexion et les gardes de reprise sont liées à l'URL dédiée, jamais au port historique ignoré.

Le script Vite utilise une configuration indépendante, `configFile:false`, `envFile:false`, hôte loopback, port 5174 et `strictPort:true`. Les deux variables client sont définies **individuellement** par Vite. Les transformations réelles en développement et le build sans émission vérifient cette substitution. Elles ne sont pas des variables modifiables par window au runtime navigateur : changer la configuration nécessite de relancer/rebuilder uniquement le client isolé. Aucun fichier .env ni réglage du client 5173 n'est modifié.

Son cache est créé avec mkdtemp dans TEMP ; seul ce répertoire possédé et vérifié est nettoyé à la fermeture. Le build technique utilise write:false. Aucun cache existant n'est supprimé.

## Commandes manuelles exactes — non exécutées dans cette étape

Utiliser deux terminaux intégrés dédiés et ne pas conserver les variables ANT_GAME_ID/ANT_PORT du lanceur historique dans ces terminaux. Si elles sont présentes, le mode refuse le démarrage ; il ne les efface pas automatiquement.

Terminal serveur, sans partie :

```powershell
Set-Location C:\ANT
$env:ANT_ISOLATED = '1'
$env:ANT_ISOLATED_STORAGE = 'memory'
$env:ANT_ISOLATED_SERVER_PORT = '3102'
$env:ANT_ISOLATED_CLIENT_PORT = '5174'
$env:ANT_ISOLATED_CREATE_GAME = '0'
node --import tsx .\scripts\isolated-server.mjs
```

Terminal client :

```powershell
Set-Location C:\ANT
$env:ANT_ISOLATED = '1'
$env:ANT_ISOLATED_STORAGE = 'memory'
$env:ANT_ISOLATED_SERVER_PORT = '3102'
$env:ANT_ISOLATED_CLIENT_PORT = '5174'
node --import tsx .\scripts\isolated-client.mjs
```

Vérifications sans session :

```powershell
Invoke-RestMethod http://127.0.0.1:3102/health
(Invoke-WebRequest http://127.0.0.1:5174/).StatusCode
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 3102,5174 } |
  Select-Object LocalAddress,LocalPort,OwningProcess
```

Arrêt : **Ctrl+C dans chacun de ces deux terminaux**, puis vérifier que leurs écoutes ont disparu. Ne pas utiliser Stop-Process sur une liste globale Node, ni arrêter un PID trouvé seulement par le numéro de port. Aucun nettoyage PostgreSQL nécessaire : les parties n'existent qu'en RAM. Les variables dédiées disparaissent avec ces terminaux ; aucun réglage système persistant n'est créé.

Pour une future validation **après autorisation**, le terminal serveur pourra demander `ANT_ISOLATED_CREATE_GAME=1` et `ANT_ISOLATED_CATALOGUE=official`. Le script générera un nouvel identifiant et un fichier sessions.json dans son propre répertoire temporaire neuf, sans afficher les tokens ou URLs de session. Ce fichier et son répertoire sont supprimés au Ctrl+C normal, sans suppression récursive. Cette création n'a pas été exécutée ici. Les fixtures des tests techniques ne sont pas des parties de validation navigateur.

En cas d'arrêt forcé du processus, un répertoire temporaire peut subsister : aucun nettoyage global ou par motif n'est autorisé. Vérifier explicitement le chemin exact créé par ce lancement et son absence d'utilisation avant un nettoyage manuel ; aucun script de purge de répertoires préexistants n'est fourni.

## Tests techniques réellement exécutés

- Configuration, mémoire exclusive, refus des paramètres dangereux, absence de lecture PG (proxy de test) et absence d'import pg (module interdit dans le test).
- Parties/sessions éphémères, catalogue officiel explicite dans une fixture technique, isolation entre deux bancs, double création refusée et disparition des données à fermeture.
- Listener HTTP sur **port dynamique** loopback, health réel, WebSocket réseau réel, authentification d'une session éphémère, RESYNC_REQUIRED et COMMAND_RESULT pour une sonde de commande invalide. Session inconnue fermée avec code 1008.
- Port dynamique déjà occupé par le premier banc : second démarrage refusé avec EADDRINUSE ; premier banc toujours opérationnel. Fermeture bornée au banc ; dépôt sentinelle distinct intact.
- Client : mode historique inchangé, endpoint isolé obligatoire et sans fallback, validation de la configuration Vite, transformation dev et build réels du véritable App avec valeurs explicitement injectées, sans listener Vite ni navigateur.

Ces tests n'exécutent ni achat fonctionnel ni partie de validation dans un navigateur. Aucun serveur durable sur 3102/5174 n'a été démarré. Les tests réseau ferment systématiquement leurs propres listeners et sockets dans finally. Les tests de cache vérifient le chemin absolu de leur mkdtemp avant suppression.

## Limites et outillage navigateur

Aucune dépendance navigateur installée. Playwright/Puppeteer étaient absents lors de l'audit précédent ; aucun contrôleur navigateur n'y était exposé. Ce travail ne configure ni ne certifie un navigateur : le prochain incrément devra rendre un contrôleur disponible ou faire valider l'installation d'un outillage dédié. Aucun parcours visuel desktop/mobile revendiqué.

La fermeture normale du harness, la libération des listeners et le nettoyage du cache de test sont automatisés. Les signaux Ctrl+C des deux scripts sont préparés mais ne sont pas certifiés par un lancement manuel durable ni par arrêt forcé d'un processus Windows. Les sessions et caches laissés par un crash ne doivent jamais entraîner un nettoyage de données préexistantes.

Ni schéma de données ni protocole incompatible modifié. Aucun changement des règles LOCKED, du catalogue ou du Mécanicien. MAIN/TEST préservés et catalogue officiel non activé par défaut.

## Fichiers et résultats

Créés :

- apps/server/src/isolated-config.ts
- apps/server/src/isolated-server.ts
- apps/server/src/isolated-server.test.ts
- apps/client/src/client-endpoint.ts
- apps/client/src/isolated-vite.ts
- apps/client/src/isolated-client.test.ts
- scripts/isolated-server.mjs
- scripts/isolated-client.mjs
- ce document.

Modifiés : apps/server/src/index.ts (disposal explicite d'un dépôt mémoire possédé), apps/server/src/http.ts (option additive de logger, défaut inchangé), apps/client/src/main.tsx (endpoint isolé et contexte de session).

Résultats : 36 nouveaux tests techniques réussis ; suite complète à 584 tests réussis dans 36 fichiers (`vitest run --maxWorkers 2`), aucun échec ; TypeScript sans émission réussi ; vérification syntaxique Node des deux scripts réussie. Le contrôleur navigateur a été revérifié : liste vide. Aucun outil navigateur installé.

Contrôle final : écoutes/PID inchangés 3000/7336, 3001/5860, 5173/18360 ; aucune écoute sur 3102/5174. Les seuls listeners lancés par les tests étaient sur des ports dynamiques et ont été fermés.
