# 142.B — Readiness de certification navigateur

8 novembre 2026. **Audit statique terminé, soumis à validation.** Seul ce rapport est créé. Aucune exécution Vitest, TypeScript, WebSocket ou Chrome, aucun serveur lancé, aucune lecture PostgreSQL.

## 1. Synthèse et périmètre proposé

**GO exploratoire supervisé maintenu ; NO-GO certification fonctionnelle complète du navigateur à ce stade ; NO-GO persistant multiprocessus maintenu indépendamment.** Les preuves montrent deux parties Chrome légales de neuf joueurs et neuf manches, puis des effets ciblés supplémentaires. Elles ne prouvent pas toutes les branches critiques, tous les résultats de missions ni la réaction React à chaque expiration.

Aucun défaut actuel de production nouvellement démontré. Une lacune de preuve n'est pas une règle manquante ni un bug établi. Les anciens oracles conservés par version sont, eux, des risques réels documentés, qui excluent ces versions d'une certification de confidentialité des nouvelles parties.

Périmètre de certification recommandé, **à approuver** : nouvelles parties à version sécurisée `ANT_MVP_1_PRIVATE_SABOTAGE`, catalogue officiel opt-in, provisionnement opérateur, serveur mémoire unique et Chrome local desktop/mobile. La création autonome de lobby, PostgreSQL, la propriété distribuée, la survie durable d'une intention locale après destruction de page et la notification spontanée d'un onglet révoqué restent des exclusions explicites. Ce rapport ne les transforme pas en fonctionnalités réalisées.

« Complète » doit désigner une liste finie d'exigences et de branches acceptée, pas une promesse d'absence de tout canal temporel ni un produit cartésien de toutes les parties possibles. Les exclusions et critères ci-dessous sont des propositions de certification, **pas des décisions LOCKED nouvelles**.

## 2. Sources et vérification des preuves

### Sources lues et confrontées

| Source | Usage dans cet audit |
|---|---|
| [141.Z](CAMPAGNES-CHROME-MVP-141Z.md), journaux A/B, traces et captures | Parcours complet, compositions, ledger et limites initiales |
| [142.A](COUVERTURE-EFFETS-MVP-142A.md), matrices L01–L20, journaux et résumés | Effets ajoutés, fixtures déclarées, limites finales et incidents de test |
| [141.T](AUDIT-COUVERTURE-MVP-141T.md) | Inventaire des interactions ; ses manques U–Y sont datés et ne sont pas réintroduits comme manques actuels |
| [141.U](../ux/CONTRE-RENSEIGNEMENT-ESPION-141U.md) | Contre-Intel, confidentialité et récupération |
| [141.V](../ux/ACCUSATIONS-ACK-RECONNECT-141V.md) | Accusations, passage et ACK perdu |
| [141.W](../ux/STRATEGE-ACK-RECONNECT-141W.md) | Intervention, passage, timeout et contrefactuel |
| [141.X](../ux/INSTANT-VERITE-ACK-RECONNECT-141X.md) | Vérité, finalisation, récupération et 141X-R1 |
| [141.Y](../ux/CONNEXION-ONGLET-REVOQUE-141Y.md) | Révocation constatée, reprise volontaire et limite silencieuse |
| [Journal LOCKED](../decisions/DECISION-LOG.md), M2.1/2/3/4/5/6/6.1/7/8/8.1/9/12/13, [WebSocket](../technical/WEBSOCKET-CONNECTIONS.md) | Contrats applicables, priorités, versions et limites de transport |
| game-data, game-core, protocol, service authoritative et client actuels | Comparaison des règles, projections et raccordements avec les assertions |
| Tests nommés dans l'index ci-dessous | Identification de l'assertion réelle, non simple présence d'un fichier |

Hiérarchie : décision LOCKED postérieure applicable à la version, contrat consolidé, code comme constat, rapport comme preuve d'exécution antérieure. M2.7 est complété par M2.13 pour défense/alignement ; M2.8 par M2.8.1 ; le contrat manuel M2.6.1 est versionné par I/J ; dénominateur 24 de M2.10 remplacé par M2.13/141X-R1 ; décisions 138/139 remplacent les réserves anciennes sur draft et sabotage invendu. **Aucune contradiction mécanique LOCKED non résolue identifiée dans le périmètre examiné.** Le cahier V1 autonome reste introuvable dans les sources locales identifiées ; aucune conformité intégrale à son original n'est affirmée.

### Contrôles statiques effectivement effectués

- **32 liens locaux** des huit rapports principaux : tous leurs chemins existent.
- `artifacts/step142A/` : **189 fichiers**, dont **148 PNG** à signature PNG valide et **40 JSON** lisibles. Ces nombres incluent les copies de non-régression : ils ne mesurent ni le nombre de parties ni la couverture fonctionnelle.
- **30 journaux d'effets** : 15 scénarios × deux formats, tous avec `result: PASS`, au moins une capture associée. Noms des scénarios et valeurs confrontés au code des tests ; pas de PASS déduit de la seule image.
- Journaux 141.Z : A `outcome: PASS`, erreurs vides, **356 commandes/résultats**, **356 acceptations** ; B **358 commandes/résultats**, **357 acceptations**. Deux compositions complémentaires, union des neuf types de rôles, chacune GAME_ENDED manche 9 et **110 transitions** dans les résumés authoritative.
- Résumé recettes 142.A : seed 294, source manche 5/final manche 6, **117 instances uniques**, 20 PM cartes et alignement 1 conservé. Concordance avec les assertions du navigateur et de l'hôte.
- Captures examinées pendant cet audit : onglet révoqué mobile Y et recette Jugement Dernier mobile 142.A. Elles confirment le rendu annoncé, pas à elles seules le calcul ou les droits réseau.

Les **1 430 Vitest, 262 ciblés, 39 réseau, 36 Chrome et TypeScript réussi** restent des résultats antérieurs rapportés, validés par l'utilisateur et cohérents avec le manifeste `artifacts/step142A/verification-results.json`. Ils ne sont ni recalculés ni réexécutés ici. Les 39 réseau sont inclus dans les 1 430, les relances Chrome ne sont pas additionnées aux 36 scénarios distincts.

Limite de traçabilité : le manifeste est un résumé, pas un rapport indépendant signé du runner ; toutes les sorties brutes, traces réseau intégrales et empreintes des sources au moment des campagnes ne sont pas archivées. Les journaux expurgés omettent volontairement les payloads secrets. Le dossier permet de confronter scénario/assertion/résultat, pas de rejouer rétroactivement l'exécution depuis des captures. Les incidents intermédiaires restent dans `artifacts/step142A/incidents-outillage.md`.

### Index des preuves exactes

