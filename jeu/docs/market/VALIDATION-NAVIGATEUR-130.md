# Étape 130 — Première validation React dans Chrome réel

## Résultat et outillage

Parcours réellement exécuté dans **Chrome local piloté par Playwright**, distinct des tests React simulés et du build Vite. Deux projets : desktop **1440 × 900** et largeur mobile **390 × 844**. Chaque projet crée sa propre partie officielle éphémère, puis ferme ses ressources. Le test ne constitue pas une partie complète de neuf manches ni un essai sur téléphone physique.

Installation explicitement autorisée de `@playwright/test` **1.64.1** à la racine du workspace pnpm (`apps/*`, `packages/*`). `package.json` et `pnpm-lock.yaml` mis à jour ; ajout des deux dépendances transitives Playwright et playwright-core, sans mise à jour volontaire des autres dépendances. `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` est imposé pendant l'installation puis sa valeur précédente est restaurée. Aucune commande `playwright install`, aucun téléchargement Chromium, Puppeteer ou ChromeDriver.

Configuration `channel: 'chrome'`, navigateur headless avec contexte temporaire distinct du profil utilisateur. Exécutable local vérifié : `C:\Program Files\Google\Chrome\Application\chrome.exe`, version fichier **156.0.8078.74**. Le contrôleur navigateur intégré ne proposait aucune surface ; le plugin computer-use était importable mais son canal natif Windows était introuvable. Ils n'ont pas servi à piloter ce parcours.

## Fichiers concernés

- `package.json`, `pnpm-lock.yaml` : dépendance de développement autorisée.
- Nouveau `playwright.config.mjs` : Chrome local, deux viewports, un worker, aucun retry, pas de trace/vidéo/HAR contenant des sessions.
- Nouveau `tests/browser/market.browser.mjs` : parcours React et assertions sur les commandes/réponses réseau réelles.
- `scripts/isolated-server.mjs`, `scripts/isolated-client.mjs` : ajout d'un arrêt IPC réservé au processus parent et d'un signal de disponibilité. Les mêmes lanceurs de l'étape 127 sont utilisés ; leurs modes/configurations historiques restent inchangés. Ce canal interne n'est ni une route HTTP ni une commande de jeu.
- Nouveau présent rapport et captures PNG dans `artifacts/step130/desktop` et `artifacts/step130/mobile`.

Aucune modification du client React en production, du moteur, des règles LOCKED, du catalogue, du protocole réseau ou de la persistance.

## Isolation et lancement

Avant chaque scénario et chaque lancement : vérification par bind loopback que les ports 3102/5174 sont libres. Un occupant entraîne un échec, jamais un arrêt ou un fallback.

Les seuls lanceurs exécutés sont `scripts/isolated-server.mjs` et `scripts/isolated-client.mjs`, chacun dans un processus enfant possédé par le test, avec `windowsHide:true`. Variables explicites :

```text
ANT_ISOLATED=1
ANT_ISOLATED_STORAGE=memory
ANT_ISOLATED_CATALOGUE=official
ANT_ISOLATED_CREATE_GAME=1
ANT_ISOLATED_SERVER_PORT=3102
ANT_ISOLATED_CLIENT_PORT=5174
```

Les variables PG*, DATABASE_URL, ANT_GAME_ID et ANT_PORT héritées sont retirées de l'environnement de ces enfants uniquement. Le banc utilise son propre InMemoryGameRepository, sans import du lanceur partagé ou de l'adaptateur PostgreSQL. Aucune sauvegarde MAIN/TEST lue. Une partie `isolated-browser-` avec UUID neuf est créée par le lanceur, avec ses neuf joueurs et sessions éphémères.

Les sessions sont lues dans le fichier temporaire créé par ce seul lanceur, jamais affichées. Les sorties brutes des lanceurs ne sont pas retransmises au rapport. Les pages se connectent à `http://127.0.0.1:5174` ; les requêtes HTTP du contexte sont limitées à cette origine et les WebSockets à 3102 pour le jeu et 5174 pour Vite. Aucune requête du scénario vers 3000, 3001 ou 5173.

