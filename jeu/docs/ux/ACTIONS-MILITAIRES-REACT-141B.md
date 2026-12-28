# Étape 141.B — Sept actions militaires de base dans React

Date : 04/11/2026. **Lot implémenté et testé, proposé pour validation.** Arrêt après 141.B ; 141.C non engagé.

## 1. Audit préalable et contrats

Références : [plan 141.A](PLAN-GAMEPLAY-REACT-141A.md), [audit 140](../audits/AUDIT-MVP-GLOBAL-140.md), journal LOCKED, M2.4/M2.6/M2.7/M2.13 et architecture M3. Le cahier V1 autonome reste indisponible dans le dépôt identifié ; son contenu n'est pas reconstitué.

Vérification directe de `packages/protocol/src/index.ts`, `apps/server/src/transport.ts`, adaptateur/service authoritative, `programMilitaryAction`, `revealMilitaryActions`, `projectGameView`, militaire React et mécanismes de récupération/version/session. Les contrats existants sont suffisants pour les sept actions : **aucune extension de GameView ni modification du protocole/moteur/serveur de production**.

| Action exacte | Commande / payload | Cible | Coût existant | Validation authoritative et refus |
|---|---|---|---|---|
| ATTACK | PROGRAM_MILITARY `{actionType:"ATTACK",targetPlayerId}` | Autre joueur existant, même déconnecté | 1 énergie | Phase, action connue, cible présente/autre joueur, énergie et verrou |
| DEFENSE | PROGRAM_MILITARY `{actionType:"DEFENSE"}` | Aucune, champ omis | 1 | Idem ; TARGET_NOT_ALLOWED si cible envoyée |
| JAMMER | PROGRAM_MILITARY `{actionType:"JAMMER"}` | Aucune, champ omis | 2 | Idem ; blocages et absence de remboursement inchangés |
| INTEL_FORCE | PROGRAM_MILITARY `{actionType:"INTEL_FORCE",targetPlayerId}` | Autre joueur existant | 1 | Idem ; aucun résultat à la programmation |
| INTEL_ROLE | PROGRAM_MILITARY `{actionType:"INTEL_ROLE",targetPlayerId}` | Autre joueur existant | 2 | Idem |
| INTEL_ARMY | PROGRAM_MILITARY `{actionType:"INTEL_ARMY",targetPlayerId}` | Autre joueur existant | 3 | Idem |
| EXERCISE | PROGRAM_MILITARY `{actionType:"EXERCISE"}` | Aucune, champ omis | 0 | Phase/verrou/type/cible ; reste le fallback existant |

Données reçues utilisées : phase, manche/version, joueurs publics et session, `own.military.locked/action`. Les coûts affichés viennent de `MILITARY_ACTIONS`, déjà employé par le client avant ce lot. Aucun coût ni solde n'est envoyé dans le payload. Le moteur contrôle l'énergie disponible ; la programmation l'engage et la révélation la débite.

Avant : deux choix et un guard refusant explicitement les cinq autres. Après : sept choix connus, quatre ciblés et trois sans cible. Aucun ajout des pouvoirs spéciaux, notamment SOLDIER_BOOSTED_ATTACK.

## 2. Client React et fiabilité

- `military.ts` : type dérivé des actions existantes, labels/coûts, classification du ciblage, rejet des types inconnus, validation indicative de cible, guard synchrone étendu. Message d'énergie insuffisante rendu générique, sans affirmer à tort que toute action coûte 3 ; messages pour cible interdite et action inconnue.
- `MilitaryPanel.tsx` : formulaire et confirmation pour les sept choix ; changement d'action efface la cible. Les actions non ciblées n'affichent pas de sélecteur de joueur et le payload omet la cible. Récapitulatif verrouillé construit uniquement depuis la vue serveur. Texte précisant engagement/débit et attente sans compte à rebours inventé. Styles existants conservés.
- `main.tsx` : PROGRAM_MILITARY utilise désormais le `CommandRecovery` existant et son enveloppe conservée. Le pending et la garde bloquent une nouvelle intention tant que la précédente est incertaine. Resynchronisation explicite, puis récupération volontaire du même ID/payload/version. Le reçu authoritative met fin à cette attente ; la vue et les filtres de session/epoch/gameVersion existants restent la source de vérité.

