# 141.Q — Réseau clandestin de l'Espion dans React

Date : 6 novembre 2026. **Implémentation et vérifications terminées, présentées pour validation utilisateur.** STOP avant 141.R.

## 1. Préflight complémentaire et décision 141Q-R1

Seule `SPY_CLANDESTINE_INTEL` est intégrée. Sources confrontées : rapports 141.O/P/M/C et préflight initial Q, contrats M2.2, M2.8 complété par M2.8.1, M2.6.1 et M2.13, décisions, Game Core, protocole/transport, service, React et tests de confidentialité/reconnexion. Le cahier V1 autonome n'a pas été localisé dans docs ; sa lecture originale n'est pas revendiquée. Les mentions différées de M2.8 sont complétées par M2.8.1.

Le STOP initial concernait GameView, pas une absence dans le snapshot. Les données existent dans `private.intelRole` : spyClandestineCharges, spyClandestinePlanned et spyClandestineTargetPlayerIds. La dernière liste est mise à jour dès la programmation acceptée, indépendamment d'un blocage ou d'une livraison. Elle ne doit pas être reconstituée à partir du carnet.

141Q-R1 autorise cette projection privée additive et la reprise. Aucun changement de mécanique nécessaire, aucun conflit LOCKED identifié pour cette restitution.

## 2. Inventaire des trois commandes

| Commande / rôle | Contrat authoritative | État et dépendances |
|---|---|---|
| **SPY_CLANDESTINE_INTEL / SPY — retenue** | PREPARATION avant ready ; autre joueur existant, intelType FORCE/ROLE/ARMY. Deux charges/partie, une programmation/manche, deux adversaires distincts. Gratuit ; livraison en fin de manche par chaîne Intel. | Anciennement sans UI ni état privé projeté. Maintenant formulaire/restauration propres. Trois faits personnels déjà persistés, options publiques simples. |
| SABOTEUR_MILITARY / SABOTEUR | PREPARATION avant ready ; autre joueur, pile non sabotée choisie serveur ; −2 Force, réparation existante à une pièce. Trois jetons initiaux partagés, au plus un sabotage/manche ; plafond de deux sabotages Marché distinct. | Toujours sans formulaire militaire. Compteurs/verrou partagés dans own.marketPowers, restitution personnelle militaire insuffisante. Ne pas projeter les piles adverses pour sélectionner la cible. |
| INTEL_OFFICER_REPLACE_MISSION / INTEL_OFFICER | PREPARATION avant ready ; mission propre non terminée, remplaçante connue/non détenue, maximum une collective. Une utilisation/partie, aucun débit pièces/énergie dans la fonction. | Toujours sans formulaire. Missions propres/replacementUsed présents ; menu authoritative de remplaçantes absent. Pas de copie de catalogue dans React. |

Les trois sont présentes dans ClientCommand, le schéma Zod transport.ts et le dispatch serveur. Fonctions : spyPlanClandestineIntel, saboteurMilitarySabotage, intelOfficerReplaceMission. Les deux dernières restent non raccordées dans le client.

P1 de complétude des rôles, sans créer de P0 artificiel de progression PASS/EXERCISE. Le clandestin est sélectionné pour son contrat M2.8.1 établi, ses paramètres publics et son état privé complet ; les deux autres exigent une restitution du tirage ou un menu supplémentaire.

## 3. Schéma privé ajouté et sources

Champ optionnel dans OwnPrivateView :

```ts
spyClandestine?: {
  chargesRemaining: number | null;
  usedTargetPlayerIds: PlayerId[] | null;
  programming: {
    targetPlayerId: PlayerId;
    intelType: "FORCE" | "ROLE" | "ARMY";
  } | null;
  canProgram: boolean;
};
```

