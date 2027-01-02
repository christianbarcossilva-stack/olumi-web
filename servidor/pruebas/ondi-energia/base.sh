#!/bin/bash
# Prueba de ondi-1.8.sql (energía e informe del mes) en un Postgres de paso, vacío y apagado al terminar: bash servidor/pruebas/ondi-energia/base.sh
set -eu; cd "$(dirname "$0")/../../.."; B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); T=$(mktemp -d /tmp/ondi-ene.XXXX); P=$((20000 + RANDOM % 20000)); chmod 755 "$T"
como() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$T"
como "$B/initdb" -D "$T/d" -A trust -U postgres >/dev/null; como "$B/pg_ctl" -D "$T/d" -o "-p $P -k $T -c listen_addresses=''" -l "$T/log" -w start >/dev/null
trap 'como "$B/pg_ctl" -D "$T/d" -m immediate stop >/dev/null' EXIT
q() { psql -h "$T" -p "$P" -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
q -f servidor/pruebas/ondi-incendio/minima.sql
for v in 1.0 1.1 1.2 1.3 1.4 1.5 1.6 1.7 1.8 1.8; do sed -E 's/^create extension .*(pg_net|pg_cron).*;//' servidor/supabase/ondi-$v.sql | q >/dev/null 2>"$T/err" || { echo "MAL  ondi-$v.sql"; cat "$T/err"; exit 1; }; done   # la 1.8 dos veces: se puede repetir
q -f servidor/pruebas/ondi-energia/casos.sql