En cas de VERSION_CONFLICT, la réponse réelle actualise la vue et présente le refus ; l'utilisateur doit confirmer à nouveau après vérification. Un nouvel ID est alors permis pour une tentative définitivement refusée, pas pour remplacer une demande encore incertaine. Les ACK perdus n'entraînent aucun renvoi automatique. Une programmation déjà acceptée peut être restaurée comme verrouillée avant même la récupération de son reçu.

Erreurs couvertes : énergie insuffisante, cible manquante/invalide/interdite, phase terminée, action déjà verrouillée, version périmée et refus génériques. Aucune validation locale ne garantit une acceptation serveur.

Le fallback militaire reste EXERCISE pour les décisions encore attendues à l'expiration authoritative. Aucun nouveau timer client, aucune modification des échéances ou du scheduler. Une vue verrouillée reçue remplace le formulaire, y compris après expiration ou reconnexion.

## 3. Tests exécutés

| Vérification | Résultat final |
|---|---|
| Ciblés : militaire React, récupération, transport et idempotence | **62/62**, 4 fichiers |
| Suite complète `pnpm.cmd exec vitest run --maxWorkers 2` | **816/816**, 50 fichiers, aucun échec |
| `pnpm.cmd exec tsc --noEmit` | **Réussi**, code 0, sans émission |
| `pnpm.cmd exec playwright test tests/browser/military.browser.mjs --output artifacts/step141B/results` | **2/2**, Chrome desktop et mobile, 25,5 s |
| Réseau isolé dans Vitest | `official-market-network.test.ts` **6/6**, dont nouveau scénario militaire ; `reconnection-network.test.ts` **3/3** |

**22 nouveaux tests Vitest** : 21 cas paramétrés dans `military.test.tsx` (trois par action) et un scénario réseau. Le fichier militaire passe de 16 à 37 tests. Les tests antérieurs rejetant ATTACK comme non pris en charge et décrivant deux choix ont été actualisés pour vérifier respectivement un type réellement inconnu et les sept choix : pas de suppression de garde ou de couverture.

### Tests React/service

Pour chaque action : payload ciblé ou sans cible, joueur déconnecté admissible, cibles impossibles, pending et garde contre double envoi ; commande réellement acceptée par AuthoritativeGameService, énergie engagée sans débit prématuré, restauration du verrou/cible/coût/status, projection adverse sans programmation, récupération originale et résultat duplicate sans mutation supplémentaire. Refus de phase et de version avec vue authoritative et absence de verrou spéculatif.

Les tests existants de rendu, refus d'énergie, Agent Double, confirmations et synchronisation restent exécutés. Les tests de confirmations interactives sont complétés par Chrome, pas revendiqués à partir du seul rendu statique.

### Réseau réel Vitest

Nouvelle partie fictive indépendante, neuf joueurs, vrai WebSocket sur 3102 et dépôt mémoire. Choix des missions, PASS préparation et Marché, puis les sept PROGRAM_MILITARY ; deux autres programmations terminent la fenêtre. Le test vérifie l'engagement sans baisse de l'énergie projetée avant révélation puis le débit exact unique à ACCUSATION_WINDOW et le statut REVEALED. Une reconnexion restitue l'attaque acceptée ; le même commandId est rejoué et renvoie duplicate. Aucune action adverse dans la projection publique.

### Chrome réel desktop/mobile

Chaque projet passe par le vrai React sur 5174 et le serveur mémoire sur 3102 ; profils Chrome temporaires. Neuf joueurs sont préparés via de vraies commandes réseau ; sept sessions sont successivement pilotées par Chrome pour **jouer les sept actions**, chacune avec choix, cible éventuelle, confirmation et état verrouillé. Les deux autres joueurs complètent les neuf programmations jusqu'à ACCUSATION_WINDOW.

Un refus réel est provoqué sans réponse fabriquée : une autre commande militaire commette pendant que le premier envelope est déjà formé, avant sa transmission. Le serveur retourne VERSION_CONFLICT. Chrome affiche l'erreur et exige une nouvelle confirmation. Ensuite le test coupe le transport au moment de l'ACK accepté : reconnexion, vue verrouillée, récupération explicite. Les deux dernières enveloppes sont identiques et le reçu indique duplicate.

L'interception Playwright relaie les vrais messages ; elle ne fabrique aucun résultat authoritative. Elle sert seulement à contrôler la concurrence et la perte d'ACK. Les sept payloads issus de React sont inspectés. Zéro erreur JavaScript de page, aucun débordement horizontal détecté aux tailles 1440×900 et 390×844.

