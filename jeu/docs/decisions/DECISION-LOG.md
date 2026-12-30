# A.N.T. — Decision Log

## 2026-12-30 — M5.6-R3 : musique au démarrage seulement

Demandé par l’utilisateur. La musique « Arcade » se joue seulement avant la partie (accueil et salle d’attente). Pendant la partie, on n’entend que les bruits des animations : plus de musique, ni de vent, ni d’insectes. Les deux autres musiques et leur choix sont retirés ; elles restent dans l’historique (commit 4c62579). Remplace la partie musique de M5.6-R1.

## 2026-12-30 — M5.6-R2 : affiche imprimée

Choisi par l’utilisateur parmi trois styles. Tout le jeu passe en affiche imprimée : quelques encres à plat, papier crème, traits noirs, ombres en points. Les images passent par `scripts/affiche.py`, qui servira aussi aux futures images ; `poster.css` change les couleurs et les titres (Stardos Stencil), `styles.css` garde la mise en page. Les règles et la géométrie de la carte ne changent pas.

## 2026-12-30 — M5.6-R1 : menu et musiques

Demandé par l’utilisateur. Un bouton « Menu » est présent pendant toute la partie : revenir au menu général, sons, musique. Il remplace le bouton qui coupait le son. La place est gardée (« Reprendre ma place ») tant que la partie n’est pas finie ; à la fin, « Revenir au menu » est aussi au-dessus du classement et la place est oubliée. Trois musiques au choix, composées pour le jeu et calculées par le navigateur (`synth.ts`, `music.ts`) : Veille d’armes (inchangée, par défaut), En marche, Arcade. Niveaux égalisés d’après leur mesure. Le choix reste sur l’appareil.

## 2026-12-30 — M5.5-R8 : table de six

Approuvé par l’utilisateur (numéro 8 : « Tu peux valider toutes tes recommandations »). L’hôte choisit 6 ou 9 joueurs dans la salle d’attente (`/lobby/:code/size`, `Lobby.size`, absent = 9). Six joueurs : trois armées de deux, quatre rôles spéciaux et deux Soldats, un seul allié. Seuils communs : 13 combats, 4 armes lourdes, 8 renseignements (`collectiveGoals`). Vérité : 1 PM pour deux bonnes réponses (dix réponses au lieu de seize). Neuf manches, marché et prix inchangés. Le moteur refuse toute autre taille, et refuse six sans `rebalanced`.

Simulation, 250 parties : PM moyen 26,5 (23,4 à neuf), chaque place du marché gagne entre 14 et 18 % (part égale : 17 %), rôles entre 10 % (Agent double) et 22 % (Soldat), meneur après la manche 9 gagnant dans 85 % des cas.

## 2026-12-30 — M5.5-R7 : fin dévoilée peu à peu

Approuvé par l’utilisateur (numéro 6). À la fin, `FinalReveal.tsx` montre les armées de la plus faible à la plus forte, puis les joueurs du dernier au vainqueur, une fois par partie et par appareil (`ant-fin-vue`). « Passer » mène au classement, « Revoir la fin » la rejoue. Aucune donnée nouvelle : tout vient du débriefing.

## 2026-12-30 — M5.5-R6 : marché et carte

Approuvé par l’utilisateur (numéros 7, 12 à 15, 17). Pour attendre moins au marché, on choisit avant son tour : l’achat ou le passage part tout seul quand le tour arrive, si la carte est toujours là. C’est une aide de l’écran ; l’ordre et les règles ne changent pas, et la durée d’un tour reste 35 s, car il avait demandé plus de temps. `market.turns` (public) donne l’ordre de la manche. La carte montre qui achète et qui vient de construire. Un joueur dont on espionne l’armée est placé tout seul, marqué « à vérifier », une seule fois par renseignement. Le Mécanicien a un bouton unique, montré seulement quand son pouvoir débloque la carte.

## 2026-12-30 — M5.5-R5 : robots et joueur parti

Approuvé par l’utilisateur (numéros 9 et 11 de la liste). Les robots (`auto-brain.ts`) ne lisent que leur propre `GameView`. Ils choisissent des missions atteignables, estiment ce qu’une carte ouvre ensuite, utilisent leur rôle, évitent un allié connu et tiennent compte des alliances promises. Une personne déconnectée depuis 60 s est remplacée par la même logique, sans ses pouvoirs à usage limité, tant qu’au moins une autre personne est présente. Si plus personne n’est là, seules les échéances font avancer la partie, comme avant.

## 2026-12-30 — M5.5-R4 : règles rééquilibrées (`rebalanced`)

