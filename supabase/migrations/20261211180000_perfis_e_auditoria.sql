-- Fase 03: base de seguranca do banco.
-- Cria perfis de acesso, a funcao que devolve o papel do usuario logado,
-- a trilha de auditoria e as politicas de RLS dessas tabelas.
-- Referencias: Fase 02 (Seguranca no banco) e BUSINESS_RULES.md (RN-A, RN-AU).

-- Esquema privado: nao e exposto pela API do Supabase.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.papel_usuario as enum ('admin', 'gestor', 'vendedor');

-- ---------------------------------------------------------------------------
-- Perfis
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 120),
  papel public.papel_usuario not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid
);

comment on table public.perfis is 'Perfil de acesso de cada usuario (RN-A01 a RN-A05).';

-- Papel do usuario logado, somente se o perfil estiver ativo (RN-A04).
-- security definer com search_path vazio, conforme a documentacao de RLS do Supabase.
create or replace function private.papel_atual()
returns public.papel_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select p.papel
  from public.perfis p
  where p.usuario_id = (select auth.uid())
    and p.ativo
$$;

revoke all on function private.papel_atual() from public;
grant execute on function private.papel_atual() to authenticated;

-- Preenche colunas de controle (quem criou, quem alterou, quando).
create or replace function private.preencher_controle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.criado_em := now();
    new.criado_por := (select auth.uid());
  else
    new.criado_em := old.criado_em;
    new.criado_por := old.criado_por;
  end if;
  new.atualizado_em := now();
  new.atualizado_por := (select auth.uid());
  return new;
end;
$$;

create trigger perfis_preencher_controle
before insert or update on public.perfis
for each row execute function private.preencher_controle();

-- Sempre deve existir pelo menos um Administrador ativo (RN-A05).
create or replace function private.garantir_admin_ativo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.papel = 'admin' and old.ativo
     and (new.papel <> 'admin' or not new.ativo)
     and not exists (
       select 1 from public.perfis p
       where p.papel = 'admin' and p.ativo and p.id <> old.id
     ) then
    raise exception 'E preciso manter pelo menos um Administrador ativo.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger perfis_garantir_admin_ativo
before update on public.perfis
for each row execute function private.garantir_admin_ativo();

alter table public.perfis enable row level security;

revoke all on public.perfis from anon, authenticated;
grant select, insert, update on public.perfis to authenticated;

create policy "perfis: ler o proprio ou admin le todos"
on public.perfis for select to authenticated
using (
  usuario_id = (select auth.uid())
  or (select private.papel_atual()) = 'admin'
);

create policy "perfis: somente admin cria"
on public.perfis for insert to authenticated
with check ((select private.papel_atual()) = 'admin');

create policy "perfis: somente admin altera"
on public.perfis for update to authenticated
using ((select private.papel_atual()) = 'admin')
with check ((select private.papel_atual()) = 'admin');

-- Sem politica de delete: perfis sao desativados, nunca apagados (RN-AU03).

-- ---------------------------------------------------------------------------
-- Trilha de auditoria (RN-AU01 a RN-AU03)
-- ---------------------------------------------------------------------------
create table public.log_auditoria (
  id bigint generated always as identity primary key,
  ocorrido_em timestamptz not null default now(),
  autor_id uuid,
  tabela text not null,
  registro_id text,
  acao text not null check (acao in ('INSERT', 'UPDATE', 'DELETE')),
  dados_anteriores jsonb,
  dados_novos jsonb
);

comment on table public.log_auditoria is 'Trilha de auditoria gravada somente por gatilhos do banco.';

create index log_auditoria_tabela_registro_idx
  on public.log_auditoria (tabela, registro_id);

alter table public.log_auditoria enable row level security;

revoke all on public.log_auditoria from anon, authenticated;
grant select on public.log_auditoria to authenticated;

create policy "log_auditoria: admin e gestor leem"
on public.log_auditoria for select to authenticated
using ((select private.papel_atual()) in ('admin', 'gestor'));

-- Ninguem altera nem apaga a auditoria, nem pela aplicacao nem por engano.
create or replace function private.bloquear_alteracao_auditoria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'A trilha de auditoria nao pode ser alterada nem apagada.'
    using errcode = 'P0001';
end;
$$;

create trigger log_auditoria_imutavel
before update or delete on public.log_auditoria
for each row execute function private.bloquear_alteracao_auditoria();

-- Funcao generica de auditoria, usada pelas tabelas financeiras e de perfis.
create or replace function private.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.log_auditoria (autor_id, tabela, registro_id, acao, dados_anteriores, dados_novos)
  values (
    (select auth.uid()),
    tg_table_name,
    coalesce(
      case when tg_op = 'DELETE' then null else to_jsonb(new) ->> 'id' end,
      to_jsonb(old) ->> 'id'
    ),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

revoke all on function private.registrar_auditoria() from public;

create trigger perfis_auditoria
after insert or update or delete on public.perfis
for each row execute function private.registrar_auditoria();
