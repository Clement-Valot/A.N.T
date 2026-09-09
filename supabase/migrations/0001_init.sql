-- A.N.T. — schéma initial
-- Convention : toute donnée listée comme "privée" section 2.1 des règles
-- (armée, rôle, missions, renseignements, action programmée) est protégée par
-- RLS et n'est de toute façon jamais écrite/lue directement par le client :
-- seul le serveur Railway (clé service_role) y touche. RLS reste une
-- défense en profondeur, pas le mécanisme principal.

create extension if not exists "pgcrypto";

-- Profil public, lié à auth.users
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table games (
  id uuid primary key default gen_random_uuid(),
  format text not null check (format in ('ESCARMOUCHE','CONFLIT','GUERRE_TOTALE')),
  status text not null default 'LOBBY' check (status in ('LOBBY','EN_COURS','TERMINEE')),
  round_number int not null default 0,
  phase text not null default 'REVENUS',
  priority_order jsonb not null default '[]',
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create table game_players (
  game_id uuid not null references games(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  seat_order int not null,
  army text check (army in ('AERIENNE','NAVALE','TERRESTRE')),
  role text check (role in (
    'SOLDAT','DIPLOMATE','ESPION','AGENT_DOUBLE','MECANICIEN',
    'STRATEGE','GENERAL','SABOTEUR','OFFICIER_RENSEIGNEMENT'
  )),
  coins int not null default 3,
  energy int not null default 2,
  eliminated boolean not null default false,
  primary key (game_id, player_id)
);

create table cards_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier text not null check (tier in ('COMPOSANT','ARME','ARME_LOURDE','ARSENAL_INTERDIT')),
  cost int not null default 0,
  pm_value int not null default 0,
  family text not null check (family in ('AERIENNE','NAVALE','TERRESTRE','HYBRIDE','UNIVERSELLE')),
  prerequisite_card_ids jsonb not null default '[]'
);

-- Instances de cartes : null owner_id = encore dans le Marché.
create table card_instances (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  card_id uuid not null references cards_catalog(id),
  owner_id uuid references profiles(id),
  is_active boolean not null default true,
  stacked_under_instance_id uuid references card_instances(id),
  built_on_round int,
  created_at timestamptz not null default now()
);

create table missions_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  scope text not null check (scope in ('INDIVIDUELLE','COLLECTIVE')),
  difficulty text not null check (difficulty in ('FACILE','MOYENNE','DIFFICILE')),
  pm_value int not null check (pm_value in (2,3,4)),
  evaluator_id text not null
);

create table player_missions (
  game_id uuid not null references games(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  mission_id uuid not null references missions_catalog(id),
  is_collective boolean not null default false,
  is_kept boolean not null default false,
  is_completed boolean not null default false,
  primary key (game_id, player_id, mission_id)
);

create table round_actions (
  game_id uuid not null references games(id) on delete cascade,
  round_number int not null,
  player_id uuid not null references profiles(id) on delete cascade,
  action_type text not null check (action_type in (
    'ATTAQUE','DEFENSE','BROUILLEUR','RENSEIGNEMENT_FORCE',
    'RENSEIGNEMENT_ROLE','RENSEIGNEMENT_ARMEE','EXERCICE'
  )),
  target_player_id uuid references profiles(id),
  resolved boolean not null default false,
  primary key (game_id, round_number, player_id)
);

create table combats (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  round_number int not null,
  attacker_id uuid not null references profiles(id),
  defender_id uuid not null references profiles(id),
  attacker_force int not null,
  defender_force int not null,
  winner_id uuid references profiles(id),
  coins_transferred int not null default 0,
  created_at timestamptz not null default now()
);

create table accusations (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  round_number int not null,
  accuser_id uuid not null references profiles(id),
  target_id uuid not null references profiles(id),
  guess_army text,
  guess_role text,
  success boolean,
  created_at timestamptz not null default now()
);

create table intel_logs (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  round_number int not null,
  source_player_id uuid not null references profiles(id),
  target_player_id uuid not null references profiles(id),
  type text not null,
  value text,
  is_falsified boolean not null default false,
  created_at timestamptz not null default now()
);

create table final_deductions (
  game_id uuid not null references games(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  guesses jsonb not null,
  accuracy_ratio numeric,
  pm_awarded int,
  primary key (game_id, player_id)
);

-- RLS : lecture publique des données publiques uniquement ; écriture réservée
-- au rôle service (le serveur Railway). Les colonnes privées (army, role côté
-- game_players ; player_missions ; round_actions ; accusations ; intel_logs ;
-- final_deductions) ne sont accessibles en lecture qu'à leur propriétaire.

alter table games enable row level security;
alter table game_players enable row level security;
alter table player_missions enable row level security;
alter table round_actions enable row level security;
alter table accusations enable row level security;
alter table intel_logs enable row level security;
alter table final_deductions enable row level security;

create policy "games visibles par les participants" on games
  for select using (
    exists (select 1 from game_players gp where gp.game_id = games.id and gp.player_id = auth.uid())
  );

create policy "un joueur voit sa propre ligne complète" on game_players
  for select using (player_id = auth.uid());

create policy "un joueur voit ses propres missions" on player_missions
  for select using (player_id = auth.uid());

create policy "un joueur voit ses propres actions" on round_actions
  for select using (player_id = auth.uid());

create policy "un joueur voit les accusations qu'il a lancées" on accusations
  for select using (accuser_id = auth.uid());

create policy "un joueur voit les renseignements qu'il a obtenus" on intel_logs
  for select using (source_player_id = auth.uid());

create policy "un joueur voit sa propre déduction finale" on final_deductions
  for select using (player_id = auth.uid());

-- Aucune policy INSERT/UPDATE/DELETE côté client : ces tables ne sont
-- modifiées que par le serveur via la clé service_role (qui contourne RLS).
