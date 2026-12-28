# Étape 128 — Validation fonctionnelle réseau du Marché officiel

## Bilan

128.A validée sur un véritable WebSocket TCP loopback. 128.B reportée : l'inventaire du contrôleur renvoie `apps: []` et `browsers: []`. Aucun paquet Playwright/Puppeteer n'a été trouvé dans les répertoires directs de dépendances examinés. Aucune installation et aucune validation visuelle desktop/mobile n'ont été effectuées.

Fichiers ajoutés : `apps/server/src/official-market-network.test.ts` et ce rapport. Aucun fichier de production modifié.

## Isolation constatée

Avant exécution : ports 3102 et 5174 sans écoute ; 3000/PID 7336, 3001/PID 5860, 5173/PID 18360 en écoute. Ces trois instances n'ont reçu aucune requête du scénario.

Le test crée son propre `createIsolatedServer`, son dépôt mémoire, ses sessions et ses sockets. Configuration explicitement officielle, création automatique toujours désactivée ; appel explicite à `createGame` avec un identifiant `isolated-browser-functional128-` suivi d'un UUID neuf. Les secrets sont générés en mémoire, jamais imprimés ni enregistrés sur disque. Le logger du banc est désactivé. Un import accidentel de `pg` fait échouer le test ; le banc ne charge ni le lanceur historique ni l'adaptateur PostgreSQL.

Seul le serveur fonctionnel écoute sur **127.0.0.1:3102**, pendant le test. Les tests techniques existants utilisent aussi des ports loopback éphémères alloués par le système. Aucun serveur Vite n'a été lancé sur 5174 ; ses tests existants transforment/buildent le client sans listener HTTP. Aucun stockage partagé ni sauvegarde MAIN/TEST consulté.

## Parcours réellement exécuté — 128.A

Une partie officielle à neuf joueurs est créée avec le moteur existant. La graine sélectionne un ordre initial offrant des ingrédients et des armes simples pour chaque armée, sans réordonner ni remplacer le stock après création. Les identités et missions restent celles du moteur. Le joueur acheteur n'est pas Mécanicien ; aucun contournement de recette n'est transmis.

1. Neuf clients natifs WebSocket s'authentifient sur le listener réel ; réception des projections `RESYNC_REQUIRED`.
2. Chacun sélectionne deux missions autorisées ; arrivée en PREPARATION, manche 1.
3. Neuf `PASS_PREPARATION` ouvrent MARKET. Vérification des 7 composants, 6 armes et catégories suivantes non ouvertes, des ressources personnelles et des recettes structurées.
4. Les helpers client réels de sélection et de commande préparent l'achat d'un composant de la famille du joueur. `PURCHASE_MARKET` voyage sur le réseau réel ; le serveur accepte. Vérification du nom canonique, du coût projeté débité exactement, de l'énergie inchangée, de la pile obtenue et de ses PM. L'emplacement acheté est réapprovisionné, les autres sont conservés.
5. ACK volontairement ignoré par le gestionnaire client, enveloppe conservée par `CommandRecovery`. Fermeture, observation de la déconnexion par un autre socket, reconnexion avec la même session éphémère et réception de la vue authoritative. Retransmission explicite de l'enveloppe strictement identique : identifiant, version et payload. La seconde tentative de reprise pendant l'attente est bloquée côté client.
6. Réponse `duplicate: true`, sans second débit, pile ni PM supplémentaire. Injection tardive de l'ACK initial dans le véritable reducer client : aucune régression de version, aucune nouvelle commande en attente.
7. Les autres joueurs passent le Marché. Neuf EXERCISE, neuf passages d'accusation et passage du Stratège si encore requis conduisent à PREPARATION, manche 2.
8. Après ouverture du Marché, achat d'une arme compatible. Une première requête sans ingrédient est réellement refusée `DOMAIN_REJECTED / INVALID_RECIPE`, sans changement de version, de ressources, de piles ou de Marché.
9. La requête valide propose la pile du composant réellement acheté en manche 1. Construction acceptée : une pile résultante, arme active, un composant consommé, PM cumulés conservés. Le coût est débité exactement et les invendus conservés.
10. Même scénario d'ACK ignoré/reconnexion/reprise exacte pour cette construction : aucun double débit ni double consommation ; gestion de l'ACK tardif. Les joueurs restants passent jusqu'à MILITARY_PROGRAMMING, manche 2.
11. Les projections réseau ne contiennent ni réserves, ni graine, ni définitions internes ; les joueurs publics n'exposent ni ressources ni identités privées. Les piles des autres joueurs restent leur propre collection vide. Aucun identifiant physique actif n'est dupliqué entre emplacements visibles et piles du destinataire.

