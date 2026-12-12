#!/usr/bin/env bash
# Testa a protecao do ultimo Administrador sob concorrencia (AUD-08).
# Duas transacoes simultaneas tentam desativar, cada uma, um Administrador
# diferente. Com a protecao correta, uma delas tem de falhar.
# Uso: DATABASE_URL=postgres://... bash scripts/testar-concorrencia-admin.sh
# Somente em banco local de teste: cria e apaga usuarios ficticios.
set -euo pipefail
: "${DATABASE_URL:?Defina DATABASE_URL com um banco LOCAL de teste}"
case "$DATABASE_URL" in
  *supabase.co*|*pooler.supabase.com*) echo "Recusado: use apenas banco local." >&2; exit 2 ;;
esac

A=00000000-0000-0000-0000-0000000000c1
B=00000000-0000-0000-0000-0000000000c2
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<SQL
alter table public.perfis disable trigger perfis_garantir_admin_ativo;
delete from public.perfis;
alter table public.perfis enable trigger perfis_garantir_admin_ativo;
delete from auth.users where id in ('$A', '$B');
insert into auth.users (id, email) values ('$A', 'c1@demo.local'), ('$B', 'c2@demo.local');
insert into public.perfis (usuario_id, nome, papel) values ('$A', 'Admin C1', 'admin'), ('$B', 'Admin C2', 'admin');
SQL

# Transacao 1: desativa o Admin C1 e segura a transacao aberta por 3 segundos.
psql "$DATABASE_URL" -q -At >/tmp/concorrencia-1.log 2>&1 <<SQL &
begin;
update public.perfis set ativo = false where usuario_id = '$A';
select pg_sleep(3);
commit;
SQL
sleep 1
# Transacao 2: no meio da primeira, tenta desativar o Admin C2.
psql "$DATABASE_URL" -q -At >/tmp/concorrencia-2.log 2>&1 <<SQL || true
begin;
update public.perfis set ativo = false where usuario_id = '$B';
commit;
SQL
wait

ativos=$(psql "$DATABASE_URL" -At -c "select count(*) from public.perfis where papel = 'admin' and ativo")
echo "Transacao 2: $(grep -o 'ERROR.*' /tmp/concorrencia-2.log || echo 'sem erro')"
echo "Administradores ativos ao final: $ativos"
if [ "$ativos" -ge 1 ]; then echo "OK: a protecao resistiu a concorrencia."; else echo "FALHA: nenhum Administrador ativo." >&2; exit 1; fi
