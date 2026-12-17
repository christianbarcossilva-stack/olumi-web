#!/bin/bash
# Prueba seguridad-1.66.sql y mfa-datos-1.66.sql en un Postgres de prueba vacío (no toca la base de verdad).
# Uso, desde la raíz del repo:  bash servidor/pruebas/seguridad/probar-sql.sh      (necesita Postgres 15 o 16 con pgcrypto)
set -euo pipefail
A=$(cd "$(dirname "$0")" && pwd); R=$(cd "$A/../../.." && pwd); T=$(mktemp -d); trap 'fin' EXIT
B=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1); B=${B:-$(dirname "$(command -v initdb)")}
if [ "$(id -u)" = 0 ]; then chown postgres "$T"; C="su postgres -c"; else C="bash -c"; fi
fin() { $C "$B/pg_ctl -D $T/d stop -m immediate" >/dev/null 2>&1 || true; rm -rf "$T"; }
$C "$B/initdb -D $T/d -U postgres -A trust >/dev/null && $B/pg_ctl -D $T/d -o '-p 5498 -k $T -c listen_addresses=' -l $T/log start >/dev/null"
P="psql -h $T -p 5498 -U postgres -d postgres -X -q -v ON_ERROR_STOP=1"
$P -f "$A/base-falsa.sql" >/dev/null
sed 's/^create extension if not exists pg_net;//' "$R/servidor/supabase/seguridad-1.66.sql" > "$T/seg.sql"   # pg_net: la base falsa trae su propio net.http_post
for i in 1 2; do $P -f "$T/seg.sql" 2>&1 | grep -v NOTICE || true; done   # dos veces: se tiene que poder repetir
$P -f "$R/servidor/supabase/mfa-datos-1.66.sql" 2>&1 | grep -v NOTICE || true
out=$($P -v ON_ERROR_STOP=0 -v datos="$R/servidor/supabase/mfa-datos-1.66.sql" -f "$A/prueba.sql" 2>&1 | grep -v -E 'NOTICE|^t$|^$|^psql:.*ERROR:  (permission denied|mfa_aal2|demasiados_intentos|mfa_requerida)|^(DETAIL|CONTEXT|LINE|HINT)|^ +\^')
echo "$out"; echo; n=$(grep -c FALLA <<<"$out" || true); b=$(grep -c '^bien' <<<"$out" || true); e=$(grep -c 'select pg_temp.ok(' "$A/prueba.sql")
echo "$b bien de $e, $n fallas"; [ "$n" = 0 ] && [ "$b" = "$e" ]
