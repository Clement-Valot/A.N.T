# 142.H — Audit final de préparation à la certification navigateur

8 novembre 2026. **Audit statique terminé ; certification navigateur exhaustive : NO-GO maintenu.** Les clôtures fonctionnelles validées C–G sont conservées. Aucun nouveau défaut fonctionnel n'est démontré. La réserve bloquante restante porte sur la traçabilité de la version complète certifiée et du parcours intégral après la modification React de G-R1. La portée de l'acceptation multi-onglets reste également à borner explicitement pour une certification dépassant l'exploration supervisée.

**GO exploratoire supervisé conservé. NO-GO déploiement persistant multiprocessus confirmé, indépendamment du navigateur.** Aucun test, navigateur, serveur ou contrôle actif des instances n'a été exécuté pendant H. Seule création : ce rapport. Les suites vertes ci-dessous sont des résultats antérieurs dont les fichiers ont été contrôlés statiquement.

## 1. Sources et méthode

Rapports lus intégralement : [142.B](CERTIFICATION-NAVIGATEUR-READINESS-142B.md), [142.C](CLOTURE-CERTIFICATION-NAVIGATEUR-142C.md), [142.D](CLOTURE-CERTIFICATION-NAVIGATEUR-142D.md), [142.E, y compris reprise R1](CLOTURE-CERTIFICATION-NAVIGATEUR-142E.md), [142.F](CLOTURE-CERTIFICATION-NAVIGATEUR-142F.md), [142.G, y compris correction R1](CLOTURE-CERTIFICATION-NAVIGATEUR-142G.md), [141.Z](CAMPAGNES-CHROME-MVP-141Z.md). La matrice L01–L20 et les preuves de [142.A](COUVERTURE-EFFETS-MVP-142A.md) complètent cette lecture.

Sources normatives confrontées : [journal des décisions](../decisions/DECISION-LOG.md), [M2.3](../technical/M2.3-market-craft.md), [M2.5](../technical/M2.5-accusation-strategist.md), [M2.6.1](../technical/M2.6.1-intel-role-countermeasures.md), [M2.7](../technical/M2.7-combat-engine.md), [M2.8.1](../technical/M2.8.1-role-engine-complete.md), [M2.9](../technical/M2.9-mission-round-closing.md), [M2.13](../technical/M2.13-game-core-lock.md), [M3.4](../technical/M3.4-persistence-concurrency.md), [politique WebSocket](../technical/WEBSOCKET-CONNECTIONS.md). Code et assertions correspondants consultés dans core, service, projections, politique des délais, scheduler isolé, récupération client et conducteurs Chrome cités ci-dessous.

Priorité : décision LOCKED postérieure applicable à la version de partie, puis contrat consolidé ; le code décrit l'implémentation et un rapport décrit une exécution antérieure. Les anciennes indications de tests non certifiés dans M2/M3 sont datées ; elles ne remplacent pas les résultats archivés récents.

Écarts documentaires déjà tranchés, sans nouvel arbitrage mécanique :

- M2.7 est complété par M2.13 : Défense +2, alignement +1 par carte construite correspondante, y compris consommée ; UNIVERSAL seul sans alignement.
- Le choix manuel des fausses valeurs de M2.6.1 reste historique ; I/J imposent leur génération secrète sur les nouvelles versions.
- Les anciennes conversions Vérité sur 24 et le bonus combiné sont remplacés par M2.13/141X-R1 : ±1 **brut** par champ, sans bonus combiné ; `raw<=0 ? 0 : max(1,floor(raw*5/16))`. 16→5, 8→2, −16→0.
- P1–P6 puis 139.B remplacent les délais seulement prototypes et l'ancienne absence de délai du draft ; 138-R2 impose la persistance du sabotage de carte invendue. 141S-R2 versionne la tentative militaire privée.

Aucune contradiction LOCKED non résolue identifiée dans ces sujets. Le cahier V1 autonome n'est toujours pas identifié dans les références disponibles : conformité intégrale à cet original **non vérifiable**, sans reconstitution de texte.

### Contrôles réellement effectués dans H

Lectures de fichiers, décodage JSON, vérification d'existence des liens, signatures PNG et calcul SHA-256, sans import ni exécution du projet :

| Dossier de preuves | JSON lisibles | Journaux de scènes | Statuts des journaux | PNG présents |
|---|---:|---:|---|---:|
| step141Z | 4 | 2 | 2 PASS | 9 |
| step142A | 40 | 30 | 30 PASS | 148 |
| step142C | 18 | 14 | 14 PASS | 42 |
| step142D | 16 | 12 | 12 PASS | 154 |
| step142E | 34 | 26 | 26 PASS | 102 |
| step142F | 45 | 32 | 32 PASS | 100 |
| step142G-R1 | 67 | 24 | 24 PASS | 118 |

