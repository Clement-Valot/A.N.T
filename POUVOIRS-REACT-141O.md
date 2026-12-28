# 141.O — Pouvoirs React manquants : premier lot

Date : 4 novembre 2026. Lot limité à **DIPLOMAT_PROTECT**, implémenté et présenté pour validation. 141.P non engagée.

## 1. Bilan

La protection du Diplomate est désormais programmable depuis React en PREPARATION : sélection d'un joueur, confirmation, pending, succès/refus serveur et restauration du choix personnel. La charge et la cible proviennent exclusivement de la projection authoritative. La récupération après ACK perdu utilise l'enveloppe originale et le mécanisme existant.

Résultats exécutés : **1 103 tests Vitest réussis,63 fichiers, aucun échec ; TypeScript sans émission réussi ; deux parcours Chrome desktop/mobile réussis**. Parmi eux,27 nouveaux tests Vitest et deux nouveaux parcours navigateur. Aucun autre pouvoir implémenté, aucun changement de règle, coût, charge ou effet.

## 2. Préflight et sources

Sources confrontées : audit141.M, plan141.C, cadrage141.E, rapport141.L, rapport141.N, journal des décisions, contrats M2.2/M2.4/M2.8/M2.8.1/M2.13, Game Core, protocole, validations WebSocket/service/projections, React, régressions104 et tests militaires/pouvoirs/réseau/Chrome. Le cahier V1 autonome reste non localisé ; son original absent n'est pas présenté comme relu.

Les anciens statuts de141.C/E sur Général et Agent Double sont dépassés par141.L/I/J. Missions et fin de préparation sont fiabilisées depuis141.N. Les cinq commandes réellement absentes identifiées par141.M restent celles inventoriées ci-dessous avant ce lot ; le contre-renseignement Espion, déjà partiellement accessible, n'en est pas une sixième commande absente.

Hiérarchie : décisions LOCKED postérieures applicables, contrats non remplacés, puis code comme constat de comportement. Les rapports ne créent pas de règle. Aucun conflit LOCKED identifié pour le pouvoir retenu. Les opérations sont déjà présentes dans ClientCommand, le schéma Zod de transport et le dispatch authoritative ; aucun nom de commande ou effet déduit d'une simple appellation de rôle.

## 3. Inventaire exact des cinq commandes

### A. SOLDIER_BOOSTED_ATTACK

- **Rôle/phase :** SOLDIER, MILITARY_PROGRAMMING.
- **Paramètre :** `targetPlayerId`, autre joueur existant. `programSoldierBoostedAttack` vérifie rôle/charge puis réutilise `programMilitaryAction(...,"ATTACK",target)` : bonne phase, action non verrouillée, cible obligatoire/non personnelle, énergie disponible après engagements.
- **Économie :** une charge par partie ; coût normal ATTACK1 énergie engagée à programmation, dépensée à révélation ; +2 Force sur cette attaque en plus du passif Soldat. Aucun boost automatique au timeout, EXERCISE inchangé pour non programmé.
- **Refus :** PLAYER_NOT_IN_GAME, ROLE_NOT_ALLOWED, NO_CHARGES ; validations militaires INVALID_PHASE, ACTION_ALREADY_LOCKED, INVALID_TARGET, INSUFFICIENT_ENERGY, etc. Service : DOMAIN_REJECTED ou VERSION_CONFLICT, aucune mutation refusée.
- **Privé nécessaire :** charge restante et indication du boost personnel de manche, associée au verrou militaire restauré. Ces faits sont persistés dans `private.role` mais absents de GameView. L'action ATTACK reçue ne dit pas à elle seule si le boost a été utilisé.
- **React avant/après ce lot :** absente ; MilitaryPanel garde les sept actions normales. Aucun contrôle ajouté ici.
- **Confidentialité :** ne pas révéler forces, véritable armée ou capacités des adversaires pour choisir une cible ; seules options publiques nécessaires. Extension propre à concevoir avant UI.
- **Tests disponibles :** programmation militaire et Force, contrats militaires, régressions existantes ; ancien test typeof de commande insuffisant pour certifier ce parcours. Aucun Chrome du boost trouvé. Restent à couvrir charge/effet/restauration et réseau/UI spécifiques.

### B. DIPLOMAT_PROTECT — retenue

