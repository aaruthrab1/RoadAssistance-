-- RoadSOS profiles — full setup columns
-- Run in Supabase SQL Editor, then schema cache reloads automatically via NOTIFY.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade
);

alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists blood_group text;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists date_of_birth text;
alter table public.profiles add column if not exists home_city text;
alter table public.profiles add column if not exists has_vehicle boolean default false;
alter table public.profiles add column if not exists vehicle_type text;
alter table public.profiles add column if not exists vehicle_model text;
alter table public.profiles add column if not exists vehicle_number text;
alter table public.profiles add column if not exists fuel_type text;
alter table public.profiles add column if not exists insurance_provider text;
alter table public.profiles add column if not exists policy_number text;
alter table public.profiles add column if not exists emergency_contact_name text;
alter table public.profiles add column if not exists emergency_contact_phone text;
alter table public.profiles add column if not exists emergency_contact_relation text;
alter table public.profiles add column if not exists profile_completed boolean default false;
alter table public.profiles add column if not exists created_at timestamptz default now();
alter table public.profiles add column if not exists updated_at timestamptz default now();

-- Legacy columns (keep if present; app no longer writes these on setup finish)
alter table public.profiles add column if not exists setup_complete boolean default false;
alter table public.profiles add column if not exists vehicle_brand_model text;
alter table public.profiles add column if not exists emergency_contact_relationship text;

-- Copy legacy data into new columns where empty
update public.profiles
set vehicle_model = coalesce(nullif(trim(vehicle_model), ''), vehicle_brand_model)
where vehicle_brand_model is not null and (vehicle_model is null or trim(vehicle_model) = '');

update public.profiles
set emergency_contact_relation = coalesce(nullif(trim(emergency_contact_relation), ''), emergency_contact_relationship)
where emergency_contact_relationship is not null
  and (emergency_contact_relation is null or trim(emergency_contact_relation) = '');

update public.profiles
set profile_completed = true
where setup_complete = true and coalesce(profile_completed, false) = false;

alter table public.profiles enable row level security;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can upsert own profile" on public.profiles;
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