Les références suivantes s'appliquent à toute la matrice. `D/M` désigne desktop et mobile, pas neuf clients mobiles simultanés.

| Réf. | Assertion/source et artefact associé |
|---|---|
| Z | `tests/browser/campaigns141z.browser.mjs`, test « 141Z campaign A/B: nine React sessions and nine real rounds » ; `artifacts/step141Z/{A,B}/journal.json`, `authoritative-summary.json`, `final.png`, A `final-restored.png` |
| AI | `tests/browser/intel-effects142.browser.mjs`, test paramétré « 142A delivered effect … » ; `artifacts/step142A/{desktop,mobile}/<scénario>/journal.json`, `01-confirmation.png`, `02-programmed.png`, `03-notebook-player-*.png` ; scénario general ajoute `04-commandment.png` |
| AM | `tests/browser/market-effects142.browser.mjs`, « unsold physical sabotage, failed then applied planning and economic results » ; mêmes racines, `/market/journal.json`, captures 01 à 06, dont `03-planning-no-effect.png` et `06-sabotage-applied.png` |
| AS | `effect-scores142.browser.mjs` + `effect-score-server142.test.mjs` ; `/scores/journal.json`, `authoritative-summary.json`, `02-final.png` ; assertions rolePM 3/3/1 et missionsPM 4 |
| AR | `recipe-effects142.browser.mjs` + `recipe-server142.test.mjs` ; `/recipes/journal.json`, `authoritative-summary.json`, captures 01 à 04 ; refus INVALID_RECIPE sans mutation, cartesPM 6→10→20, replay et 117 instances |
| ME | `tests/browser/mechanic.browser.mjs`, test achat normal/bypass/refus/ACK ; `artifacts/step142A/non-regression/mechanic-{desktop,mobile}/`, captures `03-refus.png`, `05-reconnexion.png`, `06-charge-epuisee.png` |
| LH | `tests/browser/legacy-powers.browser.mjs` et `legacy-power-server.test.mjs` ; `artifacts/step142A/non-regression/legacy-{desktop,mobile}/{partial,unavailable}/verification.json`, captures loaded/reconnected Stratège/Saboteur |
| U | `counter-intel.browser.mjs`, « private counter-intelligence, refusal, lost ACK and restore » ; `artifacts/step141U/{desktop,mobile}/01-confirmation.png`, `02-refused.png`, `03-reconnected.png` ; rapport U §6 |
| V | `accusation.browser.mjs`, accusation combinée/passage ; `artifacts/step141V/{desktop,mobile}/{accuse,pass}/` trois captures ; rapport V §7 |
| W | `strategist.browser.mjs`, intervention/passage ; `artifacts/step141W/{desktop,mobile}/{intervene,pass}/` trois captures ; `strategist-recovery141.test.ts`, « uses real counterfactual WIN/DRAW/LOSS… » |
| X | `truth.browser.mjs`, early/last ; `artifacts/step141X/{desktop,mobile}/{early,last}/04-final.png` et trois captures de confirmation/refus/reconnexion ; rapport X §6 |
| Y | `revoked-tab.browser.mjs`, three-tabs/lost-ack ; `artifacts/step141Y/{desktop,mobile}/{three-tabs,lost-ack}/` ; `connection-status141.test.ts` |
| N | `apps/server/src/official-market-network.test.ts` : suites nommées 141U/V/W/X/Y, 141P/R/S, 141I/J/L, 139.C et scheduler 135.C/139.B ; `reconnection-network.test.ts` ; résultat 39/39 consigné dans 142.A et son manifeste |
| R | `packages/game-core/src/recipes-step113.test.ts` : trois familles, jokers, alternatives, cartes liées, historique/PM/alignement, CAS ; tests catalogue et stock officiels |
| H | `collective-combat-history.test.ts` : 3+3, six en une manche, participation, récompense unique, historique inconnu ; `regressions-step104.test.ts` : Campagne parfaite simultanée ; `complete-game.test.ts` : sept parcours/finalisation ; `finalization.test.ts` |
| D | `deadlines.test.ts`, `isolated-scheduler.test.ts`, `mission-timeout139.test.ts`, `strategist-timeout.test.ts` ; N tests d'expiration à 24 999/25 000 et 89 999/90 000 ms, ancien timer, absence, restauration et arrêt |

## 3. Matrice consolidée des phases et interactions

Six niveaux séparés : **M** moteur/service, **W** vrai WebSocket, **B** React/Chrome, **C** confidentialité, **A** reconnexion/ACK perdu, **H** compatibilité historique pertinente. **P = PASS PROUVÉ pour le scénario borné référencé**, **p = PARTIEL**, **N = NOT TESTED**, **b = BLOCKED**, **F = FAIL**. « — » : hors objet, jamais un PASS. Un P ne prétend pas à toutes les combinaisons. Les P d'exécution sont antérieurs, confortés statiquement ici ; aucun nouveau résultat dynamique.

