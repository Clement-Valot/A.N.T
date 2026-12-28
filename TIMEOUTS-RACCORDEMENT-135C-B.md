# Étape 135.C — Lot B : contrôle préalable du raccordement

## Conclusion : arrêt avant raccordement

**Lot B non implémenté.** Le contrôle obligatoire de propriété unique révèle une garantie absente du chemin serveur partagé actuel. La demande impose : « Si l'architecture ne permet pas de garantir cette propriété, arrêter et signaler le blocage. » Cette condition d'arrêt est appliquée avant modification du scheduler ou des lanceurs.

Cette conclusion ne remet pas en cause les gardes CAS du lot A. Elle distingue l'atomicité d'une écriture et l'autorisation exclusive d'ordonner une partie.

## Sources relues

- [Arbitrage 135.B](ARBITRAGE-TIMEOUTS-135B.md), portée des fenêtres, P1–P6 et propriété unique.
- [Lot A](TIMEOUTS-PERSISTANCE-135C-A.md), modèle persistant, expiration protégée et prérequis du lot B.
- [Journal LOCKED](../decisions/DECISION-LOG.md), décisions 135.C P1–P6, M3.5/M3.7 et timeout du Stratège ; contrats M2/M3 déjà examinés aux étapes précédentes.
- `scripts/dev-server.ts`, `apps/server/src/local-game-creation.ts`, `local-test-game.ts`, `persistence.ts`, `isolated-server.ts`, `isolated-config.ts`, `timeouts.ts`, `deadlines.ts`.

Lecture du code uniquement : aucun import ou lancement de `dev-server.ts`, aucune ouverture de connexion PostgreSQL.

## Preuves et blocage

| Élément | Preuve dans le code | Garantie réelle / limite |
|---|---|---|
| Identité de partie et port indépendants | `scripts/dev-server.ts:11` lit ANT_GAME_ID ; ligne 12 lit ANT_PORT | Deux processus peuvent désigner le même identifiant avec deux ports différents |
| Restauration non exclusive | `loadOrCreateLocalGame`, `local-game-creation.ts` ; restauration dans `local-test-game.ts` | Si la partie existe, lecture/restauration sans acquisition d'une propriété exclusive |
| Création concurrente protégée | `insertLocalGame`, INSERT ON CONFLICT DO NOTHING | Un seul insert initial ; ce mécanisme ne réserve pas la gestion ultérieure au créateur |
| Écritures CAS | `PostgresGameRepository.compareAndSwap`, condition game_id/version | Un seul gagnant pour une version donnée ; un autre processus peut ensuite relire et agir sur la version suivante |
| Exclusion de port | `app.listen` du lanceur historique | Évite deux écoutes sur la même adresse/port ; ne réserve pas un gameId sur des ports différents |
| Unicité du scheduler dans un processus | Aucun registre de propriétaire actuellement dans `TimeoutScheduler` | Plusieurs instances de la classe sont techniquement constructibles |
| Banc isolé | `createIsolatedServer` possède son dépôt mémoire privé ; configuration sans PostgreSQL | Permet une validation mémoire indépendante ; ne prouve pas une exclusivité pour la même partie dans le dépôt partagé historique |

Le scénario de double propriétaire est établi **statiquement**, pas exécuté : processus A et B désignent le même gameId existant, choisissent deux ports libres et restaurent le même snapshot. Le CAS ne transforme pas ces deux gestionnaires en un seul propriétaire. Aucune donnée réelle n'a été lue pour ce raisonnement.

La demande interdit d'ajouter un verrou distribué sans validation. Aucun mécanisme de ce type n'a été introduit, ni aucune modification d'infrastructure pour contourner cette limite.

## Voie minimale recommandée pour débloquer

**Proposition à valider : limiter explicitement le prochain raccordement au banc mémoire isolé, et laisser le lanceur historique incapable d'activer le nouveau scheduler.**

Dans cette portée :

1. Un seul ordonnanceur autorisé par processus isolé, démarré une seule fois après l'écoute réussie du banc ; refus déterministe d'une seconde acquisition.
2. Une partie appartient exclusivement au dépôt mémoire privé du banc propriétaire. Aucune restauration depuis un dépôt partagé, aucun alias de dépôt exposé à une seconde instance gestionnaire.
3. Utiliser le port 3102 pour l'intégration réseau autorisée ; échec si occupé. L'exclusion du port est une protection de lancement du banc, pas une preuve d'exclusivité de gameId dans PostgreSQL.
4. Couvrir les restaurations avec des snapshots fictifs copiés dans un dépôt mémoire isolé, en arrêtant et libérant l'ancien propriétaire avant d'en créer un nouveau.
5. Tester la double acquisition, la libération à l'arrêt, les décisions expirées et le parcours d'absence complet, sans étendre les garanties au stockage partagé.

