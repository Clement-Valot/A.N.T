# Étape 141.G — Oracle de désinformation : preuve et arbitrage

Date : 04/11/2026. **Audit et proposition uniquement. Aucun code de production modifié.** Deux tests de démonstration ajoutés au banc mémoire ; aucune option implémentée. Arrêt avant 141.H.

## 1. Conclusion

**L'oracle est prouvé pour ARMÉE et RÔLE dans le service authoritative du banc mémoire.** À observations autorisées initiales identiques, une commande de domaine valide est refusée si la valeur égale le secret de la cible, acceptée sinon. Le résultat `ok`, le motif et la disponibilité ultérieure du pouvoir fournissent un signal sur ce secret. Le refus ne consomme pas la charge ; une acceptation consomme l'unique charge.

La correction 141.F reste nécessaire et correcte : elle empêche les valeurs hors domaine, mais ne masque pas les comparaisons légales avec la vérité adverse. L'oracle ne requiert plus une valeur malformée. Il existe dans une commande déjà exposée au transport, même si aucun formulaire React de désinformation n'existe.

**Recommandation soumise à décision :** le joueur choisit la cible et le type ; le serveur prépare une fausse valeur sans la révéler au programmeur. Cette option abandonne le choix exact de la valeur par celui-ci. Elle nécessite donc une nouvelle décision de gameplay explicite, un contrat adapté et une politique de compatibilité, pas un simple correctif d'affichage.

La visibilité de l'Ordre public du Général demande **toujours un arbitrage séparé** sur l'auteur et le calendrier ; aucune décision sur la désinformation ne tranche ce sujet.

## 2. Sources et limites

Sources : [validation 141.F](VALIDATION-DOMAINES-141F.md), [cadrage 141.E](../ux/CADRAGE-POUVOIRS-141E.md), [M2.6.1](../technical/M2.6.1-intel-role-countermeasures.md), [M2.8.1](../technical/M2.8.1-role-engine-complete.md), journal LOCKED, protocole/GameView, core/index, serveur index/transport et tests de domaines, résolution et idempotence.

Hiérarchie : décisions LOCKED applicables puis contrats non supplantés ; code/tests comme preuve du comportement. Le cahier V1 autonome reste non retrouvé et n'est pas reconstitué. Aucune règle de priorité, coût, charge, durée ou score n'est changée.

Les nouvelles démonstrations utilisent des **états techniques fictifs à neuf joueurs**, avec identités préparées pour isoler un seul secret ; elles ne certifient pas une distribution de rôles/armées ni une partie complète. Aucun secret de partie réelle n'a été consulté. Aucune attaque exécutée sur MAIN/TEST.

## 3. Chemins de commande et frontières d'autorité

### 3.1 Désinformation ARMY et ROLE

1. Le client envoie `DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType:ARMY|ROLE,value}` dans l'enveloppe commandId/gameId/playerId/expectedGameVersion.
2. `RealtimeGateway.receive` parse le JSON et le schéma runtime, vérifie le principal authentifié, les identifiants et la propriété du socket. Depuis 141.F, type/valeur sont corrélés aux domaines canoniques.
3. `AuthoritativeGameService.execute` charge la partie ; une commande déjà enregistrée renvoie duplicate avant le contrôle de version. Sinon, version attendue contrôlée.
4. L'adaptateur appelle `doubleAgentPrepareDisinformation`. Gardes : PREPARATION, joueur non prêt, rôle DOUBLE_AGENT, cible existante autre que soi, charge disponible et usage non consommé, domaine valide.
5. Comparaison au **secret de la cible** : `value===tid.armyId` ou `value===tid.roleId` → `DISINFORMATION_MUST_BE_FALSE`.
6. Refus : exception capturée, `DOMAIN_REJECTED`, message repris par `domainMessage`, vue propre et version inchangée. Aucun CAS, charge ou commandId accepté ajouté.
7. Acceptation : décrément de charge, `doubleAgentDisinformationUsed:true`, cible/type/valeur et `disinformationConsumed:false` dans l'état privé. Commande et état committés au même CAS ; diffusion des projections puis ACK accepté.

Une commande déjà engagée peut committer même si son socket est remplacé. Le gateway masque le reçu privé tardif à l'ancien socket ; la nouvelle connexion doit resynchroniser/récupérer. Cette protection de connexion ne retire pas l'oracle à un joueur authentifié autorisé.

