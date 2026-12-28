# 142.G — Expirations et expérience mobile

8 novembre 2026. **Statut actualisé après142.G-R1 : PASS du lot borné proposé à validation.** Résultats et verdict actuels aux sections13–18, preuves dans `artifacts/step142G-R1/`. Les sections1–12 et les artefacts `step142G/` conservent le diagnostic initial PARTIEL et le test rouge ; ils ne décrivent pas le résultat après correction.

Les expirations, fallbacks, scores et garanties serveur testés passent. Un bandeau annonce cependant une confirmation encore attendue après récupération effective d’un ACK. Le test navigateur de reproduction reste rouge. **Aucune correction de production effectuée ; autorisation explicite nécessaire avant correction React.**

GO exploratoire supervisé antérieur inchangé ; **NO-GO certification navigateur globale et NO-GO déploiement persistant multiprocessus maintenus**. 142.H non engagé.

## 1. Sources et préflight

Références : rapports [142.B](CERTIFICATION-NAVIGATEUR-READINESS-142B.md), [C](CLOTURE-CERTIFICATION-NAVIGATEUR-142C.md), [D](CLOTURE-CERTIFICATION-NAVIGATEUR-142D.md), [E](CLOTURE-CERTIFICATION-NAVIGATEUR-142E.md), [F](CLOTURE-CERTIFICATION-NAVIGATEUR-142F.md) ; journal LOCKED P1–P6 et décision 139.B ; `ARBITRAGE-TIMEOUTS-135B.md`, `TIMEOUTS-PERSISTANCE-135C-A.md`, `TIMEOUTS-ISOLES-135C-B1.md`, `TIMEOUT-MISSIONS-139B.md` ; contrats M3.5, WebSocket ; `deadline-policy.ts`, `deadlines.ts`, `isolated-server.ts`, scheduler/horloge de test ; service, GameView, panneaux React et tests existants.

Hiérarchie respectée : les anciennes mentions « prototype » ou « aucun délai MISSION_DRAFT » de M3.5/135.B/135.C sont remplacées par les décisions ultérieures P1 et 139.B. Aucune contradiction mécanique nouvelle identifiée. Le cahier V1 autonome demeure une réserve documentaire héritée.

Le lot explicitement ordonné après F dans B §9 est **142.G — Expirations et expérience mobile**, G09/G12. Préflight annoncé avant écriture : six frontières exactes, stabilité à reconnexion, rendu des fallbacks, branches de Vérité incorrecte/mixte, récupération incertaine après expiration et interactions mobiles critiques.

| Exigence | Preuves antérieures | Lacune initiale | Critère de clôture |
|---|---|---|---|
| G09 six phases | Moteur/service, scheduler mémoire et réseau déjà testés | Réception React après chaque fallback | Avant date : aucun effet ; date exacte : fallback réel et UI cohérente |
| Dates persistées | P1–P6, restauration et CAS en mémoire | Preuve Chrome après restauration/reconnexion | Même fenêtre et date, aucune prolongation |
| Accusation / Stratège | Tests indépendants, charge préservée | Réception UI après expiration commune | Accusation déjà passée non rejouée, intervention passée sans charge |
| Intention incertaine | U–Y et réseau | Reprise après expiration avec action acceptée ou jamais reçue | Enveloppe identique, duplicate ou refus périmé, aucun nouvel effet |
| G12 Vérité | Réponse correcte Chrome ; incorrecte/mixte moteur/réseau | Scores non nominaux dans Chrome | −16 brut →0 PM ; 8 brut →2 PM ; résultats authoritative et DOM |
| Mobile | Nombreux parcours ciblés antérieurs | Consolidation des interactions critiques et expirations | Formulaires/actions réels, accès aux contrôles, absence de débordement bloquant |
| Lobby autonome | Absent, exclu du supervisé dans B | Pas une lacune à implémenter ici | Distinguer connexion à une partie provisionnée et création autonome |

## 2. Fichiers créés et absence de production

- `tests/browser/expirations142.test.mjs` : huit nouveaux tests Vitest et hôte de scénarios réseau attesté.
- `tests/browser/expirations142.browser.mjs` : douze scénarios paramétrés desktop/mobile ; assertion rouge conservée sur le feedback de récupération.
- Ce rapport ; preuves sous `artifacts/step142G/`.

Aucun fichier préexistant de production ou de test modifié. Aucun changement de moteur, React, protocole, projection, scheduler, catalogue, durée ou dépendance. Les huit fichiers de production suivis dans les empreintes de F sont inchangés : [empreintes](../../artifacts/step142G/source-hashes.json). Le manifeste F contient un niveau d’enveloppe `value`, déplié pour cette comparaison ; le fichier historique n’a pas été modifié. Cette comparaison ne prétend pas être un historique Git exhaustif.

## 3. Méthode : temps contrôlé, restauration et transport réels

Utilisation exclusive du `ControlledClock` préexistant de `scheduler-test.fixture.ts` et de `createIsolatedServer`, sur son repository mémoire privé. Aucune nouvelle API réseau de pilotage ni route administrative. Le conducteur dialogue avec l’hôte Vitest via des fichiers temporaires privés, supprimés à la fermeture.

