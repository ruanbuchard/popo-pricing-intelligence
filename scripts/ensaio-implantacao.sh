#!/usr/bin/env bash
# Fase 12.5: ensaio completo de implantação, SÓ no Supabase LOCAL (Docker).
#
# Simula a produção atual (v0.5.0) e repete, passo a passo, o procedimento de
# docs/RELEASE_GATE_V1.md:
#   1. banco na versão de produção (migrations até 20261214200000);
#   2. dados de operação fictícios digitados "em produção" (sem a carga de demonstração);
#   3. backup completo (pg_dump) e contagem de registros;
#   4. bloqueio de migrations sensíveis (o mesmo script do deploy de produção);
#   5. aplicação das migrations pendentes;
#   6. conferências: dados preservados, RLS ligado, novas tabelas, prontidão do banco;
#   7. restauração do backup num banco ISOLADO e comparação das contagens;
#   8. volta o banco local ao estado de desenvolvimento (opcional: --sem-voltar).
#
# Nunca toca em homologação ou produção: recusa qualquer banco fora de 127.0.0.1.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
CONTAINER="${POPO_CONTAINER_DB:-supabase_db_popo-pricing-intelligence}"
VERSAO_PRODUCAO="20261214200000"
SAIDA="${POPO_ENSAIO_SAIDA:-/tmp/ensaio-implantacao}"
mkdir -p "$SAIDA"
cd "$DIR"

psql_local() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
etapa() { printf '\n== %s ==\n' "$1"; }

contagens() {
  # Contagem exata de cada tabela de public (ordenada), no banco informado.
  psql "postgresql://postgres:postgres@127.0.0.1:54322/$1" -X -At -v ON_ERROR_STOP=1 -c "
    select string_agg(format('select %L as tabela, count(*) as n from public.%I', tablename, tablename), ' union all ' order by tablename)
    from pg_tables where schemaname = 'public'" | psql "postgresql://postgres:postgres@127.0.0.1:54322/$1" -X -At -F ' ' -v ON_ERROR_STOP=1
}

etapa "1. Banco local na versão de produção ($VERSAO_PRODUCAO)"
npx supabase db reset --local --version "$VERSAO_PRODUCAO" --no-seed > "$SAIDA/reset.log" 2>&1 || { cat "$SAIDA/reset.log"; exit 1; }
psql_local -At -c "select version from supabase_migrations.schema_migrations order by version" | tee "$SAIDA/migrations-antes.txt"

etapa "2. Operação fictícia digitada na versão de produção"
{
  echo "select set_config('popo.ambiente', 'local', false);"
  cat supabase/demo/usuarios_locais.sql
  cat <<'SQL'
insert into public.fornecedores (codigo, nome) values ('PROD-F1', 'Fornecedor operação simulada (fictício)');
insert into public.produtos (codigo, marca, modelo, categoria, capacidade_ah, fornecedor_id)
  select 'PROD-60', 'Simulada', '60Ah', 'automotiva', 60, id from public.fornecedores where codigo = 'PROD-F1';
insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel)
  select id, '2026-12-01', 351.2345, 'ficticia', 'Ensaio de implantação', '2026-12-01', 'Ensaio' from public.produtos where codigo = 'PROD-60';
