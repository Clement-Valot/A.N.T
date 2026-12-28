# Étape 141.E — Cadrage des pouvoirs restants

Date : 04/11/2026. **Audit uniquement. Seul ce rapport est créé.** Aucun changement de production, de test ou de règle ; aucun lot 141.F engagé.

## 1. Synthèse

Trois sujets doivent rester séparés :

1. **Ordre du Général** : mécanique déjà définie et implémentée, publication et restitution absentes. Le mot « public » est LOCKED ; la visibilité de l'auteur et le calendrier exact de publication ne sont pas explicités dans les sources retrouvées. Ne pas rendre secrète la capacité par défaut ni révéler le rôle de son auteur sans autorisation.
2. **Désinformation** : le refus d'une valeur égale à la vérité adverse fournit un signal sur un secret. Le problème existe dans la validation, avant toute interface React. Un simple message générique ne supprime pas le signal d'acceptation/refus. Il faut un arbitrage si la correction modifie les garanties de gameplay actuelles.
3. **Validation des domaines ARMÉE/RÔLE** : le contrat est insuffisamment discriminé et la branche RÔLE ne vérifie pas explicitement le domaine RoleId. Cette lacune technique est distincte de l'oracle : elle ne nécessite pas d'inventer une mécanique pour être reproduite puis corrigée selon les valeurs déjà autorisées.

**Premier lot recommandé : 141.F — Reproduction puis validation stricte des domaines ARMÉE/RÔLE des commandes Agent Double**, sans changer la règle de fausseté, sans formulaire de désinformation et sans publication d'ordre. Il est court, indépendant des arbitrages ouverts, et sécurise la couverture déjà accessible. La première amélioration React immédiatement réalisable ensuite est la fiabilisation de cette couverture avec le contrat privé existant.

La réparation est désormais un acquis de 141.D ; le militaire ordinaire et le brouilleur le sont depuis 141.B. Ni l'un ni l'autre ne doit être remis au backlog comme fonctionnalité absente.

## 2. Sources, hiérarchie et méthode

Sources confrontées au code : [141.C](PLAN-POUVOIRS-REACT-141C.md), [141.D](REPARATION-PILES-REACT-141D.md), [audit 140](../audits/AUDIT-MVP-GLOBAL-140.md), [journal LOCKED](../decisions/DECISION-LOG.md), contrats [M2.6.1](../technical/M2.6.1-intel-role-countermeasures.md), [M2.8](../technical/M2.8-role-engine.md), [M2.8.1](../technical/M2.8.1-role-engine-complete.md), M2.12/M2.13 et contrats M3 pertinents.

Code : `packages/game-core/src/index.ts`, `packages/protocol/src/index.ts`, `apps/server/src/transport.ts` et `index.ts`, main.tsx et panneaux/helpers client, tests moteur/régressions104, automatic-phases, command-idempotence, accusation-contracts, sabotage/pouvoirs, réparation et scénarios réseau/Chrome.

Priorité : décisions LOCKED postérieures, contrats applicables non supplantés, documentation historique, comportement logiciel comme preuve d'implémentation. **Le cahier V1 intégral reste non retrouvé parmi les documents du dépôt recherchés.** Son contenu n'est ni supposé ni certifié exhaustivement. Les statuts « deferred » de M2.8 sont dépassés sur les points complétés par M2.8.1.

**Aucune contradiction formelle identifiée entre deux décisions LOCKED explicites.** Des tensions existent entre le secret des identités et les mécanismes de publication/validation : elles sont cadrées ci-dessous sans les résoudre. Si une source ultérieure impose des décisions contraires, le volet concerné doit s'arrêter avant développement.

Aucun test relancé dans ce lot. Les **838 Vitest réussis, TypeScript et deux Chrome réparation** sont les résultats antérieurs de 141.D. Les constats de validation/oracle ci-dessous sont issus de lecture statique, sans commande envoyée ni reproduction exécutée.

## 3. Classification des points

- **A — LOCKED** : règle explicite disponible, à conserver.
- **B — Moteur défini, exposition React insuffisante** : défaut d'accès/restitution ou de validation technique conforme au domaine existant, pas un nouvel arbitrage.
- **C — Contrat/projection manquant** : besoin d'extension additive à cadrer avant UI fiable.
- **D — Arbitrage de gameplay/visibilité nécessaire** : décision non prise ici. Les options de §8 concernent uniquement ces points.

