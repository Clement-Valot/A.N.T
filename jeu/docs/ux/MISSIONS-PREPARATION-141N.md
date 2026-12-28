# 141.N — Missions et fin de préparation : React / authoritative

Date : 4 novembre 2026. **Lot implémenté, vérifié et présenté pour validation.** 141.O non engagée.

## 1. Résultat

- Sélection de missions et clôture personnelle de préparation avec récapitulatif, confirmation irréversible, pending et protection contre doubles envois.
- Envoi par le mécanisme existant CommandRecovery : même commandId, payload et version lors de la récupération explicite après ACK perdu.
- Projection additive `decisionDeadline` autorisée par141N-R1, date ISO issue du snapshot ; compte à rebours indicatif sans transition locale.
- Neuf pages Chrome réellement connectées et pilotées pour ces deux segments, desktop puis mobile ; refus de version, ACK perdu et reconnexion sur les deux commandes.
- **1 076 tests Vitest réussis dans61 fichiers**, TypeScript sans émission réussi ; **2 parcours Chrome finaux réussis**. Aucun échec restant dans ces vérifications.

Ce n'est ni une campagne navigateur de neuf manches ni une validation du déploiement persistant. Aucun des cinq pouvoirs encore manquants n'a été implémenté.

## 2. Préflight et sources

Sources confrontées : audit141.M, plans141.A/C, rapport141.L, arbitrages138, rapports139.A/B/C, journal LOCKED, contratM2.2, GameState/commandes/projection, protocole, service/CAS/deadlines/scheduler mémoire, React et tests correspondants. Le cahier V1 autonome demeure non localisé ; son original absent n'est pas présenté comme relu.

Le STOP initial était un besoin de contrat d'affichage : GameView ne transmettait aucune échéance, tandis que141.M demandait une extension validée avant compteur. **141N-R1 a levé ce point**, avec `expiresAt:string` (et non le nombre proposé initialement). La décision est inscrite au journal. Aucun arbitrage supplémentaire de gameplay nécessaire.

### Missions

`dealMissionDrafts` produit les offres privées : trois missions, quatre pour l'Officier. Les nouvelles offres sont admissibles depuis139.A. `selectMissionDraft` impose deux missions distinctes de l'offre propre, au plus une collective, puis verrouille. Neuf verrous conduisent à ROUND_START puis PREPARATION via l'orchestrateur.

Le délai commun90s et le tirage uniforme parmi les paires admissibles restent ceux de139-R4/138-R1. `selectTimedOutMissions` utilise le validateur authoritative et une source serveur injectable. L'heure est préparée avec le candidat puis persistée avec le commit ; pas de date créée à la consultation. Une sélection commise n'est jamais remplacée par un timeout/rejeu.

### Préparation

La commande existante est **PASS_PREPARATION**, pas READY/END_PREPARATION. `passPreparation` marque le joueur prêt ; tous les pouvoirs déjà programmés sont conservés. Ready ferme ses nouvelles programmations ; le dernier ready provoque `enterMarket`. Avoir joué un pouvoir n'est pas équivalent à avoir terminé sa préparation.

Le délai commun30s et `timeoutPreparation` restent inchangés : passage des décisions restantes, sans cible/pouvoir automatique inventé. Les charges et effets déjà programmés ne sont ni remboursés ni consommés une seconde fois par le PASS. Régressions104/105 et tests pouvoirs/sabotages restent conservés et verts.

### Concurrence et absence

P5 reste appliquée : premier CAS valide gagnant, une commande manuelle tardive peut gagner avant le commit du timeout. Un compteur client à zéro n'est donc pas une preuve que le fallback a été enregistré. L'UI ne bloque ni n'effectue une transition de phase sur la seule base de son horloge locale.

## 3. Contrat decisionDeadline et source réelle

Dans `packages/protocol/src/index.ts` :

```ts
decisionDeadline?: {
  phase: "MISSION_DRAFT" | "PREPARATION";
  round: number;
  expiresAt: string;
};
```

La source existe réellement : **`GameState.deadlines.window.expiresAt`**, disponible dans `projectGameView`. Cette valeur est une date absolue en millisecondes dans le snapshot interne ; la projection la convertit en ISO via `new Date(...).toISOString()`. Aucun Date.now dans la projection, aucune nouvelle source temporelle, aucun changement des fenêtres ou du scheduler.

