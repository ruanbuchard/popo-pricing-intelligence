#!/usr/bin/env sh
# AUD-01: garante que nenhum segredo foi embutido no codigo enviado ao navegador
# (.next/static) nem no servidor gerado (.next/standalone, .next/server).
# Procura formatos de chave secreta do Supabase e da OpenAI. Rode depois do build.
set -eu
alvos=""
for d in .next/static .next/server .next/standalone; do [ -d "$d" ] && alvos="$alvos $d"; done
[ -n "$alvos" ] || { echo "Rode o build antes (.next nao encontrado)." >&2; exit 1; }
# shellcheck disable=SC2086
if grep -rEl --exclude-dir=node_modules --exclude='*.nft.json' 'sb_secret_[A-Za-z0-9_-]{8,}|(^|[^A-Za-z0-9-])sk-(proj-)?[A-Za-z0-9_-]{20,}' $alvos; then
  echo "Possivel segredo encontrado nos arquivos acima. Build interrompido." >&2
  exit 1
fi
echo "Nenhum segredo encontrado no codigo gerado."
