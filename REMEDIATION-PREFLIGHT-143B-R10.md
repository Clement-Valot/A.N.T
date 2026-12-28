# 143.B-R10 — Remédiation du préflight PostgreSQL

## 1. Synthèse et verdict

**BLOCKED au préflight B1 — arrêt avant implémentation.** Le cahier R10 joint a été lu. Sa section 2 impose : « Si une isolation effective nécessite une opération système ou un changement de permissions non autorisé, préparer la procédure et STOP avant exécution. » La section 9 impose également STOP si une modification système non autorisée est nécessaire.

Le chemin de contournement constaté ne se limite pas aux variables d'environnement : les workers forkés héritent de l'identité Windows courante, qui possède déjà les droits de lecture et de contrôle sur un fichier de credentials privilégiés du cluster dédié. Filtrer les variables ou retirer une branche IPC ne rendrait pas ce fichier inaccessible à un worker exécuté sous cette même identité.

La procédure proposée est décrite ci-dessous, sans application. **Aucun PASS préparatoire B1–B4 n'est prononcé.** Aucun code, test, SQL ou configuration n'a été corrigé ; seul ce rapport est créé. Aucun test n'a été lancé. Les résultats R8 restent des résultats antérieurs, pas des validations R10.

Le déploiement persistant multiprocessus reste **NO-GO**. Aucun engagement de 143.C.

## 2. Vérifications réellement réalisées avant le STOP

Lectures du cahier R10, du rapport R9, du rapport R7/R8 et des workers/runner R8 ; examen des fondations et des contrats reconstruits M1.1–M1.3. Le préflight a été interrompu sur B1 ; **la relecture exhaustive de toutes les sources demandées, notamment M1.4–M1.6 et l'ensemble des SQL/scénarios, n'est pas déclarée accomplie dans cette reprise**. Les références R9 des corrections restantes sont conservées comme plan, pas comme nouvelle revue exhaustive.

Les éléments déterminants sont vérifiés directement dans les fichiers actuels :

|Contrôle|Résultat réel, sans secret|
|---|---|
|Identité du terminal, `whoami`|`LAPTOP-TE0A1DHA\gauth`|
|Fork des workers, `tests/persistence143b/run-r8.mjs:20`|Pas d'environnement filtré, pas d'identité système distincte configurée|
|Lecture des credentials, `worker-r8.mjs:19–28`|Même worker capable de choisir runtime ou inspecteur et de lire le fichier correspondant|
|Opcode privilégié, `worker-r8.mjs:115`|`raw` avec `use:'inspector'` peut ouvrir le login migrateur et SET ROLE storage_owner|
|DACL de `C:\ANT.local`|Protégée ; SYSTEM et compte courant : FullControl|
|DACL du fichier `C:\ANT.local\postgres-143b-credentials.json`|Héritée ; SYSTEM et compte courant : FullControl ; propriétaire compte courant|

Seules les métadonnées de sécurité ont été lues par `Get-Acl`. **Le contenu du fichier de credentials n'a pas été lu, testé, copié, modifié ou affiché.** Aucun essai d'ouverture du secret par un worker n'a été effectué. La preuve porte sur l'autorisation Windows observée, pas sur une exfiltration réalisée.

Le nom et la fonction du fichier privilégié sont déjà documentés dans les fondations R1. Le retirer de l'environnement ne supprime pas ce chemin connu. Le compte courant étant aussi propriétaire du fichier et disposant de FullControl, une restriction de lecture appliquée seulement au même SID ne constituerait pas une frontière robuste contre ce processus.

Ce constat ne prouve pas un contournement des fonctions SQL par une connexion runtime authentifiée comme runtime. Il concerne **l'accès potentiel à une autre identité SQL par les fichiers du système hôte**, précisément visé par B1.

## 3. Correspondance R9 → R10 et corrections prévues

Les cinq identifiants du rapport R9 sont regroupés dans les quatre blocages du cahier R10 : R10-B2 couvre R9-B02 et R9-B03. Aucune lacune n'est considérée levée par ce regroupement.