| Interaction / exigence authoritative | 141.Z → 142.A et preuve | M/W/B/C/A/H | Statut consolidé et limite |
|---|---|---|---|
| Création/lobby/invitation autonome | Z provisionné par opérateur ; aucune UI ajoutée | p/N/N/p/—/— | **NOT TESTED / fonction absente** pour autonomie ; exclue du supervisé |
| Neuf connexions et identités privées | Z neuf contextes, trois armées ×3, six spéciaux +3 Soldats | P/P/P/P/P/p | **PASS PROUVÉ Z**, pas une sélection publique de rôles |
| Distribution/offres/choix de missions | Z neuf choix React ; options serveur, exactement deux/max une collective | P/P/P/P/P/P | **PASS PROUVÉ Z, stage.browser, N 139.B/N**, pas encore toutes réussites de mission |
| MISSION_DRAFT expiration 90 s | Réseau 139.B, pas attente Chrome manquants dans Z/A | P/P/p/P/P/p | **PARTIEL D/N**, rendu après fallback non clos |
| PREPARATION : pouvoirs avant ready, passage irréversible | Z neuf manches ; B manche9 un absent silencieux ; U et N | P/P/P/P/P/P | **PASS PROUVÉ Z/U** pour ces parcours |
| Deadline affiché sans prolongation | Draft/préparation uniquement, dates projetées et indicatives | P/P/P/P/P/p | **PASS PROUVÉ stage.browser/N** ; échéances historiques absentes non inventées |
| Marché officiel 87/117, 63/27/18/9, seed et opt-in | Z nouvelles parties ; AR contrôle117 ; R/data | P/P/P/P/P/P | **PASS PROUVÉ** structure/stock et cartes représentatives ; pas 87 achats Chrome |
| Slots 7/6 puis +3/+1, invendus/vacants | Z neuf manches ; AM même instance invendue ; AR manche5→6 | P/P/P/P/P/P | **PASS PROUVÉ Z/AM/AR/R**, épuisement surtout moteur |
| Achat standard/coût/ressources/PM | Z : 18 achats par partie ; AM coût1 ; AR coût3/0 | P/P/P/P/P/P | **PASS PROUVÉ Z/AM/AR/N** |
| Refus recette/solde/tour, aucune mutation | AR recette incomplète ; ME ; N et R | P/P/p/P/P/P | **PARTIEL** : pas toutes raisons de refus matérialisées Chrome |
| Recettes simples/alternatives/UNIVERSAL | Z armes simples ; AR branche2 lourde et trois armes distinctes | P/P/p/P/P/P | **PARTIEL AR/R** : même famille, cartes liées, alternatives restantes à couvrir |
| Fusion/consommation/PM/alignement | AR pile16 PM, six consommées, alignement1 côté hôte | P/P/P/P/P/P | **PASS PROUVÉ AR/R**, Chrome ne reçoit pas l'historique interne intégral |
| Sabotage carte jusqu'au premier achat valide | AM passage manche1 puis achat même exemplaire manche2 | P/P/P/P/P/p | **PASS PROUVÉ AM/N139.C**, trois manches/refus/CAS/autoachat principalement réseau/moteur |
| Programmation sept actions, engagement/débit à révélation | Z attaque/défense/Intel ARMY/exercice ; military.browser/N 141.B toutes7 | P/P/P/P/P/P | **PASS PROUVÉ** de programmation ; tous effets ne se déduisent pas de ce P |
| Combats réels, défense, transfert et limites | Z B DEFENDER_WIN ; AI Diplomate ; AS Soldat | P/P/p/P/P/p | **PARTIEL H/soldier141** : égalités cycliques, limites simultanées pas toutes Chrome |
| Intel militaire et clandestin, différé, carnet privé | Z un Intel ; AI trois types clandestins, ARMY/ROLE falsifiés | P/P/P/P/P/P | **PASS PROUVÉ AI/N** pour valeurs testées ; Force non nulle à compléter |
| Chaîne de contre-mesures | AI Espion+couverture et JAMMER+Espion+couverture | P/P/p/P/P/p | **PARTIEL AI**, désinformation après blocage absente du nouveau Chrome |
| Accusation ARMY/ROLE/BOTH, passage, résolution | Z BOTH+passes ; V BOTH/pass avec ACK ; moteur simple/combinée | P/P/p/P/P/P | **PARTIEL V/N/H** : résolution chiffrée succès/échec simple/combinée pas toutes Chrome |
| Intervention/passage Stratège et charge | Z une annulation/8passes ; W vraie attaque/ACK | P/P/P/P/P/P | **PASS PROUVÉ Z/W/N** ; résultat contrefactuel jamais calculé client |
| Accusation/Stratège expiration commune 25 s indépendante | W/V et N fallback sans charge | P/P/p/P/P/P | **PARTIEL D/N**, réaction UI complète à expiration à vérifier |
| Fin de manche, revenus et resets 1–8 | Z PREPARATION9 manches et110transitions ; AM/AR traversée réelle | P/P/P/P/P/p | **PASS PROUVÉ Z**, revenus exacts/plafonds et resets exhaustifs surtout nine-rounds/D |
| Manche9 → Vérité, pas manche10 | Z deux campagnes ; AS fin ciblée | P/P/P/P/P/p | **PASS PROUVÉ Z/AS/X** |
| Vérité huit hypothèses, confirmation/refus/rejeu | Z 9 formulaires, Xearly/lastACK | P/P/P/P/P/P | **PASS PROUVÉ Z/X/N**, choix acceptés non réexposés selon contrat |
| Scoring brut→PM et égalités | Z16→5 ; AS seuils3/3/1 ; X ; complete-game incorrect/mixte | P/P/p/P/P/p | **PARTIEL** branches de scores hors nominal et passifs restants |
| Finalisation unique/fallback90s | Z finalisation unique ; N X dernier absent puis GAME_ENDED | P/P/p/P/P/p | **PARTIEL D/N/X** : tous modes d'expiration pas Chrome |
| Débrief et restauration finale | Z A-R classement/score identiques ; Xnouvelonglet | P/P/P/P/P/p | **PASS PROUVÉ Z/X**, restauration mémoire ; PostgreSQL non inclus |
| Versions/vues en désordre et changements de session | view-sync/CommandRecovery, U–Y et N | P/P/P/P/P/p | **PASS PROUVÉ** pour contextes/ACK étudiés, pas stockage durable de l'enveloppe après reload |
| CAS, concurrence, rejeu, absence d'effet spéculatif | Z ledger ; Nmondesappariés/ACKtardif ; R/H service | P/P/p/P/P/p | **PASS PROUVÉ M/W**, **PARTIEL B** pour toutes courses simultanées |
| Révocation multi-onglets | Ytroisonglets/ACK et N ; Zcomplémentmobile | P/P/P/P/P/P | **PASS PROUVÉ après signal** ; silence = limite C, §7 |
| Réserves privées, rôles/armées, programmations/carnets | Z neuf vues propres, AIcléslivraison, Ntracesappariées | P/P/P/P/P/p | **PASS PROUVÉ scénarios ciblés** ; pas preuve universelle de canaux temporels |
| Historiques Marché indisponibles/partiels | LH et nouvelles copies 142.A | P/P/P/P/P/P | **PASS PROUVÉ LH**, aucune reconstitution fictive |
| Historiques Diplomate/combats inconnus | H blocage explicite et rollback | P/P/N/P/p/P | **PARTIEL navigateur** ; blocage moteur prévu, pas données effacées |
| Arrêt/reprise PostgreSQL et plusieurs processus | Pas de preuve dans Z/A, explicitement exclus | p/N/N/p/N/p | **BLOCKED dans ce périmètre** ; architecture E, NO-GO indépendant |

## 4. Neuf rôles : actions et passifs séparés