Chaque phase est atteinte par les commandes authoritative existantes. Pour Vérité, les neuf manches de préparation auxiliaire passent par le service ; **ce ne sont pas neuf manches jouées dans Chrome**. Puis : snapshot JSON, fermeture complète du premier hôte, restauration dans un nouvel hôte mémoire avec mêmes dates et nouvelle authentification. Le navigateur reçoit les vraies projections sur WebSocket et rend le vrai client React Vite. Aucun résultat fabriqué injecté dans React.

Les six durées restent 90/30/20/30/25/90 secondes. Le test avance l’horloge serveur de `durationMs −1`, puis de `1`, sans modifier les durées. Le snapshot doit rester intégralement identique avant date. Une avance supplémentaire de zéro vérifie l’absence de nouvel effet à la même date ; les anciens timers, doublons et courses CAS font aussi l’objet des tests existants réexécutés.

L’horloge serveur des scènes réseau est initialement ancrée à `Date.now()`. L’horloge locale de Chrome n’est pas accélérée ni remplacée. Le décompte de React est **indicatif**, comme son libellé l’annonce. Le lot vérifie le timestamp projeté exact, sa stabilité et le rendu ; il ne prétend pas observer 90 secondes réelles ni calibrer numériquement ce décompte pendant les sauts virtuels serveur. Aucun changement de phase local n’est provoqué par le conducteur.

La restauration réseau est effectuée à temps virtuel identique, pas après une panne réelle de 90 secondes. Les cas de restauration déjà dépassée et temps d’arrêt sont conservés dans les tests mémoire existants ; aucune preuve PostgreSQL ou redémarrage historique n’est revendiquée.

## 4. Scénarios d’expiration et résultats authoritative

| Scénario | Durée / portée | Résultat prouvé moteur, réseau et Chrome D/M |
|---|---|---|
| MISSION_DRAFT | 90 s commune, choix individuels | Neuf paires admissibles tirées par le mécanisme existant ; missions/verrous/constats privés enregistrés ; PREPARATION |
| PREPARATION | 30 s commune | PASS des absents ; MARKET ; ressources inchangées à cette seule transition, pas de revenu supplémentaire |
| MARKET | 20 s par actif | Un composant abordable acheté par le fallback ; coût authoritative débité une fois ; tour suivant ; 117 instances physiques distinctes conservées |
| market-pass | Même durée | Aucune carte abordable : passage sans achat ni débit |
| MILITARY_PROGRAMMING | 30 s commune | Neuf EXERCISE verrouillés/révélés ; ACCUSATION_WINDOW ; aucune dépense d’énergie inventée |
| ACCUSATION_WINDOW | 25 s commune, décisions indépendantes | Accusations passées, intervention passée sans charge ; PREPARATION manche suivante |
| accusation-locked | Même fenêtre | Stratège passe son accusation par React ; intervention encore attendue ; date inchangée ; expiration de l’intervention et des autres décisions sans rejouer le choix verrouillé |
| TRUTH_PHASE | 90 s commune | Huit réponses correctes auxiliaires sans révélation ; dernière réponse absente traitée par timeout ; GAME_ENDED manche9, 0 PM Vérité pour l’absent et aucun timer final |

Le cas `market-pass` est une précondition technique déclarée : solde nul de l’actif, composants payants rendus visibles en relocalisant les exemplaires canoniques entre slots et réserve, sans copie ni modification de carte. Il teste une frontière, pas l’historique d’acquisition de ce solde. L’inventaire final reste de117 instances uniques.

Pour MISSION_DRAFT, la preuve d’uniformité du choix des paires et les deux formes anciennes sans timer restent celles des tests139.B réexécutés. Le présent Chrome contrôle l’application et la restitution du choix, pas une nouvelle étude statistique.

Les échéances communes sont conservées après réponses individuelles. Au Marché, seul le nouveau joueur reçoit sa nouvelle fenêtre entière. Ces identités et dates sont vérifiées dans l’état serveur privé ; leurs métadonnées internes ne sont pas exposées au client.

## 5. Reconnexion, intentions incertaines et confidentialité

Deux scènes supplémentaires, chacune D/M :

- **accepted-prep** : PASS_PREPARATION envoyé par React, accepté ; ACK réel coupé. Expiration des autres préparations, entrée MARKET. Resynchronisation et récupération explicite de la même enveloppe : `duplicate`, pas de nouveau passage ni de revenu.
- **unreceived-prep** : l’enveloppe créée par React est retenue avant transmission au serveur ; connexion fermée. À expiration, le serveur applique son fallback. La reprise transmet exactement la même enveloppe : `VERSION_CONFLICT`, sans créer une intention différente.

La coupe/retention concerne le transport, pas les réponses authoritative. Le test ne fabrique aucun ACK accepté. Les paramètres PG sont retirés des enfants ; aucune connexion vers une instance partagée n’est possible par le conducteur, qui ne laisse passer que5174 pour HTTP et3102/5174 pour WebSocket.

