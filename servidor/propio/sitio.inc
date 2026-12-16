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
add_header Content-Security-Policy "frame-ancestors 'self'" always;
add_header Strict-Transport-Security "max-age=31536000" always;
add_header Permissions-Policy "camera=(self), microphone=(self), geolocation=(self)" always;
location ~ /\. { deny all; }
# la app y su configuración no se guardan en caché: cada actualización llega enseguida
location ~ (index\.html|config\.js|sw\.js|manifest\.webmanifest|supabase\.js)$ { expires -1; try_files $uri =404; }
# las librerías del motor 3D no cambian entre versiones: el navegador las guarda un mes
location ~ /lib/[^/]+\.js$ { expires 30d; try_files $uri =404; }
# las letras propias no cambian nunca
location ^~ /letras/ { expires 1y; try_files $uri =404; }
# js, css y json: si la página los pide con ?v= (cambian de número cuando cambian) se guardan un mes sin volver a preguntar;
# sin ?v= (escenas del motor, muebles) el navegador pregunta cada vez y, si no cambió, el servidor contesta un 304 chiquito
location ~ \.(js|mjs|css|json)$ { expires -1; if ($arg_v) { expires 30d; } try_files $uri =404; }
# imágenes: una semana (se rehacen con el mismo nombre; más largo obligaría a cambiarles el nombre)
location ~* \.(webp|avif|png|jpe?g|svg|ico|gif)$ { expires 7d; try_files $uri =404; }
location = /olumi/app { return 301 /olumi/app/; }
location = /ondi/app { return 301 /ondi/app/; }
location / { try_files $uri $uri/ =404; }
# rutas propias de un producto dentro de unitytech.uy (por ejemplo /h/ de Girvo): un archivo por producto
include /srv/unitytech/comun/nginx/rutas/*.conf;
