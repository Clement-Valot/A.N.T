# 142.C — Clôture du premier lot de certification navigateur

8 novembre 2026. **Lot « Seuils et passifs de rôle » exécuté, proposé à validation.** Aucun changement de production. Ce rapport ne certifie pas globalement le MVP navigateur.

## 1. Sélection et préflight

Le premier lot explicitement ordonné dans [142.B, §9](CERTIFICATION-NAVIGATEUR-READINESS-142B.md) est **« 142.C — Seuils et passifs de rôle »**, lacunes **G01–G02**, gravité **MAJOR**, complexité faible/moyenne. Il précède 142.D (Intel), E (économie/recettes), F (missions/accusations), G (expirations) et H (revue). Aucun nouveau classement de priorités.

Le préflight a été présenté avant écriture : frontières, preuves existantes, preuves manquantes, fichiers de tests envisagés et critères de réussite. Aucune modification du moteur, protocole, projection privée, persistance ou règle n'était nécessaire.

Sources lues : rapports 142.B, [142.A](COUVERTURE-EFFETS-MVP-142A.md) et [141.Z](CAMPAGNES-CHROME-MVP-141Z.md), journaux/résumés associés, journal LOCKED, contrats M2.8/8.1/10/12/13, code de `finalRolePM`, `resolveFinalScoring`, `resolveCombats`, service/CAS/projections et tests cités ci-dessous. M2.13 et 141X-R1 prévalent sur les anciennes formulations de M2.10. Aucun arbitrage mécanique nouveau. Le cahier V1 autonome reste absent des sources locales identifiées.

Réserve documentaire : 142.B contient des caractères `?` et des tableaux répétés après son STOP. Son §9 identifie néanmoins sans ambiguïté le premier lot et ses dépendances. Le document antérieur n'a pas été modifié.

### Matrice initiale

| Lacune | Preuves antérieures disponibles | Preuve manquante visée |
|---|---|---|
| G01 — Soldat | soldier141 : seuils moteur ; 142.A AS : seconde victoire et 3 PM dans Chrome | Une victoire →0, deux victoires/une défaite →3, deux défaites →0, après finalisation React |
| G01 — Général | general141 : Commandements ; 142.A AS : deux points →1 PM | 0/1/5/6/7 points →0/0/2/3/3 dans Chrome |
| G01 — Officier | 142.A AS : deuxième mission et 3 PM rôle | Une mission seulement →0, comparaison avec deux →3 |
| G02 — Espion | `finalRolePM`, campagnes avec découvertes non isolées | 0/1/2 adversaires ayant trouvé son rôle →3/3/0 |
| G02 — Agent Double | Prédicat moteur ; aucun seuil navigateur dédié | 0/3/4/5 armées correctes parmi huit →3/2/0/0 |
| G02 — Mécanicien | Tests de construction ; 142.A AR achète avec un Stratège | Trois armes même famille, une AIR/NAVAL/LAND, armes consommées incluses ; cas négatifs |
| G02 — Saboteur | Résolution contrefactuelle moteur ; programmation/réparation déjà Chrome | Véritable combat dont le sabotage change ou non une victoire, puis 3/0 PM dans le débrief React |
| Autres passifs | Diplomate et Stratège déjà visibles dans Z/W ; tests historiques connus/inconnus | Rattacher chaque branche critique des neuf rôles à une assertion, sans déduire une couverture d'une simple attribution |

Critères : attentes chiffrées indépendantes du calcul testé ; état restauré réellement dans InMemory ; huit réponses sans révélation ; neuvième par React/WebSocket et finalisation réelle ; PM exacts dans GameView **et DOM** ; résultats identiques après reconnexion ; rejeu sans recalcul ; CAS perdant sans écriture partielle ; surfaces privées comparées avant révélation.

## 2. Préconditions et fidélité des scènes

Ces preuves sont **des scènes ciblées de fin de manche 9**, pas sept nouvelles parties jouées depuis la manche 1.

`passive-score142.fixture.mjs` dérive de deux fixtures existantes : `generalFixture` (six spéciaux distincts, trois Soldats, trois joueurs par armée) et `officerFixture` (distribution/draft réels). La première est une attribution technique contrôlée, pas une preuve de tirage aléatoire. Leur union couvre les neuf types de rôles. Toutes utilisent `ANT_MVP_1_PRIVATE_SABOTAGE`.

