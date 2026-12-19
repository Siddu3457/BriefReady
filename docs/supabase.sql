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

-- ---------------------------------------------------------------------------------------------
-- Clients (added December 2026). Group saved briefs by client and keep the client's details.
-- Safe to run on a database that already has the briefs table: every step checks first.
-- The app keeps working without this part; the Clients screen then asks for this update.

create table if not exists public.clients (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  email      text null check (email is null or (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  phone      text null check (phone is null or char_length(phone) <= 40),
  company    text null check (company is null or char_length(company) <= 120),
  notes      text null check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists clients_user_name on public.clients (user_id, name);

alter table public.clients enable row level security;

drop policy if exists "read own clients"   on public.clients;
drop policy if exists "add own clients"    on public.clients;
drop policy if exists "change own clients" on public.clients;
drop policy if exists "delete own clients" on public.clients;

create policy "read own clients"   on public.clients for select to authenticated using (user_id = auth.uid());
create policy "add own clients"    on public.clients for insert to authenticated with check (user_id = auth.uid());
create policy "change own clients" on public.clients for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own clients" on public.clients for delete to authenticated using (user_id = auth.uid());

revoke all on public.clients from anon;
grant select, insert, update, delete on public.clients to authenticated;

-- Each brief can belong to one client. Deleting a client keeps its briefs, with no client.
alter table public.briefs add column if not exists client_id uuid null references public.clients (id) on delete set null;
create index if not exists briefs_user_client on public.briefs (user_id, client_id);

-- A brief may only point at one of the same user's own clients. (A foreign key alone skips RLS,
-- so without this a user could link a brief to someone else's client id.)
drop policy if exists "add own briefs"    on public.briefs;
drop policy if exists "change own briefs" on public.briefs;
create policy "add own briefs" on public.briefs for insert to authenticated
  with check (user_id = auth.uid() and (client_id is null or exists (select 1 from public.clients c where c.id = client_id and c.user_id = auth.uid())));
create policy "change own briefs" on public.briefs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (client_id is null or exists (select 1 from public.clients c where c.id = client_id and c.user_id = auth.uid())));

-- Tell the API about the new table and column straight away.
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------------------------
-- Brief status (added December 2026): Draft, Sent to client or Approved, changed in one click.
-- Safe to run again. Existing briefs become Draft. The app hides the status buttons until this runs.

alter table public.briefs add column if not exists status text not null default 'draft';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'briefs_status_check' and conrelid = 'public.briefs'::regclass) then
    alter table public.briefs add constraint briefs_status_check check (status in ('draft', 'sent', 'approved'));
  end if;
end $$;

notify pgrst, 'reload schema';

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
--   select count(*) from public.briefs  where user_id = '<user-B-id>';   -- expect 0
--   select count(*) from public.clients where user_id = '<user-B-id>';   -- expect 0

-- ---------------------------------------------------------------------------------------------
-- Size cap on saved briefs (added December 2026, security audit). The brief column is JSON with no
-- size limit, so a signed-in user could store very large rows in their own account. A real brief is a
-- few kilobytes; 200 KB leaves plenty of room. Safe to run again. NOT VALID skips checking old rows.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'briefs_brief_size_check' and conrelid = 'public.briefs'::regclass) then
    alter table public.briefs add constraint briefs_brief_size_check check (octet_length(brief::text) <= 200000) not valid;
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Public demo account (December 2026). demo@briefready.app / BriefReady-Demo-2026 is shown on the
-- Sign in page for reviewers. The account itself was created in the dashboard (Auth > Users, email
-- confirmed) and seeded with one sample client and two briefs. This stops anyone deleting it:
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from auth.users where id = auth.uid() and email = 'demo@briefready.app') then
    raise exception 'The shared demo account cannot be deleted';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
