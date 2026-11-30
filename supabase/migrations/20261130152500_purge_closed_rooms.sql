-- Closed rooms are now deleted automatically.
-- A room is "closed" when the host ends the session, the last member leaves, or 15 minutes pass with no activity.
-- Two minutes after closing, the room and everything attached to it (events, members) is deleted.
-- The two-minute wait lets players still in the room receive the "room closed" message first.
-- Leagues, league games, invites and user accounts are not touched.

alter table public.rooms add column if not exists closed_at timestamptz;

create or replace function public.table_tap_stamp_room_closed()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
 if new.status = 'closed' and old.status is distinct from 'closed' then
  new.closed_at := now();
 end if;
 return new;
end;
$function$;

drop trigger if exists table_tap_room_closed_stamp on public.rooms;
create trigger table_tap_room_closed_stamp
 before update of status on public.rooms
 for each row execute function public.table_tap_stamp_room_closed();

create or replace function public.purge_closed_table_tap_rooms()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare purged integer;
begin
 delete from public.rooms
 where status = 'closed'
   and coalesce(closed_at, created_at) <= now() - interval '2 minutes';
 get diagnostics purged = row_count;
 return purged;
end;
$function$;

revoke all on function public.purge_closed_table_tap_rooms() from public, anon, authenticated;
grant execute on function public.purge_closed_table_tap_rooms() to postgres;

select cron.schedule(
 'table-tap-purge-closed-rooms',
 '* * * * *',
 'select public.purge_closed_table_tap_rooms();'
);
