#!/bin/bash
# Prueba la puerta del panel (/admin/) con un nginx local y el sitio.inc de verdad (no toca el servidor): sin equipo habilitado da 404
# (la página, su JS, su CSS y /admin), «ut admin-equipo nuevo» arma el enlace de un solo uso, abrirlo deja la cookie y se apaga solo,
# con la cookie la página sale con su CSP cerrada y sin caché, una cookie inventada da 404, «borrar» lo saca y un enlace que nadie abre vence.
# Si se le pasa una carpeta, deja además un nginx andando en el puerto $PUERTO (con la base de mentira) para probar el panel en el navegador.
#   bash servidor/pruebas/admin/probar-puerta.sh          (necesita nginx; corre como root)
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$AQUI/../../.." && pwd); P=${PUERTO:-8791}
T=$(mktemp -d /tmp/puerta-XXXX); R=$T/raiz; mkdir -p "$R/comun/nginx" "$R/comun/bin" "$R/web" "$T/logs"
ln -s "$REPO" "$R/web/sitio"; cp "$REPO/servidor/propio/ut-admin-equipo" "$R/comun/bin/"
sed "s#/srv/unitytech#$R#g" "$REPO/servidor/propio/sitio.inc" > "$R/comun/nginx/sitio.inc"
printf "window.OLUMI_CONFIG = { supabaseUrl: 'http://127.0.0.1:1/base', supabaseAnonKey: 'mentira' };\n" > "$T/config-mentira.js"
cat > "$T/nginx.conf" <<C
user root; worker_processes 1; pid $T/nginx.pid; error_log $T/logs/error.log;
events { worker_connections 64; }
http { include /etc/nginx/mime.types; access_log $T/logs/access.log;
  client_body_temp_path $T/tmp1; proxy_temp_path $T/tmp2; fastcgi_temp_path $T/tmp3; uwsgi_temp_path $T/tmp4; scgi_temp_path $T/tmp5;
  server { listen 127.0.0.1:$P;
    # solo para la prueba: la base de mentira en lugar de la de verdad
    location = /olumi/app/config.js { alias $T/config-mentira.js; }
    location = /olumi/app/vendor/supabase.js { alias $AQUI/base-mentira.js; }
    include $R/comun/nginx/sitio.inc; } }
C
NG="nginx -p $T -c $T/nginx.conf"
$NG -t 2>&1 | grep -q 'successful' || { $NG -t; exit 1; }
$NG; trap '$NG -s quit 2>/dev/null; sleep 0.3; [ -n "${QUEDA:-}" ] || rm -rf "$T"' EXIT
export UT_RAIZ=$R UT_RECARGAR="$NG -s reload 2>/dev/null && sleep 0.4" UT_DOMINIO=127.0.0.1:$P
U=http://127.0.0.1:$P; FALLO=0; ok() { echo "   bien · $1"; }; mal() { echo "   MAL · $1"; FALLO=1; }
cod() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
equipo() { "$R/comun/bin/ut-admin-equipo" "$@"; }

echo "== sin ningún equipo habilitado"
for x in /admin/ /admin/admin.js /admin/admin.css /admin /admin/automatizacion/ /admin/.git/config; do [ "$(cod "$U$x")" = 404 ] && ok "$x: 404" || mal "$x dio $(cod "$U$x")"; done
[ "$(cod "$U/")" = 200 ] && [ "$(cod "$U/olumi/")" = 200 ] && ok "el resto del sitio anda igual" || mal "el sitio dio $(cod "$U/")"
diff <(curl -s "$U/admin/") <(curl -s "$U/no-existe-$RANDOM/") >/dev/null && ok "el 404 del panel es igual al de cualquier dirección que no existe" || mal "el 404 del panel se distingue"

