# Étape 136.A — Contrat privé et historique authoritative des pouvoirs Marché

## Bilan

Option B validée et implémentée : projection privée additive, charges/verrous, programmations personnelles et journal persistant de leurs résultats. **Aucun développement React.**

Sources relues : [audit 136](POUVOIRS-REACT-136.md), journal LOCKED, M2.3 Market/Craft et intégration M2.3.1 documentée dans M2.4, contrats de sabotage du moteur, [133](REPRODUCTION-SABOTAGES-133.md), [134](CORRECTION-SABOTAGES-134.md), GameState/GameView, dispatch authoritative et tests de reconnexion/restauration. Les fichiers autonomes M2.3.1/M2.3.2 et le cahier V1 complet n'ont pas été retrouvés ; leurs contenus ne sont pas supposés. Les règles explicites des demandes 136/136.A et les contrats disponibles sont appliqués sans contradiction identifiée.

## Contrat GameView retenu

Ajout optionnel `own.marketPowers` à `OwnPrivateView`. Il est absent pour les autres rôles et n'apparaît jamais dans `players`.

| Champ | Contenu privé |
|---|---|
| `strategist` | Uniquement STRATEGIST : charges restantes, utilisation de manche, cible runtime actuelle, statut de programmation |
| `saboteur` | Uniquement SABOTEUR : jetons partagés restants, usages Marché consommés, verrou Marché, verrou partagé de sabotage, statut de programmation, marqueurs personnels de carte et de joueur |
| `programming` | Activations connues de la manche courante et activations antérieures encore non résolues ; type, cible, manche, ID stable, statut et résultat connu |
| `history.availability` | AVAILABLE, PARTIAL ou UNAVAILABLE |
| `history.entries` | Activations/résolutions connues uniquement du destinataire, conservées après consommation des marqueurs |

Les compteurs inconnus sont `null`, jamais remplacés par zéro. Les statuts sont NOT_USED, PROGRAMMED, APPLIED, NO_EFFECT ou UNAVAILABLE selon les données réellement connues. Une absence de journal n'est pas assimilée à une absence d'utilisation passée.

Les jetons du Saboteur et ses usages Marché restent distincts : réserve partagée initiale de 3 jetons, plafond existant de 2 usages Marché. Les charges militaires de `own.strategistIntervention` ne sont pas réutilisées pour les trois planifications Marché.

Une cible de carte dans le journal conserve son identifiant physique et son nom observé lors de l'activation ; une cible joueur conserve seulement son identifiant public. Aucun catalogue caché ni réserve n'est projeté.

Les programmations historiques dépourvues de journal peuvent encore exposer leur cible runtime connue via `plannedCardInstanceId`, `activeCardTargets` ou `playerTargets`. Leur résultat historique reste explicitement indisponible ; aucune entrée d'historique n'est fabriquée pour donner un ID à un fait non enregistré.

## Modèle d'historique

Champ interne optionnel par joueur :

```text
players[id].private.marketPowerHistory = {
  schemaVersion: 1,
  complete: boolean,
  entries: [{
    id,
    kind: STRATEGIST_PLAN_MARKET | SABOTEUR_MARKET_CARD | SABOTEUR_MARKET_PLAYER,
    round,
    target: {kind:CARD,cardInstanceId,name} | {kind:PLAYER,targetPlayerId},
    result: null | {id,round,status,reason,coinsSaved?}
  }]
}
```

L'identifiant d'activation combine partie, propriétaire, manche, pouvoir et version de l'activation acceptée. L'identifiant de résultat est celui de l'activation suffixé par `:result`. Ils restent identiques après sérialisation, reconnexion ou rejouement ; aucune horloge ni génération aléatoire n'est nécessaire.

Une activation ajoute une entrée avec `result:null`. La résolution complète cette même entrée une seule fois. Une entrée déjà résolue est conservée telle quelle. Ce modèle ne crée pas une deuxième source de vérité pour les charges, prix, marqueurs ou verrous.

### Points d'observation

