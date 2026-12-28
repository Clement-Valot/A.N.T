# Étape 141.C — Préparation de l'intégration des pouvoirs spécifiques dans React

Date : 04/11/2026. **Audit ciblé uniquement ; seul ce rapport est créé.** Aucun pouvoir implémenté, aucun test modifié, aucune infrastructure persistante engagée.

## 1. Synthèse et premier lot recommandé

**Recommandation : 141.D — Réparation d'une pile sabotée en PREPARATION**, accessible à tout propriétaire d'une pile concernée. `REPAIR_SABOTAGE`, `ownStacks[].id/sabotaged`, `own.resources.coins` et `own.preparation.ready` existent déjà. C'est une interaction manquante qui peut être livrée et testée sans nouvelle projection, nouvelle règle ou exposition adverse.

L'intervention du Stratège, ses planifications Marché, les sabotages Marché et le Mécanicien ont déjà leurs interfaces. Le brouilleur **n'est pas un pouvoir exclusif d'un rôle** : JAMMER fait partie des sept actions communes accessibles depuis 141.B. Ne pas réimplémenter ces acquis.

Les autres pouvoirs absents sont présents dans le moteur et le dispatch WebSocket, mais plusieurs ne disposent pas des données privées permettant de restaurer correctement leurs charges, cibles ou verrous. Leur ajout ne doit pas se réduire à un bouton qui découvre toutes les contraintes par refus serveur.

### Sources et portée de preuve

Références relues et confrontées au code : [141.A](PLAN-GAMEPLAY-REACT-141A.md), [141.B](ACTIONS-MILITAIRES-REACT-141B.md), [140](../audits/AUDIT-MVP-GLOBAL-140.md), [journal LOCKED](../decisions/DECISION-LOG.md), contrats M2.4, M2.6.1, M2.8, M2.8.1, M2.12/M2.13 et contrats M3 de commandes/projection/reconnexion. Les décisions ultérieures priment sur les statuts « deferred » des anciens contrats.

**Le cahier V1 intégral reste non retrouvé dans les fichiers du dépôt recherchés.** Les contrats validés disponibles sont utilisés ; aucune certification exhaustive de l'original absent. Les constats de code sans source normative précise sont identifiés comme tels, pas transformés en règles nouvelles.

Preuves directes :

- `packages/game-core/src/index.ts` : fonctions d'activation, compteurs initiaux, beginRound, programMilitaryAction, resolveIntel, deliverIntel, snapshotCombats, finalRolePM et projectBaseGameView.
- `packages/protocol/src/index.ts` : ClientCommand, OwnPrivateView, PreparationView, OwnMarketPowersView, OwnStrategistInterventionView, OwnStackView.
- `apps/server/src/transport.ts` et `index.ts` : validations de commandes, adaptation et messages de refus, CAS, idempotence et expirations.
- `apps/client/src/main.tsx`, MilitaryPanel/military, MarketPowersPanel/market-powers, MechanicMarket, AccusationPanel/accusation, IntelNotebookPanel, FinalResultsPanel et CommandRecovery.
- Tests moteur index/régressions ; serveur regressions-step104, strategist-timeout, accusation-contracts, market-powers-private, sabotage*, mission-timeout139, complete-game/finalization, official-market-network/reconnection-network ; tests React associés et scénarios `tests/browser/*.browser.mjs`.

**Aucune suite relancée pendant cet audit.** Les 816 réussites Vitest, TypeScript et deux parcours Chrome militaires sont les résultats de 141.B, dont les fichiers et assertions sont inspectés ; pas de nouvelles exécutions 141.C.

## 2. Classification et règles transversales

- **A** : interaction déjà complète dans son périmètre React actuel ; pas affirmation d'une couverture navigateur exhaustive.
- **B** : interaction partiellement accessible, notamment restauration ou garde insuffisante.
- **C** : interaction absente de React.
- **D** : contrat/projection insuffisant pour une interaction fiable. C et D peuvent coexister ; aucun de ces statuts ne signifie « moteur absent ».

### Phases, coûts et absences

Les pouvoirs de PREPARATION sont facultatifs. Après `PASS_PREPARATION`, le moteur les refuse avant mutation. Le timeout de 30 s passe les actions non programmées ; il ne crée pas de pouvoir ni de remboursement. Les pouvoirs déjà acceptés conservent leurs effets et leurs compteurs selon leurs règles propres. Tout compteur inconnu est indisponible, pas zéro ou charge initiale supposée.

