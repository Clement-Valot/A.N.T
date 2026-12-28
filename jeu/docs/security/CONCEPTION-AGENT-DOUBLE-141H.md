# Étape 141.H — Conception préalable de la génération serveur Agent Double

Date : 04/11/2026. **Audit de conception et de compatibilité uniquement. Aucun code, test, règle supplémentaire ou snapshot modifié.** Arrêt avant 141.I.

## 1. Décision reçue et point de portée à confirmer

La demande 141.H verrouille les éléments suivants : choix ARMÉE ou RÔLE par le joueur ; fausse réponse valide différente de la vérité générée par le serveur ; réponse cachée au programmeur ; suppression de son choix de valeur. Les autres règles restent inchangées.

**Deux commandes distinctes existent actuellement :**

- `DOUBLE_AGENT_COVER` : couverture de **soi-même**, sans paramètre cible, deux charges, une utilisation/manche.
- `DOUBLE_AGENT_DISINFORMATION` : désinformation sur **un autre joueur**, avec `targetPlayerId` existant, une charge/partie ; c'est le chemin de l'oracle adverse démontré en 141.G.

La demande parle de désinformation serveur mais impose d'auditer précisément la couverture et de ne pas inventer de cible. Elle ne désigne pas explicitement laquelle de ces deux commandes reçoit la nouvelle génération, ou si les deux sont concernées. **Aucune fusion des pouvoirs n'est déduite.**

Le présent document donne donc un contrat cible **conditionnel** pour chacun. Avant 141.I, confirmer : « La décision s'applique-t-elle à la couverture, à la désinformation adverse, ou aux deux ? » Pour la couverture : **aucune cible à ajouter**. Pour la désinformation adverse, conserver sa cible existante n'est pas inventer une nouvelle cible ; la supprimer modifierait un autre élément de gameplay non autorisé.

Appliquer la décision à la seule couverture ne corrigerait pas l'oracle de désinformation adverse. Les éléments techniques communs peuvent être cadrés maintenant, mais ce point de portée est une **condition de STOP avant implémentation**.

## 2. Sources et constat documentaire

Références confrontées au code : [141.G](ARBITRAGE-DESINFORMATION-141G.md), [141.F](VALIDATION-DOMAINES-141F.md), [141.E](../ux/CADRAGE-POUVOIRS-141E.md), journal LOCKED, contrats M2.6.1/M2.8.1 et architecture M3 ; core/index, protocole, transport/service, projection GameView, CommandRecovery, persistance et tests domaines/oracle/idempotence/résolution.

Hiérarchie : décision utilisateur présente, décisions LOCKED applicables non remplacées, contrats, puis rapports historiques. Le cahier V1 autonome reste non retrouvé ; aucune reconstitution de son contenu.

**Rectification factuelle de 141.E :** sa matrice indiquait que les paramètres de désinformation persistaient au changement de manche. Le `beginRound` actuel efface explicitement `disinformationTargetPlayerId`, `disinformationType`, `disinformationValue` et remet `disinformationConsumed` à false, tout en conservant charge et usage global. La couverture est également remise à zéro pour la nouvelle manche. Il s'agit d'une erreur de rapport, pas d'une règle LOCKED à modifier. 141.I doit conserver ces nettoyages existants et ne pas prolonger silencieusement un effet inutilisé.

Aucune contradiction formelle nouvelle entre décisions LOCKED autres que le remplacement explicite du choix de fausse valeur n'est établie. Les questions de portée et de compatibilité restent à valider ; aucune correction n'est entreprise dans cet audit.

## 3. Contrat actuel vérifié

### 3.1 Couverture personnelle