| Rôle / contrat | Z → A ; preuve exacte | M/W/B/C/A/H | Statut résiduel |
|---|---|---|---|
| SOLDIER +1 Force, boost +2×1 coût attaque inchangé | Z : boost annulé ; ASdeuxièmevictoire/3 PM ; soldier141comparaison ±boost | P/P/P/P/P/P | **PASS PROUVÉ action/seuil positif** ; score0 à 1 victoire ou2défaites non prouvé Chrome |
| DIPLOMAT protection×1/−2 à tous attaquants de cible | Z : programmation ; AI diplomat défaite/transfert ; diplomat141multiattaquants | P/P/P/P/P/p | **PASS PROUVÉ cas unique**, **PARTIEL simultané** |
| DIPLOMAT premier Intel livré +1pièce, une fois / plafond 8 | Intel Z possible, pas assertion dédiée ; deliverIntel/M2.12 | p/p/N/p/p/p | **NOT TESTED navigateur dédié**, manque de preuve exacte du bonus |
| DIPLOMAT final3 PM sauf attaque alliée, historique connu | Z3 PM ; Hancieninconnu/true/false | P/p/p/P/p/P | **PARTIEL** négatif et ancien inconnu Chrome |
| SPY contre-Intel×1, soi/autre, charge immédiate | UACK/refus ; AIcounter blocage1/2 | P/P/P/P/P/P | **PASS PROUVÉ borné** ; soi testé M / client, Chrome cible adverse |
| SPY clandestin×2 cibles différentes, 1/manche | Z mobileprogrammation ; AIclandestine3typeslivrés | P/P/P/P/P/P | **PASS PROUVÉ livraison** ; épuisement/deuxièmecible surtout M/W |
| SPY final3 PM si rôle découvert au plus une fois | finalRolePM ; Zchoix corrects conduisent au négatif, sans assertion de seuil dédiée | p/p/p/p/p/p | **PARTIEL**, positif et frontière1/2 non clos Chrome |
| DOUBLE_AGENT couverture×2 et désinformation×1, faux généré | Z : couverture sans déclenchement ; AIcover/disinformationARMY/ROLE ; N I/J | P/P/P/P/P/P | **PASS PROUVÉ nouvelles versions**, anciens oracles exclus |
| DOUBLE_AGENT final armée devinée < moitié (+2), personne (+1) | CodefinalRolePM ; Zneprouvepasfrontières | p/p/p/p/p/p | **PARTIEL**, scénarios0/<moitié/égalité/majorité absents Chrome |
| MECHANIC deux réductions composants payants | MEcoûts réels/compteurs0 ; Z mobile puis A D/M | P/P/P/P/P/P | **PASS PROUVÉ ME** |
| MECHANIC bypass1 exigence×1, WEAPON/HEAVY uniquement | MErefus0ingrédient puis un valide, replay sanscharge | P/P/P/P/P/P | **PASS PROUVÉ ME/R**, ne prouve pas chaque carte |
| MECHANIC final3 PM trois armes même famille ou une/armée, consommées incluses | CorefinalRolePM/R ; ARacheteurStratège, pas Mécanicien | p/p/N/p/p/p | **NOT TESTED Chrome du bonus**, ne pas confondre recette Jugement et score Mécanicien |
| STRATEGIST planification×3, 1/manche, −1min0 | Zprogrammée ; AM : passage NO_EFFECT puis APPLIED (?conomie 1 / charge restante 1) | P/P/p/P/P/P | **PARTIEL branches prix z?ro / autre acheteur / autre carte**, positives/pass prouvées |
| STRATEGIST intervention×1/pass/bonus3 si contrefactuelWIN | Z A : r?le 0 / B : r?le 3 ; W cas WIN/DRAW/LOSS serveur | P/P/P/P/P/P | **PASS PROUVÉ W/Z borné** ; tous modificateurs combinés non exhaustifs |
| SABOTEUR Marché2max/jetons partagés, carte/joueur+1 | Z B : joueur ; AM carte invendue/replay/appliqué | P/P/P/P/P/p | **PASS PROUVÉ branches exercées**, cumul modificateurs et caséchec détaillés surtout moteur |
| SABOTEUR militaire nouvelle tentative même sans pile, round/target seuls | Z B : tentative+réparation ; military-sabotage.browser/N S | P/P/P/P/P/P | **PASS PROUVÉ nouvelles règles**, ancienoracleconservé |
| Réparation propriétaire PREPARATION, coût1 | ZB ; repair.browser, N141D | P/P/P/P/P/P | **PASS PROUVÉ cas valides/refus/récupération**, aucune info réparation au Saboteur |
| SABOTEUR final3 si effet change victoire en non-victoire | Corecontre-factuel ; Ztentative réparée ne prouve pas bonus | p/p/N/p/p/p | **NOT TESTED Chrome positif/négatif dédié** |
| GENERAL ordre4choix, public sansauteur, unpoint/manche parallié | Z : EXERCISE ; AI general : un point, AS paire de deux points→1PM ; general141quatre ordres | P/P/p/P/P/P | **PARTIEL Chrome autresordres/plafond6 points→3 PM** |
| INTEL_OFFICER remplacement×1 admissible/revalidé | Z B : remplacementM_TEMPO01+2 PM ; officer.browser/N R | P/P/P/P/P/P | **PASS PROUVÉ interaction** |
| INTEL_OFFICER finaldeux missions→3 PM | AS2missionsterminées/4 missionsPM+3rolePM | P/p/P/P/P/p | **PASS PROUVÉ seuil positif fixture**, une mission déjà acquise, négatif et deux accomplissements complets non prouvés ensemble |

Les « p » des passifs indiquent des preuves partielles/génériques : présence de `finalRolePM` et suite verte n'établissent pas une couverture de toutes ses frontières. Aucun bonus ne doit être rendu visible avant la phase autorisée pour faciliter un futur test.

## 5. Inventaire fini des missions et recettes

### Missions : ne pas confondre déclencheur et récompense observée

Référence exacte : `missionSatisfied` puis `evaluateAndRewardMissions` dans game-core ; définitions/PM dans `MISSIONS_V1`. **Tous les prédicats sont codés, mais la couverture indépendante de chacun n'est pas démontrée par cette seule présence.** H apporte des assertions dédiées sur les deux anomalies historiques ; AS n'invente pas le premier accomplissement.

