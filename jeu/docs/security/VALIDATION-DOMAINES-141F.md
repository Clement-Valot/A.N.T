# Étape 141.F — Validation authoritative des domaines ARMÉE/RÔLE

Date : 04/11/2026. **Lacune reproduite puis corrigée de façon ciblée.** 914 tests Vitest réussis, TypeScript sans émission réussi. Arrêt après 141.F pour validation ; 141.G non engagé.

## 1. Audit et périmètre

Sources : [cadrage 141.E](../ux/CADRAGE-POUVOIRS-141E.md), contrat [M2.6.1](../technical/M2.6.1-intel-role-countermeasures.md), journal LOCKED, domaines de `packages/game-data/src/index.ts`, ClientCommand/GameView, `apps/server/src/transport.ts`, validations moteur et tests existants. Le cahier V1 autonome reste non retrouvé ; aucune règle manquante n'est reconstruite.

L'audit distingue les valeurs d'identité et leur type d'information. Les domaines canoniques restent **AIR/NAVAL/LAND** et les **neuf rôles existants** : SOLDIER et SPECIAL_ROLES. UNIVERSAL est une famille de carte, pas une armée ni un rôle.

| Entrée | État avant correction | Traitement dans ce lot |
|---|---|---|
| DOUBLE_AGENT_COVER | Transport acceptait l'union des deux domaines sans corrélation avec intelType ; branche ROLE moteur ne vérifiait pas l'appartenance aux rôles | Correction transport et moteur |
| DOUBLE_AGENT_DISINFORMATION | Même lacune, avant comparaison avec la vérité adverse | Même correction de domaine uniquement ; règle de fausseté inchangée |
| SUBMIT_ACCUSATION | Schéma réseau distinguait déjà armyId/roleId ; moteur direct vérifiait présence/champs mais pas les domaines | Gardes moteur pour armyId/roleId fournis, avant coût/verrou ; schéma réseau réutilise désormais les enums canoniques |
| SUBMIT_TRUTH | Schéma réseau et validateTruthGuesses vérifiaient déjà armées et rôles | Non modifié ; tests de non-régression ajoutés |
| SPY_CLANDESTINE_INTEL / PROGRAM_MILITARY | Portent un type d'action/renseignement et une cible, pas une valeur de réponse d'identité choisie | Aucun nouveau domaine ou comportement ajouté ; le type clandestin est déjà enum au transport |
| Création/restauration/projection | Identités affectées côté moteur et snapshots historiques ; aucune saisie de réponse d'identité équivalente | Aucune migration, réparation de sauvegarde ou projection supplémentaire |

## 2. Reproductions avant toute correction de production

Les tests `domains141.test.ts` et le scénario réseau 141F ont été créés et exécutés **avant** modification de core/index et transport.

Première commande :

```powershell
pnpm.cmd exec vitest run apps/server/src/domains141.test.ts apps/server/src/official-market-network.test.ts -t 141F --maxWorkers 2
```

Résultat rouge : **39 échecs, 34 réussites** sur le périmètre sélectionné, dont **38 échecs sur les 72 tests de domaine initiaux** et un échec réseau. Les sept autres scénarios du fichier réseau n'étaient pas sélectionnés par `-t`, pas désactivés dans les sources.

Décomposition des 38 échecs de domaine :

- 24 cas de valeurs ROLE invalides acceptées par les deux fonctions moteur.
- 8 cas de type d'information invalide acceptés par la branche implicite « autre que ARMY ».
- 4 cas de domaine croisé acceptés par le schéma transport.
- 2 accusations directes invalides acceptées puis verrouillées.

Le premier échec réseau montrait qu'une valeur de l'autre domaine franchissait le schéma puis atteignait le moteur (`DOMAIN_REJECTED` au lieu de `INVALID_COMMAND`). Le scénario a ensuite été ordonné pour atteindre d'abord la branche ROLE, **toujours avant correction de production** :

```powershell
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts -t 141F --maxWorkers 2
```

Résultat : **un échec**, avec reçu réel `ok:true` pour **DOUBLE_AGENT_COVER, intelType ROLE, value NAVAL**. La commande malformée était donc réellement acceptée sur WebSocket mémoire, et pas seulement compatible avec un type TypeScript. Ce résultat confirme le défaut annoncé dans 141.E ; la condition d'arrêt « défaut non reproductible » ne s'applique pas.

### Cas couverts et distinction des refus

