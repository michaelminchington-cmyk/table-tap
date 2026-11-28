-- Track active and ended leagues and restrict changes after a league ends.
alter table public.table_tap_leagues
  add column if not exists status text not null default 'active'
  check (status in ('active','ended'));

alter table public.table_tap_leagues
  add column if not exists ended_at timestamptz;

create or replace function public.end_table_tap_league(p_league_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  update public.table_tap_leagues
  set status='ended', ended_at=coalesce(ended_at,now()), updated_at=now()
  where id=p_league_id and owner_id=auth.uid() and status='active';
  if not found then
    if exists(select 1 from public.table_tap_leagues where id=p_league_id and owner_id=auth.uid() and status='ended') then
      return;
    end if;
    raise exception 'Only the league creator can end an active league';
  end if;
end;
$$;

revoke all on function public.end_table_tap_league(uuid) from public;
grant execute on function public.end_table_tap_league(uuid) to authenticated;

-- Existing write RPCs must no longer accept changes to ended leagues.
do $$
declare d text;
begin
  select pg_get_functiondef('public.record_table_tap_league_game(uuid,jsonb)'::regprocedure) into d;
  d:=replace(d,'where id = p_league_id and owner_id = auth.uid()','where id = p_league_id and owner_id = auth.uid() and status = ''active''');
  execute d;

  select pg_get_functiondef('public.update_table_tap_custom_league(uuid,text,text[],jsonb,text)'::regprocedure) into d;
  d:=replace(d,'where id=p_league_id and owner_id=auth.uid()','where id=p_league_id and owner_id=auth.uid() and status=''active''');
  execute d;

  select pg_get_functiondef('public.create_table_tap_league_invite(uuid)'::regprocedure) into d;
  d:=replace(d,'where id=p_league_id and owner_id=auth.uid()','where id=p_league_id and owner_id=auth.uid() and status=''active''');
  execute d;
end;
$$;
