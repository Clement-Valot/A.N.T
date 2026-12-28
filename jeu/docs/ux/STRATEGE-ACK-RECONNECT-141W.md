# 141.W — Intervention du Stratège : ACK perdu, reconnexion et timeout

Date : 7 novembre 2026. **Implémentation et vérifications terminées, proposées pour validation utilisateur. STOP avant 141.X.** Ce rapport ne certifie pas le MVP navigateur complet.

## 1. Préflight et contrat authoritative

Sources confrontées : audit 141.T, rapport 141.V, contrat M2.5, décisions LOCKED de visibilité et timeout du Stratège, Game Core, protocole/GameView, service/transport, React, tests existants de fenêtre et de timeout. Le cahier V1 autonome reste non localisé ; sa lecture originale n'est pas revendiquée.

| Point | Contrat vérifié |
|---|---|
| Commandes | STRATEGIST_INTERVENE `{attackerId}` et STRATEGIST_PASS `{}` existantes |
| Fenêtre | ACCUSATION_WINDOW ; réponse indépendante de la propre accusation |
| Sélection | Attaques de type ATTACK dont le statut est REVEALED ; identifiant de sélection = identifiant du joueur attaquant, pas identifiant de combat |
| Informations | Liste privée au Stratège : attaquant, cible et identifiant ; aucune Force, armée secrète ou rôle secret |
| Conditions | Rôle STRATEGIST, charge disponible, pas de réponse déjà verrouillée ; attaque toujours admissible au traitement serveur |
| Charge | Une charge d'intervention par partie, distincte des trois charges de planification Marché |
| Intervention | Charge −1, réponse verrouillée, attaquant enregistré et action passée à CANCELLED dans le même candidat authoritative |
| Passage | Réponse verrouillée sans consommation de charge ni annulation |
| Timeout | Échéance commune de 25 s ; passage automatique si réponse encore requise, sans charge ; accusation traitée séparément |
| Sortie | Toutes les accusations traitées et intervention requise terminée ; si charge épuisée, aucune intervention supplémentaire nécessaire à la fermeture |
| Conséquence | L'attaque annulée ne rejoint pas les combats valides ; pas de remboursement d'énergie ajouté |
| Bonus final | +3 PM seulement si au moins une attaque annulée aurait gagné dans la simulation authoritative ; aucun bonus si résultat contrefactuel non gagnant |

`wouldCancelledAttackWin` utilise les snapshots de Force du moteur : PM construits, alignement, défense, passif Soldat, sabotage, protection Diplomate et renforcement Soldat applicables ; les égalités utilisent le cycle des armées. Le résultat alimente `strategistChangedWin`, conservé entre les manches. `finalRolePM` attribue ensuite 3 ou 0 au calcul final. **Ni cette simulation ni le bonus ne sont calculés dans React.**

L'état existant `own.strategistIntervention` fournit charges, réponse, décision, attaquant annulé et, pendant la fenêtre autorisée, attaques admissibles. Aucune extension de GameView, du protocole ou de GameState nécessaire. Aucune nouvelle restriction de cible ajoutée par le client.

## 2. Défaillances initiales

La liste, la confirmation et la restitution personnelle existaient, mais les deux commandes d'intervention étaient encore envoyées directement. Une déconnexion réinitialisait la garde sans conserver l'enveloppe. Un résultat perdu ne pouvait donc pas être repris avec le même identifiant/version ; une garde locale pouvait également rester pending après verrouillage authoritative ou sortie de phase.

Le remplacement de connexion n'annule pas une commande déjà engagée : elle peut encore être acceptée. Son résultat privé tardif doit être masqué à l'ancien socket et récupérable sur le nouveau. La réserve UX « ancien onglet encore affiché Connecté » est distincte de ces droits serveur.

## 3. Corrections réalisées

- Identification explicite des commandes d'intervention, distinctes des accusations.
- Capture par `sendRecoverableCommand` et **CommandRecovery existant** avant l'envoi ; commandId, payload et expectedGameVersion originaux conservés.
- Erreur d'envoi : intention incertaine conservée, récupération explicite après synchronisation, aucun nouvel identifiant automatique.
- Pending commun et garde synchrone contre les doubles envois ; aucune seconde intervention tant que la première reste incertaine ou est verrouillée.
- Nouvelle observation de la garde pour le scope Stratège uniquement : réponse authoritative reçue, changement de phase/manche/joueur/partie retirent le verrou UI obsolète, **pas l'enveloppe à récupérer**.
- ACK correspondant exploitable : libération de la récupération, résultat accepté/refusé affiché avec la vue serveur. Les refus de version sont expliqués sans donnée secrète.
- Après reconnexion, la vue restitue intervention ou passage, charge et attaquant annulé ; aucune reconstruction d'un résultat contrefactuel.

