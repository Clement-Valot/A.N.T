# Étape 138 — Arbitrages des règles ouvertes

## 1. Statut et synthèse

**Document de proposition, aucune nouvelle décision LOCKED. Aucun code, test ou configuration modifié.** Les recommandations ci-dessous ne remplacent pas la décision de l'utilisateur.

Deux choix distincts sont à prendre :

1. Introduire ou non un délai pour MISSION_DRAFT et définir le traitement d'une sélection manquante. Le code ne prévoit aujourd'hui ni durée ni fallback.
2. Définir la durée réglementaire du sabotage d'une carte invendue. Le code conserve aujourd'hui le marqueur entre les manches jusqu'à son achat, mais cette conservation ne constitue pas une règle de durée validée.

Recommandations **à valider** : pour les missions, tirage uniforme d'une paire admissible parmi l'offre privée déjà attribuée ; pour la carte sabotée, maintien jusqu'au premier achat valide pendant la partie. Les alternatives, conséquences et exceptions sont détaillées ci-dessous. Aucune durée de MISSION_DRAFT n'est proposée comme acquise.

## 2. Sources et priorité

Ordre de référence : décisions LOCKED postérieures applicables ; contrats validés non supplantés ; documentation historique ; code/tests comme preuves de fonctionnement. Un comportement logiciel ou un test de non-régression ne crée pas une règle produit.

Sources effectivement examinées :

- [Audit 137](AUDIT-CLOTURE-MARCHE-MVP-137.md), notamment E03/E04 et les limites de propriété/scheduler.
- [Journal des décisions](../decisions/DECISION-LOG.md) : architecture M1/M3, règles missions, P1–P6 de 135.C, portée mémoire B.1, conservation des invendus du 27/10 et historique privé 136.A.
- [M2.2](../technical/M2.2-mission-draft-preparation.md), [M2.3](../technical/M2.3-market-craft.md), [M2.4](../technical/M2.4-military-programming.md), [M2.8](../technical/M2.8-role-engine.md), [M3.4](../technical/M3.4-persistence-concurrency.md), [M3.5](../technical/M3.5-presence-timeouts-recovery.md), [M3.7](../technical/M3.7-server-lock.md).
- [Correction 134](CORRECTION-SABOTAGES-134.md), [arbitrage 135.B](ARBITRAGE-TIMEOUTS-135B.md), [historique privé 136.A](POUVOIRS-PRIVES-136A.md).
- `packages/game-data/src/index.ts` : 21 missions, dont 3 collectives ; `packages/game-core/src/index.ts` : dealMissionDrafts, selectMissionDraft, beginRound, saboteurMarketCard, marketPurchaseCost, purchaseMarketCard, passMarket, projectGameView.
- `packages/game-core/src/market-power-history.ts`, protocole OwnMarketPowersView ; serveur deadlines/deadline-policy/index/automatic-phases/transport ; interfaces de sélection et de pouvoirs du client.
- Tests correspondants : `packages/game-core/src/index.test.ts`, `apps/server/src/deadlines.test.ts`, `isolated-scheduler.test.ts`, `sabotage133.test.ts`, `sabotage-loss133.repro.test.ts`, `market-powers-private.test.ts` ; tests React des pouvoirs et scénarios navigateur 136.B/B.1.

**Cahier V1 intégral non retrouvé** dans les fichiers du dépôt recherchés, comme en 137. Les reprises de règles dans M2/M3 sont consultables, mais aucune affirmation de relecture de l'original manquant n'est faite. Une source V1 retrouvée devra être confrontée aux décisions postérieures avant validation de ce document.

### Absences de règle et contradictions apparentes