Garde de projection : identité du destinataire disponible, phase autorisée, fenêtre correspondant à la partie/manche/phase, scopePHASE, dates et durée numériques cohérentes et convertibles. Si ces faits fiables manquent, le champ est omis. Il n'est pas ajouté à MARKET, MILITARY_PROGRAMMING, TRUTH_PHASE ou GAME_ENDED.

Seuls phase, round et expiresAt sont transmis. Aucun nonce, génération, identifiant de fenêtre, tableau de décisions, état de réponse adverse ou mission adverse. Tous les participants partagent la même date commune ; leur décision propre demeure dans own.

Un ancien snapshot sans fenêtre reste sans échéance projetée. Aucun délai déduit/rétroactif, aucune migration. Ancien client : champ optionnel ignoré ; nouvelle UI sur ancienne projection : «Échéance indisponible — aucun décompte estimé». Les versions de couverture/désinformation/Ordre public restent inchangées.

## 4. Parcours avant/après

| Point | Avant | Après |
|---|---|---|
| Choix missions | Offre privée, deux choix et envoi direct | Même offre, deux choix distincts et au plus une collective pour activer la confirmation ; serveur reste validateur définitif |
| Confirmation | Bouton direct sans récapitulatif séparé | Récapitulatif nominatif et confirmation irréversible ; retour au choix possible avant envoi |
| Pending | Pas de capture récupérable de ces intentions | Capture immédiate de l'enveloppe dans CommandRecovery ; garde générale et garde locale double clic |
| Fin préparation | Envoi direct | Confirmation expliquant maintien des pouvoirs programmés et fermeture des nouvelles programmations |
| Refus | Erreur globale | Message dans le panneau ; nouvelle confirmation après resynchronisation, aucun faux succès |
| Reconnexion | Décision propre restaurée mais pas récupération originale | Décision authoritative restaurée et reprise explicite de l'enveloppe exacte ; aucun renvoi automatique |
| Échéance | Absente de GameView | Date persistée projetée et secondes restantes indicatives ; reconnecter ne renouvelle rien |
| Zéro | Aucun affichage | «Échéance atteinte — synchronisation serveur attendue» ; pas de faux verrou, fallback ou changement de phase local |

Les choix temporaires sont réinitialisés par phase/manche/partie ; le changement de joueur/remontage de session les réinitialise également. Une décision verrouillée est affichée depuis la projection propre, jamais depuis le seul brouillon. Hors draft, les missions sélectionnées et leur accomplissement restent visibles.

Les styles existants de cartes, panneaux militaires et confirmations sont réutilisés ; aucune refonte ni modification de CSS. Les missions adverses, les identités cachées et les programmations adverses ne sont jamais utilisées pour construire les choix.

## 5. Commandes incertaines, CAS et défaut reproduit

`SELECT_MISSIONS` et `PASS_PREPARATION` passent désormais par `sendRecoverableCommand` dans `submitCommand`. Le payload est vérifié contre la vue propre courante avant capture. La garde CommandRecovery capture immédiatement, empêchant une seconde intention même avant le prochain rendu React.

Après coupure : enveloppe conservée en mémoire, resynchronisation explicite, vue authoritative puis récupération originale. Une vue verrouillée ne suffit pas à inventer un ACK. Le reçu correspondant règle l'intention ; le serveur peut répondre duplicate même si la phase a avancé. Les vues anciennes restent filtrées par le mécanisme gameVersion/session existant.

**Défaut supplémentaire réellement reproduit en Chrome avant son correctif :** le dernier PASS de préparation pouvait laisser `marketPassPending` vrai après son ACK, affichant «Action Marché en cours…» à l'entrée de MARKET. Le test a été enrichi d'une assertion sur le bouton «Passer mon tour» du dernier joueur : échec constaté dans `artifacts/step141N/pending-reproduction/`. Correction ciblée : lors du règlement d'une des deux commandes141.N, recalculer ce pending à partir des gardes encore actives. L'assertion reste dans le scénario et passe en desktop/mobile après correction.

Les lacunes initiales de confirmation/récupération ont été constatées par lecture du chemin direct ; aucune exécution rouge de l'ancien client complet n'est revendiquée pour elles. Le test rouge ci-dessus est une reproduction exécutée distincte.

