-- =============================================================================
-- RoadSOS FULL_SCHEMA.sql
-- Generated from codebase scan (src/**/*.js, src/**/*.jsx)
-- Paste into Supabase SQL Editor on a fresh project. Safe to re-run (idempotent).
-- =============================================================================

create extension if not exists "pgcrypto";

-- =============================================================================
-- PROFILES
-- Writes: AuthContext.upsertProfile → buildProfilePayload (profileUtils.js)
-- Reads:  select('*'), select('profile_completed, setup_complete'),
--         select('blood_group, allergies, medical_conditions, current_medication'),
--         select('id, emergency_contact_name, emergency_contact_phone, emergency_contact_relation')
-- =============================================================================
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
alter table public.profiles add column if not exists insurance_expiry_date date;
alter table public.profiles add column if not exists claim_helpline text;
alter table public.profiles add column if not exists roadside_assistance_number text;
alter table public.profiles add column if not exists emergency_contact_first_name text;
alter table public.profiles add column if not exists emergency_contact_last_name text;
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

create unique index if not exists profiles_pkey_guard on public.profiles (id);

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

-- =============================================================================
-- HEALTH RECORDS
-- Writes: healthRecordsWrite.js → buildHealthRecordPayload (medicalUtils.js)
-- Reads:  select('*'), select('user_id')
-- PK user_id required (one row per user; update/insert pattern, no upsert)
-- =============================================================================
create table if not exists public.health_records (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.health_records add column if not exists blood_group text;
alter table public.health_records add column if not exists allergies text;
alter table public.health_records add column if not exists conditions text;
alter table public.health_records add column if not exists medications text;
alter table public.health_records add column if not exists emergency_notes text;
alter table public.health_records add column if not exists emergency_doctor_name text;
alter table public.health_records add column if not exists emergency_doctor_phone text;
alter table public.health_records add column if not exists updated_at timestamptz default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.health_records'::regclass and contype = 'p'
  ) then
    alter table public.health_records add primary key (user_id);
  end if;
exception when others then
  raise notice 'health_records PK: %', sqlerrm;
end $$;

alter table public.health_records enable row level security;
drop policy if exists "Users manage own health records" on public.health_records;
create policy "Users manage own health records"
  on public.health_records
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =============================================================================
-- TRUSTED CONTACTS
-- Writes: setupSync.js, trustedContactsUtils.js
-- Reads:  select('*'), select('id'), select('id, phone')
-- =============================================================================
create table if not exists public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  first_name text not null,
  last_name text,
  phone text not null,
  relationship text,
  is_primary boolean default false,
  created_at timestamptz default now()
);

alter table public.trusted_contacts add column if not exists first_name text;
alter table public.trusted_contacts add column if not exists last_name text;
alter table public.trusted_contacts add column if not exists relationship text;
alter table public.trusted_contacts add column if not exists is_primary boolean default false;
alter table public.trusted_contacts add column if not exists created_at timestamptz default now();

create index if not exists trusted_contacts_user_id_idx on public.trusted_contacts (user_id);
create index if not exists trusted_contacts_user_primary_idx on public.trusted_contacts (user_id, is_primary);

alter table public.trusted_contacts enable row level security;
drop policy if exists "Users manage own trusted contacts" on public.trusted_contacts;
create policy "Users manage own trusted contacts"
  on public.trusted_contacts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =============================================================================
-- DOCUMENTS
-- Writes: Documents.jsx insert (name, doc_type, file_url, file_path, user_id)
-- Reads:  select('*'), select('id', count)
-- Storage: bucket documents, path {user_id}/{timestamp}_{filename}
-- =============================================================================
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  doc_type text,
  file_url text,
  file_path text,
  created_at timestamptz default now()
);

alter table public.documents add column if not exists name text;
alter table public.documents add column if not exists doc_type text;
alter table public.documents add column if not exists file_url text;
alter table public.documents add column if not exists file_path text;
alter table public.documents add column if not exists created_at timestamptz default now();

create index if not exists documents_user_id_idx on public.documents (user_id);
create index if not exists documents_user_created_idx on public.documents (user_id, created_at desc);

alter table public.documents enable row level security;
drop policy if exists "Users manage own documents" on public.documents;
create policy "Users manage own documents"
  on public.documents
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =============================================================================
-- EMERGENCY REQUESTS (SOS)
-- Writes: sosHelpers.buildSosPayload → SOS.jsx insert
-- Reads:  select('*') on Home.jsx, Profile.jsx
-- =============================================================================
create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  emergency_type text,
  severity text,
  note text,
  latitude double precision,
  longitude double precision,
  status text default 'active',
  created_at timestamptz default now()
);

alter table public.emergency_requests add column if not exists emergency_type text;
alter table public.emergency_requests add column if not exists severity text;
alter table public.emergency_requests add column if not exists note text;
alter table public.emergency_requests add column if not exists latitude double precision;
alter table public.emergency_requests add column if not exists longitude double precision;
alter table public.emergency_requests add column if not exists status text default 'active';
alter table public.emergency_requests add column if not exists created_at timestamptz default now();
alter table public.emergency_requests add column if not exists eta_minutes integer;
alter table public.emergency_requests add column if not exists eta_label text;
alter table public.emergency_requests add column if not exists location_status text;
alter table public.emergency_requests add column if not exists trusted_contacts_alerted integer default 0;

create index if not exists emergency_requests_user_id_idx on public.emergency_requests (user_id);
create index if not exists emergency_requests_user_created_idx on public.emergency_requests (user_id, created_at desc);

alter table public.emergency_requests enable row level security;
drop policy if exists "Users insert own emergencies" on public.emergency_requests;
drop policy if exists "Users read own emergencies" on public.emergency_requests;
drop policy if exists "Read active emergencies feed" on public.emergency_requests;
drop policy if exists "Users can insert own emergencies" on public.emergency_requests;
drop policy if exists "Users can read own emergencies" on public.emergency_requests;
create policy "Users insert own emergencies"
  on public.emergency_requests
  for insert
  with check (auth.uid() = user_id);
create policy "Users read own emergencies"
  on public.emergency_requests
  for select
  using (auth.uid() = user_id);

-- =============================================================================
-- COMMUNITY REPORTS
-- Writes: communityReports.buildReportPayload → insert
-- Reads:  select('*') order by created_at
-- =============================================================================
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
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
alter table public.community_reports add column if not exists description text;
alter table public.community_reports add column if not exists latitude double precision;
alter table public.community_reports add column if not exists longitude double precision;
alter table public.community_reports add column if not exists status text default 'active';
alter table public.community_reports add column if not exists created_at timestamptz default now();

create index if not exists community_reports_created_at_idx on public.community_reports (created_at desc);
create index if not exists community_reports_status_idx on public.community_reports (status);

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

-- =============================================================================
-- STORAGE — documents bucket (Documents.jsx upload)
-- =============================================================================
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

-- =============================================================================
-- AUTH TRIGGER — auto-create profile row on signup
-- =============================================================================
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
