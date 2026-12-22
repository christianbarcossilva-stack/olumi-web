# Lo común de la web de Unity Tech y sus productos: lo incluyen la vista previa, el 80 y el 443 (los arma ut-nginx).
# Cada producto vive en su carpeta (/srv/unitytech/<producto>/sitio) y la web lo enlaza: la dirección es la de siempre.
root /srv/unitytech/web/sitio;
index index.html;
charset utf-8;
server_tokens off;
gzip on;
gzip_comp_level 5;
gzip_vary on;
gzip_types text/css text/javascript application/javascript application/json image/svg+xml application/manifest+json model/gltf+json application/wasm;
gzip_min_length 1024;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
# CSP (17/12): qué puede cargar y ejecutar cada página. Los <script> de las páginas son nuestros y van con una llave que cambia
# en cada pedido (nonce, la pone sub_filter abajo); 'strict-dynamic' deja correr lo que esos scripts cargan (motor, pdf.js, mapa).
# Un script metido por un tercero (en un dato, un nombre, un archivo subido) no tiene la llave y no corre.
set $ut_csp "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'";
set $ut_csp "$ut_csp; script-src 'nonce-$request_id' 'strict-dynamic' 'self' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
# atributos on…= : solo los de la app de Olumi (fuentes y «Reintentar»), por su huella exacta; se sacan cuando la app deje de usarlos.
# Los seis del idioma (olumiCambiarIdioma) se sacaron el 20/12 con Olumi 1.66: el idioma pasó al menú común /idiomas.js, sin on…=
set $ut_csp "$ut_csp; script-src-attr 'unsafe-hashes' 'sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc=' 'sha256-9gOBGqEQINNDuds+tkXbNzih6klbz+KeCyxEj4KRLeM='";
set $ut_csp "$ut_csp; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
set $ut_csp "$ut_csp; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://tile.openstreetmap.org; worker-src 'self' blob:";
set $ut_csp "$ut_csp; connect-src 'self' blob: data: wss://$host http://127.0.0.1:47800 https://api.github.com https://n8n.unitytech.uy https://api.open-meteo.com https://nominatim.openstreetmap.org https://router.project-osrm.org";
# 22/12: las betas (motor, Olumi, Ondi) y las páginas sueltas ya no piden nada a Google Fonts, unpkg, jsdelivr ni Open-Meteo (todo sale de
# /letras/, de olumi/<beta|app>/lib/ y de /clima). Lo de afuera sigue permitido SOLO porque /motor/, /olumi/app/ y /ondi/app/ lo piden hasta su
# próximo pase. Después del pase de los tres sacar: fonts.googleapis.com y unpkg…leaflet.css (style-src), fonts.gstatic.com (font-src),
# unpkg…leaflet.js y jsdelivr…zxing (script-src), api.open-meteo.com (connect-src) y el hash de onload «this.media='all'» (script-src-attr).
add_header Content-Security-Policy $ut_csp always;
add_header Strict-Transport-Security "max-age=31536000" always;
add_header Permissions-Policy "camera=(self), microphone=(self), geolocation=(self)" always;
location ~ /\. { deny all; }
# salvo /.well-known/ (security.txt: cómo reportar una falla, RFC 9116)
location ^~ /.well-known/ { default_type text/plain; try_files $uri =404; }
# la app y su configuración no se guardan en caché: cada actualización llega enseguida
location ~ (index\.html|config\.js|sw\.js|manifest\.webmanifest|supabase\.js)$ { expires -1; sub_filter_once off; sub_filter '<script' '<script nonce="$request_id"'; try_files $uri =404; }
# librerías de afuera alojadas acá con la versión en el nombre de la carpeta (lib/leaflet-1.9.4/, lib/zxing-0.21.3/): no cambian nunca;
# una versión nueva va en otra carpeta. «immutable»: ni siquiera al recargar se vuelve a preguntar. (add_header acá deja sin las de arriba: se repite nosniff)
location ~ /lib/[\w.-]+-\d+\.\d+\.\d+/ { expires 1y; add_header Cache-Control immutable; add_header X-Content-Type-Options nosniff always; try_files $uri =404; }
# las librerías del motor 3D no cambian entre versiones: el navegador las guarda un mes
location ~ /lib/[^/]+\.js$ { expires 30d; try_files $uri =404; }
# las letras propias no cambian nunca (las páginas las piden con ?v=: una letra que cambie va con otro número)
location ^~ /letras/ { expires 1y; add_header Cache-Control immutable; add_header X-Content-Type-Options nosniff always; try_files $uri =404; }
# el tiempo de la maqueta (22/12): el navegador le pregunta a /clima y no a Open-Meteo. Este servidor pregunta por todos, con lo justo
# (latitud y longitud con un decimal, ~10 km; nada del usuario: ni cookies, ni dirección, ni navegador) y guarda la respuesta 30 minutos.
# Si Open-Meteo no contesta se da la última guardada; si no hay ninguna, el motor deja el cielo como está.
# La caché (ut_clima) y el límite por equipo (ut_clima_r) se declaran en el nivel http: los pone ut-nginx.
location = /clima {
  set $c_lat ""; set $c_lon "";
  if ($arg_lat ~ "^(?<c_le>-?\d{1,2})(?:\.(?<c_ld>\d)\d*)?$") { set $c_lat "$c_le.${c_ld}0"; }
  if ($arg_lon ~ "^(?<c_oe>-?\d{1,3})(?:\.(?<c_od>\d)\d*)?$") { set $c_lon "$c_oe.${c_od}0"; }
  if ($c_lat = "") { return 400; }
  if ($c_lon = "") { return 400; }
  limit_req zone=ut_clima_r burst=20 nodelay; limit_req_status 429;
  resolver 127.0.0.53 1.1.1.1 valid=300s ipv6=off; resolver_timeout 3s;
  proxy_pass https://api.open-meteo.com/v1/forecast?latitude=$c_lat&longitude=$c_lon&current=weather_code;
  proxy_pass_request_headers off; proxy_pass_request_body off;
  proxy_set_header Host api.open-meteo.com; proxy_set_header Accept "application/json";
  proxy_ssl_server_name on; proxy_ssl_name api.open-meteo.com; proxy_ssl_verify on; proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
  proxy_connect_timeout 4s; proxy_read_timeout 6s;
  proxy_cache ut_clima; proxy_cache_key "$c_lat,$c_lon"; proxy_cache_valid 200 30m; proxy_cache_valid any 1m;
  proxy_cache_lock on; proxy_cache_use_stale error timeout updating http_429 http_500 http_502 http_503 http_504; proxy_cache_background_update on;
  proxy_ignore_headers Cache-Control Expires Set-Cookie Vary; proxy_hide_header Set-Cookie; proxy_hide_header Cache-Control; proxy_hide_header Expires;
  # la app de iPhone de Ondi (capacitor://localhost) también lo pide: dato público, sin credenciales
  proxy_hide_header Access-Control-Allow-Origin; add_header Access-Control-Allow-Origin * always; add_header X-Content-Type-Options nosniff always;
  expires 10m;
}
# js, css y json: si la página los pide con ?v= (cambian de número cuando cambian) se guardan un mes sin volver a preguntar;
# sin ?v= (escenas del motor, muebles) el navegador pregunta cada vez y, si no cambió, el servidor contesta un 304 chiquito
location ~ \.(js|mjs|css|json)$ { expires -1; if ($arg_v) { expires 30d; } try_files $uri =404; }
# imágenes: una semana (se rehacen con el mismo nombre; más largo obligaría a cambiarles el nombre)
location ~* \.(webp|avif|png|jpe?g|svg|ico|gif)$ { expires 7d; try_files $uri =404; }
# Panel de administración (/admin/, 19/12): la página (HTML, JS y CSS) se sirve SOLO a un equipo enrolado con «ut admin-equipo nuevo».
# Ese comando deja en el equipo una cookie ut_equipo (256 bits al azar, HttpOnly, Secure, SameSite=Strict, 90 días) y anota su valor en
# comun/nginx/admin/equipo*.conf (solo root, nunca en el repositorio). Sin esa cookie: 404, igual que una dirección que no existe.
# Adentro siguen la cuenta de administrador, la doble verificación y el aviso de cada entrada (master-1912.sql).
set $ut_admin 0;
include /srv/unitytech/comun/nginx/admin/equipo*.conf;
include /srv/unitytech/comun/nginx/admin/alta*.conf;    # el enlace de un solo uso (10 minutos) mientras se enrola un equipo
location = /admin { if ($ut_admin != 1) { return 404; } return 301 /admin/; }
location ^~ /admin/ {
  if ($ut_admin != 1) { return 404; }
  location ~ /\. { return 404; }
  sub_filter_once off; sub_filter '<script' '<script nonce="$request_id"';
  # sus propias cabeceras (en nginx, poner una en un lugar deja sin las de arriba): CSP más cerrada que la del sitio, nada en caché, fuera de buscadores
  add_header Content-Security-Policy "default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'nonce-$request_id' 'strict-dynamic'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' wss://$host; manifest-src 'none'; worker-src 'none'" always;
  add_header Cache-Control "no-store" always;
  add_header X-Robots-Tag "noindex, nofollow, noarchive" always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy no-referrer always;
  add_header Strict-Transport-Security "max-age=31536000" always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
  try_files $uri $uri/ =404;
}
location = /olumi/app { return 301 /olumi/app/; }
location = /ondi/app { return 301 /ondi/app/; }
location / { sub_filter_once off; sub_filter '<script' '<script nonce="$request_id"'; try_files $uri $uri/ =404; }
# rutas propias de un producto dentro de unitytech.uy (por ejemplo /h/ de Girvo): un archivo por producto
include /srv/unitytech/comun/nginx/rutas/*.conf;