Limite conservée : CommandRecovery est en mémoire de page ; un rechargement complet restaure les décisions serveur, pas une enveloppe incertaine stockée durablement. Aucun stockage de jetons ou nouveau mécanisme réseau n'a été ajouté.

## 6. Tests exécutés

| Vérification | Résultat |
|---|---|
| Premier ciblage : stage serveur/client, deadlines, mission-timeout139 | **70/70** |
| WebSocket réseau existant et nouveau scénario141.N, après arrêt de Chrome | **17/17** |
| Suite complète finale `pnpm.cmd exec vitest run` | **1 076/1 076**,61 fichiers, aucun échec,23,01s |
| `pnpm.cmd exec tsc --noEmit` final | Réussi, aucune émission |
| Playwright final stage.browser, desktop/mobile | **2/2**,37,2s, avec assertion du pending résiduel conservée |

**22 nouveaux tests Vitest** :13 projection/serveur,8 client/helper/récupération,1 scénario réseau ajouté. Deux nouveaux parcours Chrome hors comptage Vitest.

### Assertions et couverture

- Projection : dateISO commune exactement issue du snapshot, seuls trois champs, absence de décisions internes, stabilité après verrou/reconnexion/sérialisation/restauration et date dépassée ; omission sur historique et fenêtres incohérentes ou phases interdites.
- Client : paires valides/invalides, unicité, collective, état verrouillé, PREPARATION ready, pending, données propres, date absente/malformée ou décalée de manche, zéro sans prolongation ; capture unique et récupération du même raw pour les deux commandes, isolation de session.
- Réseau réel3102 : neuf sessions, date commune, ACK de missions ignoré côté client puis fermeture/reconnexion/rejeu duplicate, progression des autres par expiration à horloge contrôlée, date de préparation conservée, PASS rejoué, progression MARKET sans deuxième revenu et absence de métadonnées privées dans les trames.
- Tests existants139.B conservés : uniformité de toutes les paires admissibles, refus sans mutation, deadline immuable, premier CAS gagnant, timeouts répétés/concurrents, ancien callback, historiques impossibles explicites, reconnexion et neuf absents. Tests scheduler/deadlines, régressions pouvoirs et CAS passent dans la suite complète.
- Chrome réel : neuf pages authentifiées sur une partie éphémère officielle créée par le serveur, scheduler mémoire explicitement activé avec durées inchangées ; tous les choix et tous les PASS viennent des formulaires React, aucun bot n'exécute ces décisions. Les rôles/armées/missions proviennent du serveur réel.
- Pour chaque commande du joueur témoin : une commande concurrente d'un autre onglet provoque VERSION_CONFLICT réel ; nouvelle confirmation, double clic, ACK accepté perdu au transport, reconnexion et récupération avec enveloppe identique/duplicate. Trois enveloppes observées : refusée, acceptée, retransmission de l'acceptée. Les dates avant/après reconnexion sont égales.
- Aucune erreur JavaScript de page ; contrôle du débordement horizontal des neuf pages. Le dernier PASS atteint MARKET et libère l'indicateur pending.

Les expirations accélérées et courses de timeout sont testées par horloge contrôlée en Vitest/réseau. **Chrome ne prétend pas attendre l'expiration90s/30s** : il termine les deux segments avant échéance. La suite complète inclut des parcours neuf manches moteur/service, mais **aucune partie complète neuf manches dans Chrome n'est revendiquée dans141.N**.

### Incidents de vérification conservés et corrigés

1. PowerShell a refusé le shim pnpm.ps1 ; utilisation de pnpm.cmd sans modification de politique. L'accès au verrou de cache utilisateur de pnpm a nécessité les autorisations d'exécution hors sandbox demandées par outil.
2. Une première tentative réseau lancée pendant Chrome a rencontré EADDRINUSE sur3102. Aucun serveur existant arrêté ; tests relancés séquentiellement après fermeture du banc Chrome,17/17.
3. Première passe Chrome : pilotage d'un onglet concurrent resté en arrière-plan bloqué. Le scénario met désormais au premier plan l'onglet réellement piloté, y compris pendant le conflit. Relances desktop puis desktop/mobile réussies.
4. Nouvelle assertion pending : échec réel décrit §5, correction client minimale, nouvelle passe finale2/2.

Aucun test supprimé, désactivé, transformé en échec attendu ou affaibli.

