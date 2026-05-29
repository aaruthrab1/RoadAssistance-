-- Add SOS dispatch columns to emergency_requests (idempotent)
-- Run in Supabase SQL Editor if PGRST204 on eta_minutes / eta_label / location_status

alter table public.emergency_requests add column if not exists eta_minutes integer;
alter table public.emergency_requests add column if not exists eta_label text;
alter table public.emergency_requests add column if not exists location_status text;
alter table public.emergency_requests add column if not exists trusted_contacts_alerted integer default 0;
