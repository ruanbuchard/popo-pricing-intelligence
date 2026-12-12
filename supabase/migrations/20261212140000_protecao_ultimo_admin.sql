-- Fase 04.1 (AUD-08): protecao do ultimo Administrador ativo.
-- A versao anterior so protegia UPDATE. Faltavam:
--   1. DELETE, inclusive o DELETE em cascata quando um usuario e apagado em auth.users;
--   2. TRUNCATE da tabela de perfis;
--   3. concorrencia: duas transacoes simultaneas podiam rebaixar dois
--      administradores diferentes, cada uma vendo a outra ainda ativa.
-- A migration anterior ja foi aplicada e nao e alterada (AUD-10).

create or replace function private.garantir_admin_ativo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  perde_admin boolean;
begin
  -- So interessa a linha que deixa de ser um Administrador ativo.
  if tg_op = 'DELETE' then
    perde_admin := old.papel = 'admin' and old.ativo;
  else
    perde_admin := old.papel = 'admin' and old.ativo
                   and (new.papel <> 'admin' or not new.ativo);
  end if;

  if perde_admin then
    -- Serializa todas as remocoes de Administrador: a segunda transacao espera
    -- a primeira terminar e, em READ COMMITTED, a contagem abaixo ja enxerga
    -- o que a primeira gravou.
    perform pg_advisory_xact_lock(hashtextextended('popo:perfis:admin-ativo', 0));

    if not exists (
      select 1 from public.perfis p
      where p.papel = 'admin' and p.ativo and p.id <> old.id
    ) then
      raise exception 'E preciso manter pelo menos um Administrador ativo.'
        using errcode = 'P0001';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- Passa a valer para UPDATE e DELETE (o DELETE em cascata de auth.users dispara este gatilho).
create or replace trigger perfis_garantir_admin_ativo
before update or delete on public.perfis
for each row execute function private.garantir_admin_ativo();

-- TRUNCATE nao dispara gatilhos de linha: bloqueia por gatilho de comando.
create or replace function private.bloquear_truncate_perfis()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'A tabela de perfis nao pode ser esvaziada.'
    using errcode = 'P0001';
end;
$$;

create or replace trigger perfis_bloquear_truncate
before truncate on public.perfis
for each statement execute function private.bloquear_truncate_perfis();
