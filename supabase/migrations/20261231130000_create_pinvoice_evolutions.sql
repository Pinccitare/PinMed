-- PinMed: tabela opcional de evoluções sincronizadas (Celular + Relógio + PC)
-- Armazena APENAS texto processado (ZERO áudio), com TTL LGPD de 24 horas e RLS estrito.
-- Permite unificar PinVoice + PinMed no mesmo projeto Supabase no futuro.

create extension if not exists "pgcrypto";

create table if not exists public.evolutions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id text not null default 'clinica',
  template_name text not null default 'Clínica',
  selection_mode text not null default 'auto' check (selection_mode in ('manual', 'voice', 'auto')),
  patient_label text not null default '',
  blocks_content jsonb not null default '{}'::jsonb,
  rendered_text text not null default '',
  copilot jsonb not null default '{"pendencies":[],"alerts":[],"medications":[],"exams":[]}'::jsonb,
  source_device text not null default 'web' check (source_device in ('web', 'android', 'wear')),
  audio_purged_at timestamptz,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_evolutions_user_updated
  on public.evolutions (user_id, updated_at desc);

create index if not exists idx_evolutions_expires_at
  on public.evolutions (expires_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists trg_evolutions_updated_at on public.evolutions;
create trigger trg_evolutions_updated_at
  before update on public.evolutions
  for each row execute function public.set_updated_at();

alter table public.evolutions enable row level security;

revoke all on table public.evolutions from public, anon;
grant select, insert, update, delete on table public.evolutions to authenticated;

drop policy if exists "evolutions_select_own" on public.evolutions;
create policy "evolutions_select_own"
  on public.evolutions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "evolutions_insert_own" on public.evolutions;
create policy "evolutions_insert_own"
  on public.evolutions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "evolutions_update_own" on public.evolutions;
create policy "evolutions_update_own"
  on public.evolutions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "evolutions_delete_own" on public.evolutions;
create policy "evolutions_delete_own"
  on public.evolutions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'evolutions'
     ) then
    alter publication supabase_realtime add table public.evolutions;
  end if;
end $$;
