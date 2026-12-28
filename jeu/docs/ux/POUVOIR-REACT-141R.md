# 141.R — Remplacement de mission de l'Officier dans React

Date : 6 novembre 2026. **Implémentation et vérifications terminées, présentées pour validation utilisateur.** Arrêt avant 141.S.

## 1. Bilan et reprise 141R-R2

Le remplacement de mission de l'Officier est accessible depuis React en PREPARATION : choix privés authoritative, confirmation, pending, refus, récupération de l'enveloppe originale et restitution après reconnexion. Aucune règle de remplacement modifiée.

141R-R1 a autorisé le menu privé additif. 141R-R2 a autorisé une nouvelle demande d'exécution. Le précédent « rejected by user » était un refus d'outil avant démarrage, **pas un échec de test**. Les nouvelles exécutions ont reçu les autorisations nécessaires et ont abouti. L'implémentation préparée a été relue et conservée, sans réimplémentation.

## 2. Préflight et choix parmi les deux commandes

Sources : rapports Q/O/P/M/C et préflight initial R, contrat M2.2 de l'Officier et contrats M2.x pertinents, décisions, Game Core, protocole/GameView/transport, React et tests missions/confidentialité/reconnexion. Le cahier V1 autonome reste non localisé dans docs ; aucune lecture originale revendiquée.

| Commande | Décision et dépendances |
|---|---|
| **INTEL_OFFICER_REPLACE_MISSION** | Retenue : résultat et verrou déjà persistés, menu serveur déterminable depuis le référentiel et les seules missions du propriétaire ; projection autorisée par R1. |
| SABOTEUR_MILITARY | Non engagée : compteurs partagés connus mais restitution personnelle militaire à cadrer, notamment après réparation. Ne pas reconstruire un historique depuis les piles adverses. |

P1 de complétude des rôles, pas P0 artificiel de progression PASS/EXERCISE. L'Officier présente le meilleur rapport priorité/dépendances/risque pour ce lot.

## 3. Contrat LOCKED et origine authoritative

Fonction existante : `intelOfficerReplaceMission` dans packages/game-core/src/index.ts. Commande existante dans ClientCommand, schéma Zod et dispatch serveur :

```ts
{type:"INTEL_OFFICER_REPLACE_MISSION",
 payload:{currentMissionId,replacementMissionId}}
```

Conditions inchangées : INTEL_OFFICER, PREPARATION avant ready, une utilisation par partie ; mission courante détenue et non terminée ; remplaçante connue de MISSIONS_V1 et non déjà détenue ; au plus une mission collective avec l'autre mission conservée. Aucun coût de pièce ou d'énergie dans cette fonction. Missions et replacementUsed changent ensemble uniquement après validation.

**Les remplacements ne sont pas limités à l'offre initiale.** Le moteur accepte une mission connue du référentiel MISSIONS_V1 selon les conditions précédentes. Le nouveau menu applique ce contrat, sans modifier tirage, distribution, catalogue ou offres. Un test vérifie explicitement la présence de choix hors offre initiale ; Chrome sélectionne préférentiellement un tel choix lorsqu'il existe.

Refus conservés : INVALID_PHASE, PREPARATION_ALREADY_COMPLETED, PLAYER_NOT_IN_GAME, ROLE_NOT_ALLOWED, ABILITY_ALREADY_USED, MISSION_NOT_OWNED, MISSION_ALREADY_COMPLETED, UNKNOWN_MISSION, MISSION_ALREADY_OWNED, MAX_ONE_COLLECTIVE_MISSION ; version/CAS via service.

Le timeout PREPARATION conserve le fallback de passage existant : aucun remplacement automatique, aucune utilisation supplémentaire. Aucun scheduler modifié.

## 4. Extension privée réellement ajoutée

Champ optionnel dans OwnPrivateView :

```ts
missionReplacement?: {
  canReplace: boolean;
  options: Array<{
    currentMissionId: MissionId;
    replacements: MissionView[];
  }>;
};
```

