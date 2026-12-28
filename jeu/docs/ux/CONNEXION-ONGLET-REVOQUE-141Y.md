# 141.Y — État d'un ancien onglet révoqué

7 novembre 2026. **141.Y terminée techniquement, proposée à validation utilisateur.** Lot limité à la synchronisation du statut de connexion.

## 1. Sources et contrat préservé

Sources lues : rapports 141.V, 141.W et 141.X, audit 141.T, décision LOCKED du 01/11/2026 (129), `docs/technical/WEBSOCKET-CONNECTIONS.md`, `RealtimeGateway`, `ConnectionHub`, service authoritative, protocole, client React, réducteur client, CommandRecovery, synchronisation par époque et tests réseau/Chrome.

Une connexion active par joueur et partie. La nouvelle remplace l'ancienne ; refus des nouveaux envois de l'ancienne ; une action engagée peut aboutir et une action acceptée n'est pas annulée. Récupération avec la même enveloppe et le même commandId. Aucun changement de ces règles.

Le React actuel utilise des hooks locaux, `AuthoritativeViewSync` et `CommandRecovery` ; le réducteur exporté `reduceClient` est aussi utilisé par les clients de test. Aucun store Zustand à modifier n'a été trouvé dans `apps/client/src` ; pas de nouvelle couche d'état ajoutée.

## 2. Reproduction initiale réelle

Sur partie officielle éphémère en mémoire : choix de missions par clients réseau, puis deux pages Chrome A/B du même joueur en PREPARATION. B remplace A. A confirme une fin de préparation ; le serveur répond bien sans vue privée :

`ok:false / UNAUTHORIZED / CONNECTION_REPLACED`.

Le nouveau test desktop échoue avant correction sur : attendu « Connexion remplacée », reçu **« ● Connecté »** dans `.topbar`. La commande n'est pas engagée par le serveur, mais l'affichage et les contrôles du client ne reflètent pas cette perte de droits.

Reproduction Vitest avant correction : **5 échecs / 3 réussites** sur 8 tests. Statut CONNECTED conservé après le refus, raison perdue ou état modifié par fermeture, ouverture ou trames tardives. Tests conservés et devenus verts, aucune désactivation ni `it.fails`. Transcription expurgée des observations initiales : `artifacts/step141Y/reproduction-before.txt`.

## 3. Cause racine et portée

Le serveur sait exactement quelle référence est active. Le remplacement est logique, sans fermeture forcée ni notification spontanée dans le contrat actuel. Le prochain envoi valide ou ACK tardif expurgé produit le signal existant CONNECTION_REPLACED. Le client traitait ce signal comme une simple erreur de commande, sans retirer le socket ou son époque ni modifier le statut.

Le problème n'était pas une autorisation serveur : les commandes de l'ancien socket sont déjà refusées, les projections ne lui sont plus diffusées. Il affectait toutefois l'UX des commandes : contrôles actifs trompeurs et demande incertaine sans indication explicite du remplacement. Un refus de transport ne prouve pas le refus de l'action de jeu : elle peut avoir été acceptée avant le retour de l'ACK.

**Limite incontournable sans évolution de protocole : un ancien onglet qui n'a encore reçu aucun signal peut afficher sa dernière vue et son dernier état connecté.** La correction garantit l'état inactif dès le constat authoritative existant, pas une détection spontanée du remplacement. Aucun heartbeat, sondage, commande de détection, nouveau message serveur ou inférence depuis `players[].isConnected`.

## 4. Correction minimale

- Prédicat commun `isConnectionReplaced` : uniquement COMMAND_RESULT refusé avec code UNAUTHORIZED et message exact CONNECTION_REPLACED. SESSION_COMMAND_MISMATCH et les refus métier ne révoquent pas le transport.
- React : dès ce signal sur le socket/époque courants, retire la référence, termine l'époque et invalide la référence de vue utilisée pour l'envoi ; marque les demandes en attente incertaines ; ferme localement ce seul socket ; affiche **« Connexion remplacée — session inactive »**.
- Les composants reçoivent `connected=false` et leurs commandes sont désactivées. `submitCommand` et la récupération vérifient aussi CONNECTED. Aucun renvoi automatique.
- L'ancienne vue reste consultable comme dernière vue connue ; elle ne se resynchronise plus sur ce transport. Le message explique la reprise volontaire. Aucun nouveau droit déduit de cette vue conservée.
- Le callback de fermeture tardif et les autres trames de cet ancien socket sont ignorés par identité/époque : ils ne remplacent pas le statut REPLACED par un simple Déconnecté et ne réactivent pas les contrôles.
- Erreur réseau ordinaire : ERROR, retrait du socket et fermeture locale, sans libellé de révocation. Fermeture ordinaire : DISCONNECTED. Ces parcours ne déclenchent aucune reconnexion automatique.
- Reprise : bouton explicite de resynchronisation, nouvelle connexion authentifiée, vue authoritative puis récupération explicite. Le contrat autorise cette reprise à remplacer à son tour l'onglet actif.
- `reduceClient` traite aussi REPLACED, préserve les identifiants pending et ignore les événements tardifs jusqu'à CONNECTING explicite. Un refus provenant d'une autre session est filtré avant ce traitement.

