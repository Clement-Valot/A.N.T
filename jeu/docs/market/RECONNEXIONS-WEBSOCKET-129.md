# Étape 129 — Audit et sécurisation des reconnexions

## Audit et décision

L'audit a établi que le hub conservait une seule référence par joueur, tandis que plusieurs sockets restaient autorisés à commander. Une fermeture tardive supprimait l'entrée par identifiant de joueur et pouvait retirer la connexion de remplacement. Les réponses de commande pouvaient encore fournir une vue privée au socket précédent. Aucune politique multi-onglets explicite n'était consignée ; le développement a été suspendu jusqu'à validation de l'option A.

L'utilisateur a ensuite verrouillé **une seule connexion active par joueur**. Décision inscrite dans `docs/decisions/DECISION-LOG.md`. Fonctionnement détaillé, point d'engagement et limites : [WEBSOCKET-CONNECTIONS.md](../technical/WEBSOCKET-CONNECTIONS.md).

## Fichiers concernés

Production serveur :

- `apps/server/src/index.ts` : identité active et suppression conditionnelle dans ConnectionHub.
- `apps/server/src/transport.ts` : contrôle de la connexion source avant dispatch, suppression des projections dans les ACK destinés à un socket remplacé, sérialisation locale et réconciliation bornée de la présence, nettoyage d'une initialisation échouée.
- `apps/server/src/http.ts` : transmission de l'objet de connexion au gateway ; handlers installés avant la fin de l'initialisation ; fermeture anticipée et réponse tardive sécurisées.

Tests :

- Nouveau `apps/server/src/reconnection.test.ts` : hub, gateway, commandes en cours, présence et restauration.
- Nouveau `apps/server/src/reconnection-network.test.ts` : véritables sockets simultanés et ACK tardif réseau sur stockage mémoire.
- `apps/server/src/accusation-contracts.test.ts` et `apps/client/src/market-command.test.tsx` : les fixtures de transport ouvrent désormais une connexion puis passent son identité au gateway. Aucun composant React de production modifié.

Documentation : journal des décisions, document technique de gestion des connexions et présent rapport. Aucun moteur, protocole réseau, catalogue ou schéma persistant modifié.

## Scénarios vérifiés

| Exigence | Couverture |
|---|---|
| Première connexion, reconnexion après fermeture | Unitaires et réseau |
| Deux sockets ouverts du même joueur ; remplacement A → B | Unitaires et réseau, historique et officiel |
| Commande de A après remplacement | Refus avant dispatch, sans GameView, état inchangé |
| Commande valide de B | Acceptation réelle d'une sélection de missions ; ID précédemment refusé sur A utilisable |
| Fermeture tardive, présence de la nouvelle connexion | Suppression conditionnelle, aucune écriture pour une ancienne référence ; réseau A → B → C |
| Diffusion uniquement vers la connexion active | Assertions sur les trames réseau et vues individuelles |
| Pas de fuite vers un autre joueur | Le destinataire adverse conserve son propre état privé, champs publics limités |
| Commande engagée avant remplacement | Lecture repository suspendue en unitaire ; service suspendu après engagement en réseau |
| ACK tardif | Commande pouvant aboutir ; ancien socket reçoit seulement le refus de transport sans projection ; B reçoit la diffusion |
| Même commandId, aucun double effet | Reprise sur le nouveau socket : `duplicate:true`, état inchangé |
| Rejet précoce sans consommation d'ID | Même enveloppe ensuite acceptée depuis B |
| Connexions simultanées et A → B → C | Une seule référence active ; fermetures A/B dans les deux ordres |
| Restauration | Décision verrouillée restaurée après reconnexion ; JSON snapshot restauré dans un nouveau repository/hub/gateway avec idempotence conservée |
| Courses et erreurs de présence | Écriture de déconnexion déjà en cours, conflit CAS, échec répété et nettoyage de référence |
| Échec d'envoi de la vue initiale | Pas de référence fantôme laissée active |

