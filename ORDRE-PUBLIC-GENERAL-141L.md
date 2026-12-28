# 141.L — Ordre public du Général : authoritative et React

Date : 04/11/2026. **Implémentation terminée, soumise à validation. Arrêt avant 141.M.** Aucun déploiement ou changement de partie réelle.

## 1. Préflight et décisions appliquées

Sources confrontées : [arbitrage 141.K](ARBITRAGE-ORDRE-PUBLIC-141K.md), [plan 141.C](PLAN-POUVOIRS-REACT-141C.md), [cadrage 141.E](CADRAGE-POUVOIRS-141E.md), journal LOCKED, M2.8/M2.8.1 et contrats M3, moteur/protocole/projections/service/React, versionnement 141.I/J et tests associés. Le cahier V1 autonome reste non retrouvé dans le dépôt ; son contenu n'est pas reconstitué.

Priorité : décisions explicites de la demande 141.L, autres décisions LOCKED applicables, contrats non remplacés, puis rapports historiques. Le compteur privé, encore soumis à décision en 141.K, est maintenant explicitement autorisé par 141K-R3. Aucun nouvel arbitrage n'est pris ici.

| Préflight | Constat et réponse |
|---|---|
| Contrat | GENERAL_ORDER en PREPARATION avant ready ; quatre consignes, une programmation/manche |
| Commit | État, ID accepté et transitions committés au CAS ; broadcast des projections après succès seulement |
| Événements | Pas d'événement public spécifique contenant l'auteur ; messages GameView/ACK existants |
| Projections antérieures | Aucun ordre ou compteur exact du Général projeté |
| Identités | Identité propre dans own ; adversaires limités à leurs données publiques jusqu'au débrief autorisé |
| Versions | Champ rulesetVersion déjà persisté ; trois versions à conserver, quatrième valeur possible sans schéma supplémentaire |
| React | Aucun formulaire GENERAL_ORDER antérieur ; mécanismes submitCommand/CommandRecovery existants réutilisables |
| Oracle | Admission ne compare pas d'identité adverse ; les points privés révèlent une information agrégée autorisée par R3, jamais l'allié dans la publication |

Aucune contradiction LOCKED, migration nécessaire ou dépendance au scheduler persistant détectée. Les limites de corrélation contextuelle de l'anonymat, décrites en 141.K, restent distinguées d'une attribution par les champs publiés.

Décisions inscrites au journal : R1 publication au commit sans auteur ; R2 aucun résultat individuel public ; R3 compteur propre seulement ; R4 nouvelles parties ; R5 historiques préservés.

## 2. Mécanique authoritative conservée

**Aucune modification de generalIssueOrder, resolveGeneralOrders, du matcher, des coûts ou de la formule de score.**

- GENERAL_ORDER {order: ATTACK | DEFENSE | INTEL | EXERCISE}, sans cible.
- PREPARATION, joueur GENERAL, avant PASS_PREPARATION ; un ordre par manche, non révisable après acceptation.
- Aucun coût de pièce/énergie ni réserve de charges dans cette mécanique. Aucun compteur de charges artificiel ajouté à l'interface.
- Ordre incitatif : aucune action n'est interdite, rendue obligatoire ou modifiée par cette programmation.
- À DEFERRED_EFFECTS : au moins un autre joueur de la véritable armée du Général avec action militaire REVEALED correspondante donne au plus +1 Commandement/manche.
- INTEL correspond aux trois actions militaires INTEL_FORCE/ROLE/ARMY, pas au clandestin seul. JAMMER n'est pas INTEL. Une attaque CANCELLED ne correspond plus ; le résultat bloqué d'un Intel ne change pas son type/statut militaire REVEALED.
- PM de rôle inchangés : min(floor(CommandPoints / 2), 3).
- Timeout de préparation : passage des décisions restantes, aucun ordre automatique ; une programmation acceptée n'est pas effacée.
- beginRound nettoie ordre et flag de manche, conserve le total. Aucun historique de manches reconstitué.

L'ordre reste public durant les phases de la manche, de PREPARATION à ROUND_END. Il n'est pas actif en ROUND_START, TRUTH_PHASE, FINAL_SCORING, DEBRIEF ou GAME_ENDED. Cela évite de republier comme consigne active le champ de manche 9 encore présent dans le snapshot après son dernier ROUND_END.

