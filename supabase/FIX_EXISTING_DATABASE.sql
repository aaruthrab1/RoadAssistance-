-- =============================================================================
-- RoadSOS FIX_EXISTING_DATABASE.sql
-- Migration for EXISTING Supabase databases.
-- Adds missing columns, indexes, constraints, policies only.
-- Does not drop tables or data. Safe to re-run.
-- =============================================================================

create extension if not exists "pgcrypto";

-- =============================================================================
-- PROFILES
-- =============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) then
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
  end if;
end $$;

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

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'vehicle_brand_model'
  ) then
    update public.profiles
    set vehicle_model = coalesce(nullif(trim(vehicle_model), ''), vehicle_brand_model)
    where vehicle_brand_model is not null
      and (vehicle_model is null or trim(vehicle_model) = '');
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'emergency_contact_name'
  ) then
    update public.profiles
    set emergency_contact_first_name = coalesce(
          nullif(trim(emergency_contact_first_name), ''),
          split_part(trim(emergency_contact_name), ' ', 1)
        ),
        emergency_contact_last_name = coalesce(
          nullif(trim(emergency_contact_last_name), ''),
          nullif(trim(substring(trim(emergency_contact_name) from position(' ' in trim(emergency_contact_name)))), '')
        )
    where emergency_contact_name is not null
      and trim(emergency_contact_name) <> ''
      and (emergency_contact_first_name is null or trim(emergency_contact_first_name) = '');
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'emergency_contact_relationship'
  ) then
    update public.profiles
    set emergency_contact_relation = coalesce(
      nullif(trim(emergency_contact_relation), ''),
      emergency_contact_relationship
    )
    where emergency_contact_relationship is not null
      and (emergency_contact_relation is null or trim(emergency_contact_relation) = '');
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'insurance_expiry'
  ) then
    update public.profiles
    set insurance_expiry_date = coalesce(insurance_expiry_date, insurance_expiry)
    where insurance_expiry is not null and insurance_expiry_date is null;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'roadside_assistance'
  ) then
    update public.profiles
    set roadside_assistance_number = coalesce(
      nullif(trim(roadside_assistance_number), ''),
      roadside_assistance
    )
    where roadside_assistance is not null
      and (roadside_assistance_number is null or trim(roadside_assistance_number) = '');
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) then
    update public.profiles
    set profile_completed = true
    where setup_complete = true and coalesce(profile_completed, false) = false;
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'f'
      and pg_get_constraintdef(oid) like '%REFERENCES auth.users%'
  ) then
    alter table public.profiles
      add constraint profiles_id_fkey
      foreign key (id) references auth.users (id) on delete cascade;
  end if;
exception when others then
  raise notice 'profiles FK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) then
    alter table public.profiles enable row level security;

    drop policy if exists "Users can read own profile" on public.profiles;
    drop policy if exists "Users can insert own profile" on public.profiles;
    drop policy if exists "Users can update own profile" on public.profiles;
    drop policy if exists "Users can upsert own profile" on public.profiles;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'profiles'
        and policyname = 'Users manage own profile'
    ) then
      drop policy if exists "Users manage own profile" on public.profiles;
      create policy "Users manage own profile"
        on public.profiles
        for all
        using (auth.uid() = id)
        with check (auth.uid() = id);
    end if;
  end if;
end $$;

-- =============================================================================
-- HEALTH RECORDS
-- =============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'health_records'
  ) then
    alter table public.health_records add column if not exists blood_group text;
    alter table public.health_records add column if not exists allergies text;
    alter table public.health_records add column if not exists conditions text;
    alter table public.health_records add column if not exists medications text;
    alter table public.health_records add column if not exists emergency_notes text;
    alter table public.health_records add column if not exists emergency_doctor_name text;
    alter table public.health_records add column if not exists emergency_doctor_phone text;
    alter table public.health_records add column if not exists updated_at timestamptz default now();
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'health_records'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.health_records'::regclass and contype = 'p'
  ) then
    alter table public.health_records add primary key (user_id);
  end if;
