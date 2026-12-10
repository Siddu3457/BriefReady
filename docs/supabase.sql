-- BriefReady: saved briefs for signed-in users.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.briefs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  brief         jsonb not null,
  original_text text null check (original_text is null or char_length(original_text) <= 3000),
  created_at    timestamptz not null default now()
);

create index if not exists briefs_user_created on public.briefs (user_id, created_at desc);

-- Row Level Security: each user can only see and change their own rows.
alter table public.briefs enable row level security;

drop policy if exists "read own briefs"   on public.briefs;
drop policy if exists "add own briefs"    on public.briefs;
drop policy if exists "change own briefs" on public.briefs;
drop policy if exists "delete own briefs" on public.briefs;

create policy "read own briefs"   on public.briefs for select to authenticated using (user_id = auth.uid());
create policy "add own briefs"    on public.briefs for insert to authenticated with check (user_id = auth.uid());
create policy "change own briefs" on public.briefs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own briefs" on public.briefs for delete to authenticated using (user_id = auth.uid());

-- Guests (the anon role) get no access at all.
revoke all on public.briefs from anon;
grant select, insert, update, delete on public.briefs to authenticated;

-- "Delete my account and all data": a signed-in user removes their own login.
-- Their briefs go with it (on delete cascade). Runs with owner rights, but only ever on auth.uid().
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- RLS check with two accounts (run in the SQL editor; replace the two ids with real user ids):
--   set local role authenticated;
--   set local request.jwt.claims = '{"sub":"<user-A-id>"}';
--   select count(*) from public.briefs where user_id = '<user-B-id>';   -- expect 0
