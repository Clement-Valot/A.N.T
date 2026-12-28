# Étape 139.B — Arbitrage de la durée MISSION_DRAFT

Document du 02/11/2026. **Proposition uniquement : aucune nouvelle durée LOCKED.**

## 1. Conclusion : arrêt avant implémentation

**Aucune durée MISSION_DRAFT validée n'a été retrouvée dans les sources consultées.** La décision 138-R1 fixe le choix automatique uniforme d'une paire admissible à expiration ; elle ne fixe pas le temps accordé au joueur.

Le point d'arrêt de la demande 139.B, section 2, s'applique : « Sinon, arrêter et produire une proposition d'arbitrage documentaire, sans modifier le code. » Seul ce document est créé. Aucun fallback, type de délai, valeur par défaut ou raccordement scheduler n'est implémenté.

**Recommandation à soumettre : 90 secondes**, dans une fenêtre commune de sélection. Ce nombre est un compromis UX proposé, pas une valeur héritée ou déduite des 30 secondes de PREPARATION.

## 2. Sources consultées et hiérarchie

| Source | Constat vérifié |
|---|---|
| [Journal des décisions LOCKED](../decisions/DECISION-LOG.md), entrée 138-R1/R2/R3 | R1 consigne explicitement le tirage uniforme sans en déduire un délai ; R3 garantit les nouvelles offres admissibles |
| Même journal, décisions P1–P6 de 135.C | P1 fixe PREPARATION 30 s, MARKET 20 s par tour, MILITARY_PROGRAMMING 30 s, ACCUSATION_WINDOW 25 s, TRUTH_PHASE 90 s. MISSION_DRAFT n'est pas inclus |
| [Offres admissibles 139.A](OFFRES-ADMISSIBLES-139A.md) | Génération corrigée et sélection manuelle préservée ; absence de timeout MISSION_DRAFT explicitement maintenue |
| [Arbitrages 138](../market/ARBITRAGES-REGLES-138.md), questions A2/A3 | Durée exacte et fenêtre commune étaient des questions à valider, pas des décisions acquises |
| [Audit 137](../market/AUDIT-CLOTURE-MARCHE-MVP-137.md), T11/E03 | Aucun délai/fallback de draft à cette étape ; progression avec absents démontrée après choix normal des missions |
| [Arbitrage 135.B](../market/ARBITRAGE-TIMEOUTS-135B.md), matrice des phases | Aucun délai proposé pour MISSION_DRAFT ; décision distincte requise |
| [Fondations persistantes 135.C/A](../market/TIMEOUTS-PERSISTANCE-135C-A.md) | Fenêtres absolues persistées, identités propres, CAS ; aucune durée de draft |
| [M2.2](../technical/M2.2-mission-draft-preparation.md) | Trois missions proposées, quatre à l'Officier ; deux choisies, maximum une collective ; neuf verrous requis ; aucun temps défini |
| `apps/server/src/deadline-policy.ts` | Cinq valeurs P1 seulement, aucune clé MISSION_DRAFT |
| `packages/game-core/src/deadline-state.ts`, `apps/server/src/deadlines.ts` | MISSION_DRAFT hors types/branches de décisions temporisées actuelles |
| `apps/server/src/isolated-scheduler.ts` | Le scheduler arme une fenêtre déjà persistée ; il ne fournit pas une durée implicite à une phase absente |

Les sources LOCKED postérieures priment sur les anciennes mentions de délais « prototypes ». Aucune source supérieure trouvée ne remplit le manque pour MISSION_DRAFT. Le cahier V1 intégral demeure non localisé dans le dépôt, comme indiqué dans 137/138 ; aucune relecture ou durée extraite de cet original n'est revendiquée.

Les règles de sélection sont vérifiées dans `dealMissionDrafts`, `selectMissionDraft` et `mission-offers.ts` : l'offre est persistée, les paires respectent le validateur partagé de 139.A et rien n'est automatiquement verrouillé par la seule génération.

## 3. Déclencheur exact proposé pour le futur délai

La demande 139.B impose un départ au **commit authoritative d'entrée dans MISSION_DRAFT**. Concrètement :

