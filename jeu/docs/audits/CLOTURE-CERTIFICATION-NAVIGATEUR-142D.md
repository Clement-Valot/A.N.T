# 142.D — Chaîne Intel et récupération des valeurs

8 novembre 2026. **Vérifications terminées, lot proposé à validation.** Tests et documentation uniquement ; aucun changement de production. Le GO est limité aux scénarios de ce lot.

## 1. Sélection du lot et sources

Après G01/G02 validés en142.C, le prochain lot explicitement ordonné par [142.B §9](CERTIFICATION-NAVIGATEUR-READINESS-142B.md) est **« 142.D — Chaîne Intel et récupération des valeurs »**, exigences **G03–G04 et partie Intel deG10**. G01/G02 ne sont pas rouverts. La partie recettes/ressources deG10 appartient au lot142.E.

Le préflight a été présenté avant écriture et exécution : périmètre, criticité MAJOR, preuves existantes, scénarios manquants et critères de clôture. Aucune ambiguïté de priorité ni besoin de changement de contrat identifié.

Sources confrontées : rapports [142.B](CERTIFICATION-NAVIGATEUR-READINESS-142B.md), [142.C](CLOTURE-CERTIFICATION-NAVIGATEUR-142C.md), [142.A](COUVERTURE-EFFETS-MVP-142A.md), [141.Z](CAMPAGNES-CHROME-MVP-141Z.md), matrices, journaux et résumés associés ; DECISION-LOG ; contrats M2.6/6.1/8/12/13 et rapport141.J ; `resolveIntel`, `deliverIntel`, `beginRound`, résolution des transferts/EXERCISE, projections, service/CAS/orchestrateur ; tests Intel, contre-mesures, Diplomate, réseau et Chrome existants.

Priorité des sources : décisions LOCKED ultérieures applicables à la version de partie, contrats consolidés, puis code comme constat. La fausse valeur manuelle décrite dans M2.6.1 est remplacée sur les nouvelles versions par la génération serveur de141.I/J. Aucune contradiction mécanique nouvelle constatée. Cahier V1 autonome toujours non localisé ; aucune conformité intégrale à cet original absent n'est certifiée. Les défauts d'encodage/tableaux répétés de142.B ne rendent pas son ordre de lots ambigu ; le rapport ancien reste inchangé.

## 2. Matrice initiale et critères

| Exigence | Statut initial | Preuve disponible | Preuve à ajouter ; risque |
|---|---|---|---|
| G03 — Première livraison du Diplomate | NOT TESTED navigateur dédié | `deliverIntel`, M2.12 ; campagnes sans assertion économique dédiée | Blocage +0, première livraison +1, seconde +0 ; revenus distingués ; MAJOR |
| G03 — Plafond8 | PARTIEL moteur | Règle `min(maxCoins, coins+1)` | Livraison à8 : solde8 et bonus considéré utilisé ; MAJOR |
| G03 — Plusieurs attaquants protégés | PARTIEL | diplomat141 compare −2 avec contrôle ;142.A un attaquant | Deux attaques réelles, programmation React, −2 pour chacune et transferts ; MAJOR |
| G04 — FORCE construite non nulle | PARTIEL |142.A clandestin FORCE0 | Valeur brute5, sans ajout des bonus de combat ; rendu réel ; MAJOR |
| G04 — Espion avant désinformation | PARTIEL | Contre-Intel/couverture142.A ; désinformation seule142.A | Premier bloqué, deuxième falsifié, troisième vrai ; ARMY et ROLE ; MAJOR |
| G04 — JAMMER avant Espion/désinformation | PARTIEL | JAMMER/couverture142.A et tests moteur | Aucun renseignement livré ; marqueurs de résolution non consommés, charges d'activation perdues ; MAJOR |
| G10 — Reconnexion/rejeu Intel | PARTIEL |142.A vérifie surtout le nombre à la deuxième authentification | Égalité intégrale du carnet et des données propres, ressources/charges/piles ; même enveloppe ; MAJOR |

Critères objectifs : préconditions chiffrées indépendantes ; snapshot JSON réellement restauré en mémoire ; programmation/demande dans React puis transport réel ; livraison différée ; DOM vérifiant cible/type/valeur/manche ; propriétaires/cible/témoin privés ; données strictement conservées après deux authentifications et rejeu ; CAS perdant sans livraison ni bonus partiel ; aucun double effet.

## 3. Fixtures et parcours réellement exécutés

Six scènes, chacune Chrome desktop1440×900 et mobile390×844. Ce sont **12 scènes ciblées dans deux tests Playwright**, pas douze nouvelles parties complètes ni neuf clients Chrome simultanés.

