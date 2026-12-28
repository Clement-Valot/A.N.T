# 141.V — Accusations React : ACK perdu et reconnexion

Date : 7 novembre 2026. **Implémentation et vérifications terminées, proposées pour validation utilisateur. STOP avant 141.W.** Ce lot ne certifie pas le MVP navigateur complet.

## 1. Préflight et contrat authoritative

Sources confrontées : audits 141.T et 141.M, rapport 141.U, contrat M2.5, décisions LOCKED des timeouts, moteur des accusations, adaptateur serveur, protocole, projections privées, transport/reconnexion, React et tests existants. Le cahier V1 autonome reste non localisé : sa lecture originale n'est pas revendiquée.

| Point | Contrat vérifié |
|---|---|
| Commandes | `SUBMIT_ACCUSATION` et `PASS_ACCUSATION` existantes |
| Fenêtre | ACCUSATION_WINDOW, une décision par joueur et par manche |
| Cible | Autre joueur existant ; ni soi-même ni identifiant absent |
| Hypothèses | ARMY, ROLE, BOTH ; armées AIR/NAVAL/LAND et neuf rôles canoniques |
| Adaptateur | BOTH devient explicitement ARMY_AND_ROLE, inchangé |
| Conditions | Champs requis/exclus selon type, domaines runtime, solvabilité de la pénalité maximale, fingerprint personnel non déjà utilisé |
| Solvabilité | Au moins une pièce pour une accusation simple, deux pour une combinée ; validation indépendante de la vérité cachée |
| Verrouillage | Au candidat accepté, accusation LOCKED et propre décision submitted ; pas de débit ni résolution immédiate |
| Résolution | Phase ACCUSATION_RESOLUTION : +1/−1 pièce simple, +2/−2 combinée selon vérité, plafonds existants ; aucun changement dans ce lot |
| Confidentialité | GameView restitue uniquement la propre décision, passage ou accusation et ses hypothèses ; aucune accusation adverse |
| Timeout | Échéance commune de 25 s ; accusation attendue passée. Intervention du Stratège indépendante selon contrat existant |
| Sortie | Toutes les accusations terminées et intervention requise terminée ; orchestrateur existant poursuit la manche |
| Historique | Contrat d'accusation identique sous les cinq versions de règles ; aucune migration ni réécriture |

Une commande déjà engagée avant remplacement de connexion peut être acceptée. Le transport contrôle les droits de l'ancien socket avant tout nouvel engagement et masque son résultat privé tardif. Le nouveau socket peut récupérer l'acceptation par le même commandId ; la révocation n'annule pas rétroactivement une commande acceptée.

Aucune ambiguïté exigeant une nouvelle projection ou décision de gameplay identifiée. Les champs `own.accusation` existants suffisent.

## 2. Défaillances initiales

Les accusations utilisaient `sendCommand` directement. La garde locale empêchait un double clic, mais ne conservait pas l'enveloppe. Déconnexion et reconnexion réinitialisaient cette garde. Une décision acceptée était restaurable par GameView, mais l'intention originale et sa version ne pouvaient pas être récupérées explicitement comme pour les pouvoirs récents.

La garde pouvait aussi rester pending sans ACK, malgré une vue verrouillée ou une phase ultérieure. Une erreur d'envoi libérait la garde alors que l'issue réseau n'était pas certaine.

## 3. Corrections réalisées

- Distinction explicite des deux commandes d'accusation au sein des commandes de fenêtre.
- `submitCommand` conserve leur enveloppe dans **CommandRecovery existant**, avant envoi, avec commandId/payload/version originaux.
- Envoi interrompu : résultat incertain, intention conservée, récupération explicite après synchronisation. Aucun nouvel identifiant automatiquement créé.
- ACK utilisable correspondant : libération de la récupération et de la garde, acceptation/refus rendu depuis la réponse authoritative. Un résultat sans vue exploitable ne certifie pas l'issue.
- Vue reçue verrouillée ou contexte/phase obsolète : retrait du seul verrou UI d'accusation. **L'enveloppe incertaine n'est pas effacée** : elle reste à récupérer, y compris après changement de manche.
- Après reconnexion, la vue restaure la propre décision et bloque une nouvelle accusation. La garde peut être réinitialisée sans perdre l'intention conservée.
- Le panneau et son `canSend` tiennent compte de la récupération globale pending ; aucune seconde intention avant résultat terminal.
- Messages de fenêtre nettoyés au changement de partie/manche ; sélections et confirmations restent réinitialisées par le contexte du panneau existant.

Confirmation explicite et résumé personnel existants conservés. Aucune logique de vérité, scoring ou résolution déplacée dans React. Aucun changement de GameView, protocole, GameState, commande ou persistance.