- **Rôle/phase :** DIPLOMAT, PREPARATION avant ready.
- **Paramètre :** `targetPlayerId`, joueur existant. `diplomatProtectPlayer` vérifie phase, joueur appelant/non prêt, cible, rôle et charge. Le contrat ne demande pas un allié ; le moteur n'exclut pas soi-même, testé explicitement. Les joueurs déconnectés restent des cibles existantes, sans restriction ajoutée par React.
- **Économie :** une charge par partie, consommée immédiatement sur commande acceptée ; pas de pièce ou énergie. Toutes les attaques contre cette cible pendant la manche subissent −2 Force. Le PASS conserve le choix ; début de manche suivante efface la cible temporaire mais ne recharge pas la capacité. Timeout de préparation n'active aucune protection nouvelle.
- **Refus :** INVALID_PHASE, PREPARATION_ALREADY_COMPLETED, PLAYER_NOT_IN_GAME, ROLE_NOT_ALLOWED, NO_CHARGES, plus conflits de version/CAS. Aucune condition ne compare une vérité cachée de la cible.
- **Privé nécessaire :** charge et cible propre déjà persistées, disponibilité liée à phase/ready. Extension additive minimale détaillée §5.
- **React avant :** aucune interaction. **Après :** DiplomatPanel, confirmation, état verrouillé/restauré et CommandRecovery.
- **Tests antérieurs :** régressions préparation et comportement combat ; ancien test typeof ne suffit pas. Nouveaux tests métier/projection/service/React/réseau/Chrome du présent lot.

### C. SPY_CLANDESTINE_INTEL

- **Rôle/phase :** SPY, PREPARATION avant ready.
- **Paramètres :** autre joueur existant `targetPlayerId`, `intelType` FORCE/ROLE/ARMY validé par contrat/transport. `spyPlanClandestineIntel` contrôle rôle, charge, pas de plan de manche, pas soi-même et pas de cible déjà utilisée par ce réseau.
- **Économie/limites :** deux charges par partie ; renseignement additionnel gratuit, un par manche, deux cibles distinctes sur la partie. Résolution/livraison via chaîne normale, sans génération automatique au timeout.
- **Refus :** gardes de préparation, ROLE_NOT_ALLOWED, NO_CHARGES, ABILITY_ALREADY_USED_THIS_ROUND, INVALID_TARGET, CLANDESTINE_TARGET_ALREADY_USED et cible inconnue ; conflits de version/CAS.
- **Privé nécessaire :** charges, cible/type programmé, cibles personnelles déjà utilisées ; persistés dans intelRole mais absents de GameView. Le carnet reçu n'est pas un substitut à l'état de programmation.
- **React :** absente, inchangée ici. Le formulaire contre-renseignement existant reste hors lot.
- **Risques :** ne pas exposer une cible, provenance de falsification, résultat bloqué ou valeur générée adverse via historique inventé. Respecter priorités JAMMER/Espion/couverture/désinformation lors de la future validation.
- **Tests :** contrats M2.8.1, résolutions Intel et régressions104 ; pas de parcours Chrome clandestin trouvé. Contrat privé/restauration puis UI à traiter dans un lot distinct.

### D. SABOTEUR_MILITARY

- **Rôle/phase :** SABOTEUR, PREPARATION avant ready.
- **Paramètre :** autre joueur existant `targetPlayerId`. Le **serveur** choisit aléatoirement une pile active non déjà sabotée ; le client ne choisit pas une pile adverse.
- **Économie/limites :** trois jetons initiaux partagés avec sabotages Marché ; au plus un sabotage par manche. Le plafond de deux utilisations Marché ne s'applique pas à cette commande. Marqueur de −2 Force, réparation selon contrat existant, sans changement ici.
- **Refus :** gardes de préparation, ROLE_NOT_ALLOWED, INVALID_TARGET, NO_CHARGES, ABILITY_ALREADY_USED_THIS_ROUND, NO_ELIGIBLE_ACTIVE_CARD ; conflits de version/CAS.
- **Privé nécessaire :** jetons et verrou partagés déjà projetés dans own.marketPowers.saboteur ; restitution personnelle de la programmation/résultat militaire insuffisante. Pas de choix militaire personnel restaurable dédié actuellement.
- **React :** absente, inchangée. Le parcours réparation141.D prépare un sabotage par le moteur, ce qui ne prouve pas une programmation du Saboteur depuis React.
- **Risques :** piles et sabotages adverses, sélection aléatoire interne et refus d'éligibilité ; cadrer la restitution autorisée avant tout affichage supplémentaire. Ne pas fabriquer un historique en parcourant des données adverses côté client.
- **Tests :** sabotage/marqueurs/régressions104, réparation et contrefactuel ; pas de Chrome de programmation militaire du Saboteur trouvé. Future projection/restitution à traiter séparément.

