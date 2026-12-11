#!/usr/bin/env bash
# Confere se a aplicacao publicada responde 200 em /api/health.
# Tenta por ate 5 minutos, o mesmo limite padrao do healthcheck da Railway.
set -euo pipefail
url="${1:?informe a URL do /api/health}"
for tentativa in $(seq 1 30); do
  status="$(curl -s -o /tmp/health.json -w '%{http_code}' "$url" || true)"
  if [ "$status" = "200" ]; then
    echo "Saude OK na tentativa $tentativa:"; cat /tmp/health.json; echo
    exit 0
  fi
  echo "Tentativa $tentativa: HTTP $status. Nova tentativa em 10s."
  sleep 10
done
echo "A aplicacao nao respondeu 200 em 5 minutos." >&2
exit 1
