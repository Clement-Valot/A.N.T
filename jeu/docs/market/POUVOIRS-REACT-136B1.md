# Étape 136.B.1 — Restauration des historiques privés dans Chrome

## Conclusion proposée

Les quatre scénarios obligatoires A–D sont réussis dans Chrome, sur desktop et mobile. **Proposition : 136.B TERMINÉE**, sous réserve de la validation explicite de l'utilisateur. Cette proposition ne constitue pas une validation à sa place. Étape 137 non engagée.

Les essais passent par des fichiers de snapshot JSON fictifs, la restauration existante du banc mémoire, la projection du moteur, le service réseau authoritative et le véritable client React. Aucun objet GameView n'est fabriqué ou injecté dans React.

## Sources et périmètre

Sources relues : [contrat privé 136.A](POUVOIRS-PRIVES-136A.md), [rapport 136.B](POUVOIRS-REACT-136B.md), types `OwnMarketPowersView` du protocole, tests de compatibilité/restauration de `market-powers-private.test.ts`, projection `market-power-history.ts`, `restoreOrCreateLocalTestGame`, accès de restauration de `createIsolatedServer`, garde-fous du scheduler isolé et parcours `market-powers.browser.mjs`.

Aucun fichier de production modifié. Aucun changement React, contrat, règle, coût, charge, catalogue, schéma ou scheduler. Seulement des fixtures, tests et ce rapport.

## Provenance et structure des fixtures

`apps/server/src/market-powers-legacy.fixture.ts` construit neuf joueurs fictifs `player-1` à `player-9` depuis la factory locale existante, avec catalogue officiel explicite, graine 133 et attribution déterministe. Les parties ont des identifiants inédits `isolated-browser-legacy136b1-*`, générés pour chaque essai.

La sélection des missions est isolée du scénario par positionnement initial en ROUND_START/manche 0 puis `beginRound`, comme dans les fixtures existantes. Ensuite une première manche est réellement terminée par PASS_PREPARATION, PASS_MARKET, EXERCISE, PASS_ACCUSATION et STRATEGIST_PASS, avec l'orchestrateur réel. Cela laisse les invendus officiels visibles dans la préparation suivante ; aucune carte n'est introduite artificiellement.

### A. Format ancien, historique absent

En préparation de manche 2, les fonctions moteur réelles programment une planification du Stratège et un sabotage de joueur. Elles consomment leurs charges et créent les verrous/marqueurs normaux. La fixture retire ensuite uniquement le champ ajouté en 136.A, `private.marketPowerHistory`, pour représenter le format antérieur.

Le snapshot garde les faits réellement connus : cible actuelle du Stratège, deux charges restantes, jetons/usages/verrous du Saboteur et sa cible joueur non consommée. Les résultats passés ne sont pas reconstruits.

Attendu après restauration : UNAVAILABLE, historique et programmations documentées vides, cibles runtime connues encore visibles à leur seul propriétaire. Le texte « Historique indisponible : aucun résultat ancien ne peut être déduit » est explicite ; aucun succès n'est annoncé.

### B. Format ancien enrichi, historique partiel

À partir de cet état sans journal, le scénario termine réellement la manche 2. Il programme à nouveau les deux pouvoirs en préparation de manche 3. C'est l'observateur existant du moteur qui initialise un journal `complete:false` : la fixture ne compose aucune entrée ou résultat à la main.

L'achat réel de la carte par le Stratège en manche 3 enregistre APPLIED/PURCHASE et une économie personnelle de 1. Le sabotage joueur reste non consommé, son résultat est null. Le journal contient une seule activation connue de manche 3 par propriétaire ; aucune activation de manche 2 n'est inventée. Les charges du Stratège sont désormais 1 ; les compteurs du Saboteur reflètent ses usages réellement effectués.

Attendu après restauration : PARTIAL, fait enregistré affiché et mention explicite que les résultats anciens manquants sont indisponibles. Le Saboteur ne reçoit pas l'économie personnelle du Stratège.

## Preuve du chemin de restauration réel

Le test `tests/browser/legacy-power-server.test.mjs` est un vrai test Vitest :

