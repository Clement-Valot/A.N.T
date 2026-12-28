# Étape 122 — Ressources privées et recettes reçues

## Audit et raccordement

`MarketPanel` reçoit déjà GameView depuis main.tsx, après synchronisation par gameVersion et identité de session. Aucun changement de main.tsx n'est nécessaire : les champs optionnels de l'étape 121 sont désormais lus dans le panneau. Les contrats, le moteur et le serveur restent inchangés.

Les ressources proviennent exclusivement de `view.own?.resources`. Pièces et énergie sont affichées séparément. Une valeur numérique finie égale à zéro est connue ; null, undefined ou une valeur non finie affiche « Solde indisponible ». Une projection sans own, sans ressources et une projection dont un seul solde manque sont prises en charge sans estimation ni lecture de players.

Le nouveau composant `MarketRecipe` utilise uniquement `MarketCardView.recipe` :

- null : « Aucun prérequis » ; undefined ou branches manquantes : « Données de recette indisponibles ».
- ACTIVE_CARD : catégorie et famille requises, ou famille au choix si aucune contrainte de famille n'est fournie.
- SAME_FAMILY_WEAPONS : nombre reçu d'armes de même famille.
- EACH_ARMY_WEAPON : trois armes distinctes affectées à AIR, NAVAL et LAND. Ce rendu dépend du type reçu, jamais du nom Jugement Dernier.
- Branches séparées par OU ; aucune fusion ni recherche d'une branche satisfaisable.
- Contraintes distinctes et familles compatibles UNIVERSAL lues dans les métadonnées reçues ; aucun bonus ou effet de carte inventé.

## Ergonomie

La recette renseignée est dans un `<details>` fermé par défaut, dont le `<summary>` est utilisable au clavier. Une recette absente ou sans prérequis possède son état textuel direct. Les styles prolongent la grille responsive existante, conservent les noms, catégories, familles, prix personnalisés et PM, et permettent le retour à la ligne des ingrédients.

Chargement, désynchronisation, rangées verrouillées et emplacements vides restent distincts. Aucun bouton d'achat, sélection de pile ou commande de construction ajouté ; le passage de tour existant est conservé. Les nouveaux composants ne gardent aucun cache de soldes ou de recettes et suivent la GameView acceptée après resynchronisation.

## Vérifications et limites

17 tests ajoutés : soldes, zéro, inconnus, absence de own/resources, confidentialité, null/undefined, recette simple, alternatives, UNIVERSAL, Jugement Dernier et emplacements explicites, cartes distinctes, verrouillage, vide, données partielles et resynchronisation. Les tests historiques de passage et d'affichage restent conservés, y compris les anciennes projections sans nouveaux champs.

Résultats : 51 tests React ciblés réussis ; suite complète à 480 tests réussis dans 30 fichiers, aucun échec ; TypeScript sans émission réussi.

Validation par rendu React automatisé ; aucun navigateur ou appareil mobile n'est utilisé pour une certification visuelle ou un test du comportement natif de details. Aucun texte historique absent du runtime n'est reconstruit. Il n'existe pas de calcul local de budget, d'éligibilité ou de recette satisfaisable.

Aucune modification du protocole, du moteur, du serveur, du catalogue ou des données persistées. Aucun accès PostgreSQL, migration, redémarrage ou interaction avec MAIN/TEST. Le mode officiel n'est pas activé par défaut.
