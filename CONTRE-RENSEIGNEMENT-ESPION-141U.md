# 141.U — Contre-renseignement de l'Espion dans React

Date : 6 novembre 2026. **Implémentation et vérifications terminées, proposées pour validation utilisateur. STOP avant 141.V.** Aucun verdict de certification globale du MVP navigateur.

## 1. Reprise 141U-R1 et contrat vérifié

La projection et le panneau préparés avant le STOP ont été conservés et relus, sans réimplémentation. Le lanceur **pnpm.cmd** a été utilisé conformément à 141U-R1. Aucun changement d'ExecutionPolicy, aucun Bypass et aucune désactivation de protection. L'accès au verrou du cache pnpm hors sandbox a été demandé normalement et autorisé ; aucune installation.

Sources : audit 141.T, audit 141.M, plan 141.C, rapport 141.Q, `docs/technical/M2.6.1-intel-role-countermeasures.md`, décision Espion du journal LOCKED, fonctions moteur, protocole, projections, React et tests existants. Le cahier V1 autonome reste non localisé ; sa lecture originale n'est pas revendiquée.

`SPY_COUNTER_INTEL {targetPlayerId}` appelle `spyPrepareCounterIntel` :

- SPY, PREPARATION, avant PASS_PREPARATION ou fallback équivalent.
- Tout joueur existant est admissible, **soi-même inclus**.
- Une charge par partie, consommée immédiatement ; aucun coût en pièces ou énergie.
- Le premier Intel visant le joueur protégé est bloqué, sauf s'il était déjà bloqué par JAMMER. La protection ne bloque pas tous les Intel suivants.
- Priorité inchangée : JAMMER → contre-renseignement → couverture Agent Double → désinformation → vérité. Le Réseau clandestin traverse la même chaîne.
- Une protection inutilisée expire au changement de manche, sans remboursement. La charge ne se recharge pas.
- Le timeout de préparation ne programme pas de pouvoir ; il conserve une programmation déjà acceptée et passe la préparation.
- Aucun renseignement bloqué n'est livré au carnet. Aucune provenance de contre-mesure n'est ajoutée au client.

La résolution métier, les durées, charges, coûts et versions de règles n'ont pas été modifiés.

## 2. Lacunes initiales et corrections

Avant : formulaire inline, pas de confirmation explicite, cible locale perdue à la reconnexion, charge/verrou non projetés et envoi direct non récupérable.

Après : panneau privé réutilisant le style militaire existant, sélection des joueurs publics, confirmation explicite, charge connue ou indisponible, verrou et cible acceptée provenant du serveur, pending commun, refus compréhensibles et garde contre doubles clics. Le panneau reste visible en préparation après acceptation pour restituer la décision.

L'envoi passe par `submitCommand` et **CommandRecovery existant** : aucune seconde mécanique réseau. La capture est synchrone avant l'envoi et interdit une nouvelle intention pendant l'incertitude. Le rejeu explicite conserve commandId, payload et expectedGameVersion originaux. Le résumé vient de GameView, pas d'une déduction sur les ressources ou le carnet. Le message d'acceptation est réservé à l'ACK ; une vue reçue avant ACK peut déjà montrer la décision authoritative tout en maintenant la récupération en attente.

Les messages sont effacés au changement de partie, manche ou joueur et lors d'une reconnexion. Les confirmations sont invalidées par changement de version, phase, connexion ou manche. Une phase non autorisée masque le panneau ; une enveloppe ancienne reste récupérable pour établir son résultat, sans reprogrammer sous un nouvel identifiant.

## 3. Extension privée additive

```ts
own.spyCounterIntel?: {
  chargesRemaining: number | null;
  usedThisRound: boolean | null;
  targetPlayerId: PlayerId | null;
  canProgram: boolean;
}
```

Les faits existent déjà dans `private.intelRole`. Aucun nouveau GameState, journal de résultat, migration ou reconstruction historique. `canProgram` est projeté à partir de la phase, ready, charge connue et verrou.