1. Construction des deux états fictifs par les fonctions existantes du moteur.
2. Écriture exclusive des fichiers `unavailable.snapshot.json` et `partial.snapshot.json` dans un répertoire temporaire privé créé avec `mkdtemp`.
3. **Lecture réelle** de ces fichiers via `readFile`, puis `JSON.parse`.
4. Passage dans `restoreOrCreateLocalTestGame` : `created:false` exigé ; état identique, sans création ni remplacement du catalogue.
5. Restauration via **l'accès de test existant** `createIsolatedServer(...).testing.restore`, exclusivement dans son dépôt mémoire privé.
6. Assertions de compatibilité et de projection : absence/partialité, charges, résultats, confidentialité, snapshot inchangé après lecture.
7. Écoute sur 127.0.0.1:3102 ; connexion du vrai client Vite 5174 dans Chrome.
8. Réception des GameViews par le vrai WebSocket et rendu React.

En exécution Vitest ordinaire, le même test contrôle ces deux états en mémoire sans ouvrir de port. En exécution Playwright, un processus Vitest enfant explicite ouvre le réseau et attend le signal de fin. Aucune attestation de runtime Vitest n'est falsifiée, aucun accès de restauration n'est ajouté au serveur, aucune route d'administration ou nouvelle commande n'est créée.

L'accès de restauration préexistant étant lié au banc scheduler de tests, ce banc est activé **uniquement dans l'instance mémoire autorisée**, avec `ControlledClock` figée à 1000 et sans échéance de phase dans les anciens snapshots. Aucun timer de jeu ne progresse. Le scheduler historique reste désactivé et inchangé. Le propriétaire unique de l'instance isolée est conservé.

## Résultats navigateur

Commande :

```powershell
pnpm.cmd exec playwright test legacy-powers.browser.mjs --output artifacts/step136B1/results
```

| Scénario | Desktop 1440 × 900 | Mobile 390 × 844 |
|---|---|---|
| A — Historique indisponible, Stratège et Saboteur | Réussi | Réussi |
| B — Historique partiel, faits connus et absents | Réussi | Réussi |
| C — Déconnexion/reconnexion de chaque propriétaire | Réussi | Réussi |
| D — Joueur témoin, puis sa reconnexion | Réussi | Réussi |

**4 tests Playwright réussis, aucun échec final, 32,3 secondes.** Chaque test couvre deux propriétaires et un joueur témoin ; les GameViews réellement reçues sont inspectées en plus des assertions DOM.

Assertions significatives :

- UNAVAILABLE/PARTIAL reçus du serveur et libellés visibles dans l'historique ouvert.
- Nombres d'entrées exacts : zéro ou une ; journal partiel limité à la manche 3.
- Cible runtime et charges conservées dans le cas ancien ; cible du Saboteur non consommée.
- Résultat Stratège APPLIED/1 pièce/manche 3 dans le cas partiel ; aucun résultat déclenché inventé pour le Saboteur.
- Égalité de **toute la vue own**, dont les pouvoirs, avant/après reconnexion ; phase et manche stables.
- Version augmentée exactement de deux pour la déconnexion/reconnexion publique ; aucune nouvelle commande de jeu envoyée.
- Aucun `marketPowers` dans la vue privée du joueur témoin ; aucun journal dans le public, aucun type de programmation adverse, aucune cible privée dans son `own` ; mêmes contrôles après reconnexion.
- Aucun panneau de pouvoirs chez le joueur témoin ; aucune erreur JavaScript `pageerror` ; aucun débordement horizontal majeur dans les deux formats.

Les interceptions réseau servent seulement à restreindre les destinations et à provoquer une fermeture réelle du transport. Elles retransmettent les trames intactes, sans résultat simulé.

## Captures et traces conservées

`artifacts/step136B1/` contient :

- **16 PNG** : pour chaque format et chaque état historique, panneaux du Stratège et du Saboteur avant et après reconnexion.
- Quatre `verification.json` synthétiques : scénario, viewport, lecture/restauration réelles, stabilité propriétaire, confidentialité après reconnexion, zéro erreur JavaScript, zéro commande de jeu.
- `results/.last-run.json` : statut final `passed`, aucune défaillance.

