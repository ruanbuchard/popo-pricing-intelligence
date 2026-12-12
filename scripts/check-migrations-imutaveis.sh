#!/usr/bin/env bash
# Migrations ja versionadas nao podem ser alteradas, renomeadas nem apagadas (AUD-10).
# Correcoes entram como uma migration nova. Uso: check-migrations-imutaveis.sh <ref-base>
set -euo pipefail
base="${1:?informe a referencia base, por exemplo origin/develop}"
alteradas="$(git diff --name-status "$base"...HEAD -- supabase/migrations | grep -v '^A' || true)"
if [ -n "$alteradas" ]; then
  echo "Migrations existentes foram alteradas, renomeadas ou apagadas:" >&2
  echo "$alteradas" >&2
  echo "Crie uma migration nova em vez de mudar uma ja aplicada." >&2
  exit 1
fi
echo "Nenhuma migration existente foi alterada."