Le militaire verrouille une seule action, renforcée ou ordinaire. Le fallback à 30 s est EXERCISE uniquement pour une décision encore attendue. L'énergie est engagée à la programmation et débitée à la révélation. Les pouvoirs de préparation ci-dessous ne portent pas un coût d'énergie arbitraire : les fonctions observées consomment les charges décrites ; réparation = 1 pièce.

Accusation et intervention du Stratège sont deux décisions séparées partageant l'échéance de 25 s. PASS Stratège automatique ne consomme pas de charge. Aucun délai supplémentaire d'intervention ou de résultat inventé.

Ces délais sont exécutés dans le **banc mémoire explicitement activé** ; aucun raccordement au lanceur historique n'est déduit. Déconnexion n'exclut pas un joueur des cibles. « Cible soi-même » doit suivre chaque commande : interdit pour attaque/sabotage/clandestin/désinformation, autorisé pour contre-renseignement et non interdit par la fonction de protection Diplomate.

### Refus et restauration communs

Erreurs typiques : INVALID_PHASE, PREPARATION_ALREADY_COMPLETED, ROLE_NOT_ALLOWED, NO_CHARGES, ABILITY_ALREADY_USED_THIS_ROUND, INVALID_TARGET, plus erreurs propres précisées ci-dessous. VERSION_CONFLICT ramène une vue fraîche. Un refus ne permet pas de débiter localement ni d'annoncer un résultat accepté.

`submitCommand` conserve désormais l'enveloppe via CommandRecovery pour les achats/passages Marché, pouvoirs Marché et **PROGRAM_MILITARY**. Il ne le fait pas encore pour tous les autres pouvoirs. Les gardes et ACK doivent être étendus dans le lot concerné, sans nouveau transport. La reconnexion restaure ce que GameView contient ; elle ne restitue pas des données absentes du contrat. Une ancienne connexion ne peut plus initier de commande, mais une commande déjà engagée peut committer : pas promesse d'annulation.

## 3. Matrice exhaustive des activations par rôle

Les ID techniques des commandes sont ceux du protocole actuel. Les restrictions mentionnées sont validées moteur ; React ne doit jamais devenir authoritative.