### 3.2 Résolution et livraison

`resolveIntel` : JAMMER → contre-renseignement Espion → couverture Agent Double → désinformation → vérité. Une tentative bloquée ne consomme pas la désinformation. Une couverture applicable prend priorité et ne consomme pas la désinformation pour cette tentative. Une tentative du mauvais type ne l'active pas. La première correspondante non bloquée utilisant la désinformation marque sa consommation.

`resolutionSource` reste serveur. La livraison différée ajoute au carnet du destinataire cible/type/manche/valeur affichée, jamais « falsifié » ni la vraie réponse corrigée. Le programmeur n'a actuellement aucun journal privé dédié de résolution de désinformation dans GameView ; ne pas en inventer un lors de cet audit.

### 3.3 Couverture et autres commandes : différences importantes

- `DOUBLE_AGENT_COVER` compare à **sa propre** identité, déjà projetée au joueur : COVER_MUST_BE_FALSE ne constitue pas cet oracle adverse.
- Contre-renseignement Espion et clandestin : validations de charge, cible publique, programmation et cibles précédentes propres ; aucun refus de programmation fondé sur l'armée/rôle secret de la cible retrouvé dans ces fonctions. Leur résultat différé est un effet du jeu, pas cette validation d'égalité gratuite.
- JAMMER est une action commune coûtant 2 énergies, sans cible et sans remboursement si inutilisé ; aucun nouveau choix d'identité à valider.
- Accusations/Vérité acceptent des hypothèses de domaine valide sans les comparer à la vérité pour décider de leur recevabilité. Leur résolution/score suivent les règles dédiées, pas un nouveau refus immédiat d'égalité.

## 4. Informations observables

| Signal | Refus car valeur vraie | Acceptation car valeur fausse | Portée de la preuve |
|---|---|---|---|
| `ok` | false | true | **Prouvé** dans les deux types |
| Code/message | DOMAIN_REJECTED / DISINFORMATION_MUST_BE_FALSE | ACK normal | **Prouvé** ; indique une égalité lorsque les autres gardes sont satisfaites |
| Version, à état isolé | Inchangée | +1 pour cette activation | **Prouvé** ; en partie active, une hausse globale seule est ambiguë à cause des autres commandes |
| Charge interne | Reste à 1 | Passe à 0 | **Prouvé par snapshot technique**. Le compteur détaillé n'est actuellement pas projeté au joueur |
| Disponibilité propre | `availableActions` conserve DOUBLE_AGENT_DISINFORMATION | L'action disparaît | **Prouvé** sur les fixtures modernes ; ne pas assimiler toute absence sur un vieux snapshot à un compteur exact |
| Deuxième nouvelle commande valide | Même égalité refusée sans dépense | NO_CHARGES | **Prouvé**, sans nouveau calcul de réponse secrète après charge consommée |
| Même commandId | Refus recalculé, pas d'ID accepté enregistré | Succès duplicate, aucun deuxième effet | **Prouvé** |
| Ressources pièces/énergie | Inchangées | Inchangées ; seul pouvoir/charge évolue | **Prouvé** ; le signal ne nécessite pas de débit d'énergie |
| Événements/historique | Pas nouvelle activation persistée ni broadcast de mutation par la commande refusée | ID accepté et paramètres privés persistés ; projections mises à jour | Lecture du chemin CAS ; pas journal append-only privé dédié de désinformation dans GameView |
| Paramètres dans GameView propre | Pas nouveau choix accepté | Cible/type/valeur de désinformation toujours absents comme détail dédié | **Vérifié** : l'absence de ces champs ne supprime pas les autres signaux |
| Reconnexion/chargement | L'action peut toujours être proposée | L'indisponibilité persiste | **Prouvé sur projection après restauration mémoire** ; reconnect du service relit cette même projection. Pas nouveau test TCP de reconnexion dans ce lot |
| Destinataire, après livraison | Aucun effet de cette programmation refusée | Reçoit une valeur ordinaire falsifiée si effet applicable | Règle/code et tests de résolution existants ; pas nouvelle livraison jouée dans la démonstration 141.G |

Un domaine invalide est refusé avant comparaison à la vérité : ces erreurs sont publiques et distinctes. Un refus de mauvaise phase, rôle, cible ou charge ne permet pas, à lui seul, de conclure à une égalité. Le scénario prouvé satisfait volontairement toutes ces préconditions.