**Hors lot :** STRATEGIST_INTERVENE, STRATEGIST_PASS et SUBMIT_TRUTH ne sont pas ajoutées à la récupération. La garde partagée conserve son comportement d'intervention ; la nouvelle observation de verrou obsolète ne traite que son scope accusation. Le blocage visuel pendant une récupération reflète le blocage d'envoi commun qui existait déjà.

## 4. Fichiers créés et modifiés

| Fichier | Modification |
|---|---|
| `apps/client/src/accusation.ts` | Identification des accusations et observation ciblée de la garde |
| `apps/client/src/main.tsx` | Capture, récupération, ACK, refus, pending et nettoyage du contexte |
| `apps/client/src/accusation-recovery.test.tsx` | 11 tests client supplémentaires |
| `apps/server/src/accusation141.fixture.ts` | Fixture mémoire à neuf joueurs atteignant la fenêtre par les fonctions de phase réelles |
| `apps/server/src/accusation-recovery141.test.ts` | 21 tests moteur/service/gateway, CAS et restauration |
| `apps/server/src/official-market-network.test.ts` | Trois scénarios réseau supplémentaires, tests précédents conservés |
| `tests/browser/accusation.browser.mjs` | Accusation combinée et passage, desktop/mobile, transport réel |
| `docs/ux/ACCUSATIONS-ACK-RECONNECT-141V.md` | Présent rapport |

`AccusationPanel`, les autres panneaux, CommandRecovery, le moteur, le protocole et le serveur de production ne sont pas modifiés. Aucun test existant supprimé ou désactivé.

## 5. Matrice de confidentialité

| Observation avant résolution autorisée | Accusateur | Cible / tiers | Preuves |
|---|---|---|---|
| Décision et hypothèses | Propres choix restaurés | Propres choix uniquement ; aucune hypothèse adverse | Projection, service, WebSocket et Chrome |
| Vérité de la cible | Non ajoutée ; contrôles d'acceptation indépendants de cette vérité | Aucun ajout | Tests appariés hypothèses correcte/incorrecte, refus indépendants |
| gameVersion | Incréments existants | Même version entre alternatives privées testées | Service et réseau appariés |
| ACK | Résultat privé sur connexion autorisée | Pas de résultat privé redistribué | Gateway en cours de commit et sonde réseau de révocation |
| Messages / ordre / nombre | Vue et résultat existants | Traces intégrales identiques entre alternatives, replay sans nouvel effet | WebSocket réel et service |
| Historiques / événements | Propre accusation dans la vue | Aucun tableau interne accusations ni nouvel événement public | Traces et projections ; contrat ServerMessage inchangé |
| Reconnexion / restauration | Décision, passage et hypothèses personnelles | Aucun secret adverse ajouté | JSON, cinq versions de règles, WebSocket et Chrome |

Le test service compare deux hypothèses d'armée sur la même cible, dont l'une correspond à sa vérité dans la fixture, sans résoudre la fenêtre. Les traces des observateurs, leurs refus de sonde et leurs vues restaurées sont égales. Le test réseau compare deux cibles privées : un observateur est ciblé dans un monde et pas dans l'autre ; seul le gameId fictif est normalisé. Versions, ordre des messages, vues et ledger sont comparés.

Ces tests démontrent les scénarios couverts, pas l'absence de tout canal temporel ou de toute inférence après une résolution légitime. Aucun champ public ni variation de version n'a été ajouté pour masquer un secret.

## 6. Résultats exécutés

| Vérification | Résultat final |
|---|---|
| Vitest ciblés accusations | **70/70**, quatre fichiers : 26 client existants, 12 contrats serveur existants, 11 client nouveaux, 21 serveur nouveaux |
| Suite complète | **1 352/1 352**, 75 fichiers, zéro échec |
| Nouveaux tests Vitest | **35** : 32 ciblés et trois réseau |
| TypeScript sans émission | **Réussi**, code de sortie 0 |
| WebSocket réels dans la suite | **31/31** : 28 official-market-network et trois reconnection-network |
| Chrome accusations/passage | **4/4** lors de la relance finale : deux décisions × desktop/mobile |
| Chrome non-régression 141.U | **2/2**, desktop/mobile, réussis dans les passages combinés |
| Captures 141.V | **12**, confirmation/refus/reconnexion pour chaque décision et format |

Les tests réseau font partie des 1 352 et ne sont pas additionnés deux fois. Les six parcours Chrome distincts sont validés, mais la dernière commande ne relance que les quatre nouveaux : ne pas la présenter comme une dernière exécution unique de six tests verts.