| Question | Réponse actuelle dans le code et M2.6.1 |
|---|---|
| Sur qui ? | L'Agent Double lui-même ; identité obtenue par playerId authentifié |
| Choix joueur ? | Type ARMY/ROLE **et aujourd'hui valeur** ; aucun targetPlayerId |
| Création/fixation ? | En PREPARATION, avant ready ; `doubleAgentPrepareCover` reçoit puis stocke la valeur choisie à activation acceptée |
| Activation ? | Programmation enregistrée immédiatement ; effet appliqué lors de la résolution du premier renseignement correspondant non bloqué |
| Charges ? | Deux/partie ; une couverture/manche ; charge consommée à activation, pas à livraison |
| Intel consommant ? | ARMY si couverture ARMY, ROLE si ROLE ; pas FORCE. Tentative ordinaire ou clandestine suivant la même chaîne |
| Blocages ? | JAMMER puis Espion avant couverture : tentative bloquée sans consommer la couverture. Mauvais type sans consommation |
| Expiration ? | Champs de couverture réinitialisés au beginRound ; charge dépensée non rendue si inutilisée |
| Timeout ? | Aucun pouvoir inventé. PASS de préparation ferme les décisions restantes ; couverture déjà enregistrée conservée pour sa résolution normale. Pas remboursement |
| Refus ? | Phase/ready/rôle/charge/usage ; domaine invalide depuis 141.F ; valeur égale à sa vérité propre interdite |
| Projection ? | `own.preparation.doubleAgentCover` expose actuellement type, **value**, consumed, chargesRemaining au propriétaire |
| React ? | Formulaire avec choix de valeur et récapitulatif affichant cette valeur ; incompatibles avec la nouvelle confidentialité |

### 3.2 Désinformation adverse : ne pas la confondre avec la couverture

Commande actuelle `DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType,value}`. Cible existante autre que soi, charge unique/partie, activation en PREPARATION avant ready, fausse valeur différente du secret de la cible. Les champs sont enregistrés dans `private.intelRole` et ne constituent pas une cible de couverture personnelle.

La chaîne `resolveIntel` applique JAMMER → Espion → couverture → désinformation → vérité. Une couverture applicable est prioritaire et ne consomme pas la désinformation pour cette tentative. La livraison ajoute une valeur ordinaire au carnet sans provenance. `beginRound` nettoie les paramètres de manche ; l'usage et la charge globale restent consommés.

`GameView` ne projette pas actuellement un récapitulatif détaillé de désinformation ; seule sa disponibilité apparaît dans availableActions. Le refus de valeur vraie compare un secret adverse et reste l'oracle à corriger **si cette commande est dans la portée validée**.

## 4. Contrat cible proposé, sans implémentation

### 4.1 Payloads conditionnels

- Couverture concernée : `DOUBLE_AGENT_COVER {intelType:"ARMY"|"ROLE"}`. Ni valeur ni cible. Les deux charges et le verrou de manche sont conservés.
- Désinformation concernée : `DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType:"ARMY"|"ROLE"}`. La cible déjà réglementaire reste ; seule la saisie de valeur disparaît. Charge unique et restrictions actuelles conservées.

Ces formes sont des **propositions de contrat à valider**, pas des commandes déjà supportées. Aucun nouveau mode de ciblage ni conversion implicite d'un pouvoir en l'autre.

Les validations runtime vérifient les domaines/types et la forme exacte du payload. Pour une nouvelle activation de nouvelle politique, `value` ne doit pas être silencieusement ignoré par un schéma Zod qui supprimerait les clés supplémentaires : le comportement des anciens payloads est traité explicitement au §7.

### 4.2 Admission et état privé

Gardes de phase, joueur authentifié, rôle, charge, cible éventuelle et verrou inchangées. Le serveur n'accepte plus une proposition de valeur à comparer à une vérité cachée. Toute activation recevable suit le même chemin de débit/commit quelle que soit l'identité protégée.

Les champs internes actuels `coverValue` ou `disinformationValue` peuvent conserver la **valeur générée**, non projetée. Persister le résultat suffit à la restauration : pas besoin d'exposer une graine au client ou de recalculer une valeur au chargement. Le contexte/version de politique doit être identifiable si ancien et nouveau contrat coexistent ; son schéma exact n'est pas arrêté ici.

### 4.3 Projection et React

Pour la couverture de nouvelle politique, la valeur ne peut plus être projetée. Proposition compatible de lecture : conserver la propriété existante `value` mais fournir **null** sous nouvelle politique, et un statut explicite de programmation fondé sur les faits propres autorisés. Le nom/types exacts des ajouts restent à définir dans le lot de contrat ; null signifie ici « non divulguée », pas « couverture absente ». Un ancien client qui exige une value pour montrer le résumé ne suffit donc pas : nouveau rendu indispensable.