| Sujet | Constat | Conséquence pour l'arbitrage |
|---|---|---|
| MISSION_DRAFT | P1–P6 ne lui ajoutent volontairement aucun délai ou fallback | Les 30 s de PREPARATION ne peuvent pas lui être appliquées par analogie |
| Durées dites « prototype » dans anciens M3.5/135.B | Les cinq autres durées ont ensuite été LOCKED en 135.C | Cela ne fixe toujours aucune durée de draft |
| Invendus conservés | Décision 116 sur les cartes visibles | Ne tranche pas la durée d'un effet de sabotage sur ces cartes |
| Carte sabotée conservée dans le code et testée | Comportement maintenu par 134 ; absence d'expiration explicitement signalée en 136.A | Ni preuve de durée illimitée validée, ni autorisation de la supprimer arbitrairement |
| Saboteur : « deux utilisations » / trois jetons | Deux usages Marché, trois jetons partagés, verrou de manche | Pas contradiction ; aucune option ne modifie ces plafonds |

## 3. A — MISSION_DRAFT : état actuel vérifié

### Attribution et choix

Le moteur attribue les identités secrètes au démarrage. `dealMissionDrafts` mélange le catalogue des 21 missions pour chaque joueur, puis lui attribue une offre privée de trois missions ; l'Officier de renseignement en reçoit quatre. Les offres sont constituées individuellement : le code ne consomme pas un paquet global exclusif qui empêcherait deux joueurs de recevoir la même définition.

`selectMissionDraft` exige : phase MISSION_DRAFT, exactement deux IDs distincts, tous deux présents dans l'offre propre, pas plus d'une mission collective, draft non déjà verrouillé. Il inscrit les deux missions et verrouille la décision. Après le neuvième verrouillage, le moteur passe à ROUND_START ; le service et l'orchestrateur existants déclenchent ensuite beginRound et PREPARATION avec les revenus normaux.

Dans le client, les choix non confirmés sont temporaires. Une sélection uniquement cochée dans React n'est pas une décision authoritative à compléter lors d'un timeout : le serveur ne la possède pas. La commande soumise porte les deux IDs complets.

### Public, privé et absence

L'offre, les missions conservées et leur état sont réservés au propriétaire. La projection publique montre les joueurs, leur présence et la phase, pas les offres adverses ni une liste de leurs missions. Le passage de phase indique seulement que les conditions collectives sont satisfaites.

Une déconnexion ne retire pas le joueur et ne verrouille pas ses missions. La reconnexion restitue l'offre et, si déjà validées, les deux missions conservées et leur verrou. Une décision déjà verrouillée ne peut pas être resoumise. Sans soumission de chaque joueur, la partie reste en MISSION_DRAFT, connecté ou non.

`TimedPhase`, les durées de deadline-policy, expectedDecisions et les points d'expiration ne contiennent pas MISSION_DRAFT. Les tests de progression avec absents choisissent préalablement les missions par les commandes normales. Il n'existe donc aujourd'hui aucun événement authoritative « fin du délai de draft » à traiter.

### Cas limite : aucune paire admissible

Le catalogue contient trois collectives : M_COLLECTIVE_01, M_COLLECTIVE_02 et M_COLLECTIVE_03. Le distributeur prend trois missions d'un mélange sans garantir une mission personnelle. Une offre standard composée exactement de ces trois collectives est donc **structurellement possible** ; aucune paire de deux n'y respecte « au maximum une collective ».

Constat statique, pas incident observé sur une partie réelle ni nouvelle reproduction exécutée. Les tests existants vérifient l'interdiction de deux collectives, mais ne constituent pas une preuve que toute offre possible contient une paire valide.

Le fallback aléatoire ou déterministe proposé ci-dessous ne doit pas masquer ce cas en inventant une mission hors offre, en ignorant l'interdiction ou en tirant en boucle. Garantir une offre initiale admissible ou autoriser une réparation de l'offre requiert une décision complémentaire explicite.

## 4. A — Trois options comparées

Les options A1/A2 supposent d'abord une durée et une portée de fenêtre approuvées. A3 conserve l'absence de décision automatique de missions et ne garantit pas une partie autonome.

