# Catalogue Marché — décisions closes et contrôles d’intégration

Consolidation du 27/10/2026 (étape 112). Source historique : A.N.T. (1).xlsx, onglet Liste des cartes. Les [cinq décisions LOCKED](../decisions/DECISION-LOG.md) prévalent sur les interprétations de l’étape 110. Aucun arbitrage de recette listé ci-dessous n’est encore ouvert. Aucune intégration au moteur ni modification du XLSX n’est effectuée.

## Bilan inchangé

87 définitions : 27 COMPONENT, 27 WEAPON, 18 HEAVY_WEAPON et 15 FORBIDDEN_ARSENAL. Les 117 exemplaires sont répartis 63/27/18/9. Les 24 définitions N=0 restent documentées mais ne sont pas distribuées ; 63 définitions ont une quantité positive. N est désormais le dimensionnement LOCKED pour neuf joueurs et neuf manches.

## Clôture traçable des réserves historiques

| Réserve de l’étape 110 | Statut au 27/10/2026 | Traduction retenue |
|---|---|---|
| A01 — UNIVERSAL et lien | CLOSE — D1 | Joker admissible pour AIR/NAVAL/LAND, une carte par emplacement, aucun alignement UNIVERSAL seul |
| A02 — Jugement Dernier | CLOSE — D2 | Trois armes distinctes au total ; EACH_ARMY_WEAPON, jokers autorisés sans réutilisation |
| A03 — / et portée des liens | CLOSE — D3/D4 | Une branche complète : arme lourde liée + composant au choix OU deux armes liées à la carte construite |
| A04 — Deux composants | Convention maintenue dans la transcription validée | Deux composants actifs distincts au choix ; aucun qualificatif « lié » ajouté |
| A05 — Les deux liées | CLOSE — D3 | Chaque ingrédient lié à la cible, pas de lien obligatoire entre ingrédients ; R08 corrigée pour les cibles UNIVERSAL |
| A06 — Même armée et jokers | CLOSE — D1 | Trois cartes distinctes affectables à une même armée réelle, avec jokers ; scoring rôles/missions inchangé |

Les textes originaux ne sont jamais réécrits pour masquer leur ancienne ambiguïté : E125 conserve « 3 armes de chaque armée », tandis que la recette consolidée emploie EACH_ARMY_WEAPON. De même, les recettes R08 ne doivent plus imposer une famille commune aux deux ingrédients.

## Dimensionnement historique et anomalies documentaires conservées

### D01 — Dix tours historiques contre neuf manches MVP : choix clos

W7:W10 et N28 correspondent à dix tours (90 achats théoriques à neuf joueurs). Le MVP reste à neuf manches : au plus 81 achats si chacun achète une fois par manche. D5 fixe néanmoins exactement 117 exemplaires, sans réduction à 81 ni redimensionnement automatique. La réserve de cartes n’est pas un nombre de tours. Les emplacements visibles 7/6/0/0, 7/6/3/0 puis 7/6/3/1 sont une autre donnée.

Le premier calcul N7:N10 totalise 180 cartes (90/45/27/18), mais le bloc contraint N21:N24 et l’inventaire individuel donnent 117 (63/27/18/9). Seul ce dernier total est retenu par D5. Ces quantités ne constituent pas à elles seules une certification d’équilibrage.

### D02 — Sous-total F137 incorrect

F137 = SUM(F124:F136), valeur enregistrée 12 ; la somme des lignes de cartes F121:F135 est 15. Les trois premières cartes sont omises. La somme F totale des définitions vaut 195, ce qui concorde avec le bloc de contraintes historique, mais un total formé avec ce sous-total erroné ne donnerait que 192. N137=9 est cohérent avec les lignes N121:N135 et avec N24. Aucun correctif du XLSX n'a été effectué.

### D03 — Ligne de départ et exactitude textuelle

La ligne 33 est un en-tête, pas une carte ; premières données en 35. Plusieurs noms contiennent un espace final (105, 108, 124, 125, 126, 131, 132, 135), et plusieurs valeurs B/H en contiennent aussi. Le nom `Cuirrasé Moderne` (103) est conservé tel quel, sans correction en « Cuirassé ». Les variantes de casse sont conservées. Accepter ou corriger ultérieurement l'affichage exige une décision distincte de la copie source.

### D04 — Aucun effet spécial disponible dans les colonnes de définition

Ni le nom spatial d'une carte, ni le nom d'une technologie ne permet de déduire un effet. Aucun effet n'est transcrit. Le contrat actuel n'a pas de champ d'effet spécial ; si une référence ultérieure en révèle, il faudra auditer leur compatibilité avant toute intégration.

### D05 — Astérisque du champ PM

G33 est intitulé `PM*`. Aucune explication de cet astérisque n'a été retrouvée dans l'onglet autorisé. Les valeurs G sont transcrites sans majoration ni effet implicite ; une éventuelle note située dans un autre onglet n'a pas été recherchée, conformément au périmètre de lecture.


## Contrôles restants avant une intégration autorisée

Ces points sont des contrôles de réalisation ou des observations documentaires, pas une réouverture des cinq décisions LOCKED.

- Conserver les 87 IDs techniques proposés et leur correspondance aux lignes source ; ne pas les régénérer lors d’un renommage d’affichage.
- Valider l’import : 87 définitions, 117 instances uniques, quantités 63/27/18/9, aucune instance provenant des 24 lignes N=0. N fait foi ; F n’est ni une quantité MVP ni un plafond de possession ajouté par hypothèse.
- Tester chaque modèle de recette sur des sommets actifs distincts, les alternatives complètes et les rejets de piles réutilisées.
- R07 : arme AIR + NAVAL + LAND ; substitution d’une famille manquante par UNIVERSAL ; refus de réutiliser un joker pour deux emplacements.
- R08 : accepter une arme lourde AIR et une arme NAVAL pour Charge Cobalt/Arsenal Chimérique, car chacune est liée séparément à la cible UNIVERSAL ; conserver l’exigence de deux piles distinctes.
- R04 : ne pas confondre une exigence explicitement UNIVERSAL avec un simple lien à une cible UNIVERSAL.
- R09 : tester les hybrides et les jokers selon la décision 1, sans modifier les règles de scoring Mécanicien/missions.
- Vérifier séparément l’alignement : UNIVERSAL seul n’accorde aucun bonus ; les familles réelles d’un hybride restent pertinentes.
- Conserver les noms, espaces, coûts, PM et recettes source exacts ; les quantités/provenances restent hors CardDefinition. Aucun effet spécial déduit d’un nom.
- Définir la préparation et l’ordre/mélange des paquets selon les règles validées : ne pas assimiler l’ordre des lignes Excel à une pioche réglementaire.
- Traiter la conservation du catalogue lors de sérialisation/restauration et la confidentialité des projections lors de l’intégration.
- Aucune injection automatique du catalogue dans les parties existantes ; aucune carte technique de test n’est promue en carte officielle.

Canon Orbital (129, N=1) et Satellite Exterminateur (132, N=0) restent conservés avec la famille UNIVERSAL ; leur nom ne crée pas une armée spatiale. Le remplacement « composant aléatoire » → « composant au choix » aux lignes 90–92 reste appliqué.
