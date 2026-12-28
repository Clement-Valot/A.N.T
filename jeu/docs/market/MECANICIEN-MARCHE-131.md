# Étape 131 — Pouvoir Marché du Mécanicien dans React

## Audit des sources de vérité

| Élément | Source exacte | Comportement conservé |
|---|---|---|
| Contournement ×1 | `docs/decisions/DECISION-LOG.md`, « 2026-10-03 — M2.8.1 role contracts LOCKED » ; `docs/technical/M2.8.1-role-engine-complete.md`, « Mechanic — Recipe bypass ×1 » | Ignorer une exigence exacte pour WEAPON/HEAVY_WEAPON, autres exigences obligatoires ; pas FORBIDDEN_ARSENAL, pas de suppression de toute une recette |
| Réduction automatique | `docs/technical/M2.8-role-engine.md`, ligne « Mechanic: first two paid Components receive -1 coin automatically » ; `marketPurchaseCost` | Réduction de 1 pièce sur les deux premiers achats de composants dont le coût de base est positif ; prix final toujours calculé par le moteur |
| Charges initiales | `addPlayer`, `packages/game-core/src/index.ts`, champs `mechanicComponentDiscountsRemaining:2` et `mechanicBypassCharges:1` | Deux réductions automatiques, un contournement, persistants sur la partie |
| Validation d'achat | `purchaseMarketCard` | MARKET, tour personnel, rangée ouverte, emplacement non vide et pièces suffisantes ; rôle MECHANIC et charge positive pour le contournement |
| Sélection de l'exigence | `purchaseMarketCard`, test d'une branche avec `requirements.length > 1` | L'index retire une exigence dans une branche admissible ; la recette restante doit être réellement satisfaite avec les piles proposées |
| Coûts et effets | `marketPurchaseCost`, `purchaseMarketCard` | Prix personnalisé dû, aucun coût d'énergie supplémentaire pour ce pouvoir ; une charge débitée seulement après achat accepté |
| Piles et PM | `recipeSatisfied`, `purchaseMarketCard` | Sommets actifs distincts, consommation/fusion normales, PM conservés et PM de la carte ajoutés ; bonus d'alignement inchangé |
| Commande | `ClientCommand` et `commandEnvelopeSchema` | `PURCHASE_MARKET {tier,slotIndex,prerequisiteStackIds,mechanicBypassRequirementIndex?}` ; index entier non négatif, zéro autorisé |
| Restauration | `PlayerState.private.role`, snapshots GameState | Les compteurs sont déjà sérialisés et conservés entre manches ; aucun champ persistant ajouté |

La mention de contournement différé dans M2.8 est historique et est explicitement complétée par M2.8.1 ; elle ne constitue pas une contradiction restante. Aucun arbitrage de règle nouveau n'a été introduit.

Le moteur gère déjà le pouvoir pour un GameState valide. La seule modification de `game-core` porte sur `projectGameView`, pas sur les règles ou validations. Les refus existants restent : INVALID_PHASE, NOT_MARKET_TURN, MARKET_ROW_LOCKED, EMPTY_MARKET_SLOT, INSUFFICIENT_COINS, ROLE_NOT_ALLOWED, NO_CHARGES, MECHANIC_BYPASS_TIER_NOT_ALLOWED, NO_RECIPE_TO_BYPASS et INVALID_RECIPE_WITH_BYPASS, ainsi que les validations de piles existantes.

## Projection et compatibilité

Ajout optionnel `GameView.own.mechanic` :

```ts
{ bypassCharges: number | null; componentDiscountsRemaining: number | null }
```

Projection exclusivement au destinataire possédant MECHANIC. Les autres joueurs ne reçoivent ni cet objet dans leur propre vue ni les compteurs du Mécanicien dans la liste publique. Aucun GameState complet ou objet private.role transmis.

- Objet absent dans une ancienne vue : « Projection du pouvoir indisponible » et compteurs inconnus.
- Compteur manquant, non entier ou négatif dans l'état : null dans la nouvelle projection ; aucun défaut à zéro.
- Compteur connu à zéro : épuisement affiché explicitement, contournement désactivé.
- Compteur connu positif : choix proposé si la carte présente une branche structurellement admissible.

Les anciennes vues restent compatibles. Les états existants ne sont ni réparés ni migrés : des charges inconnues empêchent le client de proposer ce pouvoir. La projection ne change jamais les compteurs. Les snapshots valides et les projections individuelles restaurent les valeurs après reconnexion.

## Parcours React

Le panneau Marché affiche les deux compteurs personnels. Le prix reçu reste la seule valeur de coût affichée ; aucune réduction n'est recalculée dans React.