Avant GAME_ENDED : pas d’armées, rôles ou ressources adverses dans `players`, pas de métadonnées `deadlines`, pas de classement/débrief pendant les huit premières Vérités. Après reconnexion, égalité intégrale `own` et `ownStacks` dans les scènes terminées avant le STOP de feedback. En GAME_ENDED, les révélations suivent le contrat existant.

Les comparaisons appariées de versions, ACK et nombre/ordre des messages restent celles des39 tests réseau réellement relancés. Les nouvelles scènes n’établissent pas l’absence universelle de canaux temporels.

Les tests mémoire ciblés couvrent aussi : premier CAS gagnant manuel/timeout, conflit/retry, refus prématuré, ancien timer, double expiration, restauration moderne/ancienne, état sans échéance non activé, arrêt et opérations engagées. Aucun CAS interne n’est prétendu observé directement dans Chrome.

## 6. Vérité incorrecte et mixte

Deux scènes par format : huit autres joueurs soumettent par WebSocket, puis le propriétaire complète et confirme le formulaire React. Le conducteur connaît les identités fictives pour préparer les réponses ; aucune liste d’identités adverses n’est injectée dans l’interface.

| Scène | Réponses du propriétaire | Attente indépendante | Résultat serveur et DOM avant découverte du défaut UX |
|---|---|---|---|
| wrong | Huit armées fausses et huit rôles faux | −16 brut, 0 PM | PASS du calcul et du rendu final |
| mixed | Six adversaires entièrement corrects, deux entièrement faux | 12 −4 =8 brut, 2 PM | PASS du calcul et du rendu final |

L’ACK de la dernière soumission est perdu, puis rejoué avec le même commandId/enveloppe. Le serveur finalise une seule fois. La conversion authoritative de141X-R1 est préservée, sans bonus combiné ajouté. Le cas16 brut →5 PM reste la preuve correcte antérieure, non rejouée artificiellement ici.

**Ces PASS économiques ne clôturent pas le feedback de récupération** : l’assertion ajoutée après revue visuelle échoue, §8. Ne pas lire un ancien journal PASS de ces scènes comme un PASS de cette nouvelle assertion.

## 7. Interactions mobiles réellement rejouées

Six tests Chrome mobile existants, inchangés, ont été relancés après les scènes nouvelles :

| Test | Interactions réellement exécutées |
|---|---|
| stage.browser | Neuf sessions React : choix des missions et préparation ; confirmation, refus de version, ACK perdu, reprise, arrivée Marché |
| military.browser | Sept actions militaires, sélections et confirmation ; refus, ACK perdu et reconnexion |
| mechanic.browser | Achats composants, bypass valide/refusé, coûts/charges, récupération et reconnexion |
| counter-intel.browser | Cible, confirmation, pouvoir privé, refus, reprise de l’ACK et restauration |
| strategist.browser INTERVENE | Attaque admissible, confirmation, intervention réelle, récupération et confidentialité |
| strategist.browser PASS | Passage volontaire, récupération, remplacement et confidentialité |

Résultat : **6/6 PASS**, 1,5 minute affichée. Les captures de cette réexécution sont copiées sous `artifacts/step142G/non-regression/` : **35 PNG**, séparées des78 nouvelles captures. Ce ne sont pas six campagnes intégrales ni une nouvelle preuve de tous les pouvoirs des neuf rôles.

La connexion aux parties provisionnées, missions, préparation, marché, militaire, accusations/intervention, Vérité et résultats sont couverts par ces scènes et les preuves C–F conservées. **Lobby/création autonome : absent, hors périmètre supervisé**, pas un PASS déduit d’un écran de connexion.

Pas de débordement horizontal bloquant ni d’erreur JavaScript dans les scènes ayant terminé leurs contrôles. Les captures ne remplacent pas les actions et assertions DOM/réseau. Les nouvelles scènes utilisent1440×900 et390×844. Une campagne complète neuf clients mobiles/neuf manches n’a pas été exécutée ni annoncée.

## 8. Défaut confirmé : message d’attente persistant après ACK

### Reproduction conservée

Commande autorisée :

```powershell
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs --project=desktop --grep wrong
```

Résultat : **0 PASS / 1 FAIL**, assertion à conserver : après le reçu `duplicate`, le bouton de récupération a disparu, mais le texte suivant reste présent pendant les cinq secondes de l’assertion :

> Demande originale retransmise explicitement. Attente de la confirmation du serveur.

La preuve [recovery-observation.json](../../artifacts/step142G/desktop/wrong/recovery-observation.json) constate simultanément : `duplicateAcknowledged:true`, enveloppes identiques, `GAME_ENDED`, `truthPM:0`, bouton absent et message d’attente visible. [Capture après ACK](../../artifacts/step142G/desktop/wrong/02-ack-settled.png), [contexte du test rouge](../../artifacts/step142G/errors/confirmed-stale-recovery-message.md).

### Cause racine vérifiée dans le code actuel

