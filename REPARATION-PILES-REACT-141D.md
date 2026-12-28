# Étape 141.D — Réparation des piles sabotées dans React

Date : 04/11/2026. **Lot implémenté et testé, proposé pour validation.** Arrêt après 141.D ; 141.E non engagé.

## 1. Audit et contrat authoritative

Sources : [plan 141.C](PLAN-POUVOIRS-REACT-141C.md), [141.A](PLAN-GAMEPLAY-REACT-141A.md), [141.B](ACTIONS-MILITAIRES-REACT-141B.md), journal LOCKED et contrat M2.8 du Saboteur. Vérification directe de `repairSabotagedStack`, `preparationPlayerOrThrow`, GameView/OwnStackView, commande et validation WebSocket, service authoritative, CAS et CommandRecovery. Le cahier V1 autonome reste non retrouvé ; aucune règle manquante n'est reconstruite.

| Point | Contrat actuel utilisé |
|---|---|
| Commande | `REPAIR_SABOTAGE {stackId}` dans l'enveloppe habituelle commandId/gameId/playerId/expectedGameVersion |
| Phase | PREPARATION, avant `own.preparation.ready` |
| Joueur | Tout rôle ; aucune permission exclusive du Saboteur |
| Cible | Pile propre existante avec sabotage ; ID de pile, pas ID de carte |
| Coût | **1 pièce**, vérifiée et débitée dans le moteur |
| Conséquence | Suppression de `stack.sabotage` sur la seule pile choisie ; cartes, historique des piles et PM conservés ; aucun remboursement des charges du Saboteur |
| Projection | `ownStacks[].id/activeCard/totalPM/sabotaged`, `own.resources.coins`, phase, manche/version et `own.preparation.ready` |
| Refus moteur | INVALID_PHASE, PREPARATION_ALREADY_COMPLETED, STACK_NOT_SABOTAGED, INSUFFICIENT_COINS ; refus de version/CAS côté service |

Le moteur renvoie **STACK_NOT_SABOTAGED également pour une pile inconnue ou étrangère**, car la recherche est limitée aux piles propres. Aucun nouvel identifiant d'erreur inventé. La validation précède la mutation du candidat ; la persistance reste un unique CAS pour la commande acceptée. Une tentative refusée ne répare ni ne débite rien.

**Contrat suffisant, aucune extension de GameView, du protocole ou de GameState. Aucun code moteur ou serveur de production modifié.**

## 2. Comportement React

`RepairPanel` apparaît en PREPARATION et utilise exclusivement la projection du destinataire. Le formulaire liste ses piles sabotées, avec nom de carte active, PM et identifiant propre. Une sélection explicite est requise avant le récapitulatif et la confirmation de la réparation à 1 pièce.

États gérés :

- Aucune pile sabotée ; piles ou vue privée indisponibles.
- Solde zéro distinct d'un solde inconnu, qui reste « Indisponibles ».
- Préparation déjà terminée, connexion absente ou commande en attente : contrôles désactivés.
- Confirmation annulable avant envoi, refermée si le contexte authoritative change.
- Pending sans retrait optimiste du sabotage ; message d'acceptation uniquement après reçu serveur valide.
- Refus de ressources, cible, phase/verrou ou version avec libellés compréhensibles.
- Nouvelle vue réparée : sélection devenue invalide supprimée et état « aucune pile sabotée » si c'était la dernière.
- Changement de partie/joueur/manche : brouillon réinitialisé ; message d'une ancienne préparation effacé.

Le bouton n'affirme pas qu'une réparation est valide en fonction d'un calcul client. Les contrôles locaux filtrent le contexte et la cible propre ; le serveur reste responsable du solde et des validations finales. Aucune nouvelle mécanique de réparation ou d'effet de Force ajoutée.

Le style réutilise les panneaux, fieldsets, confirmations et boutons existants. Pas de modification générale de DA ni de nouveau système UI.

## 3. Pending, ACK perdus et reconnexion

`main.tsx` classe la réparation parmi les commandes récupérables du **CommandRecovery existant**. Son enveloppe est capturée avant l'envoi ; la garde synchrone `hasPending()` empêche les doubles clics et une deuxième intention. Le PASS de préparation existant est également désactivé pendant cette attente.

En cas d'envoi incertain ou de déconnexion, aucune réparation n'est annoncée comme réussie et aucun nouvel ID n'est généré pour rejouer la demande. La reconnexion resynchronise la vue ; une réparation déjà committée peut alors apparaître dans l'état de la pile, sans que ce constat remplace le reçu. La récupération volontaire retransmet l'enveloppe originale, mêmes ID/payload/version. Le serveur répond duplicate si elle était acceptée ; aucun deuxième débit.