| Moment | Enregistrement |
|---|---|
| Activation acceptée des trois commandes | Type, cible visible/personnelle, manche, ID ; après les validations existantes et avec les débits existants |
| Achat par le Stratège de sa cible | APPLIED avec économie personnelle effective, ou NO_EFFECT/PRICE_FLOOR si économie nulle |
| Cible du Stratège achetée par un autre joueur | NO_EFFECT/CARD_BOUGHT_BY_OTHER |
| Stratège achetant une autre carte | NO_EFFECT/OTHER_CARD_BOUGHT |
| Stratège passant son tour | NO_EFFECT/MARKET_PASSED |
| Achat consommant le sabotage de carte/joueur | APPLIED/PURCHASE : le marqueur a participé au traitement normal de cet achat |
| Joueur ciblé passant son tour | NO_EFFECT/TARGET_PASSED ; aucun marqueur consommé artificiellement, aucun remboursement |
| Réinitialisation existante entre manches | Si une programmation enregistrée de planification/joueur reste non résolue et n'est plus applicable à la nouvelle manche, NO_EFFECT/ROUND_CLOSED ; aucune entrée créée pour un ancien snapshot sans journal |
| Carte sabotée invendue | Aucun résultat ni nouvelle expiration : reste non résolue, y compris à la manche suivante |

Les résultats portent la manche réelle de résolution, distincte de la manche d'activation. Une carte sabotée en manche 1 peut ainsi être achetée en manche 2 : même activation, résultat enregistré en manche 2, charge non redébitée.

## Économie inchangée et confidentialité des résultats

`marketPurchaseCost` reste inchangé. Pour l'économie du **Stratège propriétaire acheteur seulement**, le journal lit cette fonction existante avec/sans sa sélection privée afin de constater une économie effective de 0 ou 1. Aucun calcul concurrent du prix n'est ajouté au client et aucun débit n'est recalculé par l'historique.

Pour un sabotage, APPLIED signifie **marqueur consommé par un achat valide**, pas divulgation d'un prix net adverse. Le résultat ne contient ni acheteur du sabotage de carte, ni solde adverse, ni montant net, ni réduction secrète concurrente. Cela évite de révéler la planification d'un autre joueur lorsque les modificateurs se combinent au plancher zéro. `coinsSaved` est projeté exclusivement pour une planification propre du Stratège.

Un test combine une carte technique gratuite, une planification du Stratège et un sabotage : le paiement peut rester nul alors que le sabotage est déclenché. L'historique du Saboteur n'expose pas cette économie personnelle adverse. La formule et les charges restent celles du moteur.

Aucune modification des conditions d'activation, des plafonds, de la fusion/construction, des bonus, du catalogue, de la conservation des invendus ou du nettoyage normal des marqueurs. Aucune durée de sabotage de carte n'est introduite.

## Atomicité et idempotence

Les observateurs sont purs et retournent un état enrichi, sans augmenter la version au-delà des incréments existants. L'activation, son débit et son entrée de journal appartiennent au même candidat CAS. L'achat/passage et son résultat également. Aucun journal externe, écriture après commit ou événement séparé pouvant diverger.

Un refus de validation ne crée aucune entrée. Un CAS perdant ne persiste aucune charge ni journal candidat. Le service existant traite les commandId acceptés avant le contrôle de version : rejouer les commandes originales, même après restauration, ne rejoue ni activation ni achat. Les résultats déjà présents ne sont pas réécrits.

## Compatibilité des sauvegardes

- Nouveau joueur : journal v1 vide et complet ; absence d'usage connue depuis sa création.
- Snapshot historique sans champ : lecture normale, disponibilité UNAVAILABLE, aucune reconstruction depuis un compteur ou un marqueur.
- Nouvelle activation sur un historique absent : journal PARTIAL, contenant seulement cette nouvelle activation et ses futures résolutions ; les utilisations anciennes restent inconnues.
- Résolution d'un marqueur historique sans entrée d'activation : prix/consommation normaux, mais aucune entrée rétrospective inventée.
- Version de journal inconnue : non projetée et non écrasée par l'enregistrement d'une activation ; résultat indisponible plutôt qu'une conversion implicite.
- JSONB existant : champ optionnel dans le snapshot privé, aucune colonne ou migration SQL. Aucun accès à une sauvegarde réelle pour cette vérification.

## Garanties de projection

`projectGameView` conserve sa projection existante et ajoute `marketPowers` uniquement au propriétaire éligible. La projection utilise une **liste blanche** des champs du contrat : pas de spread des enregistrements persistés, version interne ou métadonnée future implicite.

Les marqueurs Saboteur sont filtrés par `sourcePlayerId === viewerId`, mais les identifiants de sources adverses ne sont jamais projetés. L'historique est lu uniquement dans le conteneur privé du destinataire ; les types de pouvoir sont aussi filtrés selon son propre rôle. Les objets retournés sont copiés, sans référence mutable vers le snapshot.