React : choix du seul type, coût en charge, confirmation, attente, récapitulatif « couverture ARMÉE/RÔLE programmée, réponse déterminée par le serveur et confidentielle ». Supprimer sélecteur et récapitulatif de fausse identité, ainsi que toute inférence de valeur depuis stockage local. Utiliser CommandRecovery existant pour conserver l'enveloppe sans value jusqu'au reçu.

Si désinformation adverse concernée, récapitulatif personnel cible/type/usage seulement, sans valeur générée ni identité de la cible. Aucune nouvelle UI de choix de cible pour la couverture.

## 5. Génération serveur

### 5.1 Algorithme proposé

1. Déterminer l'identité de référence côté authoritative : soi pour couverture ; cible existante pour désinformation adverse si concernée.
2. Choisir le domaine canonique : ARMIES = AIR/NAVAL/LAND ; rôles = SOLDIER_ROLE + SPECIAL_ROLES, soit exactement les neuf rôles officiels.
3. Vérifier que la vérité appartient à ce domaine ; un état incohérent doit échouer avant débit, pas inventer une identité ou inclure UNIVERSAL.
4. Construire la liste des valeurs du domaine **excluant la vérité**, dans un ordre canonique stable. Deux candidats pour ARMÉE, huit pour RÔLE ; pas exclusion des rôles absents de la partie sauf décision explicite, non proposée ici.
5. Tirer uniformément un index parmi les candidats, puis fixer cette valeur dans le candidat authoritative.
6. Enregistrer valeur, programmation, charge et commandId dans le **même CAS**. Une valeur spéculative d'un candidat perdant n'est ni publiée ni considérée acceptée.

La préférence uniforme est demandée dans 141.H mais n'est pas explicitement LOCKED comme distribution : **à confirmer**. Aucun poids par rareté, armée jouée, historique de tentatives ou rôle réel du programmeur n'est inventé.

### 5.2 Source d'aléa et reproductibilité

Le service dispose déjà d'un runtime injectable utilisé pour les tirages de timeout, dont le défaut utilise Math.random ; les lanceurs utilisent aussi node:crypto pour des graines/jetons. Le précédent 139.B mutualise une entropie spéculative pour les expirations concurrentes ; il n'est pas automatiquement un mécanisme de tirage pour les commandes ordinaires.

Proposition : fonction pure de sélection avec source bornée injectable ; adaptateur serveur à index uniforme utilisant une primitive existante de `node:crypto` (sans nouvelle dépendance), tests avec index/entropie contrôlé. Éviter une réduction modulo biaisée et une boucle « tirer jusqu'à être différent » : la liste admissible est construite une fois puis un index est choisi. Aucun Math.random caché dans une fonction pure ; pas de graine prévisible dérivée de gameId/commandId ou publiée dans GameView.

La reproductibilité exigée signifie mêmes entrées et source contrôlée dans les tests ; la restauration d'une partie réelle relit **la valeur stockée**, pas un nouveau tirage. La qualité du générateur serveur est un choix technique, la **distribution** peut affecter l'équilibre et reste à valider séparément.

### 5.3 Moment et concurrence

Fixer au candidat d'activation, pas à chaque renseignement ni au rendu. Ne pas tirer sur une demande déjà acceptée : déduplication avant tout appel au générateur. Reconnexion/consultation/restauration ne tirent jamais.

Deux copies d'un même commandId peuvent aujourd'hui préparer chacune un candidat avant CAS ; un seul gagne. Proposition technique : mutualiser le tirage spéculatif des appels engagés équivalents, par partie/joueur/commandId et contexte de la commande, sans nouvelle couche de transport ; nettoyer l'entrée à la fin des appels. Ne pas réutiliser une entropie pour un autre payload sous le même ID. Un CAS perdant retourne conflit ou duplicate selon le ledger existant, sans débit ni valeur persistant en double.

La garantie minimale absolue est **une valeur committée unique**, réutilisée au rejeu accepté et à toute livraison correspondante. Si une commande jamais acceptée est réessayée ultérieurement après conflit, son nouveau candidat peut nécessiter un tirage ; ce cas doit être distingué d'un rejeu d'une acceptation. Aucune valeur spéculative n'est observable. Le cache ne constitue pas une propriété multiprocessus ; tests et intégration limités au banc mémoire autorisé.

