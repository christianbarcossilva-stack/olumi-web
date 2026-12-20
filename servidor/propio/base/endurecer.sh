#!/bin/bash
# La puerta de entrada de la base propia: es el ÚNICO lugar que arma /base en nginx (instalar.sh lo llama al final).
#   bash /srv/unitytech/base/endurecer.sh     aplica (prueba nginx antes; si falla, deja lo de antes). Se puede repetir.
# Qué deja:
#   1. Desde internet solo se llega a lo que usan las apps: /base/auth, rest, storage, functions, realtime y graphql.
#      El panel de Supabase (Studio), /pg y /analytics quedan cerrados (se usan desde adentro del servidor).
#   2. Topes por dirección IP, pensados para que una oficina entera detrás de la misma IP trabaje sin notarlos:
#        entrar con contraseña, códigos y segundo paso   12 por minuto, con 30 de golpe (lo mismo que trae Supabase)
#        lo que manda un correo (alta, recuperar…)        6 por minuto, con 10 de golpe
#        renovar la sesión (lo hace la app sola)          60 por minuto, con 150 de golpe
#        todo lo demás                                    100 por segundo; el exceso espera en fila, no se rechaza
#      El que se pasa recibe un 429 con un mensaje en castellano que las apps pueden mostrar.
#   3. Los archivos subidos (fotos, planos, PDF) nunca ejecutan código en unitytech.uy: un .html o .svg subido
#      se muestra «en caja». Se pueden ver desde las apps del celular (por eso no llevan «same-origin»).
#   4. Cierra la vista previa del puerto 8088.
# Los encabezados de seguridad de toda la web están en servidor/propio/sitio.inc (los instala «ut actualizar»).
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}
N=$RAIZ/comun/nginx
R=$N/rutas/base.conf
P=$N/base-proxy.inc
L=/etc/nginx/conf.d/ut-limites.conf
mkdir -p "$N/rutas"
for f in "$R" "$P" "$L"; do if [ -f "$f" ]; then cp -a "$f" "$f.antes"; else rm -f "$f.antes"; fi; done

cat > "$L" <<'EOF'
# Unity Tech · topes por IP (los usa comun/nginx/rutas/base.conf) · servidor/propio/base/endurecer.sh
# renovar la sesión no cuenta como «entrar»: la app lo hace sola, por cada pestaña y cada usuario
# (ojo: a una zona que ya está andando no se le puede cambiar la clave; si hace falta, se le pone otro nombre)
map $arg_grant_type $ut_ip_entrar  { default $binary_remote_addr; refresh_token ""; }
map $arg_grant_type $ut_ip_renovar { default ""; refresh_token $binary_remote_addr; }
limit_req_zone $ut_ip_entrar       zone=ut_ingreso:10m rate=12r/m;
limit_req_zone $ut_ip_renovar      zone=ut_renovar:10m rate=60r/m;
limit_req_zone $binary_remote_addr zone=ut_correo:10m  rate=6r/m;
limit_req_zone $binary_remote_addr zone=ut_api:20m     rate=100r/s;
limit_req_status 429;
limit_req_log_level warn;
# archivos subidos que podrían traer código (html, svg, xml, js): se muestran «en caja», sin ejecutar nada
map $upstream_http_content_type $ut_csp_archivo {
  ~*(html|svg|xml|javascript|ecmascript) "sandbox; default-src 'none'; style-src 'unsafe-inline'";
  default "";
}
EOF

cat > "$P" <<'EOF'
# cómo se pasa un pedido a la base (127.0.0.1:8000) · servidor/propio/base/endurecer.sh
proxy_pass http://127.0.0.1:8000;
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto https;
proxy_set_header X-Forwarded-Prefix /base;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $http_connection;
proxy_set_header X-Mp-Request-Id $http_x_request_id;   # Envoy cambia x-request-id y Mercado Pago firma con el original
proxy_read_timeout 3600s; proxy_send_timeout 3600s;
proxy_buffering off; client_max_body_size 25m;
error_page 429 = @ut_tope;
EOF

cat > "$R" <<EOF
# base propia (Supabase) en https://unitytech.uy/base · la arma servidor/propio/base/endurecer.sh (no se edita a mano)
location = /base { return 404; }
location = /base/ { return 404; }
# el que se pasa de un tope recibe esto (las apps muestran el mensaje)
location @ut_tope {
  default_type application/json;
  add_header Retry-After 60 always;
  add_header Access-Control-Allow-Origin * always;
  add_header Cache-Control no-store always;
  return 429 '{"code":429,"error_code":"over_request_rate_limit","msg":"Demasiados intentos seguidos. Esperá un minuto y probá de nuevo.","message":"Demasiados intentos seguidos. Esperá un minuto y probá de nuevo."}';
}
# entrar con contraseña, códigos y segundo paso (renovar la sesión tiene su propio tope, más ancho)
location ~ ^/base/auth/v1/(token|verify|factors/[^/]+/(verify|challenge))\$ {
  limit_req zone=ut_ingreso burst=30 nodelay;
  limit_req zone=ut_renovar burst=150 nodelay;
  rewrite ^/base/(.*)\$ /\$1 break;
  include $P;
}
# lo que manda un correo: alta, recuperar contraseña, enlace o código para entrar, reenviar
location ~ ^/base/auth/v1/(signup|recover|magiclink|otp|resend)\$ {
  limit_req zone=ut_correo burst=10 nodelay;
  rewrite ^/base/(.*)\$ /\$1 break;
  include $P;
}
# archivos subidos: nunca se ejecutan en unitytech.uy
location ^~ /base/storage/ {
  limit_req zone=ut_api burst=1000 delay=400;
  rewrite ^/base/(.*)\$ /\$1 break;
  include $P;
  add_header Content-Security-Policy \$ut_csp_archivo always;
  add_header X-Content-Type-Options nosniff always;
  add_header Strict-Transport-Security "max-age=31536000" always;
}
# lo que usan las apps
location ~ ^/base/(auth|rest|functions|realtime|graphql)/v1/ {
  limit_req zone=ut_api burst=1000 delay=400;
  rewrite ^/base/(.*)\$ /\$1 break;
  include $P;
}
# todo lo demás (panel Studio, /pg, /analytics…) queda cerrado desde afuera
location /base/ { return 404; }
EOF