`intel-closure142.fixture.mjs` dérive de `generalFixture` et `diplomatFixture` : six spéciaux distincts et trois Soldats, trois joueurs par armée, règles nouvelles `ANT_MVP_1_PRIVATE_SABOTAGE`. Attributions techniques contrôlées, pas nouveau test de distribution aléatoire ou de missions.

Préconditions déclarées : trois pièces et trois énergies par joueur ; huit pièces pour le Diplomate dans la scène plafond. Les scènes commencent en préparation de manche9, sauf `diplomat-deliveries`, qui commence en manche7 et traverse réellement les manches7/8/9. Deux armes techniques LAND de2 et3 PM sont possédées par le Soldat7 dans les scènes FORCE. Ce sont des possessions historiques de test, **pas des achats effectués dans Chrome ni des ajouts au catalogue officiel**. FORCE attendue5, sans +1 Soldat ni les deux alignements applicables au combat.

Le vrai hôte Vitest restaure les snapshots JSON via `h.testing.restore`, compare les états, puis écoute sur3102. Client Vite isolé5174, Chrome local existant, aucune installation. Le navigateur ne reçoit aucune GameView fabriquée. Huit/joueurs auxiliaires passent par de vrais WebSocket ; les actions évaluées utilisent les contrôles React existants, sélection, confirmation et transport authoritative.

| Scène | Interactions React exécutées | Résultat attendu et démontré |
|---|---|---|
| `diplomat-deliveries` | Trois INTEL_FORCE du Diplomate, manches7/8/9 ; demande de manche8 avec ACK accepté coupé puis récupération | Manche7 cible JAMMER : carnet vide et3→4 pièces par revenu seul. Manche8 : première livraison5,4→6 = bonus1 + revenu1. Manche9 : deuxième livraison5,6→6, ni bonus répété ni revenu après manche9 |
| `diplomat-cap` | INTEL_FORCE, cible construite | Première livraison5 à8 pièces : solde8 ; témoin interne de bonus utilisé vrai. Le plafond ne donne pas une neuvième pièce |
| `diplomat-multiple` | DIPLOMAT_PROTECT sur joueur2 ; deux attaques normales des Soldats7 et8 | Deux DEFENDER_WIN ; −2 temporaire sur chaque snapshot d'attaquant. Cible3→5 pièces ; attaquants3→2 chacun. Charge de protection consommée |
| `spy-disinformation-ARMY` | Désinformation sur joueur1 depuis Agent Double3 ; protection depuis Espion2 ; trois INTEL_ARMY depuis7/8/9 |7 bloqué ;8 reçoit NAVAL ;9 reçoit AIR vraie. Une seule falsification, après le blocage |
| `spy-disinformation-ROLE` | Même parcours avec ROLE |7 bloqué ;8 reçoit SPY ;9 reçoit GENERAL vrai |
| `jammer-disinformation` | Désinformation/protection mêmes cibles, JAMMER depuis cible1, trois INTEL_ARMY | Tous bloqués, aucun carnet ; Espion et désinformation non consommés par la résolution, mais charges d'activation à0 et non remboursées |

Les faux résultats fixes NAVAL/SPY viennent d'une entropie de test contrôlée à0,25 ; ces attentes sont écrites explicitement, pas calculées en appelant le générateur à tester. Le conducteur connaît les identités fictives. Le programmeur ne reçoit pas la fausse valeur cachée via le contrat ; le destinataire reçoit uniquement sa valeur autorisée, sans provenance.

### Livraison et économie séparées des autres effets

Avant fermeture des accusations, chaque carnet reste strictement égal à son état avant programmation. Les effets et livraisons passent par l'orchestrateur commun avant CAS ; aucune transition locale React.

Les soldes sont vérifiés dans les vraies projections privées et par l'hôte authoritative. Le carnet est vérifié **dans le DOM** : nom de cible, Type, Valeur reçue, Manche, pour chaque entrée. Les soldes après livraison en TRUTH_PHASE ne sont pas présentés comme un nouveau panneau React de ressources ajouté dans ce lot. L'assertion sur −2 et les marqueurs de consommation reste côté moteur/hôte : aucune extension de visibilité pour les afficher aux joueurs.

La comparaison avec le contrôle sans protection est conservée dans `diplomat141.test.ts`, test « applies the existing -2 to every attacker … » : trois attaques dont deux sur la cible protégée, différence exacte −2, troisième inchangée. Ce test a été réexécuté ; ce n'est pas une deuxième variante Chrome sans protection.

## 4. Confidentialité, CAS et récupération