## 6. Matrice de confidentialité

| Destinataire/canal | Autorisé avant livraison | Interdit avant livraison | Après livraison autorisée |
|---|---|---|---|
| Agent Double programmeur | Propre identité déjà connue ; type, activation/charge/verrou propres ; cible publique seulement pour la commande adverse existante | Valeur générée, graine/index/tirage, comparaison au secret adverse, motif dépendant d'une vérité | Aucun nouveau droit spontané sur la valeur générée ou les renseignements d'autrui ; s'il reçoit lui-même un Intel licite, uniquement sa valeur ordinaire livrée |
| Joueur enquêtant | Sa programmation et son coût ; pas de résultat reçu par avance | Existence de la couverture/substitution sur la cible, valeur préparée, vraie identité | Carnet avec type/valeur affichée/cible/manche, sans provenance ni étiquette « faux » |
| Joueurs tiers | Phase, présence et autres données publiques déjà autorisées | Programmations, charges, cible secrète, valeur et événement privé du pouvoir | Aucun carnet ou résultat privé adverse |
| Observateurs | Aucun contrat spectateur complet actuellement identifié ; pas de réemploi du GameState ou d'une own arbitraire | Toutes les informations privées et valeurs préparées | Ne pas inventer un droit de voir les carnets ; tout accès observateur nécessite un contrat autorisé |
| Snapshot/état authoritative | Valeur réelle préparée et état de consommation, strictement internes | Projection brute, endpoint de diagnostic public, logs de snapshot | Valeur stockée conservée, pas recalculée |
| ACK et erreurs | Reçu/version/état propre uniformes pour une activation recevable ; erreurs de phase/type/charge/cible publique | Valeur, vrai secret, motif « choix corrigé », résultat d'égalité secrète | Rejeu accepté sans tirage, projection à nouveau filtrée |
| Journaux/historiques | Métadonnées minimales autorisées, activation stable sans valeur dans vues/logs accessibles | Payload interne enrichi, tirage ou value projetés via spread ; événements divulgués à des tiers | Résultats privés seulement s'ils sont explicitement autorisés ; aucune reconstitution de falsification pour le destinataire |
| Reconnexion/récupération | Statut/charge/type propres et envelope original sans value | Retour de value historique par ancien chemin de projection ou ACK, nouveau tirage au reconnect | Même état authoritative et même politique de visibilité |

L'exigence « ne pas révéler l'existence d'une substitution » doit être appliquée **au destinataire et aux tiers**. Le programmeur sait nécessairement qu'il a activé un pouvoir : il ne peut être rendu ignorant de sa propre intention. Cela ne l'autorise pas à connaître quels renseignements adverses l'ont consommé. Le champ `consumed` projeté actuellement à l'Agent Double rend cette activité observable ; son maintien, masquage ou restitution différée est un point de visibilité à confirmer, sans toucher à la consommation moteur.

Pour une couverture personnelle, la vérité propre est déjà connue du programmeur : deux mondes changeant cette identité ne lui sont pas initialement indistinguables. Les comparaisons de non-inférence sur une **vérité cachée** concernent surtout la désinformation adverse ; pour couverture, tester les mêmes structures/résultats d'admission autorisés et l'absence de valeur générée, sans masquer artificiellement une donnée propre autorisée pour prétendre une preuve plus forte.

### Canaux indirects

- Admission : retirer le choix exact de value évite son test d'égalité ; ne pas remplacer l'oracle par un motif de génération dépendant du secret.
- Ressources : même charge à activation, pas remboursement secret ou variation de coût ; version et disponibilité ne doivent pas varier selon la vérité à contexte égal.
- Événements : ne pas ajouter de notification publique ou de détail propriétaire qui révèle le déclenchement d'un Intel adverse.
- Temps : liste admissible de taille constante par type, pas boucle d'exclusion à nombre d'itérations variable selon la vérité. Aucune promesse d'absence totale de side-channel temporel sans mesure dédiée.
- Rejeux : pas régénération ni valeur rendue dans un reçu duplicate. Nouveau code de projection appliqué également aux réponses de récupération.
- Livraison : une valeur falsifiée livrée est une donnée de jeu autorisée, pas une preuve d'absence d'information statistique sur toute la partie. La propriété visée est l'absence d'oracle **supplémentaire de validation ou de projection** avant les révélations autorisées.