Les catégories sont cumulables sur un sujet : la mécanique d'un pouvoir peut être A, son formulaire B et sa restitution C. Ne pas qualifier tout le pouvoir d'« indéterminé ».

## 4. Ordre public du Général

### 4.1 Règles fixées et comportement exact

| Élément | État vérifié | Classe |
|---|---|---|
| Activation | PREPARATION, avant `preparation.ready`, joueur GENERAL | A |
| Commande | `GENERAL_ORDER {order:"ATTACK"|"DEFENSE"|"INTEL"|"EXERCISE"}` ; enum contrôlé à l'entrée WebSocket | A/B |
| Cible | Aucun targetPlayerId ; le joueur ne choisit pas un allié et ne reçoit pas la liste des vrais alliés | A |
| Limite | Un ordre par manche ; deuxième programmation refusée par `generalOrderThisRound` | A |
| Coût/charges | Aucun débit de pièce/énergie ni réserve de charges dans `generalIssueOrder`. Pas de nombre d'utilisations par partie à inventer | B, absence de coût supplémentaire dans le contrat observé |
| Portée | Ordre de la manche ; `beginRound` efface l'ordre et le drapeau d'attribution de manche, conserve les points cumulés | A/B |
| Résolution | À DEFERRED_EFFECTS, `resolveGeneralOrders` cherche un autre joueur de la vraie armée du Général, avec action REVEALED correspondante | A/B |
| INTEL | Correspond à INTEL_FORCE/INTEL_ROLE/INTEL_ARMY de l'action militaire ; pas au renseignement clandestin par simple assimilation | B, matcher explicite |
| Récompense | Au plus un point de Commandement/manche ; pas une récompense par allié ou par victoire. PM finaux = min(floor(points/2),3) | A |
| Conditions non requises par le code | Pas victoire, cible ennemie, action visant le Général ou connaissance de l'identité alliée. Ne pas ajouter ces restrictions en UI | B |
| Refus | INVALID_PHASE, PREPARATION_ALREADY_COMPLETED, ROLE_NOT_ALLOWED, ABILITY_ALREADY_USED_THIS_ROUND ; transport invalide, version/CAS obsolète | B |
| Timeout | Aucun ordre automatique : PASS de préparation clôt les actions facultatives. Un ordre déjà accepté n'est pas annulé ; résolution normale plus tard | A/B |
| Visibilité | M2.8.1 et journal : ordre **public**, allié satisfaisant **secret**. GameState garde aujourd'hui l'ordre dans le privé, et GameView ne projette aucun ordre | A + B/C |
| Historique/reconnexion | Points conservés dans snapshot ; pas de journal durable détaillé de résultat ni ordre/points projetés au propriétaire. Impossible de restaurer un récapitulatif React fiable actuellement | C |

Le code vérifie une action REVEALED correspondant au vocabulaire de l'ordre ; il ne teste pas son succès particulier de combat ou de renseignement. La règle normative décrit une action exécutée/résolue. Aucun nouveau critère de succès n'est déduit par cet audit ; les cas d'annulation et de blocage doivent être inclus dans les tests de conformité à la règle existante.

### 4.2 Besoins de projection

Pour le propriétaire : ordre courant, statut de programmation/verrou de manche, points cumulés et, si un résultat de manche est demandé, le fait qu'un point a été accordé ou non sans désigner l'allié. Une charge artificielle n'est pas un substitut à ces champs.

Pour les autres : uniquement l'information publique autorisée après décision sur auteur/calendrier. Aucun rôle, armée, allié exécutant, programmation secrète individuelle ou détail de Force. Ne pas étendre une liste blanche de projection avec un spread du privé du Général.

### 4.3 Questions réellement ouvertes

- **Auteur** : l'ordre public porte-t-il l'identité du joueur qui le donne, avec révélation implicite du rôle GENERAL, ou est-il publié sans cette identité ? Les sources consultées ne tranchent pas explicitement cette exception au secret des rôles.
- **Publication** : à quel moment l'ordre devient-il visible à tous, notamment avant que les autres verrouillent leur action ? « Pendant PREPARATION, ordre public » fixe l'intention mais pas un événement de projection exhaustivement décrit. Attendre la résolution changerait son utilité ; ne pas choisir silencieusement ce moment.
- **Résultat** : le point obtenu reste-t-il un fait privé du Général ou un résultat public ? Le contrat impose de cacher l'allié ; il ne donne pas une permission générale de publier toutes les conséquences.

