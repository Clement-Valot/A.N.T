# 141.K — Arbitrage de visibilité de l'Ordre public du Général

Date : 04/11/2026. **Audit statique et propositions uniquement. Aucune décision de gameplay prise, aucune implémentation.** Seul ce rapport est créé. Arrêt avant 141.L.

## 1. Conclusion et priorité des sources

**Le Général ne restreint actuellement aucune action. Son ordre est incitatif : un autre joueur de sa véritable armée exécutant l'action demandée permet de gagner au plus un point de Commandement par manche.** ATTACK, DEFENSE, INTEL et EXERCISE sont des consignes, pas des interdictions ou des catégories autorisées imposées aux joueurs.

M2.8.1 exige un ordre public et garde l'allié exécutant secret. Le moteur applique l'incitation mais aucune projection ne publie l'ordre ni ne le restitue au Général. La question ouverte porte sur **l'auteur, le calendrier et les conséquences visibles**, pas sur une liste de restrictions à inventer.

**Recommandation soumise à validation : option A, ordre sans auteur visible dès le commit accepté ; aucun résultat public de Commandement.** Pour le premier lot, proposer ordre/verrou propres au Général et consigne publique, sans ajouter un compteur privé de points avant décision sur son information implicite.

Sources effectivement confrontées au code :

- [Plan 141.C](PLAN-POUVOIRS-REACT-141C.md), [cadrage 141.E](CADRAGE-POUVOIRS-141E.md), [réparation 141.D](REPARATION-PILES-REACT-141D.md), [141.J](../security/DESINFORMATION-ADVERSE-141J.md), rapports 141.I et plan général 141.A.
- [Journal LOCKED](../decisions/DECISION-LOG.md), notamment M2.8.1 du 03/10/2026 et barème du Général ; [M2.8](../technical/M2.8-role-engine.md), [M2.8.1](../technical/M2.8.1-role-engine-complete.md), M2.2/M2.4/M2.7, M3.3/M3.5.
- Game Core, protocole/GameView, transport/service/orchestrateur, persistance, React, tests moteur/serveur et scénarios Chrome actuels.

Hiérarchie : décisions LOCKED postérieures applicables, contrats non remplacés, puis code comme preuve du comportement ; les rapports ne créent pas de règle. Le cahier V1 autonome n'a pas été retrouvé par la recherche de fichiers documentaires dans le dépôt ; aucune certification de son contenu absent. M2.8 « deferred » est dépassé par M2.8.1 et sa décision LOCKED : ce n'est pas une contradiction actuelle.

**Aucune contradiction non résolue entre décisions LOCKED retrouvées n'est établie.** Deux écarts sont explicitement conservés : publication manquante dans le code ; vocabulaire « restriction » de la demande non applicable au pouvoir documenté. Si une interdiction d'action était réellement attendue, **STOP avant implémentation** : il faudrait une nouvelle source/décision modifiant le contrat, pas une adaptation de projection.

## 2. Contrat authoritative actuel

| Élément | État actuel vérifié | Autorité de la conclusion |
|---|---|---|
| Activation | PREPARATION, Général authentifié, avant ready | Contrat M2.8.1 + generalIssueOrder + verrou de préparation |
| Instant effectif | Candidat modifié, puis commande acceptée seulement au CAS ; pas au clic ou à la réception du paquet | Service executeCandidate |
| Commande | GENERAL_ORDER avec payload {order} | ClientCommand, schéma Zod et dispatch serveur |
| Valeurs | ATTACK / DEFENSE / INTEL / EXERCISE | Journal LOCKED M2.8.1 et enum réseau |
| Cible | Aucune cible de joueur ou d'armée dans la commande | Contrat et fonction ; vrais alliés déterminés seulement au serveur |
| Restrictions imposées | **Aucune** : aucune interdiction, obligation, coût ou validation militaire supplémentaire liée à l'ordre | Recherche des usages de generalOrderThisRound ; programMilitaryAction ne le consulte pas |
| Coût | Pas de débit de pièce/énergie pour programmer l'ordre | Fonction observée ; aucun coût supplémentaire défini par les sources retrouvées |
| Charges | Pas de réserve de charges par partie ; une programmation par manche | Contrat M2.8.1 ; verrou par présence de generalOrderThisRound |
| Révision | Deuxième ordre refusé, même s'il répète le premier ; pas de commande d'annulation/modification | ABILITY_ALREADY_USED_THIS_ROUND, commandes actuelles |
| Portée | Manche courante ; aucun chronomètre propre au Général | beginRound et scheduler de préparation |
| Résolution | À DEFERRED_EFFECTS, resolveGeneralOrders cherche un autre joueur de même vraie armée, action REVEALED correspondante | Contrat + code |
| Récompense | Au plus +1 point de Commandement pour la manche, quel que soit le nombre d'alliés correspondants | LOCKED + some + generalCommandAwardedThisRound |
| Score final | min(floor(CommandPoints / 2), 3) PM | LOCKED, game-data.generalRolePm, finalRolePM |