- chargesRemaining : spyClandestineCharges, entier non négatif connu ; sinon null.
- usedTargetPlayerIds : copie de spyClandestineTargetPlayerIds ; liste absente → null, pas déduite du carnet.
- programming : spyClandestinePlanned.targetPlayerId/type ou null lorsqu'aucun plan n'est stocké. Ce n'est pas une livraison.
- canProgram : PREPARATION, pas ready, charge connue positive, liste disponible, aucun plan. Disponibilité de présentation, validation finale toujours moteur.

Projection uniquement au destinataire SPY. Aucun ajout à PublicPlayerView, événement public ou reçu tiers. Les ACK propres peuvent légitimement contenir cette vue privée. Aucun nouveau contrat de commande.

Données historiques incomplètes : inconnus affichés indisponibles, jamais zéro inventé. Null pour programming signifie seulement absence de plan stocké, pas absence de toute utilisation passée. Un plan connu reste affichable avec d'autres données inconnues. Aucun nouvel état métier d'historique.

## 4. React et récupération

SpyClandestinePanel uniquement au SPY en PREPARATION : charges, cibles déjà utilisées, gratuité ; choix explicite adversaire/type. Les adversaires déconnectés restent proposés s'ils sont admissibles selon les données publiques et personnelles reçues. Aucun filtre d'armée ou de rôle secret.

Sélection → récapitulatif → confirmation → pending → résultat authoritative. Ref synchrone et CommandRecovery empêchent les doubles intentions. Un plan accepté affiche cible/type, décision enregistrée et avertissement qu'il ne s'agit pas encore d'un résultat reçu. Le carnet existant affiche les livraisons autorisées.

Refus compréhensibles : charge épuisée, cible déjà utilisée, utilisation de manche, phase/préparation terminée, version périmée. Autres refus génériques, sans détail d'identité cachée. Aucun succès optimiste.

main réutilise submitCommand/sendRecoverableCommand/CommandRecovery. Pending commun libéré au règlement. Conflit de version : vue actualisée puis nouvelle confirmation. ACK incertain : resynchronisation et récupération explicite avec exactement commandId, version et payload originaux. Rechargement : décision serveur restaurée, pas nouvelle soumission.

Styles military-panel, military-confirmation et actions réutilisés ; aucun CSS ou DA modifié. Brouillon lié à partie/manche/joueur et clé de composant de session ; synchronisation gameVersion existante conservée.

## 5. Règles, économie, CAS et timeout

Deux cibles distinctes acceptées, troisième utilisation refusée. Une cible reste utilisée même si son renseignement est bloqué : l'usage est la programmation acceptée. Aucun débit pièces, énergie ou énergie engagée. beginRound efface le plan mais conserve charges et liste de cibles.

Chaîne JAMMER → contre-renseignement → couverture → désinformation → vérité inchangée. Tests propres Jammer/protection Espion ; tests clandestins cover141/disinformation141 conservés et exécutés. Les trois types traversent une manche jusqu'à la livraison et PREPARATION suivante dans les tests métier.

Le moteur réalise un seul replacePlayer ; aucun deuxième bump analogue au défaut 141.P. Aucun masquage de version. Le service existant reste inchangé : ledger processedCommands, contrôle de version, candidat puis CAS unique. Tests un seul gagnant concurrent, CAS perdant sans sauvegarde/diffusion partielle, duplicate sans nouveau débit, restauration et replay.

Timeout PREPARATION : fallback existant de passage, aucun clandestin inventé, aucun plan accepté rejoué, aucune charge supplémentaire. Test absence/plan présent/timeout répété sans mutation. Aucun scheduler modifié.

## 6. Matrice de confidentialité