1. Le serveur prépare les offres privées et le nouvel état MISSION_DRAFT.
2. Il prépare l'heure de départ et l'échéance absolue dans ce même état candidat.
3. Le commit gagnant qui rend cet état persistant rend aussi la fenêtre authoritative. En création initiale, cela concerne le premier enregistrement de la partie contenant les offres ; dans un parcours de transition, le CAS gagnant correspondant. Ne pas attendre un premier message du navigateur pour ouvrir le délai.
4. Une même fenêtre commune est recommandée pour les neuf joueurs ; chaque décision reste individuelle. Cette portée accompagne la proposition à valider.
5. Une sélection acceptée clôt seulement la décision de son propriétaire. Après les neuf verrouillages, la transition normale vers ROUND_START puis PREPARATION ferme la fenêtre.
6. À expiration, seuls les joueurs sans sélection verrouillée sont concernés par R1. L'Officier conserve son offre de quatre : aucune fenêtre supplémentaire n'est proposée pour lui.

Le départ n'est ni l'ouverture du navigateur, ni l'authentification, ni la première réception de GameView, ni un clic client. Une reconnexion, une modification de présence ou une réponse d'un autre joueur ne déplace pas la date.

**Conséquence à accepter :** un joueur qui se connecte tard dispose seulement du reliquat ; une partie créée avant que ses joueurs soient prêts peut consommer une partie de la fenêtre avant qu'ils lisent leur offre. Cette conséquence découle du déclencheur demandé. Une éventuelle attente de présence collective relèverait d'une autre décision et ne doit pas être introduite implicitement.

Les politiques existantes à préserver dans le futur incrément :

- P2 : le temps continue pendant arrêt/déconnexion ; traiter la fenêtre persistée dépassée, sans inventer un nouveau délai complet.
- P3 : aucun délai déduit pour une ancienne sauvegarde sans fenêtre ; pas d'activation à la lecture ou reconnexion.
- P4 : fenêtre identifiée indépendamment de gameVersion, écrite atomiquement avec la transition ; aucune heure cliente authoritative.
- P5 : premier CAS valide gagnant ; choix manuel déjà commis jamais remplacé. Pas de nouvelle règle de priorité stricte fondée sur l'heure du clic.
- P6 : un propriétaire d'ordonnancement par partie ; portée limitée au banc mémoire isolé autorisé.

La nouvelle fenêtre PREPARATION doit recevoir son propre délai de 30 secondes à son ouverture, et non hériter du temps consommé par MISSION_DRAFT.

## 4. Trois durées envisageables

Ces nombres sont des propositions de game design, sans mesure UX disponible permettant de les qualifier de validés. Aucun n'est installé dans une configuration.

| Durée proposée | UX / accessibilité | Effet sur le rythme et le gameplay | Risque principal |
|---|---|---|---|
| **60 secondes** | Adapté à des joueurs connaissant déjà les missions ; lecture et comparaison plus contraintes pour un nouveau joueur ou sur mobile, particulièrement avec quatre propositions | Démarrage rapide ; davantage de joueurs peuvent déléguer involontairement leur choix au fallback | Faire dépendre le choix stratégique de la vitesse de lecture ou du délai de connexion |
| **90 secondes** | Marge intermédiaire pour lire trois/quatre missions, comparer et confirmer sans allonger excessivement l'attente initiale | Compromis entre choix réfléchi et partie tolérant un absent ; une fenêtre commune borne l'attente à 90 s, pas neuf fois 90 s | Peut rester court si les explications de règles ou la connexion arrivent après la création de partie |
| **120 secondes** | Plus confortable pour une première partie et les interfaces étroites ; donne davantage de temps pour comprendre les missions collectives | Choix plus réfléchi ; attente maximale de deux minutes si un joueur ne répond pas | Début de partie plus lent, même lorsque huit joueurs ont déjà choisi |

Dans les trois cas, la phase se termine avant le délai si tous ont verrouillé leur choix. Ce n'est donc pas une attente minimale obligatoire. La durée ne modifie ni l'offre ni les récompenses, et ne garantit pas que la sélection aléatoire sera aussi pertinente qu'un choix manuel.

Une durée plus courte augmente le risque d'attribution automatique subie. Une durée plus longue donne davantage de temps aux joueurs présents mais laisse l'absent bloquer plus longtemps avant le fallback. Le joueur peut aussi choisir de ne pas répondre pour laisser le hasard décider ; R1 ne lui accorde ni nouveau tirage ni missions hors offre.