### Correspondance exacte des actions

| Ordre | Test actuel du moteur | Ce que le code n'exige pas |
|---|---|---|
| ATTACK | Action militaire ATTACK au statut REVEALED | Pas victoire ni cible ennemie requise pour le point ; une attaque annulée par le Stratège est CANCELLED et exclue |
| DEFENSE | DEFENSE REVEALED | Pas d'attaque effectivement subie exigée |
| INTEL | INTEL_FORCE, INTEL_ROLE ou INTEL_ARMY REVEALED | Pas de résultat Intel réussi ; un renseignement bloqué garde son action militaire REVEALED |
| EXERCISE | EXERCISE REVEALED | Pas d'origine manuelle exigée : le fallback EXERCISE peut satisfaire le matcher |

JAMMER n'est pas une correspondance INTEL. Le renseignement clandestin est une programmation distincte et n'est pas compté par ce matcher comme action militaire INTEL. Le Général ne peut pas satisfaire son propre ordre. L'identité de l'allié n'est pas enregistrée comme résultat de ce pouvoir : la fonction utilise un test existentiel.

Le contrat dit « resolved/exécutée », le code teste REVEALED. Les cas ci-dessus décrivent **le code**, sans ajouter de règle de succès ou de pénalité. Les futurs tests de conformité doivent caractériser les cas bloqué/annulé/clandestin/fallback. Une éventuelle interprétation différente appuyée sur une source LOCKED exigerait un STOP ; aucune correction silencieuse n'est proposée ici.

### Expiration et persistance

- L'ordre et generalCommandAwardedThisRound sont nettoyés par beginRound ; generalCommandPoints est conservé.
- Pour les manches 1–8, l'orchestration peut atteindre directement la préparation suivante dans le même commit : les champs de la manche terminée ont alors déjà disparu.
- Après la manche 9, la transition vers TRUTH_PHASE ne passe pas par beginRound. Le dernier ordre peut donc rester dans le snapshot, sans nouvel effet actif. Une future projection doit distinguer donnée conservée et consigne encore applicable, sans l'afficher comme un ordre de Vérité.
- Aucun historique par manche de consignes ou de points n'existe. Un total ne permet pas de reconstruire les événements passés.

### Timeout, refus et concurrence

La préparation partage la fenêtre de 30 s déjà LOCKED. Son expiration passe les décisions encore attendues ; aucun ordre tiré ou choisi automatiquement. Une programmation déjà acceptée reste en place jusqu'à sa résolution normale. Le scheduler est raccordé au banc mémoire seulement, pas au lanceur historique.

Gardes moteur : INVALID_PHASE, PLAYER_NOT_IN_GAME, PREPARATION_ALREADY_COMPLETED, ROLE_NOT_ALLOWED, ABILITY_ALREADY_USED_THIS_ROUND. L'enum est contrôlé au transport ; la fonction core typée ne possède pas de garde runtime explicite de l'enum. Ce dernier constat ne démontre pas une acceptation de valeur invalide via WebSocket, dont le schéma la refuse.

Transport : INVALID_COMMAND, session/connexion non autorisée ; service : version périmée ou conflit CAS. Idempotence : ID accepté rejoué → duplicate avant application. Ordre et ID accepté sont committés ensemble. Une commande concurrente du joueur ou du timeout peut gagner ; aucune émission publique ne doit précéder ce commit. Les refus actuels ne comparent pas un secret adverse.

### Événements et historique réellement disponibles

Pas de GENERAL_ORDER_REVEALED ou de GENERAL_COMMAND_AWARDED dans ServerMessage. Le réseau transmet GAME_VIEW, COMMAND_RESULT et la resynchronisation. Le reçu renvoie ID/version/vue, pas le payload d'ordre ni son résultat.

