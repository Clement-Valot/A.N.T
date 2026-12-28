# 141.S-R2 — Arbitrage de l'oracle de réparation du sabotage militaire

Date : 6 novembre 2026. **ÉTUDE UNIQUEMENT — aucune solution implémentée. 141.S reste PARTIELLE et le STOP est maintenu.**

## 1. Conclusion à soumettre à décision

Recommandation : **B, tentative acceptée indépendamment de l'éligibilité cachée, résolution secrète immédiate dans le même candidat/CAS**. Il n'est pas nécessaire de créer une phase, un délai, une file de programmation ou une résolution au prochain tour.

Cette recommandation implique une décision de gameplay explicite : une demande satisfaisant les conditions personnelles et publiques consommerait un jeton et le verrou de manche, même si aucune pile ne peut recevoir un nouveau sabotage. Aucun remboursement ni indication « sans effet » ne serait communiqué au Saboteur. Ce changement n'est pas autorisé par le présent audit et ne doit pas être appliqué silencieusement.

Si l'on conserve à la fois le refus dépendant de l'éligibilité cachée et la consommation seulement en cas d'effet possible, l'oracle ne peut pas être supprimé par la seule projection ou le transport. Il faut alors choisir A et autoriser explicitement cette inférence, ce qui relâche l'exigence de confidentialité de 141S-R1.

## 2. Sources et hiérarchie

Sources relues/confrontées :

- [rapport 141.S](../ux/POUVOIR-REACT-141S.md), dont les résultats réellement exécutés et le STOP ;
- [contrat M2.8](../technical/M2.8-role-engine.md), compléments M2.4/M2.7/M2.12/M2.13 pertinents et journal des décisions ;
- `packages/game-core/src/index.ts` : saboteurMilitarySabotage, repairSabotagedStack, beginRound, projection et score du rôle ;
- `packages/protocol/src/index.ts` : commandes, GameView et champ privé militarySabotage ;
- `apps/server/src/index.ts` : executeCandidate, processedCommands, CAS et broadcastProjected ;
- `apps/server/src/transport.ts` : validation, authentification et sendResult ;
- `apps/server/src/military-sabotage141.test.ts` : preuve de l'oracle, tests de sélection, réparation et restauration ;
- `packages/game-data/src/index.ts` : règles versionnées actuelles.

Priorité : arbitrages utilisateur applicables, décisions LOCKED, contrats techniques non remplacés ; le code établit le comportement exécuté, sans transformer ses détails non documentés en règle LOCKED. **Le cahier V1 autonome n'a pas été retrouvé dans docs ; son contenu original n'est pas présenté comme relu.**

M2.8 impose notamment le rôle, la phase, le choix aléatoire serveur d'une pile admissible, −2 Force, les jetons/verrou et l'absence de cumul sur une pile déjà sabotée. Le refus précis NO_ELIGIBLE_ACTIVE_CARD et la branche économique lorsque la liste est vide sont explicitement présents dans le moteur. Aucun passage documentaire local identifié n'impose à lui seul ce nom de refus ou ne définit une tentative acceptée sans effet. Cette absence documentaire n'autorise pas à modifier le contrat exécuté.

138-R2 porte sur les cartes invendues du Marché ; ce n'est pas une règle de durée du sabotage militaire. Aucun transfert implicite entre ces mécaniques.

## 3. Contrat authoritative actuel reconstitué

