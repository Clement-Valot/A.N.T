# Étape 136.B — Interfaces privées des pouvoirs Marché

## Statut

**PARTIELLE : interfaces développées et interactions réelles desktop/mobile vérifiées ; couverture navigateur des anciens snapshots à historique indisponible non réalisée.** Ne pas considérer cette étape comme une validation complète de tous les parcours demandés. Aucun engagement de l'étape 137.

## A. Architecture et fichiers

Sources : [audit 136](POUVOIRS-REACT-136.md), [contrat 136.A](POUVOIRS-PRIVES-136A.md), journal LOCKED, contrat M2.3 et intégration M2.3.1 documentée dans M2.4, types du protocole, commandes et tests de projection/sabotage. Les fichiers autonomes M2.3.1/M2.3.2 restent introuvables, comme signalé en 136.A ; aucun contenu n'est supposé.

Créés :

- `apps/client/src/MarketPowersPanel.tsx` : programmation, confirmation, état privé et historique consultable.
- `apps/client/src/market-powers.ts` : présentation des disponibilités, sélection des seules cibles publiques autorisées, construction des commandes existantes et traduction des refus.
- `apps/client/src/market-powers.test.tsx` : 17 tests supplémentaires.
- `tests/browser/market-powers.browser.mjs` : scénario réseau réel exécuté en deux formats.
- Ce rapport.

Modifiés :

- `apps/client/src/main.tsx` : raccordement au `submitCommand` existant et à `CommandRecovery`, refus des nouvelles commandes pendant une demande récupérable, protection de PASS_PREPARATION pendant cet envoi.
- `apps/client/src/styles.css` : règles compactes et mobiles, réutilisant les couleurs, champs et blocs existants.

Le client actuel utilise les hooks React, des refs et les helpers de synchronisation ; aucun store Zustand runtime n'a été identifié dans `apps/client/src`. Le raccordement suit cette architecture existante sans introduire un nouveau store ou une dépendance. `GameView.own.marketPowers` reste l'unique source des charges, verrous, programmations et résultats. Les seules données locales sont les choix temporaires et la confirmation.

Le panneau est réservé au rôle propre STRATEGIST ou SABOTEUR. Le formulaire apparaît uniquement en PREPARATION ; le récapitulatif et l'historique restent consultables dans les phases suivantes. Les identités publiques servent aux libellés, les cartes proviennent exclusivement des emplacements visibles non verrouillés. Aucun catalogue local, réserve ou calcul économique n'est utilisé.

## B. Stratège

Sélection d'une instance visible, récapitulatif explicite puis confirmation avant `STRATEGIST_PLAN_MARKET`. Charges Marché et verrou de manche proviennent de `marketPowers.strategist`, sans réutiliser les charges militaires.

L'interface distingue zéro, inconnue, usage déjà effectué, préparation terminée, mauvaise phase et indisponibilité réseau. Après reconnexion, cible runtime, activation documentée et résultat sont relus depuis GameView. La réduction affichée après résolution est exclusivement `result.coinsSaved` lorsqu'elle existe ; aucun prix n'est recalculé.

## C. Saboteur

Choix entre `SABOTEUR_MARKET_CARD` et `SABOTEUR_MARKET_PLAYER`. Cibles : cartes visibles ou autre joueur public, y compris absent. Confirmation avant consommation de la charge par le serveur.

Jetons partagés, usages Marché sur deux, verrou Marché et verrou partagé sont distincts. L'interface ne permet pas une deuxième programmation dans la manche. Les marqueurs et résultats personnels restent consultables après reconnexion, y compris après consommation du marqueur.

Un résultat APPLIED indique « Sabotage déclenché lors d'un achat ». Il ne prétend pas révéler le débit net d'un adversaire, ni sa réduction ou ses ressources. Aucun délai d'expiration n'est ajouté au sabotage d'une carte invendue.

## D. Fiabilité et confidentialité