Une tentative définitivement refusée pour VERSION_CONFLICT permet une nouvelle confirmation depuis la vue actualisée. Les messages tardifs restent soumis aux protections existantes de session/epoch/gameVersion. Le reçu accepté ou refusé règle la commande conservée ; les ressources/piles reçues restent la source de vérité.

## 4. Tests et résultats

| Vérification réellement exécutée | Résultat final |
|---|---|
| Ciblés : réparation React/service, récupération et réseau | **38/38**, 3 fichiers |
| `pnpm.cmd exec vitest run --maxWorkers 2` | **838/838**, 51 fichiers, aucun échec, 26,44 s |
| `pnpm.cmd exec tsc --noEmit` | **Réussi**, code 0, sans émission |
| Playwright réparation desktop/mobile | **2/2**, relance sur client final, 10,6 s |
| Réseau Vitest | `official-market-network.test.ts` **7/7**, dont nouveau parcours réparation |

**22 tests Vitest ajoutés** : 21 dans `repair.test.tsx` et un scénario WebSocket réel. Le total passe de 816 à 838. Deux parcours Chrome s'ajoutent hors comptage Vitest. Aucun test antérieur supprimé, désactivé ou affaibli.

### React et effets métier

Le test construit une partie fictive par achat réel d'un composant, fin de Marché, neuf EXERCISE, passages d'accusation et intervention Stratège si requise, puis orchestration jusqu'à PREPARATION manche 2 et sabotage militaire réel. Il ne se limite pas à un objet GameView fabriqué.

Assertions :

- Liste des piles réparables, sélection obligatoire, coût, données manquantes/zéro, pending, verrou de préparation et mise à jour après réparation.
- Réparation valide pour **les neuf types de rôles** : débit d'une pièce, retrait du seul sabotage, cartes/PM/score préservés et aucun changement des charges du Saboteur.
- Refus pour ressources insuffisantes, mauvaise phase, préparation terminée, pile inconnue, étrangère ou déjà propre, version périmée : snapshot entier inchangé.
- Réparation répétée avec même ID : duplicate ; avec nouvel ID sur pile propre : STACK_NOT_SABOTAGED.
- CAS perdant : aucune mutation persistée. Course réparation/PASS depuis la même version : une seule commande acceptée, débit et marqueur cohérents avec la gagnante.
- Restauration d'un snapshot fictif post-commande, reconnexion, même enveloppe récupérée et absence de deuxième débit.

Premier passage ciblé : une erreur du **nouveau test** de double envoi utilisait un état client sans session et obtenait CLIENT_NOT_READY avant la garde recherchée. La fixture a été corrigée avec la session attendue ; l'assertion RECOVERY_ALREADY_PENDING est conservée et passe. Aucun correctif métier ni règle changé pour rendre les tests verts.

### WebSocket réel

La fixture technique issue du cycle moteur est restaurée dans le banc mémoire autorisé, sans sauvegarde réelle et sans échéance inventée. Le propriétaire et un adversaire utilisent de vrais sockets sur 3102. La commande répare effectivement la pile, puis le gestionnaire du client de test ignore l'ACK pour simuler sa perte. Après fermeture/reconnexion, la pile est propre ; le même commandId rejoué est duplicate. Le débit reste exactement d'une pièce et les cartes sont inchangées.

La projection adverse ne contient ni cette pile, ni ressources, ni données privées dans les joueurs publics. Le test ne prétend pas qu'un adversaire ne puisse jamais constater un effet public autorisé ; il vérifie les champs effectivement interdits.

### Chrome desktop/mobile

Chaque projet lance les seuls bancs 3102/5174, stockage mémoire, et utilise le lanceur de test déterministe `mechanic-server.mjs` déjà existant. Catalogue officiel activé uniquement dans la partie éphémère. Les bots accomplissent les commandes nécessaires : choix de missions, préparation, achat par un Soldat, militaire EXERCISE, accusations/intervention, puis sabotage militaire en manche 2. Les ressources, identités et piles ne sont pas fabriquées dans React.

Dans Chrome, le propriétaire sélectionne sa pile et confirme. Une vraie commande concurrente de PASS d'un autre joueur commette entre formation et transmission de la réparation : le serveur refuse la version. Le formulaire affiche ce refus et permet une nouvelle confirmation. L'ACK accepté suivant est perdu volontairement par coupure du transport. Le joueur se resynchronise puis demande explicitement le résultat original : même enveloppe et duplicate.

Le test vérifie le solde diminué de **1 seulement**, `sabotaged:false`, les autres propriétés projetées de pile inchangées, les trois payloads attendus (tentative refusée, nouvelle tentative acceptée, retransmission identique), l'absence d'erreur JavaScript et de débordement horizontal. La route Playwright relaie le vrai serveur : aucune réponse authoritative simulée ou injectée dans React.