| Surface / destinataire | Preuves exécutées |
|---|---|
| Espion | Charges 2→1, cible/type/usage personnels restaurés, ressources inchangées. Aucun renseignement anticipé. |
| Cible et tiers | Champ privé absent ; aucune charge/cible/programmation de l'Espion dans players ou leurs propres vues. Vérifications moteur, réseau et trois pages Chrome. |
| gameVersion | Vues tierces complètes égales entre deux choix secrets à état équivalent, version incluse ; un incrément légitime identique. |
| Messages et événements | Traces réseau ARMY/ROLE comparées intégralement : acceptation GAME_VIEW puis ACK privé de sonde par tiers ; replay/reconnexion/restauration, même nombre et ordre. Aucun événement révélateur ajouté. |
| ACK et refus | Probes tierces refusées comparées avec vue/métadonnées ; auto-ciblage propriétaire réellement refusé sans mutation. ACK propriétaire accepté peut distinguer son propre choix. |
| Reconnexion/restauration | Même charge/plan, replay duplicate ; tiers restauré sans champ privé, même version et trace dans les deux mondes. |
| Historique | Liste personnelle des cibles acceptées ; pas de nouvel historique public, pas de resolutionSource ni provenance de falsification exposée. |

Le moteur compare types et cibles différents ; le réseau compare ARMY/ROLE à cible identique. Seul gameId est normalisé entre parties réseau fictives distinctes, jamais version ou autres observations. Comparaison sémantique des messages, pas analyse statistique de microtimings.

## 7. Vérifications exécutées

| Vérification | Résultat |
|---|---|
| Premier ciblage moteur/projection | 21/21 |
| Ciblage moteur, React, réseau avant ajout du test timeout | 61/61 : 21 métier, 19 client, 21 réseau |
| Suite complète finale Vitest | **1 200/1 200**, 67 fichiers, aucun échec ; inclut le test timeout ajouté ensuite, soit 22 tests clandestine141 |
| TypeScript `tsc --noEmit` | Réussi, sans émission |
| WebSocket réels inclus dans ciblage et suite | **21/21**, dont nouveau scénario clandestin comparatif |
| Chrome desktop/mobile | **2/2**, 1440×900 et 390×844 émulé ; 47,3 s |

**42 nouveaux tests Vitest** depuis 141.P : 22 moteur/service/projection, 19 client et un réseau ; deux parcours Chrome hors total Vitest. Aucun test supprimé, désactivé ou affaibli. Aucun échec fonctionnel rencontré. L'accès sandbox au cache pnpm a initialement échoué ; les exécutions ont ensuite reçu l'approbation de l'outil, sans contournement.

Tests métier : deux utilisations, trois types, réutilisation/épuisement, mauvais rôle/phase/ready/cibles/charge/verrou sans mutation, livraison intermanches, Jammer/protection Espion, timeout, projection croisée, quatre policies historiques, champs absents, copie de liste sans alias, CAS/replay/reconnect.

Tests client : commande exacte, choix public/type, disponibilité, inconnus historiques, cibles passées exclues, résumé restauré distinct d'un résultat, pending/refus, enveloppe originale et blocage d'une deuxième intention. Confirmation et double clic réellement exercés dans Chrome, pas déduits du seul rendu statique.

Commandes exécutées :

```text
pnpm.cmd exec vitest run apps/server/src/clandestine141.test.ts
pnpm.cmd exec vitest run apps/server/src/clandestine141.test.ts apps/client/src/clandestine.test.tsx apps/server/src/official-market-network.test.ts
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec vitest run
pnpm.cmd exec playwright test tests/browser/clandestine.browser.mjs --output artifacts/step141Q/results
```

## 8. Chrome et captures

Serveur de fixture existant diplomat-server.mjs réutilisé inchangé : mémoire, catalogue officiel explicitement activé, seed contrôlée, neuf acteurs fictifs avec distribution légale. Bots pour le draft ; trois pages React pour Espion/cible/tiers. Aucun résultat accepté injecté dans React.

Parcours React5174 → WebSocket3102 → service/moteur : choix cible/type, confirmation, conflit réel provoqué par une commande concurrente, refus avec charge2 conservée, nouvelle confirmation, double clic, suppression de l'ACK accepté au transport, reconnexion, récupération exacte, duplicate, charge1/plan restaurés. Rechargement/nouvelle connexion : verrou conservé, formulaire absent.