Après sélection d'une carte, le Mécanicien choisit explicitement « Achat normal » ou « Contournement Mécanicien ». Le mode normal reste le défaut et n'ajoute aucun champ de pouvoir à la commande. Le mode Mécanicien affiche l'exigence à ignorer, les branches concernées et le récapitulatif : une charge après acceptation, prix transmis dû, exigences restantes obligatoires, consommation des piles proposées et conservation des PM.

Le contrat ne comporte **pas d'identifiant de branche** : le choix est une position d'exigence, appliquée par le moteur à une branche qui satisfait ensuite les autres conditions. L'interface indique toutes les branches admissibles concernées par cette position et ne prétend pas imposer une branche au serveur. Les alternatives restent des alternatives, jamais combinées côté client.

Les positions proposées sont déduites uniquement de la structure de la recette projetée ; aucun appariement local d'ingrédients, calcul de faisabilité ou de prix. Une branche à une seule exigence, y compris une exigence groupée, ne peut pas être entièrement supprimée. Une carte ou recette indisponible et les catégories exclues n'offrent pas le mode.

Un changement de carte, manche ou contexte réinitialise le brouillon ; une charge devenue indisponible retire le choix avec une notice avant toute nouvelle confirmation. Le contrôle de phase/tour, la garde commune, le blocage des doubles clics, submitCommand et la version courante restent réutilisés.

Le mécanisme CommandRecovery est inchangé : l'enveloppe originale contient aussi l'index éventuel. Une mise à jour de charge avant réception de l'ACK ne provoque ni une commande normalisée ni un nouvel ID. La récupération explicite transmet les mêmes octets, sans retry automatique. Les refus du pouvoir ont désormais des messages français explicites.

## Fichiers concernés

| Fichier | Modification |
|---|---|
| `packages/protocol/src/index.ts` | Champ privé optionnel additif ; commande existante inchangée |
| `packages/game-core/src/index.ts` | Projection des deux compteurs, uniquement au Mécanicien |
| `apps/client/src/mechanic.ts` | Choix structurels et disponibilité à partir de la projection |
| `apps/client/src/MechanicMarket.tsx` | Compteurs et choix explicite de mode/exigence |
| `apps/client/src/MarketPanel.tsx` | Intégration au panneau existant et au brouillon |
| `apps/client/src/MarketPreparation.tsx` | Sélecteur et récapitulatif avant confirmation |
| `apps/client/src/MarketRecipe.tsx` | Réutilisation du formateur d'ingrédients existant |
| `apps/client/src/market-draft.ts` | Index optionnel, réconciliation et réinitialisation |
| `apps/client/src/market-command.ts` | Ajout conditionnel de l'index existant, messages de refus |
| `apps/client/src/styles.css` | Styles limités aux nouveaux contrôles, palette existante |
| `apps/client/src/mechanic.test.tsx` | 24 nouveaux tests privés/UI/intégration |
| `apps/client/src/market-draft.test.tsx` | Mise à jour du cas historique sans projection de charges |
| `apps/server/src/isolated-server.ts` | Source RNG optionnelle dans l'entropie de test ; défauts inchangés |
| `tests/browser/mechanic-server.mjs` | Fixture officielle mémoire déterministe, strictement test |
| `tests/browser/mechanic.browser.mjs` | Parcours Chrome réel desktop/mobile |
| `docs/market/GAMEVIEW-MARCHE-CONTRAT.md` | Documentation additive des compteurs privés |
| Présent document | Audit, tests, captures et limites |

Ni main.tsx ni CommandRecovery n'ont été modifiés. Aucun changement de catalogue, de schéma persistant ou de règles moteur.

## Tests unitaires et intégration

24 nouveaux cas couvrent : compteurs initiaux et confidentialité, charge zéro/null/absente/invalide, anciennes vues, modes normal et contournement, index zéro et index invalide, catégories exclues, recette entière non contournable, rôle/phase/tour, changements de manche/carte/charge, double confirmation, refus authoritative sans mutation ni enregistrement de commandId, prix et énergie, PM et fusion, charge unique, ACK ignoré/reprise identique, sérialisation/restauration et reconnexion.

La fixture technique de ces tests reste une fixture historique locale : aucun de ses noms ou définitions n'a été ajouté au catalogue officiel. Les tests de construction normale et Marché historique existants sont conservés et passent dans la suite complète.

## Parcours navigateur réellement exécutés

Playwright 1.64.1, Chrome local, desktop 1440 × 900 et viewport mobile 390 × 844. Les deux parcours Marché standard de l'étape 130 sont relancés, avec deux parcours Mécanicien supplémentaires, soit quatre projets/scénarios réussis.

La fixture dédiée importe le **même createIsolatedServer**, InMemoryGameRepository et catalogue officiel. Son unique contrôle supplémentaire est l'entropie de test : RNG d'identités autorisé par la factory existante et graine de mélange choisie pour exposer une recette adéquate. Elle ne fabrique ni rôle, ressource, pile, commande acceptée ou résultat dans React. Les neuf identités, missions et cartes proviennent du moteur.