Les contrôles et confirmations du panneau existant sont réutilisés. L'observation des accusations de 141.V reste séparée et ses parcours restent verts. SUBMIT_TRUTH n'est pas raccordée dans ce lot. Aucun changement de scoring, résolution, scheduler, notification de révocation ou persistance.

## 4. Fichiers créés et modifiés

| Fichier | Objet |
|---|---|
| `apps/client/src/accusation.ts` | Détection des commandes Stratège et observation de sa garde |
| `apps/client/src/main.tsx` | Capture, récupération, ACK, messages et pending |
| `apps/client/src/strategist-recovery.test.tsx` | 12 tests client |
| `apps/server/src/strategist141.fixture.ts` | Fixture isolée à neuf joueurs avec attaque révélée réelle |
| `apps/server/src/strategist-recovery141.test.ts` | 22 tests moteur/service/gateway et confidentialité |
| `apps/server/src/official-market-network.test.ts` | Trois scénarios réseau supplémentaires |
| `tests/browser/strategist.browser.mjs` | Quatre parcours réels, intervention/passage × desktop/mobile |
| `docs/ux/STRATEGE-ACK-RECONNECT-141W.md` | Présent rapport |

Moteur, protocole, GameView, serveur de production, CommandRecovery, catalogue et dépendances inchangés dans 141.W. Tests existants conservés sans désactivation ni affaiblissement.

## 5. Matrice de confidentialité

| Destinataire / surface | Information autorisée | Preuve et limite |
|---|---|---|
| Stratège | Attaquant → cible révélés admissibles, charge propre, décision et attaquant annulé | Projection, service, WebSocket et Chrome |
| Attaquant | État de sa propre action, dont CANCELLED après annulation | Comparé à la vue antérieure ; aucun champ Stratège ni résultat contrefactuel ajouté |
| Cible | Ses informations personnelles ; pas de liste privée Stratège | Vue propre inchangée pendant la décision dans Chrome |
| Tiers | Aucun état privé du Stratège ni liste admissible | Comparaisons intégrales et absence du panneau |
| Reconnecté | Même réponse authoritative et même charge | Service, JSON, réseau et Chrome ; replay sans coût supplémentaire |
| gameVersion | Même incrément entre contrefactuel gagnant/non gagnant à états observables équivalents | Service et réseau appariés ; aucune version masquée artificiellement |
| ACK / messages | Résultat personnel sur socket autorisé ; refus sans vue privée sur socket révoqué | Comparaison des ACK du Stratège et des traces des observateurs, ordre et nombre conservés |
| Événements / historique | Aucun résultat contrefactuel diffusé, pas de nouvel événement public | Contrat inchangé, traces comparées ; flag interne absent des vues |

Les mondes appariés conservent trois joueurs de chaque armée, les mêmes acteurs et la même attaque révélée. Une permutation d'armées secrètes change son issue contrefactuelle. Les vues du Stratège, de la cible et du tiers, ainsi que l'ACK propriétaire, sont égales avant le scoring ; seul le flag interne diffère.

L'attaquant connaît déjà sa propre armée, qui diffère entre ces mondes. **Pour sa comparaison uniquement**, cette identité préexistante est neutralisée ; aucun autre champ, aucune version, aucun nombre de message ou résultat nouveau n'est masqué. Le gameId des parties fictives est normalisé dans le test réseau. L'état CANCELLED de sa propre action est autorisé par la projection existante et ne doit pas être confondu avec une fuite du résultat contrefactuel.

Portée : preuve des scénarios couverts, pas certification de tous les canaux temporels ni de tous les croisements de pouvoirs. Aucun diagnostic de Force ou hypothèse de bonus n'a été ajouté à React.

## 6. Tests et résultats réels

| Vérification | Résultat final |
|---|---|
| Ciblés initiaux, dont accusations et timeout existant | **84/84** avant ajout du cas supplémentaire de défaite |
| Ciblés finaux 141.W, avec réseau réel | **37/37** : 12 client, 22 serveur et trois réseau |
| Suite complète finale | **1 389/1 389**, 77 fichiers, aucun échec |
| Nouveaux tests Vitest | **37** : 34 client/moteur/service et trois réseau |
| TypeScript sans émission | **Réussi**, code de sortie 0 |
| Tests WebSocket réels dans la suite | **34/34** : 31 official-market-network + trois reconnection-network |
| Chrome | **8/8** en une exécution : quatre Stratège + quatre accusations, desktop/mobile |
| Captures 141.W | **12** : confirmation, refus, reconnexion pour chaque décision et format |

Les tests réseau sont inclus dans les 1 389, pas additionnés une seconde fois. Le filtre intermédiaire 141.W a laissé les 28 autres tests de son fichier hors sélection pour cette commande seulement ; tous ont été exécutés dans la suite complète.