| Mission | Déclencheur authoritative | Preuve navigateur dédiée de récompense |
|---|---|---|
| M_BUILD_01 | Chaîne composant→arme→lourde | **NOT TESTED** : ARlourde via2composants ne prouve pas chaîne |
| M_BUILD_02 | Trois armes mêmefamille | **NOT TESTED** pour récompense, même si matchingR testé |
| M_BUILD_03 | Trois armes distinctes AIR/NAVAL/LAND | **NOT TESTED** récompense ; AR recette similaire ≠ mission sélectionnée |
| M_BUILD_04 | Deux lourdes | **NOT TESTED** |
| M_BUILD_05 | Arsenal interdit construit | **NOT TESTED** récompense ciblée ; ARachatseulinsuffisant |
| M_BUILD_06 | Trois sommets arme ou supérieur | **NOT TESTED** récompense ciblée |
| M_COMBAT_01 | Une victoire | **PARTIEL AS** : mission déjà récompensée au chargement, pas accomplie par le test |
| M_COMBAT_02 | Deux victoires | **PARTIEL AS** : secondevictoire vérifiée, mission sélectionnée/récompense non exigée pour le Soldat |
| M_COMBAT_03 | Deux victoires attaquant | **NOT TESTED** récompense ciblée |
| M_COMBAT_04 | Deux victoires défenseur | **NOT TESTED** récompense ciblée |
| M_COMBAT_05 | Troisièmevictoire avantdeuxièmedéfaite, simultanérefus | **NOT TESTED Chrome**, assertionsH dédiées moteur conservées |
| M_INTEL_01 | Deux Intelreçus | **NOT TESTED** récompense ciblée ; AI répartit les réceptions entre joueurs |
| M_INTEL_02 | Troisreçus/deux types | **NOT TESTED** récompense ciblée |
| M_INTEL_03 | Une accusationcombinéeréussie | **PARTIEL ZB** accusation exercée ; assertion précise mission/récompense absente |
| M_INTEL_04 | Deux accusationsréussies | **NOT TESTED** |
| M_ECO_01 | Trois tiersconstruits | **NOT TESTED** récompense ciblée |
| M_ECO_02 | ≥7pièces et ≥4énergies | **NOT TESTED** assertion ciblée de récompense, ne pas déduire d'un solde final |
| M_TEMPO_01 | Deux EXERCISErésolus | **PASS PROUVÉ ZB/AS**, missionsPM2 puis4 dans AS avec antécédent déclaré |
| M_COLLECTIVE_01 | Six combatscumulés et deux participations | **NOT TESTED Chrome**, H assertions3+3/participation/idempotence |
| M_COLLECTIVE_02 | Cinq lourdesglobales et unepropre | **NOT TESTED Chrome** |
| M_COLLECTIVE_03 | Huit essaisIntelglobaux et deuxpropres, bloquésinclus | **NOT TESTED Chrome** |

« NOT TESTED » ici signifie **preuve navigateur dédiée non identifiée**, pas affirmation que la mission n'a jamais été exercée fortuitement. Les tests d'offres et de remplacement ne valident pas les 21 prédicats de récompense. La future grille doit exiger un inventaire assertion par assertion des positifs/négatifs moteur, puis des représentants réseau et Chrome par famille de mécanisme. Demander 21 parcours Chrome complets distincts n'est pas techniquement nécessaire si l'équivalence de restitution est justifiée et acceptée.

### Classes de recettes/construction

| Classe | Preuve actuelle | Écart restant |
|---|---|---|
| Sansingrédient/composant et ACTIVE_CARDsimple | Z/AM/ME | PASSborné |
| ACTIVE_CARDfamille et UNIVERSAL substitut | Z armes ; AR2composants+3armes dont2UNIVERSAL ; R | Frontières hybrides et jokers multiples encore surtout moteur |
| BranchesOU | AR Bombardier, branche 2, affichageOUréel | Premièrebranche lourde et mélangeincomplet à expliciterChrome |
| Deuxcartesliées à lacarteconstruite | Rtestsliensindépendants | **NOT TESTED Chrome dédié** |
| SAME_FAMILY_WEAPONS | R groupes/jokers | **NOT TESTED Chrome dédié** |
| EACH_ARMY_WEAPON/Jugement | AR : refus de deux piles puis3acceptées | PASSborné ; toutUNIVERSAL et manquefamille surtoutR |
| Pilesdistinctes/doublon/mêmeinstancecachée | Rrefus/CAS, AR : 117uniques | Sélection/refusChrome représentatif à compléter |
| ConservationPM/alignement historiques | AR20 PM/alignement1hôte | PASSborné, pas nouvel écran d'historique à développer |
| Bypassunemplacement/refusarsenal | ME/R | PASSborné, autrescartes sous validationstructurale |

## 6. Lacunes résiduelles : risque et preuve de clôture

Nature : **A** preuve manquante ; **B** défaut fonctionnel démontré ; **C** limitation connue ; **D** réserve documentaire ; **E** architecture hors certification navigateur. Aucun nouvel élément B courant n'est établi par cet audit. Les incidents d'outillage 142.A sont résolus et conservés, pas des bugs de gameplay ouverts.

| ID / nature | Scénario et préconditions manquants | Preuve requise / format suffisant | Risque ; gravité ; complexité |
|---|---|---|---|
| G01 A | Soldat : une victoire, deux victoires/une d?faite ou deux d?faites ; Officier : une mission ; G?n?ral : 0/1/5/6/7 points | Tests Chrome cibl?s avec compteurs d?clar?s, finalisation r?elle et PM attendus ind?pendants | Seuil incorrect ; MAJOR ; faible |
| G02 A | Espion d?couvert 0/1/2 fois ; Agent Double : 0/3/4/5 arm?es correctes sur huit ; deux conditions d'armes du M?canicien ; sabotage changeant ou non une victoire | V?rit? depuis React, r?solution r?elle, contr?les moteur/r?seau du contrefactuel, aucun d?tail de Force projet? | Bonus incorrect ou oracle ; MAJOR ; moyenne |
| G03 A | Diplomate : premi?re livraison +1 pi?ce, deuxi?me +0, blocage +0, plafond 8 ; plusieurs attaquants prot?g?s | Pouvoir/demande React, soldes ind?pendants des revenus, carnet, comparaison avec contr?le sans protection | Double attribution ou effet absent ; MAJOR ; moyenne |
| G04 A | JAMMER/Espion avant d?sinformation sur un tiers ; blocage ne consommant pas la falsification ; renseignement FORCE non nul | Chrome et WebSocket cibl?s, valeurs attendues, vues propri?taire/cible/tiers et priorit? maintenue secr?te | Fuite ou consommation incorrecte ; MAJOR ; moyenne |
| G05 A | Autre acheteur/autre carte/prix plancher ; cumul des modificateurs ; stock ?puis? | Achat React, prix projet? et attente ind?pendante, historiques, refus et m?me enveloppe rejou?e | D?bit incorrect ou doublon ; MAJOR ; moyenne |
| G06 A | M?me famille, cartes li?es ind?pendamment, premi?re alternative/refus de m?lange, piles dupliqu?es | Construction Chrome, conservation des 117 instances et des PM, refus sans mutation | Ingr?dient perdu ; MAJOR ; moyenne |
| G07 A | Positifs/n?gatifs des 21 missions non tous prouv?s ; collectives et Campagne parfaite simultan?e | Inventaire moteur 21/21, r?seau intermanches, Chrome par famille avec mission s?lectionn?e et r?compense unique ; plusieurs manches cibl?es suffisent | R?compense absente ou double ; MAJOR ; ?lev?e |
| G08 A | Accusation simple/combin?e correcte/fausse, solvabilit?, plafond, fingerprint anti-r?p?tition | Confirmation React, soldes avant/apr?s r?solution, rejeu et ?ventuelle r?compense de mission | P?nalit? incorrecte ; MAJOR ; moyenne |
| G09 A | R?ception React des fallbacks 90/30/20/30/25/90 s ; intention accept?e ou jamais re?ue ; d?cision Strat?ge ind?pendante | Horloge contr?l?e existante, aucune dur?e chang?e, pending/phase/carnet coh?rents, aucun effet pr?matur?, dernier absent jusqu'? la fin | Interface bloqu?e ou r?ponse tardive mal trait?e ; MAJOR ; moyenne |
| G10 A | Deuxi?me authentification Intel v?rifiant surtout le nombre d'entr?es ; replay de recette v?rifiant surtout cardsPM | Comparer aussi type/cible/valeur/manche, ressources, instances et charges ; observations secr?tes appari?es | R?gression non d?tect?e ; MAJOR ; faible |
| G11 A | Liaison durable source/version/ex?cution/rapport et sorties du runner incompl?tement archiv?es | Manifeste expurg?, empreintes, r?sultats machine et sources ; conserver les preuves ant?rieures suffisantes | R?sultat difficilement reproductible ; MAJOR pour certification ; faible |
| G12 A | Pas de campagne int?grale mobile ; V?rit? incorrecte/mixte surtout moteur/r?seau | Cibler chaque interaction critique mobile et les scores 0/mixte ; campagne mobile int?grale seulement si exig?e | D?faut hors parcours nominal ; MAJOR pour les branches, MINOR pour r?p?ter toute la campagne ; moyenne |
| G13 C | Onglet silencieux avant signal ; enveloppe locale volatile apr?s reload | Exclusions explicites et tests Y conserv?s ; aucune promesse de notification instantan?e ou d'intention durable | UX limit?e ; MINOR dans le p?rim?tre supervis? |
| G14 C/E | Oracles historiques et calcul bloqu? par un historique inconnu | Versions certifi?es explicites, tests de compatibilit? et indisponibilit?, aucune migration implicite | Confidentialit? ancienne ; BLOCKING si incluse, sinon hors p?rim?tre |
| G15 D | Cahier V1 autonome absent, anciennes formulations remplac?es | Priorit? des sources ; original requis pour certifier sa conformit? int?grale | Conformit? non v?rifiable ; BLOCKING pour cette seule affirmation |
| G16 E | Lobby autonome absent ; propri?t? distribu?e/scheduler historique non valid?s | Lots s?par?s, aucun chantier de persistance dans 142.C+ | Autonomie/d?ploiement ; BLOCKING hors p?rim?tre supervis? |