| Classe | Exemples techniques testés | Résultat attendu |
|---|---|---|
| A — Domaine invalide | SPACE, PILOT, UNIVERSAL, chaîne vide, naval en minuscules, NAVAL suivi d'espace, null, nombre, booléen, objet, tableau ; SPY en ARMY, NAVAL en ROLE ; type d'information FORCE/vide/null/numérique pour ces deux pouvoirs | Rejet runtime avant effet ; pas de charge ou ressource débitée |
| B — Bon domaine mais valeur vraie interdite | Propre AIR/DOUBLE_AGENT pour couverture ; LAND/SOLDIER de la cible fictive pour désinformation | Refus de fausseté **existant**, inchangé |
| C — Valeur autorisée | NAVAL comme fausse armée ; SPY comme faux rôle ; toutes les autres valeurs canoniques différentes de la vérité dans les tests exhaustifs de domaine | Acceptation et débit normal d'une charge |

Ces valeurs et identités sont exclusivement des fixtures fictives, jamais des données de partie réelle. Les tests ne normalisent pas silencieusement la casse ou les espaces d'une valeur non autorisée.

## 3. Correction exacte

### Moteur

Dans `packages/game-core/src/index.ts`, des prédicats internes runtime vérifient :

- ARMÉE : chaîne appartenant à ARMIES.
- RÔLE : chaîne égale à SOLDIER_ROLE ou appartenant à SPECIAL_ROLES.
- Réponse d'identité : type strictement ARMY ou ROLE et valeur du domaine correspondant.

Les deux pouvoirs Agent Double exécutent ce contrôle après leurs gardes de contexte existantes et **avant la comparaison à une identité vraie et avant mutation**. Une entrée invalide utilise les messages publics existants `INVALID_COVER_VALUE` ou `INVALID_DISINFORMATION_VALUE`. Les comparaisons et erreurs `COVER_MUST_BE_FALSE` / `DISINFORMATION_MUST_BE_FALSE` sont conservées.

`submitAccusation` contrôle les champs d'identité fournis, en complément des gardes de présence déjà existantes, avant pénalité, fingerprint et verrouillage. Il réutilise `INVALID_ARMY` / `INVALID_ROLE`, déjà employés dans le moteur. Les commandes valides et leur résolution ne changent pas.

Ces gardes protègent aussi les appels directs dont le typage serait contourné par une donnée désérialisée. Elles ne se reposent pas sur un cast TypeScript.

### Transport

Dans `apps/server/src/transport.ts` :

- Les schémas armée/rôle utilisent désormais les listes canoniques de game-data plutôt qu'une seconde liste littérale.
- Les payloads de couverture/désinformation conservent leur forme et leurs noms, mais ajoutent une validation corrélant `intelType` et `value`.
- Une donnée malformée est rejetée par l'entrée réseau sous `INVALID_COMMAND`. Les détails Zod et les valeurs privées ne sont pas exposés au client.

**Aucune modification du contrat public TypeScript, de GameView ou de schéma persisté.** La restriction runtime refuse les combinaisons qui n'étaient pas autorisées sémantiquement ; tous les payloads historiques valides restent acceptés. Aucun nouveau rôle, armée, coût ou charge.

## 4. Refus et confidentialité

Les erreurs de domaine concernent des listes publiques, indépendamment de la vérité de l'adversaire. Leurs messages ne contiennent ni valeur vraie, ni rôle/armée adverse, ni copie de données internes. Les snapshots après refus restent identiques : version, charges, ressources, marqueurs, commandes acceptées et décisions compris.

**L'oracle de désinformation reste non résolu et n'est pas présenté comme corrigé.** Pour une valeur du bon domaine égale à la vérité adverse, le serveur conserve `DISINFORMATION_MUST_BE_FALSE`, le refus sans charge et son comportement observable. Les tests réseau le vérifient explicitement. Le supprimer ou changer choix/consommation/validité exige l'arbitrage de 141.E. La correction technique est isolable car elle s'arrête au domaine public avant ce test de vérité ; aucun nouveau message révélant une vérité n'est ajouté.

La couverture vérifie la vérité propre, déjà connue du joueur ; cela reste distinct de la comparaison à un secret adverse. La projection propriétaire et les vues adverses gardent leurs listes blanches ; ni programmation adverse, ni `intelRole`, ni provenance de falsification ajoutés. Les tests de livraison/confidentialité existants restent inclus dans la suite complète.

## 5. Tests verts et compatibilité

