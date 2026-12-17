#!/bin/bash
# Servicio de rutas propio (OSRM con el mapa de Uruguay de OpenStreetMap) para la «Ruta del día» de Olumi (1.63).
# Lo usa la función «ruta» por adentro del servidor (no se abre a internet). Se puede volver a correr: baja el mapa nuevo.
# Ocupa ~1 GB de disco y ~600 MB de memoria mientras arma el mapa; después ~300 MB.
#
#   curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/base/rutas.sh | bash
#
# Mapa: © colaboradores de OpenStreetMap (ODbL), de download.geofabrik.de. Se actualiza solo el 1.º de cada mes.
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}
D=$RAIZ/rutas
IMG=ghcr.io/project-osrm/osrm-backend:v5.27.1
MAPA=https://download.geofabrik.de/south-america/uruguay-latest.osm.pbf
CL=$RAIZ/base/config/funciones.env
paso() { printf '\n== %s\n' "$*"; }
mkdir -p "$D"

paso "Bajo el mapa de Uruguay"
curl -fsSL -o "$D/uy.nueva.osm.pbf" "$MAPA"
mkdir -p "$D/arma"; rm -f "$D/arma"/*; mv "$D/uy.nueva.osm.pbf" "$D/arma/uy.osm.pbf"

paso "Armo las rutas en auto (unos minutos)"
o() { docker run --rm -v "$D/arma:/data" "$IMG" "$@"; }
o osrm-extract -p /opt/car.lua /data/uy.osm.pbf
o osrm-partition /data/uy.osrm
o osrm-customize /data/uy.osrm
rm -rf "$D/mapa.viejo"; [ -d "$D/mapa" ] && mv "$D/mapa" "$D/mapa.viejo"; mv "$D/arma" "$D/mapa"

paso "Prendo el servicio en la red de la base"
RED=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' supabase-edge-functions | awk '{print $1}')
docker rm -f ut-osrm >/dev/null 2>&1 || true
docker run -d --name ut-osrm --restart unless-stopped --network "$RED" --memory 700m -v "$D/mapa:/data:ro" "$IMG" \
  osrm-routed --algorithm mld --max-table-size 50 /data/uy.osrm >/dev/null
for i in $(seq 1 30); do docker exec ut-osrm sh -c 'exit 0' 2>/dev/null && break; sleep 1; done
rm -rf "$D/mapa.viejo"

paso "La función «ruta» lo usa"
grep -q '^OSRM_URL=' "$CL" && sed -i "s|^OSRM_URL=.*|OSRM_URL='http://ut-osrm:5000'|" "$CL" || echo "OSRM_URL='http://ut-osrm:5000'" >> "$CL"
cd "$RAIZ/base/stack" && docker compose up -d --force-recreate functions >/dev/null

paso "Actualización mensual"
cp "$0" "$D/rutas.sh" 2>/dev/null || curl -fsSL -o "$D/rutas.sh" https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/base/rutas.sh
echo "17 4 1 * * root bash $D/rutas.sh >> $D/actualizar.log 2>&1" > /etc/cron.d/ut-rutas
echo "listo: ut-osrm en la red $RED"