### E. INTEL_OFFICER_REPLACE_MISSION

- **Rôle/phase :** INTEL_OFFICER, PREPARATION avant ready.
- **Paramètres :** `currentMissionId`, `replacementMissionId`. Mission courante propre et non terminée ; remplaçante connue du référentiel serveur, non déjà détenue ; au plus une collective avec l'autre mission.
- **Économie/limites :** une utilisation par partie via replacementUsed ; pas de nouveau coût ajouté. Pas de remplacement automatique au timeout.
- **Refus :** gardes de préparation, ROLE_NOT_ALLOWED, ABILITY_ALREADY_USED, MISSION_NOT_OWNED, MISSION_ALREADY_COMPLETED, UNKNOWN_MISSION, MISSION_ALREADY_OWNED, MAX_ONE_COLLECTIVE_MISSION ; conflits de version/CAS.
- **Privé nécessaire :** sélection/accomplissement/remplacementUsed déjà visibles ; liste de remplaçantes admissibles **absente** de GameView. Ne pas copier une fixture ou reconstruire un catalogue d'options non reçu.
- **React :** absente, inchangée ; les quatre offres initiales sont une autre interaction déjà prise en charge.
- **Tests :** validation/remplacement moteur et régressions104 ; menu authoritative, reconnexion et Chrome dédiés restent à construire.

Toutes ces commandes reçoivent les mêmes garanties de service pour version, CAS et commandId lorsqu'elles sont envoyées correctement. Cela ne remplace pas leurs contrôles React ou leur restitution après reconnexion.

## 4. Sélection et classement

Ce sont des P1 de complétude des rôles : leur absence n'empêche pas mécaniquement PASS/EXERCISE mais empêche une partie fidèle aux capacités attribuées. Aucun nouveau P0 artificiel de progression n'est créé.

| Ordre proposé | Commande | Dépendances, confidentialité, UI et validation |
|---|---|---|
|1, retenue|DIPLOMAT_PROTECT|Source charge/cible directement persistée ; petite projection propre, cible publique, aucune condition de vérité adverse ; un select et un verrou ; effet de combat vérifiable sans changer le moteur.|
|2|SOLDIER_BOOSTED_ATTACK|Importante pour trois Soldats ; projection charge/usage puis intégration distincte avec verrou militaire existant et action ATTACK ; confidentialité propre simple, UI légèrement plus couplée.|
|3|SPY_CLANDESTINE_INTEL|Charges/liste de cibles/programmation privées à restituer ; deux paramètres et chaîne Intel à valider ; lot distinct.|
|4|SABOTEUR_MILITARY|Compteurs déjà présents, mais restitution personnelle insuffisante et risque d'exposer la pile tirée ; cadrage de contrat avant UI.|
|5|INTEL_OFFICER_REPLACE_MISSION|Liste de remplaçantes admissibles manquante ; fournir les options authoritative avant formulaire, sans copie locale du référentiel.|

Seule la protection du Diplomate est implémentée. Les besoins de contrats/restitution des quatre autres ne sont pas résolus par hypothèse. Aucun nouvel arbitrage de gameplay nécessaire pour la protection : source privée, charge, cible, phase, effet et durée sont déjà établis. Les passifs/score du Diplomate ne sont pas modifiés ni réinterprétés.

## 5. Extension contrôlée de GameView

Champ optionnel de `OwnPrivateView` :

```ts
diplomatProtection?: {
  chargesRemaining: number | null;
  targetPlayerId: PlayerId | null;
  canProgram: boolean;
};
```