Les offres et les résultats restent privés quelle que soit la durée. Aucun compte à rebours client authoritative ni extension de GameView n'est autorisé par ce document.

## 5. Recommandation argumentée

**Recommander 90 secondes, fenêtre commune aux neuf joueurs.** La sélection est une décision stratégique de début de partie, effectuée une fois, avec trois propositions ou quatre pour l'Officier. Elle justifie plus de temps de lecture qu'une programmation de manche répétitive. Soixante secondes privilégient le rythme des joueurs expérimentés ; cent vingt privilégient l'apprentissage. Quatre-vingt-dix constitue un compromis initial à observer en test isolé.

Cette recommandation n'est **pas** fondée sur l'existence des 90 secondes de TRUTH_PHASE : les deux décisions n'ont pas la même charge cognitive. La valeur proposée n'est pas un résultat de benchmark ou une garantie d'accessibilité. Sa validation produit doit précéder le code, et une éventuelle évolution ultérieure devra être explicite et préserver les dates des fenêtres déjà ouvertes.

Si l'objectif prioritaire est une première partie guidée avec des joueurs découvrant toutes les missions, 120 secondes est une alternative cohérente. Si les joueurs sont préparés avant la création et familiers des règles, 60 secondes peut être préféré. Le choix final appartient à l'utilisateur.

## 6. Question précise à soumettre pour validation

> **Validez-vous pour MISSION_DRAFT un délai de 90 secondes, commun aux neuf joueurs, démarrant au commit authoritative qui enregistre les offres et l'entrée dans cette phase, sans renouvellement à la reconnexion, avec application de 138-R1 aux seuls choix encore non verrouillés à expiration et maintien des garanties P2–P6 ?**

Réponses possibles : valider **90 secondes**, choisir **60 secondes**, choisir **120 secondes**, ou préciser une autre durée explicite. La recommandation n'est pas préapprouvée.

Cette validation ne doit pas être interprétée comme :

- une autorisation de réparer une offre historique impossible ;
- une autorisation d'activer automatiquement les échéances des anciennes sauvegardes ;
- un raccordement au scheduler historique ou à PostgreSQL partagé ;
- une autorisation de commencer 139.C ;
- une extension de protocole React ou une règle supplémentaire de sélection.

## 7. Conséquences techniques après une éventuelle validation

Le futur lot 139.B devra traiter ensemble la création de la fenêtre initiale, sa persistance, le type interne de décision, l'expiration et le scheduler mémoire isolé. Ajouter seulement une constante de durée serait insuffisant : aujourd'hui le premier état MISSION_DRAFT n'a pas de fenêtre correspondante et les offres sont souvent créées avant la première commande de joueur.

La sélection automatique devra utiliser les paires admissibles partagées de 139.A, un choix uniforme serveur et la validation manuelle existante. Le résultat gagnant sera persisté avec le verrou, sans deuxième tirage après reconnexion/restauration. Les erreurs d'offre historique impossible devront être explicites, sans remplacement de l'offre.

Les tests demandés pour ce futur lot restent à réaliser après validation : expiration prématurée, joueurs absents, toutes les paires atteignables, concurrence commande/timeout, CAS perdant, timer obsolète, restauration avant/après échéance, confidentialité et progression. La borne d'une paire unique se teste sur une offre technique de deux IDs, car une nouvelle offre normale de trois/quatre missions possède respectivement au moins deux/trois paires lorsqu'elle est admissible.

## 8. Vérifications et arrêt

Lecture des sources et du code seulement. **Aucun test relancé**, aucune partie créée, aucune commande de jeu envoyée, aucun serveur lancé/arrêté/redémarré, aucune lecture PostgreSQL partagée. Les 755 tests et TypeScript réussis de 139.A restent les résultats antérieurs, pas une validation de timeout MISSION_DRAFT.

Seul `docs/missions/ARBITRAGE-DUREE-MISSIONS-139B.md` est créé. Aucun code, test, configuration, dépendance, migration ou journal LOCKED modifié. MAIN/TEST et leurs parties ne sont pas touchés ; scheduler historique toujours non activé par cette intervention.

**Arrêt avant implémentation de 139.B. Durée à valider explicitement. 139.C non engagé.**