- `submitCommand` relit la vue authoritative courante et produit un UUID. Le helper valide uniquement les disponibilités et cibles projetées ; les règles et effets restent vérifiés par le serveur.
- Capture synchrone de l'enveloppe dans la ref `CommandRecovery` avant `socket.send`. Une deuxième demande est refusée avant le prochain rendu React ; les contrôles sont désactivés pendant l'attente.
- Pas de retry automatique. Après interruption, resynchronisation explicite, puis récupération manuelle du même commandId, payload et expectedGameVersion.
- Seul un ACK correspondant et exploitable termine l'attente. Les réponses et projections passent par les protections existantes d'identité de session/partie et de gameVersion.
- Les brouillons sont réinitialisés au changement de partie, joueur, manche ou remontage de session. Une cible disparue invalide le choix ; une nouvelle version annule la confirmation.
- Les refus connus sont traduits sans fabriquer un résultat : charges, verrou, cible, phase et conflit de version. L'ACK apporte la vue actualisée.
- Les programmations verrouillées sont restaurées depuis le serveur, sans déduction à partir d'un compteur ou d'un ancien brouillon.
- AVAILABLE, PARTIAL et UNAVAILABLE sont présentés explicitement. Une absence historique ne signifie ni succès, ni échec, ni absence d'utilisation.
- Aucun champ privé adverse n'est consulté. Les tests 136.A continuent de vérifier le filtrage serveur ; les tests client vérifient aussi que le panneau d'un autre rôle ne restitue pas la programmation du propriétaire.

## E. Tests et parcours réels

### Vitest et TypeScript

- Suite complète finale : **733 tests réussis, 46 fichiers**, aucun échec ; **17 nouveaux tests** par rapport aux 716 de 136.A.
- TypeScript : `pnpm.cmd exec tsc --noEmit` réussi.
- Tests ciblés effectivement exécutés : nouveaux composants/helpers, projection privée 136.A, récupération des commandes et Mécanicien. Tous sont inclus dans la suite finale.
- Couverture : commandes exactes, cibles invalides/soi/carte cachée, phases, préparation terminée, zéro/inconnu, verrou partagé/plafond, restauration des trois programmations après sérialisation, historique partiel/indisponible, résultat appliqué/sans effet après consommation, confidentialité, double envoi et retransmission de l'enveloppe originale.
- Non-régression incluse : Marché, Mécanicien, view-sync, reconnexions réseau, idempotence, sabotages, économie et orchestrateur.

### Chrome local / Playwright

Dernière exécution complète : **6 scénarios réussis** (Marché, Mécanicien et pouvoirs privés, chacun en desktop et mobile), aucune défaillance finale. Le marqueur Playwright `artifacts/step130/results/.last-run.json` indique `passed`, sans test en échec.

Nouveau scénario exécuté sur **1440 × 900** et **390 × 844**, avec vrai React/Vite, vrai WebSocket et service authoritative. Le proxy transmet les trames réelles ; pour la perte d'ACK, il masque uniquement une réponse effectivement acceptée et ferme le transport. Il n'injecte aucun résultat de commande.

Parcours :

1. Partie officielle mémoire neuve, neuf sessions éphémères, sélection réelle des missions.
2. Stratège : choix de carte, confirmation, envoi, décrément de trois à deux, verrou, fermeture et nouvelle connexion, cible restaurée.
3. Saboteur : choix de carte, confirmation, ACK perdu, resynchronisation, récupération explicite du même commandId ; le serveur confirme un doublon sans nouvelle charge.
4. Entrée au Marché et achat réel de la carte par le Stratège via le pilote réseau ; résultats du Stratège et du Saboteur affichés dans React après reconnexion.
5. Fin de manche par commandes réelles, nouvelle préparation ; sabotage de joueur depuis React, deuxième usage Marché et nouveau verrou, reconnexion avec programmation restaurée.
6. Contrôle de largeur sans débordement dans les deux formats et captures des panneaux.