| Rôle / activation | Phase, commande et paramètres | Charges, coûts et restrictions | GameView, composant et état | Résultats, refus, timeout et reconnexion | Tests disponibles / manque |
|---|---|---|---|---|---|
| **SOLDIER — Attaque renforcée** | MILITARY_PROGRAMMING ; `SOLDIER_BOOSTED_ATTACK {targetPlayerId}` | 1 charge/partie ; attaque normale à 1 énergie avec +2 Force sur cette attaque, en plus du passif ; autre joueur, action pas déjà verrouillée | own.roleId/players/military présents ; **charge restante et boost choisi absents**. MilitaryPanel ne propose pas la commande spéciale. **C+D** | NO_CHARGES/ROLE_NOT_ALLOWED et refus militaire. Timeout = EXERCISE si non verrouillé ; pas de boost automatique. own.military.action montre ATTACK mais ne distingue pas le renforcement après reconnexion ; aucun résultat de combat détaillé projeté | M2.13, CORE boost/Force/score, quelques vieux tests seulement typeof ; regressions militaires → tests économiques/charges/privés puis UI/réseau/Chrome |
| **DIPLOMAT — Protection** | PREPARATION ; `DIPLOMAT_PROTECT {targetPlayerId}` | 1 charge/partie, cible existante, toutes les attaques contre elle cette manche reçoivent −2 Force ; pas coût de pièce/énergie ajouté | **Charge et cible protégée non projetées**, aucune action dédiée dans availableActions ; pas formulaire. **C+D** | Périmètre PREPARATION/charge ; pas filtre local « ennemis » ou « autre joueur » inventé. Charge persistante, cible réinitialisée en début de manche. Pas récapitulatif restaurable aujourd'hui | CORE snapshot/protection, regressions-step104 avant/après PASS → projection et rendu/refus/reconnexion/Chrome |
| **SPY — Contre-renseignement** | PREPARATION ; `SPY_COUNTER_INTEL {targetPlayerId}` ; soi autorisé | 1 charge/partie, dépensée immédiatement. Premier renseignement ciblant le joueur cette manche bloqué, sauf si JAMMER le bloque déjà ; protection inutilisée expire | availableActions présent ; **charge/cible/consommation privées absentes**. Formulaire dans main. **B+D** | Envoi direct sans récupération originale/pending spécifique comme Marché. Une reconnexion peut montrer action indisponible, mais ne restaure pas qui a été protégé. Pas inventer résultat par absence de carnet ; timeout ne programme rien | CORE contre-mesures et verrou ; tests militaires Intel → contrat privé, double clic, consommation/priorité, Chrome et restauration |
| **SPY — Réseau clandestin** | PREPARATION ; `SPY_CLANDESTINE_INTEL {targetPlayerId,intelType:FORCE|ROLE|ARMY}` | 2 charges/partie ; renseignement additionnel gratuit, un par manche, deux cibles différentes sur la partie, autre joueur | **Charges, programmation et cibles déjà utilisées absentes**, availableActions n'annonce pas cette capacité. Pas composant. **C+D** | CLANDESTINE_TARGET_ALREADY_USED, NO_CHARGES, verrou de manche. Résolution/livraison normales ; carnet reçu autorisé, mais pas programmation restaurable. Pas renseignement automatique sur timeout | M2.8.1, CORE resolveIntel/charges, regressions104 → contrats et cycle complet réseau/Chrome |
| **DOUBLE_AGENT — Couverture** | PREPARATION ; `DOUBLE_AGENT_COVER {intelType:ARMY|ROLE,value}` ; soi implicite | 2 charges/partie, max 1/manche ; valeur fausse, première tentative correspondante non bloquée trompée ; charge perdue si inutilisée | own.preparation.doubleAgentCover fournit type/value/consumed/chargesRemaining ; availableActions et propre identité. Formulaire main et récapitulatif. **B** : données principales disponibles, fiabilité UX à homogénéiser | COVER_MUST_BE_FALSE/INVALID_COVER_VALUE et charges/verrous ; pas pending/confirmation/récupération uniforme actuelle. Reconnexion restaure la couverture reçue. Ne pas informer le destinataire de la falsification | CORE Intel, military avec Agent Double, historique test métier connu → interaction Chrome, doubles clics, ACK perdu et champs restaurés |
| **DOUBLE_AGENT — Désinformation** | PREPARATION ; `DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType:ARMY|ROLE,value}` | 1 charge/partie, autre joueur ; valeur différente de la vérité de la cible ; première tentative correspondante non bloquée trompée | Action annoncée par availableActions ; **charge/cible/type/valeur/consommation non projetés**. Pas formulaire. **C+D** | DISINFORMATION_MUST_BE_FALSE compare une vérité cachée et est transmis au demandeur : risque de canal d'inférence, §6. Ne pas créer des options filtrées par vérité inconnue. Pas restauration de décision ni historique privé spécifique | Contrat M2.6.1, CORE résolution/verrou104 → sécurité des refus à trancher avant UI, puis projection et réseau/Chrome |
| **MECHANIC — Remises automatiques** | MARKET ; achat standard `PURCHASE_MARKET` | Les deux premiers composants payants bénéficient de −1 ; pas bouton d'activation ; conditions/prix/plancher côté moteur | own.mechanic.componentDiscountsRemaining et coût personnalisé, MarketPanel/MechanicMarket. **A** | Compteur null = inconnu. Refus achat sans consommer ; timeout achète selon même économie. Restauration des charges existante ; pas journal de remise distinct inventé | mechanic, market-command, official-market-network, Playwright mechanic desktop/mobile antérieur |
| **MECHANIC — Bypass recette** | MARKET ; `PURCHASE_MARKET` + `mechanicBypassRequirementIndex` et piles restantes | 1/partie ; WEAPON ou HEAVY_WEAPON ; un emplacement exact, jamais recette entière ni FORBIDDEN_ARSENAL | own.mechanic.bypassCharges, recette et ownStacks, MechanicMarket. **A** | INVALID_RECIPE_WITH_BYPASS/NO_CHARGES et refus achat ; charge et piles uniquement sur commit valide. Restauration reçue, reprise de commande existante | Tests recettes et mechanic ; Playwright réel antérieur → préserver, pas refaire |
| **STRATEGIST — Planification Marché** | PREPARATION ; `STRATEGIST_PLAN_MARKET {cardInstanceId}` | 3 charges/partie, 1/manche ; carte visible déverrouillée, achat personnel ciblé −1 minimum 0 | own.marketPowers.strategist, programming/history et cartes visibles ; MarketPowersPanel. **A** | Résultat APPLIED/NO_EFFECT, motifs et économie propre conservés ; timeout PREPARATION n'invente pas de cible ; reconnexion/historique partiel traités | market-powers-private, React pouvoirs, Chrome pouvoirs et historiques |
| **STRATEGIST — Intervention** | ACCUSATION_WINDOW ; `STRATEGIST_INTERVENE {attackerId}` ou `STRATEGIST_PASS {}` | 1 charge d'intervention, distincte des 3 planifications ; attaque révélée admissible et pas réponse déjà donnée | own.strategistIntervention : charges, réponse/décision, cancelledAttackPlayerId, eligibleAttacks ; AccusationPanel. **A** dans le contrat actuel | STRATEGIST_ALREADY_RESPONDED/ATTACK_NOT_CANCELLABLE/NO_CHARGES. Échéance commune, PASS sans charge. Décision restaurée ; liste vide/absente distincte. Pas inventer combatId à envoyer | accusation-contracts, accusation React, strategist-timeout ; **Chrome spécifique d'intervention réelle manquant** |
| **GENERAL — Ordre public** | PREPARATION ; `GENERAL_ORDER {order:ATTACK|DEFENSE|INTEL|EXERCISE}` | 1 ordre/manche, pas réserve de charges initiale dans ce contrat. Au plus 1 point de Commandement si un autre membre de son armée accomplit l'ordre ; résolution DEFERRED_EFFECTS | **Ordre courant/verrou/points/résultat non projetés**, ni liste d'ordres publics dans GameView. Pas formulaire ni availableActions correspondant. **C+D** | ABILITY_ALREADY_USED_THIS_ROUND et verrou préparation ; cible alliée jamais demandée. Pas ordre par timeout. Reconnexion ne restaure pas l'ordre. Le contrat dit public mais la donnée est aujourd'hui stockée privée : cadrer la publication, §6 | M2.8.1, CORE generalIssueOrder/resolveGeneralOrders/generalRolePM,104 → projection/visibilité puis UI/réseau/Chrome |
| **SABOTEUR — Carte Marché** | PREPARATION ; `SABOTEUR_MARKET_CARD {cardInstanceId}` | Jeton partagé ; max 2 utilisations Marché/partie, 1 sabotage/manche ; carte visible, pas déjà sabotée par même source | own.marketPowers.saboteur, cibles/historique, MarketPowersPanel. **A** | Marqueur attaché à instance physique jusqu'à achat valide (138-R2), même après manches/refus/CAS perdant ; consommation unique et résultat privé. Pas nettoyage arbitraire à timeout | sabotage133/134,139.C, market-powers, Playwright pouvoirs/historique |
| **SABOTEUR — Joueur Marché** | PREPARATION ; `SABOTEUR_MARKET_PLAYER {targetPlayerId}` | Même réserve/plafond/verrou que carte ; autre joueur, +1 sur achat applicable de la manche | playerTargets round/consumed et mêmes compteurs ; MarketPowersPanel. **A** | Ne pas appliquer la durée carte à ce marqueur de joueur ; filtre de manche existant et résultats privés. Refus sans consommation, reconnexion restaurée | idem et tests économiques distincts carte/joueur |
| **SABOTEUR — Sabotage militaire** | PREPARATION ; `SABOTEUR_MILITARY {targetPlayerId}` | 3 jetons initiaux **partagés avec Marché**, 1 sabotage/manche ; autre joueur ; serveur tire une pile active non déjà sabotée ; −2 Force | Jetons et anySabotageUsedThisRound **déjà projetés** dans own.marketPowers.saboteur ; **programmation/résultat militaire non restitués**. Pas formulaire. **C+D** | NO_ELIGIBLE_ACTIVE_CARD/NO_CHARGES. Le plafond de 2 usages Marché ne s'applique pas au militaire. Pas sélection de pile adverse par React. Snapshot garde le sabotage sur la pile ; pas journal militaire propriétaire reconnectable actuel | CORE sabotage/contre-factuel/104 ; certains vieux tests typeof faibles → économie/choix serveur et restitution privée avant UI |
| **INTEL_OFFICER — Quatrième offre** | MISSION_DRAFT ; `SELECT_MISSIONS {missionIds}` | 4 missions offertes au lieu de 3 ; toujours 2 conservées, max 1 collective | missionDraft.offered dynamique, MAIN ; **A** sur les données, fiabilisation du draft commune encore à faire | Verrou restauré, fallback choisit paire admissible de cette offre ; pas 4 missions conservées | mission-offers139/mission-timeout139 → Chrome et pending du draft |
| **INTEL_OFFICER — Remplacement mission** | PREPARATION ; `INTEL_OFFICER_REPLACE_MISSION {currentMissionId,replacementMissionId}` | 1/partie ; mission propre non terminée ; remplaçante connue du moteur, non déjà détenue ; max 1 collective avec l'autre mission | own.missionDraft.selected/completed/replacementUsed disponibles ; **remplaçantes admissibles non projetées**. Pas formulaire. **C+D** | MISSION_ALREADY_COMPLETED/UNKNOWN_MISSION/MISSION_ALREADY_OWNED/MAX_ONE_COLLECTIVE_MISSION ; pas sélection aléatoire de remplacement au timeout. Choix reçu après succès restaurable, menu des possibilités absent | CORE remplacement et104 → choix authoritative, confirmation et refus/reconnexion/réseau/Chrome |