- Les victoires/défaites antérieures et Commandements sont des préconditions déclarées, non une prétention de combats ou d'ordres joués dans Chrome.
- Les missions déjà accomplies sont préparées explicitement. Leur **bonus de rôle** est testé ici ; leur acquisition/récompense depuis zéro appartient au futur lot missions.
- Les armes du Mécanicien sont des cartes techniques de fixture, ajoutées uniquement à l'état fictif. Aucune carte officielle, définition canonique ou quantité n'est modifiée. La scène `below-half` contient trois armes AIR/NAVAL/LAND sous une lourde : elles ne sont plus actives, mais restent dans une pile unique et comptent pour le bonus.
- Pour le Saboteur, le drapeau de succès n'est **pas fixé artificiellement**. Le moteur programme réellement le sabotage, consomme le jeton, traverse préparation/Marché/programmation et résout un combat. Le Soldat a 1 PM de carte, +1 passif et −2 sabotage, soit 0 ; son adversaire a 1 ou 4 PM non alignés. Dans les deux cas il perd réellement. Sans sabotage il aurait gagné dans le premier cas seulement. `resolveCombats` produit donc lui-même le témoin vrai/faux. Cette préparation est exécutée côté fixture ; **ce lot ne prétend pas reprogrammer le sabotage depuis React** : ce parcours était déjà couvert en 141.S/Z.

Chaque snapshot est sérialisé en JSON, restauré avec `h.testing.restore`, et comparé au snapshot source. Aucune GameView fabriquée ou résultat injecté dans React.

## 3. Scénarios réellement exécutés

Les sept scènes suivantes sont exécutées en Chrome **desktop 1440×900 et mobile 390×844**. L'oracle d'attente est la table explicite `cases`, indépendante des fonctions de score.

| Scène | Préconditions / branche | PM rôle attendus et observés |
|---|---|---|
| `zero` | Espion 0 découverte ; Agent Double 0/8 ; Général 0 ; Soldats 1 victoire/0 défaite ; trois armes AIR | Espion3, Agent Double3, Général0, Soldats0, Mécanicien3 |
| `below-half` | Espion1 ; Agent Double3/8 ; Général1 ; Soldats2/1 ; armes AIR/NAVAL/LAND consommées | Espion3, Agent Double2, Général0, Soldats3, Mécanicien3 |
| `half` | Espion2 ; Agent Double4/8 ; Général5 ; Soldats2/2 ; seulement deux armes | Espion0, Agent Double0, Général2, Soldats0, Mécanicien0 |
| `above-half` | Espion0 ; Agent Double5/8 ; Général6 ; Soldats3/0 ; armes AIR/AIR/NAVAL | Espion3, Agent Double0, Général3, Soldats3, Mécanicien0 |
| `cap` | Espion1 ; Agent Double0 ; Général7 ; Soldats0/0 ; trois armes NAVAL | Espion3, Agent Double3, Général3, Soldats0, Mécanicien3 |
| `sabotage-changes` | Véritable contre-factuel positif ; Officier une mission ; Diplomate sans attaque alliée | Saboteur3, Officier0, Diplomate3 |
| `sabotage-control` | Véritable contre-factuel négatif ; Officier deux missions ; Diplomate avec preuve d'attaque alliée | Saboteur0, Officier3, Diplomate0 |

Pour chaque scène : neuf authentifications WebSocket réelles ; huit soumissions auxiliaires réseau, puis neuvième soumission par sélection/confirmation dans **le vrai client React**. Un seul client Chrome de conduite par scène, pas neuf clients React simultanés. L'orchestrateur réel produit GAME_ENDED, manche9, sans finalisation locale. Le conducteur connaît les identités fictives pour saisir les hypothèses ; aucune liste d'identités adverses n'est injectée dans React.

Les huit premiers accusés de réception conservent TRUTH_PHASE ; pas de classement/débrief ni PM rôle attribués. Le test vérifie le contenu des cases « PM rôle » du DOM pour chaque joueur attendu, et non la seule présence du panneau. Puis fermeture de page et nouvelle connexion : débrief complet strictement identique. Aucun pageerror JavaScript, aucun débordement horizontal sur les pages contrôlées.

