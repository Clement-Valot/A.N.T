# Étape 141.I.2 — Cadrage de la désinformation adverse

Date : 04/11/2026. **Audit et plan uniquement, aucune implémentation adverse réalisée.** Le volet personnel est terminé et soumis à validation dans [141.I.1](AGENT-DOUBLE-SECURISE-141I1.md), après correction explicite du §7 par l'utilisateur. Son implémentation ne ferme pas l'oracle adverse.

## 1. Contrat actuel et preuve de l'oracle

`DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType:ARMY|ROLE,value}` : PREPARATION avant ready ; joueur DOUBLE_AGENT ; autre joueur existant ; une charge/partie. Domaine validé depuis 141.F, puis comparaison de value à la vraie armée ou au vrai rôle de la cible.

Égalité : DOMAIN_REJECTED / DISINFORMATION_MUST_BE_FALSE, sans charge ou mutation. Différence : acceptation, charge consommée et programmation privée. L'ACK, l'absence/présence de l'action disponible, le ledger accepté et la répétition des commandes distinguent les deux cas. Le risque est démontré dans `disinformation-oracle141.test.ts` pour les deux domaines, sur états fictifs.

La désinformation adverse n'a actuellement aucun formulaire React. Son absence ne ferme pas le chemin réseau. La couverture personnelle vise au contraire soi-même ; son refus de propre vérité ne constitue pas la preuve d'oracle adverse.

## 2. Décisions désormais acquises

La demande 141.I valide aussi pour ce pouvoir : génération **uniforme** serveur d'une fausse valeur admissible, cachée au programmeur ; nouvelle politique uniquement pour nouvelles parties avec versionnement explicite. La portée générale n'est plus à arbitrer et l'option de laisser une valeur vraie n'est plus proposée.

La cible adverse existe déjà dans la règle. **Ne pas la supprimer ou l'ajouter à COVER** : ce serait changer les pouvoirs au-delà de R1–R5. Une charge, phase, blocages, priorité, déclenchement et scores inchangés.

## 3. Contrat cible proposé pour le futur lot adverse

`DOUBLE_AGENT_DISINFORMATION {targetPlayerId,intelType:ARMY|ROLE}` pour la future politique adverse. Le serveur lit le secret de cette cible, choisit uniformément dans ARMIES ou les neuf rôles moins la vérité et stocke la valeur interne avec l'activation. Aucun value exact fourni par le joueur, aucun refus d'égalité sur sa proposition, aucune valeur générée dans ACK/GameView/erreur.

Le candidat recevable consomme une charge identique quel que soit le secret. La première tentative correspondante non bloquée utilise la valeur ; JAMMER et Espion restent prioritaires, puis la couverture personnelle, puis cette désinformation. Le carnet reçoit une valeur ordinaire sans provenance.

`beginRound` actuel nettoie les paramètres de désinformation ; ne pas introduire une persistance intermanches par analogie avec le sabotage carte. Les anciennes valeurs acceptées et livraisons restent inchangées ; aucun re-tirage au chargement.

## 4. Versionnement et coexistence avec le sous-lot personnel

Le sous-lot 141.I.1 n'autorise pas à convertir cette commande adverse. Une version intermédiaire de partie avec couverture générée doit donc garder le contrat adverse actuel explicitement identifié, sans annoncer un oracle adverse fermé.

Pour le futur lot adverse, distinguer au moins les capacités effectivement implémentées : politique historique ; politique personnelle seule ; politique personnelle et adverse. Réutiliser le champ rulesetVersion persisté avec une correspondance de contrats explicite, pas un booléen client qui basculerait les règles. Le schéma exact reste à concevoir après autorisation du futur lot ; aucune migration ou bascule de partie en cours ici.

La version intermédiaire effective est `ANT_MVP_1_SERVER_COVER`. Elle conserve explicitement le contrat adverse historique. R3 impose sa conservation pour les parties déjà créées : la future génération adverse devra commencer dans des parties créées sous une nouvelle version effectivement disponible, sans conversion silencieuse de la période intermédiaire. L'identifiant et l'activation de cette future version sont à cadrer dans le prochain lot autorisé ; cette immutabilité n'est pas un nouvel arbitrage proposé.