### Interactions communes liées aux pouvoirs

| Interaction | Contrat et projection | État et précautions |
|---|---|---|
| **Réparer une pile sabotée — tout rôle** | PREPARATION ; `REPAIR_SABOTAGE {stackId}` ; pile propre marquée, **1 pièce**. ownStacks fournit id/sabotaged et own.resources fournit coins | **C, pas D pour l'action**. STACK_NOT_OWNED/STACK_NOT_SABOTAGED/INSUFFICIENT_COINS et refus de phase/ready. Reconnexion reflète sabotaged et coins ; pas besoin d'identifier le Saboteur ou d'un nouvel historique pour prouver l'état courant. Premier lot recommandé. |
| **JAMMER — tout rôle** | MILITARY_PROGRAMMING ; `PROGRAM_MILITARY {actionType:"JAMMER"}` ; 2 énergies, aucune cible ; pas remboursement si personne ne cible | **A depuis 141.B**. Vue personnelle verrouillée, guard, confirmation, ACK/reprise ; aucune nouvelle UI nécessaire. Bloque tous les renseignements ciblants selon moteur, clandestin compris. Pas de reçu de blocage détaillé ajouté par hypothèse. |
| **Autres actions militaires communes** | ATTACK/DEFENSE/INTEL_FORCE/INTEL_ROLE/INTEL_ARMY/EXERCISE via PROGRAM_MILITARY ; coûts existants 1/1/1/2/3/0 | **A depuis 141.B**, pas capacités exclusives de rôle. Le boost Soldat est une commande différente. |
| **Accusation commune et carnet** | SUBMIT_ACCUSATION/PASS_ACCUSATION ; carnet propre livré | Interfaces existantes ; intervention du Stratège n'est pas son accusation personnelle. Ne pas annoncer les effets d'un pouvoir à partir d'une absence de renseignement. |