**224 JSON lisibles, 673 signatures PNG valides.** Ces nombres comprennent des copies, captures historiques et non-régressions : ils ne sont pas un nombre de parties ni une mesure de couverture. Aucune nouvelle revue visuelle interactive n'est revendiquée. Les 72 liens locaux présents dans les rapports de readiness/clôture 142 contrôlés existent ; les 32 entrées du manifeste F et les 24 du manifeste G-R1 pointent vers des fichiers existants.

Empreintes comparées aux fichiers actuels : C 7/7, D 8/8, E 11/11, F 8/8 après dépliage de son enveloppe `value`, G-R1 17/17 concordantes. E contient trois fichiers de tests et huit de production ; G-R1 contient douze fichiers suivis antérieurement et cinq fichiers liés à R1. **Ce suivi partiel n'est pas une empreinte exhaustive du monorepo ou du client chargé par les anciennes campagnes.**

Les résultats natifs [Vitest R1](../../artifacts/step142G-R1/vitest-results.json) indiquent 1 545 réussis, 0 échoué, 0 en attente, 88 fichiers ; le [runner réseau](../../artifacts/step142G-R1/websocket-results.json), 39 réussis, 0 échoué, deux fichiers. Parmi les assertions de la suite conservée : C 12, D 10, E 19, F 63, expirations G 8, command-recovery 13. Présence et statut contrôlés ; **aucune relance H**.

## 2. Index des preuves

Les chemins de scénarios désignent les deux formats `desktop` et `mobile`, sauf Z exclusivement desktop pour ses campagnes complètes. M = moteur/service ; W = véritable WebSocket ; B = React dans Chrome. Les comparaisons de CAS internes restent des preuves M/service, même lorsque le parcours B aboutit au même service.

| Réf. | Source d'assertions et preuve conservée |
|---|---|
| Z | `tests/browser/campaigns141z.browser.mjs`, tests A/B « nine React sessions and nine real rounds » ; [A journal](../../artifacts/step141Z/A/journal.json), [A résumé](../../artifacts/step141Z/A/authoritative-summary.json), [B journal](../../artifacts/step141Z/B/journal.json), [B résumé](../../artifacts/step141Z/B/authoritative-summary.json) |
| AI / AM / AR | `intel-effects142.browser.mjs`, `market-effects142.browser.mjs`, `recipe-effects142.browser.mjs` ; `artifacts/step142A/{desktop,mobile}/<scénario>/journal.json` ; recettes : [résumé physique](../../artifacts/step142A/desktop/recipes/authoritative-summary.json) |
| C | `passive-score142.{fixture.mjs,test.mjs}`, `passive-scores142.browser.mjs` ; `artifacts/step142C/{desktop,mobile}/{zero,below-half,half,above-half,cap,sabotage-changes,sabotage-control}/journal.json` ; [half](../../artifacts/step142C/desktop/half/journal.json) ; résumés authoritative par format |
| D | `intel-closure142.{fixture.mjs,test.mjs,browser.mjs}` ; `artifacts/step142D/{desktop,mobile}/<scène>/journal.json` ; [chaîne ROLE](../../artifacts/step142D/desktop/spy-disinformation-ROLE/journal.json), [Diplomate](../../artifacts/step142D/desktop/diplomat-deliveries/journal.json) |
| E | `market-closure142.{fixture.mjs,test.mjs,browser.mjs}` ; `artifacts/step142E/{desktop,mobile}/<scène>/journal.json`, résumés `authoritative-group-*.json` ; [cumul](../../artifacts/step142E/mobile/cumulative/journal.json), [Jugement](../../artifacts/step142E/desktop/universal-three/journal.json) |
| F | `missions-closure142.{fixture.mjs,test.mjs,browser.mjs}` ; [32 scènes](../../artifacts/step142F/scenes-manifest.json), journaux et résumés de groupes ; [collective combat](../../artifacts/step142F/desktop/collective-combat/journal.json) |
| G | `expirations142.{test.mjs,browser.mjs}` ; [24 scènes R1](../../artifacts/step142G-R1/scenes-manifest.json), journaux et `authoritative.json` par scène ; [expiration Vérité](../../artifacts/step142G-R1/mobile/TRUTH_PHASE/authoritative.json) |
| R1 | `main.tsx` handler COMMAND_RESULT, `command-recovery.ts`, `command-recovery.test.tsx` ; [résumé des vérifications](../../artifacts/step142G-R1/verification-results.json), [ACK étranger](../../artifacts/step142G-R1/mobile/mixed/foreign-ack-observation.json), [ACK réglé](../../artifacts/step142G-R1/mobile/mixed/recovery-observation.json) |
| N | `apps/server/src/official-market-network.test.ts` (36) et `reconnection-network.test.ts` (3) ; [résultat natif 39/39](../../artifacts/step142G-R1/websocket-results.json). Noms des suites 141I/J/L/N/O/P/Q/R/S/U/V/W/X/Y, 139.C et scheduler 135.C/139.B |
| R/H/T | `recipes-step113.test.ts`, tests catalogue/stock, `collective-combat-history.test.ts`, `regressions-step104.test.ts`, `finalization.test.ts`, `complete-game.test.ts`, `deadlines.test.ts`, `isolated-scheduler.test.ts`, `mission-timeout139.test.ts`, `strategist-timeout.test.ts` ; résultats de la suite native R1 |
| U–Y / historiques | Rapports 141.U/V/W/X/Y et conducteurs `counter-intel`, `accusation`, `strategist`, `truth`, `revoked-tab`, `legacy-powers` ; preuves initiales indexées en B §2. G-R1 renouvelle six parcours mobiles : stage, military, mechanic, counter-intel, strategist INTERVENE/PASS ; copies sous `step142G-R1/non-regression/` |