- `apps/client/src/main.tsx`, `recoverOriginal` : renseigne systématiquement `marketMessage` avec le texte d’attente, y compris pour une commande non Marché.
- Traitement du résultat récupéré : `commandRecovery.settle` et les gardes se terminent ; la branche Vérité met à jour `truthMessage` et les flags pending. Elle ne retire pas ce `marketMessage`.
- `MarketResult.tsx` affiche le message tant qu’il est non vide, indépendamment de la phase et de la fin de récupération. Le bandeau est donc encore visible en GAME_ENDED. Une nouvelle page, qui recrée l’état local, le fait disparaître.

**Impact prouvé : feedback trompeur dans le client, pas un défaut de score, de CAS, d’idempotence ou de confidentialité démontré.** La récupération est réellement finie ; le texte ne correspond plus à cet état. Gravité : défaut UX de cohérence, **MAJOR pour le critère de clôture « feedback/pending cohérent »**, sans perte de données ou double effet observé. La présence du même chemin générique pour d’autres commandes est un risque à vérifier, pas une seconde reproduction déclarée acquise.

Le défaut est prouvé sur `wrong` desktop. Après ajout de l’assertion, les cas `wrong` mobile et `mixed` D/M n’ont pas été relancés : **PARTIEL pour ce nouveau contrôle**, même si leur calcul et leur ancienne récupération réseau étaient verts. Aucun test ignoré, supprimé, affaibli ou transformé en `fails`.

### STOP et correction à autoriser

Le prompt interdit toute modification de production sans autorisation explicite. **Aucune correction React appliquée.** Proposition technique à soumettre : retirer ou remplacer le message d’attente générique lorsque la récupération correspondante est définitivement réglée, y compris refus ; préserver l’enveloppe tant que le résultat reste incertain et ne pas toucher aux règles/au transport serveur.

Après autorisation seulement : tests du message pendant incertitude, après succès/duplicate et après refus ; non-régression récupération Marché et non Marché ; relances Chrome wrong/mixed D/M et reprises à expiration. Ne pas masquer simplement le bandeau dans une seule phase finale.

## 9. Exécutions : preuves et chronologie

Demandes normales d’autorisation Codex pour chaque exécution ; toutes accordées. `pnpm.cmd` utilisé sans modifier ExecutionPolicy. Aucun refus d’autorisation contourné.

| Vérification | Résultat réellement obtenu |
|---|---|
| Premier ciblé échéances | 78/78 PASS, dont six nouveaux ; aucun défaut serveur |
| Ciblé final | **113/113 PASS**, six fichiers : huit nouveaux +26 deadlines +23 scheduler +23 mission-timeout +14 strategist-timeout +19 truth-recovery |
| Vitest complet | **1 542/1 542 PASS**,88 fichiers,19,68 s ; **8 nouveaux** par rapport aux1 534 de F |
| WebSocket dédié | **39/39 PASS**, résultat JSON natif du runner archivé |
| TypeScript | `pnpm.cmd exec tsc --noEmit` : sortie0, aucune émission |
| Chrome nouvelles scènes avant contrôle UX renforcé | **20/20 PASS**,1,8 min, puis2/2 market-pass et2/2 accusation-locked ; **24 scènes distinctes D/M** |
| Chrome mobile complémentaire | **6/6 PASS**,1,5 min |
| Reproduction finale de feedback | **1 FAIL**, desktop wrong ; test rouge maintenu, STOP production |

Les24 journaux PASS et24 résumés authoritative initiaux constituent des preuves antérieures à l’ajout de l’assertion UX. Ils sont conservés, **pas présentés comme un nouveau passage final vert**. Le manifeste courant les distingue du FAIL/PARTIEL de la dernière assertion. Vitest et TypeScript n’exécutent pas cette assertion Playwright ; leur vert ne la contredit pas.

Commandes principales :

```powershell
pnpm.cmd exec vitest run tests/browser/expirations142.test.mjs apps/server/src/deadlines.test.ts apps/server/src/isolated-scheduler.test.ts apps/server/src/mission-timeout139.test.ts apps/server/src/strategist-timeout.test.ts apps/server/src/truth-recovery141.test.ts
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs --grep market-pass
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs --grep accusation-locked
pnpm.cmd exec playwright test tests/browser/stage.browser.mjs tests/browser/military.browser.mjs tests/browser/mechanic.browser.mjs tests/browser/counter-intel.browser.mjs tests/browser/strategist.browser.mjs --project=mobile
pnpm.cmd exec vitest run
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts --reporter=json --outputFile=artifacts/step142G/websocket-results.json
pnpm.cmd exec tsc --noEmit
```

Incidents locaux de test conservés :

