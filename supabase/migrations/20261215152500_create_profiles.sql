-- PinMed: perfil de cada conta (nome, CRM, e-mail), criado automaticamente no cadastro.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  crm text not null default '',
  email text,
  criado_em timestamptz not null default now(),
  ultimo_acesso timestamptz
);
alter table public.profiles enable row level security;

create policy "perfil: ler o proprio" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "perfil: atualizar o proprio" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create or replace function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nome, crm, email)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'nome', ''), 120),
    left(coalesce(new.raw_user_meta_data->>'crm', ''), 40),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.criar_perfil() from public, anon, authenticated;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil();

grant select, update (nome, crm, ultimo_acesso) on public.profiles to authenticated;
revoke all on public.profiles from anon;