Les tests de confirmation interactive et sélection sont ainsi vérifiés dans le vrai navigateur, en complément du rendu statique Vitest. Le desktop est 1440×900, le mobile 390×844 ; pas de téléphone physique revendiqué.

## 5. Captures

Six captures finales, trois par viewport, sous `artifacts/step141D/` :

- [Confirmation desktop](../../artifacts/step141D/desktop/01-confirmation.png).
- [Refus concurrent desktop](../../artifacts/step141D/desktop/02-refused.png).
- [Réparation acceptée desktop](../../artifacts/step141D/desktop/03-repaired.png).
- [Confirmation mobile](../../artifacts/step141D/mobile/01-confirmation.png).
- [Refus concurrent mobile](../../artifacts/step141D/mobile/02-refused.png).
- [Réparation acceptée mobile](../../artifacts/step141D/mobile/03-repaired.png).

La confirmation mobile a été inspectée visuellement : texte et coût lisibles, boutons accessibles, style sombre conservé, pas de débordement majeur. Les autres captures sont accompagnées des assertions navigateur ; aucun audit exhaustif d'accessibilité annoncé. Résultats Playwright dans `artifacts/step141D/results/`.

## 6. Confidentialité

Le formulaire ne reçoit que les piles propres de GameView. Il ne publie ni source du sabotage, ni piles adverses, identités cachées, programmations ou événements d'autres joueurs. Aucun GameState brut transmis au client. Les tests vérifient les projections du propriétaire et d'un adversaire ; l'état technique complet reste uniquement dans le banc serveur de test.

La réparation retire le marqueur, sans nouveau journal de pouvoir, sans divulgation de provenance et sans reconstruction d'anciens résultats. Les captures et sorties de test n'affichent pas les jetons, chaînes de connexion ou URL de session. Aucun ajout de données privées dans un stockage navigateur persistant.

## 7. Fichiers concernés

Créés :

- `apps/client/src/repair.ts` : création indicative de commande et messages de refus.
- `apps/client/src/RepairPanel.tsx` : sélection, confirmation et états de réparation.
- `apps/client/src/repair.test.tsx` : 21 tests UI/service/métier/concurrence.
- `apps/server/src/repair141.fixture.ts` : fixture fictive, **importée uniquement par les tests**, issue du vrai cycle moteur.
- `tests/browser/repair.browser.mjs` : parcours Chrome réels desktop/mobile.
- `docs/ux/REPARATION-PILES-REACT-141D.md` : ce rapport.

Modifiés :

- `apps/client/src/main.tsx` : intégration du panneau, récupération de la commande et messages cohérents avec la vue courante.
- `apps/server/src/official-market-network.test.ts` : un scénario réseau supplémentaire, tests antérieurs conservés.

Artefacts : six PNG et résultats Playwright sous `artifacts/step141D/`. Aucun autre changement de production nécessaire.

## 8. Limites et confirmation d'isolation

- CommandRecovery reste en mémoire de session : l'enveloppe incertaine ne survit pas à F5. La vue de la pile est restaurable après reconnexion ; pas promesse de journal durable de reçu.
- Aucun nouveau compte à rebours, historique de réparation ou mécanisme de nettoyage. Le serveur et les règles existantes restent authoritative.
- Les tests vérifient la réparation à PREPARATION et la concurrence ; ce lot n'ajoute pas un formulaire de sabotage militaire ni de pouvoir spécial.
- Non-régression Marché/Mécanicien/pouvoirs/militaire/carnet/accusations/Vérité/classement dans la suite complète. Les autres Playwright ne sont pas relancés, leur certification navigateur n'est pas réannoncée comme nouvelle.
- Aucun accès PostgreSQL partagé, sauvegarde réelle consultée/modifiée, migration, installation, changement du catalogue ou des règles LOCKED. Variables PostgreSQL exclues des enfants du banc Chrome ; aucun fallback 3000/3001.
- Aucun redémarrage MAIN/TEST ni commande de jeu vers leurs instances. Contrôles avant/après : **3000/PID 7336**, **3001/PID 5860**, client historique **5173/PID 18360** toujours actifs et inchangés.
- **3102/5174 libres** après les tests. La recherche filtrée des processus Node de tests/Playwright/lanceurs isolés ne trouve aucun résidu ; seuls les enfants éphémères ont été arrêtés.
- Aucun scheduler historique/persistant activé, aucun raccordement multiprocessus. Ordre public du Général et règles de désinformation inchangés.

**Arrêt après 141.D pour validation explicite. Étape 141.E non engagée.**
