-- Run once in your project's Supabase SQL Editor. No service-role key is used by the app.
begin;
create table if not exists public.tracker_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.tracker_states enable row level security;
revoke all on public.tracker_states from anon, authenticated;
grant select, insert, update on public.tracker_states to authenticated;
drop policy if exists "Read own state" on public.tracker_states;
create policy "Read own state" on public.tracker_states for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Insert own state" on public.tracker_states;
create policy "Insert own state" on public.tracker_states for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Update own state" on public.tracker_states;
create policy "Update own state" on public.tracker_states for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create or replace function public.save_tracker_state(p_state jsonb, p_revision integer)
returns integer language plpgsql security invoker set search_path = '' as $$
declare next_revision integer;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' or p_state->>'schema' is distinct from '1'
     or octet_length(p_state::text) > 4000000 or p_revision is null or p_revision < 0 then
    raise exception 'Invalid tracker document' using errcode = '22023';
  end if;
  if p_revision = 0 then
    insert into public.tracker_states(user_id, body, revision) values(auth.uid(), p_state, 1)
    on conflict (user_id) do nothing returning revision into next_revision;
  else
    update public.tracker_states set body = p_state, revision = p_revision + 1, updated_at = now()
    where user_id = auth.uid() and revision = p_revision returning revision into next_revision;
  end if;
  if next_revision is null then raise exception 'stale_revision' using errcode = '40001'; end if;
  return next_revision;
end;
$$;
revoke all on function public.save_tracker_state(jsonb, integer) from public, anon;
grant execute on function public.save_tracker_state(jsonb, integer) to authenticated;
commit;