Premier passage Chrome sans le scénario de conflit : 2/2. Lors de l'ajout du conflit, une assertion contrôlait le reçu trop tôt, dès disparition du bouton de retransmission : deux échecs de test conservés comme diagnostic, puis attente explicite de l'ACK `duplicate` et relance finale 2/2. Aucun correctif de production imposé par cet échec asynchrone, aucune attente de fond supprimée.

## 4. Captures et contrôle visuel

**30 captures** : pour chaque viewport, sept confirmations, sept récapitulatifs verrouillés et un refus d'attaque. Dossiers `artifacts/step141B/desktop/` et `artifacts/step141B/mobile/`. Résultat Playwright dans `artifacts/step141B/results/`.

Exemples :

- [Confirmation d'attaque desktop](../../artifacts/step141B/desktop/ATTACK-confirmation.png).
- [Refus concurrent desktop](../../artifacts/step141B/desktop/ATTACK-refused.png).
- [Confirmation du brouilleur mobile](../../artifacts/step141B/mobile/JAMMER-confirmation.png).
- [Renseignement Armée verrouillé mobile](../../artifacts/step141B/mobile/INTEL_ARMY-locked.png).

Inspection visuelle directe effectuée sur le refus desktop et la confirmation JAMMER mobile : texte lisible, contraste et boutons cohérents avec les styles existants, pas de débordement majeur. Les captures des autres actions sont accompagnées des assertions d'interaction ; pas d'audit graphique exhaustif ni de téléphone physique revendiqué. Aucune refonte artistique.

## 5. Confidentialité et extensions

**Aucune extension de GameView.** Pas de programmation, rôle, armée, Force ou renseignement adverse ajouté. Les cibles affichées sont les identités publiques ; aucune exclusion selon identité secrète. La programmation ne devient pas un renseignement reçu. Les carnets et résultats existants gardent leur calendrier de livraison.

Le coût affiché est une donnée de règle existante, pas une nouvelle donnée privée. L'identifiant stable est celui de la commande conservée ; aucun snapshot complet ou secret ajouté au stockage navigateur. Les captures se limitent aux panneaux de jeu et ne montrent pas les jetons ou URL de session. Les sorties brutes des lanceurs ne sont pas transmises.

## 6. Fichiers concernés

Modifiés :

- `apps/client/src/military.ts`.
- `apps/client/src/MilitaryPanel.tsx`.
- `apps/client/src/main.tsx`.
- `apps/client/src/military.test.tsx`.
- `apps/server/src/official-market-network.test.ts` — test uniquement.

Créés :

- `tests/browser/military.browser.mjs`.
- `docs/ux/ACTIONS-MILITAIRES-REACT-141B.md`.
- Captures et résultats de test sous `artifacts/step141B/`.

## 7. Limites et isolation

- La récupération conserve l'enveloppe en mémoire de la session, pas au travers d'un rechargement complet F5. Aucun nouveau transport ni stockage durable de commandes.
- Pas de compte à rebours : GameView ne fournit pas d'échéance. Les timers authoritative existants sont préservés ; leur certification ne devient pas une activation du scheduler historique.
- Pas d'interface Soldat renforcé, pouvoir spécial, journal complet de combat ou modification des capacités. Les scénarios s'arrêtent après la programmation/révélation et ne constituent pas une partie entière de neuf manches jouée dans Chrome.
- Non-régression Marché, Mécanicien, pouvoirs, accusations, renseignement, Vérité et classement vérifiée dans Vitest. Les anciens Playwright Marché ne sont pas relancés dans ce lot ; pas de nouvelle certification navigateur de ces autres interfaces annoncée.
- Aucun accès PostgreSQL partagé, aucune migration, sauvegarde historique consultée/modifiée, installation, changement de catalogue ou règle. Serveurs de tests mémoire uniquement, variables PostgreSQL exclues des enfants Chrome, aucun fallback MAIN/TEST.
- Contrôles avant/après : MAIN **3000/PID 7336**, TEST **3001/PID 5860**, client historique **5173/PID 18360**, actifs et inchangés. Aucun redémarrage ou commande de jeu adressé à ces instances.
- Serveurs éphémères fermés par les tests ; **3102/5174 libres** au contrôle final. Recherche filtrée des processus Node de tests/lanceurs/Playwright sans résidu. Aucun scheduler historique ou multiprocessus raccordé.

**Arrêt après 141.B. Validation explicite attendue ; aucune étape 141.C commencée.**