Les journaux sont expurgés ; ils ne constituent pas des captures intégrales de toutes les trames. Les assertions des conducteurs et les tests appariés N apportent les contrôles complémentaires. Un champ `PASS` isolé ou une capture ne suffit pas.

## 3. Historique des clôtures

| Lot validé | Exigences traitées | Résultats antérieurs conservés | Portée exacte |
|---|---|---|---|
| C | G01/G02 | 1 442 Vitest, 39 W, TS ; 14 scènes D/M, 42 PNG | Sept fixtures finales avec compteurs historiques déclarés ; pas sept nouvelles campagnes |
| D | G03/G04, Intel G10 | 1 452 Vitest ; 124 ciblés dont 39 W ; TS ; 12 scènes, 154 PNG | Six scènes, livraison/bonus/chaîne de contre-mesures et comparaison complète après reconnexion |
| E-R1 | G05/G06, recettes G10 | 1 471 Vitest ; 100 ciblés dont 39 W ; TS ; 26 scènes, 102 PNG | Treize classes/scénarios ; préconditions physiques déclarées. Refus d'autorisation initial conservé, puis reprise effectivement autorisée |
| F | G07/G08 | 1 534 Vitest, 140 ciblés, 39 W, TS ; 32 scènes, 100 PNG | Matrice 21 missions M et Chrome par famille ; six accusations et frontières. Groupes verts issus de plusieurs commandes, pas une unique campagne finale |
| G puis R1 | G09/G12 et défaut ACK | 1 545 Vitest, 75 client ciblés, 39 W, TS ; 24 scènes D/M + 6 parcours mobiles | Six durées et frontières, wrong/mixed, récupération ; test UX rouge réellement corrigé et réexécuté |

Les 39 W sont inclus dans la suite complète, jamais additionnés à son total. Les répétitions d'une même scène et les étapes avant correction ne sont pas comptées comme preuves finales supplémentaires. Dans E, les sections initiales BLOCKED sont historiques ; dans G, le FAIL initial est conservé mais remplacé, pour la source corrigée, par les preuves R1. Ce ne sont pas des FAIL actuels ouverts.

## 4. Matrice consolidée G01–G16

Chaque PASS ci-dessous porte sur la classe finie de B, pas toutes les permutations possibles. Le statut transversal de provenance G11 s'applique à la certification de l'ensemble sur la source actuelle ; il n'efface pas les exécutions historiques.