Commandes :

```powershell
pnpm.cmd exec vitest run apps/client/src/accusation.test.tsx apps/client/src/accusation-recovery.test.tsx apps/server/src/accusation-contracts.test.ts apps/server/src/accusation-recovery141.test.ts
pnpm.cmd exec vitest run
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts -t '141V'
pnpm.cmd exec playwright test tests/browser/accusation.browser.mjs tests/browser/counter-intel.browser.mjs
pnpm.cmd exec playwright test tests/browser/accusation.browser.mjs
```

Le filtre réseau intermédiaire a exécuté trois tests et ignoré les autres pour cette commande seulement ; la suite complète finale a ensuite exécuté tous les tests, sans désactivation. `pnpm.cmd` utilisé avec autorisations demandées normalement ; aucune modification de sécurité PowerShell, installation ou dépendance.

## 7. Scénarios ACK perdu, CAS et timeout

### Client et service

- Accusation simple armée, simple rôle et combinée acceptées, verrou privé, ressources inchangées avant résolution.
- Refus mauvaise phase, soi-même, cible absente, domaines invalides, solvabilité, décision déjà prise et fingerprint déjà utilisé : aucune mutation.
- Capture avant envoi, double intention bloquée, erreur d'envoi conservée et ACK sans vue non terminal.
- Connexion remplacée pendant le CAS : commande engagée acceptée, ancien destinataire reçoit uniquement un refus sans vue privée via le chemin tardif ; nouvelle connexion récupère le doublon, aucune deuxième accusation.
- Course entre deux commandes : un gagnant ; CAS perdu : aucun état partiel ni diffusion.
- Ancienne garde retirée sur phase/manche/joueur/partie obsolète, sans perdre l'enveloppe ; garde Stratège non traitée par cette observation.
- Rejeu après sortie de fenêtre vers PREPARATION manche suivante : aucun nouvel effet.

### Réseau réel

Les fixtures sont restaurées dans le banc mémoire ; authentification, WebSocket, service, CAS et projection sont réels. Réception perdue côté client, remplacement avant fermeture de l'ancien socket, rejeu du même ID, restauration JSON et confidentialité croisée sont vérifiés.

Les deux cas d'expiration utilisent une **nouvelle fixture suivie**, avec fenêtre créée par `reconcileDeadlines` et durée LOCKED de 25 s, puis l'horloge contrôlée du scheduler existant :

1. Commande jamais transmise : expiration et passage automatique ; reprise de l'enveloppe périmée refusée VERSION_CONFLICT, aucune accusation créée.
2. Commande reçue et acceptée : expiration termine les décisions restantes ; reprise reconnue comme duplicate, sans nouvelle résolution ou variation de ressources/état.

La phase attendue est PREPARATION, manche 2. Le snapshot avant/après le rejeu est identique. Aucun changement de scheduler nécessaire.

### Chrome réel

Quatre parcours : accusation BOTH et passage, chacun en 1440×900 et 390×844. Une partie éphémère officielle est créée par le lanceur existant ; neuf clients auxiliaires traversent missions, préparation, Marché et programmation EXERCISE. Les décisions d'accusation testées sont ensuite prises depuis le véritable React, par WebSocket.

Trois pages initiales : accusateur, cible et tiers. Une commande auxiliaire concurrente provoque un refus de version contrôlé. Confirmation initiale sans envoi, refus sans verrou, nouvelle confirmation et double clic, ACK accepté perdu avant réception par React, reconnexion, vue verrouillée, récupération explicite avec enveloppe intégralement identique et duplicate serveur. Les hypothèses personnelles sont affichées ; aucun choix adverse, débit anticipé ou nouvelle intention.

Une quatrième page remplace la connexion de l'accusateur et restaure son verrou. **Sonde de sécurité distincte de l'UI :** un frame réel est envoyé sur l'ancien upstream révoqué avec l'enveloppe originale. Le serveur retourne exactement UNAUTHORIZED / CONNECTION_REPLACED, sans vue/version privée et sans nouvelle projection aux tiers. Cette sonde ne simule aucune réponse dans React. Le nombre d'intentions émises par React reste trois : une refusée, une acceptée, son rejeu identique.

Absence d'erreur JavaScript et de débordement horizontal vérifiée sur les pages autorisées. Il ne s'agit pas d'une partie complète de neuf manches dans Chrome.

## 8. Échecs intermédiaires, sans masquage