volver() { for f in "$R" "$P" "$L"; do if [ -f "$f.antes" ]; then mv "$f.antes" "$f"; else rm -f "$f"; fi; done; }
# recarga nginx y comprueba que la haya tomado: «nginx -t» puede pasar y la recarga igual ser rechazada
# (por ejemplo, al cambiarle la clave a una zona de topes); en ese caso nginx sigue con lo de antes sin avisar.
EL=/var/log/nginx/error.log
recargar() { local n; n=$(wc -l < "$EL" 2>/dev/null || echo 0); systemctl reload nginx; sleep 3
  if tail -n +"$((n+1))" "$EL" 2>/dev/null | grep -q '\[emerg\]'; then tail -n +"$((n+1))" "$EL" | grep '\[emerg\]' | tail -2 | cut -c1-220; return 1; fi; }
if nginx -t 2>/tmp/nginx.err && recargar; then echo "nginx: activo con los cambios"
else
  echo "nginx: no tomó los cambios, vuelvo a lo de antes"; tail -3 /tmp/nginx.err; volver
  nginx -t >/dev/null 2>&1 && recargar || true; exit 1
fi

# vista previa del 8088: ya no hace falta
if [ ! -e "$N/sin-previa" ]; then touch "$N/sin-previa"; "$RAIZ/comun/bin/ut-nginx" >/dev/null 2>&1 || true; fi
if ufw status 2>/dev/null | grep -q '8088'; then ufw delete allow 8088/tcp >/dev/null 2>&1 || true; fi

echo "== Pruebas"
A=$(grep -m1 '^ANON_KEY=' "$RAIZ/base/config/.env" | cut -d= -f2-)
F=0
p() { local c; c=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -H "apikey: $A" "https://unitytech.uy$1"); if [ "$c" = "$2" ]; then printf '  bien   %-36s %s\n' "$1" "$c"; else printf '  FALLA  %-36s %s (se esperaba %s)\n' "$1" "$c" "$2"; F=1; fi; }
p /base/ 404                           # panel cerrado
p /base/pg/tables 404
p /base/auth/v1/settings 200
p '/base/rest/v1/plans?select=id' 200
p /base/storage/v1/version 200
p /olumi/app/ 200
p /ondi/app/ 200
r=$(for i in $(seq 1 40); do curl -s -o /dev/null -m 10 -w '%{http_code}\n' -X POST -H "apikey: $A" -H 'Content-Type: application/json' -d '{"refresh_token":"prueba-de-tope"}' 'https://unitytech.uy/base/auth/v1/token?grant_type=refresh_token'; done | sort | uniq -c | tr '\n' ' ')
echo "  40 renovaciones de sesión seguidas (ninguna debería dar 429): $r"
case "$r" in *429*) echo "  FALLA  renovar la sesión está chocando con un tope"; F=1;; esac
r=$(for i in $(seq 1 40); do curl -s -o /dev/null -m 10 -w '%{http_code}\n' -X POST -H "apikey: $A" -H 'Content-Type: application/json' -d '{"email":"prueba-tope@unitytech.uy","password":"no"}' 'https://unitytech.uy/base/auth/v1/token?grant_type=password'; done | sort | uniq -c | tr '\n' ' ')
echo "  40 intentos de entrar seguidos (unos 30 pasan y dan 400; el resto, 429): $r"
m=$(curl -s -m 10 -X POST -H "apikey: $A" -H 'Content-Type: application/json' -d '{"email":"prueba-tope@unitytech.uy","password":"no"}' 'https://unitytech.uy/base/auth/v1/token?grant_type=password' | tr -d '\n' | cut -c1-120)
echo "  mensaje del tope: $m"
case "$m" in *over_request_rate_limit*) ;; *) echo "  FALLA  el tope no contesta con el mensaje para las apps"; F=1;; esac
if [ "$F" = 1 ]; then echo "ALGO NO RESPONDE COMO DEBE: vuelvo a lo de antes"; volver; nginx -t >/dev/null 2>&1 && recargar || true; exit 1; fi
rm -f "$R.antes" "$P.antes" "$L.antes"
echo "Listo."
