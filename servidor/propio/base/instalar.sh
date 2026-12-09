#!/bin/bash
# Base propia de Unity Tech (Supabase instalado en nuestro servidor) en /srv/unitytech/base.
# La usan Olumi, Ondi y Kliva. Se puede volver a correr: no pisa claves ni datos.
#
#   curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/base/instalar.sh | bash
#
# Este archivo no tiene claves: se generan en el servidor y quedan en base/config/.env (solo root).
# La base escucha solo en 127.0.0.1; afuera sale por nginx en https://base.unitytech.uy
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}
B=$RAIZ/base
S=$B/stack                       # los archivos de Supabase (carpeta docker/ del repositorio oficial)
DOM=${UT_BASE_DOMINIO:-base.unitytech.uy}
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
  poner SUPABASE_PUBLIC_URL "https://$DOM"
  poner API_EXTERNAL_URL "https://$DOM"
  poner SITE_URL "https://unitytech.uy"
  poner ADDITIONAL_REDIRECT_URLS "https://unitytech.uy/**,https://www.unitytech.uy/**"
  poner DASHBOARD_USERNAME unitytech
  poner POOLER_TENANT_ID unitytech
  poner STUDIO_DEFAULT_ORGANIZATION "Unity Tech"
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
grep -q '^COMPOSE_FILE=docker-compose.yml:ut.yml' "$B/config/.env" || sed -i 's|^COMPOSE_FILE=.*|COMPOSE_FILE=docker-compose.yml:ut.yml|' "$B/config/.env"
grep -q '^COMPOSE_FILE=' "$B/config/.env" || echo 'COMPOSE_FILE=docker-compose.yml:ut.yml' >> "$B/config/.env"

paso "Herramientas de la base"
for f in copiar.sh respaldar.sh; do curl -fsSL "$REPO/$f" -o "$B/$f" && chmod 700 "$B/$f" || echo "no pude bajar $f"; done

paso "Arranca (la primera vez baja unos 3 GB, tarda unos minutos)"
cd "$S"; docker compose pull -q; docker compose up -d
for i in $(seq 1 60); do
  st=$(docker inspect -f '{{.State.Health.Status}}' supabase-db 2>/dev/null || echo no); [ "$st" = healthy ] && break; sleep 5; done
echo "base de datos: $st"

puerta() {
N=$RAIZ/comun/nginx/base
{ echo "# base propia (Supabase). La arma servidor/propio/base/instalar.sh"
  echo "server { listen 80; listen [::]:80; server_name $DOM;"
  echo "  location /.well-known/acme-challenge/ { root $RAIZ/comun/acme; }"
  echo '  location / { return 301 https://$host$request_uri; } }'
  if [ -f "/etc/letsencrypt/live/$DOM/fullchain.pem" ]; then
    echo "server { listen 443 ssl; listen [::]:443 ssl; http2 on; server_name $DOM;"
    echo "  ssl_certificate /etc/letsencrypt/live/$DOM/fullchain.pem; ssl_certificate_key /etc/letsencrypt/live/$DOM/privkey.pem;"
    echo '  client_max_body_size 100m;'
    echo '  location / { proxy_pass http://127.0.0.1:8000; proxy_http_version 1.1;'
    echo '    proxy_set_header Host $host; proxy_set_header X-Real-IP $remote_addr;'
    echo '    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Proto https;'
    echo '    proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection $http_connection;'
    echo '    proxy_read_timeout 3600s; proxy_send_timeout 3600s; proxy_buffering off; } }'
  fi; } > "$N.nuevo"
[ -f "$N" ] && cp "$N" "$N.antes"; mv "$N.nuevo" "$N"; ln -sf "$N" /etc/nginx/sites-enabled/unitytech-base
if nginx -t 2>/dev/null; then systemctl reload nginx; echo "nginx: activo"; else echo "nginx: ERROR, dejo la de antes"; [ -f "$N.antes" ] && mv "$N.antes" "$N" || rm -f "$N" /etc/nginx/sites-enabled/unitytech-base; systemctl reload nginx; return 1; fi
}
paso "Puerta de entrada ($DOM)"; puerta

if [ ! -f "/etc/letsencrypt/live/$DOM/fullchain.pem" ]; then
  ip=$(dig -4 +short +time=4 @ns1.anteldata.com.uy "$DOM" A 2>/dev/null | tail -1); yo=$(hostname -I | awk '{print $1}')
  if [ "$ip" = "$yo" ]; then
    certbot certonly --webroot -w "$RAIZ/comun/acme" -d "$DOM" --non-interactive --keep-until-expiring --deploy-hook 'systemctl reload nginx' \
      && puerta || echo "No salió el certificado de $DOM."
  else echo "Falta que $DOM apunte a este servidor ($yo). Hoy: ${ip:-no existe}. Después volver a correr este instalador."; fi
fi

paso "Estado"
docker compose ps --format '{{.Name}}: {{.Status}}'
curl -s -o /dev/null -w "base por adentro: %{http_code}\n" http://127.0.0.1:8000/auth/v1/health || true