|Blocage R10 / constat R9|Fichiers concernés|Correction prévue après levée du STOP|Validation nécessaire|Avant → après cette reprise|
|---|---|---|---|---|
|B1 / B01 : credentials et capacités privilégiées|`run-r8.mjs`, `worker-r8.mjs`, future configuration inactive et lanceur isolé|Séparer workers runtime/inspecteur, environnements en liste fermée, commandes IPC distinctes ; séparation effective des identités et accès fichiers selon section 4 ; aucun fallback privilégié|Tests de configuration avec fausses valeurs ; rejet des variables et fichiers privilégiés ; test négatif de lecture sous identité isolée, sans utiliser de vrai secret|BLOCKED → **BLOCKED**, dépendance système explicitée|
|B2 / B02 : matrice DML|`worker-r8.mjs`, `scenarios-r8.mjs`, `sql-static.test.mjs` ; SQL préparés seulement si revue justifie un diff|Compléter chaque table authoritative × opération applicable ; vérifier droits effectifs directs/hérités/PUBLIC, propriétaires, colonnes, séquences, vues et chemins de fonctions ; ledger/versions/deadlines inclus dans snapshot et événements système|Assertions préparées sur catalogues et `has_*_privilege`, SQLSTATE 42501 et avant/après indépendant ; tests locaux de structure sans prétendre prouver les ACL PG|Incomplet → **non corrigé**, arrêté sur B1|
|B2 / B03 : ACL post-commit|`scenarios-r8.mjs`, plan des DDL de sonde|Conserver sonde non commise/42883/rollback ; ajouter sonde commise sans EXECUTE, refus runtime 42501 et suppression bornée ; vérifier défauts du créateur effectif|Tests locaux de préparation ; futur test PostgreSQL distinct de l'invisibilité MVCC|Incomplet → **non corrigé**|
|B3 / B04 : nettoyage/interruption|`run-r8.mjs`, `worker-r8.mjs`, `scenarios-r8.mjs`, futur registre de ressources|Registre par runId, créations partielles couvertes, arrêt borné des seuls enfants connus, erreurs de spawn/timeout traitées, contrôle des sessions/verrous et objets résiduels ; reprise via manifeste exact, pas de suppression globale|Faux processus/sessions/DDL sans PG : crash à chaque étape, timeout, nettoyage partiel, ressource étrangère préservée ; résultat FAIL/BLOCKED si incomplet|Incomplet → **non corrigé**|
|B4 / B05 : preuves|`run-r8.mjs`, `scenarios-r8.mjs`, futur schéma de preuve|Association par scénario des PID/backend/opérations/assertions/attendus/réels et nettoyage ; transaction/jeu lorsque pertinent ; typage du niveau de preuve ; résultat initial NOT RUN PG|Validation locale de schéma et expurgation ; aucun PASS PG autorisé sans exécution réelle et preuves|Incomplet → **non corrigé**|

Réserves associées à conserver à la reprise : client immuable par capacité au lieu de la variable globale mutable du worker ; barrière prête/GO des deux acquéreurs S01 ; attente de libération bornée et observée ; ancien smoke R7 non substituable à S01–S14. Ces points ne sont pas corrigés ni validés ici.

## 4. Procédure d'isolation proposée — non appliquée

### 4.1 Frontière à valider

Proposition : une identité Windows runtime dédiée, non administratrice et distincte de l'opérateur/migrateur, pour les seuls workers de jeu. Le contrôleur et l'inspecteur restent des acteurs privilégiés de confiance. Le runtime ne reçoit ni leurs credentials, ni un accès général à leurs commandes, ni un jeton permettant de les impersonner.

Un `fork` sous le compte courant, même avec environnement filtré, ne sera pas présenté comme cette séparation. Aucun mécanisme de lancement sous autre identité Windows n'est actuellement préparé ou validé dans le harnais ; il doit être conçu et revu, pas supposé fourni par une option Node Unix.

Un bac à sable système équivalent pourrait être étudié séparément, mais sa sécurité et sa compatibilité avec Node/tsx/pg ne sont pas démontrées. Aucun nouvel outil, service ou dépendance n'est installé pour résoudre cela implicitement.

### 4.2 Opérations système à soumettre explicitement