**Non exposé :** `spyProtectionConsumed`, tentative interceptée, source, type ou résultat effectif de l'interception. Le fait que la protection ait bloqué un renseignement ne modifie pas ce contrat privé. Le test compare le rendu avant/après modification du seul indicateur interne de consommation.

Le Réseau clandestin conserve son champ distinct `spyClandestine`. La couverture personnelle de l'Agent Double n'est pas utilisée pour représenter cette protection.

## 4. Fichiers créés et modifiés

| Fichier | Objet |
|---|---|
| `packages/protocol/src/index.ts` | Champ privé optionnel |
| `packages/game-core/src/index.ts` | Projection uniquement ; résolution inchangée |
| `apps/client/src/SpyCounterIntelPanel.tsx` | Panneau, sélection, confirmation, rendu et erreurs |
| `apps/client/src/main.tsx` | Intégration submitCommand, ACK, récupération et remise à zéro des messages |
| `apps/client/src/counter-intel.test.tsx` | 14 tests client |
| `apps/server/src/counter-intel141.test.ts` | 19 tests métier/projection/service |
| `apps/server/src/official-market-network.test.ts` | Un scénario WebSocket 141.U apparié, tests antérieurs conservés |
| `tests/browser/counter-intel.browser.mjs` | Parcours réel décliné desktop/mobile, lanceurs isolés existants |
| `docs/ux/CONTRE-RENSEIGNEMENT-ESPION-141U.md` | Présent rapport |

Artefacts : six captures dans `artifacts/step141U/desktop/` et `artifacts/step141U/mobile/`. Les anciens tests n'ont pas été supprimés, désactivés ni affaiblis.

## 5. Matrice de confidentialité

| Observation | Espion propriétaire | Cible / tiers | Preuve |
|---|---|---|---|
| Charge, verrou, cible | Propres faits connus projetés | Champ absent | Tests projection, réseau et Chrome |
| Interception consommée | Aucun champ ni résultat ajouté | Aucune programmation adverse ajoutée | Vue/rendu propriétaire inchangés à consommation seule |
| gameVersion | Un incrément existant pour activation | Même version entre deux choix secrets équivalents | Tests service et réseau appariés |
| ACK | Résultat et vue propres ; cible choisie légitimement connue | Aucun ACK privé redistribué ; refus des commandes tiers comparables | Service, réseau, transport existant |
| Messages | Vue puis résultat ; replay reconnu | Traces identiques entre cible A/B, même ordre et nombre | Comparaison des messages réseau après acceptation, rejeu et reconnexion |
| Événements / historiques | Aucun historique d'interception ajouté | Aucun nouveau message public d'événement | Contrat ServerMessage inchangé, traces complètes comparées |
| Reconnexion / snapshot | Charge et cible restaurées | Toujours aucune donnée Espion adverse | Sérialisation, service, WebSocket et Chrome |

Le test réseau compare notamment un joueur ciblé dans un monde et non ciblé dans l'autre, avec les mêmes acteurs connectés. Les vues et ACK de refus des observateurs, traces d'acceptation/rejeu et vue après restauration sont comparés après normalisation du seul gameId fictif. Le commandId n'est enregistré qu'une fois ; le replay n'entraîne pas de nouvelle diffusion de mutation.

Portée : ces comparaisons portent sur les données et séquences des scénarios testés. Elles ne constituent pas une preuve d'absence de tout canal temporel ni de toute inférence depuis un renseignement que le joueur aurait lui-même demandé. Aucune nouvelle indication d'interception n'est exposée par ce lot.

## 6. Tests effectivement exécutés

