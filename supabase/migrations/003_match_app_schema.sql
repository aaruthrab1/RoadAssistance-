-- =============================================================================
-- RoadSOS migration 003 — align existing database with application code
-- Safe to re-run (idempotent). Run in Supabase SQL Editor after 001/002.
-- Canonical column list: src/lib/supabaseWrite.js DB_COLUMNS
-- =============================================================================

-- ---------------------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade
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
alter table public.profiles add column if not exists insurance_expiry date;
alter table public.profiles add column if not exists insurance_expiry_date date;
alter table public.profiles add column if not exists claim_helpline text;
alter table public.profiles add column if not exists roadside_assistance text;
alter table public.profiles add column if not exists roadside_assistance_number text;
alter table public.profiles add column if not exists emergency_contact_name text;
alter table public.profiles add column if not exists emergency_contact_phone text;
alter table public.profiles add column if not exists emergency_contact_relation text;
alter table public.profiles add column if not exists allergies text;
alter table public.profiles add column if not exists medical_conditions text;
alter table public.profiles add column if not exists current_medication text;
alter table public.profiles add column if not exists allow_location_sharing boolean default true;
alter table public.profiles add column if not exists allow_emergency_alert boolean default true;
alter table public.profiles add column if not exists preferred_contact_method text default 'call';
alter table public.profiles add column if not exists theme_preference text default 'dark';
alter table public.profiles add column if not exists profile_completed boolean default false;
alter table public.profiles add column if not exists setup_complete boolean default false;
alter table public.profiles add column if not exists created_at timestamptz default now();
alter table public.profiles add column if not exists updated_at timestamptz default now();

-- Legacy columns (read-only fallbacks in profileToForm — not written by app)
alter table public.profiles add column if not exists vehicle_brand_model text;
alter table public.profiles add column if not exists emergency_contact_relationship text;

-- date_of_birth must be text (app sends ISO date strings from <input type="date">)
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'date_of_birth'
      and udt_name = 'date'
  ) then
    alter table public.profiles
      alter column date_of_birth type text using date_of_birth::text;
  end if;
end $$;

-- Migrate legacy column data into canonical columns
update public.profiles
set vehicle_model = coalesce(nullif(trim(vehicle_model), ''), vehicle_brand_model)
where vehicle_brand_model is not null
  and (vehicle_model is null or trim(vehicle_model) = '');

update public.profiles
set emergency_contact_relation = coalesce(
  nullif(trim(emergency_contact_relation), ''),
  emergency_contact_relationship
)
where emergency_contact_relationship is not null
  and (emergency_contact_relation is null or trim(emergency_contact_relation) = '');

update public.profiles
set profile_completed = true
where setup_complete = true
  and coalesce(profile_completed, false) = false;

-- Backfill booleans / defaults for null rows
update public.profiles set has_vehicle = false where has_vehicle is null;
update public.profiles set allow_location_sharing = true where allow_location_sharing is null;
update public.profiles set allow_emergency_alert = true where allow_emergency_alert is null;
update public.profiles set preferred_contact_method = 'call' where preferred_contact_method is null;
update public.profiles set theme_preference = 'dark' where theme_preference is null;
update public.profiles set profile_completed = false where profile_completed is null;
update public.profiles set setup_complete = false where setup_complete is null;

alter table public.profiles enable row level security;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can upsert own profile" on public.profiles;
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
  on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- HEALTH RECORDS
-- ---------------------------------------------------------------------------
create table if not exists public.health_records (
  user_id uuid primary key references auth.users (id) on delete cascade,
  blood_group text,
  allergies text,
  conditions text,
  medications text,
  emergency_notes text,
  emergency_doctor_name text,
  emergency_doctor_phone text,
  updated_at timestamptz default now()
);

alter table public.health_records add column if not exists blood_group text;
alter table public.health_records add column if not exists allergies text;
alter table public.health_records add column if not exists conditions text;
alter table public.health_records add column if not exists medications text;
alter table public.health_records add column if not exists emergency_notes text;
alter table public.health_records add column if not exists emergency_doctor_name text;
alter table public.health_records add column if not exists emergency_doctor_phone text;
alter table public.health_records add column if not exists updated_at timestamptz default now();

-- Ensure user_id is primary key (required for saveHealthRecord update/insert pattern)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.health_records'::regclass
      and contype = 'p'
  ) then
    alter table public.health_records add primary key (user_id);
  end if;
exception
  when others then
    raise notice 'health_records PK not added (duplicate user_id rows may exist): %', sqlerrm;
end $$;

alter table public.health_records enable row level security;
drop policy if exists "Users manage own health records" on public.health_records;
create policy "Users manage own health records"
  on public.health_records
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- TRUSTED CONTACTS
-- ---------------------------------------------------------------------------
create table if not exists public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  phone text not null,
  relationship text,
  is_primary boolean default false,
  created_at timestamptz default now()
);

