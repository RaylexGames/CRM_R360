#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

r360_mode=${1:-desplegar}
r360_subject=${2:-}
case "$r360_mode" in
  desplegar) [[ $# -le 1 ]] || exit 2 ;;
  acceso|alta-cliente|operacion)
    if [[ $# -ne 2 || ! "$r360_subject" =~ ^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$ ]]; then
      echo 'Indica el sub de Cognito de la cuenta de prueba.' >&2
      exit 2
    fi
    ;;
  *) echo 'Uso: desplegar-validacion.sh [desplegar | acceso SUB | alta-cliente SUB | operacion SUB]' >&2; exit 2 ;;
esac

r360_domain=validacion.r360legal.mx
r360_default_sha=893f13328ef233d9038e14e60c06788e67daaf75
r360_default_archive_sha=466809eb574ebf6802aeb72a17fbc9a2e99c77ca55d6052326fe7b1b4def63b2
r360_sha=${R360_RELEASE_SHA:-$r360_default_sha}
r360_archive_sha=${R360_RELEASE_ARCHIVE_SHA:-$r360_default_archive_sha}
if [[ ! "$r360_sha" =~ ^[a-f0-9]{40}$ || ! "$r360_archive_sha" =~ ^[a-f0-9]{64}$ ||
      ( "$r360_sha" != "$r360_default_sha" && -z "${R360_RELEASE_ARCHIVE_SHA:-}" ) ]]; then
  echo 'Indica la revisión completa y la huella SHA-256 de su archivo de lanzamiento.' >&2
  exit 2
fi
r360_pg=postgres:17-alpine
r360_state=/var/lib/r360/despliegues

for r360_cmd in docker curl python3 tar sha256sum flock; do
  command -v "$r360_cmd" >/dev/null
done
install -d -m 0700 "$r360_state"
exec 9>"$r360_state/panel.lock"
flock -n 9 || { echo 'Ya hay un despliegue de R360 en curso.' >&2; exit 1; }

r360_tmp=$(mktemp -d "$r360_state/.panel.XXXXXX")
r360_release=$(mktemp -d "$r360_state/${r360_sha:0:7}.XXXXXX")
r360_tag=${r360_sha:0:7}
r360_probe=
r360_new_env=
r360_switched=0
r360_env_changed=0
r360_stage='identificar el proyecto de validación'

r360_fail() {
  printf 'No se pudo %s. %s\n' "$r360_stage" "$1" >&2
  exit 1
}

r360_cleanup() {
  r360_exit=$?
  trap - EXIT
  if (( r360_exit != 0 && r360_switched == 1 )); then
    printf '%s\n' 'La comprobación falló. Restaurando las imágenes anteriores.' >&2
    if (( r360_env_changed == 1 )); then
      cp -p -- "$r360_release/env.anterior" "$r360_new_env" && mv -f -- "$r360_new_env" "$r360_env" ||
        echo 'Revisa la restauración del archivo de configuración.' >&2
    fi
    export R360_API_IMAGE="$r360_previous_api" R360_WEB_IMAGE="$r360_previous_web"
    unset R360_MIGRATE_IMAGE
    if ! "${r360_compose[@]}" up -d --no-deps --pull never --wait --wait-timeout 120 api web; then
      echo 'La restauración de contenedores requiere revisión en Session Manager.' >&2
    fi
  fi
  if [[ -n "$r360_probe" ]]; then docker rm -fv "$r360_probe" >/dev/null 2>&1 || true; fi
  if [[ -n "$r360_new_env" ]]; then rm -f -- "$r360_new_env"; fi
  rm -rf -- "$r360_tmp"
  if (( r360_exit != 0 )); then
    printf 'Despliegue interrumpido. Registro privado en %s\n' "$r360_release" >&2
  fi
  exit "$r360_exit"
}
trap r360_cleanup EXIT
trap 'r360_code=$?; printf "Falló la etapa de %s en la línea %s, salida %s.\n" "$r360_stage" "$LINENO" "$r360_code" >&2' ERR
trap 'exit 130' INT
trap 'exit 143' TERM

mapfile -t r360_ids < <(docker ps -q --filter label=com.docker.compose.service=web)
if (( ${#r360_ids[@]} == 0 )); then echo 'No se encontró el contenedor web en ejecución.' >&2; exit 1; fi
docker inspect "${r360_ids[@]}" | python3 -c '
import json, sys
domain = sys.argv[1]
matches = []
for item in json.load(sys.stdin):
    info = item["Config"]
    if "R360_WEB_ORIGIN=https://" + domain in info.get("Env", []):
        matches.append(info["Labels"])
if len(matches) != 1:
    sys.exit("Se esperaba un solo proyecto activo para " + domain)
labels = matches[0]
print(labels.get("com.docker.compose.project", ""))
print(labels.get("com.docker.compose.project.working_dir", ""))
print(labels.get("com.docker.compose.project.config_files", ""))
print(labels.get("com.docker.compose.project.environment_file", ""))
' "$r360_domain" >"$r360_tmp/proyecto"
mapfile -t r360_meta <"$r360_tmp/proyecto"
r360_project=${r360_meta[0]}
r360_dir=${r360_meta[1]}
r360_env=${r360_meta[3]}
[[ -n "$r360_project" ]] || r360_fail 'El contenedor carece de etiquetas del proyecto Compose.'
[[ -d "$r360_dir" ]] || r360_fail "El directorio registrado por Compose ya no existe ($r360_dir)."
r360_stage='descargar el código de la versión de validación'
printf 'Descargando la versión %s.\n' "$r360_tag"
curl --proto '=https' --proto-redir '=https' --fail --silent --show-error --location --retry 3 --max-time 120 \
  "https://codeload.github.com/RaylexGames/CRM_R360/tar.gz/$r360_sha" -o "$r360_tmp/fuente.tar.gz"
printf '%s  %s\n' "$r360_archive_sha" "$r360_tmp/fuente.tar.gz" | sha256sum --check
mkdir "$r360_tmp/source"
(umask 022; tar --no-same-owner --no-same-permissions -xzf "$r360_tmp/fuente.tar.gz" --strip-components=1 -C "$r360_tmp/source")

r360_stage='localizar la configuración activa'
r360_registered_env=$r360_env
r360_compose_base=(docker compose --project-name "$r360_project" --project-directory "$r360_dir")
# Las etiquetas de Docker pueden apuntar a un archivo temporal que ya se movió.
r360_stable_compose=${r360_meta[2]}
if [[ "$r360_stable_compose" != /* || "$r360_stable_compose" == *,* || ! -f "$r360_stable_compose" ]]; then
  r360_stable_compose="$r360_dir/compose.yaml"
fi
if [[ -f "$r360_stable_compose" ]]; then
  r360_compose_base+=(-f "$r360_stable_compose")
else
  r360_stable_compose="$r360_dir/compose.r360-validacion.yaml"
  r360_vendored_compose="$r360_tmp/source/infra/servidor/compose.yaml"
  if [[ -e "$r360_stable_compose" ]]; then
    cmp -s -- "$r360_stable_compose" "$r360_vendored_compose" ||
      r360_fail "El archivo existente no coincide con la configuración de validación ($r360_stable_compose)."
  fi
  r360_compose_base+=(-f "$r360_vendored_compose")
fi
unset R360_API_IMAGE R360_WEB_IMAGE R360_MIGRATE_IMAGE

mapfile -t r360_active_ids < <(docker ps -q --filter "label=com.docker.compose.project=$r360_project")
(( ${#r360_active_ids[@]} > 0 )) || r360_fail 'El proyecto ya no tiene servicios activos.'
docker inspect "${r360_active_ids[@]}" >"$r360_tmp/activos.json"

r360_env=
r360_env_candidates=(/etc/r360/validacion.env "$r360_dir/.env" /etc/r360/.env)
if [[ -n "$r360_registered_env" && "$r360_registered_env" != *,* ]]; then
  if [[ "$r360_registered_env" != /* ]]; then r360_registered_env="$r360_dir/$r360_registered_env"; fi
  r360_env_candidates+=("$r360_registered_env")
fi
shopt -s nullglob
r360_env_candidates+=(/etc/r360/.validacion.* /etc/r360/*validacion*.env)
shopt -u nullglob

for r360_candidate in "${r360_env_candidates[@]}"; do
  [[ -f "$r360_candidate" ]] || continue
  r360_candidate=$(readlink -f -- "$r360_candidate")
  if ! "${r360_compose_base[@]}" --env-file "$r360_candidate" --profile migration config --format json \
      >"$r360_tmp/compose.json" 2>"$r360_tmp/compose.error"; then
    printf 'Compose no pudo validar %s.\n' "$r360_candidate" >&2
    continue
  fi
  if python3 - "$r360_tmp/compose.json" "$r360_tmp/activos.json" "$r360_domain" <<'R360_MATCH'
import json
import sys
from pathlib import Path

compose_path, active_path, domain = sys.argv[1:]
configured = json.loads(Path(compose_path).read_text())["services"]
active = {}
for item in json.loads(Path(active_path).read_text()):
    config = item["Config"]
    name = config.get("Labels", {}).get("com.docker.compose.service")
    if name not in ("proxy", "web", "api"):
        continue
    if name in active:
        sys.exit("Se esperaba un contenedor activo por servicio.")
    active[name] = dict(entry.split("=", 1) for entry in config.get("Env", []) if "=" in entry)

if active.get("web", {}).get("R360_WEB_ORIGIN") != f"https://{domain}":
    sys.exit("La web en ejecución no pertenece al dominio de validación.")
if active.get("proxy", {}).get("R360_HOSTNAME") != domain:
    sys.exit("Caddy en ejecución no pertenece al dominio de validación.")
for name in ("web", "api", "proxy"):
    if name not in active or name not in configured:
        sys.exit(f"Falta el servicio {name} en el proyecto de validación.")
    expected = configured[name]["environment"]
    for key, value in expected.items():
        if active[name].get(key) != str(value):
            sys.exit(f"La configuración no coincide con {name} en la variable {key}.")
R360_MATCH
  then
    r360_env=$r360_candidate
    break
  fi
done
[[ -n "$r360_env" ]] || r360_fail 'No encontré un archivo de entorno que coincida con los contenedores activos.'

if [[ "${r360_compose_base[-1]}" != "$r360_stable_compose" ]]; then
  if [[ ! -e "$r360_stable_compose" ]]; then
    install -m 0644 -- "$r360_vendored_compose" "$r360_stable_compose"
  fi
  r360_compose_base[-1]=$r360_stable_compose
fi
r360_compose=("${r360_compose_base[@]}" --env-file "$r360_env")
printf 'Configuración de validación verificada. Compose %s y entorno %s.\n' "$r360_stable_compose" "$r360_env"

r360_stage='validar la conexión a RDS'
python3 - "$r360_domain" "$r360_tmp/compose.json" "$r360_tmp/postgres.env" "$r360_tmp/postgres-ca" <<'R360_DB_ENV'
import json
import pathlib
import sys
from urllib.parse import urlsplit, unquote

hostname, cfg_path, env_path, ca_path = sys.argv[1:]
services = json.loads(pathlib.Path(cfg_path).read_text())["services"]
assert services["proxy"]["environment"]["R360_HOSTNAME"] == hostname, "Caddy no corresponde a validación"
assert services["web"]["environment"]["R360_WEB_ORIGIN"] == f"https://{hostname}", "Web no corresponde a validación"
config = services["migrate"]
database = urlsplit(config["environment"]["DATABASE_URL"])
app_database = urlsplit(services["api"]["environment"]["DATABASE_URL"])
assert (database.hostname, database.port or 5432, unquote(database.path)) == (
    app_database.hostname, app_database.port or 5432, unquote(app_database.path)
), "Las conexiones de migración y operación deben apuntar a la misma base"
assert database.hostname and database.hostname.endswith(".mx-central-1.rds.amazonaws.com"), "Se esperaba RDS en México Central"
assert unquote(database.username or "") == "r360_migrate", "Se esperaba el rol r360_migrate"
assert unquote(app_database.username or "") == "r360_api", "Se esperaba el rol r360_api"
assert database.password and database.path == "/r360", "Falta la conexión de la base r360"
ca = next(v["source"] for v in config["volumes"] if v["target"] == "/run/r360/postgres-ca.pem")
assert pathlib.Path(ca).is_file(), "Falta el certificado CA de RDS"
values = {
    "PGHOST": database.hostname,
    "PGPORT": str(database.port or 5432),
    "PGUSER": unquote(database.username),
    "PGPASSWORD": unquote(database.password),
    "PGDATABASE": unquote(database.path[1:]),
    "PGSSLMODE": "verify-full",
    "PGSSLROOTCERT": "/run/r360/postgres-ca.pem",
    "PGCONNECT_TIMEOUT": "10",
}
assert all(not any(c in value for c in "\r\n\0") for value in values.values()), "Conexión incompatible con --env-file"
pathlib.Path(env_path).write_text("".join(f"{key}={value}\n" for key, value in values.items()))
pathlib.Path(ca_path).write_text(ca)
R360_DB_ENV
r360_ca=$(<"$r360_tmp/postgres-ca")
r360_pg_connection=(--env-file "$r360_tmp/postgres.env"
  --mount "type=bind,source=$r360_ca,target=/run/r360/postgres-ca.pem,readonly")

if [[ "$r360_mode" != desplegar ]]; then
  python3 - "$r360_tmp/compose.json" <<'R360_ACCOUNT' >"$r360_tmp/cuenta"
import json
import sys
from pathlib import Path

web = json.loads(Path(sys.argv[1]).read_text())["services"]["web"]["environment"]
print(web["R360_GESTORIA_TENANT_ID"])
print(web["R360_OIDC_ISSUER"])
R360_ACCOUNT
  mapfile -t r360_access <"$r360_tmp/cuenta"
  r360_psql=(docker run --rm -i "${r360_pg_connection[@]}" "$r360_pg" psql -XqAt -v ON_ERROR_STOP=1
    -v "cuenta=${r360_access[0]}" -v "emisor=${r360_access[1]}" -v "sujeto=$r360_subject")
fi

if [[ "$r360_mode" == alta-cliente ]]; then
  r360_stage='dar de alta al cliente de prueba'
  "${r360_psql[@]}" >"$r360_release/alta-cliente.log" 2>&1 <<'R360_CLIENTE'
WITH requested(permissions) AS (
  VALUES (ARRAY[
    'VEHICLE_CAPTURE_CREATE', 'VEHICLE_CAPTURE_READ', 'VEHICLE_CAPTURE_EDIT',
    'VEHICLE_CAPTURE_REVIEW', 'VEHICLE_CAPTURE_CLOSE',
    'AUTOMOTIVE_ASSISTANCE_READ', 'AUTOMOTIVE_ASSISTANCE_CREATE', 'AUTOMOTIVE_ASSISTANCE_OPERATE'
  ]::public."TenantPermission"[])
),
created AS (
  INSERT INTO public.tenant_memberships (tenant_id, issuer, subject, active, permissions)
  SELECT :'cuenta'::uuid, :'emisor', :'sujeto', true, permissions FROM requested
  ON CONFLICT (tenant_id, issuer, subject) DO NOTHING
  RETURNING 1
)
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM created) THEN 'created'
  WHEN EXISTS (
    SELECT 1 FROM public.tenant_memberships AS membership CROSS JOIN requested
    WHERE membership.tenant_id = :'cuenta'::uuid
      AND membership.issuer = :'emisor'
      AND membership.subject = :'sujeto'
      AND membership.active
      AND membership.permissions @> requested.permissions
  ) THEN 'already_active'
  ELSE 'conflict'
END;
R360_CLIENTE
  case "$(<"$r360_release/alta-cliente.log")" in
    created|already_active)
      printf 'CLIENTE DE PRUEBA HABILITADO\nhttps://%s/\n' "$r360_domain"
      exit 0
      ;;
    *) r360_fail 'Este sub ya tiene una membresía con otra configuración. Usa el sub del usuario recién creado.' ;;
  esac
fi

if [[ "$r360_mode" == acceso || "$r360_mode" == operacion ]]; then
  r360_stage='habilitar la operación para la membresía de prueba'
  for r360_service in api web; do
    r360_running=$("${r360_compose[@]}" ps -q "$r360_service")
    r360_running_sha=$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$r360_running")
    [[ "$r360_running_sha" == "$r360_sha" ]] ||
      r360_fail 'Primero publica esta versión en validación.'
  done
  "${r360_psql[@]}" -v "modo=$r360_mode" >"$r360_release/acceso.log" 2>&1 <<'R360_CABINA'
WITH granted(permission) AS (
  SELECT permission::public."TenantPermission"
  FROM (VALUES
    ('AUTOMOTIVE_ASSISTANCE_READ', false), ('AUTOMOTIVE_ASSISTANCE_CREATE', false), ('AUTOMOTIVE_ASSISTANCE_OPERATE', false),
    ('AUTOMOTIVE_ASSISTANCE_COORDINATE', true), ('AUTOMOTIVE_ASSISTANCE_APPROVE', true),
    ('MEDIATION_READ', true), ('MEDIATION_CREATE', true), ('MEDIATION_OPERATE', true),
    ('VEHICLE_CAPTURE_READ', true), ('VEHICLE_CAPTURE_CREATE', true), ('VEHICLE_CAPTURE_EDIT', true),
    ('VEHICLE_CAPTURE_REVIEW', true), ('VEHICLE_CAPTURE_CLOSE', true)
  ) AS requested(permission, full_workflow)
  WHERE NOT full_workflow OR :'modo' = 'operacion'
),
enabled AS (
  UPDATE public.tenant_memberships AS membership
  SET permissions = COALESCE(membership.permissions, ARRAY[]::public."TenantPermission"[]) || ARRAY(
    SELECT permission FROM granted
    WHERE NOT (permission = ANY(COALESCE(membership.permissions, ARRAY[]::public."TenantPermission"[])))
  )
  WHERE membership.tenant_id = :'cuenta'::uuid
    AND membership.issuer = :'emisor'
    AND membership.subject = :'sujeto'
    AND membership.active
  RETURNING 1
)
SELECT count(*) FROM enabled;
R360_CABINA
  [[ "$(<"$r360_release/acceso.log")" == 1 ]] ||
    r360_fail 'El sub no corresponde a una membresía activa de esta cuenta de validación.'
  if [[ "$r360_mode" == operacion ]]; then
    printf 'OPERACIÓN DE LOS TRES MÓDULOS HABILITADA\nhttps://%s/\n' "$r360_domain"
  else
    printf 'CABINA HABILITADA\nhttps://%s/asistencia\n' "$r360_domain"
  fi
  exit 0
fi

r360_stage='guardar las imágenes anteriores'
r360_api_container=$("${r360_compose[@]}" ps -q api)
r360_web_container=$("${r360_compose[@]}" ps -q web)
[[ -n "$r360_api_container" && -n "$r360_web_container" ]] || r360_fail 'La API o la web no está en ejecución en el proyecto detectado.'
r360_api_id=$(docker inspect --format '{{.Image}}' "$r360_api_container")
r360_web_id=$(docker inspect --format '{{.Image}}' "$r360_web_container")
r360_previous_api="r360-api:rollback-${r360_release##*/}"
r360_previous_web="r360-web:rollback-${r360_release##*/}"
docker image tag "$r360_api_id" "$r360_previous_api"
docker image tag "$r360_web_id" "$r360_previous_web"
printf 'API %s %s\nWeb %s %s\n' "$r360_api_id" "$r360_previous_api" "$r360_web_id" "$r360_previous_web" >"$r360_release/version-anterior"
cp -p -- "$r360_env" "$r360_release/env.anterior"
chmod 600 "$r360_release/env.anterior"

r360_stage='compilar las imágenes'
echo 'Compilando las imágenes de API, web y migración.'
for r360_target in migrate api web; do
  docker build --target "$r360_target" --tag "r360-$r360_target:$r360_tag" \
    --label "org.opencontainers.image.revision=$r360_sha" \
    -f "$r360_tmp/source/infra/Dockerfile" "$r360_tmp/source"
done

r360_stage='respaldar RDS y comprobar la restauración'
echo 'Respaldando RDS y probando la restauración en PostgreSQL aislado.'
docker run --rm "${r360_pg_connection[@]}" "$r360_pg" pg_dump --format=custom --no-owner --no-acl \
  >"$r360_release/validacion.dump" 2>"$r360_release/respaldo.log"
test -s "$r360_release/validacion.dump"
r360_probe=$(docker run -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust \
  --mount "type=bind,source=$r360_release/validacion.dump,target=/backup.dump,readonly" "$r360_pg" postgres -c listen_addresses=)
for r360_attempt in {1..40}; do
  if docker exec "$r360_probe" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -q -U postgres -d postgres'; then break; fi
  if (( r360_attempt == 40 )); then echo 'No arrancó la base aislada de prueba.' >&2; exit 1; fi
  sleep 1
done
docker exec "$r360_probe" pg_restore --exit-on-error --no-owner --no-privileges -U postgres -d postgres /backup.dump \
  >"$r360_release/restauracion.log" 2>&1
docker exec "$r360_probe" psql -XqAt -U postgres -d postgres -c 'SELECT count(*) FROM public.vehicle_management_captures' \
  >"$r360_release/expedientes-en-respaldo"
docker rm -fv "$r360_probe" >/dev/null
r360_probe=

r360_stage='preparar las referencias de las imágenes nuevas'
export R360_API_IMAGE="r360-api:$r360_tag" R360_WEB_IMAGE="r360-web:$r360_tag" R360_MIGRATE_IMAGE="r360-migrate:$r360_tag"
"${r360_compose[@]}" --profile migration config --quiet
r360_new_env=$(mktemp -- "${r360_env}.panel.XXXXXX")
cp -p -- "$r360_env" "$r360_new_env"
python3 - "$r360_new_env" <<'R360_IMAGES'
import os
import pathlib
import re
import sys

path = pathlib.Path(sys.argv[1])
names = ("R360_API_IMAGE", "R360_WEB_IMAGE", "R360_MIGRATE_IMAGE")
text = path.read_text()
for name in names:
    pattern = rf"^[ \t]*(?:export[ \t]+)?{name}[ \t]*=.*$"
    text, count = re.subn(pattern, f"{name}={os.environ[name]}", text, flags=re.M)
    if count != 1:
        sys.exit(f"Se esperaba una referencia {name} en el archivo activo.")
path.write_text(text)
R360_IMAGES

r360_stage='aplicar migraciones'
echo 'Aplicando las migraciones en RDS.'
"${r360_compose[@]}" --profile migration run --rm --no-deps --pull never --interactive=false -T migrate \
  </dev/null >"$r360_release/migraciones.log" 2>&1
echo 'Comprobando los permisos de la API.'
r360_followup=false
if [[ -f "$r360_tmp/source/packages/database/prisma/migrations/20261209000000_case_followup/migration.sql" ]]; then
  r360_followup=true
fi
docker run --rm -i "${r360_pg_connection[@]}" "$r360_pg" psql -XqAt -v ON_ERROR_STOP=1 -v "seguimiento=$r360_followup" \
  >"$r360_release/permisos.log" 2>&1 <<'R360_PRIVILEGES'
SELECT has_sequence_privilege('r360_api','public.vehicle_capture_assignment_events_id_seq','USAGE')
  AND has_table_privilege('r360_api','public.vehicle_capture_assignment_events','SELECT')
  AND has_table_privilege('r360_api','public.vehicle_capture_assignment_events','INSERT')
  AND has_table_privilege('r360_api','public.automotive_assistance','SELECT')
  AND has_table_privilege('r360_api','public.automotive_assistance','INSERT')
  AND has_table_privilege('r360_api','public.automotive_assistance','UPDATE')
  AND has_table_privilege('r360_api','public.automotive_assistance_events','SELECT')
  AND has_table_privilege('r360_api','public.automotive_assistance_events','INSERT')
  AND has_table_privilege('r360_api','public.automotive_assistance_counters','SELECT')
  AND has_table_privilege('r360_api','public.automotive_assistance_counters','INSERT')
  AND has_table_privilege('r360_api','public.automotive_assistance_counters','UPDATE')
  AND (CASE WHEN :'seguimiento'::boolean THEN
    has_column_privilege('r360_api','public.mediation','stage','UPDATE')
    AND has_column_privilege('r360_api','public.mediation','revision','UPDATE')
    AND has_table_privilege('r360_api','public.mediation_events','SELECT')
    AND has_table_privilege('r360_api','public.mediation_events','INSERT')
    AND has_table_privilege('r360_api','public.case_evidence','SELECT')
    AND has_table_privilege('r360_api','public.case_evidence','INSERT')
  ELSE true END);
R360_PRIVILEGES
[[ "$(<"$r360_release/permisos.log")" == t ]] ||
  r360_fail 'Faltan permisos del rol de operación. La API y la web anteriores siguen activas.'
r360_switched=1
r360_stage='actualizar los contenedores y verificar HTTPS'
"${r360_compose[@]}" up -d --no-deps --pull never --wait --wait-timeout 120 api web
"${r360_compose[@]}" exec -T api node -e \
  'fetch("http://127.0.0.1:3001/api/v1/health").then(r => { if (!r.ok) process.exitCode = 1 }).catch(() => { process.exitCode = 1 })' </dev/null
curl --fail --silent --show-error --noproxy "*" --resolve "$r360_domain:443:127.0.0.1" --retry 4 --retry-all-errors --max-time 8 \
  "https://$r360_domain/" -o "$r360_tmp/inicio.html"
grep -q 'Panel de control' "$r360_tmp/inicio.html"
curl --fail --silent --show-error --noproxy "*" --resolve "$r360_domain:443:127.0.0.1" --max-time 8 \
  "https://$r360_domain/gestoria" -o "$r360_tmp/gestoria.html"
grep -q 'Captura de Gestor' "$r360_tmp/gestoria.html"
curl --fail --silent --show-error --noproxy "*" --resolve "$r360_domain:443:127.0.0.1" --max-time 8 \
  "https://$r360_domain/asistencia" -o "$r360_tmp/asistencia.html"
grep -q 'Asistencia Legal' "$r360_tmp/asistencia.html"
grep -q 'Inicia sesión para trabajar en Cabina' "$r360_tmp/asistencia.html"
if [[ -f "$r360_tmp/source/apps/web/app/(workspace)/mediacion/page.tsx" ]]; then
  curl --fail --silent --show-error --noproxy "*" --resolve "$r360_domain:443:127.0.0.1" --max-time 8 \
    "https://$r360_domain/mediacion" -o "$r360_tmp/mediacion.html"
  grep -q 'Inicia sesión para abrir Mediación' "$r360_tmp/mediacion.html"
fi
for r360_service in api web; do
  r360_running=$("${r360_compose[@]}" ps -q "$r360_service")
  r360_running_sha=$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$r360_running")
  [[ "$r360_running_sha" == "$r360_sha" ]] || r360_fail "El servicio $r360_service no usa la versión esperada."
done

r360_stage='guardar la configuración activa'
r360_env_changed=1
mv -f -- "$r360_new_env" "$r360_env"
r360_switched=0
r360_env_changed=0
printf 'R360 PUBLICADO EN VALIDACIÓN\nhttps://%s/\nVersión %s\nRespaldo privado %s\n' "$r360_domain" "$r360_sha" "$r360_release"