processedCommands contient des IDs, pas un historique de commandes/payloads. Le snapshot contient l'ordre courant et le total. La classe PostgresAuditLog définit des métadonnées administratives de commande, mais aucun appel depuis ce traitement n'a été retrouvé ; elle ne constitue pas un historique joueur de consignes ou de points. Aucun accès à une base n'a été effectué pour cet audit.

## 3. Matrice de visibilité actuelle

| Moment/canal | Général connecté | Autres joueurs | Serveur/snapshot |
|---|---|---|---|
| Avant activation | Connaît ses identité/score propres ; pas de contrôle d'ordre, compteur ou verrou dédié dans GameView | Aucun ordre ; auteur et rôle GENERAL non révélés | Points initiaux et état de programmation |
| Après activation acceptée | Un expéditeur manuel connaît son intention et reçoit ok/version ; **pas de restitution de l'ordre dans sa vue** | Vue/version actualisée, sans ordre ni type de commande/auteur | Ordre courant dans private.role |
| Pendant la manche | Pas de rappel authoritative d'ordre, points ou résultat ; React ne propose pas GENERAL_ORDER | Pas de consigne à prendre en compte | Ordre conservé jusqu'à résolution/nettoyage |
| À DEFERRED_EFFECTS | Pas de reçu de point ou d'allié dans GameView | Aucun résultat public | Total éventuellement incrémenté, flag de manche posé |
| Nouvelle manche | Ancienne consigne non restituée ; points exacts toujours absents | Aucun ancien ordre | Consigne effacée, total conservé |
| TRUTH_PHASE après manche 9 | Pas de consigne ni points exacts projetés, malgré le champ interne éventuellement conservé | Aucune révélation du rôle via ce pouvoir | Derniers champs de manche peuvent subsister |
| Après reconnexion/restauration | Même GameView filtrée : ordre/total ne réapparaissent pas | Pas nouvelle publication | Snapshot restitué, aucun ordre exécuté par simple consultation |
| GAME_ENDED | PM de rôle et identités révélées selon le débrief existant | Mêmes données finales autorisées | Total et dernier ordre internes ; aucun journal détaillé créé |
| Historiques UI | Aucun historique propre au Général | Aucun historique d'ordres publics | IDs acceptés et snapshot, sans journal de manche dédié |

Le score final de rôle ne permet pas de retrouver le total exact de Commandement : arrondi par paires et plafond. Ne pas le recalculer depuis le navigateur.

Une hausse de gameVersion peut être observée ; elle ne désigne pas directement le Général. Il ne faut toutefois pas promettre une impossibilité absolue de corrélation temporelle si plusieurs joueurs partagent leurs commandes ou leurs connaissances.

### Données et contrôles manquants

- Public : consigne de la manche et moment de sa visibilité, sans auteur par défaut proposé.
- Propriétaire : ordre courant, disponibilité/verrou authoritative ; pas une réserve de charges inventée.
- React : sélection parmi quatre consignes, confirmation, pending, refus, rappel courant, récupération de commande incertaine et resynchronisation.
- Points : exposition exacte et calendrier non tranchés ; ce n'est pas un prérequis pour programmer un ordre, dont la disponibilité ne dépend pas du total.
- Historique : absent ; un historique durable exigerait une conception séparée, pas un texte déduit du total ou d'un champ déjà nettoyé.

## 4. Options d'arbitrage

Les options concernent la publication de la **consigne incitative existante**. Aucune n'autorise à créer un refus d'action militaire « interdite par le Général ».