| Surface | Contrôle réellement exécuté | Portée |
|---|---|---|
| Projections publiques | PublicPlayerView sans armée, rôle, ressources privées ; pas de débrief | Toutes les scènes réelles |
| Carnets privés | Aucun carnet reçu par programmeur/cible/témoin non destinataire ; première demande bloquée sans entrée | React + projections réseau, pas simple présence d'un panneau |
| Provenance/faux généré | Clés exactes des entrées : attemptId/round/targetPlayerId/type/displayedValue ; pas de resolutionSource/disinformationValue/spyProtectionConsumed ; carnet sans mention de falsification/couverture/désinformation | Le carnet reçu peut légitimement contenir une fausse valeur ; l'origine reste absente |
| Faux tirage privé | Test `false values have no programming oracle…` : deux tirages générant des faux différents, comparaison exacte ACK, versions, messages du témoin et neuf vues avant résolution | Pas de normalisation des versions ou du nombre de messages |
| Connexion et enveloppe | Chaque action UI est réémise après changement de connexion avec son enveloppe d'origine ; duplicate attendu, version inchangée pendant le rejeu | Les incréments légitimes de présence précèdent la comparaison |
| ACK perdu | INTEL_FORCE de manche8 : proxy coupe le vrai ACK accepté ; récupération React explicite, deux envois strictement identiques | Pas de faux résultat serveur injecté ; transport réel |
| Restauration | Chaque joueur contrôlé est authentifié deux fois après livraison ; **own entier et ownStacks entiers identiques**, dont carnet, ressources et charges effectivement projetées | Les marqueurs internes non projetés ne sont pas prétendus observés dans React |
| DOM après reconnexion | Chaque entrée conserve nom de cible, type, valeur et manche lors des deux authentifications ; nombre aussi vérifié | G10 renforcé au-delà du simple compte |
| CAS de programmation | CAS forcé perdant : état/charge inchangés et aucune publication ; deux programmations concurrentes : un gagnant ; duplicate sans mutation | Service mémoire réel |
| CAS de livraison | Fermeture de la dernière accusation avec CAS perdant : ni carnet ni bonus partiel. Puis un CAS accepté : un renseignement,3→4 pièces ; rejeu : aucun nouveau CAS ni effet | Test dédié `delivery and first coin roll back …` |
| Non-régression réseau |39 tests réels U–Y/I/J/P/S : versions, ACK/messages appariés, anciennes connexions, replays et confidentialité | Exécutés dans la suite puis ciblé final ; pas preuve universelle de tous canaux temporels |

L'hôte vérifie, en fin de manche9 sans remise à zéro de nouvelle manche, `disinformationConsumed` et `spyProtectionConsumed` : vrais après la chaîne Espion→désinformation, faux lorsque JAMMER bloque tout. Les charges d'activation sont0 dans les deux situations. Cela distingue une charge dépensée d'un marqueur ayant effectivement résolu un renseignement.

Les résumés d'hôte consignent les acceptations uniques :111 pour trois manches,37 pour plafond,38 pour protection,39 pour chacune des trois chaînes. Les replays ne produisent aucune consommation/livraison supplémentaire. Ces résumés sont des observations de ledger ; les garanties CAS/rejeu sont aussi assertées dans les tests de service.

## 5. Résultats des vérifications

| Vérification | Résultat réel |
|---|---|
| Premier ciblé de construction |82 PASS / **2 FAIL** sur84 ; erreurs de préconditions économiques, détails ci-dessous |
| Relance après correction des seules préconditions |**84/84 PASS**, quatre fichiers,5,42/6,03 s respectivement pour les exécutions initiale/relancée |
| Suite complète finale |**1452/1452 PASS**,85 fichiers,30,59 s ; **10 nouveaux tests** par rapport à142.C |
| TypeScript sans émission |`pnpm.cmd exec tsc --noEmit` : **PASS**, code0 |
| Ciblé final + réseau |**124/124 PASS**, six fichiers,15,13 s :10 nouveaux +75 existants ciblés +39 réseau |
| WebSocket pertinents |**39/39 PASS**, inclus dans124 et1452, pas ajoutés à leur total : official-market-network36 + reconnection-network3 |
| Chrome |**2/2 tests Playwright PASS**, six scènes par format, **12 scènes distinctes**, durée affichée2,8 min |
| Artefacts |**12 journaux PASS,154 captures,2 résumés authoritative** |

Commandes exécutées avec autorisations normales, sans modification d'ExecutionPolicy :