| Vérification | Résultat final |
|---|---|
| Vitest ciblés 141.U + clandestin | **74/74**, quatre fichiers : 19 moteur/service U, 14 client U, 22 serveur Q et 19 client Q |
| Suite complète finale | **1 317/1 317**, 73 fichiers, aucun échec |
| Nouveaux tests Vitest | **34** : 33 ciblés et un réseau |
| TypeScript sans émission | **Réussi**, code de sortie 0 |
| WebSocket réel | **28/28** dans la suite : 25 official-market-network, trois reconnection-network |
| Chrome 141.U | **2/2**, desktop 1440×900 et mobile 390×844, relance finale réussie |
| Chrome non-régression clandestin | **2/2**, desktop/mobile, lors du premier passage |

Commandes utilisées :

```powershell
pnpm.cmd exec vitest run apps/server/src/counter-intel141.test.ts apps/client/src/counter-intel.test.tsx apps/server/src/clandestine141.test.ts apps/client/src/clandestine.test.tsx
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec vitest run
pnpm.cmd exec playwright test tests/browser/counter-intel.browser.mjs tests/browser/clandestine.browser.mjs
pnpm.cmd exec playwright test tests/browser/counter-intel.browser.mjs
```

Les 28 tests réseau sont compris dans les 1 317, pas additionnés une seconde fois. La suite complète finale a été relancée après stabilisation des fichiers et réussite Chrome ; TypeScript et les ciblés ont également été relancés après les dernières corrections de code.

### Scénarios métier et robustesse

- Activation sur soi-même et autre joueur, charge immédiate, ressources monétaires inchangées.
- Deux tentatives Intel : première bloquée, suivante résolue ; couverture appliquée seulement sur la tentative non bloquée.
- JAMMER laisse la protection inutilisée ; clandestin et militaire empruntent la même priorité.
- Aucun Intel : aucune tentative/livraison créée, protection non consommée, charge néanmoins perdue au changement de manche.
- Refus mauvaise phase, ready, mauvais rôle, cible absente, charge épuisée, répétition : état inchangé.
- Timeout sans programmation n'en invente pas ; après programmation il conserve le choix et la charge.
- Service : un CAS pour une acceptation, aucun nouveau CAS au replay, un gagnant concurrent ; CAS refusé sans sauvegarde partielle ni diffusion.
- Sérialisation/restauration, cinq versions de règles inchangées et compteurs historiques absents explicitement inconnus.
- Client : absence de projection, charge zéro, données inconnues, masquage aux autres rôles/phases, pending, reprise exacte même après changement de phase et abandon du contexte lors du changement de session.

### Chrome réellement exécuté

Partie éphémère à neuf joueurs, créée par le moteur via le lanceur mémoire existant avec catalogue opt-in. Missions préparées par clients auxiliaires ; trois pages Chrome représentent propriétaire, cible et tiers. L'activation du pouvoir est réalisée depuis React, avec véritable WebSocket et traitement authoritative.

Le test force un conflit de version en faisant passer un autre joueur juste avant le premier envoi ; le refus laisse la charge à un. Deux clics sur la confirmation suivante ne produisent qu'une intention acceptée. L'ACK accepté est perdu au transport client, la connexion est rétablie, la vue restitue cible et charge zéro, puis la demande originale est explicitement récupérée. Les enveloppes sont comparées intégralement et le duplicate serveur est vérifié. Une nouvelle connexion restaure encore la décision. Les vues privées cible/tiers restent inchangées, le panneau leur est absent, aucune erreur JavaScript et aucun débordement horizontal sur les trois pages.

La cible soi-même est validée par les tests moteur et client ; les deux formats Chrome parcourent une cible adverse. Il ne s'agit pas d'une partie complète de neuf manches dans Chrome.

## 7. Échecs rencontrés et corrections

