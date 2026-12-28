# 141.I.1 — Couverture personnelle générée par le serveur

Date : 04/11/2026. **Implémentation terminée, soumise à validation.** Arrêt avant 141.J. [141.I.2](CADRAGE-DESINFORMATION-ADVERSE-141I2.md) reste un audit adverse.

## 1. Préflight et caractérisation historique

Sources confrontées : demande 141.I et §7 corrigé, décisions LOCKED, contrats M2.6.1/M2.8.1 et M3, rapports 141.E/F/G/H, moteur, protocole, service, projections, React, snapshots et tests. Priorité : décision utilisateur explicite, décisions LOCKED applicables, contrats, puis rapports. Le cahier V1 autonome n'avait pas été retrouvé dans 141.H ; son contenu n'est pas reconstitué.

Le STOP initial concernait l'exigence erronée de prouver un oracle sur la couverture personnelle. La correction utilisateur du §7 lève ce blocage. **Aucun oracle personnel n'est présumé.** Les précédentes conclusions de STOP de ce rapport sont remplacées.

| Point vérifié | Avant | Après |
|---|---|---|
| Couverture personnelle | DOUBLE_AGENT_COVER : type et valeur manuelle, soi-même | Nouveau contrat : type seul |
| Désinformation adverse | DOUBLE_AGENT_DISINFORMATION : cible, type et valeur manuelle | Inchangée ; oracle adverse ouvert |
| Version | Champ rulesetVersion déjà persisté | Deux versions explicites, aucune conversion |
| Charges personnelles | Deux/partie, une programmation/manche, débit à activation | Inchangées |
| Déclenchement | Premier Intel correspondant non bloqué | Inchangé |
| Valeur propre projetée | Choix manuel visible au propriétaire | Nouvelle politique : null |

Les deux fonctions, commandes et champs de programmation sont distincts. Le découplage est effectif sans modifier doubleAgentPrepareDisinformation, les résolutions ou les prix.

**Avant toute modification de production : trois tests de caractérisation exécutés, 3/3 réussis.** Ils vérifient les choix manuels ARMÉE/NAVAL et RÔLE/SPY, charge 2 → 1, verrou, projection personnelle, reconnexion, JSON/restauration, rejeu sans second débit. La propre vérité AIR/DOUBLE_AGENT est refusée sans mutation ; le joueur connaît déjà cette vérité, ce n'est pas une preuve d'oracle adverse.

## 2. Versions et contrat compatible

| Version persistée | Contrat personnel | Projection |
|---|---|---|
| ANT_MVP_1 | {intelType,value} | policy MANUAL, valeur historique visible au propriétaire |
| ANT_MVP_1_SERVER_COVER | {intelType} | policy SERVER_GENERATED, value null |

RULESET_VERSION conserve son identifiant historique. PERSONAL_COVER_RULESET_VERSION nomme la nouvelle politique et devient la valeur par défaut de createGame ; RulesetVersion accepte les deux. Le paramètre de création explicite permet les fixtures historiques. Les lanceurs existants créant une nouvelle partie utilisent la nouvelle valeur par défaut.

La version ne peut pas être changée par commande. Les transitions la recopient. La branche existante de restoreOrCreateLocalTestGame restitue le snapshot sans conversion, nouveau seed ou tirage ; un test de cette véritable branche conserve version, valeur et commandId historiques. Aucun nouveau champ de snapshot ou schéma SQL requis.

Extension additive : own.preparation.doubleAgentCover.policy optionnelle. Une ancienne projection sans policy conserve l'interface manuelle. Le schéma réseau accepte les deux payloads mais refuse les paramètres supplémentaires, notamment une cible, et les domaines incorrects. Le moteur applique le contrat de la version : une valeur fournie à une nouvelle partie est refusée par COVER_CONTRACT_MISMATCH ; elle n'est jamais silencieusement ignorée. L'ancien contrat exige toujours une valeur valide et fausse. Une activation sur version inconnue est refusée.

Aucune réinterprétation des commandes acceptées historiques. Un ancien client peut encore présenter son formulaire manuel sur une nouvelle partie : son envoi est explicitement refusé ; utiliser le client actualisé pour la nouvelle politique. La désinformation adverse reste historique dans les deux versions.

## 3. Génération, atomicité et idempotence

