#!/bin/bash
# Trae los archivos (fotos, planos, informes) del depósito «archivos» de Supabase a la base propia.
# Los registros ya están copiados (copiar.sh); esto baja cada archivo y lo sube con el mismo nombre.
# Se puede volver a correr: los que ya están se saltean.
#
#   bash /srv/unitytech/base/archivos.sh
#
# Pide UNA vez la «secret key» (o service_role) del proyecto viejo de Supabase; no se guarda en ningún lado.
# Supabase no deja bajar nada mientras el proyecto está bloqueado (se libera el 3/1).
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}
B=$RAIZ/base
VIEJA=https://pgriavmcmscchxdnfglv.supabase.co
NUEVA=http://127.0.0.1:8000
CUBO=archivos
L=$B/datos/archivos-$(date +%Y%m%d-%H%M).log
k_nueva=$(grep '^SERVICE_ROLE_KEY=' "$B/config/.env" | cut -d= -f2-)
[ -n "$k_nueva" ] || { echo "No encuentro la clave de la base propia en $B/config/.env"; exit 1; }
db() { docker exec -i supabase-db psql -U postgres -d postgres -qAt "$@"; }
enc() { python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$1"; }

echo "Pegá la secret key del proyecto viejo de Supabase y apretá Enter (no se ve):"
IFS= read -rs k_vieja; echo
[ -n "$k_vieja" ] || { echo "No llegó nada."; exit 1; }
cod=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$VIEJA/storage/v1/object/list/$CUBO" -H "apikey: $k_vieja" -H "Authorization: Bearer $k_vieja" -H 'content-type: application/json' -d '{"prefix":"","limit":1}')
[ "$cod" = 200 ] || { echo "Supabase todavía no deja bajar (respuesta $cod). Si es 401, la clave no es la correcta."; exit 1; }

db -c "insert into storage.buckets (id, name, public) values ('$CUBO','$CUBO',false) on conflict (id) do nothing" >/dev/null
t=$(mktemp -d); trap 'rm -rf "$t"; unset k_vieja' EXIT
db -c "select name || E'\t' || coalesce(metadata->>'mimetype','application/octet-stream') from storage.objects where bucket_id='$CUBO' order by name" > "$t/lista"
tot=$(wc -l < "$t/lista"); ok=0; ya=0; mal=0
echo "$tot archivos para traer"
while IFS=$'\t' read -r n tipo; do
  [ -n "$n" ] || continue
  u=$(enc "$n")
  c=$(curl -s -o /dev/null -w '%{http_code}' -r 0-0 "$NUEVA/storage/v1/object/$CUBO/$u" -H "apikey: $k_nueva" -H "Authorization: Bearer $k_nueva")
  if [ "$c" = 200 ] || [ "$c" = 206 ]; then ya=$((ya+1)); continue; fi
  if curl -sf -o "$t/f" "$VIEJA/storage/v1/object/$CUBO/$u" -H "apikey: $k_vieja" -H "Authorization: Bearer $k_vieja" &&
     curl -sf -o /dev/null -X POST "$NUEVA/storage/v1/object/$CUBO/$u" -H "apikey: $k_nueva" -H "Authorization: Bearer $k_nueva" -H "x-upsert: true" -H "content-type: $tipo" --data-binary @"$t/f"; then
    ok=$((ok+1)); printf '.'
  else mal=$((mal+1)); echo "$n" >> "$L"; printf 'x'; fi
done < "$t/lista"
echo
echo "Traídos: $ok · ya estaban: $ya · fallaron: $mal de $tot"
[ "$mal" = 0 ] || echo "Los que fallaron están en $L (se puede volver a correr)."
