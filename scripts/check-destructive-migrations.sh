#!/usr/bin/env bash
# Analisa migrations em busca de comandos destrutivos ou que exigem revisao (AUD-10).
#
# Uso:
#   check-destructive-migrations.sh [--relatorio] [--confirmados "a.sql,b.sql"] [arquivo.sql ...]
# Sem arquivos, analisa todas as migrations. Com --relatorio, so lista e sai com 0.
# Sem --relatorio, sai com 1 se houver migration destrutiva que nao esteja em
# --confirmados. A confirmacao vem do proprietario, digitada ao disparar o
# deploy de producao manualmente; um comentario dentro do arquivo NAO autoriza nada.
#
# Limitacoes conhecidas (por isso o deploy de producao ainda exige aprovacao humana):
#   - E uma analise por expressoes regulares, nao um parser de SQL.
#   - SQL dinamico (EXECUTE, blocos DO) e apenas sinalizado para revisao manual.
#   - Nao enxerga efeitos indiretos, como ON DELETE CASCADE ja existente ou gatilhos.
#   - Comentarios sao removidos antes da analise; textos entre aspas nao.
set -euo pipefail

relatorio=0
confirmados=""
arquivos=()
while [ $# -gt 0 ]; do
  case "$1" in
    --relatorio) relatorio=1 ;;
    --confirmados) confirmados="${2:-}"; shift ;;
    *) arquivos+=("$1") ;;
  esac
  shift
done
if [ ${#arquivos[@]} -eq 0 ]; then
  shopt -s nullglob
  arquivos=(supabase/migrations/*.sql)
fi

# Categoria|expressao (sem diferenciar maiusculas; espacos ja normalizados).
regras=(
  "destrutivo|\\bdrop (table|column|schema|type|view|materialized view|sequence|extension|domain)\\b"
  "destrutivo|(?<!before )(?<!after )(?<!or )\\btruncate\\b(?! on\\b)(?!,)"
  "destrutivo|\\bdelete from\\b"
  "destrutivo|\\balter table [^;]* drop (column|constraint)\\b"
  "destrutivo|\\balter (table|type|schema|view|column)[^;]* rename\\b"
  "destrutivo|\\balter column [^;]*\\btype\\b"
  "destrutivo|\\bupdate [a-z0-9_.\"]+ set\\b"
  "seguranca|\\bdrop policy\\b"
  "seguranca|\\bdisable row level security\\b"
  "seguranca|\\bgrant [^;]* to (anon|public)\\b"
  "revisao_manual|(?<!grant )(?<!revoke )(?<!, )\\bexecute\\b(?! (function|procedure|on)\\b)"
  "revisao_manual|\\bdo \\$"
)

bloqueia=0
encontrou=0
for arquivo in "${arquivos[@]}"; do
  [ -f "$arquivo" ] || { echo "Arquivo nao encontrado: $arquivo" >&2; exit 2; }
  nome="$(basename "$arquivo")"
  # Remove comentarios (/* */ e --) e normaliza espacos e maiusculas.
  sql="$(perl -0777 -pe 's{/\*.*?\*/}{ }gs; s{--[^\n]*}{}g; s{\s+}{ }g; $_ = lc' "$arquivo")"
  for regra in "${regras[@]}"; do
    categoria="${regra%%|*}"
    padrao="${regra#*|}"
    trechos="$(printf '%s' "$sql" | grep -oP "$padrao[^;]{0,60}" || true)"
    [ -n "$trechos" ] || continue
    encontrou=1
    while IFS= read -r trecho; do
      echo "$nome: [$categoria] $trecho"
    done <<< "$trechos"
    if [[ ",$confirmados," != *",$nome,"* ]]; then
      bloqueia=1
    fi
  done
done

if [ "$encontrou" -eq 0 ]; then
  echo "Nenhum comando destrutivo, de seguranca ou dinamico encontrado."
  exit 0
fi
if [ "$relatorio" -eq 1 ]; then
  exit 0
fi
if [ "$bloqueia" -eq 1 ]; then
  echo "Ha migrations que exigem confirmacao explicita do proprietario." >&2
  echo "Dispare o deploy de producao manualmente informando os nomes dos arquivos." >&2
  exit 1
fi
echo "Migrations sinalizadas foram confirmadas pelo proprietario."