## 5. Démonstration reproductible

Fichier : `apps/server/src/disinformation-oracle141.test.ts`. Il utilise `createIsolatedServer` en mode `memory-test`, stockage privé InMemory, horloge contrôlée, snapshots fictifs sans deadline rétroactive ; l'import accidentel de `pg` fait échouer le test.

### Deux mondes ARMÉE

- Demandeur fictif : player-1, DOUBLE_AGENT, une désinformation disponible, préparation non terminée.
- Monde A : player-2 a l'armée LAND.
- Monde B : player-2 a l'armée NAVAL.
- Même intention envoyée au service : cibler player-2, type ARMY, valeur LAND.
- **Avant commande : GameView du demandeur identique**, hormis l'identifiant technique de partie neutralisé pour comparer les deux fixtures isolées. Aucun champ autorisé ne lui indique le secret différent.
- A : refus DISINFORMATION_MUST_BE_FALSE, snapshot inchangé, action toujours disponible.
- B : acceptation, charge consommée, action indisponible ; rejeu duplicate et nouvelle tentative NO_CHARGES.

### Deux mondes RÔLE

Même construction avec type ROLE et valeur SOLDIER : cible SOLDIER dans A, SPY dans B. Mêmes observations autorisées initiales, résultats false/true. Les deux tests contrôlent les ressources, la répétition des commandes, les vues propres/adverses et la projection après restauration JSON dans une autre partie fictive.

### Résultats effectivement obtenus

```powershell
pnpm.cmd exec vitest run apps/server/src/disinformation-oracle141.test.ts apps/server/src/domains141.test.ts --maxWorkers 2
pnpm.cmd exec tsc --noEmit
```

**77 tests réussis** : deux démonstrations nouvelles et les 75 régressions de domaine 141.F. TypeScript sans émission réussi, code 0.

Pas de nouveau test WebSocket TCP dans 141.G : le vrai réseau de 141.F a déjà exercé le refus concerné ; ici la preuve compare explicitement les deux mondes dans le service authoritative réel, sans transport simulant le résultat. Ce niveau de preuve est distingué d'un nouveau parcours Chrome ou réseau, qui n'a pas été exécuté. La suite complète n'est pas relancée ; ses 914 réussites appartiennent à 141.F.

### Ce qui est démontré et ce qui ne l'est pas

- **Fuite effectivement prouvée** : le résultat révèle si l'hypothèse exacte proposée égale la vérité de la cible, sous préconditions satisfaites ; l'ACK et la disponibilité propre suffisent.
- Une réponse fausse acceptée exclut la valeur proposée mais consomme l'unique charge ; une réponse vraie refusée identifie la valeur sans la consommer. Des refus répétés restent possibles avant une acceptation ou la fermeture de préparation.
- **Pas démontré ni affirmé** : extraction libre de toutes les identités, balayage illimité après une acceptation, fuite entre deux joueurs non authentifiés, mesure de timing exploitable, exploitation sur partie réelle. Les temps d'exécution ne sont pas mesurés ; aucun side-channel temporel n'est revendiqué.

## 6. Règles LOCKED à préserver ou faire modifier explicitement

| Règle actuelle | Source | Conséquence pour les propositions |
|---|---|---|
| Désinformation sur un autre joueur, ARMY ou ROLE, valeur fausse choisie à l'activation | M2.6.1, protocole et validations | Retirer le choix de valeur ou permettre une valeur vraie exige décision |
| Une charge/partie, consommée immédiatement sur activation acceptée | M2.6.1 | Ne pas débiter sur refus ou ajouter un nouveau budget d'essais en cachette |
| Première tentative correspondante non bloquée, priorité après couverture | M2.6.1/journal | Pas de livraison anticipée, de charge consommée par JAMMER ou par une couverture prioritaire |
| Falsification non signalée au destinataire | M2.6.1 | Pas de badge « désinformation », valeur réelle, provenance ou liste de joueurs trompés |
| Espion : contre-renseignement ×1, soi autorisé ; clandestin ×2 gratuit, cibles distinctes | M2.6.1/M2.8.1 | Ne pas affaiblir ces capacités pour masquer l'oracle Agent Double |
| Couverture ×2, max une/manche, fausse identité propre | M2.6.1 | Le besoin d'arbitrage adverse ne justifie pas de changer ce pouvoir déjà défini |
| Charges et décisions persistées, CAS/idempotence | M3 et code | Pas deuxième activation après reconnexion, double livraison, ou changement silencieux d'une commande engagée |