## 4. Passifs et score des neuf rôles

Les passifs ne demandent pas d'activation React. Les compteurs/faits historiques ne doivent pas être recalculés localement pour annoncer un bonus final. `own.score` et `debrief.score` sont les valeurs reçues ; aucun détail de bonus non projeté ne doit être fabriqué.

| Rôle | Règle / comportement authoritative actuel | Projection et statut de restitution |
|---|---|---|
| Soldat | +1 Force permanent ; +3 PM si ≥2 victoires et ≤1 défaite, nuls neutres (M2.13) | Rôle et score propres disponibles ; pas détail de Force/historique des combats. **B** explication, pas bouton passif manquant. |
| Diplomate | Protection active ci-dessus ; le code `deliverIntel` accorde +1 pièce plafonnée à la première livraison reçue de la partie, via diplomatIntelCoinGranted. +3 PM si aucune attaque alliée admissible selon historique authoritative ; état inconnu peut lever DIPLOMAT_HISTORY_UNKNOWN | Bonus de livraison observé dans le code, sans source normative détaillée retrouvée dans les contrats courts lus : **ne pas enrichir son texte réglementaire par hypothèse**. Score final reçu, pas drapeaux privés projetés ; **B/D** restitution détaillée. |
| Espion | +3 PM si au plus un autre joueur l'identifie comme SPY dans les réponses Vérité verrouillées, selon finalRolePM | Pas accès aux réponses des autres avant fin ; détail du décompte non projeté. **A** score final reçu / **B** explication de condition. |
| Agent Double | finalRolePM compte les bonnes hypothèses d'armée dans les soumissions où une hypothèse sur lui existe : +2 si moins de la moitié, +1 supplémentaire si zéro | Formule observée ; traitements des absences suivent le moteur, pas un nouveau calcul React. **A** score final / **B** justification ; pas exposer les devineurs individuellement sans règle. |
| Mécanicien | +3 PM si condition de trois armes même famille ou AIR/NAVAL/LAND satisfaite par les cartes construites selon helpers moteur | Conditions de score distinctes d'une recette : ne pas déduire un score depuis le validateur de construction UNIVERSAL. **A** score reçu, **B** progression fine. |
| Stratège | +3 PM si attaque annulée aurait gagné ; comparaison contrefactuelle authoritative, fait conservé | Le résultat ne permet pas d'exposer forces/armées cachées. Drapeau non projeté ; **A** total final, **B/D** justification privée dédiée. |
| Général | min(floor(points de Commandement/2),3), point au plus une fois/manche après ordre accompli par un autre allié | Points et ordre absents de GameView ; **D** pour suivi. Ne pas révéler l'allié exécutant. |
| Saboteur | +3 PM si retirer le sabotage aurait transformé le non-gain réel du joueur saboté en victoire ; preuve contrefactuelle serveur | Le sabotage Marché déclenché n'est pas une preuve de cette condition militaire. **A** total final, **B/D** suivi de condition. |
| Officier de renseignement | +3 PM si les deux missions finales sont accomplies | own.missionDraft.selected[].completed et score final ; pas recalculer les PM. **A** faits reçus, présentation de condition à améliorer si souhaitée. |

