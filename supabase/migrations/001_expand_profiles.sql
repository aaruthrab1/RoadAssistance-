-- Run if profiles table already exists with old columns

alter table public.profiles add column if not exists date_of_birth date;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists home_city text;
alter table public.profiles add column if not exists emergency_contact_name text;
alter table public.profiles add column if not exists emergency_contact_phone text;
alter table public.profiles add column if not exists emergency_contact_relationship text;
alter table public.profiles add column if not exists medical_conditions text;
alter table public.profiles add column if not exists allergies text;
alter table public.profiles add column if not exists current_medication text;
alter table public.profiles add column if not exists vehicle_brand_model text;
alter table public.profiles add column if not exists fuel_type text;
alter table public.profiles add column if not exists insurance_provider text;
alter table public.profiles add column if not exists policy_number text;
alter table public.profiles add column if not exists roadside_assistance_number text;
alter table public.profiles add column if not exists insurance_expiry date;
alter table public.profiles add column if not exists claim_helpline text;
alter table public.profiles add column if not exists allow_location_sharing boolean default true;
alter table public.profiles add column if not exists allow_emergency_alert boolean default true;
alter table public.profiles add column if not exists preferred_contact_method text default 'call';

alter table public.emergency_requests add column if not exists note text;

alter table public.health_records add column if not exists emergency_doctor_name text;
alter table public.health_records add column if not exists emergency_doctor_phone text;

alter table public.documents add column if not exists file_path text;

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
create policy "Users manage own trusted contacts" on public.trusted_contacts for all using (auth.uid() = user_id);