### 4.4 Tests disponibles et manquants

`regressions-step104.test.ts` inclut GENERAL_ORDER avant/après verrou de préparation. Les tests moteur vérifient `generalRolePM/generalRolePm`, mais une formule de score verte ne prouve pas un ordre joué. Pas de formulaire ni scénario Playwright GENERAL_ORDER retrouvé ; pas de test de publication sur GameView, puisqu'elle est absente.

À couvrir : un ordre/manche, remise à zéro et conservation des points, aucun allié admissible, plusieurs alliés n'accordant qu'un point, action annulée/bloquée selon règle, reconnexion et timeout, publication exactement au moment validé, aucune fuite d'allié/armée ; puis vrais WebSockets et Chrome desktop/mobile.

## 5. Agent Double : règles, validations et priorité

### 5.1 Couverture et désinformation

| Point | Couverture | Désinformation |
|---|---|---|
| Commande | `DOUBLE_AGENT_COVER {intelType:ARMY|ROLE,value}` | `DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType:ARMY|ROLE,value}` |
| Activation | PREPARATION avant ready, rôle DOUBLE_AGENT | Identique |
| Cible | Soi implicitement | Autre joueur existant, même déconnecté |
| Valeur LOCKED | Fausse valeur différente de sa propre vérité du type choisi | Fausse valeur différente de la vérité de la cible |
| Charges | 2/partie, max une couverture/manche | 1/partie, verrou définitif après usage |
| Débit | Immédiat à activation acceptée ; pas remboursement si inutilisée | Immédiat à activation acceptée |
| Effet | Première tentative correspondante non bloquée sur soi reçoit la valeur préparée | Première tentative correspondante non bloquée sur la cible reçoit la valeur préparée |
| Priorité | JAMMER → contre-renseignement Espion → couverture → désinformation → vérité | Même chaîne ; si couverture s'applique, la désinformation n'est pas consommée par cette tentative |
| Tentative bloquée | Ne consomme pas la couverture | Ne consomme pas la désinformation |
| Manche suivante, code | Charge restante conservée ; flags/couverture/type/valeur/consommation de manche réinitialisés | Charge et paramètres de désinformation persistent dans les champs existants jusqu'aux conditions de consommation ; aucune nouvelle expiration n'est ajoutée ici |
| GameView propre | doubleAgentCover : type/value/consumed/chargesRemaining ; availableActions | availableActions seulement ; charge détaillée/cible/type/valeur/consommation propres manquants |
| React | Formulaire et résumé dans main, partiels pour confirmation/pending/reprise | Aucun formulaire |
| Destinataire du renseignement | Type/valeur/manche/cible livrés, jamais la provenance réelle ou l'indication « falsifié » | Idem |

`resolveIntel` applique les blocages avant de marquer une falsification consommée. La provenance `resolutionSource` est interne. La livraison ultérieure alimente le carnet propre ; programmer n'est pas recevoir. Ne pas reconstruire le vrai résultat pour corriger une valeur NAVAL reçue sur une couverture ARMY.

### 5.2 Validation des valeurs : constat technique nouveau à reproduire

Le protocole TypeScript décrit `intelType:ARMY|ROLE` et `value:ArmyId|RoleId` comme deux unions indépendantes. Le schéma Zod utilise lui aussi une union armée/rôle pour value sans corrélation avec intelType.

Dans les deux fonctions moteur :

- Branche ARMY : vérifie `ARMIES.includes(value)` puis différence à l'armée vraie. Une valeur de rôle y est refusée.
- Branche ROLE : vérifie la différence au rôle vrai, **sans vérifier explicitement que la valeur appartient aux rôles autorisés**.

Une valeur d'armée fournie avec ROLE franchit donc, à la lecture du code, la validation de forme et la comparaison au rôle réel. Cela pourrait produire une valeur d'armée dans un renseignement ROLE. **Constat statique, pas reproduction exécutée dans ce lot.**

Il ne s'agit pas d'un arbitrage de gameplay : les domaines autorisés ARMÉE et RÔLE sont déjà définis (**A**). Le manque est technique (**B**, éventuellement contrat discriminé plus précis à proposer sans changement incompatible). Restreindre les options d'un select ne protège pas le point d'entrée WebSocket.