| Critère | A1 — Paire admissible aléatoire | A2 — Paire admissible déterministe | A3 — Attente et intervention humaine |
|---|---|---|---|
| Définition précise | Énumérer toutes les paires non ordonnées de deux IDs distincts de l'offre propre avec au plus une collective ; tirer uniformément une paire, puis verrouiller normalement | Même ensemble admissible ; choisir la première paire après tri explicite et stable des IDs de mission puis des paires | Aucun choix automatique ; conserver le draft non verrouillé. Signaler l'attente ; le joueur doit encore soumettre ses missions. Toute opération administrative supplémentaire resterait à définir |
| Équité | Même règle pour tous ; aucun avantage de score garanti. L'Officier conserve ses quatre propositions mais perd l'avantage du choix réfléchi s'il ne répond pas | Égalité de traitement algorithmique, mais certains IDs sont favorisés sans justification d'équilibrage | Préserve le choix de chacun ; impose toutefois aux huit autres l'attente de l'absent |
| Exploitabilité stratégique | Le joueur peut volontairement déléguer son choix, mais ne gagne ni mission hors offre ni recherche optimisée. Ne pas redonner un tirage sur reconnexion ou refus | Le joueur connaît son résultat automatique ; peut attendre stratégiquement et optimiser l'usage de cette connaissance. Aucune priorité « mission facile » n'est supposée | Permet à un absent ou joueur malveillant de bloquer la partie ; intervention organisateur nécessaire |
| Confidentialité | Offre et résultat restent strictement privés ; pas de publication de seed/choix adverses | Même confidentialité ; le résultat est prévisible seulement à qui connaît l'offre | Missions toujours privées. Un opérateur peut constater l'attente sans recevoir les offres ; aucun accès aux secrets à supposer |
| Reconnexion | Avant expiration : choix normal ; après fallback commis : deux missions et verrou restaurés, sans nouveau tirage | Même comportement ; résultat stable après restauration | Offre inchangée, reprise du choix manuel ; pas de nouvelle durée automatique |
| Déterminisme/auditabilité | Le hasard doit être contrôlable en test et son résultat gagnant persisté une seule fois. Une seed seule non persistée ne suffit pas à expliquer une attribution après crash | Reproductible depuis l'offre et la règle de tri versionnée. Changer le tri ne doit jamais recalculer une décision déjà verrouillée | Décisions manuelles existantes déjà versionnées ; éventuelles relances opérateur nécessitent leur propre trace explicite |
| Complexité technique | Moyenne : génération des paires, RNG serveur, deadline, résultat et cause d'attribution auditables, CAS et UI de restitution | Moyenne : mêmes deadlines/CAS/restauration ; pas de RNG mais règle stable de tri supplémentaire | Faible si attente actuelle conservée ; supérieure si ajout de notifications/outil de reprise contrôlée |
| Anciennes parties | Aucun nouveau délai déduit : activation explicite ciblée selon P3, offre conservée, verrous existants intacts | Identique ; ne pas reclasser/rechoisir les missions existantes | Compatible avec le fonctionnement actuel ; aucun déblocage automatique des parties anciennes |
| Ensemble admissible vide | Refus explicite/diagnostic, aucune sélection inventée ; décision de traitement requise | Identique, sans faux « premier élément » | Le joueur lui-même ne peut pas valider ; intervention sur l'offre à arbitrer séparément |

### Recommandation A — A1, sous conditions

**Recommander A1** pour l'objectif d'une partie pouvant progresser malgré un absent. Elle conserve les contraintes connues et ne favorise pas arbitrairement un ordre technique d'IDs comme A2. A3 reste valable pour un mode supervisé, mais ne ferme pas le blocage d'une partie autonome.

Tirer uniformément parmi les paires admissibles, plutôt que sélectionner systématiquement deux personnelles, évite d'ajouter une préférence de catégorie non validée. Ni difficulté, ni récompense, ni identité secrète ne doivent devenir un critère d'optimisation implicite du fallback.