## 7. Compatibilité historique : ne pas confondre état, commande et événement

### 7.1 Ce qui est réellement persisté

Le stockage actuel conserve un snapshot JSONB avec valeurs privées et liste `processedCommands`. Le journal append-only défini par PostgresAuditLog n'est pas raccordé à une chaîne complète d'événements rejouables. Il ne faut donc pas annoncer une migration d'événements comme si toute l'histoire des payloads était disponible.

Une valeur déjà choisie/acceptée dans un snapshot historique est un **fait acquis**. La remplacer par une nouvelle valeur aléatoire au chargement réinterpréterait la programmation et changerait potentiellement un renseignement futur. Interdit sans décision distincte, non recommandé.

### 7.2 Stratégie proposée, à valider

| Situation | Traitement recommandé |
|---|---|
| Nouvelle partie explicitement sous nouvelle politique | Contrat sans value pour le ou les pouvoirs concernés, génération et valeur cachée ; nouvelle politique fixée à création et restaurée fidèlement |
| Partie historique inchangée | Conserver les valeurs/charges/effets enregistrés ; aucun re-tirage ou ajout d'historique à la lecture. Ne pas déclarer l'oracle adverse fermé si des activations de l'ancienne politique restent permises |
| Activation historique déjà acceptée, encore non consommée | Honorer l'effet original avec sa valeur stockée. La politique de projection peut masquer désormais la valeur selon la décision de déploiement ; le fait qu'elle ait été vue auparavant ne peut être effacé |
| Activation déjà consommée ou ancienne livraison | Ne pas réécrire carnet, valeur ou résultat. Préserver idempotence et scores |
| Commande historique acceptée, ACK perdu | Reconnaître le même ID/payload historique valide et retourner duplicate avec **projection filtrée**, pas tirer ni réactiver. Ne pas bloquer sa récupération avant consultation du ledger au seul motif d'une ancienne forme |
| Payload ancien avec value, ID non accepté, sur nouvelle politique | Refus explicite de forme/politique, indépendant de toute vérité ; ne pas ignorer value pour exécuter une intention différente. L'utilisateur doit repartir d'une vue/politique claire |
| Ancienne commande refusée, même ID | Pas d'acceptation enregistrée : ne pas la transformer silencieusement en nouveau pouvoir généré. Garde de politique/compatibilité explicite |
| État ancien absent/incomplet | Charges/résultats inconnus affichés comme tels ; aucune valeur fabriquée pour donner l'impression d'un historique complet |

Le transport doit pouvoir reconnaître la forme ancienne **pour les récupérations autorisées**, puis le service appliquer la politique de nouvelle activation après déduplication. Une simple suppression du champ value dans le schéma peut à la fois casser les récupérations anciennes et accepter silencieusement un payload transformé. Prévoir les deux tests, pas seulement la compilation du nouveau client.

Une politique nouvelle réservée aux nouvelles parties est la solution la plus conservatrice pour les règles en cours. Elle laisse cependant une surface ancienne pour la désinformation adverse : choix d'exploitation à expliciter, pas problème résolu par compatibilité. Aucune ancienne partie MAIN/TEST n'est sélectionnée ou modifiée dans ce cadrage.

## 8. Impacts par couche

| Couche | Modification future nécessaire si pouvoir concerné |
|---|---|
| Game Core | Génération pure sur domaine canonique, identité de référence correcte ; pas de cible supplémentaire pour COVER ; mutation atomique de valeur/charge/marqueur, priorité et expiration préservées |
| Service authoritative | Injection d'entropie, contrôle de politique et compatibilité après ledger, tirage unique committé, gestion des copies/conflits sans effet partiel |
| Protocole/validation runtime | Forme sans value, forme ancienne explicitement reconnue pour compatibilité autorisée ; pas de suppression silencieuse de clés pour nouvelles activations |
| Snapshots | Conserver valeur préparée ; version/politique optionnelle si nécessaire pour distinguer historiques, à faire valider avant schéma ; pas migration implicite |
| Événements/journaux | Pas nouveau log public de valeur ; identifiant de commande/activation stable et audit minimal si prévu. Ne pas prétendre un event sourcing absent |
| GameView | Masquer value sur toutes les vues/ACK/reconnexions concernées, expliquer statut inconnu/confidentiel ; décider visibilité de consumed ; champs propres minimaux et rôle conditionnel |
| React | Type seul pour COVER, cible existante et type pour DISINFORMATION si concernée ; suppression de saisie/affichage value ; confirmation/pending/reprise avec l'existant |
| Tests | Remplacer les attentes de saisie/valeur projetée seulement après décision de portée ; ajouter sécurité/compatibilité, conserver la preuve de l'ancien oracle dans un scénario historique explicite si une politique legacy reste supportée |