exception when others then
  raise notice 'health_records PK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'health_records'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.health_records'::regclass
      and contype = 'f'
      and pg_get_constraintdef(oid) like '%REFERENCES auth.users%'
  ) then
    alter table public.health_records
      add constraint health_records_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
exception when others then
  raise notice 'health_records FK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'health_records'
  ) then
    alter table public.health_records enable row level security;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'health_records'
        and policyname = 'Users manage own health records'
    ) then
      drop policy if exists "Users manage own health records" on public.health_records;
      create policy "Users manage own health records"
        on public.health_records
        for all
        using (auth.uid() = user_id)
        with check (auth.uid() = user_id);
    end if;
  end if;
end $$;

-- =============================================================================
-- TRUSTED CONTACTS
-- =============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'trusted_contacts'
  ) then
    alter table public.trusted_contacts add column if not exists first_name text;
    alter table public.trusted_contacts add column if not exists last_name text;
    alter table public.trusted_contacts add column if not exists relationship text;
    alter table public.trusted_contacts add column if not exists is_primary boolean default false;
    alter table public.trusted_contacts add column if not exists created_at timestamptz default now();

    create index if not exists trusted_contacts_user_id_idx on public.trusted_contacts (user_id);
    create index if not exists trusted_contacts_user_primary_idx on public.trusted_contacts (user_id, is_primary);
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'trusted_contacts' and column_name = 'name'
  ) then
    update public.trusted_contacts
    set first_name = coalesce(nullif(trim(first_name), ''), trim(name)),
        last_name = coalesce(nullif(trim(last_name), ''), '')
    where name is not null
      and trim(name) <> ''
      and (first_name is null or trim(first_name) = '');
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'trusted_contacts'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.trusted_contacts'::regclass
      and contype = 'f'
      and pg_get_constraintdef(oid) like '%REFERENCES auth.users%'
  ) then
    alter table public.trusted_contacts
      add constraint trusted_contacts_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
exception when others then
  raise notice 'trusted_contacts FK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'trusted_contacts'
  ) then
    alter table public.trusted_contacts enable row level security;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'trusted_contacts'
        and policyname = 'Users manage own trusted contacts'
    ) then
      drop policy if exists "Users manage own trusted contacts" on public.trusted_contacts;
      create policy "Users manage own trusted contacts"
        on public.trusted_contacts
        for all
        using (auth.uid() = user_id)
        with check (auth.uid() = user_id);
    end if;
  end if;
end $$;

-- =============================================================================
-- DOCUMENTS
-- =============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'documents'
  ) then
    alter table public.documents add column if not exists user_id uuid;
    alter table public.documents add column if not exists name text;
    alter table public.documents add column if not exists doc_type text;
    alter table public.documents add column if not exists file_url text;
    alter table public.documents add column if not exists file_path text;
    alter table public.documents add column if not exists created_at timestamptz default now();

    create index if not exists documents_user_id_idx on public.documents (user_id);
    create index if not exists documents_user_created_idx on public.documents (user_id, created_at desc);
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'documents' and column_name = 'type'
  ) then
    update public.documents
    set doc_type = coalesce(nullif(trim(doc_type), ''), type)
    where type is not null and (doc_type is null or trim(doc_type) = '');
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'documents'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.documents'::regclass
      and contype = 'f'
      and pg_get_constraintdef(oid) like '%REFERENCES auth.users%'
  ) then
    alter table public.documents
      add constraint documents_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
exception when others then
  raise notice 'documents FK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'documents'
  ) then
    alter table public.documents enable row level security;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'documents'
        and policyname = 'Users manage own documents'
    ) then
      drop policy if exists "Users manage own documents" on public.documents;
      create policy "Users manage own documents"
        on public.documents
        for all
        using (auth.uid() = user_id)
        with check (auth.uid() = user_id);
    end if;
  end if;
end $$;

-- =============================================================================
-- EMERGENCY REQUESTS
-- =============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'emergency_requests'
  ) then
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
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'emergency_requests' and column_name = 'type'
  ) then
    update public.emergency_requests
    set emergency_type = coalesce(nullif(trim(emergency_type), ''), type)
    where type is not null and (emergency_type is null or trim(emergency_type) = '');
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'emergency_requests'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.emergency_requests'::regclass
      and contype = 'f'
      and pg_get_constraintdef(oid) like '%REFERENCES auth.users%'
  ) then
    alter table public.emergency_requests
      add constraint emergency_requests_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
