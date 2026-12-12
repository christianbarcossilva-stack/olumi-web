#!/bin/bash
# Ensayo de restauración: carga un respaldo de la base en una base de prueba aparte, lo compara tabla por tabla
# con lo que había al sacarlo y borra la base de prueba. NO toca la base de verdad. Tarda unos minutos.
#   bash /srv/unitytech/base/probar-respaldo.sh              ensaya con un respaldo sacado en el momento
#   bash /srv/unitytech/base/probar-respaldo.sh <carpeta>    ensaya con ese respaldo (por ejemplo el de anoche)
# Un respaldo que nunca se restauró no es un respaldo: esto conviene correrlo cada tanto (y después de cambiar respaldar.sh).
set -uo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}; B=$RAIZ/base
N=ut-ensayo-respaldo
T=$(mktemp -d /tmp/ensayo-XXXXXX)
limpiar() { docker rm -f -v "$N" >/dev/null 2>&1; rm -rf "$T"; }
trap limpiar EXIT

R=${1:-}
if [ -z "$R" ]; then echo "== Saco un respaldo ahora"; "$RAIZ/comun/bin/ut" respaldar base | sed 's/^/   /'; R=$(ls -1dt "$B"/respaldos/*/ 2>/dev/null | head -1); fi
R=${R%/}
[ -s "$R/base.sql.gz" ] || { echo "No encuentro base.sql.gz en $R"; exit 1; }
echo "== Respaldo: $R · $(du -h "$R/base.sql.gz" | cut -f1) · del $(date -r "$R/base.sql.gz" '+%d/%m %H:%M')"
[ -s "$R/filas.txt" ] || echo "   (este respaldo no trae la cuenta de filas: comparo contra la base viva, que puede haber cambiado desde entonces)"

IMG=$(docker inspect -f '{{.Config.Image}}' supabase-db 2>/dev/null) || { echo "No encuentro la base (supabase-db)."; exit 1; }
docker rm -f -v "$N" >/dev/null 2>&1
CL=$(head -c 48 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 28)
M=(); while read -r o d; do [ -n "$o" ] && M+=(-v "$o:$d:ro"); done < <(docker inspect -f '{{range .Mounts}}{{if eq .Type "bind"}}{{.Source}} {{.Destination}}{{"\n"}}{{end}}{{end}}' supabase-db | grep ' /docker-entrypoint-initdb.d/')
# la llave de la bóveda que viaja en el respaldo: sin ella la bóveda restaurada no se puede leer
if [ -s "$R/llave-boveda.tar.gz" ]; then mkdir -p "$T/custom"; tar xzf "$R/llave-boveda.tar.gz" -C "$T/custom" --strip-components=1 && M+=(-v "$T/custom:/etc/postgresql-custom"); fi

echo "== Levanto una base de prueba aparte (sin red, se borra al terminar)"
docker run -d --name "$N" --network none --memory 2g "${M[@]}" \
  -e POSTGRES_HOST=/var/run/postgresql -e PGPORT=5432 -e POSTGRES_PORT=5432 -e PGPASSWORD="$CL" -e POSTGRES_PASSWORD="$CL" \
  -e PGDATABASE=postgres -e POSTGRES_DB=postgres -e JWT_SECRET="$(head -c 40 /dev/urandom | base64 | tr -dc A-Za-z0-9)" -e JWT_EXP=3600 \
  "$IMG" postgres -c config_file=/etc/postgresql/postgresql.conf -c log_min_messages=fatal >/dev/null || { echo "No pude levantar la base de prueba."; exit 1; }
pp() { docker exec -i "$N" psql -h 127.0.0.1 -U supabase_admin -d postgres -qAt "$@"; }
# Lo que hay que hacerle a una base recién creada ANTES de cargarle un respaldo: está explicado en antes-de-restaurar.sql
PRE=$B/antes-de-restaurar.sql; [ -s "$PRE" ] || { echo "Falta $PRE (se baja con: ut actualizar)"; exit 1; }
preparar_destino() { cat "$PRE"; }
IMG=$(docker inspect -f '{{.Config.Image}}' supabase-db 2>/dev/null) || { echo "No encuentro la base (supabase-db)."; exit 1; }
docker rm -f -v "$N" >/dev/null 2>&1
CL=$(head -c 48 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 28)
M=(); while read -r o d; do [ -n "$o" ] && M+=(-v "$o:$d:ro"); done < <(docker inspect -f '{{range .Mounts}}{{if eq .Type "bind"}}{{.Source}} {{.Destination}}{{"\n"}}{{end}}{{end}}' supabase-db | grep ' /docker-entrypoint-initdb.d/')
# la llave de la bóveda que viaja en el respaldo: sin ella la bóveda restaurada no se puede leer
if [ -s "$R/llave-boveda.tar.gz" ]; then mkdir -p "$T/custom"; tar xzf "$R/llave-boveda.tar.gz" -C "$T/custom" --strip-components=1 && M+=(-v "$T/custom:/etc/postgresql-custom"); fi

echo "== Levanto una base de prueba aparte (sin red, se borra al terminar)"
docker run -d --name "$N" --network none --memory 2g "${M[@]}" \
  -e POSTGRES_HOST=/var/run/postgresql -e PGPORT=5432 -e POSTGRES_PORT=5432 -e PGPASSWORD="$CL" -e POSTGRES_PASSWORD="$CL" \
  -e PGDATABASE=postgres -e POSTGRES_DB=postgres -e JWT_SECRET="$(head -c 40 /dev/urandom | base64 | tr -dc A-Za-z0-9)" -e JWT_EXP=3600 \
  "$IMG" postgres -c config_file=/etc/postgresql/postgresql.conf -c log_min_messages=fatal >/dev/null || { echo "No pude levantar la base de prueba."; exit 1; }
pp() { docker exec -i "$N" psql -h 127.0.0.1 -U supabase_admin -d postgres -qAt "$@"; }
# Lo que hay que hacerle a una base recién creada ANTES de cargarle un respaldo (lo mismo hace restaurar.sh):
#  1. La imagen trae tablas viejas de cuentas (auth) y de archivos (storage): con ellas puestas, los usuarios del respaldo
#     no entran (les faltan columnas). Se sacan esos dos esquemas enteros y el respaldo los crea como estaban.
#  2. La imagen da permisos «por defecto» a todo lo que se crea en public (al visitante, al usuario…). Con eso puesto,
#     todo lo restaurado queda abierto. Se ponen en cero; el respaldo trae los suyos y los repone al final.
preparar_destino() { cat <<'SQL'
drop schema if exists auth cascade;
drop schema if exists storage cascade;
do $$ declare r record; begin
  for r in select pg_get_userbyid(d.defaclrole) rol, n.nspname esquema, d.defaclobjtype tipo, x.grantee g
           from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace, aclexplode(d.defaclacl) x
           where x.grantee <> d.defaclrole loop
    execute format('alter default privileges for role %I in schema %I revoke all on %s from %s', r.rol, r.esquema,
      case r.tipo when 'r' then 'tables' when 'S' then 'sequences' when 'f' then 'functions' when 'T' then 'types' else 'schemas' end,
      case when r.g = 0 then 'public' else quote_ident(pg_get_userbyid(r.g)) end);
  end loop;
end $$;
SQL
}
for i in $(seq 1 90); do [ "$(pp -c 'select 1' 2>/dev/null </dev/null)" = 1 ] && break; sleep 2; done
[ "$(pp -c 'select 1' 2>/dev/null </dev/null)" = 1 ] || { echo "La base de prueba no arrancó:"; docker logs "$N" 2>&1 | tail -5; exit 1; }
sleep 3
echo "   lista ($(pp -c "select 'Postgres '||current_setting('server_version')" </dev/null))"

echo "== Preparo la base de prueba como hay que preparar una base nueva antes de restaurar"
preparar_destino | pp -v ON_ERROR_STOP=1 >/dev/null 2>"$T/preparar.err" || { echo "   no pude prepararla:"; tail -3 "$T/preparar.err"; exit 1; }
echo "   cuentas y archivos de fábrica afuera, permisos por defecto en cero"
echo "== Cargo el respaldo"
t0=$(date +%s)
zcat "$R/base.sql.gz" | pp -v ON_ERROR_STOP=0 > "$T/carga.log" 2>&1
echo "   cargado en $(( $(date +%s) - t0 )) s"
# lo que ya trae una base recién creada (roles, esquemas, extensiones) da «ya existe»: es esperable. Lo demás, no.
grep -E '^(ERROR|FATAL|psql:.*(ERROR|FATAL))' "$T/carga.log" | grep -viE 'already exists|ya existe|cannot be dropped|current user cannot|role ".*" does not exist, skipping|must be (owner|superuser)|permission denied to (alter|create) (role|database)|is reserved|Non-superusers|multiple primary keys|unique constraint "migrations_pkey"' > "$T/errores.txt" || true   # migrations_pkey: filas de fábrica de supabase_functions que ya estaban, iguales
E=$(wc -l < "$T/errores.txt")
[ "$E" = 0 ] && echo "   sin errores de carga (fuera de los «ya existe» esperables: $(grep -ciE 'already exists' "$T/carga.log"))" || { echo "   $E errores de carga para mirar:"; sed -E 's/^psql:[^:]*:[0-9]+: //' "$T/errores.txt" | sort | uniq -c | sort -rn | head -8 | cut -c1-170 | sed 's/^/     /'; }

echo "== Comparo tabla por tabla"
viva() { PGPASSWORD="$(grep -m1 '^POSTGRES_PASSWORD=' "$B/config/.env" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -qAt "$@"; }
if [ -s "$R/filas.txt" ]; then cp "$R/filas.txt" "$T/esperado.txt"
else viva -c "select format('%I.%I', schemaname, relname) from pg_stat_user_tables where schemaname in ('public','respaldo','auth','storage','vault') order by 1" </dev/null | while read -r t; do printf '%s %s\n' "$t" "$(viva -c "select count(*) from $t" </dev/null 2>/dev/null)"; done > "$T/esperado.txt"; fi
ig=0; di=0; fa=0
while read -r t a <&3; do [ -n "$t" ] || continue
  b=$(pp -c "select count(*) from $t" </dev/null 2>/dev/null)
  if [ -z "$b" ]; then fa=$((fa+1)); printf '   FALTA     %-44s (en el respaldo no está la tabla)\n' "$t"
  elif [ "$a" = "$b" ]; then ig=$((ig+1))
  elif [[ "$a" == *..* ]] && [ "$b" -ge "${a%%..*}" ] && [ "$b" -le "${a##*..}" ]; then ig=$((ig+1))   # la tabla cambió mientras se sacaba la copia
  else di=$((di+1)); printf '   DISTINTO  %-44s esperado %-7s restaurado %s\n' "$t" "$a" "$b"; fi
done 3< "$T/esperado.txt"
echo "   $ig tablas iguales · $di distintas · $fa que faltan (de $(wc -l < "$T/esperado.txt"))"
pp </dev/null -c "select '   usuarios: '||(select count(*) from auth.users)||' · empresas: '||(select count(*) from public.orgs)||' · documentos: '||(select count(*) from public.docs)||' · reglas por fila: '||(select count(*) from pg_policies where schemaname in ('public','storage'))||' · funciones: '||(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public')" 2>/dev/null
QP="select count(*) filter (where has_function_privilege('anon',p.oid,'execute'))||' de '||count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'"
QT="select count(*) filter (where has_table_privilege('anon',c.oid,'select,insert,update,delete'))||' de '||count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p')"
pv=$(viva -c "$QP" </dev/null); pr=$(pp -c "$QP" </dev/null 2>/dev/null); tv=$(viva -c "$QT" </dev/null); tr_=$(pp -c "$QT" </dev/null 2>/dev/null)
pe=0; if [ "$pv" = "$pr" ] && [ "$tv" = "$tr_" ]; then echo "   permisos: iguales a la base viva (el visitante puede llamar $pr funciones y tocar $tr_ tablas)"
else pe=1; echo "   PERMISOS DISTINTOS: funciones para el visitante $pr (viva: $pv) · tablas $tr_ (viva: $tv)"; fi
V=$(pp </dev/null -c "select count(*)||' secretos, '||count(*) filter (where decrypted_secret is not null)||' se pueden leer' from vault.decrypted_secrets" 2>&1 | tail -1)
echo "   bóveda restaurada: $V"
echo "   tareas programadas restauradas: $(pp </dev/null -c "select count(*) from cron.job" 2>/dev/null || echo 0)"
if [ "$E" = 0 ] && [ "$di" = 0 ] && [ "$fa" = 0 ] && [ "$pe" = 0 ]; then echo "ENSAYO BIEN: el respaldo se puede restaurar entero."; exit 0
else echo "ENSAYO CON OBSERVACIONES: mirar arriba."; exit 1; fi
