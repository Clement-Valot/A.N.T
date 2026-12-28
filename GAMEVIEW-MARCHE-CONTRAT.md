# Étape 121 — Extension additive de GameView

## Audit et visibilité

Le protocole définit GameView, OwnPrivateView, MarketCardView et les messages GAME_VIEW / RESYNC_REQUIRED / COMMAND_RESULT. Le moteur produit ces vues dans projectGameView ; le service et ConnectionHub appellent cette même projection pour la consultation, la reconnexion et les réponses de commande. Le gateway lie l'identité à SessionPrincipal, jamais au corps d'un message joueur.

Les ressources sont stockées dans PlayerState.resources. Les prix visibles restent ceux de marketPurchaseCost : sabotage, planification du Stratège et réduction du Mécanicien demeurent authoritative. Aucun calcul ou effet modifié.

Les recettes sont des prérequis statiques des cartes Marché, définis par CardDefinition/Recipe dans game-data. M2.3 décrit les cartes disponibles, la sélection des prérequis et les règles de construction ; les décisions LOCKED du 27/10 fixent leurs familles, alternatives et ingrédients distincts. Aucun caractère secret des prérequis des cartes déjà visibles n'a été trouvé. La demande de l'étape 121 autorise leur projection pour ces seules cartes. Les réserves, leur ordre et les constructions adverses restent exclus.

## Champs ajoutés

- `own.resources?: { coins: number | null; energy: number | null }` : uniquement pour le destinataire disposant d'une identité privée. Valeurs finies copiées de son état ; valeur absente/non finie = null. Zéro réel reste zéro. Aucun committedEnergy, compteur, charge ou ressource adverse ajouté.
- `MarketCardView.recipe?: MarketRecipeView | null` : renseigné uniquement sur les emplacements visibles des rangées déverrouillées. Absent = ancien client/ancienne projection ou recette inexploitable ; null = aucun prérequis selon CardDefinition ; objet = recette canonique.
- `MarketRecipeView` reprend **par import de type uniquement** le type Recipe existant : branches OU et exigences ACTIVE_CARD, SAME_FAMILY_WEAPONS ou EACH_ARMY_WEAPON. Ajoute `distinctActiveCards: true` et `universalMatches: [AIR, NAVAL, LAND]` pour expliciter la sémantique LOCKED. Aucun import du catalogue à l'exécution dans le protocole.

Jugement Dernier conserve son exigence canonique EACH_ARMY_WEAPON : trois armes distinctes affectables aux trois armées, avec la polyvalence UNIVERSAL. Aucune expansion ou transformation de la recette n'est effectuée par la projection. Le type SAME_FAMILY_WEAPONS garde son count.

La projection reconstruit les objets de recette par liste blanche, sans référence mutable vers le snapshot ni copie de propriétés supplémentaires. Une recette mal formée est omise, jamais transformée en « aucun prérequis ». Les cartes de ownStacks conservent leur forme antérieure, sans recette ajoutée : cet incrément vise uniquement les cartes du Marché.

## Exemple fictif personnel (extrait)

```json
{
  "own": { "resources": { "coins": 4, "energy": 2 } },
  "market": {
    "rows": [{
      "tier": "WEAPON", "locked": false,
      "slots": [{
        "instanceId": "exemple#1", "definitionId": "exemple",
        "name": "Exemple anonymisé", "tier": "WEAPON",
        "families": ["AIR"], "cost": 1, "pm": 2,
        "recipe": {
          "branches": [{"requirements": [{"kind": "ACTIVE_CARD", "tier": "COMPONENT", "family": "AIR"}]}],
          "distinctActiveCards": true, "universalMatches": ["AIR", "NAVAL", "LAND"]
        }
      }]
    }],
    "activePlayerId": "joueur-anonyme"
  }
}
```

## Sans joueur

Il n'existe pas de projection spectateur publique dans le contrat actuel. `service.view(id, joueurInconnu)` retourne undefined ; `projectGameView` refuse un identifiant absent/inconnu avec PLAYER_NOT_IN_GAME. Aucun GameView contenant des soldes n'est retourné. Aucun nouvel accès spectateur ni mécanisme d'authentification ajouté.

Pour un joueur connu sans identité privée (par exemple avant attribution), la forme existante reste :

```json
{ "own": null, "ownStacks": [] }
```

Cet extrait ne constitue pas une nouvelle route spectateur. Les soldes n'apparaissent ni au niveau racine, ni dans players, ni dans market.

## Compatibilité et limites

Champs optionnels, nouveaux objets sans modification des snapshots ou des messages WebSocket. Les fixtures anciennes sans ces champs restent valides. Les recettes et noms historiques sont conservés tels qu'ils existent dans les définitions runtime ; le texte original des recettes du tableur n'y est pas stocké et n'est pas reconstitué.

React reste inchangé : l'interface de l'étape 120 continuera à indiquer recettes/ressources indisponibles jusqu'à son raccordement explicite à ces champs lors d'un incrément ultérieur. Aucun achat ajouté. Aucun changement des règles, du catalogue, du moteur de résolution, du stockage, de l'authentification ou des lanceurs.

Tests isolés : ressources personnelles/adverses, absence de destinataire, recettes simples/alternatives/UNIVERSAL/Jugement Dernier, réserves et rangées verrouillées exclues, coûts personnalisés, données manquantes, copie détachée, snapshots historiques restaurés et confidentialité après resynchronisation. Aucun accès PostgreSQL, aucune partie réelle consultée ou modifiée, aucun redémarrage ; le catalogue officiel demeure désactivé par défaut.

Résultats : 16 nouveaux tests de projection réussis, suite complète à 463 tests réussis dans 29 fichiers, aucun échec ; TypeScript sans émission réussi.

## Extension additive — étape 131 : Mécanicien

Les sections précédentes décrivent l'état livré à l'étape 121. Les incréments suivants ont raccordé l'affichage et l'achat ; l'étape 131 ajoute uniquement la projection privée suivante :

```ts
own.mechanic?: {
  bypassCharges: number | null;
  componentDiscountsRemaining: number | null;
}
```

L'objet n'est présent que dans la propre vue d'un joueur MECHANIC. Une ancienne projection peut l'omettre ; un compteur absent, négatif ou non entier dans l'état est projeté à null, jamais remplacé par zéro. Zéro signifie compteur connu épuisé. Aucun autre état de rôle ou compteur adverse n'est copié. Le client ne modifie pas ces valeurs et continue d'utiliser les prix personnalisés reçus dans market.rows[].slots[].cost.

Les compteurs préexistent dans PlayerState.private.role : aucun nouveau champ persistant, recalcul, migration ou réinitialisation. Le contrat de commande conserve son option existante `mechanicBypassRequirementIndex`. Voir [audit et validation du Mécanicien](MECANICIEN-MARCHE-131.md).