G10 est un **affaiblissement de portée de preuve**, pas une fuite ou corruption nouvellement observée. Dans AI, les valeurs sont vérifiées au premier rendu, puis la seconde authentification exige le compte d'entrées ; le journal PASS ne prouve donc pas à lui seul l'égalité de tous les champs après cette seconde reconnexion.

## 7. Confidentialité et réserve multi-onglets

Les points forts sont des comparaisons appariées existantes, pas seulement l'absence d'un mot dans un écran : N 141.P normal/renforcé compare versions/ACK/nombre de messages ; N 141.S compare avec/sans pile et aprèsréparation ; N 141.U/V/W/X compare choix secrets/contrefactuels, reprises et refus ; N 141.I/J masque valeursgénérées et conserve la version historique ; 141.L publie l?ordre sans auteur ; Z contrôle neufown sansidentitésadverses avant la fin ; AI livre des clés strictement autorisées sans provenance.

Restent à distinguer : un renseignement reçu permet légitimement une inférence ; cela n'autorise pas l'ajout de provenance. Une variation de présence publique lors d'une reconnexion n'est pas un oracle de pouvoir ; elle ne doit pas être normalisée pour masquer une différence privée. Les normalisations d'identifiants fictifs doivent être déclarées ; ne jamais effacer une version, un compteur ou un message révélateur pour faire passer un comparatif.

**Révocation silencieuse :** contrat 129 et WEBSOCKET-CONNECTIONS ne promettent ni close serveur ni notification spontanée. Le hub révoque immédiatement les droits et nouvelles projections ; une commande engagée peut ?tre enregistr?e ; l'ACKtardif estexpurgé ; Ydésactive après `UNAUTHORIZED/CONNECTION_REPLACED`, sans reconnexion automatique concurrente. Captures et tests existent. Un onglet nonnotifié peut conserver son ancien « Connecté » et sa vue figée, sans droits supplémentaires.

**Recommandation : limite documentée acceptable pour la certification fonctionnelle supervisée proposée**, sous réserve de validation du périmètre par l'utilisateur. Elle ne constitue pas un défaut bloquant de sécurité dans les preuves disponibles. Elle **empêche** de certifier « tous les onglets affichent instantanément leur révocation ». Si cette dernière promesse est exigée, statut BLOCKED/arbitrage de protocole, pas correction silencieuse. Aucun nouveau signal, polling, heartbeat ou traitement serveur n'est proposé comme prérequis de ce plan.

Les contrats historiques à oracle sont exclus de l'assurance de confidentialité nouvelle : « compatible » signifie comportement conservé, pas ancienne faille corrigée. Les limites absolues de canaux temporels restent hors preuve ; la grille exige des surfaces et mondes secrets nommés, pas un absolu impossible à établir par un nombre fini de tests.

## 8. Grille de certification proposée

| Critère fini | Évaluation actuelle | Condition de clôture |
|---|---|---|
| 9 joueurs×9 manches jusqu'àGAME_ENDED sanssautinteractif | **PASS PROUVÉ Z A/B desktop** | Conserverjournaux/ledger110transitions ; nepasrefaireunecomplètesansrégressionjustifiée |
| Neuftypesderôles via ≥2compositionslégales | **PASS PROUVÉ attribution/accès Z** | Effets/branchescritiques évalués séparément ci-dessous |
| Pouvoirs/charges/verrous/résultatscritiques | **PARTIEL** malgréAI/AM/AS/ME/W | G01–G04/G10, passifspositifs/négatifs |
| Marché/construction/économie/recettesparclasses | **PARTIEL**, nombreuxcasPASS | G05–G06 ; pas87achatsChromeexigéssansraison |
| Missions/progression/récompenseunique | **PARTIEL** | G07 et matrice21/21M, preuvesW/Bparfamille acceptées |
| Combats/défense/transferts/scores | **PARTIEL** | Caslimitescritique/contrefactuel etG01/G02/G03/G08/G12 |
| Confidentialitéown/GameView/versions/ACK/événements/messages | **PASS PROUVÉ scénariosappariés, PARTIEL global** | Nouvelles branchesG02/G04/G10 comparées sur surfacesnommées ; aucunefuiteouverte |
| CAS/idempotence/rollback | **PASS PROUVÉ M/W** | Préserver et rattacher les futurs parcours aux invariantsexistants, sans exiger que Chrome observe un CAS interne |
| ACKperdu/reconnexion/commandIdstable | **PASS PROUVÉ U–Y/ME/AR/N, PARTIEL nouvellesassertions** | G10, aucune nouvelleintention pouruneacceptationconnue |
| Timeouts et absents | **PASS PROUVÉ M/W ; PARTIEL React** | G09, préserverlesdurées et latchauthoritative |
| Desktop/mobile | **PASS PROUVÉ ciblé**, desktop complet | Matrice de chaque interaction critiquecouverte D/M ; neuf clientsmobile9 manches nonnécessaires saufchoixutilisateur |
| Aucun défautbloquant actuel connu danspérimètresécurisé | **PASS du diagnostic statique**, pas preuve d'absence de bug | Aucun FAILnouveauouoracle/M-CAS ouvert ; STOP àtoutedécouverte |
| Traçabilité vérifiable | **PARTIEL** : liens/journaux/cohérencebons | G11, statut etsource exactspourchaquecritère ; aucunPASSparsimplecapture |
| Réservemulti-onglets | **LimitationC**, acceptable souspérimètreproposé | Validation de l'exclusion instantanée ; Ypréservé |
| Anciennesversions, conformitéV1originale, persistance | **BLOCKED/horspérimètre** | Ne pas les intégrer implicitement àunGO navigateur nouvellespartiesmémoire |