Aucun changement du serveur, protocole, GameView, moteur, scoring, catalogue, scheduler, schéma ou persistance.

## 5. Matrice des scénarios

| Scénario | Vérification / résultat |
|---|---|
| A puis B, ancien A émet | Chrome desktop/mobile : refus réel ; état remplacé ; bouton de fin de préparation désactivé. |
| A puis B puis C | B constate à son tour son refus ; A/B ne reprennent pas la connexion ; nombre d'ouvertures stable pendant les échanges de contrôle. |
| Reprise volontaire A | Nouvelle connexion uniquement après clic ; l'enveloppe refusée est rejouée identiquement. Si devenue périmée, résultat authoritative puis nouvelle confirmation distincte autorisée. |
| Action acceptée, ACK perdu, puis B | Chrome : décision déjà verrouillée dans B ; A reprend volontairement, restaure le verrou et récupère duplicate avec l'enveloppe originale ; une seule acceptation non duplicate. |
| Action engagée pendant remplacement | Tests réseau existants réexécutés : commit non annulé, ACK tardif expurgé sans vue, récupération sur le remplaçant. |
| Action jamais reçue / déjà acceptée | Deux nouveaux tests WebSocket : A/B révoqués, C actif puis D ; original accepté au plus une fois, récupération duplicate et snapshot inchangé. |
| Fermetures tardives A/B/C | Nouveau client reste actif ; aucune déconnexion de D ou A ayant repris volontairement. |
| Coupure réseau ordinaire | Chrome ACK coupé avec fermeture : Déconnecté, pas Connexion remplacée. Reprise uniquement au clic. |
| Erreur réseau | Après arrêt du seul serveur mémoire créé, un contexte Chrome sans interception WebSocket tente réellement la connexion TCP : onerror, message Impossible de communiquer, Déconnecté et pas Connexion remplacée. Aucun événement injecté dans React ni faux résultat de serveur. |
| Événements tardifs | Tests unitaires : close/open/vue/ACK ne réactivent pas REPLACED ; explicit CONNECTING le permet. Époques et références React inchangées pour les nouvelles connexions. |
| Confidentialité | Barrières réseau sur les sockets révoqués : uniquement refus expurgé, aucune nouvelle GAME_VIEW. Le tiers n'obtient ni hypothèses ni verrou privé d'un autre joueur. |
| Concurrence / CAS / rejeu | Suite complète et tests U–X : invariants et CAS inchangés ; ledger original unique, pas de double effet ni mutation après reprise duplicate. |

## 6. Résultats des vérifications

Utilisation de pnpm.cmd avec autorisations normales ; aucune modification d'ExecutionPolicy, aucun contournement de refus, aucune installation.

| Vérification | Résultat réel |
|---|---|
| Reproduction Chrome desktop avant correction | **1 échec attendu**, texte Connecté après révocation constatée. |
| Reproduction du réducteur avant correction | **5 échecs / 3 réussites**, conservés puis corrigés. |
| Ciblés client : statut, CommandRecovery, ViewSync | **32/32** réussis. |
| Ciblés U–X, statut et réseau | **90/90** réussis, dont **39 tests réseau réels** (36 official-market-network + 3 reconnection-network). |
| Chrome 141.Y | **4/4** réussis : trois onglets et ACK perdu, chacun desktop 1440×900/mobile 390×844. |
| Dernière exécution Chrome : revoked-tab, counter-intel, accusation et strategist, filtre `141Y\|141U\|141V ACCUSE\|141W INTERVENE` | **10/10**, 3,2 minutes : 4 parcours 141.Y avec erreur TCP réelle + 6 non-régressions U/V/W desktop/mobile. Le premier passage 4/4 précède l'ajout du contrôle TCP ; il n'est pas additionné comme quatre nouveaux scénarios. |
| Non-régression 141.X | Tests client, service, CAS, finalisation, confidentialité et WebSocket de Vérité réexécutés dans le ciblé et/ou la suite complète. Le parcours Chrome X avec préparation de neuf manches par bots n'est pas relancé dans ce lot ; aucune campagne complète navigateur engagée. |
| TypeScript sans émission | Premier passage : erreur TS2339 dans le nouveau test (`duplicate` sur union), corrigée en exigeant un résultat accepté. Relance **réussie**, aucune émission. |
| Suite Vitest complète | **1 427/1 427**, 80 fichiers, aucun échec ; 10 tests supplémentaires par rapport aux 1 417 de 141.X. |

