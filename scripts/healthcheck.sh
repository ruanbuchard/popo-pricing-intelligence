#!/usr/bin/env bash
# Confere a aplicacao publicada depois do deploy (AUD-01 e AUD-03):
#   1. /api/ready responde 200 (configuracao valida e Supabase acessivel);
#   2. o ambiente informado pela aplicacao e o esperado;
#   3. a aplicacao aponta para o mesmo projeto Supabase que recebeu as migrations;
#   4. (REV-05) a versao publicada e a esperada, e o banco financeiro respondeu.
# Tenta por ate 5 minutos, o mesmo limite do healthcheck da Railway.
# Uso: healthcheck.sh <url-base> <ambiente-esperado> <projeto-supabase-esperado> [versao-esperada]
set -euo pipefail
base="${1:?informe a URL base da aplicacao}"
ambiente="${2:?informe o ambiente esperado}"
projeto="${3:?informe o projeto Supabase esperado}"
versao="${4:-}"
for tentativa in $(seq 1 30); do
  status="$(curl -s -o /tmp/ready.json -w '%{http_code}' "$base/api/ready" || true)"
  if [ "$status" = "200" ]; then
    echo "Prontidao OK na tentativa $tentativa:"; cat /tmp/ready.json; echo
    recebido_amb="$(jq -r '.ambiente' /tmp/ready.json)"
    recebido_proj="$(jq -r '.supabaseProjeto' /tmp/ready.json)"
    if [ "$recebido_amb" != "$ambiente" ]; then
      echo "Ambiente errado: esperado $ambiente, recebido $recebido_amb." >&2; exit 1
    fi
    if [ "$recebido_proj" != "$projeto" ]; then
      echo "A aplicacao aponta para o projeto Supabase $recebido_proj, mas as migrations foram aplicadas em $projeto." >&2
      exit 1
    fi
    recebido_banco="$(jq -r '.dependencias.banco // "ausente"' /tmp/ready.json)"
    if [ "$recebido_banco" != "ok" ]; then
      echo "O banco financeiro nao respondeu a verificacao de prontidao ($recebido_banco)." >&2; exit 1
    fi
    if [ -n "$versao" ]; then
      recebida_versao="$(jq -r '.versao' /tmp/ready.json)"
      if [ "$recebida_versao" != "$versao" ]; then
        # A Railway pode ainda estar servindo a versao anterior: tenta de novo.
        echo "Tentativa $tentativa: versao publicada $recebida_versao, esperada $versao. Nova tentativa em 10s."
        sleep 10; continue
      fi
    fi
    echo "Ambiente, projeto Supabase, banco e versao ${versao:-(nao informada)} conferem."
    exit 0
  fi
  echo "Tentativa $tentativa: HTTP $status. Nova tentativa em 10s."
  sleep 10
done
echo "A aplicacao nao ficou pronta em 5 minutos." >&2
[ -s /tmp/ready.json ] && cat /tmp/ready.json >&2
exit 1