alter table public.trusted_contacts add column if not exists relationship text;
alter table public.trusted_contacts add column if not exists is_primary boolean default false;
alter table public.trusted_contacts add column if not exists created_at timestamptz default now();

create index if not exists trusted_contacts_user_id_idx on public.trusted_contacts (user_id);

alter table public.trusted_contacts enable row level security;
drop policy if exists "Users manage own trusted contacts" on public.trusted_contacts;
create policy "Users manage own trusted contacts"
  on public.trusted_contacts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- DOCUMENTS
-- ---------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  doc_type text,
  type text,
  file_url text,
  file_path text,
  created_at timestamptz default now()
);

alter table public.documents add column if not exists doc_type text;
alter table public.documents add column if not exists type text;
alter table public.documents add column if not exists file_url text;
alter table public.documents add column if not exists file_path text;
alter table public.documents add column if not exists created_at timestamptz default now();

create index if not exists documents_user_id_idx on public.documents (user_id);

alter table public.documents enable row level security;
drop policy if exists "Users manage own documents" on public.documents;
create policy "Users manage own documents"
  on public.documents
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- EMERGENCY REQUESTS
-- ---------------------------------------------------------------------------
create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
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
alter table public.emergency_requests add column if not exists created_at timestamptz default now();

create index if not exists emergency_requests_user_id_idx on public.emergency_requests (user_id);
create index if not exists emergency_requests_created_at_idx on public.emergency_requests (created_at desc);

alter table public.emergency_requests enable row level security;
drop policy if exists "Users insert own emergencies" on public.emergency_requests;
drop policy if exists "Users read own emergencies" on public.emergency_requests;
drop policy if exists "Read active emergencies feed" on public.emergency_requests;
drop policy if exists "Users can insert own emergencies" on public.emergency_requests;
drop policy if exists "Users can read own emergencies" on public.emergency_requests;
drop policy if exists "Authenticated can read active feed" on public.emergency_requests;
create policy "Users insert own emergencies"
  on public.emergency_requests
  for insert
  with check (auth.uid() = user_id);
create policy "Users read own emergencies"
  on public.emergency_requests
  for select
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- COMMUNITY REPORTS
-- ---------------------------------------------------------------------------
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  issue_type text,
  report_type text,
  title text,
  description text,
  latitude double precision,
  longitude double precision,
  status text default 'active',
  created_at timestamptz default now()
);

alter table public.community_reports add column if not exists issue_type text;
alter table public.community_reports add column if not exists report_type text;
alter table public.community_reports add column if not exists title text;
alter table public.community_reports add column if not exists description text;
alter table public.community_reports add column if not exists latitude double precision;
alter table public.community_reports add column if not exists longitude double precision;
alter table public.community_reports add column if not exists status text default 'active';
alter table public.community_reports add column if not exists created_at timestamptz default now();

create index if not exists community_reports_created_at_idx on public.community_reports (created_at desc);

alter table public.community_reports enable row level security;
drop policy if exists "Users can insert reports" on public.community_reports;
drop policy if exists "Authenticated read community reports" on public.community_reports;
drop policy if exists "Users read community reports" on public.community_reports;
create policy "Users can insert reports"
  on public.community_reports
  for insert
  with check (auth.uid() = user_id);
create policy "Authenticated read community reports"
  on public.community_reports
  for select
  using (auth.uid() is not null);

-- ---------------------------------------------------------------------------
-- STORAGE
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "Users upload own documents" on storage.objects;
drop policy if exists "Users read own documents" on storage.objects;
drop policy if exists "Users delete own documents" on storage.objects;

create policy "Users upload own documents"
  on storage.objects
  for insert
  with check (
    bucket_id = 'documents'
    and auth.uid()::text = (storage.foldername (name))[1]
  );

create policy "Users read own documents"
  on storage.objects
  for select
  using (
    bucket_id = 'documents'
    and auth.uid()::text = (storage.foldername (name))[1]
  );

create policy "Users delete own documents"
  on storage.objects
  for delete
  using (
    bucket_id = 'documents'
    and auth.uid()::text = (storage.foldername (name))[1]
  );

-- ---------------------------------------------------------------------------
-- AUTH TRIGGER
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- Verification (optional — inspect results in SQL Editor)
-- ---------------------------------------------------------------------------
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'profiles',
    'health_records',
    'trusted_contacts',
    'documents',
    'emergency_requests',
    'community_reports'
  )
order by table_name;

select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles',
    'health_records',
    'trusted_contacts',
    'documents',
    'emergency_requests',
    'community_reports'
  )
order by table_name, ordinal_position;