| Critère | A — Publique dès activation acceptée | B — Révélée lorsqu'elle affecte une action | C — Secrète jusqu'à une révélation existante |
|---|---|---|---|
| Compréhension | Les joueurs connaissent la consigne avant de programmer leur militaire | Pas de déclencheur restrictif actuel ; surprise sur la consigne | Consigne découverte après des décisions déjà verrouillées |
| Équité | Même information disponible à tous au même commit ; décisions de préparation déjà passées ne sont pas rouvertes | Asymétrie si seuls les joueurs « touchés » sont informés ; bonus caché difficile à anticiper | Publication simultanée possible, mais incitation moins exploitable avant choix |
| Identités | Sans auteur : pas de rôle directement attribué ; avec auteur : GENERAL révélé | Une publication conditionnée par un allié satisfait risque de révéler une appartenance | Même question d'auteur ; aucun droit supplémentaire sur armées/rôles cachés |
| Oracle/inférence | Pas besoin de lire le secret d'un allié pour publier la consigne ; timing et présence du rôle restent inférables | Déclencheur dépendant de la vraie armée ou d'un point gagné : risque de signal secret-dépendant | Publication inconditionnelle à une phase fixe réduit le lien à un résultat ; ne supprime pas les corrélations |
| Authoritative | Projection d'un ordre déjà committé ; aucune règle d'action modifiée | Aucun hook « restriction affecte action » existant. En inventer un changerait le gameplay | Gate de phase à définir, sans nouvelle phase ; ne pas attendre un état transitoire jamais diffusé |
| GameView/React | Champ public minimal, rappel propre, contrôle PREPARATION, confirmation/récupération | Il faudrait définir événement, destinataires et conservation ; un simple message de refus serait une nouvelle mécanique | Champ publié à la phase autorisée, état « non publié » auparavant ; pas compte à rebours inventé |
| Compatibilité normative | La plus proche de « During PREPARATION … public order » | Non applicable au sens d'interdiction. Variante de révélation au bonus non autorisée aujourd'hui | Possible techniquement à la révélation militaire, mais compatibilité de ce délai à valider explicitement |

### A — Axes à décider

« Dès activation » doit signifier **après le CAS gagnant**, pas à l'envoi. Public sans auteur signifie sans playerId, displayName, armyId, roleId, ID de commande ou métadonnée permettant une attribution directe. La publication confirme qu'un ordre du Général existe ; elle ne garantit pas l'anonymat face à toutes les informations extérieures.

La préparation est simultanée : un joueur peut avoir déjà passé sa préparation avant la publication. Son choix militaire reste ultérieur ; ne pas rouvrir de décisions ni remettre le délai à zéro pour « compenser » sans nouvelle règle.

### B — Limite de compatibilité

Dans le moteur, aucune commande d'un autre joueur n'est acceptée/refusée ou modifiée par l'ordre. Le seul effet propre est l'attribution éventuelle d'un point au Général à DEFERRED_EFFECTS.

Publier seulement quand ce point est gagné ferait de la publication une information sur l'existence d'un allié correspondant. Publier à l'occasion d'une programmation encore secrète pourrait aussi en divulguer le type avant révélation. Ces variantes demanderaient une décision supplémentaire sur des informations non autorisées ; elles ne sont pas recommandées comme simple correctif UI.

### C — Phases existantes et états transitoires

La révélation militaire existe : elle aboutit à ACCUSATION_WINDOW, premier état interactif committé après revealMilitaryActions. Une publication à ce moment n'exige pas de nouvelle phase, mais arrive après verrouillage militaire et modifie la valeur informative de la consigne ; ne pas présenter ce calendrier comme déjà validé.

MILITARY_REVEAL, DEFERRED_EFFECTS ou DEBRIEF peuvent être seulement transitoires dans l'orchestration. Une projection limitée à l'égalité avec une telle phase ne serait pas nécessairement reçue par les clients. À la clôture ordinaire, beginRound efface déjà l'ordre avant le commit suivant ; publier un ancien ordre à cet instant demanderait une conservation supplémentaire.

GAME_ENDED existe aussi, mais attendre la fin pour tout ordre ne fournit aucune consigne publique utilisable en jeu. Ce serait une modification explicite de l'intention réglementaire, pas une option minimale validée par la seule présence de cette phase.

### Recommandation

**A sans auteur, dès le commit de GENERAL_ORDER**, même vue publique pour tous les joueurs autorisés, pas de point/résultat/allié publié. Afficher la consigne comme celle de la manche ; elle cesse d'être active lors de sa clôture et ne doit pas réapparaître comme instruction en TRUTH_PHASE.

Par rapport à la proposition 141.E de projeter immédiatement les points propres, recommandation plus minimale pour le premier lot : **rappel privé d'ordre/verrou seulement ; conserver les points non exposés tant que leur calendrier n'est pas choisi**. Aucun compteur n'est nécessaire pour valider l'unique programmation de manche.

## 5. Inférences et décisions exactes à soumettre

### Points privés : risque distinct du nom de l'allié

Ne pas publier un playerId ne garantit pas l'absence de déduction. Exemple conditionnel : le Général ordonne DEFENSE, connaît par observation ou partage extérieur qu'un seul autre joueur a choisi DEFENSE ; si un compteur privé montre immédiatement +1, il peut en déduire que ce joueur appartient à son armée. Le signal dépend de la connaissance de ces actions, pas d'un refus de programmation.