| Question | Comportement vérifié |
|---|---|
| Entrée | SABOTEUR_MILITARY avec targetPlayerId ; pas de pile choisie par le client |
| Phase et auteur | PREPARATION avant ready, auteur SABOTEUR |
| Cible | Autre joueur existant, déterminé par l'auteur dans la commande |
| Ressources | Trois jetons initiaux partagés avec les sabotages Marché ; maximum un sabotage par manche ; aucun coût de pièce/énergie pour cette action |
| Évaluation d'éligibilité | Dans saboteurMilitarySabotage, sur l'état source de la commande, avant tirage et consommation : target.stacks.filter(st => !st.sabotage) |
| Liste vide | Exception NO_ELIGIBLE_ACTIVE_CARD ; aucune mutation, aucun jeton ni verrou consommé, pas de nouvel enregistrement de décision |
| Liste non vide | Tirage serveur d'une pile admissible, puis construction du candidat avec marqueur −2 Force, charge −1, verrou et décision personnelle round/targetPlayerId |
| Moment effectif | Le candidat n'est durable qu'après le CAS gagnant ; le service ajoute le commandId et orchestre les transitions/délais avant ce même CAS |
| Réparation | Propriétaire de la pile, PREPARATION avant ready, une pièce ; marqueur retiré sans remboursement au Saboteur, décision personnelle inchangée |
| Frontière de manche | beginRound remet le verrou à false et efface la décision de manche ; les jetons ne sont pas rechargés. Le marqueur suit son cycle existant, pas une nouvelle expiration ajoutée |
| Timeout | Passage de préparation ; aucune cible ou tentative automatique de sabotage |

### Acceptation, messages et idempotence

En cas de succès : un bump moteur, ledger processedCommands dans le snapshot, un CAS gagnant, puis une GAME_VIEW par connexion active et un COMMAND_RESULT privé au demandeur. Le résultat de commande est envoyé à sa connexion autorisée, pas aux autres joueurs.

En cas de refus de domaine : DOMAIN_REJECTED/message précis, version source et vue propre ; aucun CAS de commande ni publication de candidat. Un ID refusé n'est pas inscrit dans processedCommands. Une nouvelle tentative refusée peut donc être répétée sans consommer le jeton, contrairement à un replay accepté qui retourne duplicate.

Le replay accepté est reconnu avant le contrôle de version, y compris après restauration. Un socket remplacé ne reçoit pas une réponse privée autorisée tardive ; il doit récupérer via la connexion courante. Ces protections ne suppriment pas la différence entre acceptation et refus fondée sur un secret.

### Visibilité et limites

L'auteur connaît sa cible, ses jetons et son verrou. 141S-R1 autorise seulement round/targetPlayerId comme décision restaurable ; **ce champ n'est pas un résultat d'effet**. Aucune pile, composition, identifiant ou réparation n'est projeté à l'auteur par ce champ.

La victime voit légitimement ses propres piles et sa propre réparation. Les tiers ne reçoivent ni la décision ni les ressources adverses. Les conséquences de combat/score suivent leurs fenêtres et projections existantes ; un résultat final ne doit pas être confondu avec un nouvel accusé privé d'application du sabotage.

## 4. Cause exacte et preuve de l'oracle

Le test rouge existant reste intact : **does not reveal a hidden repair through acceptance/refusal after the round lock resets**, dans military-sabotage141.test.ts.

Il construit deux histoires légales : deux adversaires à une pile chacun sont sabotés sur deux manches ; chacun des deux mondes effectue une réparation valide, mais pas chez le même adversaire. Après passage réel à la manche suivante, la GameView complète du Saboteur est identique dans les deux mondes, y compris la version213. Il reste un jeton et le verrou de manche est disponible.

La même commande contre le premier adversaire produit :

| Observation | Cible réparée | Cible non réparée |
|---|---|---|
| ok | true | false |
| message | Pas de refus | NO_ELIGIBLE_ACTIVE_CARD |
| Version | 214 | 213 |
| Jeton | Consommé | Conservé |
| CommandId | Enregistré | Non enregistré |
| Publication suivant le chemin serveur | Après CAS | Aucune publication de candidat |

Les réponses/version sont prouvées par le test service exécuté pendant 141.S. Les différences de publication découlent du code de service lu ; **elles n'ont pas encore été démontrées par ce scénario sur WebSocket**. Les autres tests verts de la même manche ne suffisent pas : le verrou protège temporairement, puis s'efface à la manche suivante.