Les valeurs ROLE totalement arbitraires sont rejetées par le transport si hors des deux enums, mais pas nécessairement par un appel interne direct : les invariants moteur doivent être testés eux aussi. Aucun correctif effectué ici.

### 5.3 Refus affichables sans information adverse

| Refus | Restitution React sûre | Classe / réserve |
|---|---|---|
| INVALID_PHASE / PREPARATION_ALREADY_COMPLETED | Préparation terminée ; attendre la prochaine phase autorisée | A/B, contexte déjà reçu |
| ROLE_NOT_ALLOWED | Action non disponible pour votre rôle | B, propre rôle déjà connu du joueur |
| NO_CHARGES / ABILITY_ALREADY_USED_THIS_ROUND | Charge épuisée / pouvoir déjà utilisé ; actualiser les faits propres | A/B ; ne pas inventer un compteur détaillé manquant |
| INVALID_TARGET / PLAYER_NOT_IN_GAME | Cible invalide ; choisir un autre joueur existant | B, liste publique ; pas identité secrète à citer |
| INVALID_COVER_VALUE / INVALID_DISINFORMATION_VALUE / commande invalide | Valeur incompatible avec le type choisi | A/B, domaines publics ; doit être contrôlé serveur, voir lacune ci-dessus |
| COVER_MUST_BE_FALSE | Choisir une valeur différente de votre propre identité | A/B : la vérité propre est déjà autorisée. Le client filtre actuellement sa propre identité |
| VERSION_CONFLICT / CONCURRENT_COMMAND_CONFLICT | Vue périmée ; relire avant une nouvelle confirmation | B ; ne pas transformer en succès ou rejet de fausseté |
| **DISINFORMATION_MUST_BE_FALSE** | **Aucun libellé ne supprime à lui seul l'information de ce refus** | D pour une solution qui change choix/validation/charge ; volet UI à suspendre |

### 5.4 Pourquoi le refus de désinformation est sensible

Le service `execute` retourne `domainMessage(e)` au joueur avec une vue de son propre état. Une valeur égale à la vérité de la cible est refusée **sans charge consommée**, sans commandId accepté enregistré. Une valeur fausse peut être acceptée et consommer la charge.

Le résultat binaire lui-même distingue égalité à une identité cachée et programmation acceptée. Masquer uniquement le texte laisse observables `ok`, la disponibilité/charge et le changement de version/état. L'idempotence des commandes acceptées ne rend pas une nouvelle tentative refusée non informative. Aucun « réessayez avec une autre armée » ni préfiltrage de valeurs selon la vérité adverse ne doit être ajouté.

Le risque existe déjà sur la commande réseau ; le formulaire absent ne le crée pas mais pourrait faciliter les essais. C'est un **P0 sécurité avant diffusion du volet désinformation**, pas une preuve d'exploitation exécutée sur MAIN/TEST. Il ne faut pas modifier sa logique sous couvert de simple traduction d'erreur.

### 5.5 Reconnexion, ACK et tests

Couverture : les champs propres sont projetés, mais main envoie encore cette commande hors CommandRecovery et sans confirmation/pending dédiée homogène. Désinformation : les choix personnels ne sont pas reprojetés, donc restauration fiable impossible même après un ACK réussi. Les deux ont le CAS/idempotence du service ; il faut raccorder la récupération d'enveloppe au client dans un lot autorisé.

Tests existants : régressions104 pour garde de préparation ; `automatic-phases.test.ts` pour livraison falsifiée sans double effet ; `command-idempotence.test.ts` pour couverture ; tests militaires avec Agent Double pour confidentialité. Aucun scénario Chrome de couverture/désinformation ou reproduction explicite de l'oracle/domaine croisé retrouvé. La présence d'une variable `resolutionSource` dans une fixture serveur n'est pas une preuve de fuite client.

À ajouter : deux types et domaines croisés, fausse valeur et propre vérité, charges exactes/refus sans mutation, priorité JAMMER/Espion/couverture/désinformation, tentative de mauvais type qui ne consomme pas le marqueur, consommation unique, absence de provenance dans carnet, reconnexion/ACK perdu, snapshots historiques et tests de non-inférence selon l'arbitrage choisi.

## 6. Matrice actualisée des autres interactions