La disponibilité des neuf types ne signifie pas neuf rôles uniques dans une partie : MVP-9 = six spéciaux uniques parmi huit et trois Soldats. Les scénarios de validation doivent choisir plusieurs configurations fictives si tous les rôles sont à exercer.

## 5. Écarts précis des projections

1. **Suffisant sans extension** : réparation, couverture (faits principaux), pouvoirs Marché, intervention Stratège, Mécanicien, sept actions communes. La couverture nécessite encore un traitement UI/pending/confirmation plus homogène.
2. **Charge/verrou/cible manquants** : boost Soldat ; protection Diplomate ; contre-renseignement et clandestin Espion ; désinformation. Une nouvelle projection doit être additive, filtrée par propriétaire, avec valeurs inconnues explicites pour anciens snapshots. Ne pas copier private.role/intelRole.
3. **Général** : manque ordre courant, état d'utilisation, points et éventuelle restitution d'effet ; aucune liste publique d'ordres projetée. Ce n'est pas seulement un formulaire absent.
4. **Saboteur militaire** : ne pas ajouter un second compteur de jetons ; les données partagées sont déjà là. Définir seulement les faits militaires manquants autorisés ; l'historique Marché ne devient pas un journal militaire par renommage.
5. **Remplacement mission** : offered ne représente pas toutes les remplaçantes acceptées par le moteur. La liste choisissable doit être authoritative/autorisée ; pas limiter à l'offre originale ni promouvoir des fixtures en catalogue d'options.
6. **Résultats** : décisions courantes et journal Marché ne couvrent pas un bilan de toutes les capacités/combat/accusation. Si une restauration d'un résultat ancien est exigée, définir son enregistrement au moment de résolution ; ne pas le reconstruire depuis des ressources ou flags disparus.
7. **Échéances** : pas d'échéance dans GameView. Aucun compte à rebours fiable ne peut être lancé à réception d'une vue ; cela reste un lot de contrat distinct, non indispensable pour réparer une pile.

## 6. Confidentialité et contradictions à traiter

### Général : ordre public, rôle secret

M2.8.1 précise « Public Order » et « intended to be public at the server/event layer », en cachant l'allié qui satisfait l'ordre. Le code conserve actuellement l'ordre dans le privé du Général et ne le projette à personne d'autre. Avant de proposer une liste publique, il faut valider **le contenu exact autorisé et la visibilité de son auteur**, qui peut révéler le rôle GENERAL. Ne pas résoudre silencieusement la tension avec le secret des rôles en publiant l'auteur, ni transformer arbitrairement cet ordre public en pouvoir exclusivement privé. **Volet publication bloqué sur cadrage**, sans correction ici ; interface privée fiable elle-même dépend des données manquantes.

### Désinformation : refus pouvant servir d'oracle

Le moteur refuse une fausse valeur égale à la vérité adverse via DISINFORMATION_MUST_BE_FALSE, avant consommation. Le service transmet ce motif. La commande existe déjà : le risque n'est pas créé par le futur formulaire, mais un formulaire faciliterait son exploitation. Un simple libellé générique ne masque pas nécessairement succès/refus et consommation. **P0 sécurité du volet désinformation**, analyse de sécurité et décision avant interface ; aucun test offensif sur partie réelle ni changement de validation pendant cet audit.

### Autres risques

- L'identité d'un adversaire ne doit jamais servir à filtrer les cibles visibles. Un compteur public de cartes ne justifie pas de projeter ses piles pour choisir un sabotage militaire.
- Les listes d'attaques révélées sont autorisées au seul Stratège pendant sa fenêtre ; cela ne permet pas une liste générale de programmations adverses.
- La couverture, la désinformation et leur provenance restent cachées au destinataire du renseignement. Le propriétaire peut voir ses seuls faits autorisés ; ne pas publier quels joueurs ont été trompés par déduction.
- Historique absent/partiel : indisponible explicitement, pas « aucune utilisation ». Pas reconstruction d'anciennes charges ou résultats.
- Changement de session/joueur et réponses tardives : conserver AuthoritativeViewSync et garde de connexion active ; ancienne commande déjà engagée éventuellement acceptée, pas annulée implicitement.
- Des règles anciennes sont notées différées dans M2.8 mais achevées dans M2.8.1 : ce sont des versions historiques, pas l'absence actuelle du Général/clandestin/bypass dans le moteur.

