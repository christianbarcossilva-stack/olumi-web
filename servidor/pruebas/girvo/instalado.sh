#!/bin/bash
# Girvo, probado en el servidor de verdad después de instalar: un formulario de afuera hacia adentro (nginx → motor → tabla → código sin red) y quién puede llamar a qué.
# Usa una empresa inventada que no es de nadie, no manda nada y borra lo suyo al terminar.   bash instalado.sh
set -uo pipefail
C=$(grep -m1 '^POSTGRES_PASSWORD=' /srv/unitytech/base/config/.env | cut -d= -f2-); K=$(grep -m1 '^ANON_KEY=' /srv/unitytech/base/config/.env | cut -d= -f2-); W=${1:-https://unitytech.uy}
sql() { PGPASSWORD="$C" docker exec -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qAtc "$1" </dev/null; }
mal=0; va() { if [ "$2" = "$3" ]; then echo "  bien  $1"; else echo "  MAL   $1: $2"; mal=1; fi; }
O=$(cat /proc/sys/kernel/random/uuid); H=$(mktemp); X=$(mktemp)
limpiar() { sql "delete from auto_flujos where org_id='$O'; delete from auto_tablas where org_id='$O'; delete from auto_registro where org_id='$O'; delete from auto_empresas where org_id='$O'"; rm -f "$H" "$X"; }; trap limpiar EXIT
sql "insert into auto_tablas (org_id, nombre, columnas) values ('$O','Pedidos',array['Nombre','Zona'])"
T=$(sql "insert into auto_flujos (org_id, nombre, version, prendido, modo, definicion) values ('$O','Prueba de instalación',1,true,'real', \$d\${\"v\":1,\"nodos\":[
 {\"id\":\"f\",\"bloque\":\"disparo.formulario\",\"x\":0,\"y\":0,\"ajustes\":{\"titulo\":\"Prueba de instalación\",\"campos\":[{\"l\":\"Nombre\",\"t\":\"texto\",\"falta\":true},{\"l\":\"Zona\",\"t\":\"opciones\",\"o\":\"Norte, Sur\"}]}},
 {\"id\":\"g\",\"bloque\":\"tabla.guardar\",\"x\":300,\"y\":0,\"ajustes\":{\"tabla\":\"Pedidos\",\"datos\":{\"Nombre\":\"{{form.nombre}}\",\"Zona\":\"{{form.zona}}\"}}},
 {\"id\":\"c\",\"bloque\":\"codigo\",\"x\":600,\"y\":0,\"ajustes\":{\"codigo\":\"return datos.form.nombre + '-' + 6 * 7 + '-' + typeof fetch + '-' + typeof process + '-' + typeof require\",\"guardar_en\":\"hecho\"}},
 {\"id\":\"m\",\"bloque\":\"memoria.guardar\",\"x\":900,\"y\":0,\"ajustes\":{\"clave\":\"n\",\"modo\":\"poner\",\"valor\":\"{{hecho}}\"}}],
 \"enlaces\":[{\"de\":\"f\",\"a\":\"g\"},{\"de\":\"g\",\"a\":\"c\"},{\"de\":\"c\",\"a\":\"m\"}]}\$d\$::jsonb) returning token")
[ -n "$T" ] || { echo "No se pudo armar el flujo de prueba"; exit 1; }
echo "Formulario"
va "abre desde afuera" "$(curl -s -o "$X" -D "$H" -w '%{http_code}' "$W/h/$T")" 200
va "con su título" "$(grep -c 'Prueba de instalación' "$X" | sed 's/[1-9][0-9]*/si/')" si
va "una sola política de seguridad, sin scripts" "$(grep -ic '^content-security-policy:' "$H")$(grep -i '^content-security-policy:' "$H" | grep -c "default-src 'none'")" 11
va "sin lo obligatorio, no entra" "$(curl -s -o /dev/null -w '%{http_code}' --data-urlencode 'zona=Norte' "$W/h/$T")" 422
va "completo, entra" "$(curl -s -o /dev/null -w '%{http_code}' --data-urlencode 'nombre=Ana' --data-urlencode 'zona=Norte' "$W/h/$T")" 200
va "una dirección que no existe" "$(curl -s -o /dev/null -w '%{http_code}' -d '{}' "$W/h/$(printf '0%.0s' {1..32})")" 404
echo "Recorrido"
for i in $(seq 1 20); do sleep .5; [ "$(sql "select count(distinct paso) from auto_ejecuciones where org_id='$O'")" -ge 4 ] && break; done
sql "select '        '||paso||' '||estado||' '||coalesce(ms::text,'')||' ms · '||left(coalesce(detalle->>'resumen',detalle->>'error',''),90) from auto_ejecuciones where org_id='$O' order by id"
va "guardó la fila" "$(sql "select string_agg((datos->>'Nombre')||' '||(datos->>'Zona'),',') from auto_filas r join auto_tablas t on t.id=r.tabla_id where t.org_id='$O'")" "Ana Norte"
va "el código corrió encerrado" "$(sql "select count(*) from auto_estado e join auto_flujos f on f.id=e.flujo_id where f.org_id='$O' and e::text like '%Ana-42-undefined-undefined-undefined%'" | sed 's/[1-9][0-9]*/si/')" si
echo "Permisos"
va "sin cuenta: ninguna función" "$(sql "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'auto\_%' and has_function_privilege('anon',p.oid,'execute')")" 0
va "con cuenta: ninguna tabla directa" "$(sql "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname like 'auto\_%' and (has_table_privilege('authenticated',c.oid,'select,insert,update,delete') or has_table_privilege('anon',c.oid,'select,insert,update,delete'))")" 0
va "con cuenta: no avanza trabajos ni lee filas del motor" "$(sql "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('auto_avanzar','auto_tomar','auto_tabla_usar') and has_function_privilege('authenticated',p.oid,'execute')")" 0
for f in auto_panel auto_yo auto_base; do r=$(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $K" -H 'content-type: application/json' -d '{}' "$W/base/rest/v1/rpc/$f"); va "$f sin cuenta, por internet" "$([ "$r" = 401 ] || [ "$r" = 403 ] || [ "$r" = 404 ] && echo cerrada || echo "$r")" cerrada; done
va "empresas con el acceso prendido" "$(sql "select count(*) from auto_empresas where activa")" 0
[ $mal = 0 ] && echo "TODO BIEN" || echo "HAY ALGO MAL"; exit $mal