Dans `zero`, l'ACK accepté de la dernière soumission est coupé par le proxy de test. Le serveur n'est pas simulé. Resynchronisation puis récupération explicite : deux envois **strictement égaux**, même commandId et version d'origine ; résultat duplicate. Le ledger serveur reste à neuf commandes acceptées.

## 4. Confidentialité et robustesse

| Surface | Preuve exécutée dans ce lot | Limite |
|---|---|---|
| Réponses Vérité / seuils Espion et Agent Double | `hidden discovery thresholds have identical pre-reveal projections and traces` : mondes 0 et2 découvertes, comparaison exacte des ACK, traces du témoin et vues des neuf joueurs avant la neuvième réponse | Ne prétend pas supprimer les inférences légitimes après débrief |
| Succès contrefactuel Saboteur | `sabotage winning counterfactual remains secret through final truth waiting` : vues initiale/reconnectée et séquences complètes des messages au Saboteur identiques entre succès et contrôle | Seul l'identifiant fictif de partie est fixé identiquement pour comparer ; aucune normalisation des versions, ressources ou messages |
| Réseau privé avant la fin | Tous les scènes Chrome : public players sans armyId/roleId/resources, pas de debrief/ranking, rolePM propre zéro après les huit premières réponses | Propriétés vérifiées sur des projections réelles ; pas preuve universelle d'absence de canal temporel |
| CAS unique et rejeu | Tests paramétrés : exactement neuf appels CAS pour neuf soumissions ; duplicate n'ajoute aucun CAS et ne modifie pas le snapshot final | Garantie mémoire/service, pas propriété distribuée PostgreSQL |
| CAS concurrent | Deux dernières soumissions concurrentes : un seul gagnant, une entrée d'acceptation | Course déterministe du dépôt mémoire existant |
| Refus / CAS perdant | Hypothèses vides refusées ; CAS forcé perdant ; snapshot inchangé, aucun score partiel | Aucun changement de validation |
| ACK perdu et reconnexion | Chrome `zero` D/M : même enveloppe ; neuf entrées finales ; reconnexion de chaque scène avec débrief complet identique | Pas de persistance durable de l'intention locale après destruction complète du stockage client |
| Connexions / autres pouvoirs | 39 tests réseau réels réexécutés : oracles version/messages P/S, ACK tardif, remplacement, U/V/W/X, restauration, idempotence | Tests historiques de reconnexion sur leur port loopback éphémère existant ; nouveaux parcours sur3102/5174 |

Aucune fuite ou corruption nouvelle démontrée. Les nouvelles comparaisons de confidentialité ne remplacent pas les tests réseau existants ; ceux-ci ont effectivement été relancés.

**142B-R1 préservée** : la révocation silencieuse reste une limitation acceptable uniquement pour le périmètre exploratoire supervisé, avec autorité serveur et absence de reconnexion concurrente automatique. Aucun signal ou changement de protocole ajouté.

## 5. Rattachement des neuf rôles et matrice après intervention

| Rôle / branche finale critique | Preuve nouvelle 142.C | Complément existant et statut |
|---|---|---|
| Soldat : ≥2 victoires, ≤1 défaite | `zero`, `below-half`, `half`, `above-half`, `cap`, D/M et service | soldier141 38 tests réexécutés ; **PASS démontré** pour les frontières nommées |
| Général : paires et plafond3 | 0/1/5/6/7 →0/0/2/3/3, D/M et service | Deux points →1 déjà Chrome AS142.A, general141 réexécuté ; **PASS démontré** |
| Officier : deux missions | 1→0 et2→3, D/M et service | Deuxième accomplissement réel AS142.A, preuve antérieure non relancée ; **PASS démontré du seuil**, acquisition des missions hors lot |
| Espion : au plus un découvreur | 0/1/2→3/3/0, D/M et service, monde apparié | **PASS démontré** |
| Agent Double : strictement moins de moitié + personne | 0/3/4/5 sur8→3/2/0/0, D/M et service | **PASS démontré** ; autres tailles de partie hors MVP9 |
| Mécanicien : trois armes même famille OU une par armée | Deux branches positives, consommées incluses, deux négatifs, D/M et service | **PASS démontré** pour ces classes ; toutes combinaisons hybrides/jokers non revendiquées |
| Saboteur : change victoire en non-victoire | Vrais combats positifs/négatifs dans fixture moteur ; 3/0 après finalisation React D/M ; confidentialité appariée | Programmation/repair/ACK réseau 141.S réexécutés ; **PASS démontré borné**, pas nouvelle acquisition complète par Chrome |
| Diplomate : historique allié vrai/faux/inconnu | Connu faux→3 et vrai→0 D/M ; compteurs historiques déclarés | `regressions-step87` / `nine-rounds` / `complete-game` historiques inconnus, rollback et non-applicabilité réexécutés ; **PASS seuil connu**, historique inconnu navigateur non clos et explicitement hors nouvelles parties de ce lot |
| Stratège : annulation contrefactuelle WIN seulement | Branches négatives sans annulation dans les cinq scènes de premier groupe | `strategist-recovery141` WIN/DRAW/LOSS et réseau141.W réexécutés ; Chrome W/Z positif/négatif **preuve antérieure**, pas nouveau clic d'intervention 142.C |