```powershell
pnpm.cmd exec vitest run tests/browser/intel-closure142.test.mjs apps/server/src/counter-intel141.test.ts apps/server/src/disinformation141.test.ts apps/server/src/diplomat141.test.ts
pnpm.cmd exec vitest run
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/intel-closure142.browser.mjs --project desktop --project mobile
pnpm.cmd exec vitest run tests/browser/intel-closure142.test.mjs apps/server/src/counter-intel141.test.ts apps/server/src/disinformation141.test.ts apps/server/src/diplomat141.test.ts apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts
```

La suite complète inclut les12 tests142.C, restés verts ; aucune réouverture fonctionnelle deG01/G02. Les contrôles de compatibilité historiques existants sont réexécutés dans la suite. Aucun snapshot réel ancien/PG n'est utilisé ni déclaré certifié.

## 6. Défauts, ajustements et fichiers

**Aucun défaut nouveau de production démontré.** Deux échecs initiaux des nouveaux tests :7 pièces au lieu de6 dans la scène Diplomate ;7 au lieu de5 chez la cible protégée. La fixture réutilisée avait déjà reçu un revenu (4 pièces au lieu des3 supposées), et l'énergie fixée à5 déclenchait légitimement la pièce d'EXERCISE. Cause vérifiée dans `beginRound`/`resolveDeferredEffects`.

Correction locale : fixer explicitement3 pièces/3 énergies au départ,8 pièces dans la scène plafond. Les attentes métier ont été conservées ; aucun prix, bonus, règle, test existant ou assertion métier affaibli. Les échecs ne sont pas masqués : [incidents conservés](../../artifacts/step142D/incidents-outillage.md). Aucun test supprimé, ignoré ou transformé en fails.

Créations uniquement :

- `tests/browser/intel-closure142.fixture.mjs` — préconditions, actions/programmations et attentes indépendantes.
- `tests/browser/intel-closure142.test.mjs` — dix tests de service, confidentialité/CAS, restauration et hôte isolé.
- `tests/browser/intel-closure142.browser.mjs` — actions React, réseau, ACK perdu, carnets et reconnexions.
- Ce rapport et `artifacts/step142D/`.

Aucun moteur, protocole, serveur de production, projection privée, client, catalogue, configuration ou dépendance modifié. Les résultats temporaires du runner Playwright peuvent être renouvelés par son fonctionnement habituel.

## 7. Captures et journaux

Répertoire `artifacts/step142D/{desktop,mobile}/<scène>/` : confirmations des pouvoirs/actions, carnets initiaux puis reconnectés de chaque joueur contrôlé, `journal.json`. Les deux formats contiennent `authoritative-summary.json`. Les journaux ne contiennent ni jeton, ni URL de session, ni snapshot/GameView complet. Les valeurs de carnet consignées concernent exclusivement les joueurs fictifs de ce banc.

- [Diplomate mobile, deux livraisons FORCE5](../../artifacts/step142D/mobile/diplomat-deliveries/notebook-player-1-1.png)
- [Désinformation ARMY reçue, desktop](../../artifacts/step142D/desktop/spy-disinformation-ARMY/notebook-player-8-1.png)
- [Chronologie économique du Diplomate](../../artifacts/step142D/desktop/diplomat-deliveries/journal.json)
- [Chaîne ROLE mobile](../../artifacts/step142D/mobile/spy-disinformation-ROLE/journal.json)
- [Résumé authoritative desktop](../../artifacts/step142D/desktop/authoritative-summary.json)
- [Manifeste des vérifications](../../artifacts/step142D/verification-results.json)
- [Empreintes des sources](../../artifacts/step142D/source-hashes.json)

Revue visuelle effectuée du carnet mobile FORCE et du carnet ARMY desktop. Valeur, cible, type et manche sont lisibles ; grille mobile verticale adaptée. Aucun pageerror ni débordement horizontal dans les pages contrôlées. Les images ne remplacent pas les assertions DOM/réseau.

## 8. Matrice finale