Maintenir les payloads historiques valides et la récupération des commandId déjà acceptés, sans réinterpréter un ancien refus comme une activation générée. Les anciens clients ne doivent pas voir leur value simplement supprimé puis une autre intention exécutée sous le même ID.

## 5. Projection, événements et confidentialité

La vue propre pourrait exposer charge/usage et programmation cible/type, sans valeur, tirage ou motif d'égalité. Toute indication de consommation ou résultat susceptible de révéler des Intel adverses doit rester dans la visibilité explicitement autorisée par R5 ; ne pas ajouter de nouveaux événements de renseignement sous couvert de restitution.

La valeur générée persiste dans le snapshot interne. Aucun log brut de candidat/payload enrichi ou GameState. Les événements historiques existants restent leurs faits d'origine ; le stockage actuel n'est pas un event sourcing complet et un nouveau journal n'est pas une condition implicite de ce cadrage.

Conséquence incontournable : la première étape personnelle peut masquer sa propre valeur mais ne résout pas ce refus adverse tant que le futur lot adverse n'est pas implémenté. Documenter cette limite dans toute annonce de sécurité.

## 6. Tests et plan futur

1. Capturer l'oracle historique dans les tests legacy existants ; définir la version adverse et le payload sans value, admission indépendante de la vérité.
2. Génération sur toutes les vérités de cible, 2/8 candidats, charge unique et valeur fixée au CAS ; aucun nouveau tirage sur duplicate/restauration.
3. Comparer deux mondes initialement indistinguables au programmeur : mêmes ACK et champs permis avant livraison, sans value, index, provenance ou erreur d'égalité.
4. Tentative bloquée, type non correspondant, couverture prioritaire, consommation unique, fin de manche, absence d'Intel, concurrence, ACK perdu et version obsolète.
5. Snapshots et payloads des trois périodes de contrat, commandes engagées/récupérées et vieux clients ; aucune migration de partie historique.
6. Réseau mémoire 3102/5174 puis interface cible/type et Chrome desktop/mobile après autorisation ; aucun résultat serveur fabriqué dans React.

Ces points nécessitent un **lot d'implémentation adverse distinct et explicitement autorisé**. Aucun nouveau choix de gameplay n'est proposé sur coût ou effet. Le plan de compatibilité devra respecter la frontière des versions ci-dessus. Toute visibilité supplémentaire de consommation ou d'historique non déductible des sources exigerait une décision explicite ; aucun changement de ce genre n'est nécessaire à la simple suppression du choix de fausse valeur déjà décidée par R2.

## 7. État final et isolation

L'admission adverse reste inchangée. Les deux tests `disinformation-oracle141.test.ts` ont été réexécutés avec succès dans la suite complète **952/952** et dans le dernier ciblé **37/37**. Ils comparent deux états fictifs initialement indistinguables pour le programmeur : proposition égale à la vérité cachée → `DISINFORMATION_MUST_BE_FALSE`, sans charge ; proposition différente → succès et charge consommée. La démonstration couvre ARMÉE et RÔLE, effets visibles, rejeux et restauration ; ce n'est pas une nouvelle validation navigateur du pouvoir adverse.

Les tests de non-divulgation futurs devront comparer les observations autorisées avant/après acceptation, refus, duplicate, reconnexion, livraison bloquée/non bloquée et restauration, puis les messages du véritable WebSocket. Une simple suppression du texte d'erreur ne fermerait pas les différences de charge, d'acceptation et d'actions disponibles.

Les changements personnels, tests réseau et Chrome sont détaillés dans 141.I.1 ; ce rapport ne doit plus être lu comme affirmant qu'aucun code du lot global n'a changé. Aucun accès PostgreSQL partagé, sauvegarde réelle, migration, installation, scheduler historique ou raccordement multiprocessus. MAIN/TEST conservés avec PID 7336/5860 ; ports 3102/5174 libres, aucun processus de test résiduel au contrôle final.

L'Ordre public du Général reste hors lot. **Arrêt pour validation, aucune désinformation adverse implémentée et aucune étape 141.J engagée.**
