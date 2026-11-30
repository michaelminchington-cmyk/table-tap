-- When the host leaves the table, the table closes for everyone.
-- Other members get the same "room closed" message as when the host presses "End current session".
-- Non-host members leaving behave exactly as before.

create or replace function public.leave_table_tap_room(target_room uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare cap int; roster jsonb; creator uuid; room_status text;
begin
 select seat_count, created_by, status into cap, creator, room_status from public.rooms where id=target_room for update;
 if cap is null then return '{}'::jsonb; end if;

 if creator = auth.uid() and room_status = 'open' then
  update public.rooms set status='closed' where id=target_room;
  insert into public.room_events(room_id,actor_id,event_type,payload)
  values(target_room,auth.uid(),'game.room_closed',jsonb_build_object('message','The host left, so this table has closed'));
  delete from public.room_members where room_id=target_room and user_id=auth.uid();
  return jsonb_build_object('seatCount',cap,'seats','[]'::jsonb,'spectators','[]'::jsonb);
 end if;

 delete from public.room_members where room_id=target_room and user_id=auth.uid();
 if not found then raise exception 'You are not a member of this room'; end if;

 if not exists(select 1 from public.room_members where room_id=target_room) then
  update public.rooms set status='closed' where id=target_room;
  roster:=jsonb_build_object('seatCount',cap,'seats','[]'::jsonb,'spectators','[]'::jsonb);
 else
  roster:=public.table_tap_room_roster(target_room);
  insert into public.room_events(room_id,actor_id,event_type,payload)
  values(target_room,auth.uid(),'game.roster',roster);
 end if;
 return roster;
end;
$function$;
