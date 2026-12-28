# 141.P — Attaque renforcée du Soldat

Mise à jour du **6 novembre2026**, après141P-R1 et reprise autorisée des vérifications. **Implémentation et vérifications terminées, présentées pour validation utilisateur.** 141.Q non engagée.

## 1. Bilan exécuté

Le Soldat peut choisir son attaque renforcée depuis le panneau militaire existant, confirmer, recevoir un refus/succès authoritative et retrouver sa décision après reconnexion. Une seule intention militaire, une charge par partie, coût normal1énergie. Aucun calcul de combat dans React.

Le canal gameVersion identifié avant141P-R1 est corrigé **dans le moteur**, sans masque de projection. Le test rouge initial est conservé et passe. Les comparaisons de traces tiers, contenu/nombre/séquence de messages et métadonnées d'ACK passent aussi sur WebSocket réel.

| Vérification effectivement exécutée dans cette reprise | Résultat |
|---|---|
|Test rouge initial de confidentialité, exécuté en premier|**1/1 réussi** ; les37 autres cas du fichier non sélectionnés uniquement par le filtre de cette commande|
|Ciblage Soldat/client/militaire/réseau complet|**110/110**,4 fichiers|
|Suite complète Vitest|**1 158/1 158**,65 fichiers, aucun échec,21,35s|
|TypeScript `pnpm.cmd exec tsc --noEmit`|Réussi, aucune émission|
|WebSocket réel, fichier official-market-network.test.ts|**20/20**,dont deux scénarios Soldat|
|Chrome desktop/mobile : Soldat et militaire ordinaire|**4/4**,1,4minute|

Les comptes ci-dessus sont des exécutions nouvelles, pas les résultats antérieurs au correctif. Aucun test rouge restant dans cette passe ; aucun test supprimé, désactivé, affaibli ou transformé en échec attendu.

## 2. Sources et contrat exact

Sources : rapport141.O, audit141.M, plan141.C, rapport141.N, décisions LOCKED dont141P-R1, M2.4/M2.8/M2.8.1/M2.13, M3.1/M3.4, Game Core/protocole/service/transport/persistance, React et tests existants. Le cahier V1 autonome demeure non localisé : son original absent n'est pas présenté comme relu. Les contrats retrouvés et décisions postérieures établissent le pouvoir, sans contradiction de gameplay identifiée.

| Sujet | Contrat existant conservé |
|---|---|
|Commande|`SOLDIER_BOOSTED_ATTACK {targetPlayerId}`, déjà présente dans ClientCommand, Zod et dispatch serveur. Pas de nouveau type d'action militaire.|
|Rôle/phase|SOLDIER, MILITARY_PROGRAMMING.|
|Éligibilité|Charge positive, action non verrouillée, cible valide et énergie disponible après engagements. Le wrapper contrôle rôle/charge puis réutilise `programMilitaryAction(...,"ATTACK",target)`.|
|Cible|Autre joueur existant ; pas soi-même. Aucun filtre d'armée/allié ou de présence ajouté.|
|Coût|ATTACK normal :1énergie engagée au verrou, débitée à révélation. Aucun supplément.|
|Charge|Une utilisation par partie, consommée à programmation acceptée ; pas réinitialisée en nouvelle manche.|
|Force|+2 temporaire sur cette attaque, en plus du passif Soldat+1. Le résultat est calculé serveur.|
|Autres actions|Même verrou militaire : une action ordinaire déjà verrouillée interdit le boost et réciproquement.|
|Interactions|Défense+2, Diplomate−2 et sabotage de pile−2 restent applicables selon le moteur. Intervention du Stratège possible après révélation, contrefactuel incluant le boost ; pas de remboursement de charge/énergie.|
|Refus|ROLE_NOT_ALLOWED, NO_CHARGES et gardes militaires : INVALID_PHASE, ACTION_ALREADY_LOCKED, TARGET_REQUIRED, INVALID_TARGET, PLAYER_NOT_IN_GAME, INSUFFICIENT_ENERGY ; conflits de version/CAS et transport inchangés.|
|Timeout|EXERCISE pour le non-programmé ; pas de boost automatique. Une action verrouillée n'est pas rejouée.|
|Restauration|Action, charge et flag persistent. BeginRound efface seulement le flag de manche et le verrou temporaire, pas la charge consommée.|

