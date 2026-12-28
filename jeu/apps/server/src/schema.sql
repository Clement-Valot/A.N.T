create table if not exists ant_game_snapshot(
 game_id text primary key,
 version integer not null check(version>=0),
 state_json jsonb not null,
 updated_at timestamptz not null default now()
);
create table if not exists ant_game_event(
 id bigserial primary key,
 game_id text not null,
 game_version integer not null,
 command_id text not null unique,
 player_id text not null,
 command_type text not null,
 created_at timestamptz not null default now()
);
create index if not exists ant_game_event_game_version_idx on ant_game_event(game_id,game_version);