Cette recommandation n'est pas une validation de l'équilibrage : le choix manuel peut être meilleur qu'un choix aléatoire, et les offres elles-mêmes ont des compositions différentes. Une fenêtre assez lisible pour choisir doit être évaluée en UX ; aucune durée en secondes n'est déduite des autres phases.

### Questions exactes A à valider

1. **Quel traitement retenir : A1, A2 ou A3 ?** En A1, confirmez-vous le tirage uniforme parmi les paires admissibles de l'offre propre, sans préférence de difficulté/catégorie et sans mission hors offre ?
2. **Faut-il un délai MISSION_DRAFT ? Si oui, quelle durée exacte en secondes ?** Aucune valeur n'est actuellement validée.
3. **La fenêtre est-elle commune aux neuf joueurs**, ouverte par le commit qui attribue les offres et entre en MISSION_DRAFT, avec expiration des seuls drafts encore non verrouillés ? C'est la portée recommandée, pas une règle existante.
4. **Le résultat automatique est-il définitivement verrouillé**, visible seulement au propriétaire et restauré après reconnexion, sans possibilité de refaire le tirage ? Recommandation : oui.
5. **Appliquer P2/P5 à cette nouvelle fenêtre ?** Temps continu pendant arrêt, date inchangée à reconnexion, premier CAS gagnant ; une sélection manuelle peut encore gagner après l'heure si le fallback n'a pas commis. Recommandation : conserver ces politiques, sous validation de leur extension au draft.
6. **Comment traiter une offre sans paire admissible ?** Autorisez-vous une contrainte garantissant une offre admissible à la distribution, et quel traitement explicite pour une offre historique déjà impossible ? Aucun nouveau tirage/réparation n'est autorisé par ce document.
7. **Anciennes sauvegardes sans échéance :** confirmez-vous l'absence d'activation implicite, avec prévisualisation et activation opérateur ciblée si une telle opération est développée ultérieurement ?

## 5. B — Sabotage de carte invendue : état actuel vérifié

### Activation, persistance et prix

`saboteurMarketCard` accepte une cible visible dans une rangée débloquée pendant PREPARATION, avant PASS_PREPARATION. Il exige le rôle, un jeton partagé disponible, moins de deux usages Marché et aucun sabotage déjà utilisé cette manche. Il refuse la même carte déjà marquée par ce Saboteur.

L'activation dépense immédiatement un jeton partagé et un usage Marché, verrouille le sabotage pour la manche et stocke :

```text
market.cardSabotages[cardInstanceId] = { sourcePlayerId }
```

Le marqueur ne porte **ni manche d'activation ni échéance**. Depuis 136.A, une activation nouvelle possède aussi une entrée privée d'historique avec ID stable, cible et manche d'activation. Les anciens marqueurs peuvent ne pas posséder cette entrée ; aucune date ne doit être fabriquée dans ce cas.

Le supplément est pris en compte par `marketPurchaseCost` lors de la projection du prix personnel et au moment d'un achat valide. Il est de +1 pour la présence du marqueur, combiné aux autres modificateurs avant le plancher zéro. Il ne débite pas de pièce à chaque manche ou consultation. Un résultat « sabotage déclenché » ne prouve pas que le prix net de l'acheteur a augmenté de 1 si une réduction et le plancher interviennent.

### Achat, refus et invendus