| Exigence | Statut après intervention | Preuve et limite |
|---|---|---|
| Première pièce Diplomate / absence de double bonus | **PASS PROUVÉ** | Trois manches réelles et CAS de livraison ; revenus explicitement séparés |
| Blocage sans bonus | **PASS PROUVÉ** | Manche7 JAMMER, carnet vide, témoin interne faux ; revenu seul |
| Plafond8 | **PASS PROUVÉ** | Livraison réelle, solde8 et témoin d'utilisation vrai |
| Protection multi-attaquants | **PASS PROUVÉ borné** | Activation/attaques React, deux combats réels/transferts ; contrôle sans protection réexécuté côté moteur, pas nouveau Chrome apparié |
| FORCE non nulle | **PASS PROUVÉ** | Possessions techniques déclarées2+3 PM, demande et carnet React5 ; acquisition des cartes hors lot |
| Espion puis désinformation ARMY/ROLE | **PASS PROUVÉ** | Bloqué/faux/vrai, charges et consommation, valeur reçue sans origine |
| JAMMER avant Espion/désinformation | **PASS PROUVÉ** | Aucun carnet, marqueurs de résolution non consommés, charges0 ; pas de remboursement |
| G10 — Carnets après deux connexions/rejeu | **PASS PROUVÉ** | Égalité complète own/ownStacks, champs DOM, ressources/charges projetées ; même enveloppe après ACK perdu |
| G10 — Recettes/instances après rejeu | **NOT TESTED dans142.D**, toujours ouverte | Affectée à142.E, aucune conclusion depuis les carnets |
| Indiscernabilité universelle des canaux temporels | **PARTIEL / non revendiqué** | Comparaisons nommées et39 réseau ; aucune assurance absolue |
| Parties anciennes persistantes et multiprocessus | **BLOCKED hors périmètre** | Aucun accès PG ni migration ; NO-GO indépendant |

G03/G04 et la portion Intel deG10 peuvent être proposés à clôture **dans les classes de scénarios décrites**, sans étendre ces PASS à toutes les combinaisons de pouvoirs, à une campagne neuf clients ou aux réserves persistantes.

## 9. Isolation et risques résiduels

InMemoryGameRepository uniquement pour les nouvelles scènes ; snapshot sérialisé/restauré par le chemin réel du banc attesté. Paramètres PG/DATABASE_URL et identifiants historiques retirés des enfants. Import PostgreSQL explicitement interdit dans le nouvel hôte de test. Les tests SQL préexistants utilisent leurs stockages de test isolés simulés, pas une connexion partagée.

3102/5174 exclusivement pour les nouvelles scènes. Les trois tests de reconnexion historiques conservent leur port loopback éphémère de test existant. Horloge de test existante non avancée ; aucun changement de scheduler/durée ni nouvelle preuve d'expiration. Aucun client ne fait progresser les phases localement.

Nettoyage : pages/contextes et sockets fermés, client arrêté par IPC, hôte par fichier de contrôle privé puis fermeture propre ; sessions temporaires supprimées. Tous les runners ont terminé. Inventaire CIM final en lecture seule : **0 Node isolé résiduel,0 Chrome à profil Playwright résiduel**. Ports3102/5174 rebondables après chaque test et aucun listener final.

| Instance | Avant / après |
|---|---|
| MAIN3000 | PID7336 inchangé, en écoute |
| TEST3001 | PID5860 inchangé, en écoute |
| Client historique5173 | PID18360 inchangé, en écoute |
|3102/5174 | Libres |

**MAIN/TEST préservés**, aucune partie existante consultée ou commandée, aucun PostgreSQL partagé, migration, redémarrage, multiprocessus ou dépendance ajouté. Aucune fermeture globale de Node/Chrome.

Risques maintenus : anciens contrats à oracle conservés par version ; absence de preuve PostgreSQL ; V1 autonome absent ; volatilité d'intention après destruction totale de la page hors mécanisme de récupération conservé ; tous croisements de pouvoirs non exhaustifs. **142B-R1** inchangée : révocation silencieuse acceptable uniquement en exploratoire supervisé avec autorité serveur, refus des commandes révoquées et sans reconnexion concurrente automatique. Aucun nouveau signal ni correction de cette réserve.

## 10. Verdict limité et suite proposée

**GO pour le lot142.D borné décrit, soumis à validation utilisateur.** Aucun FAIL fonctionnel restant dans ce lot. Les erreurs initiales de préconditions de test sont identifiées et conservées.

**GO exploratoire supervisé maintenu. NO-GO certification navigateur exhaustive maintenu. NO-GO déploiement persistant multiprocessus maintenu.**

Proposition conforme au backlog142.B : **142.E — Économie et classes de recettes restantes** : G05/G06 et portion recettes/instances deG10 ; autre acheteur/autre carte, prix plancher, cumul de modificateurs, épuisement, recettes de même famille/cartes liées/alternatives, soldes et117 instances après reconnexion/rejeu. Préflight des classes avant écriture, tests/Chrome ciblés et STOP si modification du moteur/protocole/règle nécessaire. G07/G08 missions/accusations, G09/G12 expirations/Vérité et G11 traçabilité restent aux lots suivants. Aucun de ces travaux n'est engagé ici.

**STOP après142.D, attente de validation explicite.142.E non engagé.**