1. Premier Chrome draft : assertion cherchait « Échéance » alors que l’UI affiche « Temps restant indicatif ». Sélecteur aligné sur le libellé réel ; timestamp exact toujours exigé.
2. Première campagne16 scènes :10 PASS/6 FAIL, sélecteur de reconnexion cherchant Centre d’opérations après passage à GAME_ENDED. L’écran final remplace ce titre. Sélecteur adapté à ces deux états ; assertions de score et de rendu maintenues, puis campagne20/20 verte. Contextes dans `errors/`.
3. Filtre combiné avec symbole `|` : erreur du lanceur Windows avant démarrage des tests ; aucun refus d’autorisation. Les deux filtres ont ensuite été soumis séparément, avec demandes d’approbation normales.
4. La dernière assertion rouge est différente de ces erreurs de conducteur : **elle reproduit le défaut UX réel et n’a pas été corrigée pour passer**.

## 10. Preuves et matrice finale

[Manifeste courant](../../artifacts/step142G/scenes-manifest.json), [résultat WebSocket du runner](../../artifacts/step142G/websocket-results.json), [résumé Vérité expirée](../../artifacts/step142G/mobile/TRUTH_PHASE/authoritative.json), [reproduction du feedback](../../artifacts/step142G/desktop/wrong/recovery-observation.json), captures et journaux par format/scénario. Avant la reproduction :78 PNG nouvelles +35 copies mobiles ; la reproduction ajoute une capture `02-ack-settled.png`, soit **79 PNG nouvelles,114 PNG au total**.

La capture mobile de Vérité mixte a été examinée visuellement ; elle a précisément motivé la vérification du bandeau, et non une conclusion de PASS depuis une image. La preuve finale de défaut repose sur l’ACK et les assertions DOM. Les artefacts livrés ne contiennent ni jetons, URL de session réelle ni snapshots complets ; les handoffs de sessions restent temporaires et sont nettoyés.

| Exigence | Statut courant | Limite exacte |
|---|---|---|
| Six frontières et fallbacks authoritative | **PASS PROUVÉ** | Horloge contrôlée, pas six longues attentes réelles |
| Marché achat/passage et coût unique | **PASS PROUVÉ** | Fixtures déclarées,117 instances, aucun double débit |
| Échéance stable à restauration/reconnexion | **PASS PROUVÉ** | Restauration mémoire ; dates internes originales ; PostgreSQL exclu |
| Intervention après accusation déjà passée | **PASS PROUVÉ** | Même fenêtre, pas de charge ni rejeu |
| Reprise après expiration acceptée / jamais reçue | **PASS PROUVÉ réseau et état** | Contrôle générique du bandeau dans ces scènes : **NOT TESTED** après la découverte finale |
| Vérité incorrecte/mixte, conversion et DOM | **PASS PROUVÉ du résultat** | Réponses soumises par React, raw et PM vérifiés, pas certification du feedback |
| Feedback après ACK récupéré, wrong desktop | **FAIL** | Message d’attente persistant malgré fin de récupération |
| Nouveau contrôle feedback wrong mobile/mixed D/M | **PARTIEL** | Anciennes assertions vertes ; nouvelle assertion non relancée après STOP |
| Mobile : formulaires/actions critiques rejoués | **PASS PROUVÉ borné** | Six parcours réels, pas neuf clients mobiles sur neuf manches |
| Lobby autonome | **ABSENT / hors périmètre** | Pas transformé en PASS par la connexion provisionnée |
| G09/G12 globalement clos | **PARTIEL** | Défaut de feedback nécessite une correction React autorisée |
| G11 revue indépendante | **NOT TESTED dans ce lot** | 142.H non engagé |
| Persistance distribuée/scheduler historique | **BLOCKED hors périmètre, NO-GO** | Aucun raccordement ni preuve nouvelle |

## 11. Isolation et arrêt

MAIN/TEST et leurs parties n’ont été ni consultés ni commandés. Aucun PostgreSQL partagé, migration, nouvelle dépendance, règle, scheduler historique ou multiprocessus. Les tests SQL existants utilisent leurs exécuteurs fictifs, pas une base partagée.

Nouveaux parcours uniquement3102/5174 ; sessions éphémères, `InMemoryGameRepository`, noms `isolated-browser-*`, catalogue officiel explicitement activé. Les trois tests de reconnexion réseau historiques gardent leur port loopback éphémère de test ; aucune instance partagée visée.

Les tests ont fermé contextes/sockets, arrêté le client par IPC, l’hôte par son contrôle privé, attendu la fermeture du scheduler et supprimé les seuls répertoires temporaires possédés. Après le test rouge : **0 Node isolé résiduel,0 Chrome Playwright résiduel**, inventaire autorisé en lecture seule ; **3102/5174 libres**.

| Instance | Avant/après |
|---|---|
| MAIN3000 | PID7336 inchangé, en écoute |
| TEST3001 | PID5860 inchangé, en écoute |
| Client historique5173 | PID18360 inchangé, en écoute |

Aucun processus global arrêté. La seule exécution après confirmation du défaut est le contrôle de nettoyage, pas une campagne supplémentaire ni un contournement du STOP.

## 12. Verdict et prochaine intervention proposée

**142.G PARTIELLE, non terminée : G09/G12 ne sont pas proposés à clôture.** Les nombreuses preuves vertes de serveur et d’interactions sont conservées ; le nouveau FAIL de feedback n’est pas masqué par ces totaux.