1. Ancien STOP PowerShell sur pnpm.ps1 : levé par autorisation explicite 141U-R1 de pnpm.cmd, sans modifier la sécurité. L'accès sandbox au verrou de cache pnpm a ensuite nécessité une approbation, obtenue normalement.
2. Nouveau test de priorité initialement rouge `COVER_CONTRACT_MISMATCH` : la fixture employait le contrat manuel sur une nouvelle version. Corrigée pour appeler la génération authoritative avec entropie contrôlée ; aucune assertion métier supprimée.
3. TypeScript a détecté une assertion visant `GameState.events`, qui n'existe pas. Remplacée par la vérification du ledger réel processedCommands ; les messages réellement diffusés restent comparés intégralement. Aucun journal fictif créé.
4. Premier passage Chrome : **trois réussites, un échec mobile** sur capture finale (`Element is not attached to the DOM`, délai 120 s). Les assertions de récupération précédant cette capture avaient été franchies. Une modification du client pendant l'exécution avait pu déclencher Vite ; cette cause est probable, non prouvée isolément. Relance sur fichiers stables, sans modifier ni assouplir les assertions : **deux parcours U réussis en 43,7 s**, captures finales produites. Le premier échec n'est pas masqué.
5. Finitions dans le périmètre : message d'acceptation correctement accentué, message d'envoi incertain raccordé et effacement des messages sur changement de contexte.

## 8. Captures et contrôle visuel

- [Confirmation desktop](../../artifacts/step141U/desktop/01-confirmation.png)
- [Refus desktop](../../artifacts/step141U/desktop/02-refused.png)
- [Reconnexion desktop](../../artifacts/step141U/desktop/03-reconnected.png)
- [Confirmation mobile](../../artifacts/step141U/mobile/01-confirmation.png)
- [Refus mobile](../../artifacts/step141U/mobile/02-refused.png)
- [Reconnexion mobile](../../artifacts/step141U/mobile/03-reconnected.png)

Captures limitées au panneau privé, sans jeton de connexion. Confirmation desktop et mobile, ainsi que résultat mobile après récupération, inspectés visuellement : texte lisible, boutons accessibles, empilement mobile et solde zéro explicite. Les vérifications automatiques de largeur couvrent également propriétaire/cible/tiers.

## 9. Compatibilité historique et limites

Extension optionnelle de GameView seulement. Aucune version de règles ou valeur persistée réécrite. Les anciens snapshots complets conservent leurs faits ; les compteurs manquants sont null et désactivent la programmation dans cette UI, sans inventer une charge. Une ancienne projection sans champ affiche les données indisponibles. Pas de reconstruction depuis le carnet.

CommandRecovery reste un mécanisme en mémoire : une destruction complète de page ne garantit pas la conservation de l'enveloppe locale ; la décision acceptée demeure restaurable depuis le serveur. Le lot ne corrige pas les chemins directs des accusations, du Stratège ou de la Vérité. Il ne certifie ni toutes les interactions de pouvoirs dans une même partie ni le déploiement multiprocessus.

## 10. Isolation et arrêt

Tous les scénarios nouveaux utilisent InMemoryGameRepository, une partie fictive ou une restauration de fixture isolée. Les tests serveur interdisent l'import PostgreSQL par mock ; les lanceurs navigateur retirent les paramètres PG et interdisent les endpoints non isolés. Aucun accès PostgreSQL partagé, aucune migration, aucune partie persistante créée, aucun changement de scheduler, catalogue ou dépendance.

Les processus de test ont terminé. Les lanceurs navigateur ferment leurs handles puis arrêtent leurs seuls enfants par IPC ; les tests vérifient le réemploi des ports après fermeture. Contrôle final : **aucune écoute sur 3102/5174** ; inventaire de processus en lecture seule, autorisé après refus d'accès sandbox, **zéro lanceur de test résiduel** correspondant aux scripts utilisés.

MAIN 3000 **PID 7336**, TEST 3001 **PID 5860** et client historique 5173 **PID 18360** restent en écoute avec les mêmes PID avant/après. Aucun arrêt, redémarrage, commande de jeu ou accès à leurs sauvegardes.

## 11. Suite proposée

141.U est présentée terminée pour validation, sans valider à la place de l'utilisateur. Proposition de 141.V : fiabiliser séparément la récupération des accusations et de l'intervention du Stratège, selon l'audit 141.T. **Aucun travail de 141.V ni correction de la Vérité engagé. STOP et attente de validation explicite.**