- Projection **uniquement si le destinataire possède DIPLOMAT** ; aucun champ ajouté à PublicPlayerView, à la cible ou au tiers.
- Charges depuis `private.role.diplomatProtectionCharges`, cible depuis `diplomatProtectedPlayerId`. Pas de copie de private.role entier.
- canProgram : phase PREPARATION, joueur non prêt et charge propre connue positive. C'est une disponibilité de présentation ; le moteur revalide toujours la commande.
- Champ absent sur ancienne projection ; charge absente/non fiable du snapshot → null et canProgram false. Pas de charge par défaut inventée.
- Une cible de manche nulle ne crée pas un historique de protection : l'UI n'annonce pas «jamais utilisé». Après début de nouvelle manche, la charge0 reste0 et la cible expirée n'est pas reconstruite.
- Pas de résultat de combat, nom d'armée, détail de Force, informations de désinformation, identité du protecteur dans une vue adverse ou nouvelle liste de décisions.

Justification : sans ces trois faits propres, le client ne pourrait ni savoir si l'utilisation reste disponible ni restaurer une décision acceptée. L'ajout est optionnel, détaché des contrats de commandes, sans changement de snapshot ni migration. Les quatre rulesetVersion sont conservés ; les politiques de couverture/désinformation/Général restent celles des parties sauvegardées. Aucun changement de version de règles nécessaire pour cette restitution additive de faits déjà possédés par le programmeur.

## 6. React et transport

`DiplomatPanel.tsx` propose tous les joueurs publics, y compris soi et les déconnectés que le moteur autorise. Il n'utilise aucun filtre d'armée/allié secret. Contrôles uniquement DIPLOMAT en PREPARATION ; champ manquant ou capacité indisponible affiche un état explicite plutôt qu'un faux solde.

Parcours : sélection → vérification/récapitulatif → confirmation irréversible → attente → résultat serveur. Une ref locale et la capture synchrone de CommandRecovery empêchent deux intentions. L'UI ne déclare pas le succès sur un clic ou une simple variation de ressource.

`main.tsx` réutilise submitCommand/sendRecoverableCommand et le contexte gameVersion/session existant. Aucune nouvelle couche réseau. Refus de version : vue actualisée et nouvelle confirmation ; ACK incertain : conservation de l'enveloppe sérialisée et reprise explicitement demandée, sans nouvelID. Le règlement libère aussi le pending commun, conformément à la correction141.N.

Après reconnexion/rechargement, la cible et la charge sont issues de GameView. Brouillon/récapitulatif local réinitialisés par partie/manche/joueur ; décision enregistrée affichée sans nouvelle soumission. La conservation de l'enveloppe incertaine reste en mémoire de page : un rechargement complet restaure le serveur, pas une file durable de commandes.

Le style des panneaux/confirmations militaires existants est réutilisé, sans changement CSS ou DA. Aucun calcul de Force ou score authoritative dans React : le texte rappelle la règle, le moteur applique l'effet.

## 7. Confidentialité et refus

| Destinataire | Informations reçues |
|---|---|
|Diplomate|Sa charge, sa cible personnelle de manche, disponibilité ; ACK et vue propres.|
|Joueur protégé|Sa vue habituelle ; **aucun champ diplomatProtection**, notification du protecteur ou programmation adverse.|
|Tiers|Même absence de champ/programme/charge du Diplomate.|
|Diplomate reconnecté/restauré|Même décision persistée, charge0 après succès, aucune nouvelle consommation ni programmation implicite.|

Tests propriétaires/cible/tiers séparés ; comparaison des vues adverses complètes avant/après programmation, à gameVersion neutralisée. En Chrome, les own des cible/tiers restent identiques avant/après et les trames sont inspectées, pas seulement l'absence de panneau.

**Refus sans oracle sur identité adverse :** test de deux mondes initialement indiscernables pour le Diplomate, avec échange des rôles et armées secrets de la cible en conservant la composition. Acceptation, projection propre et refus NO_CHARGES suivant sont identiques. Rôle/phase/charge propres et appartenance d'un identifiant public expliquent les refus ; aucune comparaison à une vérité cachée adverse n'a été ajoutée. Pas de détail secret dans les messages traduits.

Aucun nouvel événement/historique projeté, aucun journal reconstruit. Les ACK utilisent la projection propre du service et les protections de remplacement de socket existantes. Aucun champ de valeur générée de désinformation ou de couverture n'est ajouté/modifié.

Le changement de Force est un effet de gameplay préexistant, pas une promesse d'absence de toute inférence contextuelle sur des résultats connus. Le lot garantit l'absence de divulgation directe par ces nouveaux champs/contrôles ; il ne change pas la politique des résultats de combat.