Le pilote utilise le lanceur mémoire déterministe existant `tests/browser/mechanic-server.mjs`, sans le modifier. Les pilotes réseau utilisés pour terminer les phases se reconnectent explicitement après fermeture des pages ; ils ne cherchent pas à agir depuis les sockets révoqués.

Captures : `artifacts/step136B/desktop/` et `artifacts/step136B/mobile/`, cinq images par format : programmation Stratège, récupération Saboteur, résultats des deux pouvoirs et sabotage joueur. Les captures sont limitées au panneau, sans formulaire de jeton. Inspection visuelle de la capture mobile du sabotage joueur : texte lisible, choix et compteurs accessibles, retour à la ligne correct.

Échecs rencontrés et corrections :

- Une assertion de confidentialité interdisait par erreur le nom d'une carte publique ; corrigée pour vérifier l'absence de programmation privée adverse.
- Premier raccordement JSX absent malgré l'import : corrigé dans main.tsx, puis parcours relancé.
- Le banc tentait d'utiliser des pilotes révoqués après connexion navigateur : refus CONNECTION_REPLACED conforme ; corrigé par fermeture des pages puis reconnexion explicite des pilotes.
- Une exécution du parcours Marché desktop existant a échoué sur l'attente du panneau militaire ; sa relance ciblée a réussi. Cause de cet échec ponctuel non établie, aucun test désactivé ou masqué.

## F. Limites et critères d'acceptation

Les fonctionnalités React des deux pouvoirs et leur restitution réelle après reconnexion sont couvertes. Les règles, charges, prix, catalogue, moteur, protocole et persistance n'ont pas été modifiés.

**Limite empêchant la validation complète :** le cas d'un ancien snapshot sans historique n'a pas été joué dans Chrome. PARTIAL/UNAVAILABLE sont vérifiés en tests React et dans les tests serveur 136.A de restauration/confidentialité. Le lanceur navigateur actuel crée uniquement des parties neuves, au journal disponible. Aucun résultat artificiel n'a été injecté dans React pour prétendre valider ce cas. Un scénario de restauration historique fictif dans le banc navigateur reste à préparer avant clôture exhaustive.

Autres limites : refus de pouvoirs et résultats sans effet sont couverts en automatisation React/serveur, pas par une interaction navigateur dédiée. Aucun nouveau parcours complet des neuf manches n'est revendiqué ici. Le test existant de partie complète reste dans la suite Vitest. La durée intermanches du sabotage de carte invendue reste un arbitrage ouvert antérieur ; aucune expiration n'est présentée ou implémentée.

## G. Isolation

Exclusivement stockage mémoire et identifiants `isolated-browser-*` inédits. Les lanceurs filtrent les variables PostgreSQL et n'offrent aucun fallback vers MAIN/TEST. Aucun accès PostgreSQL partagé, aucune partie persistante consultée/modifiée, aucune migration, aucune installation.

Le scheduler n'a pas été raccordé ou activé dans les lanceurs historiques. Les tests de scheduler préexistants utilisent uniquement leur banc isolé.

MAIN : port 3000/PID 7336 ; TEST : port 3001/PID 5860 ; client historique : port 5173/PID 18360, relevés avant les essais. Aucun de ces processus n'a été arrêté ou redémarré. Les lancements Playwright ferment leurs seuls enfants serveur/client, suppriment leurs fichiers de sessions temporaires et vérifient la libération de 3102/5174.

Contrôle réseau final : 3102 et 5174 libres ; 3000/3001/5173 toujours en écoute avec les mêmes PID. L'inspection complémentaire des processus via CIM a d'abord été refusée dans le bac à sable, puis a réussi hors bac à sable : aucun processus Node correspondant aux lanceurs isolés ou à Playwright ne subsiste. Aucune ligne de commande ou session n'a été affichée.

Arrêt après cette étape ; validation explicite attendue avant toute suite, migration ou activation sur MAIN/TEST.
