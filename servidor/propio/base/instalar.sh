#!/bin/bash
# Base propia de Unity Tech (Supabase instalado en nuestro servidor) en /srv/unitytech/base.
# La usan Olumi, Ondi y Kliva. Se puede volver a correr: no pisa claves ni datos.
#
#   curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/base/instalar.sh | bash
#
# Este archivo no tiene claves: se generan en el servidor y quedan en base/config/.env (solo root).
# La base escucha solo en 127.0.0.1; afuera sale por nginx en https://unitytech.uy/base
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}
B=$RAIZ/base
S=$B/stack                       # los archivos de Supabase (carpeta docker/ del repositorio oficial)
URL=${UT_BASE_URL:-https://unitytech.uy/base}
REPO=https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/base
paso() { printf '\n== %s\n' "$*"; }

paso "Carpetas"
mkdir -p "$B"/{datos,config,respaldos} "$RAIZ/comun/acme" "$RAIZ/comun/nginx"
chmod 700 "$B/config" "$B/respaldos"
command -v git >/dev/null || { apt-get update -q && apt-get install -y -q git; }
command -v psql >/dev/null || apt-get install -y -q postgresql-client >/dev/null || true

paso "Archivos de Supabase"
if [ ! -f "$S/docker-compose.yml" ]; then
  t=$(mktemp -d); git clone -q --depth 1 --filter=blob:none --sparse https://github.com/supabase/supabase "$t/sb"
  git -C "$t/sb" sparse-checkout set docker; rm -rf "$S"; mv "$t/sb/docker" "$S"; rm -rf "$t"
fi
echo "listo: $S"

paso "Claves (se generan acá, no se muestran)"
if [ ! -f "$B/config/.env" ]; then
  cd "$S"; cp .env.example .env
  sh utils/generate-keys.sh --update-env >/dev/null 2>&1
  poner() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else printf '%s=%s\n' "$1" "$2" >> .env; fi; }
  poner SUPABASE_PUBLIC_URL "$URL"
  poner API_EXTERNAL_URL "$URL"
  poner SITE_URL "https://unitytech.uy"
  poner ADDITIONAL_REDIRECT_URLS "https://unitytech.uy/**,https://www.unitytech.uy/**"
  poner DASHBOARD_USERNAME unitytech
  poner POOLER_TENANT_ID unitytech
  poner STUDIO_DEFAULT_ORGANIZATION UnityTech
  poner STUDIO_DEFAULT_PROJECT base
  poner COMPOSE_FILE "docker-compose.yml:ut.yml"
  mv .env "$B/config/.env"; rm -f .env.old
fi
chmod 600 "$B/config/.env"; ln -sf "$B/config/.env" "$S/.env"

paso "Puertos solo para adentro (127.0.0.1)"
cat > "$S/ut.yml" <<'EOF'
# Unity Tech: nada de la base queda abierto a internet; nginx la publica en https.
services:
  api-gw:
    ports: !override
      - "127.0.0.1:8000:8000/tcp"
  supavisor:
    ports: !override
      - "127.0.0.1:5433:5432"
      - "127.0.0.1:6543:6543"
EOF
# las funciones leen sus claves de config/funciones.env (las carga funciones.sh / ut clave)
touch "$B/config/funciones.env"; chmod 600 "$B/config/funciones.env"
printf '  functions:\n    env_file:\n      - %s\n' "$B/config/funciones.env" >> "$S/ut.yml"
grep -q '^COMPOSE_FILE=docker-compose.yml:ut.yml' "$B/config/.env" || sed -i 's|^COMPOSE_FILE=.*|COMPOSE_FILE=docker-compose.yml:ut.yml|' "$B/config/.env"
grep -q '^COMPOSE_FILE=' "$B/config/.env" || echo 'COMPOSE_FILE=docker-compose.yml:ut.yml' >> "$B/config/.env"

paso "Herramientas de la base"
for f in copiar.sh respaldar.sh funciones.sh archivos.sh; do curl -fsSL "$REPO/$f" -o "$B/$f" && chmod 700 "$B/$f" || echo "no pude bajar $f"; done

paso "Arranca (la primera vez baja unos 3 GB, tarda unos minutos)"
cd "$S"; docker compose pull -q; docker compose up -d
for i in $(seq 1 60); do
  st=$(docker inspect -f '{{.State.Health.Status}}' supabase-db 2>/dev/null || echo no); [ "$st" = healthy ] && break; sleep 5; done
echo "base de datos: $st"

paso "Puerta de entrada ($URL)"
R=$RAIZ/comun/nginx/rutas/base.conf; mkdir -p "$(dirname "$R")"
[ -f "$R" ] && cp "$R" "$R.antes"
cat > "$R" <<'EOF2'
# base propia (Supabase) en https://unitytech.uy/base · la arma servidor/propio/base/instalar.sh
location = /base { return 301 /base/; }
location /base/ {
  proxy_pass http://127.0.0.1:8000/;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto https;
  proxy_set_header X-Forwarded-Prefix /base;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection $http_connection;
  proxy_read_timeout 3600s; proxy_send_timeout 3600s;
  proxy_buffering off; client_max_body_size 100m;
}
EOF2
if nginx -t 2>/dev/null; then systemctl reload nginx; echo "nginx: activo"; else echo "nginx: ERROR, dejo la de antes"; if [ -f "$R.antes" ]; then mv "$R.antes" "$R"; else rm -f "$R"; fi; systemctl reload nginx; exit 1; fi

paso "Estado"
docker compose ps --format '{{.Name}}: {{.Status}}'
curl -s -o /dev/null -w "base por adentro: %{http_code}\n" http://127.0.0.1:8000/auth/v1/health || true
