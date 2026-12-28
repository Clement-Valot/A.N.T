# Étape 126 — Reprise explicite et idempotence

## Audit : réponses aux six questions

| Question | Garantie réelle |
|---|---|
| Idempotence par commandId ? | Oui, **au plus un effet accepté par ID et par partie**, pour toutes les commandes traitées par AuthoritativeGameService.execute. processedCommands est vérifié avant expectedGameVersion. L'ID et l'état résultant sont sauvés dans un seul CAS. |
| Après reconnexion ? | Oui, si le même snapshot est chargé. Le registre est dans GameState, pas dans la connexion ou le hub. Le gateway vérifie toujours le principal authentifié. |
| Après redémarrage ? | Oui à condition de restaurer le snapshot persistant contenant processedCommands. Démontré par sérialisation/restauration et nouvelle instance d'adaptateur SQL/service sur stockage de test, pas par redémarrage d'un serveur réel. Aucune garantie en cas de perte/restauration rétrograde de la sauvegarde. |
| Deux réceptions ? | Après acceptation, la seconde renvoie ok/duplicate et une projection courante, sans réappliquer. En concurrence, un seul CAS gagne ; après perte du CAS, le snapshot frais est désormais revérifié pour renvoyer duplicate si ce même ID a gagné. |
| Premier ACK perdu ? | L'acceptation reste dans le snapshot. Retransmettre l'enveloppe identique retrouve l'ID avant de vérifier la version périmée. Un refus n'est pas conservé : il est réévalué, ou remplacé par un refus de version si l'état a avancé. |
| État évolué avant reprise ? | ID déjà accepté : duplicate avec vue courante. ID non enregistré et version différente : VERSION_CONFLICT, sans appliquer l'ancienne action. La version originale n'est jamais remplacée côté client pour la reprise. |

Les UUID sont créés dans submitCommand et transmis dans l'enveloppe JSON. Le handler WebSocket produit COMMAND_RESULT ; une diffusion GAME_VIEW ne constitue pas un ACK. Le registre conserve les **IDs acceptés**, pas les réponses originales. La table d'audit SQL n'est pas utilisée comme source d'idempotence par execute ; la garantie repose sur le snapshot et son CAS.

### Limite de liaison au payload

Le registre historique ne stocke ni empreinte du payload ni identité de l'émetteur pour chaque ID. Un ID accepté réutilisé avec un autre payload est traité comme duplicate : le second payload n'est **pas** exécuté, mais son égalité avec le premier n'est **pas** vérifiée. Deux payloads concurrents portant le même ID sont départagés par le CAS ; le premier accepté fixe son effet.

La reprise livrée ne s'appuie pas sur une comparaison inexistante : elle garde les octets de l'enveloppe initiale et ne permet pas de les modifier. Elle suppose des IDs uniques issus du client normal et un transport lié à la même session. Elle ne prétend pas certifier l'authenticité d'un payload arbitraire réutilisant un ID connu. Un refus explicite des collisions de payload/acteur nécessiterait une empreinte persistante et une politique explicite pour les anciens IDs ; ce renforcement reste à décider, sans ajout de champ ou migration ici.

## Procédure côté client

1. Avant envoi Marché, capturer une enveloppe immuable sans token ni snapshot, après revendication de la garde commune. Le transport conserve le format existant de makeEnvelope.
2. Attendre COMMAND_RESULT. Réponse lisible et correspondante avec GameView du même jeu : régler la garde. Ressources et résultats restent ceux de la projection.
3. Erreur d'envoi, message illisible, erreur réseau ou déconnexion : résultat incertain, enveloppe conservée. Aucun timeout n'est interprété comme un refus et aucune boucle de retry n'existe.
4. Resynchronisation explicite de la connexion ; aucune retransmission de commande à ce stade. Le même joueur/endpoint conserve sa demande en mémoire. Une nouvelle vue ne permet jamais, à elle seule, de conclure succès ou échec à partir d'une carte, ressource ou fin de tour.
5. Action explicite « Récupérer le résultat de la demande originale ». Elle envoie les mêmes octets, donc même commandId, même expectedGameVersion, mêmes identifiants et payload. Elle est présentée comme pouvant exécuter la demande une première fois si jamais reçue ; ce n'est pas une consultation en lecture seule.
6. Un second clic de récupération est bloqué tant que la réponse est attendue. Achat et passage nouveaux restent bloqués tant qu'une demande est non résolue, même si la garde de l'ancien tour a été retirée.
7. ACK accepté/duplicate : commande enregistrée. DOMAIN_REJECTED avec vue correspondante : aucun effet de cette tentative. VERSION_CONFLICT avec version strictement supérieure : l'ancienne tentative ne peut plus être validée à sa version d'origine. Aucun réenvoi avec une nouvelle version ou un nouvel ID n'est automatique. Une nouvelle préparation manuelle est possible si la vue et le tour l'autorisent.