| Rôle / interaction | Contrat, vue et interface actuelle | Tests / blocage exact / priorité | Classe |
|---|---|---|---|
| Soldat passif et score | +1 Force ; score final serveur ; rôle/score propres reçus | CORE/M2.13 ; pas bouton passif à créer. Explication fine sans Force adverse : P2 | A/B |
| Soldat renforcé | SOLDIER_BOOSTED_ATTACK ; charge restante/boost choisi absents de own.military ; pas option spéciale | Tests Force/métier à compléter, certains anciens typeof ne suffisent pas. Projection privée charge/verrou puis UI ; P1 | A/B/C |
| Diplomate protection/passifs | DIPLOMAT_PROTECT ; charge/cible absentes ; pas formulaire. Historique allié et bonus de livraison calculés serveur, pas justification projetée | CORE/104/régressions Diplomate ; ne pas filtrer par alliés secrets ni réinitialiser sa charge. P1 pour activation, P2 pour explication | A/B/C |
| Espion contre-renseignement | SPY_COUNTER_INTEL ; formulaire main, mais charge/cible/consommation manquantes | CORE blocages/104 ; restaurer faits privés et pending/reprise, P1 | A/B/C |
| Espion clandestin | SPY_CLANDESTINE_INTEL ; 2 charges, deux cibles distinctes, 1/manche ; aucune donnée de programmation/charges/liste de cibles utilisées ni formulaire | CORE/M2.8.1/104 ; extension privée puis rendu/réseau/Chrome, P1 | A/B/C |
| Mécanicien remises/bypass | Compteurs own.mechanic, prix, piles et recette ; interface existante | Tests métier et Chrome antérieurs ; conserver acquis, P2 couverture avancée | A/B, pas blocage contractuel actuel |
| Stratège Marché | own.marketPowers, programmation/historique ; MarketPowersPanel | Tests UI, projection, réseau et Chrome ; ne pas refaire, P2 résultats négatifs navigateur | A/B |
| Stratège intervention | own.strategistIntervention et eligibleAttacks, AccusationPanel, INTERVENE/PASS | Tests accusation-contracts/timeout ; vrai scénario d'intervention Chrome encore à ajouter, P1 de clôture de preuve, pas formulaire absent | A/B |
| Saboteur Marché | Carte/joueur, compteurs partagés et plafonds propres, historique ; interface existante | 133/134/139.C et Chrome ; durée carte fixée par 138-R2. P2 non-régression | A/B |
| Saboteur militaire | SABOTEUR_MILITARY ; jetons/verrou partagé déjà projetés, cible/résultat militaire non restitués ; pas formulaire | CORE/104/141.D réalise un sabotage réel pour préparer ses tests, mais pas depuis React. P1 ; pas plafond de 2 usages Marché appliqué au militaire | A/B/C |
| Réparation commune | REPAIR_SABOTAGE ; ownStacks.sabotaged/coins ; RepairPanel, récupération et confirmé serveur | **141.D terminé : 21 tests spécifiques + réseau + deux Chrome**. Plus une interaction absente ; maintenir, pas réimplémenter | A/B |
| Officier quatrième offre | missionDraft.offered reflète quatre missions, choix actuel dynamique | 139.A/B ; compte de missions inchangé, pas quatre missions conservées ; P2 validation navigateur dédiée | A/B |
| Officier remplacement | INTEL_OFFICER_REPLACE_MISSION ; selected/completed/replacementUsed connus, remplaçantes admissibles absentes ; pas formulaire | CORE/104 ; menu authoritative à fournir, pas copie locale de fixtures ; P1 | A/B/C |
| Général | Ordre/points/visibilité : §4 | Mécanique connue ; publication bloquée par cadrage, UI privée par projection ; P1 | A/B/C + D limité à visibilité/calendrier |
| Agent Double | Couverture partielle, désinformation absente : §5 | Domaine croisé technique à reproduire ; oracle sécurité ; P0 ciblé/P1 UI | A/B/C + D pour sortie de l'oracle |
| JAMMER et six autres actions communes | Seven choices, guard et CommandRecovery depuis 141.B ; own.military restauré | **141.B terminé**, réseau et deux Chrome ; pas exclusivité de rôle. Pas réouvrir ce lot | A/B |
| Scores/passifs des neuf rôles | finalRolePM et scores reçus, classement/debrief ; faits détaillés parfois non projetés | Pas compteur ou score dérivé local. Historique ancien inconnu peut refuser le calcul ; pas réparation de sauvegarde par UI. P2 restitution | A/B/C selon détail demandé |