| ID | Attendu et preuves M / W / B | Desktop/mobile, robustesse et limites | Statut |
|---|---|---|---|
| G01 | Soldat ≥2 victoires/≤1 défaite ; Officier deux missions ; Général `min(floor(points/2),3)`. C : frontières 1/2 victoires, 1/2 défaites, 1/2 missions, points 0/1/5/6/7 ; finalisation réelle et PM indépendants | C D/M, snapshots restaurés ; M CAS final perdant/concurrent, W neuf Vérités dont propriétaire B. Compteurs antérieurs déclarés | **PASS PROUVÉ borné** |
| G02 | Espion découvert 0/1/2, Agent Double 0/3/4/5 armées sur huit ; Mécanicien trois armes même famille ou une par armée ; Saboteur contrefactuel +3/0 ; Stratège +3 seulement attaque annulée gagnante | C D/M, 141.W/Z ; contrefactuel SAB produit par vrai combat, charges/activation SAB B en S/Z ; comparaison secrète C/N. Pas huit manches fictives revendiquées jouées | **PASS PROUVÉ borné** |
| G03 | Première livraison Diplomate +1, bloquée +0, suivante +0, plafond8 ; protection −2 sur chaque attaquant | D `diplomat-deliveries`, `diplomat-cap`, `diplomat-multiple`, D/M ; revenus séparés ; contrôle sans protection M, deux attaquants réels B ; CAS livraison sans effet partiel | **PASS PROUVÉ** |
| G04 | FORCE brute construite5 ; priorité JAMMER→Espion→couverture→désinformation→vérité ; bloqué/faux/vrai ARMY et ROLE, une seule consommation | AI contre-couverture ; D contre-désinformation/JAMMER D/M ; N programmeur/cible/tiers, faux généré caché. JAMMER ne rembourse pas les charges d'activation | **PASS PROUVÉ sur chaînes nommées** |
| G05 | Planification autre acheteur/autre carte/plancher ; cumul des modificateurs ; épuisement ; débit unique | E `other-buyer`, `other-card`, `floor`, `cumulative`, `exhaustion` D/M : 0 au plancher, cumul2 ; dernier slot vide ; N concurrence ; passage de manche épuisée M uniquement | **PASS PROUVÉ borné** |
| G06 | Alternatives complètes, UNIVERSAL, trois emplacements distincts, chaque carte liée à la cible, familles, fusion/PM/alignement | E huit recettes D/M avec refus React ; AR branche lourde complémentaire et historique fusionné. Réutilisation refusée M/W, cases UI distinctes. R11 quantité0 exclue, pas 87 achats exigés | **PASS PROUVÉ par classes** |
| G07 | 21 prédicats ±, participation, récompense unique, cumul intermanches, Campagne parfaite simultanée refusée | F M21/21 ; B D/M par famille ; six vrais combats 3+3 et manche calme ; autres histoires déclarées. Campagne parfaite simultanée M, pas nouvelle scène B | **PASS PROUVÉ selon critère B par mécanisme** |
| G08 | ARMY/ROLE/BOTH corrects/fausses, solvabilité, cap8, fingerprint, récompenses de mission | F D/M six décisions + cap/insolvent/fingerprint, M deux combinées moitié correctes ; N secret/ACK/CAS ; ±1/±2 distingués des revenus | **PASS PROUVÉ borné** |
| G09 | Draft90, préparation30, marché20/tour, militaire30, accusation25 et Stratège indépendant, Vérité90 ; pas de renouvellement à reconnexion | G D/M six phases + market-pass/accusation-locked ; −1/+1/+0 ms ; même échéance après nouvel hôte restauré ; T/N courses et anciens timers ; pas calibration du décompte local pendant saut serveur | **PASS PROUVÉ mémoire isolée** |
| G10 | Carnet complet et état propre/charges/ressources/piles conservés après authentification/rejeu | D égalité `own`/`ownStacks`, champs carnet ; E 26 achats et 117 instances côté hôte ; F missions ; G R1 expiration/reprise. N CAS/idempotence ; histoire profonde arbitraire non exhaustive | **PASS PROUVÉ pour les reprises nommées** |
| G11 | Relier exigence, source exécutée, runner, état final et version de livraison | Liens/JSON/manifeste/hashes contrôlés en H ; sorties natives R1 disponibles. Anciennes campagnes Z non liées à une empreinte complète ; handler ACK commun modifié depuis, sans campagne intégrale sur source figée actuelle | **PARTIEL — MAJOR bloquant la certification de version actuelle** |
| G12 | Chaque interaction critique mobile et Vérité correcte/incorrecte/mixte | Z correcte16→5 desktop ; X correcte D/M ; G wrong−16→0 et mixed8→2 D/M ; C–F D/M, six mobiles renouvelés. Pas neuf clients mobiles × neuf manches, non exigés par B | **PASS PROUVÉ borné** |
| G13 | Révocation effective, refus ancien socket, pas de reconnexion concurrente automatique ; enveloppe locale non durable | Y/N trois onglets et ACK engagé ; indication inactive après signal existant. Sans signal, vue figée/ancien « Connecté » possible. 142B-R1 accepte seulement l'exploratoire supervisé | **PARTIEL pour certification plus large ; limitation acceptée uniquement dans la portée arbitrée** |
| G14 | Versions historiques conservées, absence d'invention de résultats inconnus | N reproduit volontairement les anciens oracles ; LH indisponible/partiel restauré en mémoire ; T/H histoire inconnue explicite. Compatibilité ne signifie pas confidentialité corrigée | **PASS des tests de compatibilité nommés ; BLOCKED pour assurance secrète historique globale** |
| G15 | Conformité au V1 original | Sources consolidées accessibles ; V1 autonome absent | **BLOCKED pour cette seule prétention documentaire**, pas nouveau défaut de règle |
| G16 | Lobby autonome et propriété persistante distribuée | Entrée B dans partie provisionnée prouvée Z ; lobby autonome absent ; scheduler isolé seulement, pas propriétaire distribué PG | **NOT TESTED/ABSENT/BLOCKED hors périmètre navigateur supervisé ; NO-GO déploiement** |

## 5. Phases, marché et missions : détail de couverture