Un refus sans vue utilisable (partie introuvable, accès non reconnu, réponse incohérente) ne suffit pas à résoudre l'état : le verrou reste protecteur et la demande récupérable après correction de la connexion/du contexte.

## Périmètre et compatibilité

La preuve serveur couvre les effets de toutes les commandes passant par execute, pas seulement les achats : préparation, pouvoir consommant une charge, énergie militaire, accusation, Vérité et passage testés. Le correctif de course CAS est dans le chemin commun et ne modifie ni règles ni barèmes. Il ne transforme pas les timeouts en commandes joueur et n'ajoute pas d'idempotence nouvelle à un outil administratif extérieur au service.

Le parcours React explicite de récupération est raccordé aux achats et passages du Marché. Les autres panneaux ne sont pas remaniés. La classe de capture/reprise utilise le contrat générique existant. Aucun champ de protocole, GameState ou schéma SQL ajouté. Les snapshots historiques contenant processedCommands restent compatibles.

## Cas encore bloquants / décisions possibles

- Aucun accès serveur, aucun ACK après retransmission ou réponse sans vue fiable : attente protectrice, avec action explicite disponible après resynchronisation. La demande n'est pas déclarée échouée.
- Rechargement complet de page, fermeture de l'application ou changement de session/contexte : la copie mémoire n'est pas durable. Une reprise de cet ancien commandId n'est pas garantie par cette UI après perte de cette copie. La garantie serveur reste attachée aux IDs présents dans le snapshot.
- Pour persister l'enveloppe côté navigateur, définir séparément durée, confidentialité et effacement des commandes privées ; aucun stockage local durable n'est introduit sans cette décision.
- Pour une consultation de résultat sans possibilité d'exécution initiale, prévoir un futur contrat de recherche de commandId ; le protocole actuel ne le propose pas. Aucune route nouvelle créée ici.
- Pour lier strictement ID/payload/acteur et conserver les refus originaux, prévoir un registre dédié compatible avec l'historique et discuter les besoins de persistance. Aucun tel résultat historique n'est inventé.

## Tests isolés

Chemin serveur réel et dépôts de test indépendants : achat/construction accepté, ACK perdu, refus perdu, évolution de version, doublons simultanés, payload différent, achat/passage concurrents, absence de double débit/consommation/passage, commandes d'autres phases et charges, et restauration JSON avec PostgresGameRepository connecté à un exécuteur SQL simulé.

Client : capture immuable, retransmission identique malgré une nouvelle vue, double clic de reprise, erreurs d'envoi, sessions/contexte, ACK non exploitable, demandes acceptées/refusées/non reçues, et déblocage de la garde commune après récupération d'un refus de version dans le même tour actif. Aucun navigateur ou WebSocket réseau réel n'est utilisé.

Résultats : 23 nouveaux tests réussis (13 serveur et 10 client) ; suite complète à 548 tests réussis dans 34 fichiers, aucun échec ; TypeScript sans émission réussi. Les tests ciblés initiaux (47) ont également réussi avant ajout du dernier cas de déblocage, ensuite validé par la suite complète.

Aucune partie réelle créée ou consultée, aucun accès PostgreSQL partagé, migration, redémarrage ou interaction MAIN/TEST. Aucun changement des règles LOCKED, du catalogue, du mode officiel par défaut ou du Mécanicien.