Projection uniquement à l'Officier. Menu disponible en PREPARATION avant ready, replacementUsed strictement false ; autrement canReplace false/options vide. Chaque mission propre non terminée reçoit les remplaçantes du référentiel non détenues et compatibles avec l'autre mission. Aucun recours aux offres, identités ou missions adverses.

MissionView existante réutilisée ; completed=false décrit une option non acquise, pas un événement historique. Aucun nouveau ACK public, événement ou champ PublicPlayerView. L'ACK propriétaire contient sa propre projection comme les commandes existantes.

La liste est indicative à sa version : le serveur revalide toujours la commande lors de l'acceptation. React ne calcule pas l'admissibilité ; son helper vérifie seulement l'appartenance au menu reçu et l'état privé de présentation.

## 5. Interface et robustesse

MissionReplacementPanel, uniquement INTEL_OFFICER/PREPARATION : sélection de mission propre, remplacement depuis le menu, noms/portée/PM reçus, rappel de l'unique utilisation sans coût. Récapitulatif puis confirmation irréversible. Pending et garde synchrone contre double clic ; aucun succès optimiste.

Refus explicites pour version périmée, pouvoir consommé, mission terminée, plafond collectif et préparation terminée ; autres refus génériques sans détail d'identité adverse. Après consommation, l'interface présente les missions actuelles et le verrou reçus, sans inventer l'ancienne mission remplacée.

main réutilise submitCommand/sendRecoverableCommand/CommandRecovery et le pending partagé. Conflit de version : vue actualisée et nouvelle confirmation. ACK perdu : conservation du même commandId, de la version et du payload originaux ; récupération explicite après resynchronisation. Après rechargement, les missions et replacementUsed restaurent le résultat, sans nouveau formulaire actif.

Styles existants military-panel/military-confirmation/actions et synchronisation gameVersion conservés. Clé de composant partie/manche/joueur pour les brouillons ; aucune refonte UI ou règle transférée dans React.

## 6. CAS, idempotence et historique

Le validateur existant réalise un replacePlayer unique. Pas de second incrément de version analogue à 141.P ; aucune version masquée dans les projections ou le client. Le service prépare un candidat, ledger processedCommands compris, puis un CAS unique contre la version source et ne diffuse qu'après succès.

Tests : une seule acceptation concurrente ; CAS perdant sans sauvegarde ou diffusion partielle ; même commandId accepté rejoué duplicate sans nouveau CAS, remplacement ou coût ; sérialisation/restauration puis reprise. Le coût reste nul et les ressources inchangées.

Extension additive sans GameState nouveau, migration, changement de rulesetVersion ou nettoyage historique. Les quatre policies sont testées. Verrou historique absent : menu indisponible, pas de nouvelle utilisation inventée. Ancienne projection sans champ : UI indisponible. Les missions actuelles et replacementUsed suffisent à restaurer un résultat connu ; aucun journal des anciens remplacements reconstruit.

CommandRecovery conserve l'enveloppe en mémoire de page : un rechargement restaure le serveur, pas une file durable de requêtes. Aucune garantie PostgreSQL réel/multiprocessus ou de journal SQL durable n'est déduite des preuves mémoire.

## 7. Matrice de confidentialité et preuves

| Surface / destinataire | Preuve exécutée |
|---|---|
| Officier | Menu calculé depuis ses missions et MISSIONS_V1 ; résultat/verrou propres restaurés ; ressources inchangées |
| Deux adversaires/tiers | Aucun missionReplacement ; missions/offres propres inchangées ; vues tierces complètes égales entre deux choix de remplacement secrets |
| gameVersion | Même version après acceptation, replay et reconnexion entre choix secrets équivalents ; aucune neutralisation de version |
| Nombre/ordre de messages | Réseau : acceptation = GAME_VIEW puis ACK privé de sonde par tiers ; replay/reconnexion = ACK de sonde seul ; mêmes traces comparées intégralement |
| ACK/refus | Refus propriétaire UNKNOWN_MISSION réellement transmis sans mutation ; sondes tierces et métadonnées identiques ; ACK accepté propre peut révéler ses propres missions au demandeur |
| Oracle sur missions adverses | Deux états ne différant que par les missions/offres d'un adversaire donnent la même vue et le même résultat propre d'acceptation pour l'Officier |
| Événements/historiques | Aucun nouvel événement public ou historique de remplacement ; pas de mission adverse ajoutée |
| Reconnexion/restauration | Mêmes missions/verrou après perte d'ACK, remplacement de socket et restauration ; replay duplicate ; tiers sans nouveau champ privé |