## 9. Tests à prévoir pour 141.I

### Génération et règles

- Toutes les trois vérités ARMÉE et neuf vérités RÔLE ; sortie toujours canonique et différente, jamais UNIVERSAL. Au rôle DOUBLE_AGENT, ne pas exclure d'autres rôles par simple présence/absence dans la partie.
- Liste de candidats de taille 2/8, index contrôlé couvrant chaque candidat ; preuve de distribution par construction et tests déterministes, pas seuil aléatoire flaky comme seule preuve d'uniformité.
- Charge exacte, une couverture/manche, PREPARATION/ready, première tentative correspondante, mauvais type, Intel ordinaire et clandestin, JAMMER/Espion, priorité couverture/désinformation, absence d'Intel et changement de manche sans remboursement.
- Timeout : aucun pouvoir fabriqué, aucune charge doublée, décision acceptée conservée et résolue selon les règles actuelles.

### Concurrence et restauration

- Même commandId accepté : aucun nouvel appel au générateur, même valeur interne, un débit et une consommation/livraison au plus.
- Deux copies engagées, deux IDs concurrents, conflit de version/CAS, course avec PASS/timeout ; aucun candidat perdant persisté ni révélé.
- Snapshot intermédiaire puis restauration : aucune nouvelle entropie nécessaire pour l'effet déjà préparé ; ACK perdu et reconnexion, nouveau processus de test sans cache mémoire et même résultat conservé.
- Historiques : valeur choisie antérieure conservée, livraison existante inchangée, ancien ID récupérable, ancien payload non accepté refusé sous nouvelle politique sans comparaison secrète.

### Confidentialité

- Aucun champ de value/index/seed/tirage/provenance dans GameView, ACK, erreurs, captures, événement accessible ou récupération. Contrôler aussi les `duplicate` et resynchronisations.
- Deux vérités **cachées** de la cible avec même état autorisé initial : mêmes admission/charge/forme d'ACK/champs permis avant livraison. Pour couverture personnelle, distinguer les données propres déjà autorisées.
- Pas d'annonce de consommation révélant des programmations adverses si cette visibilité est écartée. Joueur enquêtant reçoit seulement son carnet ordinaire au moment autorisé ; tiers et observateurs sans accès au privé.
- Domaine invalide/refus public distinct de l'ancienne erreur d'égalité ; aucune trace d'oracle sous nouvelle politique. Les tests 141.G prouvent le défaut historique, pas le contrat cible encore non implémenté.

### Réseau et Chrome

Vrais JSON/WebSockets sur le banc mémoire 3102/5174, pas résultat injecté dans React. Couverture ARMÉE puis RÔLE dans des états/manches distincts, absence de sélecteur de valeur, confirmation, refus public, pending, ACK perdu/récupération, projection après actualisation. Desktop/mobile, captures sans secrets, pas débordement ou erreur JS. Si la commande adverse est concernée, scénario séparé avec cible existante et tests de non-inférence correspondants.

## 10. Classification des décisions résiduelles

