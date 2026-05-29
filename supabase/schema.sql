-- =============================================================================
-- RoadSOS — complete database schema (derived from application code)
-- Source of truth: src/lib/supabaseWrite.js DB_COLUMNS + all .from() queries
-- Tables: profiles, health_records, trusted_contacts, documents,
--         emergency_requests, community_reports
-- Run on a fresh Supabase project via SQL Editor (or supabase db push).
-- =============================================================================

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,

  -- Identity
  full_name text,
  email text,
  phone text,

  -- Personal
  blood_group text,
  gender text,
  date_of_birth text,
  home_city text,

  -- Vehicle
  has_vehicle boolean not null default false,
  vehicle_type text,
  vehicle_model text,
  vehicle_number text,
  fuel_type text,

  -- Insurance (profiles row — Insurance page + setup)
  insurance_provider text,
  policy_number text,
  insurance_expiry date,
  insurance_expiry_date date,
  claim_helpline text,
  roadside_assistance text,
  roadside_assistance_number text,

  -- Emergency contact on profile (Trusted Circle fallback)
  emergency_contact_name text,
  emergency_contact_phone text,
  emergency_contact_relation text,

  -- Medical fallback (Medical page merges with health_records)
  allergies text,
  medical_conditions text,
  current_medication text,

  -- Safety preferences
  allow_location_sharing boolean not null default true,
  allow_emergency_alert boolean not null default true,
  preferred_contact_method text not null default 'call',
  theme_preference text not null default 'dark',

  -- Setup / onboarding gates (AuthContext, ProtectedRoute, Splash)
  profile_completed boolean not null default false,
  setup_complete boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users manage own profile"
  on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============ HEALTH RECORDS ============
-- One row per user (PK = user_id). saveHealthRecord() selects then update/insert.
create table public.health_records (
  user_id uuid primary key references auth.users (id) on delete cascade,
  blood_group text,
  allergies text,
  conditions text,
  medications text,
  emergency_notes text,
  emergency_doctor_name text,
  emergency_doctor_phone text,
  updated_at timestamptz not null default now()
);

alter table public.health_records enable row level security;

create policy "Users manage own health records"
  on public.health_records
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============ TRUSTED CONTACTS ============
create table public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  phone text not null,
  relationship text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index trusted_contacts_user_id_idx on public.trusted_contacts (user_id);

alter table public.trusted_contacts enable row level security;

create policy "Users manage own trusted contacts"
  on public.trusted_contacts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============ DOCUMENTS ============
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  doc_type text,
  type text,
  file_url text,
  file_path text,
  created_at timestamptz not null default now()
);

create index documents_user_id_idx on public.documents (user_id);

alter table public.documents enable row level security;

create policy "Users manage own documents"
  on public.documents
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============ EMERGENCY REQUESTS (SOS) ============
create table public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  emergency_type text,
  type text,
  severity text,
  note text,
  latitude double precision,
  longitude double precision,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create index emergency_requests_user_id_idx on public.emergency_requests (user_id);
create index emergency_requests_created_at_idx on public.emergency_requests (created_at desc);

alter table public.emergency_requests enable row level security;

create policy "Users insert own emergencies"
  on public.emergency_requests
  for insert
  with check (auth.uid() = user_id);

create policy "Users read own emergencies"
  on public.emergency_requests
  for select
  using (auth.uid() = user_id);

-- ============ COMMUNITY REPORTS ============
create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  issue_type text,
  report_type text,
  title text,
  description text,
  latitude double precision,
  longitude double precision,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create index community_reports_created_at_idx on public.community_reports (created_at desc);

alter table public.community_reports enable row level security;

create policy "Users can insert reports"
  on public.community_reports
  for insert
  with check (auth.uid() = user_id);

create policy "Authenticated read community reports"
  on public.community_reports
  for select
  using (auth.uid() is not null);

-- ============ STORAGE (documents bucket) ============
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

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

-- ============ NEW USER TRIGGER ============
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
