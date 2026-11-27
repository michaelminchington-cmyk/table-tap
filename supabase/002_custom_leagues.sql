-- Custom leagues with owner-only editing and invite-only viewer access.
create table if not exists public.table_tap_leagues (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  league_type text not null default 'custom' check (league_type in ('custom','magic_mondays')),
  placement_points jsonb not null default '[5,4,3,2,1,0]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.table_tap_league_players (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.table_tap_leagues(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists table_tap_league_players_league_idx on public.table_tap_league_players(league_id,sort_order);
create table if not exists public.table_tap_league_members (
  league_id uuid not null references public.table_tap_leagues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner','viewer')),
  joined_at timestamptz not null default now(),
  primary key(league_id,user_id)
);
create table if not exists public.table_tap_league_invites (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.table_tap_leagues(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists table_tap_league_invites_league_idx on public.table_tap_league_invites(league_id);

alter table public.table_tap_leagues enable row level security;
alter table public.table_tap_league_players enable row level security;
alter table public.table_tap_league_members enable row level security;
alter table public.table_tap_league_invites enable row level security;

create or replace function public.is_table_tap_league_member(target_league uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.table_tap_league_members where league_id=target_league and user_id=auth.uid()); $$;

create policy "League members can view league" on public.table_tap_leagues
for select to authenticated using (public.is_table_tap_league_member(id));
create policy "League members can view league players" on public.table_tap_league_players
for select to authenticated using (public.is_table_tap_league_member(league_id));
create policy "League members can view league membership" on public.table_tap_league_members
for select to authenticated using (public.is_table_tap_league_member(league_id));

revoke all on table public.table_tap_leagues,public.table_tap_league_players,public.table_tap_league_members,public.table_tap_league_invites from anon,authenticated;
grant select on public.table_tap_leagues,public.table_tap_league_players,public.table_tap_league_members to authenticated;

create or replace function public.create_table_tap_custom_league(p_name text,p_players text[],p_points jsonb,p_notes text default '')
returns uuid language plpgsql security definer set search_path=public
as $$
declare new_league uuid; clean_name text; player_name text; i integer;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 clean_name:=trim(coalesce(p_name,''));
 if char_length(clean_name)<1 or char_length(clean_name)>100 then raise exception 'League name must be between 1 and 100 characters'; end if;
 if p_players is null or cardinality(p_players)<1 or cardinality(p_players)>100 then raise exception 'Add between 1 and 100 players'; end if;
 if jsonb_typeof(p_points)<>'array' or jsonb_array_length(p_points)<>6 then raise exception 'Six placement point values are required'; end if;
 for i in 0..5 loop
  if (p_points->>i) is null or (p_points->>i)!~'^-?[0-9]{1,6}$' then raise exception 'Placement points must be whole numbers'; end if;
 end loop;
 insert into public.table_tap_leagues(owner_id,name,placement_points,notes) values(auth.uid(),clean_name,p_points,coalesce(p_notes,'')) returning id into new_league;
 insert into public.table_tap_league_members(league_id,user_id,role) values(new_league,auth.uid(),'owner');
 for i in 1..cardinality(p_players) loop
  player_name:=trim(coalesce(p_players[i],''));
  if player_name='' then raise exception 'Player names cannot be blank'; end if;
  insert into public.table_tap_league_players(league_id,display_name,sort_order) values(new_league,player_name,i);
 end loop;
 return new_league;
end; $$;

create or replace function public.update_table_tap_custom_league(p_league_id uuid,p_name text,p_players text[],p_points jsonb,p_notes text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare clean_name text; player_name text; i integer;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 if not exists(select 1 from public.table_tap_leagues where id=p_league_id and owner_id=auth.uid()) then raise exception 'Only the league creator can edit this league'; end if;
 clean_name:=trim(coalesce(p_name,''));
 if char_length(clean_name)<1 or char_length(clean_name)>100 then raise exception 'League name must be between 1 and 100 characters'; end if;
 if p_players is null or cardinality(p_players)<1 or cardinality(p_players)>100 then raise exception 'Add between 1 and 100 players'; end if;
 if jsonb_typeof(p_points)<>'array' or jsonb_array_length(p_points)<>6 then raise exception 'Six placement point values are required'; end if;
 for i in 0..5 loop
  if (p_points->>i) is null or (p_points->>i)!~'^-?[0-9]{1,6}$' then raise exception 'Placement points must be whole numbers'; end if;
 end loop;
 update public.table_tap_leagues set name=clean_name,placement_points=p_points,notes=coalesce(p_notes,''),updated_at=now() where id=p_league_id;
 delete from public.table_tap_league_players where league_id=p_league_id;
 for i in 1..cardinality(p_players) loop
  player_name:=trim(coalesce(p_players[i],''));
  if player_name='' then raise exception 'Player names cannot be blank'; end if;
  insert into public.table_tap_league_players(league_id,display_name,sort_order) values(p_league_id,player_name,i);
 end loop;
end; $$;

create or replace function public.create_table_tap_league_invite(p_league_id uuid)
returns text language plpgsql security definer set search_path=public
as $$
declare raw_token text;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 if not exists(select 1 from public.table_tap_leagues where id=p_league_id and owner_id=auth.uid()) then raise exception 'Only the league creator can create invite links'; end if;
 raw_token:=encode(gen_random_bytes(32),'hex');
 insert into public.table_tap_league_invites(league_id,token_hash,created_by) values(p_league_id,encode(digest(raw_token,'sha256'),'hex'),auth.uid());
 return raw_token;
end; $$;

create or replace function public.join_table_tap_league(p_invite_token text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare found_league uuid;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 if p_invite_token is null or length(p_invite_token)<>64 then raise exception 'Invalid league invite'; end if;
 select league_id into found_league from public.table_tap_league_invites
 where token_hash=encode(digest(p_invite_token,'sha256'),'hex') and revoked_at is null;
 if found_league is null then raise exception 'This league invite is invalid or has been revoked'; end if;
 insert into public.table_tap_league_members(league_id,user_id,role) values(found_league,auth.uid(),'viewer')
 on conflict(league_id,user_id) do nothing;
 return found_league;
end; $$;

revoke all on function public.create_table_tap_custom_league(text,text[],jsonb,text) from public,anon;
revoke all on function public.update_table_tap_custom_league(uuid,text,text[],jsonb,text) from public,anon;
revoke all on function public.create_table_tap_league_invite(uuid) from public,anon;
revoke all on function public.join_table_tap_league(text) from public,anon;
revoke all on function public.is_table_tap_league_member(uuid) from public,anon;
grant execute on function public.create_table_tap_custom_league(text,text[],jsonb,text) to authenticated;
grant execute on function public.update_table_tap_custom_league(uuid,text,text[],jsonb,text) to authenticated;
grant execute on function public.create_table_tap_league_invite(uuid) to authenticated;
grant execute on function public.join_table_tap_league(text) to authenticated;
grant execute on function public.is_table_tap_league_member(uuid) to authenticated;
