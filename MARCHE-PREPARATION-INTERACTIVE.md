# Étape 123 — Préparation locale, sans envoi d'achat

## Audit des identifiants et commandes

`MarketCardView` contient instanceId (exemplaire physique), definitionId (définition), catégorie, prix personnalisé, PM, familles et recette. L'adresse de PURCHASE_MARKET est tier + slotIndex, à relever dans la rangée visible de la vue courante. L'instanceId permet de vérifier que cet emplacement désigne toujours la même carte. Aucun index n'est déduit du nom ou de l'ordre du catalogue.

`ownStacks` contient id (identifiant réel de pile attendu dans prerequisiteStackIds), activeCard.instanceId et les caractéristiques du sommet, consumedCardCount, totalPM et sabotaged. Ces données suffisent pour proposer des piles personnelles sans inventer d'identifiant. L'historique complet des cartes consommées n'est pas projeté ; il n'est pas reconstruit. Les ressources et les recettes sont celles de GameView.

Le dispatcher authoritative transmet PURCHASE_MARKET à purchaseMarketCard avec tier, slotIndex, prerequisiteStackIds et l'option mechanicBypassRequirementIndex. La commande utilise aussi l'identifiant de partie, de joueur et la version dans son enveloppe. **Cet incrément ne construit ni n'envoie cette enveloppe.** La préparation n'est ni une validation de recette ni une réservation du Marché.

## Interactions livrées

- Bouton natif de sélection sur chaque carte visible d'une rangée déverrouillée ; aria-pressed et contour sélectionné. Aucun contrôle sur un emplacement vide.
- Changement de carte (efface les propositions de piles), annulation et répétition de la même sélection (conserve les piles).
- Piles personnelles affichées avec leur sommet, familles, identifiant, PM existants, nombre de cartes sous le sommet et état saboté. Cases à cocher permettant sélection/désélection sans doublon d'identifiant.
- Toutes les piles propres peuvent être proposées ; leur compatibilité n'est pas évaluée dans React. Aucun filtre local de recette, famille ou budget ne prétend les rendre admissibles. Une carte sans prérequis (`recipe === null`) n'a pas besoin de proposition de piles ; une recette indisponible reste explicitement indisponible.
- Récapitulatif de la carte, du prix et des PM reçus, recette et alternatives, et piles proposées. Aucune somme de PM finaux ni déduction de ressources calculée. « Construction non validée », absence d'envoi et confirmation désactivée explicites.
- Préparation possible pendant l'attente de son tour, sans effet de jeu. Sélections bloquées pendant chargement, déconnexion, passage en cours ou absence de projection privée. L'annulation locale reste possible.

## Resynchronisation et durée de vie

`market-draft.ts` ne dépend que des types du protocole ; aucune règle moteur, catalogue, socket ou fonction submitCommand n'est importée. Le brouillon stocke uniquement le contexte partie/manche/phase/joueur, l'adresse exacte et l'instance de la carte, les IDs et empreintes des piles choisies, et une notice.

À chaque rendu sur une nouvelle GameView, la préparation est réconciliée **avant** affichage : carte toujours visible à la même adresse ; piles toujours personnelles, avec même sommet, nombre de cartes consommées, PM et état de sabotage. Les sélections obsolètes sont retirées et une notice informe le joueur. Les caractéristiques et le prix sont lus à nouveau dans la vue actuelle, sans cache local. Une nouvelle manche, phase, partie ou identité joueur réinitialise le brouillon. Le composant est réinitialisé lors d'un changement de partie/joueur et démonté lors d'une nouvelle connexion, sans persistance du brouillon.

Les notices d'invalidation ne remplacent pas une validation serveur. Avant un futur envoi, il faudra encore vérifier la phase, le tour actif, la version courante et les identifiants dans la vue authoritative.

## Mécanicien — blocage explicite

Le moteur exige le rôle MECHANIC, une charge de contournement positive, une WEAPON ou HEAVY_WEAPON avec recette, et un index d'exigence dont la suppression laisse une branche admissible (plus d'une exigence dans cette branche). Le serveur consomme la charge après acceptation. Aucun coût ou effet de ce pouvoir n'est modifié.

La GameView donne le rôle et la recette mais **pas mechanicBypassCharges**. Les réductions des composants sont déjà incluses dans le prix projeté ; leur compteur n'est pas projeté non plus. Aucun choix de contournement ni index n'est donc inventé. Un récapitulatif réservé au Mécanicien indique ce manque et qu'aucun contournement n'est préparé.

Pour l'étape 124, faire valider une projection privée des charges restantes et, si nécessaire, des contraintes de sélection du contournement. Le paramètre existant est un index d'exigence, pas un nouvel identifiant de branche. La représentation des alternatives devra rester cohérente avec cette commande existante.

## Vérifications et limites

20 tests ajoutés couvrent les sélections et annulations locales, IDs exacts, piles, doublons, récapitulatif, alternatives/UNIVERSAL/Jugement Dernier, ressources absentes, carte déplacée/disparue/verrouillée, pile modifiée/disparue, mise à jour de prix, contexte de session, anciennes projections, Mécanicien et absence d'effet de jeu.

Résultats : 57 tests React ciblés réussis ; suite complète à 500 tests réussis dans 31 fichiers, aucun échec ; TypeScript sans émission réussi.

Tests des transitions pures de brouillon et du rendu React ; pas de parcours navigateur ni de certification de clic DOM. Boutons, cases à cocher, fieldset et détails de recette sont des contrôles natifs clavier. Le CSS prolonge les styles responsive existants. Aucun envoi d'achat ou de construction n'est possible depuis ce récapitulatif ; le bouton PASS_MARKET existant est conservé séparément.

Aucun changement du moteur, protocole, serveur, catalogue ou stockage. Aucun accès PostgreSQL, migration, redémarrage ou interaction avec MAIN/TEST ; le catalogue officiel demeure désactivé par défaut.