| Interaction | Accès React et preuve | Résultat/limite |
|---|---|---|
| Création/provisionnement, attribution | Hôte isolé et factory réelle Z ; deux compositions de six spéciaux distincts + trois Soldats, trois joueurs/armée | Création par opérateur, pas lobby autonome Chrome. Union des neuf types sur A/B, pas neuf rôles tous uniques dans une même partie |
| Connexion et draft | Z : neuf sessions Chrome, SELECT_MISSIONS ; stage mobile renouvelé G-R1 ; G expiration draft | Paires admissibles privées, verrouillage, même deadline ; anciennes offres impossibles non réparées implicitement |
| PREPARATION et fin | Z 81 décisions par partie sauf une expirée B ; stage et G D/M | Pouvoirs optionnels passés au timeout, verrou authoritative ; pas de transition locale |
| Marché et construction | Z 18 achats par campagne, AM/AR/E ; mechanic D/M antérieur, mobile renouvelé | Coûts, énergie/pièces propres, recettes, sélection, refus, fusion et restauration réels |
| Stock officiel | Tests catalogue/stock dans runner R1 ; Z ouverture manches3/5 ; E inventaire117 | 87 définitions, 24 quantité0 ; 63/27/18/9 ; mélange catégoriel seed ; invendus conservés, seuls slots vacants réapprovisionnés, aucune défausse/recyclage. Tous exemplaires vérifiés côté hôte, pas affichés par React |
| Militaire | military B sept actions ; Z ATTACK/DEFENSE/EXERCISE/renforcée ; AI/D/F combats | Force authoritative, snapshots et transferts. Cycle des égalités et caps également M ; chaque configuration de combat n'a pas de nouvelle scène Chrome |
| Intervention Stratège | W/Z, G-R1 mobile INTERVENE/PASS ; G expiration commune indépendante | Contrefactuel et +3 calculés serveur, pas client ; annulation n'est pas combat gagné |
| Intel/carnet | AI/D et contre-Intel mobile renouvelé | Livraison différée privée, champs exacts, aucune provenance falsification ; pas de ressources adverses |
| Accusations | V/F et G timeout, verrou antérieur conservé | Confirmation, refus, replay original ; résolution économique différée |
| Vérité/final | X/Z/C/G | Huit réponses sans révélation, neuvième ou fallback → scoring/debrief/GAME_ENDED manche9 ; rangs authoritative et égalités ; aucun round10 |

Classes recettes : R00 sans ingrédient (E), R01 famille/R02 composant au choix (Z/AR), R03 arme liée OU deux composants (E/AR), R04 UNIVERSAL explicite (E), R05 alternatives arsenal (E), R06/R08 deux ingrédients liés séparément à la cible (E), R07 AIR+NAVAL+LAND distincts avec UNIVERSAL (AR/E), R09 même famille (E), R10 composant+deux armes (E). R11, trois armes sans famille, correspond à une définition quantité0 : absence de distribution justifiée, pas recette inventée pour compléter la preuve.

Missions inventoriées en F : `M_BUILD_01…06`, `M_COMBAT_01…05`, `M_INTEL_01…04`, `M_ECO_01…02`, `M_TEMPO_01`, `M_COLLECTIVE_01…03`, soit21. M : positif/négatif, PM2/3/4 indépendants, restauration, récompense non répétée. B : familles construction/combat/Intel/économie-tempo/accusations et les trois collectives, pas21 campagnes. La collective combats commence sans historique artificiel : six combats, deux participations du propriétaire, trois manches, gain3 unique. Les autres histoires synthétiques sont déclarées et ne deviennent pas des acquisitions Chrome passées.

## 6. Couverture des neuf rôles

| Rôle | Actions et effets couverts | Preuves et réserve |
|---|---|---|
| Soldat | Passif Force+1, renforcée, charge unique, score ≥2 victoires/≤1 défaite | Z/AS/C ; N141P compare versions, ACK et nombre de messages normal/renforcé ; pertes/limites M. Pas fuite de charge vers tiers |
| Diplomate | Protection, plusieurs attaquants, première pièce Intel, score secret | O/Z/AI/D/C ; charge, blocage sans bonus, plafond8 ; histoire inconnue explicitement bloquante pour calcul ancien |
| Espion | Contre-Intel ×1, soi autorisé, premier bloqué, charge perdue même sans Intel ; clandestin ×2, cibles distinctes ; score découvert | U/Q/AI/D/C ; N141U/Q, mobile contre-Intel renouvelé ; ordre de priorité et carnet réel, pas nouvelle cible donnée à la couverture |
| Agent Double | Couverture ×2/max1 par manche ; désinformation adverse ×1 ; faux serveur caché ; score | I/J/AI/D/C et N : ARMY/ROLE, bloqué/faux/vrai, provenance absente ; contrats manuels historiques exclus de l'assurance nouvelle |
| Mécanicien | Deux réductions composants, bypass d'une position WEAPON/HEAVY, autres exigences maintenues ; score armes | ME/AR/C/E, mobile renouvelé G-R1 ; coût, refus, ACK perdu, charge ; aucune permission arsenal inventée |
| Stratège | Trois plans, réduction1 minimum0, résultats positifs/sans effet ; intervention/passage, score contrefactuel | AM/E/W/Z, G-R1 mobile et G timeout ; cible/compteurs privés, ordre d'attaques admissibles seulement ; pas d'inférence PM côté React |
| Saboteur | Carte/joueur, économie, carte invendue attachée à instance ; militaire privé, réparation ; score contrefactuel | AM/Z/C/N139.C et141S ; charge/verrou même sans admissibilité sur nouvelle version ; propriétaire ne voit ni pile tirée ni réparation ; règles historiques conservées |
| Officier | Remplacement parmi missions revalidées serveur, bonus deux missions | R/Z/AS/C et N141R ; paquet admissible privé, ACK perdu/reconnexion ; mission remplacée et ancienne version conservées selon contrat |
| Général | Ordres ATTACK/DEFENSE/INTEL/EXERCISE, un Commandement au plus par manche, score plafonné3 | L/Z/AI/C, N141L ; publication sans auteur, compteur propre seulement. EXERCISE réalisé B ; autres correspondances contrôlées M, sans généraliser à quatre nouveaux parcours Chrome |