Les bots jouent légalement deux manches : le Mécanicien achète un composant UNIVERSAL en manche 1 et passe en manche 2 ; tous les autres joueurs passent le Marché, programment EXERCISE et passent leurs accusations/interventions. Les ingrédients sont donc réellement acquis et les 117 exemplaires restent gérés par le stock officiel, sans réordonnancement après création.

Le véritable React du Mécanicien est connecté en manche 3 :

1. Compteurs reçus : un contournement et une réduction de composant restants.
2. Achat normal d'un second composant : mode normal coché, contournement indisponible pour cette catégorie ; réduction automatique consommée, charge de contournement conservée.
3. Programmation EXERCISE, passage d'accusation et préparation suivante depuis React, autres joueurs pilotés par WebSocket ; arrivée en manche 4.
4. Sélection d'une arme lourde officielle avec une branche à deux composants. Choix explicite du mode et de l'index zéro.
5. Proposition sans ingrédient : refus réel INVALID_RECIPE_WITH_BYPASS ; charge toujours à un.
6. Sélection d'une seule pile de composant, confirmation et acceptation réelle du serveur. La branche restante exige ce composant ; le pouvoir permet de ne pas fournir le second.
7. Perte volontaire du seul ACK au proxy WebSocket Playwright, puis déconnexion. Aucun résultat inventé ou substitué.
8. Resynchronisation depuis React : projection montrant déjà zéro charge. Reprise explicite avec l'enveloppe et l'index strictement identiques ; duplicate:true, aucun nouveau débit ni consommation.
9. Vérification des pièces, énergie inchangée, PM cumulés, une seule pile consommée et l'autre conservée. Sélection d'une nouvelle carte : pouvoir désactivé avec charge épuisée.

## Captures et limites

16 captures dans `artifacts/step131/desktop` et `artifacts/step131/mobile` : achat normal, choix du mode, refus, ingrédient, reconnexion et charge épuisée ; choix du mode et ingrédient ont aussi une capture de viewport.

- [Mode Mécanicien desktop](../../artifacts/step131/desktop/02-mode-mecanicien-viewport.png)
- [Ingrédient mobile](../../artifacts/step131/mobile/04-ingredient-viewport.png)
- [Refus mobile](../../artifacts/step131/mobile/03-refus.png)
- [Reconnexion mobile](../../artifacts/step131/mobile/05-reconnexion.png)

Les captures représentatives ont été examinées : contrôles lisibles, explication de la position et des branches visible, identifiants longs renvoyés à la ligne. Pas de débordement horizontal observé à 390 pixels. La présentation reste celle du design existant ; le téléphone physique, l'accessibilité exhaustive et toutes les variantes de cartes ne sont pas certifiés par ces seuls scénarios.

Le contrat ne sélectionne pas une branche précise : cette limite est explicitée dans l'interface. Les recettes officielles d'armes actuellement à une exigence ne permettent pas de retirer celle-ci en entier ; le test navigateur utilise donc une arme lourde à plusieurs exigences. Aucun changement de règle pour rendre une carte artificiellement éligible.

Les anciennes vues sans compteurs ne permettent que l'achat normal. Une charge inconnue n'est ni reconstituée ni réinitialisée. Les limites préexistantes de récupération restent inchangées : refus non mémorisés comme acceptations et enveloppe perdue après rechargement complet de page.

## Vérifications et sécurité

Commandes exécutées :

```powershell
pnpm.cmd exec vitest run apps/client/src/mechanic.test.tsx apps/client/src/market-draft.test.tsx apps/client/src/market-command.test.tsx --maxWorkers 2
pnpm.cmd exec playwright test mechanic.browser.mjs --project desktop
pnpm.cmd exec playwright test
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
```

Résultats finaux : **627 tests Vitest réussis dans 40 fichiers, aucun échec ; 4 tests Playwright réussis ; TypeScript sans émission réussi**. Les deux nouveaux fichiers `.mjs` ont également passé node --check. Aucune dépendance supplémentaire installée.

Les contrôles de ports précèdent chaque lancement ; les seuls listeners du banc sont 3102 et 5174, sans fallback. Les variables PostgreSQL héritées sont retirées des seuls processus enfants ; le dépôt est mémoire, sans accès aux sauvegardes MAIN/TEST ou PostgreSQL partagé. Les contextes Chrome distincts, bots et listeners sont fermés, les fichiers de sessions et caches possédés supprimés et leur disparition vérifiée dans les tests. Les captures sont conservées comme livrables.

Contrôle réseau final : aucune écoute 3102/5174 ; MAIN 3000/PID 7336, TEST 3001/PID 5860 et client 5173/PID 18360 toujours en écoute, inchangés. Aucune migration ni intervention sur une partie existante. Le catalogue officiel reste désactivé par défaut.

Arrêt pour validation avant l'étape 132.
