-- ============================================================
-- RoadSOS — RUN THIS ENTIRE FILE in Supabase SQL Editor
-- Dashboard → SQL Editor → New query → Paste → Run
-- Fixes: [PGRST204] missing columns (email, date_of_birth, etc.)
-- ============================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade
);

-- Core identity
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists phone text;

-- Personal
alter table public.profiles add column if not exists blood_group text;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists date_of_birth text;
alter table public.profiles add column if not exists home_city text;

-- Vehicle
alter table public.profiles add column if not exists has_vehicle boolean default false;
alter table public.profiles add column if not exists vehicle_type text;
alter table public.profiles add column if not exists vehicle_model text;
alter table public.profiles add column if not exists vehicle_number text;
alter table public.profiles add column if not exists fuel_type text;
alter table public.profiles add column if not exists insurance_provider text;
alter table public.profiles add column if not exists policy_number text;
alter table public.profiles add column if not exists insurance_expiry date;
alter table public.profiles add column if not exists insurance_expiry_date date;
alter table public.profiles add column if not exists claim_helpline text;
alter table public.profiles add column if not exists roadside_assistance text;
alter table public.profiles add column if not exists roadside_assistance_number text;

-- Emergency contact
alter table public.profiles add column if not exists emergency_contact_name text;
alter table public.profiles add column if not exists emergency_contact_phone text;
alter table public.profiles add column if not exists emergency_contact_relation text;

-- Medical (profile fallback)
alter table public.profiles add column if not exists allergies text;
alter table public.profiles add column if not exists medical_conditions text;
alter table public.profiles add column if not exists current_medication text;

-- Safety preferences
alter table public.profiles add column if not exists allow_location_sharing boolean default true;
alter table public.profiles add column if not exists allow_emergency_alert boolean default true;
alter table public.profiles add column if not exists preferred_contact_method text default 'call';

-- Health records table
create table if not exists public.health_records (
  user_id uuid primary key references auth.users(id) on delete cascade,
  blood_group text,
  allergies text,
  conditions text,
  medications text,
  emergency_notes text,
  emergency_doctor_name text,
  emergency_doctor_phone text,
  updated_at timestamptz default now()
);

alter table public.health_records enable row level security;
drop policy if exists "Users manage own health records" on public.health_records;
create policy "Users manage own health records" on public.health_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Trusted contacts
create table if not exists public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  phone text not null,
  relationship text,
  is_primary boolean default false,
  created_at timestamptz default now()
);

alter table public.trusted_contacts enable row level security;
drop policy if exists "Users manage own trusted contacts" on public.trusted_contacts;
create policy "Users manage own trusted contacts" on public.trusted_contacts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Community road reports
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  issue_type text,
  report_type text,
  title text,
  description text,
  latitude double precision,
  longitude double precision,
  status text default 'active',
  created_at timestamptz default now()
);

alter table public.community_reports add column if not exists report_type text;
alter table public.community_reports add column if not exists title text;
alter table public.community_reports add column if not exists latitude double precision;
alter table public.community_reports add column if not exists longitude double precision;
alter table public.community_reports add column if not exists status text default 'active';

alter table public.community_reports enable row level security;
drop policy if exists "Users can insert reports" on public.community_reports;
drop policy if exists "Authenticated read community reports" on public.community_reports;
drop policy if exists "Users read community reports" on public.community_reports;
create policy "Users can insert reports" on public.community_reports
  for insert with check (auth.uid() = user_id);
create policy "Authenticated read community reports" on public.community_reports
  for select using (auth.uid() is not null);

-- Emergency requests (SOS + recent activity)
create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  emergency_type text,
  type text,
  severity text,
  note text,
  latitude double precision,
  longitude double precision,
  status text default 'active',
  created_at timestamptz default now()
);

alter table public.emergency_requests add column if not exists emergency_type text;
alter table public.emergency_requests add column if not exists type text;
alter table public.emergency_requests add column if not exists severity text;
alter table public.emergency_requests add column if not exists note text;
alter table public.emergency_requests add column if not exists latitude double precision;
alter table public.emergency_requests add column if not exists longitude double precision;
alter table public.emergency_requests add column if not exists status text default 'active';

alter table public.emergency_requests enable row level security;
drop policy if exists "Users insert own emergencies" on public.emergency_requests;
drop policy if exists "Users read own emergencies" on public.emergency_requests;
drop policy if exists "Read active emergencies feed" on public.emergency_requests;
drop policy if exists "Users can insert own emergencies" on public.emergency_requests;
drop policy if exists "Users can read own emergencies" on public.emergency_requests;
create policy "Users insert own emergencies" on public.emergency_requests
  for insert with check (auth.uid() = user_id);
create policy "Users read own emergencies" on public.emergency_requests
  for select using (auth.uid() = user_id);

-- Documents (Doc Locker)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  doc_type text,
  type text,
  file_url text,
  file_path text,
  created_at timestamptz default now()
);

alter table public.documents add column if not exists name text;
alter table public.documents add column if not exists doc_type text;
alter table public.documents add column if not exists type text;
alter table public.documents add column if not exists file_url text;
alter table public.documents add column if not exists file_path text;

alter table public.documents enable row level security;
drop policy if exists "Users manage own documents" on public.documents;
create policy "Users manage own documents" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Completion flags
alter table public.profiles add column if not exists profile_completed boolean default false;
alter table public.profiles add column if not exists setup_complete boolean default false;
alter table public.profiles add column if not exists theme_preference text default 'dark';

-- Timestamps
alter table public.profiles add column if not exists created_at timestamptz default now();
alter table public.profiles add column if not exists updated_at timestamptz default now();

-- If an old migration created date_of_birth as date, convert to text (app expects text)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'date_of_birth' and udt_name = 'date'
  ) then
    alter table public.profiles
      alter column date_of_birth type text using date_of_birth::text;
  end if;
end $$;

-- RLS
alter table public.profiles enable row level security;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can upsert own profile" on public.profiles;
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-create profile row on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.phone, new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Force PostgREST / API schema cache refresh
notify pgrst, 'reload schema';

-- Verify columns exist (should return 25+ rows)
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles'
order by ordinal_position;

-- Verify all app tables exist
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'profiles',
    'trusted_contacts',
    'documents',
    'health_records',
    'emergency_requests',
    'community_reports'
  )
order by table_name;
