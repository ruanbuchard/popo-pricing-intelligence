#!/usr/bin/env bash
# Impede que migrations destrutivas cheguem a producao sem autorizacao explicita.
# Uma migration destrutiva so passa se tiver, numa linha propria, o comentario:
#   -- autorizado-destrutivo: <nome de quem autorizou> <data>
set -euo pipefail
padrao='\b(drop[[:space:]]+(table|column|schema|type|function)|truncate|delete[[:space:]]+from|alter[[:space:]]+table[^;]*[[:space:]]drop[[:space:]])'
falhou=0
for arquivo in supabase/migrations/*.sql; do
  [ -e "$arquivo" ] || continue
  if grep -Eiq "$padrao" "$arquivo" && ! grep -Eq '^-- autorizado-destrutivo: .+' "$arquivo"; then
    echo "Migration destrutiva sem autorizacao: $arquivo" >&2
    falhou=1
  fi
done
if [ "$falhou" -ne 0 ]; then
  echo "Adicione '-- autorizado-destrutivo: <nome> <data>' apos aprovacao explicita." >&2
  exit 1
fi
echo "Nenhuma migration destrutiva sem autorizacao."
