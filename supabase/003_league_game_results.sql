-- League game results and per-player placements/commander selections.
create table if not exists public.table_tap_league_games (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.table_tap_leagues(id) on delete cascade,
  played_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists table_tap_league_games_league_date_idx on public.table_tap_league_games(league_id, played_at desc);
create table if not exists public.table_tap_league_game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.table_tap_league_games(id) on delete cascade,
  player_name text not null check (char_length(trim(player_name)) between 1 and 60),
  finish_position integer not null check (finish_position >= 1),
  commander_1 text not null default '',
  commander_2 text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists table_tap_league_game_players_game_idx on public.table_tap_league_game_players(game_id);
alter table public.table_tap_league_games enable row level security;
alter table public.table_tap_league_game_players enable row level security;
create policy "League members can view league games" on public.table_tap_league_games for select to authenticated using (public.is_table_tap_league_member(league_id));
create policy "League members can view league game participants" on public.table_tap_league_game_players for select to authenticated using (exists (select 1 from public.table_tap_league_games g where g.id = game_id and public.is_table_tap_league_member(g.league_id)));
revoke all on table public.table_tap_league_games, public.table_tap_league_game_players from anon, authenticated;
grant select on public.table_tap_league_games, public.table_tap_league_game_players to authenticated;
create or replace function public.record_table_tap_league_game(p_league_id uuid, p_participants jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_game uuid; participant jsonb; participant_count integer; participant_name text; finish_place integer;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 if not exists (select 1 from public.table_tap_leagues where id=p_league_id and owner_id=auth.uid()) then raise exception 'Only the league creator can add game results'; end if;
 if jsonb_typeof(p_participants) <> 'array' then raise exception 'Game participants are required'; end if;
 participant_count := jsonb_array_length(p_participants);
 if participant_count < 2 or participant_count > 100 then raise exception 'A game must include between 2 and 100 players'; end if;
 for participant in select value from jsonb_array_elements(p_participants) loop
  participant_name := trim(coalesce(participant->>'player_name',''));
  if participant_name = '' then raise exception 'Every participant must have a player name'; end if;
  if not exists (select 1 from public.table_tap_league_players lp where lp.league_id=p_league_id and lower(lp.display_name)=lower(participant_name)) then raise exception 'A selected player is not in this league'; end if;
  if (participant->>'finish_position') !~ '^[0-9]+$' then raise exception 'Every player needs a finishing position'; end if;
  finish_place := (participant->>'finish_position')::integer;
  if finish_place < 1 or finish_place > participant_count then raise exception 'Finishing positions must match the number of participants'; end if;
  if char_length(coalesce(participant->>'commander_1','')) > 120 or char_length(coalesce(participant->>'commander_2','')) > 120 then raise exception 'Commander names must be 120 characters or fewer'; end if;
 end loop;
 if (select count(distinct lower(value->>'player_name')) from jsonb_array_elements(p_participants)) <> participant_count then raise exception 'A player can only appear once in a game'; end if;
 if (select count(distinct (value->>'finish_position')::integer) from jsonb_array_elements(p_participants)) <> participant_count then raise exception 'Each player must have a different finishing position'; end if;
 insert into public.table_tap_league_games(league_id,created_by) values(p_league_id,auth.uid()) returning id into new_game;
 insert into public.table_tap_league_game_players(game_id,player_name,finish_position,commander_1,commander_2)
 select new_game,trim(value->>'player_name'),(value->>'finish_position')::integer,coalesce(trim(value->>'commander_1'),''),coalesce(trim(value->>'commander_2'),'') from jsonb_array_elements(p_participants);
 return new_game;
end; $$;
revoke all on function public.record_table_tap_league_game(uuid,jsonb) from public, anon;
grant execute on function public.record_table_tap_league_game(uuid,jsonb) to authenticated;
