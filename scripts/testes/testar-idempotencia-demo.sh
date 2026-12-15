#!/usr/bin/env bash
# F05-R04: a carga de demonstracao pode rodar de novo sem duplicar, sobrescrever,
# reativar ou apagar nada do que o usuario mudou. Somente banco LOCAL.
# Uso: DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres bash scripts/testes/testar-idempotencia-demo.sh
set -euo pipefail
DB="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB" in *@127.0.0.1:*|*@localhost:*) ;; *) echo "Recusado: so banco local." >&2; exit 2 ;; esac
DIR="$(cd "$(dirname "$0")/../.." && pwd)"
carregar() { { echo "select set_config('popo.ambiente','local',false);"; cat "$DIR/supabase/demo/dados_ficticios.sql"; } | psql "$DB" -q -v ON_ERROR_STOP=1 > /dev/null; }
retrato() {
  psql "$DB" -At -v ON_ERROR_STOP=1 <<'SQL'
select md5(string_agg(t || ':' || r, '|' order by t, r)) from (
  select 'fornecedores' t, to_jsonb(x)::text r from public.fornecedores x union all
  select 'categorias', to_jsonb(x)::text from public.categorias_devolucao x union all
  select 'produtos', to_jsonb(x)::text from public.produtos x union all
  select 'precos', to_jsonb(x)::text from public.precos_tabela x union all
  select 'aquisicao', to_jsonb(x)::text from public.custos_aquisicao x union all
  select 'reposicao', to_jsonb(x)::text from public.custos_reposicao x union all
  select 'tributos', to_jsonb(x)::text from public.tributos_venda x union all
  select 'variaveis', to_jsonb(x)::text from public.despesas_variaveis x union all
  select 'fixas', to_jsonb(x)::text from public.despesas_fixas x union all
  select 'faturamento', to_jsonb(x)::text from public.faturamento_previsto x union all
  select 'condicoes', to_jsonb(x)::text from public.condicoes_pagamento x union all
  select 'politicas', to_jsonb(x)::text from public.politicas_preco x union all
  select 'regras', to_jsonb(x)::text from public.regras_bateria_usada x
) s;
SQL
}
contagem() { psql "$DB" -At -c "select (select count(*) from public.produtos)||'/'||(select count(*) from public.precos_tabela)||'/'||(select count(*) from public.custos_aquisicao)||'/'||(select count(*) from public.politicas_preco)"; }

carregar
echo "Carga inicial: $(contagem) (produtos/precos/custos/politicas)"

# Alteracoes que um usuario faria pela aplicacao.
psql "$DB" -q -v ON_ERROR_STOP=1 <<'SQL'
-- inativa uma bateria e um fornecedor de demonstracao
update public.produtos set ativo = false where codigo = 'VOL-45';
update public.fornecedores set ativo = false where codigo = 'FORN-GAMA';
-- troca o preco da VOL-60: encerra o de demonstracao e registra outro
update public.precos_tabela set vigencia_fim = '2026-06-30'
 where id = (select p.id from public.precos_tabela p join public.produtos pr on pr.id = p.produto_id where pr.codigo = 'VOL-60' and p.vigencia_fim is null);
insert into public.precos_tabela (produto_id, preco, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
 select id, 520, '2026-07-01', 'ficticia', 'Alteracao do usuario', '2026-07-01', 'Teste' from public.produtos where codigo = 'VOL-60';
-- corrige o custo de aquisicao da VOL-60 (historico: registro novo)
insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, corrige_id, status_dado, origem, data_referencia, responsavel)
 select produto_id, vigencia_inicio, 355, id, 'estimada', 'Correcao do usuario', '2026-07-01', 'Teste'
 from public.custos_aquisicao where produto_id = (select id from public.produtos where codigo = 'VOL-60') limit 1;
-- encerra a politica de demonstracao e registra outra
update public.politicas_preco set vigencia_fim = '2026-06-30' where vigencia_fim is null;
insert into public.politicas_preco (margem_desejada, desconto_maximo_vendedor, base_custo, condicao_pagamento_referencia, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
 values (0.12, 0.07, 'reposicao', 'PIX', '2026-07-01', 'ficticia', 'Alteracao do usuario', '2026-07-01', 'Teste');
SQL

antes="$(retrato)"; contagem_antes="$(contagem)"
carregar
carregar
depois="$(retrato)"; contagem_depois="$(contagem)"

echo "Depois das alteracoes: $contagem_antes | depois de recarregar duas vezes: $contagem_depois"
if [ "$antes" != "$depois" ]; then
  echo "FALHOU: a recarga mudou dados existentes." >&2; exit 1
fi
psql "$DB" -At -v ON_ERROR_STOP=1 <<'SQL' | grep -q '^t$' || { echo "FALHOU: estado do usuario nao preservado." >&2; exit 1; }
select (select not ativo from public.produtos where codigo = 'VOL-45')
   and (select not ativo from public.fornecedores where codigo = 'FORN-GAMA')
   and (select count(*) = 1 from public.politicas_preco where vigencia_fim is null and margem_desejada = 0.12)
   and (select count(*) = 2 from public.precos_tabela p join public.produtos pr on pr.id = p.produto_id where pr.codigo = 'VOL-60');
SQL
echo "OK: recarga idempotente; nada duplicado, sobrescrito, reativado ou apagado."