**Score distinct :** +3PM si au moins deux victoires et au plus une défaite, nuls neutres. Le boost n'attribue pas lui-même de PM et ne modifie pas ce prédicat.

## 3. Cause racine, commits et correction141P-R1

### Avant correction : preuve conservée

Dans la reproduction fictive, les deux branches partaient du même état et programmaient une ATTACK contre la même cible. Le tiers player-3 recevait une vue identique sauf :

```text
ATTACK normale          : gameVersion40
SOLDIER_BOOSTED_ATTACK  : gameVersion41
```

Le test `keeps the complete observer view indistinguishable for ordinary and boosted secret ATTACK` échouait réellement. La suite précédente comptait1 153 réussites/1 échec sur1 154. Il ne s'agissait pas d'une fuite créée par les nouveaux champs privés, mais d'un canal préexistant dans la version publique. Le préflight initial n'avait pas isolé cette métadonnée ; le STOP puis141P-R1 ont explicitement encadré sa correction.

### Pourquoi deux incréments

1. `programMilitaryAction` appelle `replacePlayer`, qui utilise `bump` pour créer un candidat version+1 avec l'action et l'énergie engagée.
2. L'ancien wrapper `programSoldierBoostedAttack` appelait ensuite **un second bump** pour ajouter la consommation de charge et le flag de renforcement.

Ces fonctions sont pures : aucun IO, append, acquittement, publication ou commit entre les deux opérations. `bump` construit seulement un objet avec version+1. Ce second incrément n'était donc **pas une frontière de commit nécessaire**.

Le service prépare commande, orchestration et échéance, ajoute le commandId dans processedCommands, puis appelle **un CAS unique** contre la version source. La diffusion intervient après le commit seulement. Le second bump ne représentait aucun événement public ou snapshot intermédiaire.

### Correction appliquée

Le wrapper conserve le résultat versionné de `programMilitaryAction` et ajoute charge/flag par une mise à jour immuable de players **sans bump supplémentaire**. Toutes les mutations restent dans le même candidat authoritative et le même CAS.

Aucun masque de gameVersion dans React ou GameView. Aucun changement de Force, coût, charge, score, éligibilité, phase ou résultat de combat. La neuvième programmation conserve les incréments liés aux transitions de phase ; ces incréments sont désormais les mêmes dans les deux variantes. Il ne s'agit pas d'imposer globalement une version par commande.

### Après correction : preuves nouvelles

- Le test rouge initial, inchangé, passe : les deux projections complètes du tiers sont égales, gameVersion inclus (40 dans la reproduction).
- Tests service avec première puis neuvième programmation : mêmes traces tiers, version finale, phase, refus propre du tiers, RESYNC après restauration et ledger ; un seul CAS de commande.
- WebSocket comparatif de deux parties fictives équivalentes : mêmes contenus, séquences et nombres de messages reçus par la cible, un tiers et un autre Soldat ; même version après acceptation, rejeu et reconnexion.
- Seul gameId est normalisé pour comparer ces deux parties de test distinctes. Aucune neutralisation de gameVersion, charges tierces ou contenu observable.
- L'ACK du programmeur conserve légitimement sa charge/son choix privé, différents selon l'action. Ses métadonnées publiques sont comparées ; les projections privées du Soldat ne sont pas exigées identiques aux vues adverses.

## 4. CAS, idempotence, snapshots et journal

Le CAS reste fondé sur la version source, et enregistre action, charge, flag, phases automatiques et ID accepté ensemble. Une commande concurrente normale/renforcée a un seul gagnant. Un candidat perdant ne publie ni ne sauvegarde de mutation partielle.

Le replay d'un ID déjà accepté est traité avant le contrôle de version. Il retourne duplicate sans nouveau CAS de commande, débit, effet ou publication. La récupération conserve exactement commandId, version et payload originaux.

Les snapshots historiques déjà acceptés avec l'ancien saut de version ne sont ni renumérotés ni réinterprétés. Un test enregistre un état accepté portant cet ancien incrément puis rejoue l'ID : même snapshot/version, aucun CAS. Les quatre versions de règles couverture/désinformation/Général restent inchangées.

**Journal effectif du chemin testé :** processedCommands est atomique avec le snapshot ; un seul enregistrement de l'ID accepté est vérifié. Aucun événement intermédiaire n'existait entre les deux bump et aucun événement public supplémentaire n'a été supprimé.