Proposition : **142.G-R1 — correction locale autorisée du feedback de récupération**, limitée au client et aux tests, sans gameplay ni contrat serveur. Attendre l’autorisation de modifier React, corriger le message périmé et faire passer la reproduction ainsi que les variantes succès/refus, desktop/mobile, avec non-régression des récupérations existantes. La revue indépendante142.H ne doit venir qu’après clôture validée de ce point.

Réserves héritées maintenues : révocation silencieuse acceptable en exploratoire supervisé seulement, intention locale volatile après destruction de page, versions historiques à oracle conservées, V1 autonome absent, lobby autonome et PostgreSQL distribués exclus.

**STOP après le rapport142.G. Aucune correction de production, aucun engagement de142.H. Attente d’autorisation explicite.**

---

## 13. Reprise142.G-R1 — autorisation et correction minimale

L’utilisateur a explicitement autorisé une correction minimale React et ses tests. Le rapport, le test rouge, `MarketResult`, `CommandRecoveryPanel`, `CommandRecovery.settle`, le handler WebSocket et le contrat de reconnexion/idempotence ont été relus avant modification.

Le défaut est entièrement local : la fonction nommée `recoverMarketCommand` dans `main.tsx` écrit le message d’attente générique. Le handler termine correctement la récupération mais ne retirait pas ce message pour les actions non Marché. Le rendu de `MarketResult` reflétait simplement cet état devenu périmé. Aucun manque de protocole, de donnée privée ou de confirmation serveur.

**Diff de production complet : une ligne dans `apps/client/src/main.tsx`, après le règlement de la commande par l’ACK authoritative.**

```diff
 const recovered=commandRecovery.current.settle(message.result);refreshRecovery();
+if(recovered)setMarketMessage("");
```

La condition existante `settle` exige l’identifiant courant, une GameView de la bonne partie, la cohérence de version et un résultat qui permet de conclure. Un ACK étranger, non vérifiable ou une révocation sans vue ne la satisfait pas. La ligne ajoutée ne règle aucune commande et n’infère aucun succès : elle retire seulement le texte d’attente **après** cette validation existante.

Pour une commande Marché, le handler existant renseigne ensuite le message spécifique d’achat/passage/refus. Aucun reçu ni message économique n’est supprimé par un masquage global du composant. Pour les autres commandes, leurs messages spécifiques continuent de provenir des branches existantes. Un refus fiable efface l’attente sans devenir une acceptation.

Fichiers modifiés dans R1 :

- `apps/client/src/main.tsx` : ligne ci-dessus, seul changement de production.
- `apps/client/src/command-recovery.test.tsx` : trois tests supplémentaires sur l’attente courante, l’ACK étranger, l’équivalence normal/récupéré et l’ACK non vérifiable.
- `tests/browser/expirations142.test.mjs` : le harnais conserve une ancienne enveloppe réellement acceptée et la transmet uniquement dans son handoff temporaire privé, pour produire un véritable ACK doublon de contrôle.
- `tests/browser/expirations142.browser.mjs` : contrôle de cet ACK étranger pendant l’attente, contrôle du bandeau après les reprises acceptées/refusées à expiration ; artefacts R1 séparés.
- Ce rapport et les preuves R1.

Aucun changement de `command-recovery.ts`, `MarketResult.tsx`, serveur, moteur, protocole, projection privée, scheduler, persistance, catalogue ou règle LOCKED. Les douze fichiers de production présents dans le manifeste antérieur restent inchangés ; ce suivi antérieur ne comprenait pas `main.tsx`, dont le changement autorisé est décrit par le diff. Les empreintes courantes des fichiers modifiés sont ajoutées au manifeste R1.

## 14. Preuves de règlement et de conservation de l’attente

### Test rouge initial conservé

La commande initiale a été exécutée immédiatement après la correction :

```powershell
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs --project=desktop --grep wrong
```

**1/1 PASS**, 14,8 secondes. L’assertion `expect(stale).toHaveCount(0)` n’a été ni retirée ni affaiblie. Les assertions de score, GAME_ENDED, enveloppe et bouton de récupération ont aussi été conservées. Cette scène est ensuite réexécutée dans la campagne complète R1 ; elle n’est pas comptée deux fois.

Le premier passage de reprise a renouvelé le fichier courant `step142G/desktop/wrong/recovery-observation.json`. Le constat rouge reste dans le contexte d’échec archivé. Le rapport, le manifeste d’échec et une capture mobile du bandeau avant correction sont aussi conservés sous [before-fix](../../artifacts/step142G-R1/before-fix/report.md). Les résultats R1 à consulter sont ceux de leur dossier distinct.

### Véritable ACK d’une autre commande

Les quatre scènes Vérité `wrong`/`mixed`, desktop/mobile, ajoutent cette séquence :