La cause préexistait au nouvel état privé. Ce n'est pas un second bump redondant : c'est une différence de validité et d'économie. Masquer le message, retarder seulement l'ACK, neutraliser gameVersion dans React ou retirer le nouveau champ ne corrige pas l'oracle.

## 5. Comparaison des trois solutions

### A — Conserver le refus actuel, accepter explicitement l'inférence

**Sémantique :** refus sans coût si aucune pile admissible ; succès, tirage parmi les piles non sabotées et débit sinon. Aucun changement du moteur.

- Confidentialité : oracle conservé dans ACK, jetons, ledger, versions et publications. Documenter la fuite ne la supprime pas.
- Règles : préserve le contrat exécuté d'éligibilité et de consommation ; **nécessite de relâcher explicitement l'interdiction d'inférer une réparation** de 141S-R1.
- Charges : seul un sabotage applicable consomme un jeton/verrou ; aucun coût ajouté.
- CAS/idempotence : système actuel conservé ; refus non enregistrés, succès duplicate.
- Événements/version : différences légitimes de commit restent observables ; pas de prétendue correction de confidentialité.
- Reconnexion : restaure les mêmes observations révélatrices ; effacer l'UI ne retire pas la connaissance acquise.
- Historiques : aucune conversion, risque maintenu sur toutes les parties actuelles.
- Complexité : faible, mais incompatibilité assumée avec la garantie demandée.

**Conséquence pour le test :** A ne peut pas faire passer honnêtement l'assertion de non-divulgation actuelle. Conserver la preuve et signaler l'exigence non satisfaite ; ne pas inverser l'assertion pour annoncer l'oracle corrigé.

### B — Accepter une tentative, appliquer secrètement seulement si une pile admissible existe

**Sémantique proposée :** après les gardes indépendantes de l'état caché — phase, auteur/rôle, cible publique existante/non personnelle, jeton et verrou propres — la tentative consomme un jeton et le verrou. Le serveur évalue les piles ; s'il en existe, même tirage et même −2 Force qu'aujourd'hui, sinon aucun effet sur les piles. Décision privée round/target identique dans les deux branches.

**Variante recommandée : séquence immédiate dans un CAS unique.** « Accepter puis résoudre » désigne deux étapes logiques du même candidat. L'ACK ne part qu'après le CAS. Pas de programmation persistante en attente, ni nouveau scheduler ou changement de phase. La victime conserve la possibilité actuelle de réparer pendant sa PREPARATION après application du marqueur.

- Confidentialité : acceptation, charge, verrou, décision, version et séquence de publication identiques entre les deux branches cachées. Aucun retour APPLIED/NO_EFFECT au Saboteur, aucun remboursement ultérieur, aucun journal révélateur. Les refus personnels/publics restent explicables.
- Règles : conserve trois jetons partagés, maximum un sabotage/manche, −2, non-cumul, choix serveur parmi piles non sabotées et réparation. **Change la validité/coût d'une tentative sans pile admissible** : elle devient dépensée sans effet.
- Charges : un jeton et verrou pour toute tentative valide ; pas de pièce/énergie nouvelle. Cas d'une cible sans aucune pile à valider explicitement également, pas seulement toutes piles déjà sabotées.
- CAS/idempotence : intention, jeton, verrou et éventuel effet dans le même CAS ; ID accepté même si sans effet. Replay ne reteste pas l'éligibilité, ne retire pas un autre jeton et ne produit pas un nouvel effet si la cible a réparé entre-temps.
- Événements/version : un même chemin versionné et une même publication dans les deux branches, sans bump optionnel lorsque l'effet existe. Aucun résultat caché dans ACK, EVENT ou historique propre.
- Reconnexion : même intention/charge disponibles ; aucune requête de statut permettant de savoir si une pile a reçu le marqueur.
- Historiques : politique versionnée nécessaire pour ne pas requalifier les refus anciens ou modifier les futurs coups des parties déjà créées sans accord.
- Complexité : modérée en résolution immédiate ; nécessite surtout versionnement, tests et libellés « tentative acceptée », pas un nouveau sous-système.