Les pouvoirs facultatifs absents ne bloquent pas mécaniquement PASS/EXERCISE, mais leur absence empêche une partie fidèle et équitable avec les rôles attribués. La réponse Stratège requise, seule intervention pouvant retenir sa fenêtre, a déjà une interface et un fallback. Aucun nouveau P0 de progression artificiel n'est créé pour la refaire.

## 7. Projections manquantes et invariants de restitution

À proposer dans des lots de contrat distincts :

- Soldat : charge du boost, usage/choix personnel de manche ; Diplomate : charge et cible de protection.
- Espion : charges et protection/consommation propres ; clandestin, cible/type programmé et cibles déjà utilisées.
- Désinformation : charge/usage, cible/type/valeur et consommation uniquement selon la décision de sécurité retenue ; ne pas projeter une information qui réintroduit l'oracle.
- Général : ordre/verrou/points privés et représentation publique strictement validée ; résultats seulement si autorisés.
- Saboteur militaire : restitution personnelle suffisante, sans dupliquer les jetons déjà projetés ni exposer une pile adverse.
- Officier : choix de remplaçantes admissibles, sélection propre, restauration sans régénérer une ancienne offre.

Toute extension est additive et projetée par liste blanche ; champs inconnus explicites pour anciens snapshots ; journal de résultat enregistré à résolution si nécessaire, pas reconstruit à partir de deltas. Les échéances de phase restent absentes de GameView : pas compteur local prétendument authoritative.

## 8. Arbitrages D uniquement : options et recommandation

### D1 — Publication de l'ordre du Général

| Option | Conséquence | Compatibilité / risques |
|---|---|---|
| Ordre public **sans auteur identifié**, visible dès commit de programmation | Les joueurs peuvent tenir compte de l'ordre avant leur action ; l'allié exécutant reste caché | Recommandation conservatrice sur le secret des identités ; nécessite validation du contenu public et acceptation que le moment de publication puisse permettre des inférences contextuelles |
| Ordre public **avec auteur**, dès commit | Le rôle GENERAL de ce joueur devient déductible | Exception explicite au secret des rôles à valider ; pas autorisée par un simple besoin d'interface |
| Publication différée à la fin de PREPARATION | Évite le changement de liste publique pendant des décisions de préparation | Le joueur peut déjà avoir préparé/verrouillé des choix ; ne résout pas à elle seule la question de l'auteur. Calendrier de visibilité à décider, pas un cache React |

**Recommandation :** faire valider ordre courant public sans auteur, visible au commit, sans points ni allié exécutant ; propres ordre/points restaurables uniquement pour le Général. Ce choix est une proposition, **pas une décision**. Les deux axes auteur/calendrier doivent être explicitement tranchés. Si une source V1 retrouvée impose autre chose, elle doit être confrontée aux décisions postérieures avant code.

Questions de validation : « La publication de l'ordre peut-elle identifier le Général ? À quel commit devient-elle visible ? Le point obtenu est-il strictement privé ? »

### D2 — Désinformation sans oracle de vérité

Conserver simultanément le choix exact de la valeur par le joueur, la garantie d'une valeur toujours fausse, un refus observable sans charge quand elle est vraie, et l'absence d'information sur cette vérité est incompatible sur ce chemin. Il faut modifier au moins une de ces garanties par une décision explicite ; ne pas le masquer comme correction UI.

| Option | Conséquence | Évaluation |
|---|---|---|
| Le joueur choisit cible/type ; le serveur prépare une fausse valeur, **non révélée au programmeur** | Supprime le test d'égalité sur une valeur choisie et maintient un effet toujours faux | Recommandation sécurité ; change le choix exact de valeur et potentiellement le contrat, donc nouvelle décision LOCKED requise. Pas de nouvelle valeur ou aléa ajouté dans cet audit |
| Le joueur choisit une valeur recevable indépendamment de sa vérité | Pas de refus basé sur la vérité, mais la réponse peut accidentellement être vraie | Conserve une partie de la stratégie de choix ; abandonne la garantie LOCKED « faux », exige arbitrage explicite |
| Conserver le refus actuel comme information assumée du pouvoir | Pas de changement technique profond de validation | Introduit/assume un effet de renseignement par refus. Non recommandé pour l'objectif de confidentialité ; exception de gameplay explicite indispensable |

