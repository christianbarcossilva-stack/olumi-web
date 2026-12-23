#!/bin/bash
# Girvo de punta a punta: base (Postgres vacío + PostgREST), motor, la caja del código y la página. No toca nada de producción.
#   PG=postgresql://postgres@127.0.0.1:5432 POSTGREST=/ruta/postgrest PLAYWRIGHT=/ruta/playwright bash servidor/pruebas/girvo/probar.sh [base|motor|pagina]
set -uo pipefail
cd "$(dirname "$0")"; M=../../automatizacion; T=$(mktemp -d); PG=${PG:?falta PG}; trap 'kill $(jobs -p) 2>/dev/null; rm -rf "$T"' EXIT
nueva() { psql "$PG/postgres" -qc "drop database if exists $1 with (force)" -c "create database $1" 2>/dev/null; }
que=${1:-todo}; mal=0
if [ "$que" = todo ] || [ "$que" = base ]; then nueva girvo_prueba; psql -v ON_ERROR_STOP=1 "$PG/girvo_prueba" -f $M/prueba/acceso.sql 2>&1 | grep -v NOTICE | tail -3 | tee "$T/base"; grep -q 'TODO BIEN' "$T/base" || mal=1; fi
levantar() {
  kill $(jobs -p) 2>/dev/null; sleep 1; nueva girvo_e2e; psql -q -v ON_ERROR_STOP=1 "$PG/girvo_e2e" -f pre.sql >/dev/null 2>&1; psql -q -v ON_ERROR_STOP=1 "$PG/girvo_e2e" -f $M/esquema.sql >/dev/null 2>&1 || { echo "el esquema falló"; exit 1; }
  printf 'db-uri = "%s"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "%s"\nserver-port = 3999\n' "$(sed 's#//postgres@#//authenticator@#' <<<"$PG")/girvo_e2e" "$(printf 'x%.0s' {1..40})" > "$T/p.conf"
  "${POSTGREST:?falta POSTGREST}" "$T/p.conf" >/dev/null 2>&1 & node servidor.mjs > "$T/srv" & sleep 2
  node $M/codigo.mjs "$T/c.sock" >/dev/null &
  export SUPABASE_URL=http://127.0.0.1:8000 SUPABASE_SERVICE_KEY=$(sed -n 's/SERVICE=//p' "$T/srv") MOTOR_LLAVE=$(printf '07%.0s' {1..32}) PUERTO=5700 ESCUCHA=127.0.0.1 EVOLUTION_URL=http://127.0.0.1:8000 CODIGO_SOCKET="$T/c.sock"
  for o in a b; do echo -n llave | node $M/motor.mjs clave 00000000-0000-0000-0000-00000000000$o evolution >/dev/null; done
  node $M/motor.mjs > "$T/motor" 2>&1 & sleep 3
}
if [ "$que" = todo ] || [ "$que" = motor ]; then levantar; node motor.mjs || mal=1; fi
if [ "$que" = todo ] || [ "$que" = pagina ]; then levantar; node pagina.js | tee "$T/pag"; grep -q 'sin problemas' "$T/pag" || mal=1; fi
exit $mal