Les tests ajoutent volontairement des métadonnées privées parasites dans une copie de journal et vérifient qu'elles n'apparaissent pas dans GameView. Une fausse donnée `coinsSaved` ajoutée à une entrée de sabotage est également écartée par la liste blanche.

## Tests et résultats

Nouveau fichier : `apps/server/src/market-powers-private.test.ts`, **21 tests** couvrant :

- activation Stratège, charges, verrous, cible et ID stables ;
- achat avec réduction effective, plancher zéro et charge non remboursée ;
- cible achetée par un autre, autre carte achetée, passage ;
- deux formes de sabotage, jetons et usages séparés, préservation à enterMarket, surcoût réel et résultat conservé après consommation ;
- carte invendue conservée puis résolution ultérieure sans nouvel usage ; joueur ciblé passant et nettoyage existant à la manche suivante ;
- interaction de prix sans fuite du prix privé adverse ;
- refus sans mutation ; historique absent et journal partiel sans reconstruction ;
- confidentialité croisée, copies de projection et liste blanche de métadonnées ;
- pour chacune des trois commandes : rejouement de l'activation, achat, reconnexion, sérialisation/restauration et rejeu des enveloppes d'origine sans doublon ;
- activations concurrentes : une seule charge, un seul usage et une seule entrée commis ;
- création officielle, programmation, achat, arrêt et restauration fictive dans le véritable banc mémoire isolé ; résultat propriétaire restauré, absent de la vue adverse.

| Vérification | Résultat |
|---|---|
| Passage ciblé contrat/sabotages/reconnexion, avant les derniers contrôles | 48 réussites |
| Nouveau fichier dans la vérification finale | **21 réussites** |
| Suite complète `pnpm.cmd exec vitest run --maxWorkers 2` | **716 réussites, 45 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` | Réussi |

Les tests préexistants de reconnexion, du Marché, des sabotages 133–134, du Mécanicien et du scheduler isolé restent réussis. La suite comprend les scénarios WebSocket et processus isolés existants. Aucun nouveau test navigateur/React n'est revendiqué pour cette étape sans interface.

## Fichiers créés/modifiés

Créés :

- `packages/game-core/src/market-power-history.ts` : modèle, observateurs purs et projection propriétaire sur liste blanche.
- `apps/server/src/market-powers-private.test.ts` : 21 tests isolés.
- Ce rapport.

Modifiés :

- `packages/protocol/src/index.ts` : contrat additif optionnel et types des programmations/résultats.
- `packages/game-core/src/index.ts` : champ privé optionnel, initialisation des nouveaux joueurs et appels d'observation aux activations/achats/passages/changements de manche ; enrichissement de la projection.
- `docs/decisions/DECISION-LOG.md` : traçabilité de l'option B validée et de sa portée observationnelle.

Aucun fichier React, lanceur, repository de production, scheduler ou schéma SQL modifié.

## Limites résiduelles

- Aucune connaissance fabriquée sur les résultats anciens : UNAVAILABLE/PARTIAL doit rester visible dans la future interface.
- Un sabotage de carte invendue reste non résolu sans nouvelle durée ; il n'est pas annoncé échoué à la fin de manche.
- Un résultat de sabotage déclenché ne divulgue pas l'impact net sur le solde d'un adversaire ; cette limite est intentionnelle pour préserver ses informations privées.
- Les journaux persistés sont supposés respecter leur version interne ; pas de réparation automatique d'un document corrompu ou de migration d'une version future.
- Validation sur états fictifs, dépôts mémoire et sérialisation ; aucune certification PostgreSQL réel ou restauration MAIN/TEST.
- Aucun composant React développé : sélection, confirmation et affichage de ces données attendent la validation de 136.A.

## Isolation et nettoyage

Aucun accès PostgreSQL partagé, aucune migration, aucune installation, aucune partie réelle créée/consultée/modifiée. Aucun redémarrage MAIN/TEST, aucune activation du scheduler historique. Les seuls serveurs/processus temporaires sont ceux des tests isolés de la suite ; ils ont terminé.

Contrôle final : MAIN 3000 PID 7336, TEST 3001 PID 5860 et client 5173 PID 18360 restent à l'écoute, PID inchangés. Aucun listener sur 3102/5174. Aucun processus enfant de test restant signalé ; les commandes Vitest/TypeScript sont terminées.

**Arrêt après 136.A. React non commencé, en attente de validation.**