**G01 : PASS démontré pour les frontières demandées. G02 : PASS démontré pour les scénarios bornés demandés**, avec séparation explicite résolution moteur / transport / restitution navigateur. Les branches critiques des neuf rôles sont reliées à des assertions identifiables, sans confondre ces preuves avec toutes les activations et toutes les combinaisons.

Les résultats d'Intel, première pièce du Diplomate, missions complètes, recettes et expirations ne sont pas déclarés clos par ces scènes finales.

## 6. Vérifications réellement exécutées

| Vérification | Résultat |
|---|---|
| Premier ciblé : nouveau fichier encore à11 tests + Soldat/Stratège/Général/Officier | **131/131 PASS**, cinq fichiers |
| Ciblé final nouveau fichier, ajout du monde apparié Saboteur et restauration vérifiée | **12/12 PASS** |
| Suite complète finale | **1 442/1 442 PASS**, **84 fichiers**, 23,06 s ; +12 tests par rapport aux1430 antérieurs |
| TypeScript | `pnpm.cmd exec tsc --noEmit` : **PASS**, sortie0, aucune émission |
| WebSocket dédié | **39/39 PASS**, deux fichiers, 13,51 s : official-market-network36 + reconnection-network3. Déjà inclus dans1442, non additionnés |
| Playwright / Chrome local | **2/2 tests PASS**, 48,1 s ; chacun exécute sept scènes, soit **14 scènes D/M** ; pas14 campagnes complètes |
| Preuves Chrome | **14 journaux PASS, 42 captures**, deux résumés authoritative : sept scènes finalisées/ledger9 chacun |

Commandes principales :

```powershell
pnpm.cmd exec vitest run tests/browser/passive-score142.test.mjs apps/server/src/soldier141.test.ts apps/server/src/strategist-recovery141.test.ts apps/server/src/general141.test.ts apps/server/src/officer141.test.ts
pnpm.cmd exec vitest run tests/browser/passive-score142.test.mjs
pnpm.cmd exec vitest run
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/passive-scores142.browser.mjs --project desktop --project mobile
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts
```

Aucun test échoué, supprimé, désactivé, transformé en fails ou affaibli. Incidents d'environnement : premier lancement pnpm impossible dans le sandbox (`ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK`), puis exécution autorisée normalement ; inventaire CIM initial inaccessible, puis lecture autorisée normalement. Ce ne sont pas des échecs fonctionnels. Aucune modification d'ExecutionPolicy, aucun contournement d'un refus utilisateur.

## 7. Fichiers et preuves

Créations uniquement :

- `tests/browser/passive-score142.fixture.mjs` : sept scènes, attentes indépendantes et hypothèses calibrées.
- `tests/browser/passive-score142.test.mjs` : 12 tests, service/CAS/confidentialité et hôte de restauration mémoire.
- `tests/browser/passive-scores142.browser.mjs` : parcours Chrome/réseau, assertions DOM, ACK perdu et reconnexion.
- Ce rapport.
- `artifacts/step142C/` : captures, journaux, résumés et manifeste/empreintes.

Aucun fichier préexistant de production ou test modifié. Les fichiers de résultats temporaires du runner Playwright peuvent être renouvelés par son fonctionnement normal ; ils ne constituent pas des modifications fonctionnelles.