Règle de décision proposée : GO seulement lorsque chaque exigence critique du périmètre approuvé a sa preuve et que tout PARTIEL/NOT TESTED restant est explicitement hors périmètre ou MINOR accepté ; aucun FAIL/BLOCKING interne ouvert. Un « GO conditionnel » n'est pas une certification acquise sur une promesse de tests futurs.

## 9. Plan 142.C+ ordonné — aucune exécution

Chaque lot reste tests/documentation en premier. Toute anomalie de production exige reproduction conservée et STOP avant correction hors autorisation ; ne pas mélanger comblement de preuves et évolution des règles.

| Lot proposé | Objectif et périmètre | Tests / preuve attendue | Risque et STOP | Validation |
|---|---|---|---|---|
| **142.C — Seuils et passifs de rôle** | G01–G02 ; noms/valeurs de frontières explicités avant écriture, versionnouvelle uniquement ; scènesfin ciblées, pascampagne9 manches | VitestM/servicepositif/négatif, Wsi surfacessecrètes, ChromeD/M sursuccès/refus ; finalisationréelle etPMindépendants ; fixturecompteursdatée | Secretshypothèses/contrefactuel ; STOP si règleincertaine/oracle/scorecontradictoire | Chaque branchecritique de neuf rôles reliée à une assertion ; écartsrestantsnommés |
| **142.D — Chaîne Intel et récupération des valeurs** | G03–G04/G10 ; Diplomatepièce, FORCE construite, désinformationaprèsblocage | Activation/demandeReact, mancheWréelle, carnetdifféré ; propriétaires/cible/tiers ; mêmeenveloppe, égalitécomplèteaprèsreconnexion/replay ; capturesD/M | Provenance/succèscaché ; STOP si fuite ou débitdouble | Prioritésadmissibles, premier seulement, charges et bonus uniques, résultatsrestaurés |
| **142.E — Économie et classes de recettes restantes** | G05–G06 et reprise ARressources/instances ; paramètresdeprix/branches bornés | VitestR/prix, Wconcurrence, ChromeD/M ciblé ; compte117, soldes, historique, coûtindépendant ; aucun cataloguecopié dansReact | Consommation/perte ; STOP si défaut moteur/protocole/contrat | Tableau de classes toutes P ou exclusiondataseulement justifiée ; zéro doubleconsommation |
| **142.F — Missions et résolution d'accusations** | G07–G08 ; inventaire21positifs/négatifs ; collectivesintermanches etrécompenses ; frontièresaccusation | M21prédicats assertionsindépendantes, Wmission/rollback ; Chromeparfamille avecmission sélectionnée, gainréel etnonrépétition ; sixcombats etparticipationstextuellementdécrits | Confusion missionexercée/récompensée, histoireinconnue ; STOP si LOCKEDcontradictoire | Matrice21complète etpreuve UIparmécanisme acceptée ; pas besoin21parties9 manches |
| **142.G — Expirations et expérience mobile** | G09/G12 ; chaquephasedécision etréceptionfallbackReact ; véritécorrecte/incorrecte/mixte | Horlogecontrôléeattestée existante, vrairéseau, ChromeD/M ; absentavant/aprèsdeadline, pending et récupération, dernierfallback→fin | Timersobsolètes ; STOP si modification scheduler/durée requise | Aucunautomatismeclient, aucun doubleeffet, étatvisible cohérent à chaqueexpiration |
| **142.H — Revue de clôture de la grille** | G11 etliensdepreuves ; vérifier chaquecritère aprèsC–G | Manifesterunnerexpurgé, versions/empreintes, rapportscénarioparstatut ; anciennesA/Bconservées si sourceproductioninchangée. Relancer2campagnescomplètes seulementsi changementproduction pertinent ou preuveinterphaseincompatible | DéclarationGOtropgénérale ; STOP si missingcritique/FAIL | GO/NO-GOmotivé, exclusionsvalidées ; aucune installation/persistance |

Dépendances : C puis D sécurisent effets/observations ; E et F sont ensuite isolables ; G après stabilisation des scénarios ; H clôt. Les scénarios collectifs exigent plusieurs manches ciblées, pas une nouvelle campagne intégrale par cas. Si aucun code de production n'a changé, le précédent parcours complet ne devient pas automatiquement invalide parce que de nouveaux tests sont ajoutés.

**Hors plan navigateur :** création/lobby autonome si demandé comme produit ; notification spontanée si nouvellepromesseUX ; installation d'un environnement PostgreSQL et propriété multiprocessus. Aucun lot 142.C+ ci-dessus ne les ouvre.

## 10. Verdict, réserves et isolation

- **GO exploratoire supervisé**, sur les nouvelles parties sécurisées et le banc mémoire déjà prouvés.
- **NO-GO certification fonctionnelle navigateur complète pour l'instant** : manques critiques G01–G12 et grille non encore approuvée/fermée. Les nombreux PASS ne sont pas annulés ; leur portée est bornée.
- **NO-GO persistant multiprocessus**, inchangé et indépendant. INSERT unique/CAS mémoire ne prouvent pas propriété exclusive scheduler/sessions/diffusion distribuées.
- **Pas de nouveau défaut fonctionnel démontré** dans cet audit. Oracles historiques, limites de révocation silencieuse, volatilité locale et ancien historique inconnu sont distingués, pas masqués.
- **Conformité au cahier V1 autonome : non vérifiable** sans original ; aucune règle de remplacement créée. Pas d'arbitrage mécanique nouveau nécessaire pour les lectures effectuées ; le périmètre et les critères de certification proposés restent à valider.