1. Soumission React confirmée ; ACK réel accepté perdu ; récupération demandée explicitement après reconnexion.
2. Le proxy retient la retransmission courante avant livraison, et renvoie sur le même vrai WebSocket une ancienne enveloppe du même joueur, déjà acceptée pendant la préparation auxiliaire du scénario.
3. Le serveur réel répond `duplicate` pour cet ancien identifiant. Ce résultat est livré au client. Le test exige alors que **le bandeau d’attente et les contrôles de commande en attente restent présents**.
4. La retransmission courante est libérée ; son ACK réel correspondant revient. Le panneau de récupération et le texte d’attente doivent disparaître.

Aucun ACK n’est fabriqué. L’ancienne enveloppe est un probe réseau déclaré, pas une nouvelle intention métier React. Son rejeu est idempotent ; aucune donnée du handoff privé n’est publiée dans les artefacts.

Les quatre [journaux foreign-ack](../../artifacts/step142G-R1/desktop/wrong/foreign-ack-observation.json) confirment l’ACK étranger reçu et l’attente courante préservée. Les [observations après ACK](../../artifacts/step142G-R1/desktop/wrong/recovery-observation.json) confirment `waitingMessageVisible:false`, bouton absent, enveloppes égales, état final et score corrects. Le même parcours est vert sur mobile et pour la Vérité mixte.

### Reprises après expiration et autres garanties

- `accepted-prep` D/M : après expiration et reconnexion, l’ACK duplicate règle la même intention ; bandeau absent après règlement.
- `unreceived-prep` D/M : le même envoi devenu périmé est refusé `VERSION_CONFLICT` ; bandeau absent, sans message local d’acceptation ajouté.
- Tests unitaires : ACK normal et récupéré laissent les mêmes flags/actions de récupération ; un ACK d’un ancien commandId conserve l’attente de la nouvelle commande ; un ACK sans preuve exploitable ne la termine pas ; capture concurrente refusée et retransmission strictement égale.
- La reconnexion seule ne produit aucune nouvelle commande métier. Les reprises restent déclenchées explicitement et conservent le commandId, le payload et la version d’origine.
- Les gardes CAS/idempotence, les projections et la confidentialité ne sont pas modifiées. Les39 tests WebSocket appariés et de concurrence ont été réexécutés, pas seulement cités.

## 15. Résultats finaux après correction

Toutes les commandes de test ont été soumises avec une demande normale d’autorisation Codex et effectivement autorisées. Aucun refus d’exécution ni contournement dans R1. `pnpm.cmd`, aucune modification d’ExecutionPolicy.

| Vérification | Résultat R1 |
|---|---|
| Régression Chrome initialement rouge | **1/1 PASS**, puis incluse dans la campagne24/24 |
| Vitest client ciblés | **75/75 PASS**, six fichiers, dont13 command-recovery comprenant les3 nouveaux tests |
| Suite Vitest complète | **1 545/1 545 PASS**,88 fichiers ; **3 nouveaux** par rapport à142.G |
| WebSocket dédiés | **39/39 PASS**, résultat natif JSON du runner ; inclus dans la suite Vitest, pas ajoutés au total |
| TypeScript sans émission | **PASS**, code0, aucun diagnostic |
| Chrome nouvelles scènes et expirations | **24/24 PASS**, desktop1440×900/mobile390×844,2,2 minutes affichées |
| Chrome mobile de non-régression | **6/6 PASS**,1,6 minute : missions/préparation, militaire, Mécanicien, contre-Intel, intervention/passage Stratège |
| Preuves nouvelles | **24 journaux PASS,24 résumés authoritative,82 captures**, plus35 captures de non-régression mobile et1 capture historique conservée |

Commandes principales R1 :

```powershell
pnpm.cmd exec vitest run apps/client/src/command-recovery.test.tsx apps/client/src/truth-recovery141.test.ts apps/client/src/stage-decision.test.tsx apps/client/src/market-command.test.tsx apps/client/src/accusation-recovery.test.tsx apps/client/src/strategist-recovery.test.tsx
pnpm.cmd exec vitest run --reporter=json --outputFile=artifacts/step142G-R1/vitest-results.json
pnpm.cmd exec vitest run apps/server/src/official-market-network.test.ts apps/server/src/reconnection-network.test.ts --reporter=json --outputFile=artifacts/step142G-R1/websocket-results.json
pnpm.cmd exec tsc --noEmit
pnpm.cmd exec playwright test tests/browser/expirations142.browser.mjs
pnpm.cmd exec playwright test tests/browser/stage.browser.mjs tests/browser/military.browser.mjs tests/browser/mechanic.browser.mjs tests/browser/counter-intel.browser.mjs tests/browser/strategist.browser.mjs --project=mobile
```

**Aucun test échoué pendant R1.** Aucun test supprimé, désactivé ou passé en `fails`. Aucun nouvel incident de syntaxe ou de conducteur. Les résultats bruts JSON de [Vitest](../../artifacts/step142G-R1/vitest-results.json) et du [WebSocket](../../artifacts/step142G-R1/websocket-results.json) sont conservés ; le [manifeste des scènes](../../artifacts/step142G-R1/scenes-manifest.json) distingue les24 scènes des six non-régressions et des preuves historiques.

