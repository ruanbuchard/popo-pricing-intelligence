#!/usr/bin/env bash
# REV-06: duas transacoes simultaneas tentam gravar regras de bateria usada
# com vigencias sobrepostas para a MESMA categoria. A restricao de exclusao
# tem de recusar uma delas. Em seguida, confere que categorias DIFERENTES
# aceitam regras simultaneas.
# Uso: DATABASE_URL=postgres://... bash scripts/testar-concorrencia-bateria-usada.sh
# Somente em banco local de teste.
set -euo pipefail
: "${DATABASE_URL:?Defina DATABASE_URL com um banco LOCAL de teste}"
case "$DATABASE_URL" in
  *supabase.co*|*pooler.supabase.com*) echo "Recusado: use apenas banco local." >&2; exit 2 ;;
esac

CAT_A=00000000-0000-0000-0000-0000000cc0a1
CAT_B=00000000-0000-0000-0000-0000000cc0b1
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<SQL
insert into public.categorias_devolucao (id, codigo, nome) values
  ('$CAT_A', 'CONC-A', 'Concorrencia A'), ('$CAT_B', 'CONC-B', 'Concorrencia B')
on conflict (id) do nothing;
SQL
existentes=$(psql "$DATABASE_URL" -At -c "select count(*) from public.regras_bateria_usada where categoria_devolucao_id in ('$CAT_A', '$CAT_B')")
if [ "$existentes" != "0" ]; then echo "Banco ja usado por uma execucao anterior: rode 'supabase db reset' antes." >&2; exit 2; fi

regra() { # categoria, inicio
  cat <<SQL
insert into public.regras_bateria_usada (categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido,
  percentual_despesas_adicional, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
values ('$1', 70, 70, 0.15, '$2', 'ficticia', 'Teste de concorrencia', '$2', 'Script');
SQL
}

# Transacao 1 grava e segura a transacao aberta por 3 segundos.
{ echo "begin;"; regra "$CAT_A" 2026-01-01; echo "select pg_sleep(3); commit;"; } \
  | psql "$DATABASE_URL" -q -At >/tmp/conc-bu-1.log 2>&1 &
sleep 1
# Transacao 2, ao mesmo tempo, grava uma vigencia sobreposta na mesma categoria.
{ echo "begin;"; regra "$CAT_A" 2026-06-01; echo "commit;"; } \
  | psql "$DATABASE_URL" -q -At >/tmp/conc-bu-2.log 2>&1 || true
wait

mesma=$(psql "$DATABASE_URL" -At -c "select count(*) from public.regras_bateria_usada where categoria_devolucao_id = '$CAT_A'")
echo "Transacao 2: $(grep -o 'ERROR.*' /tmp/conc-bu-2.log || echo 'sem erro')"
echo "Regras gravadas na mesma categoria: $mesma"
[ "$mesma" = "1" ] || { echo "FALHA: vigencias sobrepostas gravadas na mesma categoria." >&2; exit 1; }

# Categorias diferentes, ao mesmo tempo: as duas precisam ser aceitas.
{ echo "begin;"; regra "$CAT_B" 2026-01-01; echo "select pg_sleep(2); commit;"; } \
  | psql "$DATABASE_URL" -q -At -v ON_ERROR_STOP=1 >/tmp/conc-bu-3.log 2>&1 &
sleep 1
total_antes=$(psql "$DATABASE_URL" -At -c "select count(*) from public.regras_bateria_usada where categoria_devolucao_id = '$CAT_A'")
wait
outra=$(psql "$DATABASE_URL" -At -c "select count(*) from public.regras_bateria_usada where categoria_devolucao_id = '$CAT_B'")
[ "$outra" = "1" ] && [ "$total_antes" = "1" ] || { echo "FALHA: categoria diferente foi bloqueada." >&2; exit 1; }
echo "OK: sobreposicao recusada na mesma categoria e categorias diferentes aceitas."