**Limite préexistante distincte :** PostgresAuditLog est une classe séparée dans persistence.ts, non appelée dans le traitement des commandes examiné. Aucun nouveau couplage transactionnel snapshot/journal SQL durable n'est revendiqué. Aucun append n'a été retiré et aucun nouveau système de persistance ajouté. PostgreSQL n'a pas été consulté ; son adaptateur a seulement été lu et les tests SQL existants sont simulés.

## 5. Projection et compatibilité historique

Champ optionnel de OwnPrivateView, uniquement pour son destinataire SOLDIER :

```ts
soldierAttack?: {
  chargesRemaining: number | null;
  boostUsedThisRound: boolean | null;
  canProgram: boolean;
};
```

Source : `private.role.soldierAttackBoostCharges` et `soldierBoostUsedThisRound`. canProgram indique phase militaire, action non verrouillée, charge connue positive et usage de manche connu faux. Le moteur reste le validateur définitif ; aucune Force adverse ou prédiction de combat ajoutée.

Données historiques absentes → null et indisponibilité, pas de nouvelle charge inventée ni faux flag inutilisé. Ancienne projection sans champ prise en charge par l'UI. La sérialisation/restauration conserve les faits connus. Pas d'historique de combats ou d'actions reconstitué.

Les autres Soldats voient leurs propres compteurs, pas ceux de l'attaquant. Aucun champ ajouté dans PublicPlayerView, aucune migration ou modification de GameState nécessaire.

## 6. React et robustesse réseau

MilitaryPanel conserve les **sept actions ordinaires**. Pour un Soldat éligible choisissant ATTACK, une case explicite propose son renforcement. La confirmation rappelle+2, une charge et aucun coût énergétique supplémentaire. Aucun actionType fictif ajouté : l'envoi utilise la commande spéciale déjà existante.

La charge et le résumé verrouillé viennent de GameView. Un état inconnu est explicite, y compris si une ancienne vue est verrouillée mais sans détail d'action. Le score du Soldat et le résultat du combat ne sont pas recalculés localement.

Même MilitaryCommandGuard pour ordinaire/renforcé, même submitCommand/CommandRecovery : verrou synchrone, pending, refus réel puis nouvelle confirmation, resynchronisation et récupération explicite. Après ACK perdu : même enveloppe, duplicate et aucune nouvelle intention. Après rechargement complet : décision authoritative restaurée, formulaire non réactivé.

Le contexte de brouillon est lié à partie/manche/joueur. Le pending commun est libéré au règlement de la commande. Styles militaires/confirmations existants réutilisés sans changement de DA ou CSS.

## 7. Matrice de confidentialité et traces

| Destinataire | Informations autorisées et preuve |
|---|---|
|Soldat programmeur|Sa charge, son usage et son action/cible. L'ACK et la vue propre peuvent distinguer son choix ; restauration testée.|
|Cible non Soldat|Aucun champ soldierAttack ni action privée de l'attaquant dans players. Vue complète et traces équivalentes entre les deux variantes avant révélation.|
|Tiers non Soldat|Même absence d'information adverse, version et messages comparés intégralement.|
|Autre Soldat|Sa propre charge1/usagefalse, indépendants du boost de l'attaquant ; aucune consommation adverse exposée.|
|Appelant reconnecté/restauré|Charge0 et usagetrue après boost, ID accepté rejouable sans mutation supplémentaire.|

Traces réseau comparées :

- Une acceptation produit exactement **un GAME_VIEW par tiers**. Une sonde privée refusée sert ensuite de barrière de lecture : elle reçoit son seul COMMAND_RESULT propre.
- Le replay ne produit aucun GAME_VIEW supplémentaire ; seuls le reçu privé du demandeur et les reçus des sondes sont attendus.
- Remplacement/reconnexion puis restauration : même contenu et même séquence côté tiers, aucune différence de nombre de publications selon la variante.
- Les ACK de refus des tiers incluent la même vue propre et la même version. Aucune charge/coût privé de l'attaquant n'y apparaît.
- Le ledger contient une seule fois l'ID accepté. Aucun nouvel historique ou événement visible révélateur n'est projeté.