## 7. Captures et preuves visuelles

Six captures dans `artifacts/step141N/{desktop,mobile}/` :

- `01-missions-confirmation.png` : paire et confirmation, décompte visible.
- `02-refusal.png` : refus authoritative/version.
- `03-ready-reconnected.png` : préparation verrouillée et restaurée après perte d'ACK.

[Confirmation mobile](../../artifacts/step141N/mobile/01-missions-confirmation.png) ; [préparation reconnectée desktop](../../artifacts/step141N/desktop/03-ready-reconnected.png). Ces deux images ont été inspectées : contenu lisible, boutons accessibles, présentation sombre existante conservée. Mobile émulé390×844 et desktop1440×900, pas de téléphone physique revendiqué.

Résultat final Chrome : `artifacts/step141N/verified-results/`. Les résultats intermédiaires et la reproduction rouge restent séparés dans results/recheck/final-results/pending-reproduction. Aucune nouvelle trace contenant des sessions n'est publiée ; aucune capture de formulaire de connexion avec jeton.

## 8. Fichiers créés/modifiés

Créés :

- `apps/client/src/StageDecisionPanel.tsx` : commandes de ces deux phases, panneaux/confirmation/horloge indicative.
- `apps/client/src/stage-decision.test.tsx` :8 tests ciblés.
- `apps/server/src/stage141.test.ts` :13 tests de projection/stabilité/compatibilité.
- `tests/browser/stage.browser.mjs` : neuf pages React desktop/mobile, réseau réel et nettoyage.

Modifiés :

- `packages/protocol/src/index.ts` : extension optionnelle validée.
- `packages/game-core/src/index.ts` : seule projection additive de date ; aucune règle moteur modifiée.
- `apps/client/src/main.tsx` : intégration des panneaux, routage récupérable des deux commandes, messages et libération du pending.
- `apps/server/src/official-market-network.test.ts` : scénario141.N.
- `docs/decisions/DECISION-LOG.md` : enregistrement de141N-R1 approuvée.
- `docs/ux/MISSIONS-PREPARATION-141N.md` : présent rapport, remplace le préflight en attente devenu caduc.

Captures/résultats générés sous artifacts/step141N. Aucun fichier scheduler, modèle de snapshot, catalogue, économie ou autre pouvoir modifié. Aucune nouvelle dépendance.

## 9. Isolation et état final

Contrôle final en lecture seule des listeners :

| Port | État observé |
|---|---|
|3000 MAIN|Écoute,PID7336|
|3001 TEST|Écoute,PID5860|
|5173 client historique|Écoute,PID18360|
|3102/5174|Aucun listener après les tests|

Les PID historiques correspondent aux valeurs précédemment connues ; aucun arrêt/redémarrage de ces instances n'a été exécuté. Le contrôle filtré des processus Node de lanceurs isolés, Vitest et Playwright ne retrouve aucun processus résiduel. Les harnais ferment leurs propres enfants par IPC et vérifient la libération des deux ports ; pas d'arrêt global des processusNode.

Aucun accès PostgreSQL partagé, aucune lecture/modification des parties réelles, aucune migration. Les lanceurs Chrome excluent les variables de connexion PostgreSQL, le stockage est InMemoryGameRepository et les routes réseau du navigateur sont limitées à127.0.0.1:3102/5174, sans fallback MAIN/TEST. La suite SQL existante utilise son stockage simulé isolé, pas une base réelle.

Aucun scheduler historique activé ou modifié, aucune coordination multiprocessus ajoutée, aucun secret affiché dans le compte rendu.

## 10. Limites et arrêt

- Décompte indicatif fondé sur l'horloge du navigateur ; un décalage local peut affecter les secondes affichées, pas l'échéance ni la validation serveur. Pas de nouveau protocole de synchronisation d'horloge.
- Historique sans deadline : absence explicite, pas d'activation ou réparation rétroactive. Ancienne offre impossible : traitement139.B existant, pas de nettoyage silencieux.
- Les capacités manquantes, la récupération des autres commandes, la campagne complète neuf clients et le déploiement persistant restent hors lot.
- Les cinq autres scripts/pouvoirs non concernés ne sont pas recertifiés dans Chrome par ce lot ; leurs tests Vitest existants passent.

**Arrêt après141.N. Validation explicite attendue ; 141.O non engagée.**
