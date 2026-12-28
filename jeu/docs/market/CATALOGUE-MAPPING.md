# Correspondance du catalogue avec les contrats TypeScript

Correspondance consolidée le 27/10/2026 selon les cinq décisions LOCKED de l’étape 112, liée à [l’inventaire source](CATALOGUE-SOURCE-9P.md). Aucune définition n’est installée, aucun contrat ni validateur n’est modifié.

## Contrats examinés

- [game-data](../../packages/game-data/src/index.ts) : `CardDefinition`, `Recipe`, `RecipeBranch`, `Requirement`.
- [game-core](../../packages/game-core/src/index.ts) : `familyMatches`, `matchRequirement`, `recipeSatisfied`, `installCardCatalog`, `alignmentForceBonus`.
- [décisions](../decisions/DECISION-LOG.md) et [M2.13](../technical/M2.13-game-core-lock.md) : trois armées, alignement, UNIVERSAL sans alignement propre. Les décisions 1 à 5 du 27/10/2026 fixent maintenant le joker UNIVERSAL, Jugement Dernier, les liens vers la carte construite, les alternatives et les quantités MVP. La substitution « composant aléatoire » par « composant au choix » reste celle de l’étape 110 validée.

## Correspondance des champs

| Donnée | Champ proposé | Traitement |
|---|---|---|
| ID technique proposé | id | `ant_<tier>_<nom translittéré>`, unique, sans # ; figer la correspondance avant intégration |
| C | name | Texte exact conservé, espaces compris |
| B | tier | COMPONENT / WEAPON / HEAVY_WEAPON / FORBIDDEN_ARSENAL |
| D | cost | Nombre de pièces de base, avant toute réduction ou surcharge authoritative |
| G | pm | Valeur propre de la carte, pas le total de sa pile |
| H | families | AIR / NAVAL / LAND / UNIVERSAL, liste pour les hybrides |
| E | recipe | Transcriptions structurées ci-dessous selon les décisions LOCKED ; source exacte jamais remplacée |
| N | Hors CardDefinition : quantity9P | Nombre d'instances à créer ultérieurement, seulement si > 0 |
| F | Hors CardDefinition : maximum historique | Métadonnée source distincte de N ; aucun plafond de possession n’en est déduit |
| Ligne et textes originaux | Métadonnées documentaires | Ne pas ajouter implicitement de champs au protocole |

Le modèle n'a ni quantité, ni ligne source, ni effet spécial, ni champ armyId propre à une carte. Ce sont des distinctions de données, pas une autorisation à enrichir le moteur ici. Les coûts personnalisés reçus par React ne remplacent pas les coûts de base de D.

## Sémantique des recettes LOCKED

Chaque branche de `branches` est une alternative OU. Toutes les exigences d’une branche sont requises (ET) ; il faut satisfaire une branche complète, sans mélanger des fragments de branches. Le symbole historique / se transcrit donc par plusieurs branches.

Chaque emplacement utilise une carte physique active distincte : deux exigences ACTIVE_CARD ne peuvent réutiliser la même pile ; SAME_FAMILY_WEAPONS et EACH_ARMY_WEAPON nécessitent respectivement le nombre indiqué et trois piles distinctes. Une carte hybride ou UNIVERSAL ne remplit jamais plusieurs emplacements à la fois.

Une carte UNIVERSAL peut satisfaire AIR, NAVAL ou LAND (D1). Le comportement joker de `familyMatches` est donc cohérent avec la décision, et ne constitue plus une incompatibilité de lien. Cela n’ajoute pas une armée : UNIVERSAL seule ne donne aucun bonus d’alignement. Une exigence explicitement « arme universelle » reste une exigence portant sur la famille UNIVERSAL (R04), pas une exigence « arme au choix ».

R01/R03 développent une branche par famille de la carte construite : pour AIR/NAVAL, un seul prérequis AIR OU NAVAL, avec joker UNIVERSAL. R05 signifie (une arme lourde liée à la carte construite + un composant au choix) OU (deux armes chacune liée à la carte construite). Le composant non qualifié et les deux composants de R03 restent au choix, sans lien ajouté.

**R07 — Jugement Dernier :** exactement trois armes distinctes affectables AIR/NAVAL/LAND, via EACH_ARMY_WEAPON. Une arme UNIVERSAL remplace au plus une famille manquante. L’ancienne lecture à neuf armes est rejetée par D2.

