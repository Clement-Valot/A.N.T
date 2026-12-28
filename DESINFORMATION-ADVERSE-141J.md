# 141.J — Sécurisation de la désinformation adverse

Date : 04/11/2026. **Lot terminé, soumis à validation utilisateur.** Aucun déploiement ni bascule de partie réelle. Arrêt avant 141.K.

## 1. Préflight et sources

Sources : [cadrage 141.I.2](CADRAGE-DESINFORMATION-ADVERSE-141I2.md), [couverture 141.I.1](AGENT-DOUBLE-SECURISE-141I1.md), [oracle 141.G](ARBITRAGE-DESINFORMATION-141G.md), [conception 141.H](CONCEPTION-AGENT-DOUBLE-141H.md), journal LOCKED, contrats M2.6.1/M2.8.1 et M3, modèle/projections/protocole/service, tests existants. Le cahier V1 autonome non retrouvé dans les audits antérieurs n'est pas reconstitué. La décision actuelle et R1–R5 priment les passages historiques des contrats imposant encore un choix manuel de fausse valeur.

| Point vérifié avant correction | Constat |
|---|---|
| Pouvoir | Désinformation de l'Agent Double, distincte de sa couverture personnelle |
| Commande | DOUBLE_AGENT_DISINFORMATION |
| Choix historiques | targetPlayerId, intelType ARMY/ROLE, value |
| Secret comparé | Véritable armée/rôle de cette autre cible |
| Oracle | Égalité → refus sans dépense ; différence → acceptation et charge consommée |
| Phase | PREPARATION, avant PASS_PREPARATION |
| Cible | Un autre joueur existant ; soi interdit |
| Charge/coût | Une utilisation par partie, charge à la programmation ; ressources pièces/énergie inchangées |
| Déclenchement | Premier Intel correspondant non bloqué, sous les priorités existantes |
| Versions disponibles | ANT_MVP_1 et ANT_MVP_1_SERVER_COVER |

Les décisions de portée, génération uniforme et nouvelles parties uniquement sont déjà LOCKED. Aucun arbitrage de gameplay supplémentaire nécessaire. L'Ordre public du Général reste un sujet distinct. La visibilité additionnelle de consommation/résultat adverse, seulement évoquée dans 141.I.2, **n'est pas introduite**.

Le champ rulesetVersion est déjà sauvegardé dans le snapshot JSON. Une troisième valeur compatible suffit ; aucune colonne, table, migration ou modification de lanceur historique nécessaire.

## 2. Reproduction avant correction

Avant toute modification de production, exécution des nouveaux tests, des démonstrations 141.G et du fichier WebSocket : **2 échecs attendus, 13 réussites**.

- Les deux nouveaux tests du contrat sans value sont rouges : ils attendent l'acceptation pour deux secrets adverses différents, mais obtiennent ok:false avec l'ancien contrat.
- Les démonstrations historiques ARMÉE/RÔLE restent vertes : elles prouvent le comportement défectueux historique, et non une correction.
- Deux nouvelles reproductions sur **véritable WebSocket réseau** prouvent le signal : hypothèse LAND contre cible LAND → DOMAIN_REJECTED / DISINFORMATION_MUST_BE_FALSE, snapshot inchangé ; hypothèse LAND contre cible NAVAL → acceptation, charge 1 → 0. Équivalent ROLE avec SOLDIER/SPY.
- Les vues autorisées avant commande sont identiques après neutralisation du seul identifiant d'isolation. Les ACK, charge interne, mutation et disponibilité du pouvoir divergent.

Les reproductions réseau ont ensuite été étendues aux **deux versions historiques**, sans retirer les cas initiaux. Les tests 141.G sont conservés sans modification. Aucun test supprimé, affaibli, désactivé ou passé en it.fails.

## 3. Contrats et compatibilité

| Version immuable de partie | Couverture personnelle | Désinformation adverse |
|---|---|---|
| ANT_MVP_1 | Valeur manuelle historique | Cible + type + valeur manuelle historique |
| ANT_MVP_1_SERVER_COVER | Valeur générée et cachée | Cible + type + valeur manuelle historique |
| ANT_MVP_1_SERVER_IDENTITIES | Valeur générée et cachée | **Cible + type seulement ; valeur générée et cachée** |

SERVER_IDENTITIES_RULESET_VERSION devient le défaut de createGame. Les anciennes constantes restent inchangées ; RulesetVersion reconnaît les trois versions. usesGeneratedCover conserve la politique personnelle générée sur les deux versions concernées. Aucune cible ajoutée à la couverture personnelle.

Le transport accepte les deux formes adverses mais valide strictement les domaines et interdit les champs supplémentaires. La politique est choisie par **l'état serveur**, jamais par le client :