Cette voie ne nécessite pas de coordination distribuée. Elle démontrerait le raccordement et la progression sur le périmètre isolé, mais **pas l'exploitation automatique des parties persistées par le lanceur historique**. Cette limitation doit être acceptée explicitement plutôt que présentée comme une garantie générale MVP déjà satisfaite.

Si le raccordement doit aussi couvrir le chemin partagé historique, décider d'abord comment réserver techniquement la propriété par partie. Un singleton mémoire ou une interdiction de doubler le port ne suffisent pas. Aucun mécanisme de réservation local ou partagé n'est choisi silencieusement dans ce rapport.

## Points de raccordement prévus, non modifiés

| Point | Travail à réaliser après clarification de portée |
|---|---|
| Commit accepté de commande | Notifier le propriétaire après CAS gagnant, réconcilier depuis l'état persisté ; aucun armement pour un candidat perdant |
| Expiration | Utiliser `expireDeadline` du lot A et la date persistée, traiter les décisions encore attendues puis réconcilier |
| Restauration autorisée | Date future : reliquat ; date passée : rattrapage de la seule fenêtre connue ; nouvelle fenêtre : délai entier au nouveau commit |
| Présence/reconnexion/lecture | Aucun renouvellement ; réconciliation éventuelle à identité constante sans déplacer la date |
| Fin/arrêt | Annuler les handles, cesser les nouveaux engagements, attendre les opérations engagées, libérer le propriétaire |
| Erreur/conflit | Relecture, reprise bornée à identité constante ; erreurs observables sans boucle silencieuse ni nouveau délai complet |

## Matrice de couverture : lot A versus lot B

| Phase/décision | Durée LOCKED | Garde/fallback du lot A | Scheduler raccordé et démontré dans B |
|---|---|---|---|
| PREPARATION | 30 s commune | PASS des joueurs non prêts | Non |
| MARKET | 20 s par tour | Composant admissible/abordable aléatoire, sinon PASS ; prix moteur | Non |
| MILITARY_PROGRAMMING | 30 s commune | EXERCISE pour action non verrouillée | Non |
| ACCUSATION_WINDOW, accusation | 25 s commune | PASS uniquement si accusation attendue | Non |
| ACCUSATION_WINDOW, Stratège | Même échéance | Intervention passée séparément, sans charge | Non |
| TRUTH_PHASE | 90 s commune | Soumission vide verrouillée ; finalisation après toutes les réponses | Non |
| MISSION_DRAFT | Aucune définie | Aucun fallback ajouté | Non, et aucun fallback proposé |
| Phases automatiques et GAME_ENDED | Aucun délai | Orchestrateur existant ; fenêtre terminale nulle | Aucun timer supplémentaire à créer |

## Tests, parcours d'absence et restaurations

Aucun nouveau test exécuté ni ajouté en B, car arrêt avant implémentation du raccordement. Les **670 tests réussis et TypeScript sans émission réussi** sont les résultats antérieurs du lot A ; ce rapport ne les présente pas comme une nouvelle exécution.

Le parcours fictif par appels explicites à `expireDeadline` du lot A ne vaut pas parcours déclenché par scheduler. Aucun nouveau parcours réseau d'absence ni test de restauration avec scheduler actif n'est revendiqué. Les tests B demandés restent à réaliser après résolution du blocage de portée/propriété.

## Fichiers, limites et protection des instances

Seul fichier créé dans cette étape : `docs/market/TIMEOUTS-RACCORDEMENT-135C-B.md`. Aucun code, configuration, règle ou snapshot modifié. Aucun scheduler démarré. Aucun accès PostgreSQL partagé, aucune migration, aucune partie créée, aucune dépendance installée. Aucun test ou serveur temporaire lancé : aucun processus de test à arrêter.

Contrôle passif des listeners : MAIN 3000 PID 7336, TEST 3001 PID 5860 et client 5173 PID 18360 présents, PID inchangés. Aucun listener sur 3102/5174. Aucune requête HTTP ou commande de jeu envoyée à ces instances.

**Arrêt pour validation de la portée et de la garantie de propriété. Étape 136 non engagée.**
