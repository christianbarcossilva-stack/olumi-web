#!/bin/bash
# Seguridad de la base propia y de la puerta de entrada (auditoría del 10/12).
#   bash endurecer.sh           aplica los cambios (prueba nginx antes; si falla, deja lo de antes)
# Qué hace:
#   1. Desde internet solo se llega a lo que usan las apps: /base/auth, rest, storage, functions, realtime y graphql.
#      El panel de Supabase (Studio), /pg y /analytics quedan cerrados (se usan desde adentro del servidor).
#   2. Freno a la fuerza bruta: entrar, códigos de verificación, crear cuenta y recuperar contraseña
#      tienen un tope por dirección IP.
#   3. Los archivos subidos (fotos, planos, PDF) se sirven sin poder ejecutar código: si alguien sube un .html
#      o un .svg con código, el navegador no lo corre (antes la base estaba en otro dominio; ahora es unitytech.uy).
#   4. Encabezados de seguridad en toda la web (HTTPS siempre, sin adivinar tipos, sin meterla en marcos ajenos).
#   5. Cierra la vista previa del puerto 8088.
set -euo pipefail
RAIZ=/srv/unitytech
N=$RAIZ/comun/nginx
R=$N/rutas/base.conf
L=/etc/nginx/conf.d/ut-limites.conf
cp -a "$R" "$R.antes" 2>/dev/null || true
cp -a "$N/sitio.inc" "$N/sitio.inc.antes"
[ -f "$L" ] && cp -a "$L" "$L.antes"

cat > "$L" <<'EOF'
# Unity Tech · topes por IP (los usa comun/nginx/rutas/base.conf)
limit_req_zone $binary_remote_addr zone=ut_entrar:10m rate=10r/m;
limit_req_zone $binary_remote_addr zone=ut_api:20m rate=20r/s;
limit_req_status 429;
# archivos subidos que podrían traer código (html, svg, xml, js): se muestran «en caja», sin ejecutar nada
map $upstream_http_content_type $ut_csp_archivo {
  ~*(html|svg|xml|javascript|ecmascript) "sandbox; default-src 'none'; style-src 'unsafe-inline'";
  default "";
}
EOF

cat > "$R" <<'EOF'
# base propia (Supabase) en https://unitytech.uy/base · servidor/propio/base/endurecer.sh
location = /base { return 404; }
location = /base/ { return 404; }
# entrar, códigos, alta y recuperar: tope por IP contra la fuerza bruta
location ~ ^/base/auth/v1/(token|verify|otp|signup|recover|magiclink|factors/.*/verify|factors/.*/challenge)$ {
  limit_req zone=ut_entrar burst=10 nodelay;
  rewrite ^/base/(.*)$ /$1 break;
  include /srv/unitytech/comun/nginx/base-proxy.inc;
}
# archivos subidos: nunca se ejecutan en unitytech.uy
location ^~ /base/storage/ {
  limit_req zone=ut_api burst=80 nodelay;
  rewrite ^/base/(.*)$ /$1 break;
  include /srv/unitytech/comun/nginx/base-proxy.inc;
    add_header Content-Security-Policy $ut_csp_archivo always;
  add_header X-Content-Type-Options nosniff always;
  add_header Cross-Origin-Resource-Policy same-origin always;
}
# lo que usan las apps
location ~ ^/base/(auth|rest|functions|realtime|graphql)/v1/ {
  limit_req zone=ut_api burst=80 nodelay;
  rewrite ^/base/(.*)$ /$1 break;
  include /srv/unitytech/comun/nginx/base-proxy.inc;
}
# todo lo demás (panel Studio, /pg, /analytics…) queda cerrado desde afuera
location ^~ /base/ { return 404; }
EOF

cat > "$N/base-proxy.inc" <<'EOF'
proxy_pass http://127.0.0.1:8000;
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto https;
proxy_set_header X-Forwarded-Prefix /base;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $http_connection;
proxy_read_timeout 3600s; proxy_send_timeout 3600s;
proxy_buffering off; client_max_body_size 25m;
EOF

# encabezados para toda la web (una sola vez)
if ! grep -q 'ut-seguridad' "$N/sitio.inc"; then
  cat >> "$N/sitio.inc" <<'EOF'
# ut-seguridad (10/12)
add_header Strict-Transport-Security "max-age=31536000" always;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header Content-Security-Policy "frame-ancestors 'self'" always;
add_header Permissions-Policy "camera=(self), microphone=(self), geolocation=(self)" always;
EOF
fi

# vista previa del 8088: ya no hace falta
touch "$N/sin-previa"
"$RAIZ/comun/bin/ut-nginx" >/dev/null 2>&1 || true

if nginx -t 2>/tmp/nginx.err; then
  systemctl reload nginx; echo "nginx: activo con los cambios"
else
  echo "nginx: ERROR, vuelvo a lo de antes"; cat /tmp/nginx.err | tail -3
  [ -f "$R.antes" ] && mv "$R.antes" "$R"; mv "$N/sitio.inc.antes" "$N/sitio.inc"
  if [ -f "$L.antes" ]; then mv "$L.antes" "$L"; else rm -f "$L"; fi
  rm -f "$N/sin-previa"; "$RAIZ/comun/bin/ut-nginx" >/dev/null 2>&1 || true; systemctl reload nginx; exit 1
fi
ufw status | grep -q '8088' && ufw delete allow 8088/tcp >/dev/null 2>&1 || true

echo "== Pruebas"
A=$(grep '^ANON_KEY=' $RAIZ/base/config/.env | cut -d= -f2-)
p() { printf '%-34s %s\n' "$1" "$(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $A" "https://unitytech.uy$1")"; }
p /base/                     # 404 = panel cerrado
p /base/pg/tables            # 404
p /base/auth/v1/settings     # 200
p /base/rest/v1/plans?select=id   # 200
p /base/storage/v1/version   # 200
p /olumi/app/                # 200
p /ondi/app/                 # 200
curl -sI https://unitytech.uy/ | grep -iE 'strict-transport|x-content-type|content-security' || true
echo "Muchos intentos de entrar seguidos (deberían aparecer 429):"
for i in $(seq 1 14); do curl -s -o /dev/null -w '%{http_code} ' -X POST -H "apikey: $A" -H 'Content-Type: application/json' -d '{"email":"prueba-tope@unitytech.uy","password":"no"}' 'https://unitytech.uy/base/auth/v1/token?grant_type=password'; done; echo