Trois enveloppes constatées : refusée pour version, acceptée, retransmission identique de l'acceptée. Ressources inchangées et own cible/tiers identiques ; zéro erreur JavaScript et aucun débordement horizontal sur les trois pages, dans les deux formats.

Six captures dans `artifacts/step141Q/{desktop,mobile}/` : 01-confirmation.png, 02-refused.png, 03-reconnected.png. [Confirmation mobile](../../artifacts/step141Q/mobile/01-confirmation.png) et [reconnexion desktop](../../artifacts/step141Q/desktop/03-reconnected.png) inspectées : boutons/textes lisibles, DA sombre conservée. Résultats sous artifacts/step141Q/results.

Pas de campagne neuf personnes/neuf manches dans Chrome revendiquée. Deuxième utilisation, livraison/blocage et timeout vérifiés par les tests métier selon les cas, pas tous par navigateur. Les autres anciens parcours Chrome ne sont pas relancés ; leur couverture Vitest/réseau est exécutée dans la suite.

## 9. Fichiers créés et modifiés

Créés :

- apps/client/src/SpyClandestinePanel.tsx ;
- apps/client/src/clandestine.test.tsx ;
- apps/server/src/clandestine141.test.ts ;
- tests/browser/clandestine.browser.mjs.

Modifiés :

- packages/protocol/src/index.ts : extension propre optionnelle ;
- packages/game-core/src/index.ts : projection seulement, aucune validation/résolution modifiée ;
- apps/client/src/main.tsx : panneau et transport récupérable ;
- apps/server/src/official-market-network.test.ts : scénario comparatif ;
- docs/ux/POUVOIR-REACT-141Q.md : présent bilan remplaçant le préflight initial.

Artefacts sous artifacts/step141Q. Aucun lanceur, fixture historique, dépendance, scheduler, persistance, catalogue, coût ou version de règles modifié.

## 10. Compatibilité, risques et suite

Extension additive ; anciennes projections sans champ prises en charge. Snapshots conservés sans migration, quatre rulesetVersion testées. Inconnus historiques non réparés, charges non recréées. Aucune nouvelle interprétation de règles historiques.

CommandRecovery reste en mémoire de page : rechargement restaure le serveur, pas une file durable d'enveloppes. Pas de certification PostgreSQL réel ou multiprocessus ; limites du scheduler historique inchangées. Le cahier original non localisé reste une limite documentaire.

Deux commandes restent à intégrer : **SABOTEUR_MILITARY** et **INTEL_OFFICER_REPLACE_MISSION**. Proposition 141.R : préflight de restitution privée du sabotage militaire et de ses refus d'éligibilité avant UI ; ensuite menu authoritative des remplaçantes de l'Officier. Aucun lot suivant engagé.

## 11. Isolation et arrêt

Lecture des ports avant Chrome et après arrêt :

| Port | État final |
|---|---|
| MAIN3000 | En écoute, PID7336 inchangé |
| TEST3001 | En écoute, PID5860 inchangé |
| Client historique5173 | En écoute, PID18360 inchangé |
| 3102/5174 | Aucun listener ; libération également vérifiée dans les finally Chrome |

Recherche filtrée des processus Node de lanceurs isolés, Vitest/Playwright : aucun résidu détecté. Seuls les enfants de test ont été arrêtés. Aucun accès aux parties/sauvegardes MAIN/TEST, aucune commande sur ces instances, aucun redémarrage historique.

Aucun accès PostgreSQL partagé ; imports pg interdits par les tests concernés, variables PostgreSQL exclues des enfants navigateur. Tests SQL existants simulés, aucune base réelle. Aucune migration, installation, coordination multiprocessus, activation scheduler historique ou modification de configuration historique. Aucun secret/sessionURL/snapshot complet publié.

**STOP après 141.Q. Validation utilisateur attendue ; 141.R non engagée.**