Seul gameId est normalisé entre les deux parties réseau fictives ; ni gameVersion, ni nombre/ordre/contenu observable. Les comparaisons portent sur messages sémantiques, pas une analyse statistique des microtimings réseau/CPU. Aucune fuite résiduelle constatée dans ces scénarios.

## 8. Résultats réels des vérifications

| Étape | Réussis / échoués |
|---|---|
| Premier ciblage moteur/GameView préparé | **20 / 0** |
| Ciblage moteur + React + choix initial des missions | **54 / 0**, trois fichiers |
| TypeScript initial | Une erreur TS2531 dans le nouveau test historique, corrigée ; nouvelle passe réussie |
| Suite complète Vitest | **1 234 / 0**, 69 fichiers, 22,37 s |
| Passe WebSocket réelle dédiée après la suite | **22 / 0**, dont le scénario Officier |
| Chrome desktop/mobile | **2 / 0**, 50,9 s |
| Passe finale confidentialité/reconnexion/récupération/synchronisation | **62 / 0**, cinq fichiers |
| TypeScript final `tsc --noEmit` | Réussi, aucune émission |

**34 nouveaux tests Vitest depuis Q** : 20 métier/service/projection, 13 React et un scénario réseau ; deux nouveaux parcours Chrome hors total Vitest. Aucun test existant supprimé, désactivé ou affaibli.

Seule correction technique nécessaire dans cette reprise : le test supprimant un champ historique utilisait un type query sur own potentiellement null. Remplacement par Reflect.deleteProperty sur la fixture ; même assertion conservée. Aucune correction de gameplay ou production nécessaire après les tests. Aucune erreur fonctionnelle Vitest/Chrome dans ces passes.

Les tests du menu vérifient exhaustivement chaque mission du référentiel contre l'acceptation réelle du moteur dans la fixture, puis les cas collectifs/mission terminée ; ils ne se contentent pas de relire les mêmes objets projetés. Tests mauvaise phase/rôle/ready, mission non possédée/inconnue/détenue/terminée et pouvoir consommé sans mutation ; deux usages, timeout, données historiques, offres adverses, CAS et confidentialité. Les tests initiaux des missions et tous pouvoirs précédents restent verts dans la suite complète.

Ordre suivi : ciblage → TypeScript corrigé/réussi → suite complète → passe réseau dédiée → Chrome → passe finale confidentialité/reconnexion et TypeScript final incluant le test réseau ajouté.

## 9. Réseau et parcours Chrome réellement exécutés

WebSocket réel3102, InMemoryGameRepository, fixtures fictives uniquement : commande invalide refusée sans mutation, remplacement accepté avec ACK ignoré au gestionnaire client, nouvelle connexion avant fermeture de l'ancien socket, replay de l'enveloppe identique, duplicate, ressources inchangées, un seul ID enregistré. Snapshot sérialisé/restauré sous ID fictif distinct, replay sans nouvel effet. Deux mondes avec deux remplaçantes admissibles différentes : traces tiers complètes identiques avant révélation autorisée.

Chrome local, React5174 → WebSocket3102 → service/moteur → projection : neuf acteurs fictifs initialisés, bots pour le draft, trois pages pour Officier et deux adversaires. Le lanceur de fixture dédié réutilise le serveur isolé existant, catalogue officiel explicite/seed133 et entropie contrôlée 0,25 pour une distribution légale incluant l'Officier ; aucune identité ou réponse acceptée injectée dans React.