Les commandes et ACK passent tous par le véritable service authoritative, gateway et serveur HTTP/WebSocket. Une lecture du helper `view` de ce seul banc sert de barrière de version entre actions ; elle ne fournit que la projection individuelle et ne modifie aucun état. Le scénario n'est donc pas un client navigateur ni une validation exclusivement externe en boîte noire.

## Résultats et commandes exécutées

Depuis `C:\ANT` :

```powershell
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/isolated-server.test.ts --maxWorkers 2
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts --maxWorkers 2
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
```

Tests ciblés initiaux : **21/21**. Contrôle ciblé complété avec refus de recette : **1/1**. Suite complète finale : **585 tests réussis, 37 fichiers, aucun échec**. TypeScript sans émission : réussi.

La première suite complète avait échoué sur l'attente de synchronisation après reconnexion du nouveau test (584 réussites, 1 échec). Le test attendait seulement la fermeture locale, puis ouvrait le remplacement trop tôt. Correction limitée au test : attendre la déconnexion constatée côté serveur via un autre WebSocket réel. La suite complète relancée réussit.

## Limites et point à examiner séparément

- Le scénario valide une reconnexion **après** fermeture observée, pas deux connexions qui se chevauchent. Le gateway supprime une connexion à partir du seul couple partie/joueur ; la fermeture tardive de l'ancienne connexion pourrait affecter sa remplaçante. Le premier échec est compatible avec ce risque. Son traitement demanderait un audit ciblé et, si confirmé, une correction serveur soumise à validation ; aucune correction de production n'est incluse ici.
- L'ACK est reçu physiquement puis volontairement ignoré par le gestionnaire de résultat du client de test. Ce n'est pas une coupure réseau injectée entre commit et émission de l'ACK. Les assertions démontrent néanmoins la reprise réseau du même identifiant accepté et l'absence de double effet.
- Les refus ne sont pas mémorisés comme commandes acceptées. L'enveloppe de récupération est uniquement en mémoire et ne survit pas au rechargement complet d'une page. Ces limites existantes restent inchangées.
- L'ensemble des 117 exemplaires et leur partition complète ne sont pas exposés au client : ces invariants restent couverts par les tests de catalogue/stock/intégration existants exécutés dans la suite, sans exposer les réserves au test client.
- Pour 128.B, il faut un navigateur exposé au contrôleur, ou un outillage d'automatisation navigateur préalablement autorisé. Il reste à vérifier visuellement sélection, confirmations, erreurs, resynchronisation et largeurs desktop/mobile avec le client 5174 relié exclusivement à 3102.
- Les listeners sont fermés par `finally`, les sockets du test terminés et le dépôt mémoire vidé. Le test vérifie l'absence de partie après fermeture et l'échec de la requête health. L'arrêt par Ctrl+C/SIGTERM des lanceurs manuels Windows n'a pas été testé : aucun de ces lanceurs n'a été démarré.

Contrôle réseau final effectué : aucune écoute sur 3102/5174 ; 3000/PID 7336, 3001/PID 5860 et 5173/PID 18360 toujours présents, inchangés. Les sockets en TIME_WAIT sont des connexions terminées, pas des serveurs encore en écoute. Aucun nettoyage global, fichier de session ni partie persistante créé ; les seules données éphémères de partie étaient en mémoire.

Arrêt à cette étape pour validation avant l'étape 129.
