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