Les tests de socket révoqué/ACK tardif existants restent verts dans la suite. La comparaison porte sur les messages sémantiques et leur ordre/nombre ; elle n'est pas une analyse statistique de timings CPU ou réseau à la microseconde.

## 8. Vérifications métier et techniques

**55 nouveaux tests Vitest depuis141.O :**38 serveur/projection/métier,15 client/gardes et2 scénarios réseau. Les mêmes tests militaires précédents restent conservés. Les quatre cas supplémentaires de141P-R1 complètent, sans remplacer, la reproduction initiale.

Couverture vérifiée :

- Phase/rôle/cibles/charge/énergie disponible et engagements insuffisants ; refus sans mutation.
- Une charge,1énergie engagée, débit unique à révélation ; verrou partagé avec les actions ordinaires.
- Passif+1 et supplément exact+2 contre défense active/inactive ; Diplomate−2 et pile réellement sabotée−2 préservés ; annulation Stratège sans remboursement, contrefactuel inchangé.
- Timeout EXERCISE sans boost ; action déjà verrouillée non rejouée ; reset du seul flag temporaire et charge conservée.
- CAS concurrent, candidat perdant sans sauvegarde/publication partielle, replay, ACK perdu, restauration et versions historiques.
- Score final via soumissions Vérité et calcul réels :2victoires/1défaite→3PM,1/0→0,2/2→0,3/0→3, avec et sans usage du boost.
- Charges propres/unknown historique, absence de champs adverses ; vues complètes, versions, ACK et séquences réseau équivalents.

Commandes exécutées dans cette reprise, après autorisations d'outil :

```text
pnpm.cmd exec vitest run apps/server/src/soldier141.test.ts -t 'complete observer view'
pnpm.cmd exec vitest run apps/server/src/soldier141.test.ts apps/client/src/soldier.test.tsx apps/client/src/military.test.tsx apps/server/src/official-market-network.test.ts
pnpm.cmd exec vitest run
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/soldier.browser.mjs tests/browser/military.browser.mjs --output artifacts/step141P/results
```

Le premier lancement sandbox a rencontré un accès refusé au verrou de cache pnpm hors workspace. L'exécution nécessitant approbation a ensuite été autorisée par outil ; aucun refus n'a été contourné. L'ancien refus «rejected by user» appartenait à la reprise précédente et n'est pas un résultat de test.

Un échec d'affichage historique incomplet avait également été corrigé avant141P-R1 : le message de renforcement inconnu reste maintenant visible même sans détail d'action. Son test est conservé et passe. Aucun échec nouveau dans les passes finales de cette reprise.

## 9. Chrome, WebSocket réel et captures

WebSocket : banc mémoire3102, neuf sessions fictives, cible invalide réellement transmise/refusée, boost accepté, ACK ignoré au gestionnaire client puis fermeture/reconnexion/rejeu, action ordinaire répétée refusée. Les huit autres acteurs envoient EXERCISE sur réseau : révélation et débit1 unique. Snapshot restauré sous identifiant fictif distinct, même ID accepté repris sans deuxième effet.

Chrome : vrai React5174 → WebSocket3102 → service/moteur → projection → React, sans réponse acceptée injectée. Le serveur de fixture existant crée une distribution légale (six spéciaux uniques et trois Soldats), le catalogue officiel étant explicitement activé pour ce banc uniquement.

Les bots réseau préparent missions, préparation et Marché ; ils ne comptent pas comme neuf utilisateurs React. Le scénario Soldat pilote trois pages : programmeur, cible non Soldat et autre Soldat. Choix ATTACK/case renforcée, récapitulatif, conflit de version réellement provoqué par une commande concurrente, nouvelle confirmation, double clic, perte de l'ACK accepté au transport, reconnexion et récupération originale. Trois enveloppes constatées : refusée, acceptée, retransmission identique ; duplicate vérifié. Rechargement complet puis nouvelle connexion : charge0/boost/restauration du verrou.

La cible ne reçoit pas de champ soldierAttack ; l'autre Soldat conserve son propre état1/false. Leurs own avant/après restent identiques. Zéro erreur JavaScript et absence de débordement horizontal testée sur les trois pages. La non-régression Chrome joue séparément les sept actions militaires ordinaires.