- Achat accepté de cette instance : débit du prix authoritative, construction, suppression du marqueur, réapprovisionnement normal de la place et observation du résultat privé, dans le candidat atomique existant.
- Achat refusé : aucune consommation de marqueur ou nouveau débit de jeton ; le marqueur reste.
- Passage, absence d'achat ou achat d'une autre carte : aucun déclenchement du sabotage de cette carte.
- `enterMarket` conserve les marqueurs depuis 134 ; il ne les efface plus.
- `beginRound` conserve `cardSabotages` et les invendus. Il nettoie les marqueurs joueur périmés/consommés, ce qui ne constitue pas une règle à généraliser aux cartes.
- Après plusieurs manches sans achat : même instance visible, même marqueur et même supplément lors d'un éventuel achat, sans nouvelle charge ni supplément cumulatif par manche. L'entrée d'historique de carte reste non résolue ; elle peut être résolue par un achat ultérieur.
- Carte jamais achetée avant la fin de partie : pas de nouvelle expiration ou clôture de son journal implémentée. La fermeture de partie n'autorise plus d'achat, mais l'entrée peut rester sans résultat documenté. La restitution souhaitée de ce cas doit être décidée.

### Accumulation : bornée, pas infinie

Dans le roster normal, les rôles spéciaux sont uniques ; si le Saboteur est présent, ses deux usages Marché bornent à deux le nombre total de sabotages Marché activés. Au plus deux cartes différentes peuvent donc conserver un marqueur de ce pouvoir, si les deux usages leur sont consacrés. La réserve partagée et le sabotage militaire peuvent réduire le nombre effectivement activable.

Le code n'empile pas plusieurs +1 sur la même instance pour ce Saboteur. Une durée plus longue augmente la persistance de la nuisance et la probabilité qu'elle se déclenche, pas sa valeur par manche. L'effet peut aussi conduire à un passage pour insolvabilité, y compris dans le fallback Marché ; cette conséquence économique ne doit pas être effacée silencieusement.

## 6. B — Trois politiques de durée comparées

Dans les trois options, conservation de la carte invendue, absence de défausse, charges d'activation non remboursées et formule de prix inchangées. Une expiration éventuelle retire seulement l'effet et clôt son résultat selon un contrat à autoriser ; elle ne retire pas la carte et ne la réintègre pas au paquet.

| Critère | B1 — Manche d'activation seulement | B2 — Jusqu'au premier achat valide pendant la partie | B3 — Deux fenêtres Marché consécutives |
|---|---|---|---|
| Définition précise | Actif pour le Marché de la manche d'activation ; si invendu, expiration à la clôture de cette manche, avant la prochaine préparation | Actif tant que la même instance reste invendue ; consommé au premier achat valide, même plusieurs manches plus tard ; aucune prolongation au-delà de la partie | Actif pour le Marché de la manche d'activation et celui de la suivante ; si toujours invendu, expiration à la clôture de la deuxième manche concernée |
| Équilibre du Saboteur | Pouvoir plus fragile : un report d'achat suffit à le neutraliser ; charge déjà dépensée perdue sans effet | Pouvoir plus durable : report ne suffit pas à l'annuler ; forte dissuasion possible, mais toujours deux usages Marché maximum | Compromis : report d'une manche encore pénalisé, attente plus longue peut éviter l'effet ; valeur dépendante du calendrier |
| Lisibilité | Règle courte « cette manche » ; le propriétaire doit voir l'expiration sans révélation adverse | Lien simple entre instance et marqueur, sans compte à rebours ; expliquer que les cartes restent invendues | Demande un indicateur privé de la dernière manche applicable et des cas limites de fin de partie |
| Cohérence avec les invendus | Carte conservée mais état de sabotage retiré : distinction nécessaire | Carte et sabotage suivent la même instance, sans nettoyage intermédiaire ; proche du comportement actuel | Carte toujours conservée, effet temporaire explicitement séparé |
| Accumulation | Limitée aux activations de la manche, au plus une par verrou de sabotage | Deux marqueurs de carte maximum avec les deux usages Marché ; pas de croissance par tour | Jusqu'à deux marqueurs sur deux manches successives ; disparition ensuite si invendus |
| Effet économique | Supplément potentiel limité à un Marché ; les adversaires peuvent différer l'achat | Supplément potentiel au futur achat ; peut influencer plusieurs décisions sans multiplier le débit final | Fenêtre de dissuasion bornée ; parfois évitable par attente ; aucun « +1 par manche » |
| Effet de placement dans la partie | Activation tardive et précoce ont une seule fenêtre utile, mais demande de carte variable | Activation précoce a plus d'occasions de se déclencher ; activation manche 9 ne dispose que d'un Marché | Activation manche 9 ne peut pas recevoir une manche 10 : fenêtre tronquée à la fin de partie |
| Snapshots nouveaux | Date/manche nécessaire pour expiration sûre. Journal moderne peut aider, mais un marqueur ne doit pas dépendre d'une reconstitution fragile | Marqueur actuel suffisant pour le prix et la consommation ; pas de nouvelle donnée de durée nécessaire | Manche d'activation ou dernière manche applicable nécessaire et persistée ; politique stable après restauration |
| Snapshots historiques | Manche du marqueur seule inconnue : aucune expiration déduite depuis la version ou updated_at ; politique de transition à décider | Conservation du comportement existant, sans historique rétrospectif : compatibilité technique la plus simple | Même difficulté que B1, plus le calcul de fenêtre restante ; arbitrage de transition requis |
| Tests à adapter | Conservation à enterMarket préservée ; test actuel d'achat tardif intermanches à remplacer selon nouvelle décision et expiration unique à tester | Test d'achat tardif existant pertinent ; ajouter cas sans achat jusqu'à la fin selon décision de restitution | Vérifier exactement deux Marchés, aucune remise à zéro en reconnexion/restauration, pas de manche 10 |