Approuvé par l’utilisateur (« Tu peux valider toutes tes recommandations »). Seules les parties créées ensuite les ont ; les anciennes gardent leurs règles.

- Instant de Vérité : seules les bonnes réponses comptent, PM = min(5, plafond(bonnes / 3)). Rien si aucune réponse n’est envoyée. Remplace la conversion −16..16 (141X-R1).
- Espionner : Force 1, Rôle 1, Armée 2 énergies (au lieu de 1, 2, 3).
- Attaque gagnée : +1 PM, 3 au plus par partie. Montré au joueur dans ses résultats de manche.
- Arsenal interdit : +2 pièces.
- Missions : M_TEMPO_01 3 exercices ; M_ECO_02 5 pièces et 4 énergies ; M_BUILD_04 devient difficile, 4 PM ; M_COLLECTIVE_01 20 combats et 5 participations ; M_COLLECTIVE_03 12 renseignements et 3 tentatives.
- Agent Double : 3 couvertures ; +3 PM si la moitié des joueurs au plus trouvent son armée. Si personne ne répond, il a donc le bonus.
- Marché : pas deux fois la même carte visible dans une rangée tant qu’une autre reste dans la pioche.
- Préparation : un joueur sans aucun choix est prêt d’office ; si tous le sont, le marché ouvre aussitôt.

Mesures (300 parties simulées, joueurs programmés) : `/mnt/project-files/audit/`. Tests : `packages/game-core/src/rebalanced.test.ts`.

## 2026-12-30 — M5.5-R3 : messages tout prêts

Décision utilisateur : phrases toutes prêtes, à un joueur en secret ou à tous. Le jeu ne dit jamais si un message est vrai. Ajout de Claude : « D’accord » et « Non », pour pouvoir répondre. Les messages sont hors de l’état de partie (ils ne changent pas sa version, donc ne font jamais échouer un choix) et gardés en mémoire seulement : un redémarrage du serveur les efface. Les robots répondent, peuvent mentir et tiennent leur parole 8 fois sur 10.

Le même jour, Gauthier a validé toutes les recommandations de la liste des 25 améliorations.

## 2026-12-30 — M5.5-R2 : bonus de l'armée la plus forte

Décision utilisateur : à la fin, les trois joueurs de l'armée la plus forte gagnent chacun 3 PM. La victoire reste individuelle. Précisions de Claude, à confirmer après essai : la force d'une armée est la somme des PM de cartes de ses membres, et des armées à égalité au sommet reçoivent toutes le bonus. Réglé à la création (`armyBonus`) : une partie déjà commencée n'a pas ce bonus.

## 2026-12-30 — M5.5-R1 : ordre du marché tournant

Décision utilisateur : l'ordre, tiré au départ, tourne d'une place à chaque manche. Le premier passe dernier.

## 2026-12-29 — M5.4-R3 : « Espionner la force » révèle aussi les catégories

Décision utilisateur : un renseignement de force réussi livre, en plus de la puissance totale, la catégorie de chaque carte construite par la cible à ce moment (composant, arme, arme lourde, arsenal interdit). Ni le nom des cartes, ni leur famille, ni l'ordre de construction. Seul l'espion les reçoit, à la livraison de fin de manche. Un renseignement bloqué ne livre rien. Prix inchangé : 1 énergie. Vaut aussi pour le renseignement clandestin de force de l'Espion. Les renseignements déjà livrés avant cette règle ne contiennent pas les catégories et ne sont pas complétés.

## 2026-12-29 — M5.4-R2 : carte d'état-major et écran unique