**Variante différée non recommandée pour ce correctif :** attendre la fin de PREPARATION ou MILITARY_REVEAL ferait dépendre l'effet des achats/réparations intervenus entre-temps et pourrait supprimer la réparation immédiate actuellement permise. Cela exigerait des décisions supplémentaires sur instant du tirage, snapshot d'éligibilité, ordre, reprise et état pending. Elle ne doit pas être choisie implicitement au titre de B.

### C — Tirage aveugle parmi toutes les piles, sans cumul si la pile est déjà sabotée

**Autre politique possible, pas une correction purement technique :** le serveur tire parmi toutes les piles actives de la cible, y compris celles déjà sabotées. La tentative est dépensée ; sur pile intacte, marqueur −2 ; sur pile déjà sabotée, aucun cumul ni modification nécessaire. Seule une absence totale de pile pourrait rester un refus si ce fait est garanti public — ce point doit être vérifié et décidé, pas supposé.

- Confidentialité : supprime le refus fondé sur « toutes piles déjà sabotées » ; même consommation/version lorsque la cible possède au moins une pile. Aucun résultat du tirage révélé.
- Règles : conserve application immédiate, non-cumul, −2 et réparation ; **modifie explicitement l'ensemble du tirage** par rapport à M2.8 et la consommation d'un tirage sans nouvel effet.
- Charges : jeton/verrou même si le tirage tombe sur un sabotage existant ; aucun remboursement caché.
- Équilibre : avec n piles et k non sabotées, probabilité d'un nouveau marqueur k/n, contre 1 avec le tirage actuel si k>0. Ce changement est plus large que B, même dans les cas où l'action était auparavant admissible.
- CAS/idempotence : un candidat, un tirage accepté et un ID enregistré, y compris sans effet ; replay doit retrouver le résultat sans tirer de nouveau. Pas de changement d'effet après restauration.
- Événements/version/reconnexion : mêmes exigences que B ; pas de statut ou historique révélant un tirage sur une pile déjà sabotée.
- Historiques : versionnement requis ; interdiction de retoucher les marqueurs déjà posés ou de rejouer d'anciens tirages.
- Complexité : modérée, mais impact de probabilité/équilibre plus important et débat supplémentaire sur la cible sans pile.

**C n'offre pas un maintien intégral des règles sans arbitrage.** Aucune solution examinée ne préserve à la fois le refus dépendant du secret, sa gratuité et l'indistinguabilité de l'ACK.

### Tableau de décision

| Critère | A | B immédiate | C |
|---|---|---|---|
| Corrige l'oracle direct d'éligibilité | Non | Oui, sous les conditions proposées | Oui pour cible avec piles |
| Garde tirage actuel lorsqu'une pile admissible existe | Oui | Oui | Non |
| Garde refus gratuit si toutes piles sabotées | Oui | Non | Non |
| Garde réparation au moment actuel | Oui | Oui | Oui |
| Changement produit explicite | Confidentialité relâchée | Tentative dépensée même sans effet | Tirage/économie modifiés |
| Nouveau délai/scheduler requis | Non | Non | Non |
| Recommandation | Seulement si fuite acceptée | **Choix recommandé** | Plus perturbateur pour l'équilibre |

## 6. Décisions utilisateur nécessaires avant correction

Pour B recommandée, soumettre explicitement :

