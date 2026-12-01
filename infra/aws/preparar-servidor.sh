#!/usr/bin/env bash
set -euo pipefail

if [[ "$EUID" -ne 0 ]]; then
  echo "Ejecuta este script con sudo desde la sesión de Systems Manager." >&2
  exit 1
fi

source /etc/os-release
if [[ "${ID:-}" != "amzn" || "${VERSION_ID:-}" != "2023" || "$(uname -m)" != "x86_64" ]]; then
  echo "Este instalador requiere Amazon Linux 2023 en x86_64." >&2
  exit 1
fi

dnf install -y docker
systemctl enable --now docker

if ! docker compose version >/dev/null 2>&1; then
  compose_version=v2.40.3
  compose_checksum=dba9d98e1ba5bfe11d88c99b9bd32fc4a0624a30fafe68eea34d61a3e42fd372
  work_dir=$(mktemp -d)
  trap 'rm -rf "$work_dir"' EXIT

  curl --fail --show-error --silent --location \
    --proto '=https' --retry 3 --connect-timeout 10 --max-time 180 \
    "https://github.com/docker/compose/releases/download/${compose_version}/docker-compose-linux-x86_64" \
    -o "$work_dir/docker-compose"
  printf '%s  %s\n' "$compose_checksum" "$work_dir/docker-compose" | sha256sum --check --status
  install -D -m 0755 "$work_dir/docker-compose" /usr/local/lib/docker/cli-plugins/docker-compose
fi

docker version --format '{{.Server.Version}}'
docker compose version
