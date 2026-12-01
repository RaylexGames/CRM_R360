#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Define DATABASE_URL hacia una base local ya migrada}"
api_port="${R360_SMOKE_API_PORT:-3401}"
web_port="${R360_SMOKE_WEB_PORT:-3400}"
api_container=""
web_container=""

cleanup() {
  for container in "$web_container" "$api_container"; do
    if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null; fi
  done
}
trap cleanup EXIT

# En Linux, la red host reproduce localhost entre los contenedores de una tarea Fargate.
api_container=$(docker run -d --network host -e DATABASE_URL -e API_PORT="$api_port" r360-api:validation)
web_container=$(docker run -d --network host -e PORT="$web_port" \
  -e API_BASE_URL="http://127.0.0.1:$api_port" -e R360_CAPTURE_REVIEW=true r360-web:validation)

health=$(curl --noproxy '*' --retry 15 --retry-connrefused --max-time 10 -fsS "http://127.0.0.1:$api_port/api/v1/health")
[[ "$health" == '{"status":"ok"}' ]]
page=$(curl --noproxy '*' --retry 15 --retry-connrefused --max-time 10 -fsS "http://127.0.0.1:$web_port/")
[[ "$page" == *"API conectada"* ]]
capture=$(curl --noproxy '*' --max-time 10 -fsS "http://127.0.0.1:$web_port/gestoria")
[[ "$capture" == *"Captura de Gestoría Vehicular"* ]]
manifest=$(curl --noproxy '*' --max-time 10 -fsS "http://127.0.0.1:$web_port/manifest.webmanifest")
[[ "$manifest" == *'"display":"standalone"'* ]]
curl --noproxy '*' --max-time 10 -fsS -o /dev/null "http://127.0.0.1:$web_port/icons/r360-512.png"