**10 nouveaux tests Vitest** : 8 client + 2 vrais WebSocket. Deux scénarios Playwright, soit quatre parcours. Tous les tests précédents conservés. Aucune campagne complète de neuf manches lancée dans Chrome pour ce lot ; la suite Vitest conserve ses régressions automatisées existantes.

## 7. Captures et revue visuelle

Dix captures sous `artifacts/step141Y/{desktop,mobile}/{three-tabs,lost-ack}/` :

- `01-replaced.png` : statut de révocation visible.
- `02-taken-over.png` : préparation acceptée après reprise volontaire.
- `01-network-loss.png` : coupure ordinaire distincte.
- `02-recovered.png` : verrou authoritative après récupération.
- `03-network-error.png` : échec de connexion TCP au serveur isolé arrêté.

[Statut remplacé mobile](../../artifacts/step141Y/mobile/three-tabs/01-replaced.png) ; [reprise desktop](../../artifacts/step141Y/desktop/three-tabs/02-taken-over.png).

Captures examinées : statut remplacé mobile, reprise desktop, erreur TCP desktop. Texte lisible, bouton de reprise accessible, aucun débordement majeur. Les tests vérifient l'absence d'erreur JavaScript et de débordement horizontal sur l'onglet repris. Captures limitées aux panneaux, sans jeton ni formulaire de connexion. Aucun secret réel ou snapshot complet conservé dans ce rapport. La transcription des échecs initiaux est conservée séparément dans reproduction-before.txt ; aucune trace navigateur brute collectée.

## 8. Fichiers modifiés

1. `apps/client/src/index.ts` : reconnaissance du refus et statut REPLACED dans le réducteur.
2. `apps/client/src/main.tsx` : retrait du transport, affichage, gardes et reprise volontaire.
3. `apps/client/src/connection-status141.test.ts` : huit tests nouveaux.
4. `apps/server/src/official-market-network.test.ts` : deux tests réseau nouveaux, aucun code serveur changé.
5. `tests/browser/revoked-tab.browser.mjs` : scénarios Chrome multi-onglets et ACK perdu.
6. Ce rapport ; captures sous artifacts/step141Y.

## 9. Compatibilité, limites et isolation

Même signal existant pour sessions et parties historiques/officielles. Aucun nouveau champ public ou persistant. Les garanties historiques de connexion et de récupération sont réexécutées ; aucun snapshot requalifié, aucune migration.

CommandRecovery reste en mémoire : un rechargement complet de page peut perdre l'enveloppe locale. La décision acceptée reste restaurable par sa projection existante. La fermeture volontaire d'un ancien socket n'annule aucune action engagée.

Pas de détection spontanée d'un onglet silencieux, pas de coordination distribuée, pas de mesure exhaustive des canaux temporels ; NO-GO persistant multiprocessus inchangé. La réserve CERT-UX-141V est corrigée **après constat de révocation**, dans les limites du protocole actuel.

MAIN/TEST jamais consultés ni commandés ; aucun PostgreSQL partagé, migration, redémarrage, scheduler historique ou dépendance ajouté. Banc exclusivement mémoire 3102/5174, identifiants inédits, paramètres PG retirés des enfants Chrome.

Contrôles initial et final des listeners identiques : **MAIN 3000 PID 7336, TEST 3001 PID 5860, client 5173 PID 18360**. **3102/5174 libres** après arrêt des seuls enfants créés par les tests, via leur IPC existant. Runners terminés avec code 0 ; contextes Chrome fermés. Inventaire CIM final ciblé : **0 processus de test isolé résiduel**, **0 Chrome à profil Playwright résiduel**. Aucun arrêt global de Node ou Chrome.

## 10. Préparation de 141.Z, sans exécution

Campagne à valider séparément : neuf comptes et contextes navigateur, neuf manches réellement jouées via React, actions des rôles, achats/constructions/combats/Intel/accusations/Vérité, absences et reconnexions, scores comparés au serveur, confidentialité, captures et traces expurgées. Prévoir un remplacement volontaire et vérifier le statut inactif après refus, la reprise explicite et l'enveloppe stable. Conserver un scénario d'onglet silencieux comme limite connue, sans attendre un signal inexistant.

Ne pas confondre cette étape ciblée avec une certification complète du MVP navigateur. **STOP après 141.Y ; 141.Z non engagée.**