**R08 — Charge Cobalt et Arsenal Chimérique :** chaque ingrédient est lié séparément à la carte construite ; aucune famille commune entre les deux ingrédients n’est exigée (D3). Ces deux cartes produites sont UNIVERSAL. Dans le catalogue normalisé (familles non vides parmi AIR/NAVAL/LAND/UNIVERSAL), chacune des cartes consommées peut donc être liée à cette cible polyvalente. Leur recette devient une branche HEAVY_WEAPON + WEAPON sans restriction de famille supplémentaire. Par exemple, une arme lourde AIR et une arme NAVAL sont admissibles ensemble ; l’ancienne énumération imposant la même famille aux deux est retirée. Ne pas encoder family=UNIVERSAL sur ces ingrédients : cela exigerait à tort des cartes explicitement universelles. Cette simplification ne se généralise pas à une future carte construite non universelle.

**R09 — Lame de Dieu :** SAME_FAMILY_WEAPONS count=3, avec trois cartes distinctes affectables à une même armée AIR/NAVAL/LAND grâce à leurs familles et aux jokers UNIVERSAL (D1). Aucun groupe d’armée UNIVERSAL n’est créé. Cela ne modifie pas les prédicats de scoring des missions ou rôles, hors périmètre de cette consolidation.

Compatibilité vérifiée par lecture des contrats et du validateur actuels ; aucune importation ni certification d’un paquet exécuté n’est revendiquée ici.

## Modèles de transcription

| Modèle | Source exacte | Transcription consolidée |
|---|---|---|
| R00 | `"Aucun"` | Recipe omise ; aucun prérequis. |
| R01 | `"1 composant lié"` | Une branche ACTIVE_CARD COMPONENT par famille de la carte construite ; joker UNIVERSAL (D1). |
| R02 | `"1 composant aléatoire"` | Une ACTIVE_CARD COMPONENT au choix, sans famille ; remplacement validé de « aléatoire ». |
| R03 | `"1 Arme liée OU 2 composants"` | Une WEAPON liée OU deux COMPONENT au choix, distincts ; aucune combinaison partielle entre branches. |
| R04 | `"1 Arme universelle + 1 composant universel"` | Une WEAPON de famille UNIVERSAL ET un COMPONENT de famille UNIVERSAL, deux cartes distinctes. |
| R05 | `"1 arme lourde liée + 1 composant / 2 armes liées"` | LOCKED D3/D4 : (HEAVY_WEAPON liée à la carte construite ET COMPONENT au choix) OU deux WEAPON chacune liée à la carte construite. |
| R06 | `"1 arme lourde + 1 arme"` | HEAVY_WEAPON ET WEAPON, sans famille imposée. |
| R07 | `"3 armes de chaque armée"` | LOCKED D1/D2 : EACH_ARMY_WEAPON, trois armes distinctes au total, une affectation AIR/NAVAL/LAND avec jokers. |
| R08 | `"1 arme lourde + 1 arme ; les deux liées"` | LOCKED D1/D3 : HEAVY_WEAPON ET WEAPON, chacune liée séparément à la cible UNIVERSAL ; aucun lien mutuel. |
| R09 | `"3 armes d'une même armée"` | SAME_FAMILY_WEAPONS count=3 ; familles AIR/NAVAL/LAND et jokers UNIVERSAL, cartes distinctes (D1). |
| R10 | `"1 composant + 2 armes"` | COMPONENT ET WEAPON ET WEAPON, trois cartes distinctes. |
| R11 | `"3 armes"` | Trois ACTIVE_CARD WEAPON distinctes, sans famille ; définition conservée si N=0. |

## Recettes structurées par définition (87 transcriptions consolidées)

Les JSON ci-dessous transcrivent les recettes selon les décisions LOCKED ; ils restent documentaires, sans fichier de données moteur. Les champs numériques, noms et familles correspondants sont dans l’inventaire, sous le même ID. Les anciens arbitrages sont clos ; la conformité d’une future intégration doit encore être testée.