## 3. Versionnement et compatibilité

| Version de partie | Couverture | Désinformation adverse | Visibilité Général |
|---|---|---|---|
| ANT_MVP_1 | Manuelle | Manuelle | Projection antérieure |
| ANT_MVP_1_SERVER_COVER | Générée | Manuelle | Projection antérieure |
| ANT_MVP_1_SERVER_IDENTITIES | Générée | Générée | Projection antérieure |
| **ANT_MVP_1_PUBLIC_GENERAL** | Générée | Générée | Ordre public sans auteur, compteur propre et contrôles personnels |

PUBLIC_GENERAL_RULESET_VERSION devient le défaut de création. Les fonctions de capacité conservent les générations serveur de 141.I/J sur la quatrième version ; aucun retour involontaire au contrat manuel.

La version est stockée dans le champ existant et ne change pas par commande, reconnexion ou restauration. Les anciennes parties gardent leurs valeurs et projections : **pas même un champ généralOrder:null ou commandPoints ajouté rétroactivement**. Le nouveau panneau est absent sur ces vues, comme l'ancien formulaire du Général l'était auparavant ; leurs commandes API restent inchangées.

Les tests de restauration couvrent explicitement les trois anciennes versions avec ordre et compteur internes déjà présents. La branche restoreOrCreateLocalTestGame renvoie l'objet existant sans recréation, conversion ou seed. La restauration réseau de la quatrième version restitue sa visibilité.

Aucun nouveau champ de GameState ni changement de schéma PostgreSQL. Les seuls nouveaux éléments persistés sont les valeurs de version dans les nouvelles parties ; compteur et ordre existaient déjà. Aucun journal/event historique réinterprété.

## 4. Protocole et projection retenus

Extensions additives :

```ts
type GeneralOrder = "ATTACK" | "DEFENSE" | "INTEL" | "EXERCISE";

// Public, exclusivement sous nouvelle politique :
GameView.generalOrder?: { round: number; order: GeneralOrder } | null;

// Privé, propre à chaque destinataire sous nouvelle politique :
GameView.own.commandPoints?: number | null;

// Privé au Général sous nouvelle politique :
GameView.own.preparation.generalOrder?: {
  order: GeneralOrder | null;
  canProgram: boolean;
};
```

- Public null : aucun ordre actif ; champ absent : politique/vue historique sans cette extension.
- Compteur égal à zéro : zéro réel reçu ; null : indisponible. Un compteur absent ou invalide n'est pas remplacé par zéro.
- canProgram découle de la phase, du rôle, de ready et de l'ordre déjà enregistré ; pas d'autorisation calculée depuis les seuls clics React.
- La publication est une liste blanche de **deux champs : round et order**. Pas d'auteur, playerId source, nom, armée, rôle, commandId, horodatage d'émission ou résultat d'allié.

La projection lit le compteur du viewer uniquement. Aucune liste des compteurs, classement intermédiaire ou nouvel historique de Commandements. Le débrief/score de rôle final déjà autorisé reste inchangé ; le client ne déduit pas un total exact de Commandements depuis ce score plafonné.

Le transport et le dispatch GENERAL_ORDER existants suffisent : enum runtime déjà strict, session authentifiée, CAS, idempotence et broadcast filtré. **Aucune modification nécessaire de transport.ts, du service authoritative, de l'orchestrateur ou de la persistance dans ce lot.**

## 5. Matrice de visibilité

| Donnée / canal | Général propriétaire | Autre joueur | Politique historique |
|---|---|---|---|
| Ordre actif après commit | round + order | Exactement les mêmes champs publics | Extension absente |
| Auteur dans la publication | Aucun champ d'attribution ; il connaît son propre choix | Aucun auteur attribué | Pas de nouvelle publication |
| Choix/verrou personnels | order et canProgram dans son own | Non fournis | Pas de nouvelle projection |
| Compteur | Son seul total | Son propre total uniquement, jamais celui du Général | Extension absente |
| Point obtenu / allié satisfaisant | Variation possible de son total autorisée par R3 ; aucun ID d'allié | Aucun résultat ou compteur du Général | Inchangé |
| ACK/refus | Vue propre filtrée et reçu de sa commande | Aucun ACK de la commande d'autrui | Contrat antérieur |
| Broadcast/reconnexion | Projection actuelle selon version | Même publication et son seul privé | Version antérieure conservée |
| Historique | Aucun nouveau journal ; état courant | Aucun résultat individuel public | Aucun événement réinterprété |
| Snapshot serveur | Compteur/ordre/identités internes nécessaires au moteur | Pas d'accès brut par le transport joueur | Format et données préservés |
| Nouvelle manche / Vérité | Total conservé ; plus d'ancien ordre public actif | Aucun ancien ordre actif | Aucun changement rétroactif |

