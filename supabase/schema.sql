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