| Ligne | ID proposé | Modèle | Recipe consolidée | Décision / contrôle |
|---|---|---|---|---|
| 35 | `ant_component_turboreacteur` | R00 | recipe omise | Sans prérequis ; recette omise |
| 36 | `ant_component_aile_composite` | R00 | recipe omise | Sans prérequis ; recette omise |
| 37 | `ant_component_avionique_embarquee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 38 | `ant_component_train_d_atterrissage` | R00 | recipe omise | Sans prérequis ; recette omise |
| 39 | `ant_component_siege_ejectable` | R00 | recipe omise | Sans prérequis ; recette omise |
| 40 | `ant_component_helice_marine` | R00 | recipe omise | Sans prérequis ; recette omise |
| 41 | `ant_component_sonar_tactique` | R00 | recipe omise | Sans prérequis ; recette omise |
| 42 | `ant_component_coque_blindee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 43 | `ant_component_gouvernail_renforce` | R00 | recipe omise | Sans prérequis ; recette omise |
| 44 | `ant_component_pont_d_envol` | R00 | recipe omise | Sans prérequis ; recette omise |
| 45 | `ant_component_chenilles_blindees` | R00 | recipe omise | Sans prérequis ; recette omise |
| 46 | `ant_component_canon_de_char` | R00 | recipe omise | Sans prérequis ; recette omise |
| 47 | `ant_component_suspension_renforcee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 48 | `ant_component_tourelle_motorisee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 49 | `ant_component_blindage_reactif` | R00 | recipe omise | Sans prérequis ; recette omise |
| 50 | `ant_component_radar_longue_portee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 51 | `ant_component_missiles_de_croisiere` | R00 | recipe omise | Sans prérequis ; recette omise |
| 52 | `ant_component_paroi_etanche` | R00 | recipe omise | Sans prérequis ; recette omise |
| 53 | `ant_component_systeme_anti_aerien` | R00 | recipe omise | Sans prérequis ; recette omise |
| 54 | `ant_component_chaine_blindee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 55 | `ant_component_alliage_renforce` | R00 | recipe omise | Sans prérequis ; recette omise |
| 56 | `ant_component_systeme_de_visee` | R00 | recipe omise | Sans prérequis ; recette omise |
| 57 | `ant_component_munitions_guidees` | R00 | recipe omise | Sans prérequis ; recette omise |
| 58 | `ant_component_radar_tactique` | R00 | recipe omise | Sans prérequis ; recette omise |
| 59 | `ant_component_circuit_imprime` | R00 | recipe omise | Sans prérequis ; recette omise |
| 60 | `ant_component_batterie_haute_capacite` | R00 | recipe omise | Sans prérequis ; recette omise |
| 61 | `ant_component_reserve_de_munitions` | R00 | recipe omise | Sans prérequis ; recette omise |
| 66 | `ant_weapon_chasseur_intercepteur` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 67 | `ant_weapon_bombardier_tactique` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 68 | `ant_weapon_helicoptere_d_attaque` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 69 | `ant_weapon_drone_de_combat` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 70 | `ant_weapon_avion_de_guerre_electronique` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 71 | `ant_weapon_fregate_lance_missiles` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 72 | `ant_weapon_sous_marin_d_attaque` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 73 | `ant_weapon_destroyer` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 74 | `ant_weapon_corvette_rapide` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 75 | `ant_weapon_porte_avions_leger` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 76 | `ant_weapon_char_de_combat` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 77 | `ant_weapon_vehicule_blinde` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 78 | `ant_weapon_batterie_d_artillerie` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 79 | `ant_weapon_lance_roquettes_multiple` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 80 | `ant_weapon_escadron_de_drones_terrestres` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 81 | `ant_weapon_missile_anti_navire` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 82 | `ant_weapon_patrouilleur_aerien` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 83 | `ant_weapon_helicoptere_embarque` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 84 | `ant_weapon_canon_lourd` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 85 | `ant_weapon_vehicule_amphibie` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 86 | `ant_weapon_missile_de_croisiere` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 87 | `ant_weapon_missile_tactique` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 88 | `ant_weapon_drone_de_reconnaissance` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 89 | `ant_weapon_systeme_sol_air_mobile` | R01 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]}` | LOCKED D1 : familles alternatives, joker UNIVERSAL |
| 90 | `ant_weapon_drone_autonome` | R02 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | Composant actif au choix (remplacement déjà validé) |
| 91 | `ant_weapon_missile_guide` | R02 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | Composant actif au choix (remplacement déjà validé) |
| 92 | `ant_weapon_systeme_de_guerre_electronique` | R02 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | Composant actif au choix (remplacement déjà validé) |
| 98 | `ant_heavy_bombardier_furtif` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 99 | `ant_heavy_chasseur_dominant` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 100 | `ant_heavy_plateforme_aerienne` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 101 | `ant_heavy_croiseur_lance_missiles` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 102 | `ant_heavy_sous_marin_fantome` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 103 | `ant_heavy_cuirrase_moderne` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 104 | `ant_heavy_char_de_rupture` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 105 | `ant_heavy_canon_de_siege` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 106 | `ant_heavy_forteresse_blindee` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 107 | `ant_heavy_force_expeditionnaire` | R04 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"UNIVERSAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"UNIVERSAL"}]}]}` | Deux prérequis explicitement UNIVERSAL, distincts |
| 108 | `ant_heavy_intercepteur_generalise` | R04 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"UNIVERSAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"UNIVERSAL"}]}]}` | Deux prérequis explicitement UNIVERSAL, distincts |
| 109 | `ant_heavy_systeme_de_defense_integree` | R04 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"UNIVERSAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"UNIVERSAL"}]}]}` | Deux prérequis explicitement UNIVERSAL, distincts |
| 110 | `ant_heavy_hydravion_d_assaut` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 111 | `ant_heavy_escadron_amphibie` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 112 | `ant_heavy_blinde_amphibie` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 113 | `ant_heavy_lance_missiles_littoral` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 114 | `ant_heavy_drone_de_soutien` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 115 | `ant_heavy_char_aeroporte` | R03 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]}` | OU conservé ; lien à la carte construite avec joker (D1) |
| 121 | `ant_forbidden_armageddon` | R05 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]}]}` | LOCKED D1/D3/D4 : une branche complète, liens vers la carte construite |
| 122 | `ant_forbidden_virus_de_guerre` | R05 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]}]}` | LOCKED D1/D3/D4 : une branche complète, liens vers la carte construite |
| 123 | `ant_forbidden_arme_climatique` | R05 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]}]}` | LOCKED D1/D3/D4 : une branche complète, liens vers la carte construite |
| 124 | `ant_forbidden_ogive_nucleaire` | R06 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | Deux cartes actives distinctes, sans famille imposée |
| 125 | `ant_forbidden_jugement_dernier` | R07 | `{"branches":[{"requirements":[{"kind":"EACH_ARMY_WEAPON"}]}]}` | LOCKED D1/D2 : trois armes distinctes au total, affectation AIR/NAVAL/LAND |
| 126 | `ant_forbidden_charge_cobalt` | R08 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | LOCKED D1/D3 : liens indépendants vers la cible UNIVERSAL, aucun lien mutuel requis |
| 127 | `ant_forbidden_lame_de_dieu` | R09 | `{"branches":[{"requirements":[{"kind":"SAME_FAMILY_WEAPONS","count":3}]}]}` | LOCKED D1 : trois armes distinctes affectables à une même armée réelle |
| 128 | `ant_forbidden_charge_exterminatrice` | R10 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | Trois cartes actives distinctes, sans famille imposée |
| 129 | `ant_forbidden_canon_orbital` | R06 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | Deux cartes actives distinctes, sans famille imposée |
| 130 | `ant_forbidden_bombe_thermobarique` | R11 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | Trois armes actives distinctes, sans famille imposée |
| 131 | `ant_forbidden_arsenal_chimerique` | R08 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | LOCKED D1/D3 : liens indépendants vers la cible UNIVERSAL, aucun lien mutuel requis |
| 132 | `ant_forbidden_satellite_exterminateur` | R10 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]}` | Trois cartes actives distinctes, sans famille imposée |
| 133 | `ant_forbidden_reseau_omniscient` | R05 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]}]}` | LOCKED D1/D3/D4 : une branche complète, liens vers la carte construite |
| 134 | `ant_forbidden_nuee_autonome` | R05 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]}]}` | LOCKED D1/D3/D4 : une branche complète, liens vers la carte construite |
| 135 | `ant_forbidden_marteau_celeste` | R05 | `{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]}]}` | LOCKED D1/D3/D4 : une branche complète, liens vers la carte construite |

## Préparation future des paquets (non exécutée)

À l’étape d’intégration autorisée ultérieurement : conserver les 87 définitions ; développer chaque ligne N>0 en N instances uniques du type `<id>#<index>` ; répartir par tier ; laisser les 24 définitions N=0 hors des paquets. Cette opération doit produire 63/27/18/9 instances, total 117, indépendamment de F. L'ordre des paquets/mélange n'est pas fourni par la transcription et reste à définir selon les règles validées.

Les emplacements visibles actuels 7/6/0/0 puis 7/6/3/0 puis 7/6/3/1 ne sont pas des quantités de paquets. Aucune limitation de quantité par joueur n'est déduite de F.
