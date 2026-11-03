-- For a separate reference project. Apply manually to that project's Supabase database.
begin;
create table if not exists public.my_world_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  body jsonb not null check (jsonb_typeof(body)='object' and body->>'version'='1'),
  revision integer not null check (revision>0)
);
alter table public.my_world_profiles enable row level security;
revoke all on public.my_world_profiles from public,anon,authenticated;
grant select on public.my_world_profiles to authenticated;
drop policy if exists "Read personal world" on public.my_world_profiles;
create policy "Read personal world" on public.my_world_profiles for select to authenticated
using (user_id=(select auth.uid()));
-- The sole write entry point takes its user ID from the session, never from the caller.
create or replace function public.save_my_world(p_body jsonb,p_revision integer,p_expected_user uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); saved integer;
begin
  if who is null or who is distinct from p_expected_user then raise exception 'Sign in required' using errcode='42501'; end if;
  if p_body is null or jsonb_typeof(p_body)<>'object' or p_body->>'version' is distinct from '1'
    or octet_length(p_body::text)>2000000 or p_revision is null or p_revision<0 then
    raise exception 'Invalid world' using errcode='22023';
  end if;
  if p_revision=0 then
    insert into public.my_world_profiles values(who,p_body,1) on conflict do nothing returning revision into saved;
  else
    update public.my_world_profiles set body=p_body, revision=revision+1
    where user_id=who and revision=p_revision returning revision into saved;
  end if;
  if saved is null then raise exception 'Refresh before saving' using errcode='40001'; end if;
  return saved;
end;
$$;
revoke all on function public.save_my_world(jsonb,integer,uuid) from public,anon;
grant execute on function public.save_my_world(jsonb,integer,uuid) to authenticated;
commit;