exception when others then
  raise notice 'emergency_requests FK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'emergency_requests'
  ) then
    alter table public.emergency_requests enable row level security;

    drop policy if exists "Read active emergencies feed" on public.emergency_requests;
    drop policy if exists "Users can insert own emergencies" on public.emergency_requests;
    drop policy if exists "Users can read own emergencies" on public.emergency_requests;
    drop policy if exists "Authenticated can read active feed" on public.emergency_requests;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'emergency_requests'
        and policyname = 'Users insert own emergencies'
    ) then
      drop policy if exists "Users insert own emergencies" on public.emergency_requests;
      create policy "Users insert own emergencies"
        on public.emergency_requests
        for insert
        with check (auth.uid() = user_id);
    end if;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'emergency_requests'
        and policyname = 'Users read own emergencies'
    ) then
      drop policy if exists "Users read own emergencies" on public.emergency_requests;
      create policy "Users read own emergencies"
        on public.emergency_requests
        for select
        using (auth.uid() = user_id);
    end if;
  end if;
end $$;

-- =============================================================================
-- COMMUNITY REPORTS
-- =============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'community_reports'
  ) then
    alter table public.community_reports add column if not exists report_type text;
    alter table public.community_reports add column if not exists title text;
    alter table public.community_reports add column if not exists description text;
    alter table public.community_reports add column if not exists latitude double precision;
    alter table public.community_reports add column if not exists longitude double precision;
    alter table public.community_reports add column if not exists status text default 'active';
    alter table public.community_reports add column if not exists created_at timestamptz default now();

    create index if not exists community_reports_created_at_idx on public.community_reports (created_at desc);
    create index if not exists community_reports_status_idx on public.community_reports (status);
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'community_reports' and column_name = 'issue_type'
  ) then
    update public.community_reports
    set report_type = coalesce(nullif(trim(report_type), ''), issue_type)
    where issue_type is not null and (report_type is null or trim(report_type) = '');
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'community_reports'
  ) and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.community_reports'::regclass
      and contype = 'f'
      and pg_get_constraintdef(oid) like '%REFERENCES auth.users%'
  ) then
    alter table public.community_reports
      add constraint community_reports_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete set null;
  end if;
exception when others then
  raise notice 'community_reports FK skipped: %', sqlerrm;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'community_reports'
  ) then
    alter table public.community_reports enable row level security;

    drop policy if exists "Users read community reports" on public.community_reports;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'community_reports'
        and policyname = 'Users can insert reports'
    ) then
      drop policy if exists "Users can insert reports" on public.community_reports;
      create policy "Users can insert reports"
        on public.community_reports
        for insert
        with check (auth.uid() = user_id);
    end if;

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'community_reports'
        and policyname = 'Authenticated read community reports'
    ) then
      drop policy if exists "Authenticated read community reports" on public.community_reports;
      create policy "Authenticated read community reports"
        on public.community_reports
        for select
        using (auth.uid() is not null);
    end if;
  end if;
end $$;

-- =============================================================================
-- STORAGE
-- =============================================================================
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users upload own documents'
  ) then
    drop policy if exists "Users upload own documents" on storage.objects;
    create policy "Users upload own documents"
      on storage.objects
      for insert
      with check (
        bucket_id = 'documents'
        and auth.uid()::text = (storage.foldername (name))[1]
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users read own documents'
  ) then
    drop policy if exists "Users read own documents" on storage.objects;
    create policy "Users read own documents"
      on storage.objects
      for select
      using (
        bucket_id = 'documents'
        and auth.uid()::text = (storage.foldername (name))[1]
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users delete own documents'
  ) then
    drop policy if exists "Users delete own documents" on storage.objects;
    create policy "Users delete own documents"
      on storage.objects
      for delete
      using (
        bucket_id = 'documents'
        and auth.uid()::text = (storage.foldername (name))[1]
      );
  end if;
end $$;

-- =============================================================================
-- AUTH TRIGGER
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