**Quatre parcours réussis :** Soldat et militaire ordinaire, chacun en desktop1440×900 et mobile émulé390×844. Pas de téléphone physique ni de partie entière neuf manches dans Chrome revendiqués ; les combats/score sont vérifiés par les tests métier, pas par un journal de combat fictif dans React.

Six captures Soldat sous `artifacts/step141P/{desktop,mobile}/` :01-confirmation.png,02-refused.png,03-reconnected.png. [Confirmation mobile](../../artifacts/step141P/mobile/01-confirmation.png) et [restauration desktop](../../artifacts/step141P/desktop/03-reconnected.png) ont été inspectées : textes/boutons lisibles, présentation sombre conservée, pas de débordement majeur. Résultats Playwright : `artifacts/step141P/results/`. La non-régression militaire actualise ses captures sous artifacts/step141B.

## 10. Fichiers créés/modifiés sur l'ensemble de141.P

Créés :

- `apps/server/src/soldier141.fixture.ts` : neuf joueurs fictifs, parcours vers phase militaire.
- `apps/server/src/soldier141.test.ts` :38 tests, reproduction initiale conservée et traces R1.
- `apps/client/src/soldier.test.tsx` :15 tests.
- `tests/browser/soldier.browser.mjs` : parcours Chrome Soldat.
- `docs/ux/ATTAQUE-RENFORCEE-SOLDAT-141P.md` : présent rapport.

Modifiés :

- `packages/protocol/src/index.ts` : champ propre optionnel soldierAttack.
- `packages/game-core/src/index.ts` : projection privée et correction technique autorisée du bump redondant ; règles métier inchangées.
- `apps/client/src/MilitaryPanel.tsx` : case renforcée, confirmation et résumé privé.
- `apps/client/src/military.ts` : commande existante et garde partagée.
- `apps/client/src/main.tsx` : envoi récupérable/règlement du boost.
- `apps/server/src/official-market-network.test.ts` : deux scénarios Soldat, dont comparaison complète des traces.
- `docs/decisions/DECISION-LOG.md` : enregistrement de141P-R1.

Aucun scheduler, schéma de snapshot, catalogue, dépendance ou autre pouvoir modifié. Dans la présente reprise du6novembre, les modifications sont celles du rapport et des artefacts de vérification ; le correctif et les tests R1 avaient été préparés avant l'autorisation de reprendre les exécutions.

## 11. Isolation, risques résiduels et suite

Contrôle final en lecture seule :

| Instance/port | État observé |
|---|---|
|MAIN3000|En écoute,PID7336, même valeur que les contrôles précédents|
|TEST3001|En écoute,PID5860, même valeur|
|Client historique5173|En écoute,PID18360, même valeur|
|3102/5174|Aucun listener après arrêt du banc|

Aucun processus Node résiduel de lanceur isolé, Vitest ou Playwright retrouvé par recherche filtrée. Seuls les enfants créés pour les tests ont été fermés. Aucun accès PostgreSQL partagé, consultation/modification des parties existantes, commande sur MAIN/TEST, redémarrage historique, migration, installation, changement de scheduler ou coordination multiprocessus.

Les destinations navigateur sont limitées à127.0.0.1:3102/5174 ; variables PostgreSQL et instances historiques exclues des enfants. Aucun jeton, URL de session ou snapshot complet publié dans le rapport.

Limites : CommandRecovery conserve l'enveloppe seulement en mémoire de page ; le rechargement restaure la décision serveur, pas une file durable. Anciennes données absentes non réparées. Pas de certification PostgreSQL réel/multiprocessus ou de campagne complète neuf navigateurs/neuf manches. Le journal SQL durable séparé et les risques historiques déjà documentés restent hors lot.

Trois commandes initialement absentes restent inaccessibles dans React : **SPY_CLANDESTINE_INTEL, SABOTEUR_MILITARY, INTEL_OFFICER_REPLACE_MISSION**. Le contre-renseignement Espion partiel et les autres lacunes de l'audit global ne sont pas déclarés terminés.

Proposition141.Q après validation explicite : lot réduit du renseignement clandestin Espion, précédé du préflight des charges, cible/type et cibles déjà utilisées dans une projection propre, sans provenance de falsification ni résultat inventé. Ne pas ajouter automatiquement les autres pouvoirs.

**STOP après141.P et ses vérifications. Validation utilisateur attendue ;141.Q non engagée.**