## 8. Tests exécutés et preuves

| Vérification | Résultat |
|---|---|
|Premier ciblage moteur/projection/React|25/25 avant ajout du test supplémentaire sans oracle|
|Ciblage avec WebSocket réel|43/43, dont18 tests réseau, avant ce dernier ajout|
|Suite finale `pnpm.cmd exec vitest run`|**1 103/1 103**,63 fichiers, aucun échec ;18,80s|
|`pnpm.cmd exec tsc --noEmit` final|Réussi, aucune émission|
|Chrome local Playwright desktop/mobile|**2/2**,50,9s|

**27 nouveaux tests Vitest :**18 dans diplomat141.test.ts,8 dans diplomat.test.tsx et1 scénario WebSocket ajouté. Deux parcours Chrome en plus, hors total Vitest. Aucun test supprimé, désactivé ou affaibli ; aucun échec fonctionnel rencontré dans ces passes141.O.

### Métier/service/projection

- Soi/autre cible, charge unique, pièces/énergie inchangées ; refus mauvais rôle/phase/prêt/cible/charge sans mutation.
- Trois combats comparés avec/sans protection : −2 à chacun des deux attaquants ciblant le joueur protégé, troisième combat inchangé. Le moteur et la formule de prix/Force n'ont pas été corrigés.
- PASS préserve la cible ; nouveau beginRound conserve la charge0 mais efface la cible temporaire.
- Propriétaire/cible/tiers, anciennes versions et champ absent ; sérialisation/restauration sans reconstitution.
- Deux commandes concurrentes : un gagnant ; rejeu accepté duplicate, aucun double effet ; CAS perdant sans sauvegarde ou diffusion de candidat.
- Les tests de préparation/deadlines/pouvoirs, idempotence et reconnexion existants restent verts dans la suite complète.

### WebSocket réel, banc3102

Nouveau scénario dans `official-market-network.test.ts`, dépôt mémoire et fixtures isolées, import PostgreSQL interdit par le test : propriétaire/cible/tiers connectés, ACK ignoré côté client, fermeture/reconnexion, programmation retrouvée, reprise du mêmeID duplicate, nouvelle intention refusée NO_CHARGES sans mutation. Snapshot sérialisé restauré sous un identifiant fictif distinct, nouvelles sessions et reprise du commandId accepté ; charge toujours0. Les vues cible/tiers ne contiennent pas le nouvel état privé.

### Chrome desktop/mobile

`diplomat.browser.mjs` traverse React5174 → WebSocket3102 → service/moteur → projection → React. Neuf joueurs créés/identifiés et missions choisies par **bots réseau** pour préparer le segment ; cela n'est pas présenté comme neuf utilisateurs React ou une partie entière.

La fixture de serveur utilise le vrai banc InMemory, catalogue officiel opt-in et une source d'entropie déterministe de test choisissant une distribution légale comprenant le Diplomate : six spéciaux distincts et trois Soldats. Aucune identité ou ressource fabriquée dans React. Le scheduler de ce parcours ciblé n'est pas activé ; les tests de scheduler existants restent séparés.

Trois pages Chrome : Diplomate, cible et tiers. Cible choisie dans le select, confirmation réelle ; une commande concurrente d'un autre joueur provoque VERSION_CONFLICT après formation de l'enveloppe. Nouvelle confirmation puis double clic ; perte volontaire de l'ACK accepté au transport, reconnexion et récupération originale. Exactement trois enveloppes : refusée, acceptée, retransmission identique. ACK duplicate vérifié et ressources inchangées. Après rechargement complet et nouvelle connexion, charge0 et cible restaurées sans formulaire réactivé.

La route Playwright relaie les vrais messages : aucun résultat accepté injecté. Projections propres cible/tiers inchangées et aucun champ de protection adverse ; zéro erreur JavaScript, absence de débordement horizontal sur les trois pages. Desktop1440×900 et mobile émulé390×844, pas téléphone physique. Pas de campagne neuf manches ni de combat complet piloté en Chrome : l'effet −2 est vérifié par les tests moteur, pas prétendu visible dans un journal absent de GameView.

## 9. Captures

Sous `artifacts/step141O/{desktop,mobile}/` :01-confirmation.png,02-refused.png,03-reconnected.png, soit six captures. Résultats Playwright dans `artifacts/step141O/results/`.

