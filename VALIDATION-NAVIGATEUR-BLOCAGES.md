# Étape 125 — Validation navigateur/WebSocket différée

## Conclusion préalable : ne pas lancer l'environnement actuel

L'isolation de bout en bout du client actuel n'est pas démontrée. Aucun serveur n'a été lancé, aucune partie créée, aucune connexion aux instances existantes effectuée. Aucun test navigateur réel ou WebSocket réseau réel n'est revendiqué.

## Audit de l'environnement

| Élément | Observation en lecture seule |
|---|---|
| Serveurs protégés | Écoutes locales 3000/PID 7336 et 3001/PID 5860. Aucun accès à leurs sauvegardes, sessions ou états de jeu. |
| Client existant | 5173/PID 18360. Non utilisé pour le test. |
| Ports proposés | Aucune écoute observée sur 3102 ou 5174 pendant l'audit ; disponibilité à recontrôler avant tout futur lancement, sans remplacement d'un occupant. |
| Lanceur existant | dev-server.ts importe pg et PostgresGameRepository, avec base partagée ant_db. Changer uniquement ANT_PORT et ANT_GAME_ID ne change pas ce stockage : ce lanceur ne convient pas au test demandé. |
| Création | Fabrique interne compatible avec un état éphémère et un catalogue officiel explicite ; protection insert-only existante pour le lanceur PostgreSQL. Ne pas importer/exécuter ce lanceur pour le banc isolé. |
| Stockage indépendant disponible | InMemoryGameRepository existe ; pas besoin de PostgreSQL pour un banc serveur éphémère dédié. Rien n'est créé à cette étape. |
| Transport réel disponible dans le code | buildServer enregistre Fastify + @fastify/websocket, authentifie une session puis utilise RealtimeGateway et le service authoritative. Les tests existants de gateway appellent ses méthodes en mémoire, sans listener réseau. |
| Routage du client | main.tsx limite serverPort à 3000 ou 3001, avec un sélecteur sur ces seules valeurs. Aucun endpoint isolé n'est configurable dans ce client. Le lancer sur un autre port HTTP ne suffirait donc pas à isoler son WebSocket. |
| Contrôle navigateur exposé | Le contrôleur disponible retourne une liste vide ; les tentatives de sélection Chrome et de création d'un navigateur intégré aboutissent à « Browser is not available ». Aucune page de partie n'a été ouverte. |
| Dépendances navigateur | Aucun paquet Playwright/Puppeteer trouvé dans les dépendances installées examinées. Chrome et Edge sont présents sur disque, mais cette présence ne prouve ni un contrôle automatisé opérationnel ni un profil isolé. Aucune installation ou ouverture de ces exécutables effectuée. |

## Configuration sûre proposée, non exécutée

1. Banc serveur séparé, lié explicitement à 127.0.0.1:3102 (ou un port réservé libre), utilisant uniquement InMemoryGameRepository. Aucune importation de pg, du dépôt PostgreSQL, de dev-server.ts ni de ses paramètres de base.
2. Créer des parties `isolated-browser-…` exclusivement en mémoire, avec neuf joueurs, catalogue officiel demandé explicitement et graine contrôlée. Préparer les ingrédients en jouant des achats légaux puis les phases, sans altérer les règles de validation.
3. Utiliser le service, le gateway et le chemin Fastify/WebSocket réels. Les sessions sont éphémères et ne donnent accès qu'au dépôt de ce banc. Ne pas publier les jetons, URLs de session ou journaux bruts ; le logger HTTP actuel peut journaliser l'URL de requête, donc ses sorties doivent être désactivées/masquées dans le banc ou conservées hors rapport.
4. Client Vite séparé sur 127.0.0.1:5174, strictPort, sans modifier le serveur 5173. Prévoir un mécanisme **explicite réservé au banc** pour connecter le véritable App à 3102, sans changer ses valeurs par défaut. Refuser ce mode si la cible est 3000/3001. Ce raccordement reste à développer et tester.
5. Rendre disponible un contrôleur navigateur connecté, ou un outil de tests navigateur avec un profil/context isolé et connu. Tester les dimensions desktop/mobile ; capturer uniquement le contenu de jeu, sans jetons dans l'écran ou l'URL capturée.
6. Chaque banc garde ses propres handles/processus. Fermer les sockets et serveurs dans un finally, attendre leur fermeture, puis supprimer uniquement le répertoire temporaire du profil et les données créés par le test. Aucun arrêt global Node/Chrome, aucun nettoyage du dépôt ou de la base partagée.