- Anciennes versions : valeur valide et fausse toujours requise, mêmes refus et charges.
- Nouvelle version : toute value fournie, même valide, est refusée par DISINFORMATION_CONTRACT_MISMATCH **avant la comparaison à la vérité**. Elle n'est pas supprimée silencieusement.
- Sans value, le moteur génère la réponse. Le refus DISINFORMATION_MUST_BE_FALSE n'existe que dans la branche historique.

Les commandes ne changent pas la version. Les transitions la recopient ; la restauration ne refait pas de création. Les tests passent par restoreOrCreateLocalTestGame pour les anciennes versions, et par la restauration mémoire réelle pour les échanges réseau. Version, valeur sauvegardée, charge et ID accepté sont conservés. Pas de nouveau tirage au chargement.

Les anciens clients peuvent recevoir les extensions optionnelles sans erreur ; ils n'obtiennent pas automatiquement la nouvelle interface. Un payload manuel vers une nouvelle partie est explicitement refusé. Le contrat adverse des parties créées pendant 141.I demeure historique, même après mise à jour du client/serveur.

## 4. Correction par couche

### Moteur

doubleAgentPrepareDisinformation conserve les gardes phase/ready/rôle/cible/charge/usage. Pour la nouvelle version, il utilise generateFalseIdentity, déjà introduit pour la couverture personnelle. Aucun nouveau rôle, armée, coût, pouvoir ou cible.