Le Général connaît légitimement sa propre identité et sa commande. Cette connaissance privée n'est pas une attribution à publier aux autres. Les snapshots restent internes : l'anonymat de la publication ne consiste pas à retirer les données nécessaires à la résolution serveur.

## 6. React, confirmations et récupération

GeneralOrderPanel utilise les styles military-panel, fieldsets, actions et confirmations existants ; aucune modification de DA ou CSS.

- Tous les joueurs sous nouvelle politique voient la consigne active sans auteur et **leur** compteur.
- Le Général en PREPARATION dispose des quatre choix, du rappel « incitatif », de la limite d'un ordre/manche et de l'absence de coût/charges supplémentaires.
- Confirmation explicite avant envoi, pending, verrou synchrone contre double clic ; aucune réussite présumée au clic.
- Le formulaire est remplacé par le verrou authoritative après programmation. L'ordre reste visible aux autres même après PASS du Général.
- Texte INTEL fidèle au matcher : action militaire FORCE/RÔLE/ARMÉE, pas réseau clandestin seul.
- Vue/session/manche et gameVersion restent gérés par les mécanismes existants. Les sélections temporaires sont réinitialisées ; l'état verrouillé vient de GameView.

GENERAL_ORDER rejoint les commandes recoverable dans submitCommand. L'enveloppe est capturée avant envoi ; l'incertitude interdit une deuxième intention et la préparation ne peut pas être passée pendant ce pending. Resynchronisation explicite puis récupération avec **même ID, payload et version**, sans nouveau transport.

Les erreurs de phase/ready, deuxième ordre, conflit de version et défaut de connexion ont des libellés dédiés, sans information d'armée ou d'allié. Une nouvelle vue ne certifie pas à elle seule un reçu : le message d'acceptation dépend de l'ACK authoritative correspondant.

## 7. Tests réellement exécutés

| Vérification | Résultat |
|---|---|
| Premier ciblé moteur/identités/couverture | 92/92 à ce stade |
| Ciblé moteur Général initial | 39/39 à ce stade |
| Ciblé React + moteur + fichier WebSocket | 64/64 à ce stade |
| Suite Vitest finale | **1 054/1 054, 59 fichiers, aucun échec** |
| TypeScript final --noEmit | **Réussi, aucune émission** |
| Chrome final | **10/10**, desktop et mobile |

**50 nouveaux tests Vitest** : 40 moteur/service/projection, neuf React, un scénario WebSocket ajouté au fichier existant. **Deux nouveaux parcours Chrome** (le scénario Général × deux tailles), plus huit parcours existants I/J réellement relancés sous le nouveau défaut de création.

### Moteur, publication et confidentialité

Les tests couvrent les quatre ordres, immutabilité et ressources inchangées, verrou, refus et schéma runtime, liberté des sept actions militaires malgré une consigne différente. Passage réel par préparation, Marché puis révélation pour vérifier la visibilité sans récompense anticipée.

Gain d'un seul point malgré plusieurs alliés, aucune auto-satisfaction, non-allié, attaque annulée, Intel bloqué, clandestin seul, matcher JAMMER ; formule finale conservée et compteur non incrémenté une deuxième fois par le guard existant.

Test de commit : lecture/broadcast avant CAS = aucun ordre ; CAS gagnant = publication ; CAS refusé = aucun état ni message spéculatif. Test d'anonymat : deux états ne différant que par l'emplacement du rôle GENERAL donnent **la même vue complète à un observateur**, avec son seul compteur, même si le compteur caché du Général diffère de celui de l'observateur.

