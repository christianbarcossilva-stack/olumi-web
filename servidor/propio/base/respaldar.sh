#!/bin/bash
# Respaldo de la base propia: lo llama «ut respaldar base» (y el respaldo de las 3:40) con SALIDA=carpeta.
set -euo pipefail
B=/srv/unitytech/base; SALIDA=${SALIDA:-$B/respaldos/$(date +%Y-%m-%d_%H%M)}
set -a; . "$B/config/.env"; set +a
mkdir -p "$SALIDA"; chmod 700 "$SALIDA"
# cuántas filas tiene cada tabla justo antes y justo después de sacar la copia: con eso el ensayo de restauración
# (probar-respaldo.sh) comprueba que no falte nada. Si una tabla cambió en el medio, se anota el rango «antes..después».
sq() { PGPASSWORD="$POSTGRES_PASSWORD" docker exec -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -qAt -c "$1" </dev/null 2>/dev/null; }
CUENTA="select string_agg(format('%I.%I', n.nspname, c.relname)||' '||(xpath('/row/n/text()', query_to_xml(format('select count(*) n from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text, E'\\n') from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p') and n.nspname in ('public','respaldo','auth','storage','vault')"
sq "$CUENTA" | LC_ALL=C sort > "$SALIDA/filas.antes" || true
PGPASSWORD="$POSTGRES_PASSWORD" docker exec -e PGPASSWORD supabase-db pg_dumpall -h 127.0.0.1 -U supabase_admin | gzip > "$SALIDA/base.sql.gz"
sq "$CUENTA" | LC_ALL=C sort > "$SALIDA/filas.despues" || true
LC_ALL=C join -a1 "$SALIDA/filas.antes" "$SALIDA/filas.despues" 2>/dev/null | awk '{ if ($3 == "" || $2 == $3) print $1, $2; else print $1, ($2 < $3 ? $2 ".." $3 : $3 ".." $2) }' > "$SALIDA/filas.txt"; rm -f "$SALIDA/filas.antes" "$SALIDA/filas.despues"
[ -d "$B/stack/volumes/storage" ] && tar czf "$SALIDA/archivos.tar.gz" -C "$B/stack/volumes" storage
tar czf "$SALIDA/config.tar.gz" -C "$B" config $(cd "$B" && ls stack/ut.yml stack/correo.yml 2>/dev/null)
# la llave que abre la bóveda (ahí está la clave que firma las licencias de Kliva): sin ella, la bóveda de una copia no se puede leer
docker exec supabase-db tar czf - -C /etc postgresql-custom 2>/dev/null > "$SALIDA/llave-boveda.tar.gz" || rm -f "$SALIDA/llave-boveda.tar.gz"
gzip -t "$SALIDA/base.sql.gz" && [ "$(zcat "$SALIDA/base.sql.gz" | grep -c '^COPY ')" -gt 50 ] || { echo "el respaldo de la base salió incompleto"; exit 1; }
chmod -R go-rwx "$SALIDA"; du -sh "$SALIDA" | cut -f1 | sed 's/^/respaldo de la base: /'
