#!/usr/bin/env bash
# Carrega os dados ficticios de demonstracao no banco LOCAL (supabase start).
# Uso: scripts/carregar-demo-local.sh [url-do-banco]
# Recusa qualquer banco que nao esteja em 127.0.0.1/localhost.
set -euo pipefail
DB_URL="${1:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB_URL" in
  *@127.0.0.1:*|*@localhost:*) ;;
  *) echo "Recusado: este script so roda no banco local." >&2; exit 1 ;;
esac
DIR="$(cd "$(dirname "$0")/.." && pwd)"
{
  echo "select set_config('popo.ambiente', 'local', false);"
  cat "$DIR/supabase/demo/usuarios_locais.sql"
  cat "$DIR/supabase/demo/dados_ficticios.sql"
} | psql "$DB_URL" -q -v ON_ERROR_STOP=1 > /dev/null
echo "Demonstracao local carregada (idempotente)."