## 7. Priorités et découpage proposé

**Aucun pouvoir facultatif absent ne bloque à lui seul la machine à états**, car PASS/EXERCISE permettent la progression. Ils bloquent en revanche la fidélité du gameplay complet et l'accès équitable aux capacités attribuées. La fermeture d'ACCUSATION_WINDOW exige une réponse Stratège si requise : cette interaction et son fallback sont déjà implémentés. Il ne faut pas inventer un nouveau P0 de progression pour la refaire.

| Priorité / lot proposé | Dépendances et composants | Acceptation et tests prévus |
|---|---|---|
| **P1 — 141.D : réparation** | Contrats actuels suffisants ; panneau de préparation/piles propres, submitCommand et récupération existante | Une pièce et seul marqueur de la pile choisie retirés après commit valide ; refus sans mutation ; double clic/ACK perdu/reconnexion ; Vitest, WebSocket et Chrome desktop/mobile. Détails §8. |
| **P1 — 141.E : fiabiliser couverture existante** | Projection existante suffisante pour le détail courant ; MAIN à extraire localement si utile, pas refonte | Confirmation avant charge, pending/récupération stable, propres valeurs reçues après reconnexion, charge inconnue/épuisée ; réponse falsifiée livrée sans avertissement au destinataire ; tests trois couches. |
| **P1 — 141.F : contrats privés Soldat/Diplomate** | Extension additive à valider avant UI ; MilitaryPanel pour boost, panneau PREPARATION pour protection | Charges/verrous/cibles projetés uniquement à propriétaire ; snapshots historiques inconnus ; boost identifiable après reconnexion. Puis deux petits lots UI indépendants, refus/économie réseau/Chrome. |
| **P1 — 141.G : Espion** | Contrat privé contre-renseignement et clandestin, choix antérieurs persistés | D'abord compléter interface déjà présente, ensuite clandestin ; cibles autorisées, deux cibles distinctes sur partie, une programmation/manche, priorité JAMMER ; aucun renseignement anticipé, Chrome desktop/mobile. |
| **P1 — 141.H : Général** | Cadrage de publicité/auteur puis contrat ordre/points/verrou | Un ordre/manche, aucun allié identifié, compteur authoritative et reconnexion ; tests d'effet et non-effet, publication limitée aux informations validées ; Chrome après contrats. |
| **P1 — 141.I : sabotage militaire** | Jetons/verrou déjà projetés, restitution privée militaire à valider ; composants préparation et historique autorisé | Choix serveur de pile, absence de cible admissible, compteur partagé avec marché, pas application du plafond Marché au militaire ; Vitest/réseau/reconnexion/Chrome. |
| **P1 — 141.J : remplacement mission** | Options admissibles authoritative et contraintes de paire | Mission inachevée, un usage, remplacement non détenu, refus d'une deuxième collective ; décision restaurée ; vrai remplacement Chrome. |
| **P0 sécurité préalable, puis P1 — désinformation** | Examiner l'oracle déjà exposé ; arbitrage si règle/contrat doit évoluer ; projection privée dédiée | Pas d'UI tant que confidentialité de la validation n'est pas résolue. Après décision : charge unique, cible/type/valeur privés restaurés et falsification invisible au destinataire ; tests réseau de non-inférence définis selon contrat validé. |
| **P1 de clôture — rôles en navigateur** | Après lots utiles ci-dessus, plusieurs parties fictives pour inclure les huit spéciaux | Au moins une intervention Stratège sur attaque révélée, refus et timeout séparés ; tous pouvoirs joués via réseau réel et Chrome, résultats autorisés seulement, puis partie riche jusqu'à fin. |
| **P2 — explications/passifs/résultats** | Certains textes possibles depuis règles ; suivi précis seulement après projection autorisée | Pas score local, pas Force adverse, états inconnus, bilan reconnectable ; améliorer lecture sans priorité cosmétique. |
| **P2 — confort des états existants** | Styles actuels et composants conservés | Clavier, petit écran, messages communs d'attente et erreurs ; pas nouveau timer local ou dépendance. |

