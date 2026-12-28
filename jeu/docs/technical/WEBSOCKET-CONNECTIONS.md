# Gestion des connexions WebSocket — politique MVP

La [décision LOCKED de l'étape 129](../decisions/DECISION-LOG.md) impose **une seule connexion active par joueur et par partie**. Le principal authentifié reste `SessionPrincipal {gameId, playerId}`. Il n'est jamais déduit des identifiants envoyés dans une commande.

## Remplacement et onglets

`AuthoritativeGameService.reconnect` charge la partie existante, vérifie le joueur et enregistre une nouvelle référence `JsonSocketConnection` dans `ConnectionHub`. L'affectation dans la Map est synchrone ; la dernière référence enregistrée remplace la précédente. En cas de connexions concurrentes, l'ordre retenu est celui des enregistrements effectivement exécutés, après les lectures asynchrones, pas l'heure d'ouverture affichée par les onglets.

Le remplacement est une révocation logique du socket précédent. Il reste ouvert, sans heartbeat ou fermeture forcée ajoutés dans cette étape, mais il ne peut plus transmettre de nouvelles commandes au service et ne reçoit plus les nouvelles diffusions. Son prochain envoi valide reçoit une réponse sans GameView : `ok:false`, code existant `UNAUTHORIZED`, message `CONNECTION_REPLACED`. Aucun nouveau code ou champ public n'est introduit. Une erreur de syntaxe peut être rejetée par le validateur avant ce contrôle, toujours sans projection privée.

Un ancien onglet reste donc affiché sur sa dernière vue jusqu'à une interaction ou sa fermeture ; aucune notification spontanée de remplacement n'est ajoutée au protocole. Une reconnexion explicite de cet onglet peut remplacer à son tour la connexion active. La politique ne révoque pas le jeton d'authentification, uniquement l'objet de connexion.

## Commandes et point d'engagement

`RealtimeGateway.receive` valide l'enveloppe, compare son identité au principal authentifié et contrôle la référence exacte enregistrée dans le hub. Une connexion manquante, appartenant à un autre joueur ou remplacée ne franchit pas ce contrôle.

Le **point d'engagement** est l'appel à `AuthoritativeGameService.execute`, immédiatement après ce contrôle : aucun `await` ne les sépare. Une commande reçue mais encore en attente d'initialisation du transport n'est pas engagée. Une commande engagée peut aboutir même si la connexion est ensuite remplacée. Engagement ne signifie pas acceptation : les contrôles de version, règles et CAS peuvent encore la refuser.

Le rejet avant engagement ne consulte ni ne modifie GameState et n'enregistre pas le commandId. La nouvelle connexion peut transmettre cette même enveloppe ; les contrôles authoritative existants décident alors de son sort.

Les identifiants acceptés restent dans le snapshot, indépendamment des connexions. Le même commandId accepté est reconnu avant le contrôle de version et après un éventuel conflit de CAS. Les commandes concurrentes restent arbitrées par le CAS ; la reconnexion ne contourne aucun contrôle moteur. Aucun effet déjà accepté n'est annulé.

## Projections et ACK tardifs

Le hub diffuse uniquement vers sa référence active, en appelant `projectGameView` pour le joueur destinataire. Les autres joueurs reçoivent leur propre vue, jamais celle de ce joueur.

Au retour d'une commande, `sendResult` vérifie de nouveau que la connexion est active. Si elle a été remplacée pendant le traitement, la réponse complète est supprimée et remplacée par `UNAUTHORIZED / CONNECTION_REPLACED` avec le seul commandId, sans version ni GameView. **Cette réponse de transport ne prouve pas que l'action de jeu a été refusée** : elle peut avoir été acceptée avant le retour. Le joueur doit se resynchroniser sur la connexion active et récupérer explicitement l'enveloppe originale.

Une trame déjà confiée au transport avant la révocation ne peut pas être rappelée. Les garanties portent sur les envois décidés après remplacement. Les gardes React existantes par référence de socket, époque et gameVersion restent inchangées et filtrent les événements tardifs dans le même client. Aucun retry automatique n'est ajouté.

## Fermeture et présence

La suppression du hub est conditionnelle à la référence exacte de connexion. Une fermeture de A après enregistrement de B ne retire pas B et ne lance aucune écriture de présence. Les entrées de parties sans connexion sont supprimées du hub.

Les écritures de présence sont mises en file uniquement par couple partie/joueur, sans verrou global et sans mettre en file les commandes de jeu. La présence désirée est l'existence actuelle d'une connexion dans le hub, évaluée au traitement de la tâche. Une éventuelle écriture de présence déjà en cours avant le remplacement termine avant la réconciliation demandée par la nouvelle connexion. La réconciliation est bornée à trois tentatives au total ; si la présence ne converge pas, la connexion échoue et sa propre référence est retirée, sans restaurer une connexion révoquée.

Une écriture de présence déjà envoyée au stockage avant le remplacement ne peut pas être annulée : une valeur transitoire peut être observée avant réconciliation. Après réussite de l'initialisation de la nouvelle connexion, la présence correspond au hub, sous réserve du fonctionnement du stockage. Aucune garantie d'écriture n'est possible si ce dernier échoue durablement.

Le transport installe ses handlers de fermeture et de message avant la fin des opérations asynchrones d'authentification/reconnexion. Les messages attendent la fin de cette initialisation ; une fermeture pendant celle-ci est nettoyée par identité. Les sockets fermés ne reçoivent pas de nouvel envoi. Les erreurs inattendues ferment la connexion concernée avec un motif générique, sans données sensibles.

## Portée et restauration

La politique s'applique au hub du serveur qui héberge la partie. Il n'existe pas de coordination distribuée entre plusieurs processus serveur servant simultanément la même partie ; une telle architecture demanderait un mécanisme distinct. Ce changement ne déploie aucun serveur et n'ajoute aucun registre persistant de connexions.

Les snapshots historiques et officiels restent inchangés. Une reconnexion charge et projette la partie, sans réinitialiser le catalogue, les décisions ou les identifiants acceptés. Les refus ne sont toujours pas mémorisés comme acceptations et la copie client d'une enveloppe incertaine reste uniquement en mémoire, perdue au rechargement complet de page.