| Vérification | Résultat final |
|---|---|
| Reproductions initiales après correction, avant ajouts de compatibilité | **73 réussites**, dont 72 tests domaine et un réseau ; sept anciens réseaux hors filtre |
| Fichier domaine final | **75/75** — trois tests supplémentaires de compatibilité/message public après correction |
| Ciblés finaux : domaines, réseau, accusations et sécurité | **101/101**, 4 fichiers |
| Suite complète `pnpm.cmd exec vitest run --maxWorkers 2` | **914/914**, 52 fichiers, aucun échec, 26,56 s |
| `pnpm.cmd exec tsc --noEmit` | **Réussi**, code 0, sans émission |
| Playwright | **Non exécuté** : aucun fichier React ni parcours navigateur valide modifié ; tests réseau réels pour le comportement concerné |

**76 nouveaux tests Vitest** : 75 dans le fichier dédié et un scénario réseau ; total 838 → 914. Aucun test supprimé, désactivé, marqué comme échec attendu ou affaibli. La suite finale est exécutée sans filtre et inclut tous les anciens scénarios.

### Réseau malformé réel

Le nouveau scénario `official-market-network.test.ts` utilise le banc isolé sur 3102 et un état fictif restauré dans le repository mémoire, sans échéance ajoutée. Les JSON malformés sont réellement transmis sur TCP/WebSocket : chacun des deux pouvoirs, deux domaines et douze valeurs invalides par domaine, puis des types d'information invalides. **51 payloads malformés** sont ainsi refusés sans modification du snapshot.

Ensuite, deux payloads de bon domaine mais vrais sont transmis : les refus de fausseté existants restent inchangés et sans mutation. Une couverture ARMY valide et une désinformation ROLE valide sont acceptées ; chacune est rejouée avec le même commandId et répond duplicate sans deuxième effet. Les ressources restent inchangées ; les tests moteur vérifient précisément les charges normales. Les autres rôles ne reçoivent pas la couverture privée ni les données internes.

Les tests directs couvrent les quatre combinaisons pouvoir/type, les fausses valeurs canoniques, les vraies valeurs interdites, accusations simples et combinées valides, et les domaines déjà protégés de SUBMIT_TRUTH. Les tests existants de couverture, priorité des contre-mesures, livraison, reconnexion, idempotence, CAS et confidentialité continuent de passer.

## 6. Fichiers modifiés et créés

Production modifiée :

- `packages/game-core/src/index.ts` — gardes runtime de domaine Agent Double et accusations.
- `apps/server/src/transport.ts` — domaines canoniques et corrélation type/valeur au transport.

Tests :

- Créé : `apps/server/src/domains141.fixture.ts` — valeurs et état techniques, aucun import par un lanceur de production.
- Créé : `apps/server/src/domains141.test.ts` — reproductions conservées comme régressions.
- Modifié : `apps/server/src/official-market-network.test.ts` — scénario réel supplémentaire ; anciens tests conservés.

Documentation créée : `docs/security/VALIDATION-DOMAINES-141F.md`.

Aucun changement React, protocole public, GameView, catalogue, dépendance, configuration de serveur historique ou données persistées.

## 7. Risques résiduels, arbitrages et isolation

- **Refus fondé sur une vérité adverse : arbitrage non résolu**, conservé strictement comme demandé. Ne pas ouvrir un formulaire de désinformation en déclarant ce risque fermé par la présente validation de domaine.
- Visibilité de l'Ordre public du Général : aucune décision ou modification.
- Les anciens snapshots contenant déjà une valeur invalide ne sont pas réécrits ; aucune migration ou réparation implicite. La correction protège les nouvelles commandes.
- Les tests utilisent des dépôts mémoire et exécuteurs SQL simulés existants ; pas de certification PostgreSQL réel ou multiprocessus déduite.
- Aucun accès PostgreSQL partagé, lecture de sauvegarde MAIN/TEST, migration, installation, redémarrage ou commande de jeu adressée aux instances historiques.
- Contrôles avant/après : MAIN **3000/PID 7336**, TEST **3001/PID 5860**, client historique **5173/PID 18360** toujours actifs avec PID inchangés.
- **3102/5174 libres** au contrôle final ; aucun processus Node correspondant aux tests/lanceurs isolés/Playwright restant. Tous les serveurs éphémères créés par les tests ont été fermés.
- Aucun scheduler historique activé, aucun raccordement multiprocessus, aucune règle de charge/coût/fausseté ou donnée du Marché changée. Aucun secret, jeton, chaîne de connexion ou snapshot complet publié.

**Arrêt après 141.F, rapport soumis à validation. Étape 141.G non engagée.**