B3 propose **deux** fenêtres comme option concrète à discuter, pas comme durée historique retrouvée ou validée. Une autre valeur nécessiterait d'être formulée explicitement avant implémentation.

### Recommandation B — B2, sous conditions

**Recommander B2** pour limiter la modification des règles observables et la complexité de restauration : une seule instance, un seul marqueur, une seule consommation, aucun besoin d'inventer une manche d'activation aux anciens marqueurs. Cette politique s'accorde avec les invendus conservés et les tests actuels d'achat ultérieur.

Ce choix serait néanmoins une **nouvelle décision produit**, pas la reconnaissance d'une durée déjà LOCKED. Son coût d'équilibrage doit être accepté : le Saboteur peut durablement dissuader l'achat d'une carte recherchée. L'accumulation est bornée à deux usages Marché ; cela ne prouve pas à soi seul l'équilibre du pouvoir. B1 est plus restrictive et peut rendre le pouvoir facile à contourner ; B3 exige davantage de données et de restitution pour un compromis encore non testé en jeu humain.

La décision sur une carte jamais achetée est distincte de son effet économique : conserver un journal sans résultat documenté ou enregistrer un constat terminal sans effet n'implique pas de rembourser une charge ni d'avoir révélé le sabotage aux autres joueurs.

### Questions exactes B à valider

1. **Quelle politique retenir : B1, B2 ou B3 ?** En B3, confirmez-vous exactement deux fenêtres Marché, manche d'activation incluse ?
2. **Si une expiration est retenue**, confirmez-vous son application à la clôture authoritative de la dernière manche applicable, avant une nouvelle préparation, sans retirer la carte ni toucher au paquet ?
3. **En cas d'expiration sans achat**, confirmez-vous l'absence de remboursement du jeton et de l'usage Marché déjà dépensés, et la restitution privée d'un résultat « sans effet » avec un motif explicite à définir ?
4. **Que montrer si la carte n'a jamais été achetée à GAME_ENDED ?** Conserver l'absence de résultat documenté, ou enregistrer un constat privé terminal « sans effet, carte non achetée » ? Recommandation de restitution : le second, uniquement pour les activations connues, sous autorisation du contrat nécessaire ; rien à reconstruire pour un ancien journal absent.
5. **Pour les anciens marqueurs sans manche connue**, quelle politique de compatibilité autoriser si B1/B3 est choisi ? Les conserver selon l'ancien fonctionnement jusqu'à une activation opérateur explicite, ou autoriser une autre transition précisément bornée ? Aucune date ni nouvelle charge ne doit être déduite silencieusement.
6. Confirmez-vous que **les plafonds, verrous, prix, conservation des invendus et absence de cumul sur la même carte restent inchangés**, quelle que soit la durée retenue ?

