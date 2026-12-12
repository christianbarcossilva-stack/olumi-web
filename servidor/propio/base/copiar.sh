#!/bin/bash
# Copia la base de Supabase (nube) a la base propia de /srv/unitytech/base.
#   /srv/unitytech/base/copiar.sh          baja TODO una vez (pide la clave de la base de Supabase) y lo carga
#   /srv/unitytech/base/copiar.sh --local  vuelve a cargar la última bajada, sin pedir la clave
# La clave no se guarda ni se muestra. Todo queda en base/datos/copia-FECHA/.
set -uo pipefail
B=/srv/unitytech/base
REF=pgriavmcmscchxdnfglv
HOST=aws-1-sa-east-1.pooler.supabase.com
USR=postgres.$REF
set -a; . "$B/config/.env"; set +a
propia() { PGPASSWORD="$POSTGRES_PASSWORD" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -q "$@"; }

if [ "${1:-}" = --local ]; then
  D=$(ls -1dt "$B"/datos/copia-*/ 2>/dev/null | while read -r d; do [ -s "$d/completo.dump" ] && { echo "${d%/}"; break; }; done)
  [ -n "$D" ] || { echo "No hay ninguna bajada completa guardada."; exit 1; }
  L=$D/registro.txt; echo "== Uso la bajada de $D"
else
  D=$B/datos/copia-$(date +%Y%m%d-%H%M); mkdir -p "$D"; chmod 700 "$B/datos" "$D"; L=$D/registro.txt
  [ -n "${SB_CLAVE:-}" ] || { read -rsp "Clave de la base de Supabase (no se ve al escribir): " SB_CLAVE; echo; }
  nube() { PGPASSWORD="$SB_CLAVE" PGSSLMODE=require docker exec -e PGPASSWORD -e PGSSLMODE supabase-db "$@" -h "$HOST" -p 5432 -U "$USR" -d postgres; }
  echo "== Conexión con Supabase"
  r=$(nube psql -Atc "select 'conectado: '||count(*)||' usuarios' from auth.users" 2>&1); echo "$r" | tee -a "$L"
  case "$r" in conectado*) ;; *) echo "No conecta con Supabase (si dice password authentication failed, la clave está mal o Supabase todavía no la tomó: esperá un minuto)."; exit 1;; esac
  echo "== Bajo todo (public, respaldo, auth, storage)"
  nube pg_dump -Fc -f /tmp/completo.dump -n public -n respaldo -n auth -n storage 2>>"$L" || { echo "falló la bajada (ver $L)"; tail -5 "$L"; exit 1; }
  docker cp supabase-db:/tmp/completo.dump "$D/completo.dump" && docker exec supabase-db rm -f /tmp/completo.dump
  nube psql -Atc "select jobname||' | '||schedule||' | '||left(command,160) from cron.job order by 1" > "$D/cron.txt" 2>>"$L"
  # filas de cada tabla en la nube, para comparar después sin volver a pedir la clave
  Q="select format('%s.%s', schemaname, relname) from pg_stat_user_tables where schemaname in ('public','respaldo') union all select 'auth.users' union all select 'auth.identities' union all select 'storage.objects' order by 1"
  for t in $(nube psql -Atc "$Q" 2>/dev/null); do printf '%s %s\n' "$t" "$(nube psql -Atc "select count(*) from $t" 2>/dev/null)"; done > "$D/filas-nube.txt"
  unset SB_CLAVE
  ls -la "$D" | tee -a "$L"
fi
chmod 600 "$D"/*

echo "== Cargo en la base propia"
docker cp "$D/completo.dump" supabase-db:/tmp/completo.dump
rest() { docker exec supabase-db pg_restore -f - "$@" /tmp/completo.dump; }
# esquema propio de cero (se vacía public de lo nuestro y se borra respaldo)
propia <<'EOF' >>"$L" 2>&1
drop schema if exists respaldo cascade;
create schema respaldo;
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname='public' loop execute format('drop table if exists public.%I cascade', r.tablename); end loop;
  for r in select p.oid::regprocedure f from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind in ('f','p') loop execute 'drop routine if exists '||r.f||' cascade'; end loop;
  for r in select typname from pg_type t join pg_namespace n on n.oid=t.typnamespace where n.nspname='public' and t.typtype in ('e','d') loop execute format('drop type if exists public.%I cascade', r.typname); end loop;
end $$;
EOF
rest -s -n public -n respaldo | grep -v '^CREATE SCHEMA "\{0,1\}public"\{0,1\};' | propia -v ON_ERROR_STOP=0 > "$D/esquema.salida" 2>&1
echo "errores en el esquema: $(grep -c ERROR "$D/esquema.salida")" | tee -a "$L"
grep ERROR "$D/esquema.salida" | sort | uniq -c | sort -rn | head -12 | tee -a "$L"
{ echo "SET session_replication_role = replica;"
  echo "truncate auth.identities, auth.mfa_factors, auth.users cascade; delete from storage.objects; delete from storage.buckets;"
  rest -a -n public -n respaldo
  rest -a -n auth -t users -t identities -t mfa_factors
  rest -a -n storage -t buckets -t objects
} | propia -v ON_ERROR_STOP=0 > "$D/datos.salida" 2>&1
echo "errores en los datos: $(grep -c ERROR "$D/datos.salida")" | tee -a "$L"
grep ERROR "$D/datos.salida" | sort | uniq -c | sort -rn | head -12 | tee -a "$L"
docker exec supabase-db rm -f /tmp/completo.dump
propia -c "notify pgrst, 'reload schema';" >/dev/null 2>&1
# Lo que la copia no trae: una copia deja las tablas y funciones abiertas «por defecto» y no trae los permisos de los
# archivos ni el tiempo real. Estos dos pasos lo dejan igual que en Supabase (y fallan a la vista si algo no queda bien).
if [ -x "$B/ajustar.sh" ] && [ -x "$B/permisos.sh" ]; then bash "$B/ajustar.sh" 2>&1 | tee -a "$L"; bash "$B/permisos.sh" 2>&1 | tee -a "$L"
else echo "FALTAN ajustar.sh y permisos.sh (correr «ut actualizar» y después los dos): sin eso la base queda ABIERTA" | tee -a "$L"; fi

echo "== Comparo filas (nube / propia)"
while read -r t a <&3; do b=$(propia -Atc "select count(*) from $t" </dev/null 2>/dev/null); [ "$a" = "$b" ] && ok="igual" || ok="DISTINTO"; printf '%-40s nube %-6s propia %-6s %s\n' "$t" "$a" "${b:-?}" "$ok"; done 3< "$D/filas-nube.txt" | tee -a "$L" | grep DISTINTO
echo "iguales: $(grep -c ' igual$' "$L")"
echo "tablas comparadas: $(wc -l < "$D/filas-nube.txt") (arriba aparecen solo las distintas)"
echo "listo: $D"
