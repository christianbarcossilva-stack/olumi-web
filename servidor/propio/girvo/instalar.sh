#!/bin/bash
# Girvo (flujos y agentes de Unity Tech, el reemplazo de n8n) en /srv/unitytech/girvo, sobre la base propia.
# Se puede volver a correr: actualiza el código y el esquema, no pisa claves ni datos.
#
#   curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/girvo/instalar.sh -o /tmp/girvo.sh && bash /tmp/girvo.sh
#
# Necesita la base propia instalada y con la copia de Supabase hecha (servidor/propio/base). No tiene claves:
# la llave del motor se genera acá y queda en girvo/config/.env (solo root). Las claves de IA se cargan desde la página.
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}; G=$RAIZ/girvo; B=$RAIZ/base
REPO=christianbarcossilva-stack/olumi-web
paso() { printf '\n== %s\n' "$*"; }

paso "Base propia"
[ -f "$B/config/.env" ] || { echo "Falta la base propia: correr primero servidor/propio/base/instalar.sh"; exit 1; }
# se leen solo las variables que hacen falta (el .env de la base no es un archivo de shell)
getv() { grep -m1 "^$1=" "$B/config/.env" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//'; }
POSTGRES_PASSWORD=$(getv POSTGRES_PASSWORD); SERVICE_ROLE_KEY=$(getv SERVICE_ROLE_KEY); ANON_KEY=$(getv ANON_KEY); SUPABASE_PUBLIC_URL=$(getv SUPABASE_PUBLIC_URL)
[ -n "$POSTGRES_PASSWORD" ] && [ -n "$SERVICE_ROLE_KEY" ] && [ -n "$ANON_KEY" ] || { echo "Faltan claves en $B/config/.env"; exit 1; }
[ "$(docker inspect -f '{{.State.Health.Status}}' supabase-db 2>/dev/null)" = healthy ] || { echo "La base no está andando (supabase-db). Revisar con: ut estado"; exit 1; }
# sql: una consulta suelta (sin tocar la entrada, que si no se come el resto de este script); sqlf: un archivo entero, todo o nada
sql() { PGPASSWORD="$POSTGRES_PASSWORD" docker exec -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q "$@" </dev/null; }
sqlf() { PGPASSWORD="$POSTGRES_PASSWORD" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -1 < "$1"; }
[ "$(sql -Atc "select to_regclass('public.orgs') is not null and to_regprocedure('public.is_platform_admin()') is not null")" = t ] \
  || { echo "La base todavía no tiene los datos de las apps: correr primero $B/copiar.sh"; exit 1; }
echo "lista"

paso "Carpetas y código"
mkdir -p "$G"/{codigo,config,datos,respaldos,caja}; chmod 700 "$G/config" "$G/respaldos"; chown 1000:1000 "$G/caja"; chmod 700 "$G/caja"
t=$(mktemp -d); curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" | tar xz -C "$t" --strip-components=1
[ -f "$t/servidor/automatizacion/motor.mjs" ] && [ -f "$t/girvo/catalogo.json" ] || { echo "La descarga vino incompleta; no se toca nada."; rm -rf "$t"; exit 1; }
rm -rf "$G/codigo.anterior"; [ -d "$G/codigo/servidor" ] && mv "$G/codigo" "$G/codigo.anterior"; mkdir -p "$G/codigo"
mv "$t/servidor" "$t/girvo" "$G/codigo/"; rm -rf "$t"; chmod -R a+rX "$G/codigo"
echo "versión del $(date '+%d/%m %H:%M')"

paso "Tablas de Girvo en la base propia"
if ! sqlf "$G/codigo/servidor/automatizacion/esquema.sql" > "$G/datos/esquema.log" 2>&1; then
  echo "El esquema dio un error y no se aplicó nada (el motor que estaba sigue igual):"; grep -v NOTICE "$G/datos/esquema.log" | tail -12
  [ -d "$G/codigo.anterior" ] && { rm -rf "$G/codigo"; mv "$G/codigo.anterior" "$G/codigo"; }
  exit 1
fi
sql -c "notify pgrst, 'reload schema'"        # que la puerta de la base vea las funciones nuevas sin reiniciarla
echo "$(sql -Atc "select count(*) from information_schema.tables where table_schema='public' and table_name like 'auto\_%'") tablas de Girvo"

paso "Llaves (se generan una vez, no se muestran)"
E=$G/config/.env; touch "$E"; chmod 600 "$E"
poner() { if grep -q "^$1=" "$E"; then sed -i "s|^$1=.*|$1=$2|" "$E"; else printf '%s=%s\n' "$1" "$2" >> "$E"; fi; }
grep -q '^MOTOR_LLAVE=.' "$E" || poner MOTOR_LLAVE "$(openssl rand -hex 32)"   # sin ella no se abren las claves guardadas: va en cada respaldo
poner SUPABASE_URL http://127.0.0.1:8000
poner SUPABASE_SERVICE_KEY "$SERVICE_ROLE_KEY"
poner PUERTO 5700; poner ESCUCHA 127.0.0.1; poner CODIGO_SOCKET /caja/codigo.sock
grep -q '^AVISO_INSTANCIA=' "$E" || poner AVISO_INSTANCIA christian
grep -q '^OLUMI_ENTRADA_URL=' "$E" || poner OLUMI_ENTRADA_URL "${SUPABASE_PUBLIC_URL:-https://unitytech.uy/base}/functions/v1/entrada"
grep -q '^EVOLUTION_URL=' "$E" || poner EVOLUTION_URL http://127.0.0.1:8081
# la página de Girvo habla con la base propia (la llave pública de la base no es secreta: es la misma que usan las apps)
printf 'window.OLUMI_CONFIG = Object.assign({}, window.OLUMI_CONFIG, { supabaseUrl: %s, supabaseAnonKey: %s });\n' \
  "\"${SUPABASE_PUBLIC_URL:-https://unitytech.uy/base}\"" "\"$ANON_KEY\"" > "$G/config/publico.js"; chmod 644 "$G/config/publico.js"; chmod 711 "$G/config"

paso "Motor"
cat > "$G/compose.yml" <<EOF2
# Girvo · lo arma servidor/propio/girvo/instalar.sh. Escucha solo en 127.0.0.1:5700; afuera sale por nginx (/h/ y /girvo/).
# «codigo» corre el JavaScript del paso «Código»: sin red, sin claves y sin nada adentro. El motor le habla por ./caja/codigo.sock.
services:
  motor:
    image: node:22-alpine
    container_name: girvo
    restart: always
    network_mode: host
    working_dir: /app/servidor/automatizacion
    command: ["node", "motor.mjs"]
    env_file: config/.env
    environment: [TZ=America/Montevideo, NODE_ENV=production]
    volumes: ["./codigo:/app:ro", "./caja:/caja"]
    read_only: true
    user: node
    mem_limit: 256m
    pids_limit: 128
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    stop_grace_period: 30s
    depends_on: [codigo]
    healthcheck: { test: ["CMD", "wget", "-qO-", "http://127.0.0.1:5700/salud"], interval: 30s }
  codigo:
    image: node:22-alpine
    container_name: girvo-codigo
    restart: always
    network_mode: none
    working_dir: /app
    command: ["node", "codigo.mjs", "/caja/codigo.sock"]
    volumes: ["./codigo/servidor/automatizacion/codigo.mjs:/app/codigo.mjs:ro", "./caja:/caja"]
    read_only: true
    user: node
    mem_limit: 192m
    cpus: 1
    pids_limit: 64
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
EOF2
cd "$G"; docker compose up -d --force-recreate </dev/null 2>&1 | tail -2
for i in $(seq 1 20); do sleep 2; curl -fs http://127.0.0.1:5700/salud >/dev/null && break; done
curl -fs http://127.0.0.1:5700/salud >/dev/null && echo "motor: en línea" || { echo "motor: no arrancó"; docker logs --tail 20 girvo </dev/null; exit 1; }
sleep 4; echo "latido en la base: $(sql -Atc "select version || ' · ' || to_char(visto at time zone 'America/Montevideo', 'HH24:MI:SS') from auto_motor where id = 1")"

paso "Respaldo"
cat > "$G/respaldar.sh" <<'EOF2'
#!/bin/bash
# Respaldo de Girvo: sus tablas (de la base propia) y la llave del motor, sin la cual no se abren las claves guardadas.
set -euo pipefail
POSTGRES_PASSWORD=$(grep -m1 "^POSTGRES_PASSWORD=" /srv/unitytech/base/config/.env | cut -d= -f2-)
mkdir -p "$SALIDA"; chmod 700 "$SALIDA"
PGPASSWORD="$POSTGRES_PASSWORD" docker exec -e PGPASSWORD supabase-db pg_dump -h 127.0.0.1 -U supabase_admin -d postgres -t 'public.auto_*' | gzip > "$SALIDA/tablas.sql.gz"
cp /srv/unitytech/girvo/config/.env "$SALIDA/motor.env"; chmod 600 "$SALIDA"/*
EOF2
chmod 700 "$G/respaldar.sh"; echo "todas las noches con ut respaldar"

paso "Puerta de entrada"
R=$RAIZ/comun/nginx/rutas/girvo.conf; [ -f "$R" ] && cp "$R" "$R.antes"
cat > "$R" <<'EOF2'
# Girvo · la arma servidor/propio/girvo/instalar.sh
# Un formulario trae su propia política, más cerrada que la del sitio (sin ningún script): un add_header acá deja afuera las del sitio, que le taparían el estilo.
location ^~ /h/ { proxy_pass http://127.0.0.1:5700; proxy_set_header X-Real-IP $remote_addr; client_max_body_size 25m; proxy_read_timeout 60s; add_header Strict-Transport-Security "max-age=31536000" always; }
location = /girvo/config.js { alias /srv/unitytech/girvo/config/publico.js; expires -1; default_type application/javascript; }
EOF2
if nginx -t 2>/dev/null; then systemctl reload nginx; echo "nginx: activo"; else echo "nginx: ERROR, dejo la de antes"; if [ -f "$R.antes" ]; then mv "$R.antes" "$R"; else rm -f "$R"; fi; systemctl reload nginx; exit 1; fi

paso "Listo"
echo "App: https://unitytech.uy/girvo/app/  ·  webhooks: https://unitytech.uy/h/<token>"
echo "Las claves (Claude, Groq, Gemini, WhatsApp, Olumi, correo) se cargan en la página → Conexiones: se cifran en el navegador"
echo "y el motor las prueba solo. Después de cambiar bloques o el motor en el repositorio, volver a correr este instalador."