## 7. Conséquences techniques estimées après arbitrage

| Choix / décision | Zones potentiellement concernées | Portée estimée / dépendances |
|---|---|---|
| A1 ou A2 avec délai | Type interne de phases/décisions temporisées, politique de durée, échéance persistée, expireDeadline, fallback métier de draft, tests et restitution du verrou | Incrément moyen transversal moteur/serveur ; ne relève pas d'un simple branchement de timer. Contrat exact à examiner avant modification |
| Audit de l'attribution automatique A1 | Résultat commis, cause d'attribution et éventuellement donnée de reproductibilité privée | Ne pas supposer qu'un journal d'audit applicatif complet existe déjà ; 137 a identifié son raccordement manquant. Pas de seed/offre publiée aux adversaires |
| A3 | Éventuel état d'attente/notification et procédure opérateur | Faible si comportement conservé ; ne ferme pas l'autonomie. Aucun pouvoir d'administrateur pour choisir les missions n'existe implicitement |
| Garantie d'offre admissible | dealMissionDrafts et tests de distribution ; procédure séparée pour offre historique impossible | Changement de distribution à autoriser explicitement ; pas un assouplissement furtif des règles de sélection |
| B1 | Cycle de clôture, métadonnée d'activation/expiration, observateur et contrat privé de résultat | Moyen ; compatibilité des marqueurs historiques à décider avant nettoyage |
| B2 sans nouveau constat terminal | Règle/documentation et couverture du comportement existant | Faible ; aucune nouvelle donnée de durée nécessaire. Ne pas promettre un résultat terminal absent du code |
| B2 avec constat terminal | Point de clôture de partie, historique privé et motif de résultat | Petit incrément distinct à autoriser ; le contrat actuel n'a pas de motif dédié « partie terminée, carte non achetée » |
| B3 | Même cycle et métadonnées que B1, dernière manche applicable et affichage privé | Moyen ; tests de bornes supplémentaires et politique de transition indispensable |

Ces estimations sont relatives, pas des engagements de délai. Les cinq durées déjà LOCKED ne sont pas modifiées. Les décisions P2–P6 et la restriction du scheduler au banc mémoire restent en vigueur tant qu'aucune décision ultérieure ne les remplace.

Le choix d'un fallback MISSION_DRAFT ne résout pas le P0 de propriété multiprocessus PostgreSQL et n'autorise pas le raccordement au lanceur historique. De même, aucun changement de règle de sabotage n'autorise la modification d'une sauvegarde réelle. Une extension interne JSONB ou de contrat resterait à expliciter avant implémentation, même sans migration SQL.

## 8. Critères de tests après arbitrage

### Missions

- Offres standard de trois et Officier de quatre ; deux missions distinctes dans l'offre, au maximum une collective ; aucun changement des récompenses ou règles de progression.
- Ensemble des paires admissibles correctement construit pour chaque composition ; offre sans paire admissible traitée selon la décision explicite, sans boucle de tirage ni mission inventée.
- En A1 : RNG contrôlée, même contexte et même graine de test donnant le même choix ; contrôle de la méthode uniforme, sans prétendre prouver une équité statistique par un seul tirage. En A2 : ordre canonique et résultat stable.
- Délai exact validé : départ, refus prématuré, fenêtre commune ou individuelle selon décision, aucune remise à zéro par reconnexion/présence.
- Joueur déjà verrouillé non rejoué ; choix local non soumis ignoré par le serveur ; fallback des seuls joueurs attendus ; dernier verrouillage et entrée PREPARATION atomiques, revenus une seule fois.
- Course choix manuel/expiration, expirations répétées, reconnexion et restauration, erreur sans sauvegarde partielle ; aucune double attribution.
- Offre, décision et informations d'audit privées uniquement au propriétaire ; aucun résultat/seed adverse dans les GameViews, y compris après reconnexion.
- Snapshots historiques sans échéance non activés sur lecture ; activation administrative éventuelle testée séparément et exclusivement sur états fictifs.
- Parcours réseau puis Chrome avec absent au draft, affichage des deux missions verrouillées et restauration après reconnexion ; ne plus se limiter à des absences après sélection manuelle.

