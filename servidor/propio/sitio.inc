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
# atributos on…= : solo los de la app de Olumi (fuentes, «Reintentar» y el idioma), por su huella exacta; se sacan cuando la app deje de usarlos
set $ut_csp "$ut_csp; script-src-attr 'unsafe-hashes' 'sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc=' 'sha256-9gOBGqEQINNDuds+tkXbNzih6klbz+KeCyxEj4KRLeM=' 'sha256-4YwBJ8UrSJt/ahRZ0FWSsekvG/osPceDVHcXubFdWnI=' 'sha256-bSs6f1UtqE0R0/JDHc5a1gxvEQzZMzHxfoFz+VcFYdo=' 'sha256-voEiabX7Dxd/XeMElMYPnN8pgqvJBKW5zX92nHkLkGs=' 'sha256-Qe85wgw2Mza3yFXtq5j6GWe9ohRz4hZ0pP/UXk/OS/A=' 'sha256-+DHS0y3QIyyq1NCSRxkd/SAotkji2BFOqXbo7PnFeko=' 'sha256-BSEZIXxq7k26Evm1J9blSA5p3UXYFZJ/3xQKtnpIBAM='";
set $ut_csp "$ut_csp; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
set $ut_csp "$ut_csp; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://tile.openstreetmap.org; worker-src 'self' blob:";
set $ut_csp "$ut_csp; connect-src 'self' blob: data: wss://$host http://127.0.0.1:47800 https://api.github.com https://n8n.unitytech.uy https://api.open-meteo.com https://nominatim.openstreetmap.org https://router.project-osrm.org";
add_header Content-Security-Policy $ut_csp always;
add_header Strict-Transport-Security "max-age=31536000" always;
add_header Permissions-Policy "camera=(self), microphone=(self), geolocation=(self)" always;
location ~ /\. { deny all; }
# salvo /.well-known/ (security.txt: cómo reportar una falla, RFC 9116)
location ^~ /.well-known/ { default_type text/plain; try_files $uri =404; }
# la app y su configuración no se guardan en caché: cada actualización llega enseguida
location ~ (index\.html|config\.js|sw\.js|manifest\.webmanifest|supabase\.js)$ { expires -1; sub_filter_once off; sub_filter '<script' '<script nonce="$request_id"'; try_files $uri =404; }
# las librerías del motor 3D no cambian entre versiones: el navegador las guarda un mes
location ~ /lib/[^/]+\.js$ { expires 30d; try_files $uri =404; }
# las letras propias no cambian nunca
location ^~ /letras/ { expires 1y; try_files $uri =404; }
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