Pour chaque `desktop`/`mobile` et chaque identifiant du tableau des scènes : `01-before-final.png`, `02-final.png`, `03-restored.png`, `journal.json`. Les résumés d'hôte sont dans `<format>/authoritative-summary.json`. Aucune session, chaîne de connexion ou snapshot complet dans ces artefacts.

Exemples : [Mécanicien consommé, mobile](../../artifacts/step142C/mobile/below-half/02-final.png), [Saboteur positif, desktop](../../artifacts/step142C/desktop/sabotage-changes/02-final.png), [Agent Double moitié, journal](../../artifacts/step142C/mobile/half/journal.json), [résumé authoritative desktop](../../artifacts/step142C/desktop/authoritative-summary.json), [manifeste](../../artifacts/step142C/verification-results.json), [empreintes des sources](../../artifacts/step142C/source-hashes.json).

Revue visuelle effectuée du résultat Mécanicien mobile et du débrief Saboteur desktop : hiérarchie, rangs partagés, joueur connecté et catégories PM lisibles. Les captures longues ne remplacent pas les assertions de valeur/absence de débordement. Pas de nouvelle direction artistique.

## 8. Isolation, risques résiduels et verdict

Les scènes utilisent exclusivement `createIsolatedServer`, `InMemoryGameRepository` et l'horloge de test existante. Paramètres PG/DATABASE_URL et identifiants historiques retirés des enfants ; import PostgreSQL interdit dans le nouvel hôte de test. Aucune partie persistante consultée, créée ou commandée. Les tests SQL préexistants de la suite utilisent leurs stockages de test isolés, pas PostgreSQL partagé.

Les échéances, scheduler et règles ne sont pas modifiés. Aucun raccordement historique, multiprocessus, migration ou dépendance ajouté. Les scènes finales n'attendent pas de délais réels : la couverture d'expiration reste celle des tests existants, pas une nouvelle preuve UI de fallback.

Nettoyage : contextes et sockets fermés ; client arrêté par IPC ; hôte arrêté par fichier de contrôle temporaire privé ; fermeture propre du serveur. Manifestes contenant les sessions supprimés. Contrôle final CIM en lecture seule : **0 Node isolé résiduel, 0 Chrome à profil Playwright résiduel**. Les tests Chrome vérifient aussi le rebinding des ports avant/après.

| Port | Avant / après |
|---|---|
| MAIN3000 | En écoute, PID7336 inchangé |
| TEST3001 | En écoute, PID5860 inchangé |
| Client historique5173 | En écoute, PID18360 inchangé |
|3102/5174 | Libres, aucun listener final |

Les entrées TCP TIME_WAIT ne sont pas des serveurs résiduels. Aucun arrêt global de Node/Chrome, aucune intervention MAIN/TEST et aucune commande vers leurs parties.

**Verdict limité : GO pour la clôture du lot de preuves G01–G02 décrit**, soumis à validation utilisateur. Aucun défaut de production nouveau démontré. Les autres combinaisons, anciennes parties à historique inconnu, canaux temporels universels et PostgreSQL restent hors preuve. Le statut historique « compatible » ne signifie pas que les anciens oracles ont été corrigés.

**NO-GO certification navigateur globale maintenu. NO-GO déploiement persistant multiprocessus maintenu indépendamment.**

## 9. Lacunes ouvertes et proposition142.D

G03–G04/G10 restent ouverts : première pièce du Diplomate et plafonds, FORCE non nulle, désinformation après blocage, comparaison de tous les champs du carnet après nouvelle authentification/rejeu. G05–G09/G11–G12 restent aux lots E–H de142.B : prix/recettes, missions/accusations, expirations, scoring Vérité et traçabilité consolidée. Aucun de ces sujets n'est implémenté ici. Les réserves V1, accueil autonome et persistance restent distinctes.

Proposition suivante conforme à l'ordre142.B : **« 142.D — Chaîne Intel et récupération des valeurs »**. Activation/demande React, résolution et livraison réelles, propriétaire/cible/tiers, valeur/type/cible/manche strictement conservés après reconnexion/rejeu, pièce unique/plafond du Diplomate, FORCE construite et désinformation après blocage. STOP à toute fuite, double débit ou nécessité de changer le contrat/moteur. Cette proposition n'est pas exécutée.

**STOP après142.C. Attente de validation explicite ;142.D non engagé.**
