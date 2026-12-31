-- =====================================================================
-- Automated HV Detection — Supabase schema
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- =====================================================================

-- ---------- PROFILES ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  age         int  check (age is null or (age between 1 and 120)),
  email       text,
  avatar_url  text,
  weight_kg   numeric(5,1) check (weight_kg is null or weight_kg > 0),
  height_cm   numeric(5,1) check (height_cm is null or height_cm > 0),
  bmi         numeric(4,1),
  bmi_status  text check (bmi_status is null or bmi_status in ('Underweight','Normal','Overweight','Obese')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- DETECTIONS ----------
create table if not exists public.detections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  image_url   text,                 -- storage path inside the private "scans" bucket
  status      text not null,        -- e.g. Normal / Early HV / Severe HV
  confidence  numeric(5,2) not null check (confidence between 0 and 100),
  created_at  timestamptz not null default now()
);
create index if not exists detections_user_created_idx
  on public.detections (user_id, created_at desc);

-- ---------- updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Auto-create profile on sign-up ----------
-- Reads full_name / age passed in supabase.auth.signUp({ options: { data } }).
-- Works even when email confirmation is ON (no client session yet).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, age, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'age', '')::int,
    new.email
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- ROW LEVEL SECURITY ----------
alter table public.profiles   enable row level security;
alter table public.detections enable row level security;

drop policy if exists "profiles: select own" on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: select own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles: insert own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "detections: select own" on public.detections;
drop policy if exists "detections: insert own" on public.detections;
drop policy if exists "detections: delete own" on public.detections;
create policy "detections: select own" on public.detections
  for select using (auth.uid() = user_id);
create policy "detections: insert own" on public.detections
  for insert with check (auth.uid() = user_id);
create policy "detections: delete own" on public.detections
  for delete using (auth.uid() = user_id);

-- ---------- STORAGE ----------
-- avatars: public read (shown in UI); scans: private (medical images).
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true), ('scans', 'scans', false)
on conflict (id) do nothing;

-- Files are stored as "<user_id>/<filename>"; users may only touch their own folder.
drop policy if exists "avatars: public read"  on storage.objects;
drop policy if exists "avatars: owner insert" on storage.objects;
drop policy if exists "avatars: owner update" on storage.objects;
drop policy if exists "scans: owner read"     on storage.objects;
drop policy if exists "scans: owner insert"   on storage.objects;

create policy "avatars: public read" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "avatars: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "scans: owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "scans: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);

-- ===================== Username login (same as migration_username.sql) =====================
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

-- ===================== v2 pages (same as migration_v2_pages.sql) =====================
-- =====================================================================
-- ClickFoot v2 — Scan report, Progress tracker, BMI history, Symptom log
-- Run ONCE in Supabase Dashboard -> SQL Editor (paste the whole file, Run).
-- Safe to run again.
-- =====================================================================

-- 1. Detections: keep Grad-CAM image, all class probabilities and photo-quality check.
alter table public.detections add column if not exists gradcam_url   text;   -- path in "scans" bucket
alter table public.detections add column if not exists probabilities jsonb;  -- {"Normal": 3.1, "Early HV": 95.2, ...}
alter table public.detections add column if not exists quality       jsonb;  -- {"brightness":..,"sharpness":..,"warnings":[..]}

-- 2. BMI history (Profile keeps only the latest; this keeps every saved value for the Progress page).
create table if not exists public.bmi_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  weight_kg   numeric(5,1) not null check (weight_kg > 0),
  height_cm   numeric(5,1) not null check (height_cm > 0),
  bmi         numeric(4,1) not null,
  bmi_status  text not null check (bmi_status in ('Underweight','Normal','Overweight','Obese')),
  created_at  timestamptz not null default now()
);
create index if not exists bmi_logs_user_created_idx on public.bmi_logs (user_id, created_at desc);

-- 3. Symptom / pain self-check log.
create table if not exists public.symptom_logs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  pain             smallint not null check (pain between 0 and 10),
  redness          boolean not null default false,
  swelling         boolean not null default false,
  shoe_discomfort  boolean not null default false,
  notes            text check (notes is null or char_length(notes) <= 500),
  created_at       timestamptz not null default now()
);
create index if not exists symptom_logs_user_created_idx on public.symptom_logs (user_id, created_at desc);

-- 4. Row Level Security: each user sees only their own rows.
alter table public.bmi_logs     enable row level security;
alter table public.symptom_logs enable row level security;

drop policy if exists "bmi_logs: select own" on public.bmi_logs;
drop policy if exists "bmi_logs: insert own" on public.bmi_logs;
drop policy if exists "bmi_logs: delete own" on public.bmi_logs;
create policy "bmi_logs: select own" on public.bmi_logs for select using (auth.uid() = user_id);
create policy "bmi_logs: insert own" on public.bmi_logs for insert with check (auth.uid() = user_id);
create policy "bmi_logs: delete own" on public.bmi_logs for delete using (auth.uid() = user_id);

drop policy if exists "symptom_logs: select own" on public.symptom_logs;
drop policy if exists "symptom_logs: insert own" on public.symptom_logs;
drop policy if exists "symptom_logs: delete own" on public.symptom_logs;
create policy "symptom_logs: select own" on public.symptom_logs for select using (auth.uid() = user_id);
create policy "symptom_logs: insert own" on public.symptom_logs for insert with check (auth.uid() = user_id);
create policy "symptom_logs: delete own" on public.symptom_logs for delete using (auth.uid() = user_id);

-- 5. Seed BMI history with each user's current profile BMI (only if they have none yet).
insert into public.bmi_logs (user_id, weight_kg, height_cm, bmi, bmi_status, created_at)
select p.id, p.weight_kg, p.height_cm, p.bmi, p.bmi_status, p.updated_at
from public.profiles p
where p.bmi is not null and p.weight_kg is not null and p.height_cm is not null and p.bmi_status is not null
  and not exists (select 1 from public.bmi_logs b where b.user_id = p.id);

-- ===================== delete history (same as migration_delete_history.sql) =====================
-- =====================================================================
-- ClickFoot — allow users to delete their own scan history
-- Run ONCE in Supabase Dashboard -> SQL Editor (paste the whole file, Run). Safe to run again.
-- =====================================================================

-- Rows: users may delete their own detections (already in schema.sql; repeated here to be safe).
drop policy if exists "detections: delete own" on public.detections;
create policy "detections: delete own" on public.detections
  for delete using (auth.uid() = user_id);

-- Files: users may delete their own photos / Grad-CAM images in the private "scans" bucket.
drop policy if exists "scans: owner delete" on storage.objects;
create policy "scans: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