Les PASS par mécanisme et les preuves M complémentaires sont distingués. Une activation visible ne prouve pas seule son effet ; les effets ont leurs assertions finales ou économiques ci-dessus. Toutes les commandes inventoriées sont accessibles, mais cela ne suffit pas à certifier un parcours intégral sur une livraison identifiée.

## 7. Confidentialité, concurrence et versions

Surfaces examinées : projection propriétaire/cible/tiers, version, ACK/refus, événements/historiques accessibles, quantité/ordre des messages, reconnexion/restauration. N compare des mondes secrets nommés sans normaliser un incrément révélateur : 141P normal/renforcé ; 141S admissible/non admissible et avant/après réparation ; I/J valeurs générées ; Q/U/V/W/X décisions privées. C compare découvertes/contrefactuel ; D compare faux générés et livraisons ; F compare récompense de mission privée. Z vérifie neuf vues sans identité adverse/debrief avant la fin.

Le statut est **PASS PROUVÉ pour ces comparaisons**, pas absence universelle de canal temporel. Aucune nouvelle fuite n'est démontrée par H. L'origine de la falsification n'est jamais confondue avec la valeur légitimement reçue dans un carnet. La variation de présence liée à une vraie connexion n'est pas artificiellement effacée.

`AuthoritativeGameService.execute` reconnaît les commandId acceptés avant la version, prépare transitions et ledger, puis `compareAndSwap` unique ; conflit → vue fraîche et duplicate si le gagnant a enregistré le même ID. E/F/C et N couvrent perdant sans effet partiel, concurrence et rejouement. Chrome exerce la chaîne réseau réelle mais n'observe pas directement le CAS interne. Les exceptions de scoring/histoire inconnue ne sont pas rendues « réussies » par un état partiellement enregistré.

Le hub n'envoie de nouvelles projections qu'à la connexion active. Une commande engagée avant remplacement peut aboutir ; son ACK tardif est expurgé sur l'ancien socket et la nouvelle connexion récupère l'enveloppe originale. Fermeture tardive n'annule pas la nouvelle référence. Les tests 141Y et reconnection-network nomment ces cas, y compris sessions historiques.

R1 ne change pas ce contrat : `CommandRecovery.settle` exige le commandId courant, la même partie, vue/version cohérentes et un résultat exploitable. La seule ligne de production ajoutée efface le message générique **après** ce règlement. Un ancien ACK conserve l'attente courante ; les quatre observations foreign-ack R1 et les quatre observations wrong/mixed correspondantes le prouvent. Les deux reprises PREPARATION acceptée/jamais reçue par format terminent respectivement par duplicate et VERSION_CONFLICT, sans nouvelle intention.

Historiques : version immuable créée avant la partie, aucune migration/restauration qui reroule une identité ou convertit le catalogue. Les tests des anciens oracles sont verts parce qu'ils **reproduisent** leur contrat, pas parce qu'ils les corrigent. Les snapshots sans deadline n'en reçoivent pas à la connexion ; les anciens résultats manquants restent indisponibles/partiels. Aucune preuve nouvelle sur snapshot PostgreSQL réel.

## 8. Délais et absences

`MVP_DEADLINE_DURATIONS` lu : MISSION_DRAFT90000, PREPARATION30000, MARKET20000, MILITARY_PROGRAMMING30000, ACCUSATION_WINDOW25000, TRUTH_PHASE90000 ms. Fenêtres communes sauf Marché individuel ; intervention Stratège indépendante à même date. `decisionDeadline` ne projette que draft/préparation, timestamp authoritative, aucun remplacement de délai au login.

G-R1 démontre dans React D/M : avant expiration aucun effet ; date exacte fallback ; même date seconde exécution sans doublon ; restauration JSON dans nouvel hôte puis authentification ; Marché achat abordable ou passage, 117 instances ; accusation déjà passée non rejouée, passage Stratège gratuit ; huit Vérités sans révélation puis dernier absent finalisé, aucun timer final. Les nouvelles manches de préparation auxiliaire pour certaines fixtures sont parcourues par le service, **pas neuf manches Chrome supplémentaires**.

T et N complètent : CAS manuel/timeout, répété/obsolète, arrêt, restauration dépassée et huit absents jusqu'à fin. Horloge contrôlée serveur, durées inchangées ; décompte React indicatif non calibré pendant un saut virtuel. Ni panne réelle de90s ni restauration PG ne sont prouvées par ces scènes.

