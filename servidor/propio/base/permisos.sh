#!/bin/bash
# Deja los permisos de tablas y funciones de la base propia iguales a los que tenía Supabase (la foto es permisos.sql).
#   bash /srv/unitytech/base/permisos.sh        aplica y comprueba. Se puede repetir: no cambia datos, solo permisos.
# Hay que correrlo después de cada copia de la base (copiar.sh lo llama solo): la copia crea todo de nuevo
# y Postgres lo deja abierto «por defecto» para el visitante y para el usuario.
set -euo pipefail
B=${UT_RAIZ:-/srv/unitytech}/base
F=${1:-$B/permisos.sql}
[ -s "$F" ] || { echo "Falta $F (se baja con: ut actualizar)"; exit 1; }
PGP=$(grep -m1 '^POSTGRES_PASSWORD=' "$B/config/.env" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')
A=$(grep -m1 '^ANON_KEY=' "$B/config/.env" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')
sql() { PGPASSWORD="$PGP" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
cuenta() { sql -c "select 'funciones que puede llamar un visitante: '||count(*) filter (where has_function_privilege('anon',p.oid,'execute'))||' de '||count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'" </dev/null
           sql -c "select 'tablas con algún permiso para el visitante: '||count(*) filter (where has_table_privilege('anon',c.oid,'select,insert,update,delete'))||' de '||count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p')" </dev/null; }

echo "== Antes"; cuenta
echo "== Aplico $(grep -c '^do ' "$F") permisos (todo junto: o quedan todos, o no cambia nada)"
if ! out=$({ echo 'begin;'; cat "$F"
  # los objetos nuevos nacen como en Supabase: las funciones no quedan abiertas a todos ni al visitante (hay que darlas a propósito)
  echo "alter default privileges for role postgres revoke execute on functions from public;"
  echo "alter default privileges for role postgres in schema public revoke execute on functions from anon;"
  echo "alter default privileges for role supabase_admin in schema public revoke execute on functions from anon;"
  echo 'commit;'; } | sql 2>&1); then echo "$out" | tail -6 | sed 's/^/   /'; echo "FALLÓ: no cambió nada."; exit 1; fi
[ -z "$out" ] || echo "$out" | sed 's/^/   /'
sql -c "notify pgrst, 'reload schema'" </dev/null
echo "== Después"; cuenta
echo "== Pruebas desde afuera, como un visitante sin cuenta"
p() { local c; c=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -X "$1" -H "apikey: $A" -H "Authorization: Bearer $A" -H 'Content-Type: application/json' ${4:+-d "$4"} "https://unitytech.uy/base/rest/v1/$2"); case " $3 " in *" $c "*) printf '  bien   %-44s %s\n' "$2" "$c";; *) printf '  FALLA  %-44s %s (se esperaba %s)\n' "$2" "$c" "$3"; MAL=1;; esac; }
MAL=0
p POST rpc/admin_orgs '401 403 404' '{}'                 # función de administración: cerrada
p POST rpc/_borrar_org '401 403 404' '{"o":"00000000-0000-0000-0000-000000000000","nombre":"x"}'
p GET  'ondi_secretos?select=*&limit=1' '401 403 404'    # tabla interna: cerrada
p GET  'platform_admins?select=*&limit=1' '401 403 404'
p GET  'plans?select=id&limit=1' '200'                   # lo público sigue andando
p POST rpc/public_request_info '200 204 400 404 406' '{"code":"no-existe"}'
[ -x /usr/local/bin/ut ] && ut revisar permisos | sed -n '/huellas\|FALTA\|bien/p' || true
[ "$MAL" = 0 ] && echo "Listo: los permisos quedaron como en Supabase." || { echo "OJO: alguna prueba no dio lo esperado (ver arriba)."; exit 1; }