**Recommandation :** ne pas ouvrir l'UI de désinformation avant décision ; privilégier la première option si l'objectif est l'absence d'oracle et une réponse réellement fausse. Une simple consommation de charge sur refus ou un message générique ne suffit pas à établir la confidentialité et n'est pas proposée comme solution certaine.

La correction des domaines ROLE/ARMY n'est pas D : elle applique les valeurs déjà définies, indépendamment du choix entre ces options.

## 9. Backlog et lots 141.F et suivants

| Priorité / lot proposé | Portée et dépendances minimales | Acceptation / tests |
|---|---|---|
| **P0 validation — 141.F recommandé** | Reproduire le domaine croisé couverture/désinformation puis validation authoritative stricte du type de valeur ; aucun changement de règle de fausseté ou de charge, pas UI désinformation | Cas ARMÉE/RÔLE valides et croisés via transport et moteur direct ; refus avant mutation ; couverture reçue cohérente, non-régression des charges/contre-mesures. Réseau mémoire, Vitest complet et TS. Chrome ciblé couverture existante peut vérifier les deux choix et reconnexion, sans prétendre exploiter un select pour remplacer le contrôle serveur |
| **P1 — 141.G : couverture React fiable** | Contrat privé courant déjà suffisant ; après F, confirmation/pending/CommandRecovery dans main ou petit panneau dédié | ARMÉE/RÔLE, propre vérité exclue, acceptation/refus, ACK perdu, même commandId, récapitulatif restauré ; réseau et Chrome desktop/mobile ; aucune provenance chez destinataire |
| **P1 — 141.H : contrats privés Soldat/Diplomate** | Extension additive strictement propre à faire valider ; aucun arbitrage de règles identifié | Charges/verrous/cibles et anciens états inconnus, confidentialité croisée et sérialisation ; puis deux petits lots UI séparés, réseau/Chrome réels |
| **P1 — Espion** | Projection contre-renseignement puis clandestin, sans faire dépendre de l'ordre public | Charges, cibles distinctes, priorité JAMMER, verrou/restauration ; UI et tests de blocage/livraison puis Chrome |
| **P1 — Général** | Dépend D1, puis projection de son état et publication autorisée | Un ordre/manche, point unique, publication aux destinataires validés, auteur/allié protégés selon décision ; ACK/reconnexion et Chrome |
| **P0 arbitrage sécurité puis P1 — désinformation** | Dépend D2, pas d'attente du reste de l'UI pour documenter le risque réseau déjà présent | Tests de non-inférence selon contrat choisi, données privées minimales, charges et priorité ; UI ensuite, mêmes garanties de récupération et Chrome |
| **P1 — Sabotage militaire / Officier** | Deux lots indépendants de contrat minimal et UI ; réparation déjà acquise | Jetons partagés, cible choisie serveur/restauration ; remplacement mission admissible sans inventer une liste ; réseau/Chrome |
| **P1 clôture — scénario riche de rôles** | Après capacités nécessaires ; plusieurs configurations car neuf joueurs ne contiennent pas les huit spéciaux à la fois | Stratège sur attaque réelle, pouvoirs préparés, contre-mesures, neuf manches et fin ; Chrome desktop/mobile avec vrais ACK, pas réponses injectées |
| **P2** | Résultats explicatifs, passifs, accessibilité et ergonomie de l'existant | Aucune reconstruction de PM ou secret ; états indisponibles, clavier/petit écran. Pas refonte générale |

Ce découpage remplace les numéros indicatifs des anciens plans ; il n'autorise aucun lot. Le chantier de persistance, propriété multiprocessus et scheduler historique reste totalement séparé.

## 10. Isolation et arrêt

Aucune connexion PostgreSQL, lecture de sauvegarde MAIN/TEST, commande de jeu, exécution de test, lancement/arrêt de serveur ou navigateur pendant cet audit. Aucun fichier de production/test/configuration modifié, aucune installation ou migration. Les refus sensibles n'ont été examinés que dans les sources.

**Seul `docs/ux/CADRAGE-POUVOIRS-141E.md` est créé. Arrêt pour validation explicite avant 141.F. Aucun moteur, React ou scheduler persistant modifié.**