**Ce n'est pas une fuite actuelle démontrée** : le compteur n'est pas projeté aujourd'hui et aucune reproduction n'a été exécutée dans cet audit. C'est un risque de la future exposition de résultat. L'option B conditionnée au bonus rendrait ce signal public. La permission de publier un compteur/résultat doit donc être séparée de celle de publier une consigne indépendante du secret.

Questions nécessitant validation avant le lot concerné :

1. **Nature :** confirmer que l'on expose l'ordre incitatif LOCKED, sans introduire d'interdiction d'action. Si une restriction était attendue, fournir la décision qui remplace le contrat actuel avant tout développement.
2. **Auteur :** publier la seule consigne sans auteur, ou accepter explicitement que l'identité de l'auteur révèle son rôle GENERAL ? Recommandation : sans auteur, en acceptant les limites de corrélation contextuelle.
3. **Calendrier :** publication au commit de l'ordre en PREPARATION, ou à une autre étape existante précisément désignée ? Recommandation : au commit, sans nouveau délai ni réouverture des décisions.
4. **Résultats :** conserver les points/résultats hors projection pendant la partie pour ce premier lot, ou autoriser un compteur privé après résolution en acceptant ses inférences possibles ? Recommandation : ne pas ajouter cette exposition dans le premier lot ; aucun résultat public ni allié identifié.
5. **Durée d'affichage/historique :** rappel de la seule consigne courante, sans historique, ou demande de conservation d'ordres passés ? Recommandation : courant seulement, masqué comme actif après clôture ; historique à cadrer séparément.
6. **Parties historiques :** quelle politique appliquer à un ordre déjà sauvegardé sous une version antérieure ? Recommandation : pas de publication rétroactive implicite ; définir le périmètre de version avant implémentation. La règle R3 de désinformation ne tranche pas automatiquement le calendrier du Général.

Ces questions ne sont pas décidées ici. Les points 1–3 conditionnent la publication ; 4–6 bornent les données et la compatibilité du lot suivant. Aucun ajout au journal LOCKED n'est effectué par cet audit.

## 6. Impacts techniques et tests à préparer

Sous réserve de l'option retenue :

| Couche | Besoin minimal envisagé, non implémenté |
|---|---|
| Moteur | Conserver generalIssueOrder et resolveGeneralOrders ; ne pas changer les formules ou rendre des actions interdites |
| Version/compatibilité | Fixer le périmètre de publication des snapshots préexistants ; réutiliser les mécanismes déjà présents si une nouvelle politique est retenue, sans migration improvisée |
| Protocole | Extension GameView additive : ordre public de manche sans auteur ; état propre courant/verrou. Noms/types définitifs à valider, pas de champ score/allié par défaut |
| Projection | Liste blanche ; publication selon gate authoritative ; mêmes données publiques pour chaque destinataire ; absence/inconnu distincts pour anciennes vues ; pas d'inférence « aucun Général » depuis absence d'ordre |
| Serveur | Broadcast après CAS existant ; reconnexion et duplicate via projection actuelle ; aucun événement de demande non committée |
| React | Petit panneau Général en PREPARATION et rappel public de manche ; submitCommand, guard synchrone, CommandRecovery, gameVersion/session ; aucune copie du privé adverse |
| Historique | Non requis pour le premier affichage courant ; ne pas reconstruire les manches terminées depuis le total |

La nouvelle disponibilité peut être annoncée par availableActions ou un état propre explicitement authoritative ; pas de bouton basé uniquement sur roleId alors que l'ordre est déjà verrouillé. Valeur inconnue d'un ancien état ≠ zéro point ou pouvoir disponible. Aucun faux compteur de charges à afficher.

### Preuves actuelles inspectées et limites

