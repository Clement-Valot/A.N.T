# A.N.T. — squelette d'application multijoueur

Référence de règles : `A.N.T._Regles_Prototype_V1.docx` (v1.0, 1 sept. 2026).
C'est ce document, pas le fichier Excel brut, qui fait foi — l'Excel contient
encore d'anciens noms de mission ("Trésorier", "Caisse Militaire") explicitement
retirés section 11.3.

## Architecture

```
Netlify (frontend statique, React/Vite)
   │  Auth Supabase (magic link) + Socket.io
   ▼
Railway (serveur Node/Express/Socket.io — état de jeu autoritaire)
   │  clé service_role (jamais exposée au client)
   ▼
Supabase (Postgres : persistance + RLS ; Auth : identité joueur)
```

Pourquoi ce découpage et pas "tout sur Supabase" ou "tout sur Netlify Functions" :

- Netlify est un hébergeur **statique**. Il ne peut pas porter un état de
  partie en mémoire ni arbitrer des actions simultanées.
- Les informations cachées (armée, rôle, missions, renseignements) ne doivent
  jamais transiter par un canal que le client peut inspecter directement.
  Le serveur Railway calcule les vues publique/privée et n'envoie à chaque
  joueur que ce qu'il a le droit de voir (section 2.1 des règles).
- La résolution d'une manche (achats en ordre de priorité, combats, plafonds
  de pièces, missions) est une séquence de règles avec dépendances d'ordre —
  c'est du code, pas des policies RLS.

## Structure du repo

```
apps/server/   serveur de jeu (déployé sur Railway)
apps/web/      frontend (déployé sur Netlify)
packages/shared/  types et constantes partagés entre les deux
supabase/migrations/  schéma Postgres (à appliquer via Supabase CLI ou dashboard)
```

## Mise en place

### 1. Supabase

1. Créer un projet (si pas déjà fait).
2. Appliquer `supabase/migrations/0001_init.sql` : dashboard Supabase >
   SQL Editor, coller le contenu, exécuter. (Ou `supabase db push` si vous
   utilisez la CLI en local.)
3. Activer l'auth par email (magic link) : Authentication > Providers > Email.
4. Récupérer dans Project Settings > API : `URL`, `anon key`, `service_role key`.

### 2. Railway (apps/server)

1. Nouveau service, connecté à ce repo, root directory = racine du monorepo
   (le `railway.json` dans `apps/server` définit build/start).
2. Variables d'environnement à définir (Settings > Variables) :
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WEB_ORIGIN` (URL Netlify une
   fois connue), `PORT` (Railway le fournit automatiquement en général).
3. Déployer. Vérifier `GET /health` → `{"ok": true}`.

### 3. Netlify (apps/web)

1. Nouveau site, connecté à ce repo. Le `netlify.toml` dans `apps/web` définit
   build command et publish dir — pointer "Base directory" vers `apps/web`
   ou laisser Netlify détecter le `netlify.toml`.
2. Variables d'environnement (Site configuration > Environment variables) :
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GAME_SERVER_URL`
   (URL du service Railway).
3. Déployer, puis reporter l'URL Netlify dans `WEB_ORIGIN` côté Railway (CORS).

### 4. Dev local

```bash
npm install
npm run build:shared
cp apps/server/.env.example apps/server/.env   # puis remplir
cp apps/web/.env.example apps/web/.env.local   # puis remplir (VITE_GAME_SERVER_URL=http://localhost:4000)
npm run dev:server   # terminal 1
npm run dev:web       # terminal 2
```

## Ce qui est réellement implémenté vs. squelette

Fait :
- Auth Supabase de bout en bout (magic link → JWT → socket authentifié).
- Séparation stricte vue publique / vue privée (types + moteur).
- Machine à phases (section 5) avec rotation de priorité et revenus (section 3/5).
- Schéma Postgres complet avec RLS sur les tables sensibles.

Volontairement stubbé (`throw new Error('Not implemented')` explicite, pas de
faux succès silencieux) :
- `GameEngine.buyCard` — achat, prérequis, empilement de craft (section 6).
- `GameEngine.resolveRound` — combats, triangle, transferts plafonnés,
  renseignements, missions, effets de rôle (sections 9–12).
- `submit_accusation` / `submit_final_deduction` côté handlers.

Recommandation d'ordre d'implémentation : catalogue de cartes (import depuis
`A.N.T..xlsx`, section "Liste des cartes") → `buyCard` → `submitMilitaryAction`
complet → `resolveRound` (combats d'abord, renseignements ensuite) →
accusations → missions → rôles (les 9 rôles ont chacun un effet différent,
à traiter un par un, pas en générique) → Instant de vérité.

## Décision à prendre avant d'aller plus loin

Le format de calibration prioritaire du document est 9 joueurs / 3 armées de
3 (section 4). Un lobby à nombre de joueurs variable (6 à 15) complexifie la
répartition des armées (section 3.1) et le dimensionnement du Marché
(section 4.1) dès le début. Si l'objectif est de valider les règles vite,
coder en dur le format Conflit à 9 joueurs pour la V1 du prototype et
généraliser ensuite est plus rapide que de généraliser tout de suite.