La numérotation proposée est nouvelle : le 141.C demandé est **cet audit**, pas l'ancien lot indicatif de draft/PASS décrit dans 141.A. Cette fiabilisation du draft et de PASS reste au backlog commun ; elle n'est ni exécutée ni réétiquetée comme terminée.

## 8. Premier lot détaillé recommandé : 141.D — Réparation

### Parcours et périmètre

En PREPARATION, présenter les seules piles propres avec `sabotaged:true`. Sélection explicite par `stackId`, récapitulatif de la pile et coût de règle de 1 pièce, confirmation avant envoi. Ne pas montrer l'auteur du sabotage ou une pile adverse. `own`/piles/ressources absents = données indisponibles, pas état réparable inventé. Pièces inconnues ne deviennent pas zéro.

Réutiliser `submitCommand`, le mécanisme d'enveloppe conservée et un guard synchrone ; étendre leur classification pour REPAIR_SABOTAGE dans ce lot, sans nouveau transport. En cas d'incertitude, bloquer une nouvelle intention et le PASS qui la dépasserait, resynchroniser puis récupérer explicitement l'originale. Le serveur valide le coût et le marqueur ; ne pas retirer optimistement le sabotage. La reconnexion n'a pas besoin d'un nouvel événement historique pour afficher la pile désormais réparée.

Fichiers candidats : main.tsx, petit composant/helper préparation dédié à la réparation, tests React, scénario de réseau isolé et scénario Playwright. Aucun changement de moteur/protocole requis par les données auditées. Si un défaut métier ou contrat bloquant est reproduit, arrêter le volet concerné et demander validation, sans corriger une règle pour faciliter l'UI.

### Critères d'acceptation

1. Action visible seulement pour une pile propre sabotée, avant ready et dans PREPARATION ; disponible pour **tout rôle**, pas seulement le Saboteur.
2. Payload exact REPAIR_SABOTAGE `{stackId}` avec ID de pile reçu, version courante et commandId stable ; pas ID de carte à la place du stackId, pas coût dans payload.
3. Confirmation annulable avant envoi ; double clic bloqué avant rerender ; aucun envoi automatique à la resynchronisation.
4. Succès réel : débit unique de 1 pièce, sabotage retiré uniquement de la pile choisie ; autres piles, historique des cartes/PM et compteurs des rôles préservés. Ne pas compenser les jetons du Saboteur.
5. Refus insuffisance de pièces, pile étrangère/inconnue/non sabotée, phase ou préparation verrouillée, version périmée : message clair et vue fraîche ; aucune mutation spéculative.
6. Refus tardif ou ACK perdu : résultat incertain distinct d'un échec ; récupération avec même ID/payload/version, aucun double débit ; restauration du résultat courant après reconnexion et aucune contamination entre sessions.
7. Si timeout/PASS a déjà fermé PREPARATION, aucun nouveau repair local ; respecter le premier CAS gagnant entre réparation et fin de préparation.
8. Vitest : rendu/choix/confirmation/pending, payload, refus, ressources zéro/inconnues, guard, version/session, projection privée. Tester les effets réels et le CAS, pas un simple typeof de la fonction.
9. WebSocket : fixture entièrement fictive dans le banc mémoire, pile sabotée obtenue par chemin moteur de test, réparation par vraie commande, ACK perdu/reconnexion/rejeu/conflit. Aucun snapshot réel ou PostgreSQL.
10. Chrome desktop/mobile : sélection, confirmation et mutation réelle de pile/solde, un refus authoritative, reconnexion et récupération ; captures sans secrets et contrôle de largeur/erreurs JavaScript. Ne pas injecter une réponse de succès dans React.
11. Suite complète Vitest, TypeScript sans émission, Playwright ciblés ; non-régression Marché/Mécanicien/pouvoirs/141.B. Arrêter uniquement les enfants du banc, vérifier 3102/5174 libres et MAIN/TEST inchangés.

## 9. Limites, isolation et arrêt

Aucun test, serveur, navigateur ou commande de jeu lancé pendant 141.C. Aucun accès PostgreSQL partagé ou sauvegarde MAIN/TEST, aucun redémarrage, installation, migration, scheduler historique ou coordination multiprocessus. Les constats de confidentialité sont statiques et les résultats antérieurs sont attribués à leurs lots, sans nouvelle certification.

Les règles de durée, de coût, de charges et de score restent LOCKED. Les publications du Général et la sûreté de désinformation exigent un cadrage avant développement ; aucune décision produit n'est prise ici.

**Seul `docs/ux/PLAN-POUVOIRS-REACT-141C.md` est créé. Arrêt pour validation explicite avant tout lot d'implémentation.**
