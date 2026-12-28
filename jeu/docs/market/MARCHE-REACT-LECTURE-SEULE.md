# Étape 120 — Présentation React sans achat

## Audit préalable

Le client réel est `apps/client` ; aucun dossier `apps/web` n'existe dans ce dépôt. Les composants reçoivent la GameView synchronisée par `gameVersion` et l'identité de session. `MarketPanel` est affiché uniquement pendant MARKET. Son bouton PASS_MARKET et ses protections sont conservés ; aucun bouton d'achat ou de construction n'est ajouté.

| Donnée | Contrat actuel | Traitement |
|---|---|---|
| Nom, catégorie, familles | MarketCardView | Affichage direct sans import de game-data ni recherche par nom/ID. |
| Prix personnalisé, PM | MarketCardView.cost / pm | Affichage direct ; aucune estimation locale. Donnée numérique absente/non finie : état indisponible, pas zéro. |
| Visibilité | MarketRowView.locked / slots | Seules les cartes des rangées déverrouillées sont rendues. Aucun accès à une réserve ; carte injectée dans une rangée verrouillée ignorée. |
| Tour actif | MarketView.activePlayerId | Identification du joueur et attente existantes conservées. |
| Recettes et alternatives | **Absentes de MarketCardView et OwnStackView.activeCard** | Mention « Données de recette indisponibles ». Ni recette simple, ni alternatives, ni recette de Jugement Dernier reconstruites à partir du catalogue. |
| Pièces et énergie personnelles | **Absentes de OwnPrivateView** | Deux soldes explicitement indisponibles. Aucun solde adverse lu ni hypothèse de revenu/capacité. |
| Carte active et PM d'une pile | OwnStackView | Contrat existant inchangé ; aucun sélecteur d'ingrédients ni validation locale développé. |

La projection moteur `toCard` confirme l'absence de recette ; `own` n'inclut pas les ressources. Aucun contrat serveur/protocole ni moteur n'est modifié.

## Présentation livrée

Noms historiques exacts, catégories, familles multiples, prix personnalisés et PM, badge « Visible · lecture seule », section de recette indisponible, soldes personnels indisponibles, rangées verrouillées et emplacements vides. Un rappel textuel des règles LOCKED indique les cartes actives distinctes et la polyvalence UNIVERSAL, sans calculer de recette ni affirmer qu'une construction est possible.

Le composant accepte un état de chargement/synchronisation issu du client : notice de chargement, ou dernière vue signalée comme potentiellement périmée hors connexion. PASS_MARKET est désactivé dans ces états. Une absence de MarketView se distingue d'un Marché reçu mais vide. Les styles prolongent la grille responsive, les couleurs et les bordures existantes.

## Besoins de contrat — à valider, non implémentés

Avant un affichage complet : transmettre une recette structurée pour chaque carte visible, avec branches alternatives et ingrédients/familles, et distinguer explicitement « aucun prérequis » de « recette non disponible ». La définition de Jugement Dernier doit venir de cette projection, jamais d'un cas spécial par nom.

Transmettre uniquement dans la projection privée du destinataire les soldes authoritative de pièces et d'énergie. La représentation exacte et la compatibilité avec les clients existants doivent être validées avant toute modification de protocole ou de projection. Aucun catalogue complet, ordre de réserve ou solde adverse ne doit être exposé.

Les tests positifs d'affichage de recettes simples/alternatives et des soldes réels sont donc **bloqués par le contrat actuel**. Les tests de cette étape vérifient leur indisponibilité explicite et l'absence d'inférence pour des noms connus, dont UNIVERSAL et Jugement Dernier. Ils ne prétendent pas tester une fonctionnalité absente.

## Vérifications et limites

Tests React par rendu serveur, gardes de passage et synchronisation existantes ; pas de navigateur ni mesure visuelle sur un appareil mobile. Les cartes techniques historiques restent compatibles. Des champs supplémentaires injectés contenant réserves, identités, ressources adverses ou définitions ne sont jamais affichés.

Les achats, choix d'ingrédients, validation locale et calculs de ressources restent hors périmètre. Aucune modification de production côté serveur, aucune connexion PostgreSQL, aucune partie réelle consultée ou modifiée, aucun redémarrage et aucune activation du catalogue officiel.