Séparation impérative : **A scheduler mémoire isolé validé ; B pas raccordé au lanceur historique ; C pas de propriété exclusive multiprocessus PostgreSQL démontrée.** A n'est une preuve ni de B ni de C.

## 9. Traçabilité et critères de certification

### Réserve G11 qui reste ouverte

Les journaux Z prouvent effectivement deux parties : A356 commandes/356 IDs uniques/356 acceptations ; B358 envois/357 IDs uniques/357 acceptations ; erreurs vides ; neuf joueurs par composition ; GAME_ENDED manche9 ;110 transitions automatiques chacune. Union : DIPLOMAT, SPY, DOUBLE_AGENT, MECHANIC, STRATEGIST, GENERAL, SOLDIER, SABOTEUR, INTEL_OFFICER. Ces PASS historiques sont conservés.

Cependant B §9 conditionne leur conservation pour une livraison à une source de production inchangée, et prévoit une reprise des deux campagnes si un changement pertinent survient. G-R1 a modifié `main.tsx`, handler commun des résultats de commandes de toutes phases. Son empreinte actuelle concorde avec R1, mais n'existait pas dans les suivis C–F ; aucun identifiant complet des sources/build client exécutés en Z n'est archivé dans les preuves examinées. Les12 empreintes antérieures G-R1 n'incluent pas ce fichier.

Les24 scènes et six mobiles R1 prouvent la correction et une forte non-régression ciblée ; elles ne sont pas une exécution intégrale A/B sur cette version. **La cohérence des scénarios est prouvée ; l'identification complète de la version ayant réussi le parcours intégral sur le client actuel ne l'est pas.** Une empreinte calculée aujourd'hui ne peut pas certifier rétroactivement les sources exécutées hier. Pas d'exigence nouvelle de signature cryptographique du runner ; il manque une liaison de version, déjà exigée par G11.

C'est une lacune de preuve MAJOR, pas une régression fonctionnelle établie, pas une raison de refaire tous C–G. La reprise minimale proposée cible uniquement les deux campagnes intégrales existantes sur sources figées, avec manifestes de livraison et sorties d'exécution liés.

### Grille de B §8 réévaluée

| Critère | Statut | Preuve et risque résiduel | Bloquant |
|---|---|---|---|
| Neuf joueurs × neuf manches sans saut | **PASS historique / PARTIEL source actuelle** | Z A/B, ledger110 ; liaison de version après R1 manquante | Oui, via G11 |
| Neuf types via ≥2 compositions légales | **PASS** | Union des rosters Z ; six spéciaux+trois Soldats par partie | Non |
| Pouvoirs/charges/verrous/résultats critiques | **PASS borné** | AI/AM/C/D et N, W et historiques nommés ; compteurs déclarés distincts d'actions jouées | Non dans grille finie |
| Marché, construction, économie par classes | **PASS** | AR/E, catalogue/stock M, N ; variantes de données ne sont pas87 achats requis | Non |
| Missions/progression/gain unique | **PASS** | F21/21 M et D/M par mécanisme, six combats réels | Non |
| Combats/défense/transferts/scores | **PASS borné** | Z/AS/C/D/F/G, contre-factuels W ; limites de combat également M | Non dans grille finie |
| Confidentialité des surfaces nommées | **PASS borné** | N/C/D/F ; nouvelles règles seulement, aucun FAIL actuel démontré | Non ; anciens oracles exclus |
| CAS/idempotence/rollback | **PASS M/W** | E/F/C/N ; pas garantie distribuée | Non dans banc mémoire |
| ACK perdu/reconnexion/ID stable | **PASS scénarios ciblés** | D/E/G-R1/U–Y, état entier et vraie enveloppe | G11 concerne encore la campagne complète actuelle |
| Timeouts/absents | **PASS mémoire isolée** | G/T/N ; six dates et dernier fallback | Non ; historique/persistant exclus |
| Desktop/mobile | **PASS ciblé** | C–G D/M, six mobiles R1, Z complet desktop ; fullmobile non imposé | Non dans grille B |
| Aucun défaut bloquant connu ouvert | **PASS du diagnostic** | Bug ACK corrigé ; aucun défaut nouveau démontré ; ne prouve pas absence absolue de bug | Non |
| Traçabilité vérifiable de version | **PARTIEL** | Liens/hashes/JSON concordants, liaison intégrale Z/source actuelle absente | **Oui** |
| Multi-onglets et limite silencieuse | **PARTIEL pour certification au-delà de l'exploration** | Y/N autorité préservée ; 142B-R1 accepté seulement exploration supervisée | Portée à valider, aucune extension d'acceptation implicite |
| Historiques/V1/persistance | **BLOCKED hors périmètre** | Contrats anciens non sécurisés rétroactivement, original absent, PG non vérifié | Oui si inclus dans la promesse ; exclus du banc nouveau sécurisé |

