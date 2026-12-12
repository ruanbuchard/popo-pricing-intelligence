#!/usr/bin/env bash
# Testes do script de deteccao de migrations destrutivas (AUD-10).
set -euo pipefail
cd "$(dirname "$0")/../.."
s=scripts/check-destructive-migrations.sh
d=scripts/testes/migrations
falhas=0
espera() { local desc="$1" esperado="$2"; shift 2; set +e; "$@" >/dev/null 2>&1; local r=$?; set -e
  if [ "$r" -eq "$esperado" ]; then echo "ok - $desc"; else echo "FALHOU - $desc (saida $r, esperado $esperado)"; falhas=1; fi; }
espera "migration segura passa (comentarios e gatilhos nao contam)" 0 bash $s $d/20990101000001_segura.sql
espera "migration destrutiva sem confirmacao e bloqueada" 1 bash $s $d/20990101000000_destrutiva.sql
espera "comentario autorizado-destrutivo nao autoriza" 1 bash $s $d/20990101000000_destrutiva.sql
espera "confirmacao explicita do proprietario libera" 0 bash $s --confirmados "20990101000000_destrutiva.sql" $d/20990101000000_destrutiva.sql
espera "confirmacao de outro arquivo nao libera" 1 bash $s --confirmados "outro.sql" $d/20990101000000_destrutiva.sql
espera "modo relatorio nunca bloqueia" 0 bash $s --relatorio $d/20990101000000_destrutiva.sql
n=$(bash $s --relatorio $d/20990101000000_destrutiva.sql | grep -c '\[destrutivo\]')
if [ "$n" -ge 6 ]; then echo "ok - encontra drop, delete, update, rename e alter type ($n achados)"; else echo "FALHOU - achados: $n"; falhas=1; fi
exit $falhas