Les tests réseau utilisent `createIsolatedServer`, avec un identifiant UUID `isolated-browser-…` neuf, neuf joueurs et de vrais WebSockets natifs. Aucun succès de jeu fabriqué côté client. Les scénarios de chevauchement vérifient le défaut par des commandes et diffusions réelles, pas seulement par un mock du hub.

Le scénario d'ACK tardif place volontairement une barrière à l'entrée du service, après le contrôle d'activité du gateway, puis connecte B avant de libérer la commande de A. Cela démontre explicitement la limite d'engagement retenue. Il ne promet pas l'annulation d'une commande déjà reçue par le service.

Les tests Marché réseau de l'étape 128 et d'idempotence existants sont également exécutés : les achats/constructions et reprises restent couverts sans double consommation. Les tests de filtrage client existants sont conservés. Aucun navigateur utilisé ; 128.B reste reportée.

## Exécution et isolation

Avant travaux : 3000/PID 7336, 3001/PID 5860 et 5173/PID 18360 en écoute ; 3102 et 5174 libres. Aucun appel à ces instances ou à leurs sauvegardes.

Les nouveaux tests réseau écoutent sur des ports loopback éphémères (`listen(0)`), avec leur propre dépôt mémoire et leurs propres sessions. Un import accidentel de `pg` échoue dans ces tests. Le test fonctionnel Marché existant utilise temporairement 3102 ; aucun client de développement n'est lancé sur 5174. Aucun fichier de sessions ni état de partie écrit sur disque.

Commandes exécutées depuis `C:\ANT` :

```powershell
pnpm.cmd exec vitest run apps/server/src/reconnection.test.ts apps/server/src/reconnection-network.test.ts apps/server/src/transport.test.ts apps/server/src/accusation-contracts.test.ts apps/client/src/market-command.test.tsx apps/server/src/command-idempotence.test.ts apps/server/src/official-market-network.test.ts --maxWorkers 2
pnpm.cmd exec vitest run apps/server/src/reconnection.test.ts apps/server/src/reconnection-network.test.ts --maxWorkers 2
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
```

Résultats finaux : **603 tests réussis dans 39 fichiers, aucun échec** ; TypeScript sans émission réussi. **18 tests ajoutés** (15 unitaires et 3 réseau). Le premier lot ciblé comptait 66 réussites ; le lot complémentaire intermédiaire 17 réussites, avant l'ajout du dernier cas d'échec d'envoi initial. Une erreur de typage du spy réseau a été corrigée dans le test avant le contrôle TypeScript final ; aucun défaut moteur n'a été corrigé.

Contrôle réseau final : aucune écoute sur 3102/5174 ; 3000/PID 7336, 3001/PID 5860 et 5173/PID 18360 inchangés. Les tests ferment leurs propres sockets et listeners en `finally`, vident leurs dépôts mémoire et vérifient l'indisponibilité de leur endpoint health après fermeture. Aucun serveur durable ou processus de lanceur n'a été créé. Aucun arrêt global de processus, aucun redémarrage MAIN/TEST, aucune installation, migration ou connexion PostgreSQL partagé.

## Limites

- Révocation logique : ancien onglet non notifié spontanément, socket laissé ouvert mais inactif ; nouvelle authentification explicite pouvant reprendre la main.
- Une trame déjà envoyée avant remplacement ne peut pas être rappelée.
- `UNAUTHORIZED / CONNECTION_REPLACED` sur un ACK tardif est un résultat de transport, pas la preuve d'un rejet de l'action engagée.
- Présence réconciliée sans verrou global, avec retries bornés ; une écriture déjà en cours n'est pas annulable et une panne durable du stockage ne permet pas de garantir sa mise à jour.
- Garantie de connexion unique à l'intérieur du hub d'un serveur, sans coordination entre processus hébergeant la même partie.
- Refus non mémorisés ; enveloppe de récupération non persistée dans le navigateur ; aucun retry automatique.
- Arrêt des ressources de test vérifié ; Ctrl+C des lanceurs manuels Windows non exercé, aucun de ces lanceurs n'ayant été démarré.

Arrêt après cette étape pour validation avant l'étape 130.
