-- PinMed: sincronização opcional de biblioteca e preferências por conta (SEM dados de paciente).
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.user_data enable row level security;

-- Garante que cada usuário autenticado acesse SOMENTE o próprio registro
drop policy if exists "user_data: ler o proprio" on public.user_data;
create policy "user_data: ler o proprio" on public.user_data
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_data: inserir o proprio" on public.user_data;
create policy "user_data: inserir o proprio" on public.user_data
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_data: atualizar o proprio" on public.user_data;
create policy "user_data: atualizar o proprio" on public.user_data
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Limita tamanho máximo do payload (~2 MB) para proteger o banco
alter table public.user_data
  drop constraint if exists user_data_payload_size_chk;
alter table public.user_data
  add constraint user_data_payload_size_chk
  check (pg_column_size(payload) <= 2097152);

-- Permissões mínimas
revoke all on public.user_data from anon;
grant select, insert, update on public.user_data to authenticated;