La vérité est retirée du domaine canonique : trois armées, neuf rôles, UNIVERSAL exclu. Sélection de floor(u × N), avec N = 2 ou 8 et u dans [0,1[. Les valeurs non finies ou hors intervalle sont refusées. La source est le RNG déjà injectable du service ; aucune graine publiée/dérivée de l'identifiant et aucun second système de hasard.

La fonction pure exige une source pour la nouvelle politique. La valeur est fixée au candidat d'activation et conservée dans disinformationValue existant. La résolution ne procède à aucun nouveau tirage.

### Service authoritative

Le mécanisme temporaire de tirage de 141.I est réutilisé, pas doublé. Sa clé inclut partie, joueur, commandId, version attendue, type de commande, type de renseignement, cible et éventuelle ancienne valeur. Deux appels équivalents simultanés partagent un tirage ; deux intentions différentes ne le partagent pas.

Déduplication avant application. Charge, usage, cible/type/valeur et ID accepté sont enregistrés dans **un unique CAS**. Un concurrent perdant ne persiste rien ; si le même ID a déjà gagné, réponse duplicate avec projection propre actuelle. Le cache est libéré en finally.

Le ledger existant reste un ensemble d'IDs, sans authentification de l'égalité des payloads. Le client récupère donc l'enveloppe originale, sans changer son intention sous le même ID.

### Protocole et projection

Extension privée additive, uniquement pour DOUBLE_AGENT dans la nouvelle version :

```ts
own.preparation.doubleAgentDisinformation?: {
  policy: "SERVER_GENERATED";
  chargesRemaining: number;
  used: boolean;
  programming: {
    targetPlayerId: PlayerId;
    intelType: "ARMY" | "ROLE";
  } | null;
}
```

Ce sont les compteurs propres et les choix du programmeur. **Aucun value, consumed, résultat, index RNG ou vérité adverse.** Le champ est absent des vues des autres rôles et des deux anciennes versions. En test technique avec une seconde identité DOUBLE_AGENT, ce joueur reçoit seulement ses propres données inchangées, jamais celles du programmeur.

Après changement de manche, les paramètres temporaires sont nettoyés comme auparavant. L'usage global reste acquis ; programming devient null, sans reconstitution d'historique. Aucun nouveau journal de résultat adverse ajouté.

### React

DisinformationPanel : cible explicite parmi les huit autres joueurs, ARMÉE/RÔLE, charge authoritative, confirmation irréversible, pending, verrou synchrone contre double clic, refus lisible et récapitulatif privé cible/type. Jamais de sélecteur de fausse identité.

main utilise submitCommand et CommandRecovery existants, même enveloppe/commandId/version en récupération. Le panneau affiche un succès uniquement à partir du reçu authoritative et de la vue serveur. Une reconnexion restaure la programmation depuis GameView. Pas de second transport ou stockage de jeton.

L'ancien client n'avait aucun formulaire adverse : le panneau reste absent sur les anciennes versions, préservant cette interface ; les anciennes commandes restent utilisables selon leur contrat par les outils existants. Les autres panneaux sont préservés. Styles existants réutilisés, aucun changement CSS/DA.

## 5. Confidentialité et résolution

Pour chaque domaine, deux mondes initialement indistinguables sont testés : leur ACK d'activation et leur vue après reconnexion/rejeu sont identiques malgré la vérité différente de la cible. Une ancienne proposition manuelle sur nouvelle politique reçoit le **même refus de contrat**, sans mutation, dans les deux mondes.

| Observation | Nouvelle politique |
|---|---|
| Admission | Dépend des gardes publiques/propres, pas d'une proposition comparée à un secret |
| Charges/ressources | Une charge normale, aucun débit pièces/énergie ajouté |
| ACK/broadcast/reconnexion | Choix propres seulement, aucune valeur générée |
| Historique | Aucun nouveau résultat ou historique de consommation adverse |
| Rejeu accepté | duplicate, valeur/charge inchangées |
| Tentatives internes | Valeur et resolutionSource restent serveur |
| Destinataire avant INTEL_DELIVERY | Aucun renseignement livré prématurément |
| Destinataire à INTEL_DELIVERY | Réponse ordinaire, sans provenance de falsification |

Les priorités de resolveIntel ne sont pas modifiées : JAMMER → Espion → couverture → désinformation → vérité. Premier renseignement correspondant non bloqué utilisant la désinformation : marqueur consommé ; suivant : chaîne normale. Les tests couvrent renseignement ordinaire et clandestin, blocages, mauvais type, absence d'Intel et livraison unique.

Timeout de préparation : passage sans effacer une programmation engagée. Fin de manche : nettoyage existant, aucune charge rendue. Les programmations et charges ne dépendent pas de la présence d'un navigateur.

Les comparaisons ne recherchent pas naïvement des noms d'armées/rôles dans tout le JSON : ces chaînes peuvent apparaître légitimement dans les champs autorisés. Elles contrôlent les structures privées, les canaux réels et l'égalité des observations des deux mondes.

## 6. Tests exécutés et résultats

| Vérification | Résultat réellement obtenu |
|---|---|
| Avant correction | **2 rouges attendus, 13 verts**, dont oracle sur WebSocket réel |
| Premier correctif moteur + couverture + oracle historique | 33/33 |
| Ciblés domaine/React/couverture/adverse | 148/148 à ce stade |
| Réseau et moteur ciblés | 49/49 à ce stade |
| Première suite complète | 1 003/1 003 |
| Suite complète finale après renforcement du cache | **1 004/1 004, 57 fichiers, aucun échec** |
| TypeScript final sans émission | **Réussi** |
| Chrome final desktop/mobile | **8/8**, après le dernier changement de production |

**52 nouveaux tests Vitest** : 38 moteur/service/compatibilité, huit React, six scénarios réseau (deux nouvelle politique + quatre historiques ARMÉE/RÔLE × versions). Le test 141.I sur le défaut de création est adapté à la troisième version, avec une assertion explicite conservant la création de la version personnelle intermédiaire ; ses autres assertions sont maintenues.

Couverture : toutes les armées et tous les rôles canoniques comme vérité de cible, faux résultat toujours distinct, répartition déterministe de 20 tirages par candidat admissible. La couverture personnelle conserve aussi ses tests de distribution existants. Ce contrôle démontre le partitionnement uniforme de la sélection sous une source uniforme ; il ne certifie pas cryptographiquement le RNG système.

Les fixtures de domaine sont des états techniques fictifs à neuf joueurs, pas une affirmation de distribution légale des rôles pour chaque combinaison testée. Les parcours Chrome utilisent au contraire création, attribution, offres et commandes véritables du banc mémoire.

Autres assertions : refus sans mutation, domaines malformés, cible interdite/absente, mauvaise phase, ready, charge/usage, version inconnue, mauvaise source aléatoire, CAS refusé, IDs identiques/différents, concurrence avec passage/timeout, restauration sans tirage, ACK perdu, événements visibles sans valeur/provenance, confidentialité croisée et absence de double livraison.

Un échec intermédiaire du nouveau test de confidentialité a identifié une assertion trop générale : lorsque le rôle vrai de la cible technique vaut DOUBLE_AGENT, elle reçoit légitimement son propre panneau. L'assertion a été corrigée en comparant toute sa vue privée avant/après programmation adverse : ses données restent exactement inchangées. Aucun défaut de production masqué, aucun test ancien affaibli.

Commandes principales :

```powershell
pnpm.cmd exec vitest run --maxWorkers 2
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/disinformation.browser.mjs tests/browser/cover.browser.mjs --output artifacts/step141J/results
```

## 7. Chrome et captures

**Huit parcours réels** : ARMÉE/RÔLE × desktop 1440×900 / mobile 390×844, pour la désinformation adverse et la non-régression de couverture personnelle.

Pour le nouveau pouvoir : huit cibles adverses, sélection cible/type, confirmation, commande concurrente réelle provoquant un refus de version, charge inchangée après refus, double clic avec un seul envoi engagé, ACK accepté perdu au transport, reconnexion, programmation restaurée, récupération explicite de l'enveloppe identique et reçu duplicate. Une charge débitée, aucune valeur générée reçue. Aucune réponse authoritative fabriquée dans React.

Assertions d'absence d'erreur JavaScript et de débordement horizontal majeur. Douze nouvelles captures du panneau uniquement, sans jeton ou formulaire de connexion :

`artifacts/step141J/{desktop,mobile}/{ARMY,ROLE}/`

- 01-confirmation.png
- 02-refused.png
- 03-reconnected.png

[Confirmation desktop Rôle](../../artifacts/step141J/desktop/ROLE/01-confirmation.png) ; [reconnexion mobile Armée](../../artifacts/step141J/mobile/ARMY/03-reconnected.png). Ces deux captures ont été inspectées. La non-régression personnelle régénère également ses captures dans artifacts/step141I1. Aucun parcours de neuf manches dans Chrome revendiqué pour ce lot.

## 8. Fichiers créés et modifiés

| Couche | Fichiers |
|---|---|
| Version | packages/game-data/src/index.ts |
| Moteur/projection | packages/game-core/src/index.ts |
| Contrat | packages/protocol/src/index.ts |
| Transport/service | apps/server/src/transport.ts ; apps/server/src/index.ts |
| React | apps/client/src/DisinformationPanel.tsx et disinformation.ts créés ; main.tsx modifié |
| Tests nouveaux | apps/server/src/disinformation141.fixture.ts ; disinformation141.test.ts ; apps/client/src/disinformation.test.tsx ; tests/browser/disinformation.browser.mjs |
| Tests étendus | apps/server/src/official-market-network.test.ts ; apps/server/src/cover141.test.ts |
| Documentation | docs/decisions/DECISION-LOG.md ; présent rapport |
| Captures | artifacts/step141J ; captures de couverture régénérées dans artifacts/step141I1 |

Les anciens rapports décrivent leur état à leur date ; leurs conclusions de risque sont remplacées pour la nouvelle version uniquement par ce rapport. Catalogue, prix, scheduler historique, persistance et lanceurs restent inchangés. Git étant indisponible dans le terminal, cette liste recense les interventions du lot, sans prétendre constituer un diff Git global.

## 9. Limites et risques résiduels

- **L'oracle historique reste présent sur ANT_MVP_1 et ANT_MVP_1_SERVER_COVER**, conformément à R3. Aucune annonce de suppression globale sur les parties existantes.
- Garanties démontrées en mémoire, moteur/service réels et WebSocket/Chrome isolés ; pas de validation PostgreSQL réelle, coordination multiprocessus ou propriété de scheduler persistant.
- Une seule valeur committée est conservée. Le rejeu d'une acceptation ne déclenche aucun nouveau tirage ; une intention jamais acceptée peut nécessiter un nouveau candidat après conflit, sans valeur spéculative exposée, comme précisé en 141.H/I.
- Le ledger actuel ne lie pas cryptographiquement un ID à son payload. La récupération UI retransmet l'enveloppe originale ; changer d'intention sous un ID accepté n'applique pas un second effet.
- L'enveloppe incertaine du client reste en mémoire : elle ne survit pas à un rechargement complet. L'état authoritative accepté, lui, est restauré ; aucun nouveau stockage de session introduit.
- Pas d'historique adverse reconstitué ni de statut de consommation projeté ; après nettoyage de manche, l'interface signale l'indisponibilité des anciens paramètres.
- Aucune décision sur le Général, aucun lot 141.K engagé.

## 10. Isolation et état final

Uniquement parties fictives et stockages mémoire propres aux tests. Les navigateurs utilisent le banc 3102/5174 et des profils temporaires ; environnement PostgreSQL supprimé des enfants, aucun fallback vers MAIN/TEST. Les tests réseau utilisent le scheduler mémoire déjà autorisé et une horloge contrôlée ; aucun scheduler historique raccordé.

**Aucun accès PostgreSQL partagé, aucune migration, installation, commande à une partie réelle, modification de sauvegarde, redémarrage MAIN/TEST ou déploiement.** Les tests d'adaptateurs SQL existants utilisent leur stockage simulé habituel.

| Service/contrôle | Avant | Après |
|---|---|---|
| MAIN 3000 | PID 7336 | PID 7336, toujours à l'écoute |
| TEST 3001 | PID 5860 | PID 5860, toujours à l'écoute |
| Client existant 5173 | PID 18360 | PID 18360, toujours à l'écoute |
| 3102/5174 | Libres | Libres |
| Processus isolés/Vitest/Playwright | Aucun laissé par le lot précédent | Aucun retrouvé au contrôle final |

Arrêt IPC des seuls enfants créés par les tests et fermeture de leurs sockets/timers. **STOP après ce rapport. Validation explicite attendue avant toute étape suivante.**