1. Valider le choix de l'identité runtime dédiée et du mécanisme de lancement contrôlé, avec canal de contrôle limité aux opérations de test autorisées. Aucun service historique ne doit être réutilisé.
2. Définir le périmètre exact des nouveaux comptes, groupes et répertoires. Préparer les commandes et le retour arrière, puis obtenir une autorisation distincte **avant** création d'identité ou modification de permissions. Les noms futurs doivent être vérifiés absents, sans réutilisation d'un compte existant.
3. Prévoir un emplacement runtime neuf contenant uniquement sa configuration/son credential futur, et un emplacement privilégié inaccessible au SID runtime. Séparer aussi logs et preuves susceptibles de contenir des données privilégiées. Le runtime ne doit pas être propriétaire des emplacements privilégiés ni membre d'un groupe pouvant les lire ou en modifier les ACL.
4. Préserver le répertoire du cluster et le fichier de credentials R1. Aucun déplacement, copie du secret, changement d'ACL existante ou réinitialisation n'est proposé comme action immédiate. Vérifier ultérieurement que l'identité runtime ne peut accéder ni au fichier R1, ni aux futurs credentials migrateur/admin, ni aux fichiers de profil/fallback qui les rendraient accessibles.
5. Prévoir pour le runtime la lecture des seuls fichiers de code et dépendances nécessaires, sans droit de modification du code utilisé par l'inspecteur. Ne lui donner ni accès à la session privilégiée, ni capacité de lancement arbitraire par son intermédiaire. Pas d'héritage de handle sensible ou d'environnement privilégié.
6. Tester d'abord avec des fichiers factices **sans secrets** : le runtime lit le faux fichier runtime, reçoit refus sur les faux fichiers privilégiés, ne peut changer leurs ACL, ne peut demander un opcode d'inspection/migration. Vérifier aussi variables alternatives, chemins directs connus et fallback de configuration. Un simple succès de filtrage d'environnement ne suffit pas.
7. Après seulement : préparer le contrat de lancement et les tests du harnais sans base. Les vrais credentials PostgreSQL et comptes SQL ne seront manipulés que dans un lot distinct explicitement autorisé.

Ces opérations ne sont pas autorisées par la présente reprise. Aucun compte Windows créé, aucune ACL appliquée, aucun secret fictif ou réel généré, aucun lancement sous une autre identité effectué. La procédure n'est pas une preuve d'isolation obtenue.

### 4.3 Autorisation nécessaire pour reprendre

Un arbitrage doit autoriser et borner le **prochain lot de séparation système**, avant de promettre le critère B1 « aucun chemin connu ». Il doit préciser le mécanisme retenu, les identités et ressources nouvelles, les permissions à appliquer, les tests factices et le retour arrière. Ce lot peut rester sans PostgreSQL, sans modification des comptes SQL et sans accès aux vrais secrets.

Il ne s'agit pas de demander l'autorisation d'exécuter le harnais actuel avec les credentials privilégiés accessibles, ni d'assouplir silencieusement le critère de sécurité.

## 5. Traçabilité S01–S14 au point d'arrêt

Les fonctions Sxx existantes restent dans `tests/persistence143b/scenarios-r8.mjs`. Aucun résultat d'exécution n'est ajouté à leurs preuves. L'inventaire détaillé R9 section 6 reste la référence préparatoire ; il doit être relu et complété après déblocage.

|Scénario|Exigence principale|Résultat réel R10 / nettoyage|
|---|---|---|
|S01|Acquisition concurrente|NOT RUN PostgreSQL ; aucune ressource créée|
|S02|Ancienne capacité et reprise|NOT RUN PostgreSQL ; aucune ressource créée|
|S03|Écritures SQL directes et séquences|NOT RUN PostgreSQL ; couverture à compléter|
|S04|Rollback, crash avant commit, ACK perdu|NOT RUN PostgreSQL ; interruption locale non testée ici|
|S05|Backend vivant et reprise après arrêt|NOT RUN PostgreSQL|
|S06|Commande répétée, CAS et effet économique unique|NOT RUN PostgreSQL|
|S07|Double résolution et course manuel/timeout|NOT RUN PostgreSQL ; aucun scheduler lancé|
|S08|Séparation runtime/migration|NOT RUN PostgreSQL ; blocage de séparation système constaté statiquement|
|S09|Paramètres hostiles et fonctions privées|NOT RUN PostgreSQL|
|S10|Réentrance, rollback acquisition, unlock|NOT RUN PostgreSQL|
|S11|Journal atomique et collisions|NOT RUN PostgreSQL ; nettoyage de création partielle non corrigé|
|S12|Mutations système et compatibilité historique|NOT RUN PostgreSQL|
|S13|Confidentialité et reconnexion|NOT RUN PostgreSQL ; aucune nouvelle preuve réseau/Chrome|
|S14|Default ACL et DDL de sonde|NOT RUN PostgreSQL ; cas post-commit non ajouté|

Les futurs champs de preuve demandés par R10 — préconditions, acteurs, opérations, assertions, attendu/réel, jeu/transaction, nettoyage, niveau de preuve — restent à implémenter. Un tableau documentaire ne remplace pas ce schéma exécutable. Pas de PID/backend/transaction inventé pour un scénario non lancé.

## 6. Tests, vérifications statiques et fichiers