- `packages/game-core/src/index.ts` : generalIssueOrder (vers ligne 221), militaryMatchesGeneralOrder, resolveGeneralOrders (vers 232), beginRound (vers 137), programMilitaryAction, resolveDeferredEffects (vers 479), finalRolePM, projectBaseGameView.
- `packages/protocol/src/index.ts` : GENERAL_ORDER existe ; PreparationView, OwnPrivateView et GameView n'ont aucun champ Général/ordre/points.
- `apps/server/src/transport.ts` : enum runtime vers ligne 29 ; `index.ts` : dispatch vers 202 et commit/broadcast filtré ; `automatic-phases.ts` : étapes automatiques jusqu'à la phase interactive suivante.
- `apps/server/src/regressions-step104.test.ts` : GENERAL_ORDER dans la table des pouvoirs ; appel valide avant ready, refus sans mutation après PASS et après restauration. Le contrôle positif vérifie principalement version/immutabilité, pas toute l'économie d'un ordre.
- `apps/server/src/automatic-phases.test.ts` : nettoyage ordre/flag et conservation du total entre manches.
- `packages/game-core/src/index.test.ts` : barème par paires/plafond, pas un parcours complet d'ordre.
- Aucun test explicite retrouvé de publication, de point gagné par une consigne particulière, de GENERAL_ORDER sur WebSocket ou dans un parcours Playwright. Les parties simplifiées neuf manches ne prouvent pas ce pouvoir facultatif simplement parce qu'un Général peut faire partie des identités distribuées.

### Critères du futur lot

1. Quatre consignes, une programmation/manche, zéro débit supplémentaire, refus de rôle/phase/ready/deuxième ordre, aucun état modifié sur refus.
2. Un seul point avec plusieurs alliés correspondants ; aucun avec seulement le Général ou des non-alliés ; cas INTEL bloqué, clandestin seul, attaque annulée, défense non ciblée et EXERCISE de timeout caractérisés selon sources.
3. Publication au seul instant autorisé ; rien avant commit, après CAS refusé ou à une ancienne manche ; gate correct après manche 9.
4. Pas auteur, rôle, armée, allié, Force, programmation adverse ou résultat privé dans la projection publique. Les refus ne doivent pas dépendre d'une identité cachée.
5. Reconnexion et restauration fidèles, commandId original après ACK perdu, CAS ordre/PASS/timeout, événements tardifs et vues périmées ; pas de transition lors d'une consultation.
6. Historique absent explicitement indisponible, sans reconstruction ; politique de compatibilité testée avant exposition d'une partie antérieure.
7. WebSocket et Chrome desktop/mobile avec une vraie programmation, un refus réel, ACK perdu/rejeu et contrôle de publication à un autre joueur ; captures sans sessions. Aucun résultat authoritative fabriqué dans React.
8. Vitest complet, TypeScript sans émission, non-régression des pouvoirs existants ; banc mémoire uniquement et nettoyage de ses enfants.

## 7. Backlog React P0/P1 actualisé après D, I et J

Les numéros indicatifs de 141.C/E ne constituent plus les numéros de lots exécutés. L'état ci-dessous est revérifié sur les commandes réellement envoyées et les champs du protocole.

| Priorité | Interaction | État actuel et blocage | Dépendance / prochain travail |
|---|---|---|---|
| P0 conditionnel sécurité | Désinformation des anciennes versions | Oracle conservé volontairement sur ANT_MVP_1 et ANT_MVP_1_SERVER_COVER ; nouvelle version corrigée | Limite de qualification des parties anciennes ; aucune conversion ou décision de règles dans cet audit |
| P1 | Général | Moteur/commande présents ; ordre public, état propre et UI absents | Présent arbitrage, puis contrat minimal et interface |
| P1 | Soldat : attaque renforcée | SOLDIER_BOOSTED_ATTACK non envoyé par MilitaryPanel ; charge/choix de boost non projetés | Projection privée, distinction après reconnexion, puis option militaire dédiée |
| P1 | Diplomate : protection | DIPLOMAT_PROTECT existe ; formulaire, charge et cible propres absents | Contrat privé minimal puis UI PREPARATION |
| P1 | Espion : contre-renseignement | Formulaire actuel dans main ; envoi direct, pas de charge/cible/consommation restaurables | Projection propre et récupération uniforme avant ajout d'ergonomie |
| P1 | Espion : réseau clandestin | SPY_CLANDESTINE_INTEL non envoyé par React ; charges/cibles antérieures/programme absents | Contrat privé puis formulaire cible/type et livraison normale |
| P1 | Saboteur militaire | SABOTEUR_MILITARY non envoyé par React ; jetons/verrou partagés déjà disponibles, restitution personnelle militaire manquante | Ne pas dupliquer les compteurs Marché ; cible publique seulement, pile choisie serveur |
| P1 | Officier : remplacement | INTEL_OFFICER_REPLACE_MISSION absent de React ; choix de remplaçantes admissibles non projeté | Menu authoritative puis confirmation/refus/restauration |
| P1 transversal | Draft et PASS_PREPARATION | Commandes présentes ; pas de capture recoverable de leur enveloppe ; confirmation du draft surtout conditionnée au nombre sélectionné | Fiabiliser validations de choix, pending/double clic/ACK perdu ; pas changer le fallback missions |
| P1 transversal | Accusation/Stratège/Vérité incertaines | Interfaces existantes et propres verrous projetés ; ces envois ne passent pas par sendRecoverableCommand dans main | Audit ciblé de récupération, sans créer un deuxième transport ; ne pas dire que le formulaire manque |
| P1 validation | Rôles et partie complète navigateur | Parcours ciblés réels présents ; pas de nouvelle partie riche neuf joueurs/neuf manches dans Chrome après ces lots | Plusieurs scénarios isolés pour inclure les huit spéciaux, puis clôture navigateur |
| P1 contractuel | Indicateurs de temps | Échéances absentes de GameView ; pas de compteur serveur affichable | Contrat distinct si compte à rebours demandé ; jamais partir d'un timer local à réception |