[Confirmation mobile](../../artifacts/step141O/mobile/01-confirmation.png) ; [restauration desktop](../../artifacts/step141O/desktop/03-reconnected.png). Ces deux images ont été inspectées : présentation sombre conservée, texte et boutons lisibles, aucun débordement majeur. Aucune capture de jeton ou URL de session publiée.

## 10. Fichiers créés/modifiés

Créés :

- `apps/client/src/DiplomatPanel.tsx` : formulaire, validation de disponibilité de présentation, messages sûrs.
- `apps/client/src/diplomat.test.tsx` :8 tests client.
- `apps/server/src/diplomat141.fixture.ts` : état technique isolé, composition légale.
- `apps/server/src/diplomat141.test.ts` :18 tests métier/service/projection.
- `tests/browser/diplomat-server.mjs` : lanceur de fixture éphémère mémoire, entropie de test.
- `tests/browser/diplomat.browser.mjs` : scénarios réels desktop/mobile.
- `docs/ux/POUVOIRS-REACT-141O.md` : présent rapport.

Modifiés :

- `packages/protocol/src/index.ts` : seul champ privé optionnel diplomatProtection.
- `packages/game-core/src/index.ts` : whitelist de projection du propriétaire, aucune fonction de règle modifiée.
- `apps/client/src/main.tsx` : intégration du panneau et CommandRecovery existant.
- `apps/server/src/official-market-network.test.ts` : scénario isolé supplémentaire.

Aucun changement du catalogue, des règles, du modèle GameState/snapshot, des durées, du scheduler, des dépendances ou des autres pouvoirs. Aucun ajout de nouvelle décision de gameplay au journal nécessaire.

## 11. Restant et proposition de141.P

Quatre commandes initialement absentes restent **non implémentées dans React** : SOLDIER_BOOSTED_ATTACK, SPY_CLANDESTINE_INTEL, SABOTEUR_MILITARY et INTEL_OFFICER_REPLACE_MISSION. Le contre-renseignement Espion partiel et les autres lacunes de l'audit141.M ne sont pas requalifiés comme terminés.

Proposition141.P : **attaque renforcée du Soldat uniquement**. Préflight du lien entre charge de partie, usage de manche et verrou ATTACK ; projection privée additive minimale sans Force adverse ; intégration ciblée avec programmation militaire existante et CommandRecovery. Critères proposés : cible autre joueur, coût/engagement1énergie, +2 effectivement appliqué une seule fois, refus sans charge/débit, verrou et choix restaurés, ancien état inconnu explicite, CAS/rejeu/ACK perdu, vues adverses et Chrome desktop/mobile. Aucun nouvel ordre de défense ou effet automatique inventé.

Si ce contrat privé pose une ambiguïté à son préflight, arrêter avant modification. Les trois autres commandes restent des lots distincts avec restitution/options authoritative avant UI. **141.P est une proposition, non commencée.**

Risques résiduels : enveloppe incertaine conservée seulement en mémoire de page ; anciennes données manquantes non réparées ; pas de nouvel historique des effets de protection ; comptes rendus détaillés de combat et campagne complète Chrome toujours hors lot. L'oracle historique de désinformation et le déploiement multiprocessus restent les risques déjà documentés, non modifiés ici.

## 12. Isolation et arrêt

Relevés en lecture seule avant la suite finale et après les tests :

| Instance | État final |
|---|---|
|MAIN3000|En écoute,PID7336, inchangé|
|TEST3001|En écoute,PID5860, inchangé|
|Client historique5173|En écoute,PID18360, inchangé|
|Banc3102/5174|Aucun listener après arrêt des enfants de tests|

Le contrôle filtré des processus Node ne retrouve aucun lanceur isolé, diplomat-server, Vitest ou Playwright résiduel. Seuls les enfants créés par les tests ont été fermés ; pas d'arrêt globalNode ni de redémarrage MAIN/TEST.

Aucun accès PostgreSQL partagé ni aux sauvegardes MAIN/TEST, aucune partie réelle créée ou modifiée, aucune migration, activation du scheduler historique ou coordination multiprocessus. Les enfants Chrome excluent les variables PostgreSQL/instances historiques et n'autorisent que les destinations locales3102/5174. Tests SQL existants simulés, pas de connexion réelle.

**STOP après141.O, tests et rapport. Validation explicite attendue avant141.P.**