insert into public.precos_tabela (produto_id, preco, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  select id, 549.90, '2026-12-01', 'ficticia', 'Ensaio de implantação', '2026-12-01', 'Ensaio' from public.produtos where codigo = 'PROD-60';
insert into public.despesas_fixas (categoria, valor_mensal, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Aluguel (simulado)', 12345.67, '2026-12-01', 'ficticia', 'Ensaio de implantação', '2026-12-01', 'Ensaio');
insert into public.tributos_venda (nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Tributo simulado', 0.0815, '2026-12-01', 'ficticia', 'Ensaio de implantação', '2026-12-01', 'Ensaio');
SQL
} | psql_local > /dev/null
psql_local -At -c "select codigo, custo_unitario::text from public.custos_aquisicao c join public.produtos p on p.id = c.produto_id" | tee "$SAIDA/valor-antes.txt"

etapa "3. Backup completo antes de qualquer mudança"
docker exec "$CONTAINER" pg_dump -U postgres -d postgres -Fc -f /tmp/backup-pre-v1.dump
docker cp "$CONTAINER:/tmp/backup-pre-v1.dump" "$SAIDA/backup-pre-v1.dump" > /dev/null
ls -l "$SAIDA/backup-pre-v1.dump" | awk '{print "backup:", $5, "bytes"}'
sha256sum "$SAIDA/backup-pre-v1.dump" | tee "$SAIDA/backup.sha256"
contagens postgres | tee "$SAIDA/contagens-antes.txt"

etapa "4. Migrations pendentes e bloqueio de mudanças sensíveis"
PENDENTES=$(ls supabase/migrations/*.sql | awk -F/ '{print $NF}' | awk -v v="$VERSAO_PRODUCAO" 'substr($0,1,14) > v')
echo "$PENDENTES" | tee "$SAIDA/pendentes.txt"
# Sem a confirmação digitada, o script do deploy de produção BLOQUEIA (código diferente de zero).
if bash scripts/check-destructive-migrations.sh $(echo "$PENDENTES" | sed 's#^#supabase/migrations/#') > "$SAIDA/bloqueio.txt" 2>&1; then
  echo "Nenhuma migration sinalizada."
else
  echo "Migrations sinalizadas (exigem a confirmação digitada do proprietário):"; cut -c1-140 "$SAIDA/bloqueio.txt"
fi

etapa "5. Aplicação das migrations pendentes"
npx supabase migration up --local 2>&1 | grep -v PostHog | tail -3
psql_local -At -c "select version from supabase_migrations.schema_migrations order by version" > "$SAIDA/migrations-depois.txt"
echo "Migrations aplicadas: $(wc -l < "$SAIDA/migrations-depois.txt")"

etapa "6. Conferências depois da atualização"
contagens postgres > "$SAIDA/contagens-depois.txt"
# Toda tabela que existia continua com o mesmo número de registros.
FALHAS=0
while read -r tabela n; do
  depois=$(awk -v t="$tabela" '$1==t {print $2}' "$SAIDA/contagens-depois.txt")
  if [ "$depois" != "$n" ]; then echo "DIVERGE: $tabela antes=$n depois=$depois"; FALHAS=$((FALHAS+1)); fi
done < "$SAIDA/contagens-antes.txt"
echo "Tabelas preexistentes conferidas: $(wc -l < "$SAIDA/contagens-antes.txt"), divergências: $FALHAS"
NOVAS=$(comm -13 <(cut -d' ' -f1 "$SAIDA/contagens-antes.txt") <(cut -d' ' -f1 "$SAIDA/contagens-depois.txt") | tr '\n' ' ')
echo "Tabelas novas: $NOVAS"
diff "$SAIDA/valor-antes.txt" <(psql_local -At -c "select codigo, custo_unitario::text from public.custos_aquisicao c join public.produtos p on p.id = c.produto_id") && echo "Valor de custo preservado ao centavo (4 casas)."
SEM_RLS=$(psql_local -At -c "select count(*) from pg_tables where schemaname = 'public' and not rowsecurity")
echo "Tabelas de public sem RLS: $SEM_RLS"
psql_local -At -c "select 'Custo efetivo do registro antigo (componentes vazios): ' || custo_unitario::text || ', valor_mercadoria=' || coalesce(valor_mercadoria::text, 'vazio') from public.custos_aquisicao"
PRONTIDAO=$(psql_local -At -c "set role anon; select public.verificar_prontidao_banco()::text;" | tail -1)
echo "Prontidão do banco (papel anon, como a aplicação): $PRONTIDAO"
[ "$FALHAS" = "0" ] && [ "$SEM_RLS" = "0" ] || { echo "ENSAIO REPROVADO" >&2; exit 1; }

etapa "7. Restauração do backup em banco ISOLADO"
psql_local -c "drop database if exists ensaio_restauracao" -c "create database ensaio_restauracao" > /dev/null
docker exec "$CONTAINER" pg_restore -U postgres -d ensaio_restauracao --no-owner /tmp/backup-pre-v1.dump > "$SAIDA/restauracao.log" 2>&1 || true
echo "Avisos do pg_restore (objetos internos do Supabase já existentes): $(grep -c 'error:' "$SAIDA/restauracao.log" || true)"
contagens ensaio_restauracao > "$SAIDA/contagens-restaurado.txt"
if diff -q "$SAIDA/contagens-antes.txt" "$SAIDA/contagens-restaurado.txt" > /dev/null; then
  echo "Restauração conferida: as $(wc -l < "$SAIDA/contagens-antes.txt") tabelas têm as mesmas contagens do backup."
else
  diff "$SAIDA/contagens-antes.txt" "$SAIDA/contagens-restaurado.txt" || true; echo "RESTAURAÇÃO DIVERGENTE" >&2; exit 1
fi
psql "postgresql://postgres:postgres@127.0.0.1:54322/ensaio_restauracao" -X -At -c "select 'Valor restaurado: ' || p.codigo || ' ' || c.custo_unitario::text from public.custos_aquisicao c join public.produtos p on p.id = c.produto_id"
psql_local -c "drop database ensaio_restauracao" > /dev/null

if [ "${1:-}" != "--sem-voltar" ]; then
  etapa "8. Banco local de volta ao desenvolvimento (todas as migrations + demonstração)"
  npx supabase db reset --local > /dev/null 2>&1
  bash scripts/carregar-demo-local.sh
fi
echo; echo "ENSAIO DE IMPLANTAÇÃO APROVADO (local, dados fictícios). Registros em $SAIDA"