Exemples : `mobile/unavailable/strategist-reconnected.png`, `desktop/partial/strategist-loaded.png`, `mobile/partial/saboteur-reconnected.png`. Inspection visuelle de la capture mobile UNAVAILABLE après reconnexion : cible connue conservée, historique explicitement indisponible, pas de résultat fabriqué, texte lisible.

Pas de trace Playwright réseau brute : elle contiendrait les jetons éphémères d'authentification. Les captures sont limitées aux panneaux après connexion, sans formulaire de jeton. Les snapshots et fichiers de sessions temporaires sont supprimés après arrêt ; les sorties brutes des lanceurs ne sont pas publiées.

## Tests et corrections

| Vérification | Résultat |
|---|---|
| Test mémoire de restauration, ajouté | 1 réussi, couvre les deux formats |
| Passage ciblé restauration/projection privée/React/récupération | **49 réussis** |
| Suite complète Vitest | **734 réussis, 47 fichiers, aucun échec** |
| `pnpm.cmd exec tsc --noEmit` | Réussi |
| Chrome / Playwright historique | **4 réussis** |

Échecs intermédiaires conservés dans l'historique d'exécution, corrigés sans désactiver de test :

- Fixture initiale : mauvaise sélection de cible (objet MarketSlot au lieu de son `cardInstanceId`) ; correction de la fixture. Les cartes visibles sont préparées par un vrai premier cycle de manche.
- Assertion de reconnexion initiale : version supposée inchangée ; le moteur incrémente normalement la version sur chaque changement de présence. L'assertion exige maintenant +2 et l'égalité intégrale des données privées, phase et manche conservées.

Aucun défaut de production n'a été reproduit. Aucun ajustement React, moteur ou protocole n'a été nécessaire.

## Fichiers créés

- `apps/server/src/market-powers-legacy.fixture.ts` : constructeur de snapshots techniques, importé uniquement par les tests.
- `tests/browser/legacy-power-server.test.mjs` : assertions mémoire et passerelle de restauration réseau dans le runtime Vitest autorisé.
- `tests/browser/legacy-powers.browser.mjs` : contrôles réels Chrome, captures et nettoyage.
- Ce rapport.

## Isolation, nettoyage et limites

Aucun accès PostgreSQL partagé, aucune donnée MAIN/TEST utilisée, aucune migration, installation, modification de partie persistante, règle ou économie. Variables PostgreSQL écartées des processus enfants ; aucun fallback vers 3000/3001. Profils Chrome éphémères, sessions neuves, dépôt InMemory exclusivement.

Les lancements sont explicites sur 3102/5174, avec vérification préalable des ports. Le test ferme les contextes Chrome, envoie l'arrêt IPC au client, signale l'arrêt au serveur Vitest, attend leurs codes de sortie 0, supprime ses seuls fichiers temporaires et vérifie la réouverture possible des deux ports. La suite complète termine également ses serveurs isolés.

Les PID protégés relevés avant les essais : MAIN 3000/7336, TEST 3001/5860, client historique 5173/18360. Contrôle final après les suites : ces trois ports écoutent toujours avec les mêmes PID ; aucun listener sur 3102/5174. La lecture CIM filtrée ne trouve aucun processus Node du serveur de restauration, de Playwright ou des lanceurs isolés restant. Aucun arrêt ou redémarrage demandé aux processus protégés.

Limites : fixtures représentatives du format antérieur à 136.A, pas copie de sauvegardes réelles ; aucune certification d'une sauvegarde corrompue ou d'une version future inconnue. Aucun test PostgreSQL réel revendiqué. Le parcours des neuf manches et les autres commandes ne sont pas réexécutés dans Chrome ici ; leur suite Vitest reste réussie. Ces limites ne laissent pas de scénario A–D demandé non couvert.

**Arrêt pour validation. Proposition 136.B TERMINÉE ; aucune activation sur MAIN/TEST et aucune étape 137.**