Commandes utilisées :

```powershell
pnpm.cmd exec vitest run apps/client/src/strategist-recovery.test.tsx apps/server/src/strategist-recovery141.test.ts apps/client/src/accusation.test.tsx apps/client/src/accusation-recovery.test.tsx apps/server/src/strategist-timeout.test.ts
pnpm.cmd exec vitest run apps/client/src/strategist-recovery.test.tsx apps/server/src/strategist-recovery141.test.ts apps/server/src/official-market-network.test.ts -t '141W'
pnpm.cmd exec vitest run
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/strategist.browser.mjs tests/browser/accusation.browser.mjs
```

Utilisation de pnpm.cmd avec approbations demandées normalement. Aucun changement d'ExecutionPolicy, Bypass, installation ou dépendance.

### Échec intermédiaire conservé dans le bilan

Première suite complète exécutée en parallèle de TypeScript : **1 388 réussites, un échec** sur le test historique de 2 048 générations de missions (`mission-offers139.test.ts`), dépassant sa limite inchangée de 5 s avec environ 5,37 s. Aucun échec des tests 141.W, de CAS ou de confidentialité.

Relance de la même commande, sans compilation concurrente : **1 389 réussites**, test de missions passé en environ 3,71 s. Le test, ses assertions et sa limite n'ont pas été modifiés. La charge concurrente est une explication plausible de ce dépassement, pas une cause prouvée par benchmark ; sa sensibilité temporelle reste signalée. Aucun échec Chrome.

## 7. Scénarios de gameplay et robustesse

- Annulation d'une attaque gagnante, d'un match nul et d'une attaque perdante : comparaison avec une résolution de combat réelle non annulée ; les issues attendues sont fixées indépendamment dans les tests.
- L'attaque annulée n'entre plus dans les combats valides ; une seule charge consommée.
- Le flag reste persistant au changement de manche ; le scoring authoritative donne exactement 3 PM pour le cas gagnant et 0 pour les deux cas non gagnants. Le parcours de scoring est un test moteur isolé, pas une nouvelle fonctionnalité de Vérité ni un E2E de neuf manches.
- Passage volontaire : réponse verrouillée, charge conservée, attaque intacte, pas de création de bonus.
- Refus mauvaise phase, rôle, charge, réponse déjà prise, identifiant absent, attaque non révélée, déjà annulée ou non-attaque : aucune mutation.
- Deux commandes concurrentes : un gagnant ; CAS perdant sans sauvegarde partielle ni diffusion.
- Replay du même commandId : pas de nouveau CAS, charge, tirage ou effet.
- Remplacement pendant une commande engagée : commit cohérent, ACK tardif privé supprimé sur l'ancien socket, récupération sur le nouveau ; fermeture tardive de l'ancien sans déconnexion du nouveau.
- Sérialisation/restauration des faits existants sous les cinq versions de règles, sans conversion.

Les cas contrefactuels nouveaux couvrent notamment les issues à Force égale départagées par les armées. Ils ne constituent pas une nouvelle campagne exhaustive de toutes les combinaisons de modificateurs ; les tests combat/pouvoirs existants restent exécutés.

## 8. ACK perdu, passage et timeout sur réseau réel

Le banc restaure des fixtures fictives via son chemin réel mémoire ; service, transport, projections et WebSocket sont réels. Le test apparié vérifie : réception d'ACK perdue côté client, remplacement avant fermeture de l'ancien, refus de son enveloppe sur le socket révoqué sans vue privée, replay sur le nouveau, charge unique, ledger unique et restauration JSON.

Deux scénarios supplémentaires utilisent une échéance moderne créée par `reconcileDeadlines`, durée LOCKED 25 s, et l'horloge contrôlée existante :

1. **Intervention non reçue :** à 24 999 ms la fenêtre est encore ouverte ; à 25 000 ms, fallback sans charge et progression à PREPARATION manche 2. L'enveloppe initiale périmée est refusée VERSION_CONFLICT, sans effet.
2. **Intervention acceptée avant expiration :** charge déjà consommée une fois ; expiration traite les décisions restantes sans rejouer l'intervention. Le même ID est reconnu duplicate après changement de phase, snapshot inchangé.

Les tests existants de timeout couvrent également les réponses déjà verrouillées, l'absence de charge, la séparation accusation/intervention et la concurrence manuelle. Aucun nouveau scheduler ni raccordement historique.

## 9. Chrome et captures

Le lanceur mémoire existant crée une partie éphémère officielle avec neuf joueurs. Les auxiliaires traversent réellement missions, préparation, Marché et programmation ; une vraie ATTACK est révélée. Puis quatre pages Chrome représentent Stratège, attaquant, cible et tiers.

Pour intervention et passage, en desktop 1440×900 et mobile 390×844 :