Tests de rôles et compteurs : chaque destinataire reçoit uniquement son compteur ; zéro et inconnu distingués ; aucune donnée de rôle/armée/points ajoutée dans players. Reconnexion, restauration, versions antérieures, ordre/PASS/timeout concurrent, même ID concurrent et duplicate sans point supplémentaire, fin de période et manche 9.

### WebSocket réel

Le nouveau scénario restaure uniquement une fixture fictive dans InMemoryGameRepository. Deux commandes concurrentes d'ordre : une acceptation, un conflit. Un observateur reçoit immédiatement la projection committée sans ACK de l'auteur. Charge/compteur non modifiés par la programmation.

ACK ignoré côté client, fermeture/reconnexion, rejeu identique : duplicate et valeur conservée. Restauration dans un nouvel identifiant fictif et nouvelles sessions de test : même publication et compteur propre, aucun état individuel public.

### Chrome réel

Tailles **1440×900 et 390×844**, Chrome local existant, profils temporaires. Vrais React, WebSocket, service, moteur et projections : aucune réponse authoritative injectée dans React.

1. Création mémoire officielle explicite, attribution réelle des rôles, sélection des missions par commandes.
2. Général depuis React : sélection EXERCISE, confirmation, refus de version périmée provoqué par le PASS réel d'un autre joueur.
3. Nouvelle confirmation, double clic ; ACK accepté perdu au transport ; resynchronisation et récupération de la même enveloppe, reçu duplicate.
4. Deuxième page authentifiée comme autre joueur : même ordre actif, aucun nom d'auteur ou contrôle du Général, son compteur à 0.
5. Neuf acteurs WebSocket terminent la manche en PASS/EXERCISE/accusations PASS et intervention Stratège PASS. Ces étapes sont pilotées par les bots réseau réels, **pas revendiquées comme neuf interactions UI**.
6. Le Général gagne exactement un Commandement ; nouvelle manche sans ancien ordre actif. Rechargement et nouvelle connexion des deux pages : Général à 1, autre joueur à son propre 0.

Absence d'erreur JavaScript et de débordement horizontal majeur vérifiée. Pas de nouveau parcours Chrome de neuf manches ni de certification globale MVP annoncé.

### Échecs intermédiaires, conservés et corrigés

- Première passe Chrome : **8 réussites, deux échecs Général** sur un sélecteur de connexion. Le test supposait que le formulaire reste visible dans une page authentifiée/remplacée. Correction du scénario : véritable rechargement puis saisie et connexion. Toutes les assertions de résultat/compteur/rejeu restent présentes. Aucune correction de production nécessaire.
- Première suite complète : **1 053 réussites, un échec du test réseau 141.J**. Différence limitée à gameVersion 10/12 : chevauchement non déterministe entre fermeture et nouvelle connexion, pouvant coalescer les écritures de présence. Le test attend maintenant la déconnexion authoritative observée par le second joueur avant de reconnecter. Ses comparaisons complètes de confidentialité sont conservées ; les courses de connexion restent couvertes par les tests dédiés 129.
- Nouvelle suite complète : 1 054/1 054. Nouvelle passe Chrome complète : 10/10. Aucun test supprimé, désactivé ou transformé en échec attendu.

Commandes finales :

```powershell
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/general.browser.mjs tests/browser/cover.browser.mjs tests/browser/disinformation.browser.mjs --output artifacts/step141L/final-results
```

## 8. Captures et contrôle visuel

Douze captures du panneau, sans formulaire de connexion ni jeton :

`artifacts/step141L/{desktop,mobile}/`

- 01-confirmation.png
- 02-refused.png
- 03-reconnected.png
- 04-observer-published.png
- 05-earned-private.png
- 06-observer-private.png

[Compteur gagné du propriétaire, desktop](../../artifacts/step141L/desktop/05-earned-private.png) ; [publication anonyme chez un autre joueur, mobile](../../artifacts/step141L/mobile/04-observer-published.png). Ces deux captures ont été inspectées. Présentation lisible avec retours à la ligne et contrôles accessibles.

Les captures de couverture/désinformation sont régénérées dans leurs répertoires I/J habituels. Les résultats de la première passe échouée restent séparés sous artifacts/step141L/results ; la passe finale est sous final-results. Les données des tests sont fictives ; aucun secret de partie réelle consulté.

## 9. Fichiers créés et modifiés

Créés :

