#!/bin/bash
# Respaldo de la base propia: lo llama «ut respaldar base» (y el respaldo de las 3:40) con SALIDA=carpeta.
set -euo pipefail
B=/srv/unitytech/base; SALIDA=${SALIDA:-$B/respaldos/$(date +%Y-%m-%d_%H%M)}
set -a; . "$B/config/.env"; set +a
mkdir -p "$SALIDA"; chmod 700 "$SALIDA"
PGPASSWORD="$POSTGRES_PASSWORD" docker exec -e PGPASSWORD supabase-db pg_dumpall -h 127.0.0.1 -U supabase_admin | gzip > "$SALIDA/base.sql.gz"
[ -d "$B/stack/volumes/storage" ] && tar czf "$SALIDA/archivos.tar.gz" -C "$B/stack/volumes" storage
tar czf "$SALIDA/config.tar.gz" -C "$B" config $(cd "$B" && ls stack/ut.yml stack/correo.yml 2>/dev/null)
# la llave que abre la bóveda (ahí está la clave que firma las licencias de Kliva): sin ella, la bóveda de una copia no se puede leer
docker exec supabase-db tar czf - -C /etc postgresql-custom 2>/dev/null > "$SALIDA/llave-boveda.tar.gz" || rm -f "$SALIDA/llave-boveda.tar.gz"
gzip -t "$SALIDA/base.sql.gz" && [ "$(zcat "$SALIDA/base.sql.gz" | grep -c '^COPY ')" -gt 50 ] || { echo "el respaldo de la base salió incompleto"; exit 1; }
chmod -R go-rwx "$SALIDA"; du -sh "$SALIDA" | cut -f1 | sed 's/^/respaldo de la base: /'
