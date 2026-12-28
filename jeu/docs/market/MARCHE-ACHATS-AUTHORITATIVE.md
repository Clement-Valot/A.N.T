# Étape 124 — Achats et constructions standard depuis React

## Audit et contrat utilisé

La commande existante est `PURCHASE_MARKET` avec `{ tier, slotIndex, prerequisiteStackIds }`. `slotIndex` est l'index réel dans la rangée tier ; instanceId sert uniquement à vérifier localement que cet emplacement désigne encore la carte préparée. Les piles sont désignées par les vrais IDs de ownStacks. Aucun prix, PM, ID de définition, coût d'énergie ou résultat calculé n'est envoyé. `mechanicBypassRequirementIndex` n'est jamais fourni.

L'enveloppe provient de sendCommand via submitCommand, avec gameId, playerId de la session, commandId unique et expectedGameVersion de latestViewRef. Le gateway et le service existants contrôlent l'identité, la version, l'idempotence et les règles du moteur. Aucun changement du protocole ou du serveur.

## Confirmation et garde commune

MarketPanel rend la confirmation disponible seulement avec une session connectée, projection privée, phase MARKET, tour personnel, carte encore visible à l'adresse préparée, recette disponible, sélection de piles toujours actuelle et aucune action Marché en cours. Les quantités, familles, budget et faisabilité ne sont pas validés localement : le serveur peut refuser la proposition.

La garde synchrone MarketCommandGuard est commune à PURCHASE_MARKET et PASS_MARKET. Elle est revendiquée avant le transport : deux clics avant rendu ne produisent qu'un envoi. Une action bloque l'autre ; une réponse acceptée ferme ce tour côté client, même si une vieille vue affiche encore le même joueur actif. Le générateur de commande et la garde revalident l'adresse de la carte et les empreintes des piles dans la vue la plus récente avant envoi.

Les composants conservent un mode sans callback d'envoi pour les fixtures anciennes et les tests de présentation ; l'application raccordée fournit explicitement le callback d'achat. Aucun achat n'est déclenché par un rendu, une sélection, une réception de vue ou une reconnexion.

## Réponses et ressources

GameView reste la seule source pour pièces, énergie, prix, emplacements et piles construites. Aucune mutation optimiste des ressources ou des piles. Les sélections périmées sont retirées par la réconciliation existante.

Un reçu local contient seulement l'instance demandée et les noms/IDs des piles proposées par le propriétaire. Il est créé comme résultat accepté uniquement après ACK correspondant. MarketResult cherche la carte acquise dans ownStacks de la vue authoritative courante ; sans cette preuve, aucun détail de construction n'est inventé. Les piles consommées ne sont nommées que si la carte acquise est présente et les IDs des piles proposées ont disparu. L'historique complet des ingrédients sous le sommet n'étant pas projeté, il n'est pas reconstruit. Le résultat est affiché hors du panneau MARKET également, pour le dernier joueur dont l'achat déclenche la phase suivante.

Les refus sont contextualisés : pièces insuffisantes, recette invalide, pile indisponible, carte absente, rangée verrouillée, tour/phase et conflit de version. Ils ne débitent rien localement. Une nouvelle préparation peut être confirmée manuellement si la vue et le tour l'autorisent ; aucun refus ne déclenche un renvoi automatique.

## Déconnexion, réponse tardive et incertitude

Une diffusion GAME_VIEW ne constitue pas un ACK de la commande en attente. Les vues anciennes sont filtrées par AuthoritativeViewSync ; une réponse tardive peut régler sa commande sans remplacer une vue plus récente ni libérer une nouvelle action en attente.

Une erreur d'envoi ou déconnexion ne signifie pas échec : la garde reste incertaine et bloque ce tour. Le bouton explicite de resynchronisation rouvre la connexion avec la session courante, sans rejouer de commande. Une resynchronisation sur le même tour actif ne lève pas ce verrou ; une réponse correspondante ou une vue confirmant la fin du tour le résout. Une réponse tardive reconnue n'efface pas le verrou d'une action plus récente.

**Limite volontaire :** sans ACK et si le serveur indique toujours le même tour actif, le résultat demeure indéterminé et le client ne propose pas de seconde action. Il n'existe pas de requête de statut par commandId dans le protocole actuel. Aucun mécanisme de timeout de transport n'existe ici et aucun nouveau timer, retry ou fallback n'est ajouté. Un rechargement complet ne conserve pas la garde en mémoire ; les protections de version, de tour et d'idempotence côté serveur restent applicables, mais la restauration durable d'un envoi incertain n'est pas certifiée par cet incrément.

## Mécanicien

Le parcours standard est disponible sans option de contournement. La réduction de prix déjà calculée côté serveur n'est pas reproduite localement. Le message concernant l'absence de charges projetées est maintenu ; une étape dédiée devra valider les données privées nécessaires au contournement avant toute interface de ce pouvoir.

## Validation isolée

Tests de génération de commande, exclusion de prix/PM/bypass, double clic, exclusion mutuelle achat/passage, tour/phase, identifiants périmés, refus, resynchronisation, sessions, état incertain et réponses tardives.

Trois tests d'intégration invoquent le callback du bouton de confirmation natif dans l'arbre React : achat de composant officiel, construction officielle avec une pile, et achat historique. Le callback passe par la garde et sendCommand ; le JSON est reçu par RealtimeGateway, le service authoritative et le moteur réels, avec InMemoryGameRepository exclusivement. La réponse passe par AuthoritativeViewSync puis les ressources et le résultat sont rendus depuis la nouvelle projection. Les commandes rejouées sont aussi vérifiées. Deux tests supplémentaires font réellement refuser ressources insuffisantes et recette invalide par le service, sans changement de l'état stocké.

Ces tests ne sont ni un parcours navigateur ni une connexion WebSocket réelle ; ils valident le transport sérialisé et la chaîne applicative isolée. Aucun import du lanceur, aucune base réelle, aucune commande envoyée aux parties existantes.

Résultats : 25 nouveaux tests réussis ; suite complète à 525 tests réussis dans 32 fichiers, aucun échec ; TypeScript sans émission réussi. Les quatre fichiers React Marché totalisent désormais 82 tests réussis, dont les intégrations isolées.

Aucun changement des règles LOCKED, du catalogue, du moteur de résolution, du protocole, des lanceurs ou du stockage. Aucun accès PostgreSQL, migration, démarrage ou redémarrage. MAIN et TEST préservés ; le catalogue officiel reste désactivé par défaut.