|Vérification R10|Résultat|
|---|---|
|Lecture du code déterminant B1|Blocage confirmé ; aucun worker lancé|
|Identité Windows et ACL du parent/fichier privé|Métadonnées vérifiées en lecture seule ; aucun contenu sensible lu|
|Tests unitaires, faux processus et configuration|NOT RUN : STOP avant correction|
|TypeScript sans émission|NOT RUN dans R10|
|Tests statiques SQL et ACL réelles|Tests NOT RUN ; aucune application/connexion PG|
|90 tests locaux et TypeScript R8|Résultats antérieurement rapportés, non réattestés ici|
|Code/SQL/harnais préparés|Empreintes inchangées par rapport à R9|

Empreintes contrôlées :

```text
000-roles.PREPARED.sql D7762B53C27D991B592C57E2AA2659C6215101615F731207EB839CAAFA9BDCF1
001-ownership.PREPARED.sql B10CD751B807861D8CE8D0A048C8324F6748EC16D5E791745ED36E5E63E066EC
run-r8.mjs 4501F0B95839F8F58C9AD8F0842D87BA5A1542DBCD4BB97CE1AD38A570492CD4
worker-r8.mjs FE9E9E19646382334E05D2E0F47697288746C911192B8F339F1ABE4DFE0E6BBB
scenarios-r8.mjs 6B3F193585C9384EA2C5FB7133898ADA0E11C31A89F7D296019615B9A4924FB7
```

**Fichier créé : ce rapport uniquement.** Aucun correctif de code ou SQL appliqué. Aucun refus d'autorisation d'exécution rencontré : le STOP est celui du cahier R10 sur la frontière système, pas un échec technique de test ou un « rejected by user ».

## 7. Opérations PostgreSQL encore nécessaires — toutes non autorisées

Le plan détaillé R9 sections 7–8 demeure non exécuté et devra être réévalué après remédiation. Liste des opérations futures :

1. Identification positive du seul cluster `C:\ANT.local\postgres-143b`, version 18.6, loopback 5543, base ant_143b_dev ; sauvegarde froide et procédure de retour arrière approuvées.
2. Démarrage dédié, connexion administrative d'identité et vérification de l'absence d'objets/cibles inattendus, sans consultation MAIN/TEST.
3. Application explicitement approuvée de 000 : nouveaux rôles techniques, propriété et ACL de la seule base dédiée. Puis credentials SCRAM/HBA stricts, dans des contextes système séparés validés. Aucun secret réel à manipuler dans R10.
4. Application approuvée de 001 : ant_private/ant_api, trois tables, séquences/index, neuf fonctions, défauts et grants exacts, sous l'identité de migration séparée.
5. Inspection des propriétaires, droits effectifs PUBLIC/memberships/default ACL et privilèges par colonne/séquence/fonction ; essais négatifs sous runtime uniquement.
6. DDL de fixtures bornées S03/S11/S14, seed technique S12 et exécution réelle de S01–S14 après clôture des blocages ; lecture autorisée du seul suffixe du journal dédié.
7. Nettoyage contrôlé des objets et sessions du run, vérification des verrous résiduels, conservation des preuves et arrêt propre du seul cluster dédié. Retour arrière explicite si DDL déjà commis, jamais rollback fictif après COMMIT.

Aucun scheduler persistant, serveur applicatif, migration historique, déploiement ou raccordement multiprocessus autorisé par cette liste.

## 8. MAIN/TEST et arrêt

Les hashes des sept fichiers de garde historiques ont été recalculés et correspondent à ceux de R9 : `scripts/dev-server.ts`, `scripts/ant-start-test.ps1`, `scripts/ant-start-client.ps1`, `scripts/ant-status.ps1`, `ANT.bat`, `ANT`, `docs/technical/POSTGRES-143B-PROPOSITION.json`.

MAIN/TEST, leurs bases, parties, sauvegardes et processus n'ont pas été consultés ni modifiés. Aucun PostgreSQL démarré ou contacté ; aucun changement de rôle, privilège, scheduler, protocole, moteur ou règle LOCKED. Aucun processus de test créé, aucun port occupé par ce lot, aucun nettoyage de serveur nécessaire. L'état courant des ports et services préexistants n'est pas revendiqué comme nouvellement vérifié.

**Verdict R10 : BLOCKED, non terminé.** B1 exige une séparation système autorisée avant de pouvoir satisfaire sa garantie ; B2–B4 restent non corrigés. La procédure et la matrice de reprise sont prêtes à examiner, pas à appliquer implicitement. Attendre l'arbitrage ; ne pas engager 143.C ni activer la persistance. Déploiement multiprocessus : NO-GO.