| Point | Classe | État / recommandation |
|---|---|---|
| Le serveur génère une réponse valide différente, sans choix de valeur, cachée au programmeur | **A — nouvelle décision utilisateur LOCKED** | À appliquer à la portée explicitement confirmée |
| Cible COVER = soi ; cible DISINFORMATION = autre joueur ; charges/priorité/coûts/expiration existants | **A** | Ne pas modifier ; ne pas confondre les deux commandes |
| Persister la valeur, supprimer toute projection non autorisée, ne pas re-tirer au rejeu accepté | **B — conséquence nécessaire** | Exigences techniques de fidélité et confidentialité |
| Injection d'un générateur pur, clé de cache spéculatif, adaptation des helpers/UI, tests et cleanup | **C — choix technique** | Réutiliser mécanismes existants, pas second transport ou infrastructure distribuée |
| Primitive de tirage non prédictible et index borné, tests contrôlés | **C** | Proposition crypto serveur sans dépendance ; aucune graine client |
| **Pouvoir(s) concernés** | **D — clarification de portée nécessaire** | Options COVER seul / DISINFORMATION seule / les deux. Recommandation : confirmer explicitement les deux si tel est l'objectif, en gardant leurs cibles/charges séparées. COVER seul ne ferme pas l'oracle adverse |
| **Distribution uniforme** | **D — équilibre à confirmer** | Options uniforme parmi valeurs admissibles / autre distribution explicitement définie. Recommandation uniforme, aucun poids nouveau |
| **Parties en cours** | **D — compatibilité de gameplay** | Options nouvelles parties seulement / nouvelles activations après bascule explicite de parties ciblées. Recommandation nouvelles parties d'abord, sans déclarer les parties legacy sécurisées contre l'oracle |
| **Statut de consommation visible au programmeur** | **D — visibilité à préciser** | Options détail propre maintenu / état programmé seulement puis bilan à moment autorisé. Recommandation ne pas publier une consommation au moment où elle révèle un Intel adverse ; pas de changement de consommation moteur |
| **Ancien champ value déjà connu** | **B + D pour déploiement** | On peut le masquer dans nouvelles projections, pas rendre secret un fait déjà reçu. Conserver l'effet accepté ; définir clairement la politique de bascule sans réinterprétation |

« Programmation connue de son auteur » et « substitution non révélée au destinataire/tiers » sont compatibles. Si la demande devait interdire au programmeur de connaître sa propre activation, cela contredirait le fonctionnement du pouvoir et nécessiterait un arrêt/arbitrage supplémentaire ; ce sens n'est pas implémenté par hypothèse.

## 11. Plan minimal de 141.I et conditions de STOP

1. **I.A — décisions/contrat** : confirmer les points D, enregistrer la portée et fixer les payloads/projections/politique historique ; aucun effet existant réinterprété.
2. **I.B — authoritative** : génération bornée injectée, valeur persistée et CAS/idempotence ; tests moteur, sécurité et compatibilité avant UI.
3. **I.C — protocole/projections et React** : formes runtime explicites, masquage y compris ACK/reconnexion, type seul pour couverture, récupération d'enveloppe ; ne pas ajouter une cible à COVER.
4. **I.D — validation réelle isolée** : suites ciblée/complète, TS sans émission, réseau puis Chrome desktop/mobile, snapshots fictifs modernes/historiques, cleanup et rapport.

Acceptation : chaque activation recevable produit un seul choix faux committé et une charge normale ; aucun observable d'admission ne dépend d'un secret adverse ; aucune valeur générée avant livraison autorisée ; aucun nouveau tirage après acceptation/restauration ; compatibilité historique explicitement testée ; aucune migration ou activation sur MAIN/TEST.

**STOP avant le volet concerné** si la portée COVER/DISINFORMATION, distribution ou bascule historique reste indécise ; si masquer un champ exige une exception de visibilité non validée ; si une modification de schéma/migration non autorisée est requise ; si une règle autre que le choix de valeur doit être changée ; si l'isolation ou les tests de non-inférence échouent. Ne pas corriger l'Ordre public du Général dans ce lot.

## 12. Vérifications de ce cadrage et isolation

Lectures de code et documents seulement, aucune exécution de tests, serveur ou navigateur. Les résultats précédents 141.F/G restent attribués à leurs étapes ; aucune preuve de correction cible encore inexistante n'est annoncée.

**Seul `docs/security/CONCEPTION-AGENT-DOUBLE-141H.md` est créé.** Aucun accès PostgreSQL partagé, snapshot réel, migration, installation, commande de jeu, redémarrage MAIN/TEST, modification de React/moteur/protocole, scheduler historique ou raccordement multiprocessus. Aucune valeur, secret ou session réelle divulguée.

**STOP après 141.H, validation explicite attendue avant 141.I.**