## Parcours réellement couvert

Les neuf sélections de missions et la préparation initiale utilisent des commandes valides sur de vrais WebSockets. Les autres joueurs sont pilotés de la même façon pour faire avancer la partie ; le joueur acheteur non Mécanicien effectue ses actions Marché depuis **le véritable React**, avec ses contrôles DOM. Les actions intermédiaires de ce joueur (EXERCISE, passage d'accusation, éventuel passage du Stratège et préparation suivante) passent aussi par React. Aucun état moteur n'est forcé.

1. Chargement de React, indication explicite du banc isolé, saisie de la session éphémère et réception d'une GameView réelle.
2. Marché de manche 1 : cartes officielles, ressources privées, coûts, PM, catégories et recettes affichés.
3. Ouverture du détail d'une recette ; sélection d'un composant compatible avec une arme visible, puis préparation et confirmation d'achat depuis React.
4. Achat accepté : reçu visible, carte obtenue, solde affiché conforme au coût authoritative et pile réellement créée.
5. Passage des autres joueurs, résolution militaire avec EXERCISE et passages requis ; arrivée légale en préparation puis Marché de manche 2. Aucun pouvoir Mécanicien exercé.
6. Ouverture d'un deuxième onglet avec la même session. L'ancien onglet tente l'achat depuis ses contrôles React : rejet `UNAUTHORIZED / CONNECTION_REPLACED`, sans GameView. Le nouvel onglet continue normalement.
7. Proposition d'achat d'une arme sans ingrédient dans le nouvel onglet : refus réel `INVALID_RECIPE`, affichage du message explicite et composant conservé.
8. Sélection de la pile du composant réellement acquis en manche 1 ; récapitulatif, puis confirmation de construction.
9. Perte volontaire du seul ACK de cette construction via le proxy WebSocket Playwright : **les messages viennent du vrai serveur**, aucun résultat n'est inventé ou injecté dans React. Le test ferme le socket lorsque cet ACK accepted arrive au proxy, après le traitement serveur.
10. React affiche la déconnexion et le résultat incertain. Clic sur « Resynchroniser la connexion », puis « Récupérer le résultat de la demande originale ».
11. Le test compare les enveloppes capturées : identifiant, payload et version strictement identiques. Le serveur renvoie `duplicate:true` ; pas de second débit ou consommation. Une seule pile résultante, arme active, un composant consommé, PM cumulés conservés ; solde affiché conforme à la projection reçue.
12. Connexion d'un autre joueur dont c'est le tour dans une page React, clic sur « Passer mon tour » et réponse accepted réelle.

Les réponses et enveloppes ne sont conservées qu'en mémoire pour les assertions. Aucun snapshot complet, jeton ou URL de session enregistré dans le rapport. Les captures sont faites après connexion, lorsque le champ de jeton n'est plus affiché.

## Captures et contrôle visuel

Chaque dossier desktop/mobile contient les neuf captures complètes suivantes ; quatre états ont également une capture de viewport pour une lecture directe :

| Fichier | État |
|---|---|
| `01-marche-initial.png` | Marché initial, ressources et catégories |
| `02-recette.png` | Détail de recette ouvert |
| `03-achat-prepare.png` | Achat préparé et confirmation disponible |
| `04-achat-reussi.png` | Réponse d'achat et carte obtenue |
| `05-refus.png` | Refus authoritative de recette |
| `06-ingredients.png` | Pile cochée et récapitulatif de construction |
| `07-reconnexion.png` | Déconnexion, résultat incertain et resynchronisation |
| `08-construction-recuperee.png` | Construction acceptée et récupérée sans double effet |
| `09-tour-passe.png` | Passage réel par React |

Les variantes `-viewport.png` concernent 01, 05, 06 et 07, soit **26 PNG** au total. Exemples :

- [Marché desktop](../../artifacts/step130/desktop/01-marche-initial-viewport.png)
- [Refus mobile](../../artifacts/step130/mobile/05-refus-viewport.png)
- [Ingrédients mobile](../../artifacts/step130/mobile/06-ingredients-viewport.png)
- [Reconnexion mobile](../../artifacts/step130/mobile/07-reconnexion-viewport.png)

Captures représentatives examinées : présentation sombre existante conservée, ressources et erreurs lisibles, boutons de confirmation et récupération accessibles, identifiants de piles renvoyés à la ligne. Assertions de largeur exécutées à plusieurs étapes : pas de débordement horizontal du document à 1440 et 390 pixels. La lecture du Marché reste longue sur petit écran et nécessite du défilement ; aucune refonte ou correction cosmétique ajoutée.

Pas d'audit WCAG exhaustif ni de mesure automatique du contraste. La largeur mobile est un viewport Chrome, pas un appareil physique. Les états de déconnexion, d'attente de commande et de récupération sont exercés ; le chargement initial sur réseau lent n'est pas un scénario de latence contrôlée distinct.

## Corrections d'outillage et limites

Le premier essai a détecté un sélecteur de test ambigu : plusieurs exemplaires physiques peuvent légitimement partager un nom. Le test choisit désormais le premier exemplaire correspondant, comme sa sélection de scénario, puis vérifie son identifiant dans la réponse authoritative. Aucun défaut de catalogue ou de React n'était en cause.

Des barrières sur la version affichée et les ACK évitent de faire concourir artificiellement les bots et les confirmations du joueur React. Le canal IPC ajoute un arrêt propre et testable sous Windows, là où un kill de processus pourrait ignorer le nettoyage. La présence des ports libres et la suppression des fichiers temporaires sont des assertions du test.

Le stock initial reste celui du vrai lanceur aléatoire. Le test recherche une paire visible valide ; s'il n'en existe pas, il échoue sans réordonner les cartes ni recréer arbitrairement une partie. Les captures reflètent donc le tirage effectivement joué, pas une fixture visuelle figée.

L'ancien onglet est révoqué logiquement, selon la décision 129, sans notification spontanée ni fermeture forcée ; son action suivante est refusée. La récupération reste explicitement en mémoire, sans retry automatique et sans conservation de l'enveloppe après rechargement complet d'une page. Ces limites connues ne sont pas modifiées.

## Commandes et résultats

Installation depuis `C:\ANT`, téléchargement de navigateur bloqué :

```powershell
$previousSkip130 = $env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD
try {
    $env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'
    pnpm.cmd add -Dw @playwright/test
} finally {
    $env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = $previousSkip130
}
```

Validation :

```powershell
pnpm.cmd exec playwright test --project desktop
pnpm.cmd exec playwright test
pnpm.cmd exec vitest run apps/client/src/market-command.test.tsx apps/client/src/market-details.test.tsx apps/client/src/command-recovery.test.tsx apps/server/src/isolated-server.test.ts apps/server/src/reconnection-network.test.ts --maxWorkers 2
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
```

Les quatre modules `.mjs` concernés ont aussi passé `node --check`. Dernière exécution Playwright : **2 projets réussis, aucun échec**. Tests ciblés : **75 réussis**. Suite complète Vitest : **603 tests réussis dans 39 fichiers, aucun échec**. TypeScript sans émission : réussi. Les deux tests navigateur sont comptabilisés séparément des 603 tests Vitest.

## Arrêt et nettoyage

Les contextes Chrome et les bots sont fermés dans `finally`. Le test demande ensuite l'arrêt IPC aux deux seuls enfants qu'il a créés et attend leur sortie. Le serveur ferme son listener, vide son dépôt mémoire et supprime son propre fichier de sessions ; le client ferme Vite et supprime son cache dédié. La disparition de ces deux chemins temporaires et la libération de 3102/5174 sont vérifiées. Les captures et résultats de test sont conservés comme livrables.

MAIN/TEST/client existant observés avant travaux : 3000/PID 7336, 3001/PID 5860, 5173/PID 18360. Le contrôle final après la suite complète confirme ces trois écoutes et PID inchangés et aucune écoute sur 3102/5174. Aucun redémarrage, accès aux sauvegardes, migration ou PostgreSQL partagé.

Arrêt pour validation avant l'étape 131.
