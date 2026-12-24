-- =====================================================================
-- ClickFoot — add username login
-- Run ONCE in Supabase Dashboard -> SQL Editor (paste the whole file, Run).
-- Safe to run again.
-- =====================================================================

-- 1. Username column (3–20 chars: lowercase letters, numbers, underscore), unique.
alter table public.profiles add column if not exists username text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_username_format') then
    alter table public.profiles
      add constraint profiles_username_format check (username is null or username ~ '^[a-z0-9_]{3,20}$');
  end if;
end $$;

create unique index if not exists profiles_username_key on public.profiles (username);

-- 2. Sign-up trigger now also stores the username from signUp metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, age, email, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'age', '')::int,
    new.email,
    nullif(lower(new.raw_user_meta_data ->> 'username'), '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 3. Login helper: username -> email (needed because Supabase Auth signs in by email).
create or replace function public.email_for_username(p_username text)
returns text language sql security definer set search_path = public stable as $$
  select email from public.profiles where username = lower(trim(p_username)) limit 1;
$$;

-- 4. Register helper: is a username free?
create or replace function public.username_available(p_username text)
returns boolean language sql security definer set search_path = public stable as $$
  select not exists (select 1 from public.profiles where username = lower(trim(p_username)));
$$;

revoke all on function public.email_for_username(text) from public;
revoke all on function public.username_available(text) from public;
grant execute on function public.email_for_username(text) to anon, authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