## 7. Options de correction soumises à décision

### Option 1 — Cible/type choisis ; fausse valeur préparée par le serveur et cachée au programmeur

- **Sémantique :** le joueur programme une désinformation sur un autre joueur et choisit ARMY ou ROLE. Le serveur choisit dans le domaine canonique une valeur différente du secret. L'activation ne comporte plus une valeur exacte à tester contre le secret.
- **Si une ancienne requête fournit une valeur vraie :** ne pas la convertir silencieusement. La future politique et la compatibilité du payload doivent distinguer explicitement ancienne commande et nouvelle sémantique. Une requête de nouvelle politique n'a pas de comparaison de fausseté à afficher au joueur.
- **Charge :** une charge consommée par toute activation recevable, indépendamment du secret ; gardes publiques/propres et CAS inchangés. Aucun débit sur JSON/domaine/type/cible invalide ou commande périmée.
- **Immédiat :** ACK et projection de programmation cible/type/usage, pas valeur générée, tirage, rejet interne ou motif « valeur corrigée ».
- **Ultérieur :** un renseignement légitimement livré conserve sa valeur ordinaire falsifiée. Le programmeur ne reçoit pas spontanément la valeur générée, l'identité vraie, les destinataires ou un détail de consommation révélant des actions adverses non autorisées. Les éventuels résultats privés nécessitent une liste blanche de faits validés.
- **Règles modifiées :** perte du choix exact de la fausse valeur ; mécanisme de sélection serveur à décider. Toujours une réponse fausse, même charge et même priorité si l'utilisateur les confirme.
- **Historique :** conserver à l'identique les désinformations déjà acceptées, paramètres et reçus existants. Ne pas générer une nouvelle valeur au chargement ou au rejeu. La politique des nouvelles activations doit être explicite par version/contexte ; pas migration implicite de parties en cours. Les anciens payloads déjà acceptés doivent rester récupérables.
- **Confidentialité à tester :** deux mondes de secrets différents donnent la même décision d'admission et les mêmes champs immédiats autorisés ; aucun tirage/valeur/résultat interne exploitable avant livraison autorisée. Vérifier persistance du choix généré, absence de régénération, charges/ACK/CAS et interactions Espion/JAMMER/couverture.

**Avantage :** retire la question secrète du chemin de validation et conserve l'effet réellement faux. **Coût :** changement explicite du choix offert au joueur et adaptation de commande/projection. Ce n'est pas une simple correction de message.

### Option 2 — Accepter une valeur choisie du bon domaine, indépendamment de sa vérité

- **Sémantique :** le joueur choisit cible/type/valeur ; toute valeur du bon domaine passe les mêmes gardes sans test d'égalité cachée.
- **Si elle est vraie :** l'activation est acceptée exactement comme une autre ; la valeur préparée peut donc être vraie par hasard. Aucun motif « sans effet parce que vraie » ne doit être renvoyé plus tard.
- **Charge :** une charge consommée à toute activation recevable, même si la valeur est vraie ; ni remboursement ni drapeau public/privé d'égalité.
- **Immédiat :** mêmes ACK, usage et programmation pour tous les secrets ; le joueur connaît seulement la valeur qu'il a demandée.
- **Ultérieur :** la première tentative correspondante non bloquée livre cette valeur et consomme le marqueur de façon uniforme ; pas historique qui distingue vérité/fausseté. L'ordre des contre-mesures peut rester inchangé.
- **Règles modifiées :** abandon de la garantie LOCKED « réponse toujours fausse ». Le pouvoir devient une substitution de valeur, pas une désinformation strictement fausse ; impact d'équilibrage et de terminologie à valider.
- **Historique :** les activations déjà acceptées restent inchangées et fausses ; ne pas requalifier rétroactivement un refus ancien en acceptation. Nouvelles activations selon politique explicitement choisie ; conserver récupération des IDs déjà enregistrés.
- **Confidentialité à tester :** non-inférence de l'égalité par ACK, charge, version, disponibilité, historique et consommation ; aucun résultat différé vérité/fausseté ; même pipeline de contre-mesures et idempotence.

