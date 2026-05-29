-- RoadSOS — trusted contacts first/last name (run in Supabase SQL Editor)

-- profiles emergency contact
alter table public.profiles add column if not exists emergency_contact_first_name text;
alter table public.profiles add column if not exists emergency_contact_last_name text;

do $$
begin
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
end $$;

-- trusted_contacts
create table if not exists public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade
);

alter table public.trusted_contacts add column if not exists first_name text;
alter table public.trusted_contacts add column if not exists last_name text;
alter table public.trusted_contacts add column if not exists phone text;
alter table public.trusted_contacts add column if not exists relationship text;
alter table public.trusted_contacts add column if not exists is_primary boolean default false;
alter table public.trusted_contacts add column if not exists created_at timestamptz default now();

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

notify pgrst, 'reload schema';

select column_name from information_schema.columns
where table_schema = 'public' and table_name in ('profiles', 'trusted_contacts')
  and column_name like '%contact%' or column_name in ('first_name', 'last_name', 'name')
order by table_name, ordinal_position;