Cette proposition nécessite un raccordement de test local et un outillage navigateur opérationnel, pas une migration ni un changement du protocole de jeu. Aucun nouveau réglage global, serveur ou stockage n'est créé dans cet audit.

## Point sensible : résultat incertain

Le code actuel garde le verrou commun si un envoi est incertain et que le serveur affiche toujours le même tour actif. Une reconnexion avec la même session n'efface pas ce verrou. Sans ACK correspondant ni fin de tour, il n'existe pas de voie de déblocage dans cette session. Si la commande n'est jamais arrivée au serveur et qu'aucun mécanisme externe ne fait avancer ce tour, ce blocage peut durer indéfiniment.

Ce risque est confirmé par l'inspection de MarketCommandGuard et déjà caractérisé par ses tests ; il n'a pas été reproduit dans un navigateur. L'absence de blocage irréversible ne peut donc pas être certifiée. Aucun nouveau timeout ne doit être interprété comme un refus, et aucun nouvel identifiant de commande ne doit être renvoyé automatiquement.

Solution à examiner : conserver l'enveloppe originale et proposer une vérification/reprise **explicite avec le même commandId**, en s'appuyant sur l'idempotence et la version serveur existantes. Tester perte avant réception, ACK perdu après commit, concurrence, réponse tardive et resynchronisation. Cela reste une proposition non implémentée ; un rechargement effaçant la garde mémoire n'est pas une preuve de résolution de la commande.

## Parcours et preuves réellement obtenus

| Vérification | Résultat |
|---|---|
| Navigateur réel, connexion et achat | NON EXÉCUTÉ — routage isolé et contrôle navigateur non disponibles dans le banc actuel. |
| WebSocket réseau réel | NON EXÉCUTÉ — aucun listener isolé lancé. |
| Affichage, recettes, récapitulatif, refus, résultat | Tests React existants réexécutés ; pas de validation visuelle ou DOM navigateur. |
| Chaîne confirmation React → JSON → gateway/service → projection | Tests existants isolés en mémoire réexécutés. Pas un WebSocket réseau. |
| Double clic, achat/passage, état incertain, réponse tardive | Tests unitaires existants ; aucun scénario réseau coupé/rétabli en situation réelle. |
| Desktop/mobile et captures | NON EXÉCUTÉ ; aucune capture créée. |
| Corrections de production | AUCUNE ; aucun changement du moteur, du protocole, de React, du catalogue ou des lanceurs. |

Les 61 tests ciblés réexécutés couvrent market-command, market-draft, view-sync et transport. Les vérifications globales sont consignées après exécution. Aucun test nouveau n'est ajouté pour prétendre couvrir le navigateur absent.

Résultats : 61 tests ciblés réussis ; suite complète à 525 tests réussis dans 32 fichiers, aucun échec ; TypeScript sans émission réussi. Contrôle final des écoutes : PID inchangés, 3000/7336, 3001/5860, 5173/18360.

## Sécurité

MAIN/TEST et le client existant n'ont été ni utilisés, ni arrêtés, ni redémarrés. Aucune donnée PostgreSQL ou sauvegarde consultée, aucune migration, aucune partie réelle ou éphémère nouvelle créée pour ce banc. Les seules parties fictives sont celles des tests unitaires existants, dans leurs stockages de test. Le catalogue officiel n'est pas activé par défaut.