**Avantage :** conserve le choix de valeur et évite toute comparaison secrète dans l'admission. **Coût :** altération directe de la définition de l'effet.

### Fausses solutions à ne pas considérer comme suffisantes

Renommer le refus, retirer son détail de React, masquer le compteur, limiter les essais au navigateur ou débiter une charge sur refus ne démontre pas la disparition du signal acceptation/refus. Une substitution automatique « seulement si la proposition était vraie » peut déplacer la fuite si la valeur corrigée ou la correction est ensuite observable. Aucune de ces politiques n'est appliquée ni présentée comme correction certaine.

Conserver l'oracle en tant que capacité de renseignement serait une **troisième décision de gameplay possible**, non recommandée pour l'objectif annoncé. Elle devrait reconnaître explicitement cette information gratuite sur refus, ses limites et sa portée ; l'absence de formulaire ne suffit pas à rendre ce choix sûr.

## 8. Recommandation et décisions exactes à valider

**Recommandation : option 1**, sous réserve d'accord explicite sur tous les points suivants :

1. Le joueur renonce-t-il au choix de la valeur exacte et conserve-t-il seulement cible/type ?
2. Le serveur prépare-t-il toujours une valeur fausse, selon quelle sélection canonique autorisée ? Le tirage et la valeur restent-ils cachés au programmeur ?
3. Confirmer une charge unique à activation recevable, la priorité actuelle et l'absence de remboursement/consommation sur tentative bloquée.
4. Quels faits personnels peuvent être restitués après activation et consommation, sans révéler de programmation adverse ? Une simple activation verrouillée n'autorise pas un journal de destinataires.
5. La nouvelle politique s'applique-t-elle uniquement aux nouvelles parties, ou aux nouvelles activations de parties existantes explicitement sélectionnées ? Comment traiter les clients anciens et commandes incertaines sans changer une intention déjà acceptée ?

Ces questions sont des **décisions de gameplay et de compatibilité**, pas des détails d'implémentation réglés par ce rapport. Aucun format de commande nouveau, champ persistant ou migration n'est décidé ici.

Après arbitrage, prévoir un lot séparé : contrat versionné compatible, invariants moteur et persistance atomique de la valeur préparée, tests de non-inférence avant exposition de l'UI, puis parcours réseau/Chrome. La preuve devra distinguer information indue lors de validation et contenu de renseignement livré légitimement selon les règles.

## 9. Ordre public du Général : vérification séparée

**Arbitrage toujours nécessaire.** M2.8.1 et le journal définissent l'ordre public en PREPARATION, vocabulaire ATTACK/DEFENSE/INTEL/EXERCISE, au plus un point par manche si un autre véritable allié accomplit l'ordre, allié satisfaisant caché, PM plafonnés. Le code conserve l'ordre privé et ne le projette pas à tous.

Restent à autoriser explicitement : identité de l'auteur publiée ou non (révélation possible du rôle GENERAL), événement exact de publication et visibilité du résultat/point. Une décision Agent Double ne résout aucune de ces questions. Proposition déjà cadrée en 141.E : ordre public sans auteur dès commit, points personnels privés ; **toujours une recommandation non validée**, pas règle nouvelle.

## 10. Fichiers, vérifications et isolation

Fichiers créés :

- `apps/server/src/disinformation-oracle141.test.ts` — deux démonstrations ARMÉE/RÔLE, sans modification de production.
- `docs/security/ARBITRAGE-DESINFORMATION-141G.md` — ce rapport.

Aucun test existant modifié ou désactivé. Aucun changement moteur, protocole, React, catalogue, règle, dépendance, schéma ou configuration. Tests uniquement dans les instances mémoire privées du banc ; aucun port réseau requis pour les nouvelles démonstrations. Pas PostgreSQL partagé, sauvegarde réelle, commande vers MAIN/TEST, migration, scheduler historique ou propriété multiprocessus.

Contrôle final passif : MAIN **3000/PID 7336**, TEST **3001/PID 5860**, client historique **5173/PID 18360**, toujours actifs ; **3102/5174 libres** ; aucun processus de test/lanceur isolé/Playwright restant trouvé. Aucun secret réel, jeton, chaîne de connexion ou snapshot complet publié.

**STOP après 141.G. Aucune correction de gameplay ou étape 141.H engagée. Validation explicite attendue.**