Décision utilisateur : carte d'état-major vue du dessus en relief marqué, galon identique pour tous les joueurs, caisse fermée par construction adverse, un seul écran sans onglets. Le classement des joueurs reste privé et sans effet sur les règles. Montrer la catégorie des constructions après un espionnage de force réussi est souhaité, mais non codé : ce serait un ajout aux règles, à confirmer. Dans le moteur, un renseignement de force n'est jamais faux (la désinformation ne porte que sur l'armée ou le rôle) ; il peut seulement être bloqué.

## 2026-12-29 — M5.4-R1 : compte à rebours à toutes les étapes limitées

- Choix de l'auteur du jeu. Remplace la limite « deux phases » de 141N-R1 ; ses autres règles restent en vigueur.
- `decisionDeadline` couvre aussi MARKET, MILITARY_PROGRAMMING, ACCUSATION_WINDOW et TRUTH_PHASE. Au marché, la date est celle du tour en cours.
- La date est la même pour tous les joueurs. Durées, scheduler et snapshots inchangés.

## 141P-R1 — Correction technique de confidentialité du renforcement Soldat

- Correction autorisée de l'incrément supplémentaire observable entre ATTACK et SOLDIER_BOOSTED_ATTACK, seulement s'il ne constitue pas une frontière de commit nécessaire.
- Charge et drapeau de renforcement restent dans le candidat authoritative unique ; CAS, idempotence, snapshots historiques et règles de combat/coût/score préservés.
- Pas de masquage de version dans React ou GameView. Comparer les traces complètes des tiers, y compris versions, messages, rejeux et reconnexions ; conserver le test rouge initial.
- Reprise Chrome conditionnée à la correction démontrée. Aucun changement de scheduler, migration ou activation MAIN/TEST.

## 2026-11-04 — 141N-R1 : échéance de décision affichable dans React

- Extension additive optionnelle de GameView : `decisionDeadline?: { phase: "MISSION_DRAFT" | "PREPARATION"; round: number; expiresAt: string }`.
- Seule la date authoritative persistée est convertie en chaîne ISO ; aucune échéance déduite, renouvelée ou prolongée à la reconnexion.
- Champ strictement limité aux deux phases autorisées, sans décision adverse ni métadonnée interne de fenêtre.
- Compte à rebours client indicatif ; aucune transition locale ni fallback client. Si la date fiable manque, aucun décompte inventé.
- Durées90/30 secondes, scheduler, snapshots et contrats historiques inchangés ; aucune migration.

## 2026-11-04 — 141.K / 141.L : visibilité de l'Ordre public, LOCKED

- 141K-R1 : l'ordre accepté est publié dès son commit authoritative, sans auteur identifié ou métadonnée d'attribution dans cette publication.
- 141K-R2 : aucun résultat individuel de Commandement public.
- 141K-R3 : chaque joueur voit seulement son propre compteur de Commandements dans sa projection privée.
- 141K-R4 : visibilité réservée aux nouvelles parties.
- 141K-R5 : parties historiques, événements et snapshots préservés ; aucune migration ou publication rétroactive.
- Le pouvoir reste incitatif : aucune action interdite, aucun changement de coût, charge, phase, durée, condition de Commandement ou score.
- La version technique `ANT_MVP_1_PUBLIC_GENERAL` applique cette visibilité et conserve les contrats générés d'identités de 141.I/J. Les trois versions antérieures gardent leurs projections et contrats.

## 2026-11-04 — Application de R1–R5 à la désinformation adverse, 141.J

- Le joueur conserve le choix d'un autre joueur et du type ARMY/ROLE. Pour les nouvelles parties, la valeur exacte est générée uniformément côté serveur parmi les valeurs canoniques différentes de la vérité, sans être révélée au programmeur.
- `ANT_MVP_1_SERVER_IDENTITIES` ajoute ce contrat adverse au contrat personnel généré. `ANT_MVP_1` et `ANT_MVP_1_SERVER_COVER` conservent leur contrat adverse manuel ; aucune conversion de partie existante.
- Les charges, phases, cibles, coûts, blocages, priorités et déclenchements restent ceux des contrats LOCKED. Pas de nouveau résultat, historique ou état de consommation adverse projeté. Seuls les choix personnels et compteurs propres nécessaires à l'interface sont exposés au propriétaire.
- Aucun arbitrage du Général, scheduler historique ou changement de persistance multiprocessus dans ce lot.

## 2026-11-04 — 141.I : couverture personnelle et désinformation, R1–R5 LOCKED

- R1 : couverture personnelle et désinformation adverse relèvent de la nouvelle politique, avec cadrage et implémentation séparés. 141.I.1 implémente uniquement la couverture ; 141.I.2 reste un audit.
- R2 : génération uniforme serveur d'une valeur admissible différente de la vérité. Cette valeur reste cachée au programmeur, y compris après reconnexion.
- R3 : nouvelles parties uniquement ; version explicite immuable par partie. Les anciennes parties conservent contrats, événements et valeurs sauvegardées, sans migration ni nouveau tirage à la restauration.
- R4 : aucune cible ajoutée à la couverture personnelle.
- R5 : autres phases, charges, limites, blocages de renseignements, déclenchements, visibilité et scores inchangés hors masquage explicitement décidé.
- Correction utilisateur du §7 : caractériser le choix manuel historique de couverture, sans présumer d'oracle personnel. L'oracle adverse démontré en 141.G reste un sujet distinct, non corrigé dans ce lot.
- Identifiants techniques : `ANT_MVP_1` conserve le contrat manuel ; `ANT_MVP_1_SERVER_COVER` désigne les nouvelles parties à couverture générée seulement. Aucun changement de politique adverse dans cette version intermédiaire.

## 2026-11-02 — 139-R4 : délai MISSION_DRAFT LOCKED

- Fenêtre commune de **90 secondes**, ouverte au commit authoritative qui enregistre les offres et l'entrée en MISSION_DRAFT ; échéance absolue persistée, indépendante de gameVersion.
- 138-R1 : les choix non verrouillés à expiration sont tirés uniformément parmi les paires admissibles de leur offre privée, selon la validation authoritative existante.
- Le temps continue pendant déconnexion ; aucune reconnexion ou lecture ne renouvelle le délai. Premier commit CAS valide gagnant, aucune sélection manuelle commise remplacée.
- Aucun délai créé rétroactivement pour les snapshots historiques sans échéance ; aucune réparation d'offre historique impossible autorisée.
- Raccordement limité au scheduler mémoire isolé validé en 135.C/B.1. Aucun scheduler historique/persistant ou propriétaire distribué ajouté. Lot 139.C non engagé.

## 2026-11-01 — Arbitrages 138-R1/R2/R3 LOCKED, portée de l'étape 139

- **138-R1** : en cas de timeout de sélection des missions, le serveur choisit uniformément une paire parmi les paires admissibles de l'offre privée du joueur. Aucun délai ni mécanisme supplémentaire n'est déduit de cette décision. Implémentation réservée au lot 139.B, non réalisé en 139.A.
- **138-R2** : un sabotage posé sur une carte du Marché reste actif tant que la carte est invendue. Il est consommé lors du premier achat valide de cette carte pendant la partie. Aucun résultat terminal, remboursement ou autre règle ajouté ; lot 139.C non réalisé en 139.A.
- **138-R3** : toute nouvelle offre privée de missions doit contenir au moins une paire légalement sélectionnable. Lot 139.A uniquement autorisé dans l'intervention actuelle, sans sélection automatique d'une paire.
- La récupération des anciennes parties avec une offre impossible **n'est pas arbitrée**. Aucune régénération implicite d'offre persistée, aucune activation du scheduler historique ou extension multiprocessus autorisée par ces décisions.

| Date | Subject | Decision | Status |
|---|---|---|---|
| 2026-09-18 | Technical Design M1 | State machine, data model, event system, view projection, command contracts and software architecture accepted | LOCKED |
| 2026-09-18 | General scoring | +1 PM per 2 complete Command points, max +3 PM | LOCKED |
| 2026-09-18 | Instant de Vérité | floor(raw*5/24), minimum 1 when raw>0 | LOCKED |
| 2026-09-18 | MVP-9 roster | 6 unique special roles drawn from 8 + 3 Soldiers | LOCKED |
| 2026-09-18 | Mission thresholds | Keep V1 values configurable pending playtests | TO_TEST |
| 2026-09-18 | Timers | Configurable pending UX tests | TO_TEST |

## 2026-09-18 — M1 Technical Design locked
M1.1–M1.6 validated as the implementation architecture. M2 begins with executable Game Core.

## 2026-09-18 — M2.1 secret setup boundary
Lobby players have no client-supplied Army/Role. Secret identities are assigned by authoritative Game Core at game start; viewer projections expose only the owner's identity.

## D-2026-09-18-M23 — Card catalogue boundary
- Decision: M2.3 implements the generic Market/Craft engine without inventing missing production card definitions.
- Reason: the validated V1 reference states that the current catalogue is retained but does not enumerate it.
- Impact: canonical card data must be supplied/recovered before production balancing/content integration; technical fixture cards remain test-only.
- Status: IMPLEMENTED.

## D-2026-10-03-M261 — Intel role countermeasures
Status: LOCKED / IMPLEMENTED
- Spy Counter-intelligence: anticipatory PREPARATION target, self allowed, first targeting Intel blocked, ×1/game, charge spent on activation.
- Double Agent Cover: ×2/game, max 1/round, prepares false ARMY or ROLE about self.
- Double Agent Disinformation: ×1/game, prepares false ARMY or ROLE about another player.
- Priority: Jammer → Spy → Cover → Disinformation → Truth.
- False Intel is delivered as ordinary Intel; falsification provenance remains server-only.

## D-2026-10-03-M27 — Combat force calibration boundary
Status: IMPLEMENTED

The V1 source defines Force components and combat outcomes but does not provide numeric values for active-card alignment or Defense Force bonus. M2.7 keeps these as authoritative server-side resolver inputs rather than inventing production values. Known modifiers (Soldier passive +1, Saboteur -2) are implemented directly.

## D-2026-10-03-M28 — Role Engine implementation boundary
Status: IMPLEMENTED

M2.8 implements only role behavior explicitly supported by validated sources. Ambiguous command semantics (General Order, Spy additional Intel type/timing, Mechanic ignored prerequisite selection) remain deferred rather than invented. Per-game role charges are preserved across rounds.


## 2026-10-03 — M2.8.1 role contracts LOCKED
- Spy Clandestine Network ×2: free additional Intel during PREPARATION; normal Intel chain; two different targets across game.
- General Public Order: ATTACK / DEFENSE / INTEL / EXERCISE; +1 Command max/round if another true-army ally resolves it; satisfying ally remains secret.
- General PM: min(floor(CommandPoints/2),3).
- Mechanic bypass ×1: ignore one exact recipe requirement for WEAPON or HEAVY_WEAPON; remaining requirements mandatory; not FORBIDDEN_ARSENAL.


## 2026-10-03 — M2.9 implementation
- MissionEngine uses structured predicates for the 21 canonical V1 missions.
- Mission rewards are one-shot private PM credits.
- Round closure order implemented: deferred effects -> accusation resolution -> round closing -> private Intel delivery -> round end.
- Mission thresholds remain calibration parameters/source values; no new thresholds invented.


## 2026-10-04 — M2.10 implementation
- Instant de Vérité implements the LOCKED MVP-9 raw maximum 24 and TruthPM conversion.
- Missing Truth submission on timeout = incorrect / raw 0.
- Final identities, missions and score details remain hidden until collective Truth lock and final scoring.
- Final total = cardsPM + missionsPM + rolePM + truthPM.
- No unsupported role-score predicate was invented; incomplete historical role counters remain an explicit integration item.


## 2026-10-04 — Truth wrong-answer penalty LOCKED
- Every wrong Army answer: -1 raw.
- Every wrong Role answer: -1 raw.
- Correct Army: +1; correct Role: +1; both correct add +1.
- MVP-9 raw range becomes -16..24.
- TruthPM is 0 for raw <= 0; positive raw retains the existing conversion against max 24.
- This supersedes the previous no-penalty Truth raw scoring.

## 2026-10-04 — M2.11 consolidation
- Combat coin settlement made conservative and deterministic; no minting on impossible steals.
- Final scoring derives Spy and Double Agent results from locked Truth submissions and Diplomat from full combat history.
- Remaining unresolved Game Core lock blockers are documented in M2.11 audit.


## 2026-10-04 — Instant de Vérité scoring correction LOCKED
- Correct Army = +1, wrong Army = -1.
- Correct Role = +1, wrong Role = -1.
- No extra both-correct bonus.
- Per opponent: +2 / 0 / -2. MVP-9 raw range: -16..16.
- TruthPM keeps a 0..5 scale with denominator 16; raw <= 0 => 0.

## 2026-10-04 — M2.12 Core Lock Candidate
- Diplomat first-delivered-Intel +1 coin passive integrated.
- Saboteur counterfactual combat evidence integrated from authoritative snapshots.
- Remaining blockers are explicitly documented and not guessed.


## 2026-10-04 — Truth combined-answer correction (supersedes prior Truth entries)
The combined Army + Role result is exactly +2, not +3. There is no both-correct bonus.
At 9 players the authoritative raw range is -16..16.


## 2026-10-06 — M2.13 Game Core combat/scoring decisions LOCKED
- Defense = +2 Force.
- Alignment = +1 Force per constructed card in stacks matching the player's true Army; consumed cards count once; UNIVERSAL alone does not.
- Strategist = +3 PM if the cancelled attack would have won, evaluated authoritatively at cancellation.
- Soldier = +3 PM with >=2 wins and <=1 loss; draws neutral.
- These decisions close the outstanding Game Core rule blockers from M2.12.


## 2026-10-06 — M3.1 Multiplayer Server Foundation
- Server remains authoritative; clients receive only per-viewer projections.
- Network mutations use commandId + expectedGameVersion.
- Duplicate accepted commandIds are idempotent retries.
- Stale versions are rejected with a fresh private view for resynchronization.
- Reconnection rebuilds client state from authoritative server state.
- Repository abstraction introduced; PostgreSQL/Drizzle adapter deferred to persistence milestone.


## 2026-10-06 — M3.2 command registry
- Player-facing Game Core commands are exposed through the authoritative server dispatcher.
- Domain legality remains owned by Game Core; server dispatch does not duplicate rules.
- Transport/authentication remains the next layer and is not falsely claimed as running.


## 2026-10-06 — M3.3 Real-time Transport
- WebSocket identity is bound to an authenticated SessionPrincipal; message body identity is never trusted.
- Zod validates command envelopes before authoritative dispatch.
- Fastify `/ws` and `/health` adapters introduced.
- Reconnect always restores a fresh per-player authoritative projection.
- Transport dependency runtime remains to be certified; no false TESTED claim.


## 2026-10-06 — M3.4 Persistence & Concurrency
- Accepted mutations commit through repository compare-and-swap against the pre-command game version.
- PostgreSQL persists authoritative JSONB snapshots; audit events are append-only and commandId-unique.
- Architecture remains snapshot + event/audit log rather than full event sourcing.


## 2026-10-06 — M3.5 Presence / timeout recovery
- Disconnect does not remove a player from the match or invalidate them as a target.
- Presence is authoritative state and persisted through CAS.
- Phase timeouts route to the already-defined Game Core fallback actions.
- Timer durations remain configurable/test values, not LOCKED.
- Truth timeout debt fixed: missing opponent guesses count as incorrect.


## 2026-10-06 — M3.6 Multiplayer/security certification suite
- Added explicit secret-projection, stale-version, idempotency, CAS race, reconnect and gateway identity tests.
- Strict dependency-free server/core typecheck passes.
- Vitest execution remains uncertified due environment timeout; M3.7 cannot honestly be LOCKED until runtime certification.


## 2026-10-06 — M4.1 thin client opened in parallel with M3.7 certification
- Client state is projection-only; no authoritative rules are duplicated client-side.
- Reconnect/resync replaces client view from server authority.
- Functional UI shell follows locked A.N.T. DA but remains intentionally low-fidelity for rapid playtest iteration.


## 2026-10-06 — M3.7 Server Lock
- M3 server architecture and implementation baseline LOCKED.
- M4 is authorized to proceed against this protocol/server contract.
- Runtime infrastructure certification is explicitly separated as M3-RC and remains 🧪; no false claim that Vitest, Fastify/Zod/Drizzle runtime or live PostgreSQL passed.
- Reopen M3 only for certification defect, security defect, or later LOCKED rule impact.

## 2026-10-26 — Campagne parfaite : événements simultanés LOCKED
- Si la troisième victoire et la deuxième défaite surviennent simultanément dans une même résolution militaire, la mission M_COMBAT_05 est refusée.
- L'ordre technique des combats dans une collection ne constitue pas une chronologie réglementaire.
- Une mission déjà acquise avant cette résolution reste acquise ; sa récompense n'est pas répétée.

## 2026-10-26 — Timeout de l'intervention du Stratège LOCKED
- À expiration de sa fenêtre d'intervention, l'intervention du Stratège est automatiquement passée, sans consommation de charge.
- L'accusation du Stratège constitue une décision distincte et est traitée séparément.
- Décision consignée à l'étape 105 ; son implémentation est différée et n'est pas incluse dans la correction du verrouillage de préparation.
- Étape 107 : fallback intégré au traitement authoritative des timeouts, avec accusation et intervention traitées séparément, sans consommation de charge. Le scheduler général n'est pas raccordé au lanceur dans cet incrément.

## 2026-10-27 — Catalogue Marché : cinq décisions LOCKED (étape 112)

### Décision 1 — UNIVERSAL
- Une carte UNIVERSAL peut satisfaire un prérequis AIR, NAVAL ou LAND.
- Une même carte physique ne peut satisfaire qu'un seul emplacement de recette ; les cartes actives consommées doivent être distinctes.
- UNIVERSAL n'est pas une quatrième armée et ne donne pas de bonus d'alignement à elle seule.

### Décision 2 — Jugement Dernier
- « 3 armes de chaque armée » signifie trois armes distinctes au total, affectables respectivement à AIR, NAVAL et LAND.
- Les cartes UNIVERSAL peuvent satisfaire une famille manquante, sans réutiliser une même carte.

### Décision 3 — Les deux liées
- Chaque carte consommée doit être liée à la carte construite, en tenant compte de la polyvalence UNIVERSAL.
- Les deux cartes consommées ne sont pas obligées d'être liées entre elles.

### Décision 4 — Symbole /
- Le symbole `/` signifie OU entre plusieurs recettes alternatives.
- Une seule branche complète doit être satisfaite ; les exigences de branches différentes ne peuvent pas être combinées pour remplacer une branche complète.

### Décision 5 — Dimensionnement MVP
- Pour neuf joueurs et neuf manches, conserver exactement les quantités de la colonne N de « Liste des cartes » dans A.N.T. (1).xlsx : COMPONENT 63, WEAPON 27, HEAVY_WEAPON 18, FORBIDDEN_ARSENAL 9, total 117.
- Conserver les 87 définitions, dont les 24 à quantité zéro, sans distribuer ces dernières dans le paquet MVP.
- Les maxima historiques de F et les emplacements visibles du Marché ne remplacent pas ces quantités.

Consolidation documentaire uniquement : ces décisions remplacent les interprétations concurrentes des documents de travail de l'étape 110. Aucune intégration du catalogue au moteur ni modification d'une partie existante n'est réalisée à l'étape 112.

## 2026-10-27 — Cycle de vie du Marché officiel LOCKED (étape 116)

### Mélange initial
- Au début de chaque partie, les exemplaires du Marché sont mélangés aléatoirement, séparément par catégorie.
- Le mélange est autoritaire côté serveur et reproductible dans les tests grâce à une graine contrôlée.

### Conservation des invendus
- Les cartes invendues restent visibles d'une manche à l'autre.
- Seuls les emplacements libérés par les achats sont réapprovisionnés. L'ouverture initiale des emplacements aux manches 1, 3 et 5 reste inchangée.

### Aucun retrait hors achat
- Dans le MVP, aucune carte visible ne peut être retirée du Marché autrement que par un achat valide.
- Aucune défausse ni réintégration au paquet n'est prévue.
- Les éventuels effets spéciaux futurs devront faire l'objet d'une décision distincte.

L'étape 116 prépare uniquement les fonctions internes et leurs tests ; elle n'active pas le catalogue dans les parties nouvelles ou existantes. L'ordre résultant du mélange est conservé dans les réserves et emplacements du GameState existant, sans ajout de champ persistant.

## 2026-11-01 — Connexion WebSocket unique par joueur LOCKED (étape 129)

- Politique MVP : **une seule connexion WebSocket active par joueur dans une partie** (option A).
- Une nouvelle connexion authentifiée remplace la précédente. L'ancien socket devient inactif : ses nouvelles commandes sont refusées et il ne reçoit plus de nouvelles projections privées.
- La fermeture tardive de l'ancien socket ne supprime pas la nouvelle connexion et ne modifie pas sa présence.
- La nouvelle connexion reçoit la projection authoritative et peut commander normalement.
- Une commande déjà engagée dans le service authoritative avant remplacement peut aboutir ; une commande déjà acceptée n'est jamais annulée par la reconnexion.
- La récupération d'une commande incertaine utilise l'enveloppe et le commandId originaux, sans retry automatique ni double effet.
- L'ancien onglet n'est plus actif. Il peut reprendre la main seulement en ouvrant une nouvelle connexion authentifiée, qui remplace alors l'actuelle selon la même politique.

Implémentation et limites de transport : voir [gestion des connexions](../technical/WEBSOCKET-CONNECTIONS.md). Aucun changement des règles du jeu ni du schéma persistant.

## 2026-11-01 — Échéances authoritative MVP LOCKED (135.C, validation de 135.B)

- P1 : PREPARATION 30 s, MILITARY_PROGRAMMING 30 s, ACCUSATION_WINDOW 25 s et TRUTH_PHASE 90 s, échéance commune avec décisions individuelles. MARKET : 20 s par tour individuel. Intervention du Stratège indépendante, même échéance que l'accusation. Départs et arrêts : matrice `docs/market/ARBITRAGE-TIMEOUTS-135B.md`, au commit authoritative de la nouvelle phase ou du nouveau tour ; une réponse individuelle ne renouvelle pas l'échéance commune.
- P2 : le temps continue pendant l'arrêt serveur. Une échéance persistée dépassée peut être traitée après reprise ; toute nouvelle fenêtre commence lors de son nouveau commit avec son délai complet, sans simulation rétroactive de tours supplémentaires.
- P3 : aucune échéance déduite pour les anciennes sauvegardes. Leur activation requiert une intervention administrative explicite, ciblée et traçable ; aucune activation sur lecture, reconnexion ou chargement.
- P4 : métadonnées internes d'échéance versionnées, persistées atomiquement avec les transitions CAS ; aucune date fournie par le client ni projection privée supplémentaire.
- P5 : premier commit CAS valide gagnant ; une commande manuelle tardive peut gagner avant que le timeout ne commette sa transition.
- P6 : un seul propriétaire d'ordonnancement par partie pour le MVP. Aucune coordination distribuée garantie.
- Ces décisions remplacent le statut uniquement prototype des cinq durées M3.5. Les fallbacks moteur restent inchangés ; aucune durée ni action automatique ajoutée pour MISSION_DRAFT ou les phases automatiques.
- Lot A limité aux fondations persistantes et gardes de concurrence : **aucun scheduler raccordé aux lanceurs**. Lot B soumis à une nouvelle validation.

## 2026-11-01 — Portée du raccordement scheduler 135.C B.1 validée

- Activation explicite, désactivée par défaut, uniquement dans le banc mémoire isolé et son harnais de test vérifié. ANT_ISOLATED=1 et ANT_ISOLATED_STORAGE=memory explicites, repository réel InMemoryGameRepository privé, sessions éphémères, aucun pilote PostgreSQL partagé ni fallback de stockage.
- Port réseau 3102 ; exception uniquement pour les tests entièrement en mémoire, sans écoute. Un propriétaire d'ordonnancement par processus autorisé et par partie de son dépôt privé ; aucune coordination distribuée ajoutée et P6 inchangée.
- Aucun raccordement du scheduler aux lanceurs historiques, à MAIN/TEST ou au stockage PostgreSQL partagé. Le blocage de propriété du chemin historique décrit dans le lot B reste hors du périmètre B.1.

## 2026-11-01 — Contrat privé des pouvoirs Marché 136.A, option B validée

- Projection additive, réservée au propriétaire STRATEGIST/SABOTEUR : charges, usages, verrous, programmations et résultats connus.
- Journal privé authoritative des activations et résolutions, persisté avec les effets dans le snapshot ; identifiants stables et absence de reconstruction des résultats d'anciennes sauvegardes. Disponibilité de l'historique explicitement complète, partielle ou indisponible.
- L'historique observe les règles existantes : aucun changement de prix, charge, cible admissible, durée ou nettoyage de sabotage. Aucune nouvelle expiration d'une carte invendue.
- Aucun développement React dans 136.A ; son raccordement reste soumis à validation de cette étape.

## 2026-11-06 — Tentative privée de sabotage militaire LOCKED (141S-R2)

- R2.1 : une tentative valide consomme un jeton partagé même sans pile admissible.
- R2.2 : le verrou de manche s'applique dans tous les cas acceptés.
- R2.3 : résolution immédiate et atomique dans le même CAS ; aucun délai ajouté.
- R2.4 : le succès effectif n'est pas révélé au Saboteur. Sa décision personnelle contient seulement round et targetPlayerId, sans pile ni état de réparation.
- R2.5 : comportement historique inchangé ; aucun débit, effet, refus ou snapshot passé requalifié.
- R2.6 : nouvelle règle réservée aux nouvelles parties, identifiées par une nouvelle rulesetVersion à la création. Aucun changement de version à la restauration.

Voir docs/security/ARBITRAGE-SABOTAGE-MILITAIRE-141S-R2.md pour l'étude ; les présentes décisions utilisateur remplacent son statut de proposition sur ces six points. Les autres gardes, charges, effets et la réparation restent inchangés.

## 2026-11-07 — 141X-R1 — Terminologie de l'Instant de Vérité

Décision utilisateur : préserver la mécanique M2.13 existante de score brut et sa conversion en 0 à 5 PM. Dans le cahier 141.X, « ±1 PM par réponse » s'interprète provisoirement comme « ±1 point brut par réponse ». Une armée et un rôle corrects donnent +2 brut, sans bonus combiné. Pour neuf joueurs, 16 brut donnent 5 PM ; un brut inférieur ou égal à zéro donne 0 PM ; sinon `max(1, floor(raw * 5 / 16))`.

Clarification documentaire uniquement : aucun changement du moteur, des contrats de gameplay, du barème ou des scores historiques. Les anciennes formulations remplacées restent dans le journal pour traçabilité. Voir docs/ux/INSTANT-VERITE-ACK-RECONNECT-141X.md pour les sources comparées et la limite concernant le cahier V1 autonome non localisé.


## 2026-12-30 — M5.7 — Une partie plus facile à suivre

Demande de Gauthier après sa première partie entière (17 h 00 UTC) : « ça va un peu vite », animation sur les cartes du marché, « savoir qui a pris quoi à peu près », rappel du cycle des armées, résultats « en parallèle » des actions.

- R1, rythme : un achat de robot toutes les 3 s, 3,5 s avant le premier, 10 s de lecture quand la préparation se passe toute seule. Délais : préparation 60 s, marché 50 s, opérations 75 s, Stratège 40 s, Vérité 180 s. Annonce d'étape 3,5 s, écran de fin de manche 16 s.
- R2, achats publics : joueur, manche et catégorie de carte (`market.purchases`), jamais le nom, l'armée ni les PM. Remplace le secret de la catégorie (M5.4-R3) ; « Espionner la force » garde la puissance exacte. Niveau choisi par Claude, à confirmer. La carte qui part était déjà visible de tous au marché.
- R3, cycle Mer > Air > Terre > Mer : rappel seulement. Règle inchangée, il ne départage que deux Forces égales.
- R4, résultats : chaque action a sa ligne et son résultat. Un espionnage bloqué est dit à l'espion après la manche, sans la cause ni l'auteur. Seuls attaquant et défenseur voient un combat, comme avant.
- Champs absents sur les parties commencées avant : l'écran s'en passe.