- Liste authoritative exacte attaquant → cible ; contrôles absents des trois autres rôles.
- Confirmation explicite avant envoi ; conflit de version réel provoqué par une accusation auxiliaire concurrente, sans charge consommée au refus.
- Double clic : une intention ; ACK accepté perdu au transport, reconnexion, réponse verrouillée restaurée, reprise explicite de l'enveloppe originale et duplicate vérifié.
- Intervention : charge zéro et attaque propre CANCELLED pour l'attaquant. Passage : charge un et attaque inchangée. L'accusation personnelle du Stratège reste indépendante et non soumise par cette action.
- Nouvelle page remplaçant la connexion : verrou restauré. Sonde de sécurité distincte sur l'ancien upstream réel : UNAUTHORIZED / CONNECTION_REPLACED, sans résultat privé. Aucune réponse authoritative fabriquée dans React.
- Aucun résultat contrefactuel/Force dans les vues, rolePM encore zéro avant scoring, aucune erreur JavaScript ni débordement horizontal sur les pages autorisées.

Captures : `artifacts/step141W/{desktop,mobile}/{intervene,pass}/`, avec `01-confirmation.png`, `02-refused.png`, `03-reconnected.png` dans chaque dossier.

- [Intervention restaurée desktop](../../artifacts/step141W/desktop/intervene/03-reconnected.png)
- [Confirmation mobile](../../artifacts/step141W/mobile/intervene/01-confirmation.png)
- [Refus desktop](../../artifacts/step141W/desktop/intervene/02-refused.png)
- [Passage restauré mobile](../../artifacts/step141W/mobile/pass/03-reconnected.png)

Capture desktop après récupération et confirmation mobile inspectées visuellement : données supposées et décisions distinctes, cible lisible dans la liste, charge visible, boutons accessibles/empilés sur mobile. Les captures du panneau ne contiennent pas de jeton. Ce sont des parcours ciblés, pas une certification de partie navigateur complète.

## 10. Compatibilité et risques résiduels

Les cinq versions de règles conservent leur contrat et leur snapshot. Aucun nouvel état persistant ni résultat reconstitué à partir de données adverses. Si la liste n'est pas disponible dans une ancienne vue, l'intervention ne peut pas inventer ses options ; le panneau conserve son état d'indisponibilité existant.

CommandRecovery reste en mémoire : destruction complète de page ne garantit pas la conservation locale de l'enveloppe, mais la décision acceptée est restaurable depuis GameView. Une phase ultérieure ne justifie pas d'effacer une intention incertaine sans récupérer son résultat.

### Backlog de certification — réserve 141.V maintenue

**CERT-UX-141V : ancien onglet pouvant afficher « Connecté » après révocation effective.** Le remplacement dans ConnectionHub ne ferme pas nécessairement le socket physique. Droits refusés et nouvelles projections privées non diffusées à cet ancien socket, mais indicateur local potentiellement périmé. À traiter dans un lot UX/transport explicitement autorisé avant levée de cette réserve de certification. **Non corrigé dans 141.W.** Les tests n'exigent pas une fermeture physique que le contrat actuel ne promet pas.

Autres limites : sensibilité temporelle du test historique de missions signalée ; récupération de Vérité encore hors lot ; pas de validation PostgreSQL ou multiprocessus ; pas de campagne Chrome complète à neuf joueurs/neuf manches.

## 11. Isolation et nettoyage

Aucun accès PostgreSQL partagé, aucune sauvegarde MAIN/TEST lue ou modifiée. Fixtures et repositories exclusivement mémoire ; import pg interdit dans les nouveaux tests serveur. Lanceurs Chrome avec paramètres PG retirés et accès restreints à 3102/5174 ; aucune partie persistante créée.

Aucune migration, dépendance, règle, durée, catalogue ou scheduler modifié. Scheduler historique non activé ; seules les capacités déjà autorisées du banc mémoire sont utilisées pour tester les échéances.

Après tests : runners terminés, contextes Chrome fermés, seuls enfants créés arrêtés par IPC. Contrôle final : **aucune écoute sur 3102/5174** et **zéro lanceur de test résiduel** détecté par inventaire ciblé autorisé.

MAIN 3000 **PID 7336**, TEST 3001 **PID 5860** et client historique 5173 **PID 18360** restent en écoute avec les PID initiaux inchangés. Aucun arrêt/redémarrage, commande de jeu ou interaction avec leurs parties.

## 12. Proposition de 141.X et arrêt

Proposition : fiabiliser SUBMIT_TRUTH, ACK perdu et restauration dans un lot autonome, sans modifier le barème ni engager encore une certification globale. La réserve UX de l'ancien onglet reste séparée au backlog. **Aucun travail 141.X engagé.**

**STOP après 141.W, en attente de validation explicite.**