echo "== ut admin-equipo nuevo: el enlace de un solo uso"
S=$(UT_SIN_VIGILAR=1 equipo nuevo "Mac de prueba"); C=$(printf '%s' "$S" | grep -oE '/admin/alta/[0-9a-f]{32}' | head -1)
[ -n "$C" ] && ok "dio el enlace ($(printf '%s' "$S" | grep -o 'vence a las [0-9:]*'))" || mal "no dio enlace: $S"
TOK=$(cut -d'|' -f2 "$R/comun/config/admin-equipos"); [ "$(stat -c %a "$R/comun/config/admin-equipos")" = 600 ] && ok "la lista de equipos es solo de root (600)" || mal "permisos de la lista"
[ "$(stat -c %a "$R/comun/nginx/admin")" = 700 ] && ok "la carpeta que lee nginx es solo de root (700)" || mal "permisos de la carpeta"
"$R/comun/bin/ut-admin-equipo" vigilar "${C##*/}" "$TOK" & V=$!
H=$(curl -s -D - -o "$T/alta.html" "$U$C"); echo "$H" | grep -qi "^set-cookie: ut_equipo=$TOK; Path=/admin/; Max-Age=7776000; HttpOnly; Secure; SameSite=Strict" && ok "abrirlo deja la cookie (HttpOnly, Secure, SameSite=Strict, 90 días)" || mal "cookie: $H"
grep -q '<script' "$T/alta.html" && mal "la página del enlace tiene scripts" || ok "la página del enlace no tiene scripts"
wait $V; [ "$(cod "$U$C")" = 404 ] && ok "la segunda vez el enlace da 404 (un solo uso)" || mal "el enlace sigue andando"
equipo lista | grep -q 'habilitado.*se habilitó desde 127.0.0.1' && ok "lista: «Mac de prueba» habilitado, con la IP desde donde se abrió" || mal "lista: $(equipo lista)"

echo "== con la cookie del equipo"
H=$(curl -s -D - -o "$T/admin.html" -b "ut_equipo=$TOK" "$U/admin/")
echo "$H" | head -1 | grep -q 200 && ok "/admin/: 200" || mal "/admin/ con cookie: $(echo "$H" | head -1)"
N=$(echo "$H" | grep -i '^content-security-policy' | grep -oE "nonce-[0-9a-f]+" | head -1); [ -n "$N" ] && grep -q "<script ${N/nonce-/nonce=\"}" "$T/admin.html" && ok "cada <script> lleva la llave de la CSP ($N…)" || mal "nonce: $N"
for h in "content-security-policy: default-src 'none'" "frame-ancestors 'none'" "script-src-attr 'none'" "cache-control: no-store" "x-robots-tag: noindex, nofollow, noarchive" "referrer-policy: no-referrer" "x-content-type-options: nosniff"; do
  echo "$H" | grep -qi "$h" && ok "cabecera: $h" || mal "falta la cabecera: $h"; done
echo "$H" | grep -qi "unpkg\|openstreetmap\|n8n" && mal "la CSP del panel deja cargar cosas de afuera" || ok "la CSP del panel no deja cargar nada de afuera"
[ "$(cod -b "ut_equipo=$TOK" "$U/admin/admin.js?v=2")" = 200 ] && [ "$(cod -b "ut_equipo=$TOK" "$U/admin")" = 301 ] && ok "su JS (200) y /admin → /admin/ (301)" || mal "JS o /admin con cookie"
[ "$(cod -b "ut_equipo=$(openssl rand -hex 32)" "$U/admin/")" = 404 ] && ok "una cookie inventada: 404" || mal "cookie inventada entra"
[ "$(cod -b "ut_equipo=$TOK" "$U/admin/.git/config")" = 404 ] && ok "archivos ocultos: 404 también con la cookie" || mal "archivos ocultos"

if [ -n "${1:-}" ]; then echo "$TOK" > "$1"; QUEDA=1; trap - EXIT; echo "== nginx queda andando en $U (cookie en $1; pararlo: $NG -s quit)"; exit $FALLO; fi

echo "== borrar"
equipo borrar 1 >/dev/null; [ "$(cod -b "ut_equipo=$TOK" "$U/admin/")" = 404 ] && ok "después de «borrar 1», ese equipo ve 404" || mal "borrado y sigue entrando"
echo "== un enlace que nadie abre vence solo"
S=$(UT_SIN_VIGILAR=1 UT_SEGUNDOS=2 equipo nuevo "iPhone"); C=$(printf '%s' "$S" | grep -oE '/admin/alta/[0-9a-f]{32}'); TOK=$(cut -d'|' -f2 "$R/comun/config/admin-equipos")
UT_SEGUNDOS=2 "$R/comun/bin/ut-admin-equipo" vigilar "${C##*/}" "$TOK"
[ "$(cod "$U$C")" = 404 ] && ok "pasado el tiempo, el enlace da 404" || mal "el enlace vencido anda"
equipo lista | grep -q 'Ningún equipo' && ok "y no quedó ningún equipo a medias" || mal "quedó: $(equipo lista)"
[ $FALLO = 0 ] && echo "TODO BIEN" || { echo "HAY FALLAS"; exit 1; }
