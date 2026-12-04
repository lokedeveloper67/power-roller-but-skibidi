-- ============================================================================
-- Superpower Button — accounts + leaderboard schema
--
-- SAFE TO RUN ON AN EXISTING PROJECT: every statement is "create if missing"
-- or "replace function". Nothing here deletes, truncates or rewrites rows, so
-- your existing profiles and roll counts stay exactly as they are.
--
-- Paste this whole file into Supabase -> SQL Editor -> Run.
-- Run it once per project. Running it again is harmless.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Player profiles (one row per signed-up account)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null,
  roll_count   integer not null default 0 check (roll_count >= 0),
  last_roll_at timestamptz,
  created_at   timestamptz not null default now()
);

-- Usernames are unique regardless of capitalisation ("Nova" == "nova").
create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

-- Fast leaderboard ordering.
create index if not exists profiles_roll_count_idx
  on public.profiles (roll_count desc);

-- ---------------------------------------------------------------------------
-- 2. Row level security
--    Everyone can read the leaderboard, players can create only their own row.
--    There is deliberately no UPDATE policy: roll counts change only through
--    record_roll(), so nobody can give themselves a score from the browser.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "profiles are readable by everyone" on public.profiles;
create policy "profiles are readable by everyone"
  on public.profiles for select
  using (true);

drop policy if exists "players can create their own profile" on public.profiles;
create policy "players can create their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

grant select on public.profiles to anon, authenticated;
grant insert on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Create the profile automatically on sign-up
--    Takes the username the site sends in signUp() metadata and falls back to
--    the email prefix, then a short id suffix, so sign-up never fails because
--    a username is already taken.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  desired text;
begin
  desired := nullif(trim(coalesce(new.raw_user_meta_data ->> 'username', '')), '');

  if desired is null then
    desired := split_part(coalesce(new.email, 'player'), '@', 1);
  end if;

  desired := left(desired, 20);

  if length(desired) < 3 then
    desired := left(desired || '_' || substr(new.id::text, 1, 4), 20);
  end if;

  begin
    insert into public.profiles (id, username)
    values (new.id, desired)
    on conflict (id) do nothing;
  exception when unique_violation then
    -- Username already in use: keep the account, make the name unique.
    insert into public.profiles (id, username)
    values (new.id, left(desired, 15) || '_' || substr(new.id::text, 1, 4))
    on conflict (id) do nothing;
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 4. record_roll(): the only way a roll count goes up
--    Returns the player's new total, which is what the site displays.
-- ---------------------------------------------------------------------------
create or replace function public.record_roll()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  update public.profiles
     set roll_count   = roll_count + 1,
         last_roll_at = now()
   where id = auth.uid()
  returning roll_count into new_count;

  return new_count;
end;
$$;

revoke all on function public.record_roll() from public;
grant execute on function public.record_roll() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Sanity check — expect one row with a username and roll_count
-- ---------------------------------------------------------------------------
-- select id, username, roll_count, created_at from public.profiles order by roll_count desc limit 10;