1. **Tentative et coût :** accepter toute cible adverse existante lorsque les conditions personnelles/publics sont satisfaites, consommer un jeton partagé et le verrou même sans pile admissible, y compris zéro pile, sans remboursement.
2. **Instant :** résolution immédiate dans le même CAS, pour préserver l'instant de pose et de réparation existant. Aucun report à une phase ultérieure.
3. **Visibilité :** résultat connu du Saboteur limité à « tentative acceptée », round/target, charge/verrou ; ni pile ni état APPLIED/NO_EFFECT, réparation ou remboursement révélateur. Effets et réparation propres de la victime restent visibles à elle.
4. **Rejeu :** tentative sans effet acceptée enregistrée comme telle ; aucun nouveau test/tirage/effet lors d'un replay après réparation ou changement de version.
5. **Versions :** nouvelle politique pour nouvelles parties seulement par défaut ; parties historiques conservent explicitement A et son risque, ou font l'objet d'un arbitrage séparé avant tout changement de comportement.

Ces points sont **proposés, non validés**. Le maintien du non-cumul, de −2, du plafond d'une utilisation/manche et des trois jetons partagés est recommandé sans modification. Aucun pouvoir automatique au timeout ajouté.

## 7. Parties historiques et compatibilité

Actuellement, les quatre rulesetVersion présentes — ANT_MVP_1, ANT_MVP_1_SERVER_COVER, ANT_MVP_1_SERVER_IDENTITIES, ANT_MVP_1_PUBLIC_GENERAL — empruntent le même chemin de sabotage. Les distinctions actuelles concernent d'autres pouvoirs ; elles ne constituent pas déjà une politique de sabotage à charge perdue.

Pour B/C, ajouter à l'implémentation future un versionnement explicite de la nouvelle sémantique, compatible avec les flags existants. **Ne pas réutiliser silencieusement un identifiant de version historique pour changer sa règle.** Le nom et la représentation exacte seront à contrôler dans le lot autorisé ; aucune modification dans cette étude.

- Restaurer une ancienne partie conserve son mode, ses jetons, verrous, marqueurs, réparations et processedCommands.
- Un ancien refus, non enregistré, n'est jamais requalifié après coup en tentative consommée.
- Un ancien ID accepté reste duplicate et ne déclenche pas de nouveau tirage ou débit.
- L'absence du champ personnel round/target reste une indisponibilité, pas un historique vide reconstruit.
- Pas de remboursement ou débit rétroactif, migration automatique, conversion au démarrage ou à la reconnexion.
- Conserver A sur les historiques signifie conserver l'oracle : cela doit rester un risque explicite, pas une promesse de confidentialité absolue après correctif.

## 8. Plan de correction conditionnel et tests

### Plan si B immédiate est validée

1. Consigner les décisions précises et le périmètre de versions.
2. Conserver le test rouge et ses assertions ; appliquer la garantie d'indistinguabilité à la nouvelle politique. La preuve historique doit rester séparément identifiable, sans transformer une différence attendue en prétendue correction.
3. Adapter seulement le chemin autorisé : gardes propres/publiques, engagement du jeton/verrou/intention, éventuel tirage/pose interne et même bump, puis CAS existant. Aucun effet fictif pour produire un numéro de version.
4. Garder l'effet immédiat et la réparation inchangés. Aucun nouveau champ public, résultat privé de réussite d'effet, historique de pile ou déclenchement au chargement.
5. Adapter le texte React : « tentative acceptée » signifie uniquement la dépense et la décision validées, jamais « pile effectivement sabotée ». Ne pas déplacer d'admissibilité cachée dans le client.
6. Exécuter moteur/projection/service puis TypeScript, suite, réseau isolé3102, Chrome desktop/mobile5174 et contrôles d'isolation avant de proposer la clôture de S.

### Observations devant devenir indiscernables

Paires de mondes à même version initiale et mêmes vues autorisées, ne différant que par une réparation/pile admissible cachée. Ne pas exiger que la victime ignore sa propre réparation.