Choix mission/remplaçante depuis GameView, confirmation, conflit de version provoqué par une véritable commande concurrente, refus affiché sans consommation, nouvelle confirmation, double clic, ACK accepté supprimé au transport, reconnexion et récupération exacte. Trois enveloppes constatées : refusée, acceptée, retransmission strictement identique de l'acceptée. Mission courante remplacée, nouvelle mission présente, utilisation verrouillée et ressources identiques ; rechargement/nouvelle connexion conservent le résultat. Zéro erreur JavaScript et aucun débordement horizontal sur les trois pages.

Desktop1440×900 et mobile émulé390×844. Six captures :

- artifacts/step141R/desktop/01-confirmation.png ; 02-refused.png ; 03-reconnected.png ;
- artifacts/step141R/mobile/01-confirmation.png ; 02-refused.png ; 03-reconnected.png.

[Confirmation mobile](../../artifacts/step141R/mobile/01-confirmation.png) et [résultat reconnecté desktop](../../artifacts/step141R/desktop/03-reconnected.png) inspectés : textes/commandes lisibles, panneau sombre existant, pas de débordement majeur. Résultats sous artifacts/step141R/results.

Ce n'est pas une campagne complète de neuf personnes sur neuf manches dans Chrome, ni un téléphone physique. Les anciens parcours Chrome des autres pouvoirs ne sont pas revendiqués relancés ; leur couverture Vitest/réseau est exécutée dans la suite complète.

## 10. Fichiers créés ou modifiés sur l'ensemble du lot

Créés :

- apps/client/src/MissionReplacementPanel.tsx ;
- apps/client/src/mission-replacement.test.tsx ;
- apps/server/src/officer141.fixture.ts ;
- apps/server/src/officer141.test.ts ;
- tests/browser/officer-server.mjs ;
- tests/browser/officer.browser.mjs.

Modifiés :

- packages/protocol/src/index.ts : champ propre optionnel ;
- packages/game-core/src/index.ts : projection du menu uniquement ;
- apps/client/src/main.tsx : panneau et récupération de commande ;
- apps/server/src/official-market-network.test.ts : scénario Officier ;
- docs/ux/POUVOIR-REACT-141R.md : présent bilan.

Artefacts sous artifacts/step141R. L'implémentation et les tests métier préparés avant R2 ont été conservés. Dans cette reprise, ajout des tests client/réseau/Chrome et du lanceur test-only, correction du typage d'un test et vérifications ; aucune réimplémentation du pouvoir.

## 11. Isolation finale et limites

| Port | État final en lecture seule |
|---|---|
| MAIN3000 | En écoute, PID7336, identique au relevé avant Chrome |
| TEST3001 | En écoute, PID5860, identique |
| Historique5173 | En écoute, PID18360, identique |
| 3102/5174 | Aucun listener ; libération également vérifiée dans les finally Chrome |

Recherche filtrée des processus Node Vitest/Playwright/lanceurs isolés et officer-server : aucun résidu détecté. Seuls les processus créés pour le banc ont été fermés. Aucun accès PostgreSQL partagé ou aux parties/sauvegardes MAIN/TEST, aucune commande sur ces instances, aucun redémarrage historique. Imports pg interdits dans les tests concernés, variables PostgreSQL exclues des enfants navigateur ; les tests SQL de la suite utilisent leurs doubles isolés, pas une base réelle.

Aucune migration, installation de dépendance, modification de catalogue, de règles LOCKED, de scheduler ou de coordination multiprocessus. Aucun nettoyage de sauvegarde historique ou secret publié.

Limites résiduelles : cahier V1 original non localisé ; champs historiques inconnus non réparés ; récupération non durable après fermeture de page ; pas de certification PostgreSQL multiprocessus ni de partie complète navigateur. Aucun risque bloquant nouveau identifié dans les scénarios exécutés.

## 12. Dernière commande et arrêt

La dernière commande initialement inaccessible reste **SABOTEUR_MILITARY**. Proposition 141.S, après validation : préflight de restitution personnelle du sabotage militaire, persistance de la décision et visibilité autorisée, sans déduire l'historique des marqueurs adverses ni changer le refus d'éligibilité par hypothèse. Aucune implémentation de ce pouvoir engagée.

**STOP après 141.R. Rapport présenté pour validation ; 141.S non engagée.**
