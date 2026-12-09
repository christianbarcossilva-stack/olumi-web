#!/bin/bash
# Copia la base de Supabase (nube) a la base propia de /srv/unitytech/base.
# Pide UNA vez la clave de la base de Supabase y no la guarda ni la muestra.
#   /srv/unitytech/base/copiar.sh            copia esquema + datos + usuarios
#   /srv/unitytech/base/copiar.sh --probar   solo prueba la conexión
# Deja todo en base/datos/copia-FECHA/ (esquema.sql, datos.sql, registro.txt).
set -uo pipefail
B=/srv/unitytech/base
REF=pgriavmcmscchxdnfglv
HOST=aws-1-sa-east-1.pooler.supabase.com
USR=postgres.$REF
D=$B/datos/copia-$(date +%Y%m%d-%H%M); mkdir -p "$D"; chmod 700 "$B/datos" "$D"
L=$D/registro.txt
set -a; . "$B/config/.env"; set +a

if [ -z "${SB_CLAVE:-}" ]; then read -rsp "Clave de la base de Supabase (no se ve al escribir): " SB_CLAVE; echo; fi
nube() { PGPASSWORD="$SB_CLAVE" PGSSLMODE=require docker exec -e PGPASSWORD -e PGSSLMODE supabase-db "$@" -h "$HOST" -p 5432 -U "$USR" -d postgres; }
propia() { PGPASSWORD="$POSTGRES_PASSWORD" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -q "$@"; }

echo "== Conexión con Supabase"
r=$(nube psql -Atc "select 'conectado: '||count(*)||' usuarios' from auth.users" 2>&1); echo "$r" | tee -a "$L"
case "$r" in conectado*) ;; *) echo "No conecta con Supabase (si dice password authentication failed, la clave está mal)."; exit 1;; esac
[ "${1:-}" = --probar ] && exit 0

echo "== Bajo el esquema (public y respaldo)"
nube pg_dump --schema-only --quote-all-identifiers -n public -n respaldo > "$D/esquema.sql" 2>>"$L" || { echo "falló el esquema (ver $L)"; exit 1; }
echo "== Bajo los datos y los usuarios"
nube pg_dump --data-only --quote-all-identifiers -n public -n respaldo \
  -t auth.users -t auth.identities -t auth.mfa_factors -t storage.buckets -t storage.objects \
  > "$D/datos.sql" 2>>"$L" || { echo "falló la bajada de datos (ver $L)"; exit 1; }
nube psql -Atc "select jobname||' | '||schedule||' | '||left(command,160) from cron.job order by 1" > "$D/cron.txt" 2>>"$L"
ls -la "$D" | tee -a "$L"

echo "== Cargo en la base propia"
propia -c "drop schema if exists respaldo cascade;" >>"$L" 2>&1
propia -v ON_ERROR_STOP=0 -f - < "$D/esquema.sql" > "$D/esquema.salida" 2>&1
grep -c ERROR "$D/esquema.salida" | sed 's/^/errores en el esquema: /' | tee -a "$L"
grep ERROR "$D/esquema.salida" | sort | uniq -c | sort -rn | head -15 | tee -a "$L"
{ echo "SET session_replication_role = replica;"; cat "$D/datos.sql"; } | propia -v ON_ERROR_STOP=0 -f - > "$D/datos.salida" 2>&1
grep -c ERROR "$D/datos.salida" | sed 's/^/errores en los datos: /' | tee -a "$L"
grep ERROR "$D/datos.salida" | sort | uniq -c | sort -rn | head -15 | tee -a "$L"
propia -c "notify pgrst, 'reload schema';" >/dev/null 2>&1

echo "== Comparo filas (nube / propia)"
Q="select format('%s.%s', schemaname, relname) from pg_stat_user_tables where schemaname in ('public','respaldo') order by 1"
for t in $(nube psql -Atc "$Q" 2>/dev/null) auth.users auth.identities storage.objects; do
  a=$(nube psql -Atc "select count(*) from $t" 2>/dev/null); b=$(propia -Atc "select count(*) from $t" 2>/dev/null)
  [ "$a" = "$b" ] && m=igual || m=DISTINTO; printf '%-40s %8s %8s  %s\n' "$t" "$a" "$b" "$m"; done | tee -a "$L" | grep -v ' igual$' || echo "todas las tablas iguales" | tee -a "$L"
echo "listo: $D"