Captures examinées : [desktop après ACK](../../artifacts/step142G-R1/desktop/wrong/02-ack-settled.png), [mobile après ACK](../../artifacts/step142G-R1/mobile/mixed/02-ack-settled.png). Le bandeau périmé est absent ; le classement authoritative reste lisible. Les assertions DOM et réseau complètent cette revue visuelle. Pas de débordement horizontal ni d’erreur JavaScript dans les scènes contrôlées.

## 16. Matrice finale de142.G après R1

| Critère du lot | Statut final proposé | Preuve / borne |
|---|---|---|
| Six deadlines exacts et réception des fallbacks | **PASS PROUVÉ** | Six scènes D/M réexécutées, `duration−1`, `+1`, `+0`, mêmes durées LOCKED |
| Snapshot/restauration et reconnexion sans prolongation | **PASS PROUVÉ** | Nouvel hôte mémoire, fenêtres/dates conservées, own/ownStacks identiques |
| Marché achat automatique ou passage | **PASS PROUVÉ** | Deux frontières, débit correct/absent et117 instances |
| Accusation/Stratège indépendants à même échéance | **PASS PROUVÉ** | Choix déjà passé conservé, intervention sans charge |
| ACK perdu accepté / intention jamais reçue après expiration | **PASS PROUVÉ** | Même enveloppe ; duplicate ou refus périmé ; bandeau réglé dans les deux cas |
| Test rouge de feedback wrong desktop | **PASS PROUVÉ** | Assertion originale conservée, vraie correction client |
| Feedback wrong mobile/mixed D/M | **PASS PROUVÉ** | Nouvelle assertion désormais exécutée dans les quatre scènes |
| ACK étranger / attente encore réelle | **PASS PROUVÉ** | Vrai ACK doublon d’une ancienne commande ; attente courante toujours affichée |
| ACK normal/récupéré, doubles soumissions | **PASS PROUVÉ borné** | Tests ciblés, gardes existantes, clics doubles et replay dans Chrome |
| Vérité incorrecte/mixte et résultats | **PASS PROUVÉ** | −16→0 et8→2, DOM, serveur, reconnexion et GAME_ENDED manche9 |
| Interactions mobiles critiques du périmètre supervisé | **PASS PROUVÉ borné** |24 scènes D/M +6 parcours mobiles ; preuves C–F conservées |
| Confidentialité/CAS/idempotence | **PASS PROUVÉ sur scénarios nommés** |39 tests réseau, suite complète et enveloppes égales ; aucun nouveau champ exposé |
| Lobby autonome, panne PostgreSQL, multiprocessus | **Hors périmètre / BLOCKED** | Aucune fonctionnalité ni certification ajoutée |

**Aucune lacune critique d’expiration/mobile encore ouverte dans le périmètre fini de G09/G12 décrit par B et réexécuté ici.** Ce constat n’étend pas les preuves aux exclusions : neuf clients mobiles pendant neuf manches complètes, tous croisements de pouvoirs, décompte local exactement calibré pendant les sauts de l’horloge serveur, panne réelle d’un stockage PostgreSQL, anciens contrats à oracle, autonomie du lobby. Ces limites restent documentées ; elles ne sont pas arbitrairement converties en PASS.

## 17. Isolation après R1

Le banc reste exclusivement mémoire3102/5174, catalogue officiel opt-in et sessions temporaires distinctes. Aucun PostgreSQL partagé, sauvegarde existante, migration, scheduler historique, multiprocessus ou dépendance. Les tests SQL de la suite utilisent leurs exécuteurs isolés habituels ; trois tests réseau de reconnexion conservent leur loopback éphémère existant.

Après les tests : contextes/sockets fermés, client arrêté par IPC, hôtes fermés normalement, timers arrêtés et répertoires temporaires possédés nettoyés. Contrôle final autorisé en lecture seule : **0 Node isolé résiduel,0 Chrome Playwright résiduel**. **3102/5174 libres** ; MAIN3000 PID7336, TEST3001 PID5860 et client historique5173 PID18360 inchangés, en écoute. Aucun processus historique arrêté ni redémarré, aucune commande vers leurs parties.

Les artefacts n’exposent aucun jeton, URL de session réelle ou snapshot complet. L’enveloppe ancienne utilisée comme probe n’est transmise qu’au harnais et au serveur mémoire fictif, jamais ajoutée à GameView ni à un événement public.

## 18. Verdict actualisé et STOP

**142.G : PASS dans le périmètre borné G09/G12 documenté, proposé à validation utilisateur après142.G-R1.** Le défaut démontré est corrigé, l’assertion initialement rouge passe et les autres critères du lot ont été réexécutés. Aucune régression connue restante dans ces vérifications.

**NO-GO certification navigateur globale maintenu**, dans l’attente de la revue indépendante de grille et de traçabilité proposée pour142.H. **NO-GO déploiement persistant multiprocessus maintenu**, indépendant des résultats mémoire. GO exploratoire supervisé antérieur inchangé.

**STOP après142.G-R1 et ce rapport actualisé.142.H non engagé. Attendre validation explicite.**