La grille n'exige ni toutes les permutations de pouvoirs ni une preuve absolue de tous les canaux temporels ; leur absence n'est pas ajoutée comme nouvel obstacle. Elle exige néanmoins une version identifiable et des limitations approuvées. **Un GO CONDITIONNEL ne remplacerait pas la preuve obligatoire G11 manquante : NO-GO exhaustif conservé.**

## 10. Verdicts et réserves

1. **GO exploratoire supervisé**, nouvelles parties sécurisées en mémoire, catalogue officiel opt-in, provisionnement opérateur, limites déjà arbitrées maintenues.
2. **NO-GO certification navigateur exhaustive de la version actuelle** : G11 non complètement clos après changement pertinent du handler commun ; acceptation de révocation silencieuse bornée à l'exploration. Aucun nouveau FAIL moteur, réseau ou navigateur déclaré par cet audit statique. Les validations C–G restent valides dans leurs périmètres.
3. **NO-GO exploitation publique persistante multiprocessus** : propriétaire exclusif du scheduler/sessions/diffusion non démontré ; scheduler historique non raccordé ; pas de validation PostgreSQL réelle dans cette campagne. CAS et INSERT unique ne suffisent pas à ces garanties. Aucun travail persistant engagé.

Réserves non transformées en corrections implicites : intention en mémoire perdue après destruction complète de page ; notification de révocation non spontanée ; ancien historique inconnu ; oracles des versions manuelles ; V1 autonome absent ; lobby autonome absent ; captures et journaux expurgés non équivalents à une trace exhaustive ; fixtures de seuils/possessions déclarées. Les combinaisons non parcourues restent non prouvées, sans être assimilées à des défauts.

## 11. Backlog minimal proposé — non exécuté

| Priorité / proposition | Travail minimal | Preuve et critère de clôture | STOP |
|---|---|---|---|
| **P1 certification — 142.I : liaison de version et campagne intégrale finale** | Figer une version complète identifiable (révision et état des modifications, ou manifeste SHA-256 complet des sources/configurations réellement chargées), versions outils et paramètres expurgés. Rejouer les deux conducteurs A/B existants sur cette source après R1 ; pas reprise arbitraire de C–G | Deux vraies campagnes Chrome neuf clients/neuf manches, neuf types via deux rosters ; GAME_ENDED, scores, confidentialité, ledger/transitions et récupération ; sortie runner/journaux/manifeste liés au même identifiant. Garder les preuves mobiles C–G/R1 sauf divergence. Tous résultats obligatoires verts, aucun effet doublé | Refus d'exécution ; fuite, défaut CAS, changement moteur/protocole/règle nécessaire. Reproduction conservée, pas affaiblissement des tests |
| **Décision de portée avant verdict final** | Définir explicitement si la certification demandée reste supervisée et accepte l'absence de notification spontanée dans cette portée. 142B-R1 n'autorise pas automatiquement une exploitation publique | Mention explicite dans le périmètre certifié ; maintien des refus révoqués, aucune nouvelle projection ni reconnexion concurrente automatique | Toute nouvelle promesse de notification exigerait arbitrage séparé ; aucune correction protocolaire ici |
| **P2 après I — validation indépendante finale** | Relecture de grille, source figée, preuves nouvelles et conservées ; vérifier que le périmètre accepté correspond au verdict | Chaque critère obligatoire relié à une preuve ; aucun FAIL/PARTIEL interne restant. GO éventuellement proposé, jamais automatique | Nouveau manque obligatoire ou contradiction LOCKED |
| **Séparé, non navigateur** | Cadrer éventuellement un audit d'architecture persistante ; obtenir V1 pour conformité originale si demandée | Nouveau mandat et environnement dédié ; NO-GO multiprocessus inchangé jusque-là | Aucun accès PG partagé ou chantier scheduler implicitement autorisé |

Pas de nouveau P0 fonctionnel démontré. Le premier lot est un comblement de preuve justifié par R1, pas une réimplémentation. Aucun test21parties/87achats ou campagne mobile intégrale n'est ajouté arbitrairement. Aucun lot142.I exécuté pendant H.

## 12. Isolation et arrêt

H n'a lancé ni Vitest, TypeScript, Playwright, Chrome, serveur, requête PostgreSQL, connexion aux parties, ni contrôle de leurs processus/listeners. Aucune migration, dépendance, règle, donnée, configuration, test, source de production, scheduler ou persistance modifié. MAIN/TEST n'ont subi aucune interaction.

Les affirmations antérieures «3102/5174 libres», «aucun processus résiduel» et PID historiques conservés restent des **preuves de nettoyage de G-R1**, pas des observations renouvelées par H. Aucun processus H de test n'a été créé, donc aucun nettoyage de serveur ou navigateur n'a été nécessaire. Aucun accès PostgreSQL.

**Seul fichier créé : `docs/audits/CERTIFICATION-NAVIGATEUR-FINALE-142H.md`. Aucun système d'exécution modifié. STOP après ce rapport, en attente de validation explicite.142.I et chantier persistant non engagés.**