Isolation 142.B : lectures de fichiers et artefacts uniquement, plus scripts d'inventaire **sans import/exécution des tests ou du projet**. Aucune relance Vitest/TypeScript / Playwright, aucun Chrome lancé, aucun serveur, aucune requête PostgreSQL, aucun accès aux parties MAIN/TEST, aucun contrôle actif de leur état, aucune migration, dépendance ou configuration changée. Les PID et ports libres du lot 142.A restent des preuves historiques ; leur état courant n'est pas réattesté par cet audit statique.

**Seule modification : création de `docs/audits/CERTIFICATION-NAVIGATEUR-READINESS-142B.md`. Aucun système d'exécution, code, test, donnée, règle ou serveur modifié. STOP avant 142.C, en attente de validation explicite.**| Crit?re fini | ?valuation actuelle | Condition de cl?ture |
|---|---|---|
| Neuf joueurs ? neuf manches, sans saut interactif | **PASS PROUV? Z A/B desktop** | Conserver journaux, ledger et 110 transitions ; aucune r?p?tition sans raison |
| Neuf types de r?les dans au moins deux compositions l?gales | **PASS PROUV? attribution/acc?s Z** | ?valuer s?par?ment les effets et branches critiques |
| Pouvoirs, charges, verrous et r?sultats critiques | **PARTIEL** malgr? AI/AM/AS/ME/W | G01?G04/G10, positifs et n?gatifs des passifs |
| March?, construction, ?conomie et classes de recettes | **PARTIEL**, nombreux cas prouv?s | G05?G06 ; pas d'exigence arbitraire de 87 achats Chrome |
| Missions, progression et r?compenses uniques | **PARTIEL** | G07 : matrice moteur 21/21 et repr?sentants r?seau/Chrome accept?s |
| Combats, d?fense, transferts et scores | **PARTIEL** | Cas limites et G01/G02/G03/G08/G12 |
| Confidentialit? des vues, versions, ACK, ?v?nements et messages | **PASS PROUV? sur sc?narios appari?s ; PARTIEL global** | Comparer les nouvelles branches secr?tes G02/G04/G10, aucune fuite ouverte |
| CAS, idempotence et rollback | **PASS PROUV? moteur/r?seau** | Pr?server les invariants ; Chrome n'observe pas directement le CAS interne |
| ACK perdu, reconnexion et commandId stable | **PASS PROUV? U?Y/ME/AR/N ; PARTIEL pour G10** | ?galit? des r?sultats restaur?s et aucune nouvelle intention pour une acceptation connue |
| Timeouts et absences | **PASS PROUV? moteur/r?seau ; PARTIEL React** | G09, dur?es inchang?es et autorit? serveur exclusive |
| Desktop/mobile | **PASS PROUV? cibl?**, parcours complet desktop | Chaque interaction critique D/M ; campagne mobile int?grale seulement sur exigence explicite |
| Aucun d?faut bloquant actuel connu dans le p?rim?tre s?curis? | **Diagnostic statique favorable**, pas preuve d'absence de bug | Aucun nouveau FAIL, oracle ou d?faut CAS ; STOP ? toute d?couverte |
| Tra?abilit? v?rifiable | **PARTIEL** : liens et journaux coh?rents | G11, preuve exacte pour chaque crit?re, pas de PASS sur simple capture |
| R?serve multi-onglets | **Limitation C**, acceptable dans le p?rim?tre propos? | Faire valider l'exclusion d'une notification instantan?e ; pr?server Y |
| Anciennes versions, conformit? au V1 original, persistance | **BLOCKED/hors p?rim?tre** | Ne pas les inclure implicitement dans un GO nouvelles parties m?moire || Lot propos? | Objectif et p?rim?tre | Tests et preuve attendue | Risque / STOP | Validation |
|---|---|---|---|---|
| **142.C ? Seuils et passifs de r?le** | G01?G02, nouvelles versions ; fronti?res fix?es avant ?criture ; sc?nes finales cibl?es | Positifs/n?gatifs moteur/service, r?seau pour secrets, Chrome D/M, finalisation r?elle et PM ind?pendants ; fixtures d?clar?es | Secrets/contrefactuels ; STOP si r?gle incertaine, oracle ou score contradictoire | Chaque branche critique des neuf r?les reli?e ? une assertion |
| **142.D ? Intel et r?cup?ration des valeurs** | G03?G04/G10 : pi?ce Diplomate, FORCE non nulle, d?sinformation apr?s blocage | Activation React, r?solution r?seau, carnet diff?r?, vues propri?taire/cible/tiers, ?galit? compl?te apr?s reconnexion/rejeu | Provenance ou succ?s cach? ; STOP si fuite ou double d?bit | Priorit?, premi?re consommation, charges et bonus uniques, r?sultats restaur?s |
| **142.E ? ?conomie et recettes** | G05?G06 et ressources/instances apr?s replay AR | Prix et recettes moteur, concurrence r?seau, Chrome D/M ; 117 instances, soldes, historique et attentes ind?pendantes | Perte/consommation ; STOP si d?faut moteur ou contrat ? modifier | Chaque classe critique prouv?e, aucune double consommation |
| **142.F ? Missions et accusations** | G07?G08 : inventaire 21 missions, collectives intermanches, r?solution ?conomique | Assertions moteur ind?pendantes, r?seau et rollback ; Chrome par famille avec mission choisie, gain r?el et absence de r?p?tition | Mission exerc?e confondue avec r?compense ; STOP si contradiction LOCKED | Matrice 21/21 et preuve UI par m?canisme accept?e ; pas 21 parties compl?tes |
| **142.G ? Expirations et mobile** | G09/G12 : chaque d?cision et r?ception du fallback ; V?rit? correcte/incorrecte/mixte | Horloge attest?e existante, vrai r?seau, Chrome D/M ; avant/apr?s ?ch?ance, pending, r?cup?ration et dernier absent | Ancien timer ; STOP si changement de scheduler ou de dur?e n?cessaire | Aucun automatisme client, double effet ou ?tat visible incoh?rent |
| **142.H ? Cl?ture de la grille** | G11 et revue des r?sultats C?G | Manifeste expurg?, versions/empreintes, statut par sc?nario ; A/B conserv?es si production inchang?e. Campagnes compl?tes ? relancer seulement si changement pertinent ou preuve interphase incompatible | GO trop g?n?ral ; STOP si manque critique ou FAIL | Verdict motiv? et exclusions valid?es ; aucune persistance/installation |
