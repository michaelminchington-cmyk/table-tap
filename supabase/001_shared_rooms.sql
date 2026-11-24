-- Table Tap shared multiplayer foundation
-- Apply in the Supabase SQL editor after enabling Anonymous Sign-Ins.
create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','closed'))
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.room_events (
  id bigint generated always as identity primary key,
  event_id uuid not null unique default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists room_events_room_id_id_idx
  on public.room_events(room_id, id);

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_events enable row level security;

create or replace function public.is_room_member(target_room uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.room_members
    where room_id = target_room and user_id = auth.uid()
  );
$$;

create or replace function public.create_table_tap_room(room_code text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare new_room uuid;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  if length(trim(room_code)) < 4 or length(trim(room_code)) > 12 then
    raise exception 'Invalid room code';
  end if;
  insert into public.rooms(code, created_by)
  values (upper(trim(room_code)), auth.uid())
  returning id into new_room;
  insert into public.room_members(room_id, user_id) values (new_room, auth.uid());
  return new_room;
end;
$$;

create or replace function public.join_table_tap_room(room_code text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare found_room uuid;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select id into found_room from public.rooms
  where code = upper(trim(room_code)) and status = 'open';
  if found_room is null then raise exception 'Room not found or closed'; end if;
  insert into public.room_members(room_id, user_id)
  values (found_room, auth.uid())
  on conflict do nothing;
  return found_room;
end;
$$;

create or replace function public.append_table_tap_event(
  target_room uuid,
  event_key uuid,
  kind text,
  event_payload jsonb default '{}'::jsonb
)
returns bigint
language plpgsql security definer
set search_path = public
as $$
declare new_id bigint;
begin
  if not public.is_room_member(target_room) then
    raise exception 'You are not a member of this room';
  end if;
  if length(kind) < 1 or length(kind) > 80 then
    raise exception 'Invalid event type';
  end if;
  if octet_length(event_payload::text) > 32768 then
    raise exception 'Event payload too large';
  end if;
  insert into public.room_events(event_id, room_id, actor_id, event_type, payload)
  values (event_key, target_room, auth.uid(), kind, coalesce(event_payload, '{}'::jsonb))
  on conflict (event_id) do nothing
  returning id into new_id;
  return new_id;
end;
$$;

grant execute on function public.create_table_tap_room(text) to anon, authenticated;
grant execute on function public.join_table_tap_room(text) to anon, authenticated;
grant execute on function public.append_table_tap_event(uuid, uuid, text, jsonb) to anon, authenticated;
grant execute on function public.is_room_member(uuid) to anon, authenticated;

create policy "Members can read their rooms"
on public.rooms for select to authenticated
using (public.is_room_member(id));

create policy "Members can read room membership"
on public.room_members for select to authenticated
using (public.is_room_member(room_id));

create policy "Members can read room events"
on public.room_events for select to authenticated
using (public.is_room_member(room_id));

-- Enable Postgres Changes so every connected member receives committed events.
do $$
begin
  alter publication supabase_realtime add table public.room_events;
exception when duplicate_object then null;
end $$;