generateFalseIdentity utilise les trois ARMIES et les neuf rôles canoniques, sans UNIVERSAL. La vérité est exclue ; un tirage uniforme u dans [0,1[ sélectionne floor(u × N) parmi deux armées ou huit rôles. NaN, Infinity et les valeurs hors intervalle sont refusés avant mutation.

Source réutilisée : générateur injectable du service authoritative, DeadlineRuntime.random. Pas de second système de hasard. Le moteur nécessite une source explicite pour le nouveau contrat ; aucun Math.random implicite dans cette fonction pure.

La valeur utilise coverValue interne existant. Elle est sauvegardée avec charge, verrou et commandId dans le même candidat CAS. Admission phase/ready/rôle/charges/usage avant tirage. Déduplication avant application. Deux traitements simultanés du même ID dans une instance partagent un échantillon temporaire, libéré en finally. Des IDs différents concurrents ne peuvent commettre deux couvertures au même état. CAS perdant : aucun débit, marqueur ou ID persistant.

Limites précises : le cache d'entropie n'est pas une coordination multiprocessus. Une intention jamais acceptée n'a pas de tirage persistant ; une nouvelle tentative refusée/non commise peut recréer un candidat. Aucun nouveau tirage après rejeu d'un ID accepté, reconnexion ou restauration. Le ledger existant conserve les IDs acceptés, sans prétendre vérifier l'égalité des payloads.

## 4. Résolution et confidentialité

JAMMER puis protection Espion restent prioritaires. Premier Intel ARMY/ROLE correspondant non bloqué : valeur sauvegardée utilisée et coverConsumed à true ; le suivant utilise la chaîne normale. FORCE, mauvais type et tentative bloquée ne consomment pas la couverture. Les renseignements clandestins suivent la même résolution.

Le timeout de préparation passe la décision sans effacer une couverture enregistrée. Sans Intel, aucun remboursement. beginRound nettoie les paramètres temporaires en conservant charges restantes et version.

La nouvelle valeur est masquée au programmeur avant/après consommation dans ACK, broadcast, resynchronisation et restauration. Les adversaires ne reçoivent pas sa couverture. Le champ consumed existant reste visible au propriétaire conformément à R5. Les tentatives internes conservent valeur/provenance ; le carnet du destinataire contient une réponse ordinaire sans provenance de falsification.

Il n'existe pas d'événement autonome de couverture renvoyé au client ni de journal event sourcing complet. Aucun nouvel événement, historique de fausse valeur ou log de snapshot ajouté. Les tests vérifient les champs et messages, pas une absence naïve de mots tels que NAVAL, qui peuvent apparaître légitimement ailleurs dans GameView.

## 5. React et récupération

CoverPanel réutilise styles et confirmations existants. Nouvelle politique : type Armée/Rôle uniquement, explication du secret, charges authoritative, confirmation irréversible, pending et résultat authoritative. Politique historique : choix manuel et récapitulatif de valeur conservés. Panneau privé à DOUBLE_AGENT ; activation uniquement en PREPARATION avant ready.

coverCommand vérifie le contexte UI sans simuler le moteur. main réutilise submitCommand, CommandRecovery et sendRecoverableCommand : pending global, verrou synchrone contre double clic, enveloppe conservée, récupération explicite avec même ID/version/payload. Aucun succès déduit des charges. Refus lisibles sans valeur générée.

Le composant est réinitialisé par partie/joueur/manche ; la programmation affichée vient de GameView. L'enveloppe incertaine reste en mémoire comme dans le mécanisme existant : un rechargement complet restaure l'état authoritative mais ne conserve pas cette enveloppe. Aucun nouveau stockage de jeton.

## 6. Tests et résultats vérifiés

| Vérification | Résultat |
|---|---|
| Historique avant correction | 3/3 |
| Première sélection moteur/service/historique | 213/213 |
| Ciblés React/couverture/fichier réseau intermédiaires | 37/37 |
| Suite complète Vitest, 55 fichiers | **952/952, aucun échec** |
| Dernier ciblé couverture/React/oracle adverse | **37/37 : 29 + 6 + 2** |
| TypeScript --noEmit | **Réussi, aucune émission** |
| Chrome local Playwright | **4/4 : ARMY/ROLE × desktop/mobile** |

Commandes : pnpm exec vitest run --maxWorkers 2 ; pnpm exec tsc --noEmit ; pnpm exec playwright test tests/browser/cover.browser.mjs --output artifacts/step141I1/results.

**36 nouveaux tests Vitest** : 29 couverture dont trois historiques, six client, un scénario réseau. Les tests historiques de couverture ont seulement reçu une version explicite de fixture ; leurs assertions sont conservées. Aucun test supprimé, désactivé ou affaibli.

Distribution : toutes les vérités canoniques, points centraux de sous-intervalles de même largeur, exactement 100 tirages par candidat, aucune vérité générée. Les neuf vérités de rôle sont testées sur le sélecteur pur ; l'activation reste réservée à DOUBLE_AGENT. Ce n'est pas une certification cryptographique du RNG système.

Autres tests : refus sans mutation/tirage, domaines/payloads, versions, charges, même ID/différents IDs concurrents, CAS refusé, sauvegarde/restauration, reconnexion, Intel ordinaire/clandestin, livraison sans provenance, blocages, absence d'Intel, timeout et changement de manche.

Le véritable WebSocket restaure un état fictif, refuse un contrat manuel sur nouvelle partie, programme sans valeur, ignore un ACK côté client, reconnecte, rejoue puis restaure sous un autre identifiant fictif. Valeur masquée et charge unique. Les scénarios historiques 141.F restent exécutés.

Chrome : React → WebSocket → service → moteur → projection → React. Une commande concurrente d'un autre joueur provoque réellement le refus de version. L'ACK accepté est perdu au transport ; resynchronisation et récupération produisent un duplicate. Double clic réel : une seule intention engagée. Aucun résultat de commande fabriqué dans React.

Échecs intermédiaires corrigés : assertion du nouveau test utilisant un compteur de timer inexistant, remplacée par clock.tasks.size ; annotations/narrowing TypeScript des nouveaux tests. Aucun défaut de règle découvert ni échec masqué.

## 7. Captures

Douze captures limitées au panneau, sans connexion ni jeton :
artifacts/step141I1/{desktop,mobile}/{ARMY,ROLE}/ : 01-confirmation.png, 02-refused.png, 03-reconnected.png.

- [Confirmation desktop Rôle](../../artifacts/step141I1/desktop/ROLE/01-confirmation.png).
- [Reconnexion mobile Armée](../../artifacts/step141I1/mobile/ARMY/03-reconnected.png).

Vues 1440×900 et 390×844. Absence de débordement horizontal majeur testée ; deux captures représentatives inspectées. Aucun changement de DA/CSS nécessaire. Aucun parcours complet de neuf manches dans Chrome revendiqué.

## 8. Fichiers créés/modifiés

Production :

- packages/game-data/src/index.ts : constante/union de versions, catalogue inchangé.
- packages/game-core/src/index.ts : création versionnée, génération, admission et projection personnelle.
- packages/protocol/src/index.ts : policy optionnelle et payload sans valeur compatible.
- apps/server/src/transport.ts : formes strictes du payload personnel.
- apps/server/src/index.ts : injection et partage temporaire du tirage ; ledger/CAS réutilisés.
- apps/client/src/CoverPanel.tsx et cover.ts : nouveaux composant/helper.
- apps/client/src/main.tsx : intégration/récupération, retrait du formulaire inline historique.

Tests/fixtures :

- apps/server/src/cover141.test.ts ; apps/client/src/cover.test.tsx ; tests/browser/cover.browser.mjs : créés.
- apps/server/src/official-market-network.test.ts : scénario ajouté.
- apps/server/src/domains141.fixture.ts ; automatic-phases.test.ts ; command-idempotence.test.ts ; regressions-step104.test.ts ; packages/game-core/src/index.test.ts : fixtures manuelles explicitement historiques, assertions conservées.

Documents : docs/decisions/DECISION-LOG.md et les deux rapports 141.I. Captures dans le répertoire indiqué. Git n'est pas disponible dans ce terminal ; cette liste recense les interventions du lot, sans prétendre fournir un diff Git du dépôt entier.

## 9. Limites et isolation

**Oracle adverse toujours ouvert**, dans les deux versions ; aucune modification de son admission/refus. Général et 141.J hors lot. Garanties démontrées en mémoire et réseau isolé ; aucune validation PostgreSQL réelle ou propriété multiprocessus revendiquée. Les tests existants d'adaptateur SQL utilisent leur stockage simulé habituel.

Aucun accès PostgreSQL partagé, migration, installation, modification de partie réelle, redémarrage MAIN/TEST ou activation du scheduler historique. Chrome utilise uniquement le banc mémoire 3102/5174. Le scheduler des tests réseau reste celui du banc mémoire déjà autorisé, à horloge contrôlée.

Contrôle avant/après : MAIN 3000 PID **7336**, TEST 3001 PID **5860**, client 5173 PID **18360**, inchangés. **3102/5174 libres.** Aucun processus Node correspondant aux lanceurs isolés, Vitest ou Playwright retrouvé au contrôle final.

**Arrêt après 141.I.1 et cadrage 141.I.2. Validation utilisateur attendue ; aucune étape suivante engagée.**