1. TypeScript a détecté des erreurs dans les nouveaux tests : paramètre de commande inféré trop étroit, connexions potentiellement undefined et assertion copiée visant un compteur inexistant. Corrigés avec les types/domaines réels et le contrôle de la collection accusations ; aucune règle de production changée.
2. Première suite complète : **1 350 réussites, deux échecs** dans les nouveaux tests d'expiration. La fixture historique sans échéance ne devait effectivement pas recevoir un délai inventé. Les tests ont été corrigés pour utiliser une nouvelle fixture suivie et la fonction authoritative d'ouverture ; le scheduler reste inchangé. Relance ciblée réseau puis suite complète : tous verts.
3. Deux passages Chrome combinés : **chacun quatre échecs nouveaux et deux réussites Espion**. Les tests supposaient d'abord le retour au bouton initial de connexion, puis une fermeture physique de l'ancien socket. Le code existant remplace le propriétaire actif dans ConnectionHub sans nécessairement fermer le socket ; le libellé local peut rester Connecté. Ces attentes erronées ont été remplacées par une vérification plus directe des droits : refus réel, aucun secret ni diffusion, décision verrouillée. **Relance finale des quatre nouveaux parcours : quatre réussites en 1,5 minute.**

La protection réseau n'a pas été affaiblie pour obtenir du vert ; elle est testée par une demande réelle au serveur, en plus des tests gateway existants. Aucun test antérieur supprimé, ignoré ou modifié pour masquer un défaut.

## 9. Captures et contrôle visuel

Répertoire : `artifacts/step141V/{desktop,mobile}/{accuse,pass}/` ; chaque dossier contient `01-confirmation.png`, `02-refused.png`, `03-reconnected.png`.

- [Confirmation accusation mobile](../../artifacts/step141V/mobile/accuse/01-confirmation.png)
- [Accusation restaurée desktop](../../artifacts/step141V/desktop/accuse/03-reconnected.png)
- [Refus desktop](../../artifacts/step141V/desktop/accuse/02-refused.png)
- [Passage restauré mobile](../../artifacts/step141V/mobile/pass/03-reconnected.png)

Les captures limitées au panneau n'affichent aucun jeton. Confirmation mobile, accusation restaurée desktop et passage restauré mobile inspectés visuellement : lisibles, boutons empilés sur mobile, hypothèses clairement présentées comme supposées, distinction passage/accusation et état verrouillé explicites.

## 10. Compatibilité et risques résiduels

- Cinq versions de règles testées, politique conservée à la restauration, aucune migration. Les vues anciennes dont le détail personnel manque affichent son indisponibilité ; aucune reconstitution fictive.
- CommandRecovery reste en mémoire : une destruction complète de page n'assure pas la persistance de l'enveloppe locale. La décision acceptée reste restaurable via GameView.
- Une enveloppe incertaine n'est pas supprimée simplement parce qu'une phase change : son résultat doit être récupéré. La garde UI obsolète est, elle, retirée.
- **Indicateur d'ancien onglet :** il peut rester affiché Connecté sur un socket révoqué mais physiquement ouvert. Les droits sont refusés et les nouvelles vues privées ne lui sont pas diffusées. Amélioration générale de notification de remplacement à cadrer séparément, sans prétendre l'avoir corrigée ici.
- Pas de garantie sur tous les canaux temporels ni tous les croisements de parties ; pas de certification multiprocessus ou de MVP complet.
- Les récupérations d'intervention du Stratège et de Vérité restent à traiter dans leurs propres lots.

## 11. Isolation et nettoyage

Aucun accès PostgreSQL partagé ni sauvegarde MAIN/TEST. Nouveaux tests serveur : import pg interdit par mock ; scénarios réseau : repository mémoire et horloge contrôlée du banc existant. Chrome : paramètres PG retirés du lancement, endpoints 3102/5174 uniquement, partie inédite et sessions temporaires. Aucun catalogue ou mode officiel par défaut changé.

Serveurs de test arrêtés par leur IPC existant, contextes Chrome fermés, runners terminés. Contrôle final : **aucune écoute sur 3102/5174**, **zéro lanceur de test résiduel** détecté dans l'inventaire ciblé autorisé. Aucun arrêt global de Node.

MAIN 3000 **PID 7336**, TEST 3001 **PID 5860** et client historique 5173 **PID 18360** restent en écoute avec les PID initiaux inchangés. Aucun redémarrage, commande de jeu, migration, accès à leurs parties ou activation du scheduler historique.

## 12. Proposition de 141.W et arrêt

Proposition : traiter **uniquement l'intervention du Stratège** dans un prochain lot de récupération, en conservant la décision séparée des accusations. La Vérité devra rester dans un lot distinct ultérieur. Aucun travail de 141.W ou 141.X engagé.

**141.V présentée terminée pour validation utilisateur. STOP après ce rapport.**
