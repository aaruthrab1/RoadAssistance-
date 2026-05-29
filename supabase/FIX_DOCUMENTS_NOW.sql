-- RoadSOS — fix documents table (run in Supabase SQL Editor)
-- Fixes: [PGRST204] Missing column(s) on public.documents: name, doc_type, file_url, file_path

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade
);

alter table public.documents add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.documents add column if not exists name text;
alter table public.documents add column if not exists doc_type text;
alter table public.documents add column if not exists file_url text;
alter table public.documents add column if not exists file_path text;
alter table public.documents add column if not exists created_at timestamptz default now();

-- Legacy type → doc_type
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

create index if not exists documents_user_id_idx on public.documents (user_id);

alter table public.documents enable row level security;

drop policy if exists "Users manage own documents" on public.documents;
create policy "Users manage own documents"
  on public.documents
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "Users upload own documents" on storage.objects;
drop policy if exists "Users read own documents" on storage.objects;

create policy "Users upload own documents"
  on storage.objects for insert
  with check (bucket_id = 'documents' and auth.uid()::text = (storage.foldername (name))[1]);

create policy "Users read own documents"
  on storage.objects for select
  using (bucket_id = 'documents' and auth.uid()::text = (storage.foldername (name))[1]);

notify pgrst, 'reload schema';

select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'documents'
order by ordinal_position;