### Sabotage de carte

- Programmation valide, charge unique, verrou partagé et deux usages Marché maximum inchangés ; refus après PASS_PREPARATION sans mutation.
- Préservation à enterMarket, calcul du surcoût, prix plancher et autres modificateurs inchangés ; refus pour insolvabilité sans consommation.
- Achat au dernier moment autorisé ; passage puis achat ultérieur selon la politique retenue ; plusieurs manches invendues ; absence de supplément cumulatif par manche.
- En B1/B3 : expiration exactement à la frontière décidée, avant nouvelle préparation ; aucune expiration prématurée, aucun retour au stock, aucun retrait de carte, aucun remboursement implicite ; événement de résultat unique.
- En B2 : achat tardif toujours soumis au marqueur conservé, puis suppression unique ; aucune nouvelle consommation de jeton. Cas de fin de partie conforme à la décision de restitution.
- Deux cartes ciblées par deux usages distincts ; même carte déjà marquée refusée ; interaction avec sabotage joueur et réduction Stratège/Mécanicien sans fuite de prix adverse.
- Sérialisation/restauration avant et après achat/expiration ; anciens marqueurs sans journal ni manche ; PARTIAL/UNAVAILABLE conservés, aucun passé inventé.
- CAS concurrent, commandId rejoué, reconnexion après commande engagée et résultat authoritative stable ; aucun doublon ni état partiel.
- Projections propriétaire/témoin et Chrome desktop/mobile : état connu et éventuelle expiration lisibles, marqueur adverse et source secrète non divulgués.

## 9. Décisions à transmettre pour ouvrir une implémentation

Une réponse peut être structurée ainsi, sans que les cases soient préremplies par ce document :

```text
MISSION_DRAFT : option A1 / A2 / A3
Durée : ... secondes / aucun délai
Portée et départ du délai : ...
Verrou après fallback et politiques P2/P5 : ...
Offre sans paire admissible, nouvelle et historique : ...
Activation des anciennes sauvegardes : ...

Sabotage de carte : option B1 / B2 / B3
Point exact d'expiration si applicable : ...
Résultat sans achat à expiration / fin de partie : ...
Compatibilité des marqueurs historiques sans manche : ...
Confirmation des autres coûts, charges et plafonds inchangés : ...
```

La validation d'une option seule ne renseigne pas automatiquement les durées, exceptions ou adaptations de contrat encore manquantes. Si une décision reste absente, l'implémentation concernée devra attendre plutôt que choisir silencieusement.

## 10. Vérifications et isolation de cette étape

Lecture du code, des sources disponibles et des assertions existantes uniquement ; aucune exécution de test, connexion réseau de jeu, lecture PostgreSQL ou lancement de serveur nécessaire. Les **734 tests Vitest et TypeScript réussis** sont les résultats de l'audit 137, pas une nouvelle vérification 138 ni une preuve des politiques proposées.

Seul `docs/market/ARBITRAGES-REGLES-138.md` est créé. Aucun changement de code, test, configuration, dépendance ou migration ; aucun accès PostgreSQL partagé, aucune modification de partie existante, aucun redémarrage MAIN/TEST, aucune activation du scheduler historique.

**Arrêt après le document. Aucune décision nouvelle enregistrée comme LOCKED, aucune implémentation engagée. Validation explicite attendue.**
