#!/bin/bash
# Respaldo de la base propia: lo llama «ut respaldar base» (y el respaldo de las 3:40) con SALIDA=carpeta.
set -euo pipefail
B=/srv/unitytech/base; SALIDA=${SALIDA:-$B/respaldos/$(date +%Y-%m-%d_%H%M)}
set -a; . "$B/config/.env"; set +a
mkdir -p "$SALIDA"; chmod 700 "$SALIDA"
PGPASSWORD="$POSTGRES_PASSWORD" docker exec -e PGPASSWORD supabase-db pg_dumpall -h 127.0.0.1 -U supabase_admin | gzip > "$SALIDA/base.sql.gz"
[ -d "$B/stack/volumes/storage" ] && tar czf "$SALIDA/archivos.tar.gz" -C "$B/stack/volumes" storage
tar czf "$SALIDA/config.tar.gz" -C "$B" config stack/ut.yml
chmod -R go-rwx "$SALIDA"; du -sh "$SALIDA" | cut -f1 | sed 's/^/respaldo de la base: /'