**Acquis non réouverts** : réparation depuis 141.D ; couverture personnelle fiable depuis 141.I ; désinformation générée des nouvelles parties et UI depuis 141.J ; sept actions communes ; Marché/Mécanicien/pouvoirs Marché ; carnet, accusations, intervention Stratège et fin de partie dans leurs périmètres existants. L'intervention Stratège a son UI/fallback ; une programmation réelle d'intervention dans Chrome reste à couvrir spécifiquement.

Aucun pouvoir facultatif manquant ne bloque à lui seul PASS/EXERCISE ; ce sont des **P1 de fidélité et d'équité du gameplay**, pas des P0 de progression artificiels. La disponibilité du scheduler historique et de sa propriété multiprocessus reste un blocage de l'environnement persistant, hors backlog d'implémentation React et hors mandat de ce lot.

P2 : explications des passifs et résultats disponibles, accessibilité, regroupement des confirmations, ergonomie compacte. Pas de refonte cosmétique ou calcul local de scores/Forces à prioriser avant les interactions manquantes.

## 8. Proposition du prochain lot

**141.L recommandé sous réserve d'arbitrage : contrat et publication minimale de l'ordre du Général selon l'option validée.** Commencer par les tests moteur et de confidentialité manquants, puis extension additive own/public et tests réseau/reconnexion. Les choix publics doivent être identiques pour tous, sans auteur si A est retenue ; pas de résultat de Commandement ajouté par défaut.

Un petit lot UI suivant peut alors proposer les quatre consignes et le rappel public avec CommandRecovery et Chrome. Séparer contrat/projection et interface évite d'arbitrer la visibilité depuis un composant. Si 141.L doit inclure les deux, conserver ces deux jalons et arrêter avant React si les tests de confidentialité ne passent pas.

Ensuite, privilégier les contrats privés Soldat/Diplomate, la fiabilisation Espion, puis sabotage militaire et remplacement mission, avec un scénario navigateur riche en rôles en clôture. L'ordre des lots suivants reste une proposition, pas une autorisation.

## 9. Vérifications et arrêt

**Vérifié dans 141.K :** recherches de sources et lectures statiques des fichiers/fonctions/tests ci-dessus. **Aucun test exécuté** ; aucun nouveau résultat de comportement dynamique, capture ou certification navigateur annoncé.

Les 1 004 réussites Vitest, TypeScript sans émission et huit parcours Chrome sont les résultats **rapportés par 141.J**, dont les tests et chemins sont inspectés ici ; ils ne constituent pas une nouvelle exécution de 141.K et ne couvrent pas GENERAL_ORDER.

Pas de verdict GO du MVP navigateur : il faut un nouveau test de partie complète et les interactions encore manquantes. Pas de promesse de conformité intégrale au cahier V1 absent.

**Seul docs/ux/ARBITRAGE-ORDRE-PUBLIC-141K.md est créé.** Aucun code de production, test, configuration, dépendance, décision LOCKED ou migration modifié. Aucun accès PostgreSQL partagé, sauvegarde réelle, commande de jeu, lancement/arrêt de serveur ou navigateur, scheduler historique ou raccordement multiprocessus. MAIN/TEST n'ont pas été sollicités.

**STOP après ce rapport. Aucune implémentation 141.L. Validation explicite attendue sur les questions de la section 5.**