- apps/client/src/GeneralOrderPanel.tsx
- apps/client/src/general-order.ts
- apps/client/src/general-order.test.tsx
- apps/server/src/general141.fixture.ts
- apps/server/src/general141.test.ts
- tests/browser/general.browser.mjs
- docs/ux/ORDRE-PUBLIC-GENERAL-141L.md

Modifiés :

- packages/game-data/src/index.ts : quatrième version et héritage des politiques générées.
- packages/game-core/src/index.ts : défaut de création, sélection des capacités générées et projections/version/période ; mécanique du Général inchangée.
- packages/protocol/src/index.ts : type d'ordre et extensions privées/publiques optionnelles.
- apps/client/src/main.tsx : panneau, refus et récupération de commande.
- apps/server/src/official-market-network.test.ts : nouveau scénario et synchronisation de présence du test 141.J, assertions maintenues.
- apps/server/src/cover141.test.ts : défaut de création actualisé, assertions explicites des versions antérieures conservées/complétées.
- apps/server/src/disinformation141.fixture.ts : version 141.J explicitement fixée pour conserver ses tests historiques sur cette période ; Chrome I/J teste aussi le nouveau défaut.
- docs/decisions/DECISION-LOG.md : décisions utilisateur 141K-R1 à R5 et version technique.

Artefacts : répertoire 141L et captures I/J régénérées. Aucun autre fichier de production nécessaire. Git indisponible dans le terminal : liste des interventions du lot, sans prétention de diff Git global.

## 10. Risques et limites résiduels

- L'anonymat testé concerne la **publication**, sans champs d'attribution et avec vues d'observateur identiques entre auteurs interchangeables. Pas de garantie informationnelle absolue contre rôle révélé volontairement, collusion ou corrélation du timing avec des données extérieures/présences déjà publiques, comme signalé en 141.K. Aucun nouvel identifiant, timestamp ou métadonnée d'auteur ajouté.
- R3 autorise désormais le propre compteur. Sa variation peut renseigner le Général sur l'existence d'un allié correspondant ; aucun allié n'est explicitement désigné et ce fait ne devient pas public.
- Le total n'est pas un historique. Pas de journal individuel public, de reconstruction de manches manquantes ou de modification des compteurs pour faciliter l'affichage.
- CommandRecovery reste en mémoire : un rechargement complet restaure l'état accepté, pas une enveloppe incertaine perdue. Le scénario ACK perdu conserve l'enveloppe jusqu'au reçu ; le rechargement ultérieur intervient après récupération terminée.
- Le ledger reste celui du projet : IDs acceptés, sans vérification cryptographique du payload. L'UI rejoue l'original, sans changer d'intention sous le même ID.
- Anciennes politiques de désinformation et leurs risques restent ceux documentés dans 141.J ; aucune conversion historique autorisée par ce lot.
- Garantie validée en mémoire/réseau isolé, pas sur PostgreSQL réel ou avec propriétaire multiprocessus. Aucun ajout de scheduler persistant.

## 11. Isolation et état final

Exclusivement états fictifs et banc mémoire isolé, serveur 3102 / client 5174. Les enfants Chrome excluent la configuration PostgreSQL et n'ont pas de fallback MAIN/TEST. Aucun accès aux snapshots réels, aucune commande vers leurs parties.

**Aucun accès PostgreSQL partagé, migration, installation, modification du catalogue, activation du scheduler historique, raccordement multiprocessus ou déploiement.** Les tests SQL existants de la suite restent leurs simulations habituelles, sans connexion à une base réelle.

| Contrôle | Avant | Après |
|---|---|---|
| MAIN 3000 | PID 7336 | PID 7336, toujours à l'écoute |
| TEST 3001 | PID 5860 | PID 5860, toujours à l'écoute |
| Client 5173 | PID 18360 | PID 18360, toujours à l'écoute |
| 3102/5174 | Libres | Libres |
| Processus de tests | Aucun nouveau avant lancement | Aucun lanceur isolé, Vitest ou Playwright résiduel retrouvé |

Seuls les enfants des tests ont été arrêtés via leur fermeture prévue ; sockets et timers propres fermés. Contrôle final passif des PID/ports, sans afficher leurs arguments ou sessions.

**STOP après 141.L. Rapport remis pour validation ; aucune étape 141.M engagée.**