| Surface | Assertions à ajouter/conserver |
|---|---|
| Réponse de commande | Même ok et sémantique de tentative, pas de refus d'éligibilité cachée |
| ACK propriétaire | Contenu complet observable identique : charge/verrou, intention, métadonnées ; pas seulement un message générique |
| GameView | Égalité complète pour Saboteur et tiers non affecté, gameVersion comprise ; cible propre exclue de cette égalité lorsqu'elle reçoit légitimement un effet |
| Versions | Même delta après tentative, rejeu, restauration et actions concurrentes équivalentes ; aucun compteur client factice |
| Messages | Même nombre, type, ordre et contenu des publications et reçus privés comparables ; replay sans GAME_VIEW supplémentaire de commande |
| Événements/historiques | Aucun APPLIED/NO_EFFECT, pile, réparation ou détail de tirage dans les surfaces observables de l'auteur/tiers |
| Reconnexion | Mêmes jetons/verrou/intention après reconnexion avant/après réparation, pas de requête de statut cachée |
| Répétition | Même enveloppe originale après ACK perdu ; duplicate sans nouvel effet même si une pile est devenue admissible après la première tentative sans effet |

Compléments : zéro pile ; toutes piles sabotées ; une/several piles admissibles ; tirage serveur contrôlé et non-cumul ; refus public/personnel sans mutation ; coût unique ; deux commandes concurrentes ; CAS perdant sans tirage durable ou événement publié ; état final restauré sans nouveau tirage ; timeout sans tentative ; reset de manche ; score contrefactuel inchangé pour les marqueurs réellement posés ; absence de score/trace attribué à une tentative sans effet ; non-régression pouvoirs O à R.

Pour les nouvelles règles, une tentative auparavant sans effet qui devient ensuite rejouée après réparation **ne doit jamais poser un nouveau marqueur**. C'est un cas d'idempotence indispensable pour fermer un canal de re-sondage.

Ne pas affaiblir le test rouge en supprimant version/ACK/égalité de vue, en comparant seulement le texte de l'UI ou en neutralisant les compteurs. La preuve historique reste documentée ; aucune validation de partie complète navigateur ne se déduit des seuls scénarios ciblés.

## 9. Risques résiduels et limites

- B ferme le canal de réponse d'éligibilité sous les conditions proposées ; elle n'efface pas une connaissance acquise avant changement de règles.
- Des conséquences normales de combat, de constructions ou de score peuvent permettre des inférences contextuelles. Définir la fenêtre de confidentialité et tester les projections futures ; ne pas promettre l'absence de toute déduction logique jusqu'à la fin de partie sans audit supplémentaire.
- La victime conserve ses informations propres ; pas de confidentialité entre joueurs qui communiquent volontairement leurs écrans.
- Comparaisons sémantiques, pas certification contre les microtimings CPU/réseau. Ne pas ajouter de délai artificiel ou scheduler pour masquer un canal sans preuve.
- La politique des anciennes parties doit rester explicite. Une correction « nouvelles parties seulement » ne certifie pas les sauvegardes historiques contre cet oracle.
- Limites préexistantes de persistance/multiprocessus et récupération en mémoire de page inchangées ; aucune garantie supplémentaire revendiquée.

## 10. Restrictions et arrêt

**Seul fichier créé : docs/security/ARBITRAGE-SABOTAGE-MILITAIRE-141S-R2.md.** Aucun code, test, configuration, dépendance ou migration modifié. Le test rouge existant et ses assertions sont conservés tels quels.

Étude par lecture uniquement : aucun test relancé, aucune connexion PostgreSQL, commande de jeu, consultation de sauvegarde active, intervention MAIN/TEST ou lancement Chrome/serveur. Aucun port réservé ni processus de test créé ; pas de nouveau contrôle de PID revendiqué. Les résultats cités proviennent de 141.S et sont distingués des lectures de cette étude.

**STOP après le rapport. Aucune solution implémentée ; attendre les décisions utilisateur avant reprise de 141.S.**
