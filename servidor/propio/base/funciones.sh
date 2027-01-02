#!/bin/bash
# Funciones del servidor (avisos, Google Calendar, Mercado Pago, WhatsApp, factura…) en la base propia.
# Copia las funciones del repositorio a stack/volumes/functions, les da sus claves y prende las tareas programadas.
# Se puede volver a correr: no pisa claves.
#
#   curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/base/funciones.sh | bash
#
# Las claves NO están en el repositorio: viven en base/config/funciones.env (solo root).
# Se cargan una por una con:  ut clave NOMBRE   (pide el valor sin mostrarlo)
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}
B=$RAIZ/base
S=$B/stack
F=$S/volumes/functions
CL=$B/config/funciones.env
GIT=https://github.com/christianbarcossilva-stack/olumi-web
paso() { printf '\n== %s\n' "$*"; }
[ -f "$S/docker-compose.yml" ] || { echo "No está la base en $S (primero: instalar.sh)"; exit 1; }

paso "Bajo las funciones del repositorio"
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
git clone -q --depth 1 --filter=blob:none --sparse "$GIT" "$t/r"
git -C "$t/r" sparse-checkout set --no-cone /servidor/propio/base/funciones/ /servidor/propio/base/archivos.sh /servidor/propio/ut
n=0
for d in "$t/r/servidor/propio/base/funciones"/*/; do
  s=$(basename "$d"); case $s in main|hello) continue;; esac
  rm -rf "$F/$s.nueva"; cp -r "$d" "$F/$s.nueva"
  rm -rf "$F/$s"; mv "$F/$s.nueva" "$F/$s"; n=$((n+1))
done
echo "$n funciones copiadas a $F"
install -m 755 "$t/r/servidor/propio/ut" "$RAIZ/comun/bin/ut" && echo "ut al día (trae «ut clave»)"
install -m 700 "$t/r/servidor/propio/base/archivos.sh" "$B/archivos.sh"   # para traer las fotos y planos el 3/1

paso "Claves de las funciones"
if [ ! -f "$CL" ]; then
  echo "# Claves de las funciones de la base propia. Solo root. Se cargan con: ut clave NOMBRE" > "$CL"
fi
chmod 600 "$CL"
# nombres que usan las funciones (las no secretas arrancan con su valor; las secretas, vacías)
grep -v '^#' "$t/r/servidor/propio/base/funciones/CLAVES" | while IFS='|' read -r k v _; do
  [ -n "$k" ] || continue; grep -q "^$k=" "$CL" || printf "%s='%s'\n" "$k" "$v" >> "$CL"
done
cp "$t/r/servidor/propio/base/funciones/CLAVES" "$B/CLAVES"
printf 'cargadas: '; grep -cE "^[A-Z0-9_]+='.+'" "$CL" || true
printf 'faltan:   '; grep -E "^[A-Z0-9_]+=''" "$CL" | cut -d= -f1 | tr '\n' ' '; echo

paso "Las funciones leen sus claves"
if ! grep -q 'funciones.env' "$S/ut.yml"; then
  cat >> "$S/ut.yml" <<EOF
  functions:
    env_file:
      - $CL
EOF
fi
grep -q '^FUNCTIONS_VERIFY_JWT=' "$B/config/.env" || echo 'FUNCTIONS_VERIFY_JWT=false' >> "$B/config/.env"
sed -i 's|^FUNCTIONS_VERIFY_JWT=.*|FUNCTIONS_VERIFY_JWT=false|' "$B/config/.env"   # cada función revisa la sesión adentro, como en Supabase

paso "Reinicio las funciones"
cd "$S"; docker compose up -d --force-recreate functions >/dev/null
for i in $(seq 1 30); do st=$(docker inspect -f '{{.State.Health.Status}}' supabase-edge-functions 2>/dev/null || echo no); [ "$st" = healthy ] && break; sleep 2; done
echo "funciones: $st"

paso "Tareas programadas (las mismas 6 que había en Supabase)"
db() { docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
db <<'SQL'
create extension if not exists pg_net;
create extension if not exists pg_cron;
do $$
declare g text := 'http://api-gw:8000/functions/v1/';   -- por adentro, sin salir a internet
begin
  -- llave de las tareas que no llevan sesión (cobros y correos de ventas): se crea una vez y no sale de la base
  insert into public.ondi_config (k, v) select 'tareas', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    where not exists (select 1 from public.ondi_config where k = 'tareas');
  perform cron.unschedule(jobname) from cron.job where jobname in ('ondi-revisar','olumi-gcal','cobro-avisos','ventas-enviar','ondi-integradores','ondi-trafico','ondi-incendio','ondi-informe');
  perform cron.schedule('ondi-revisar', '*/5 * * * *', format($c$select net.http_post(url := %L,
    headers := jsonb_build_object('Content-Type','application/json','x-ondi-cron',(select v from public.ondi_config where k='cron')),
    body := '{"accion":"revisar"}'::jsonb, timeout_milliseconds := 60000)$c$, g || 'ondi-unifi'));
  perform cron.schedule('olumi-gcal', '*/5 * * * *', format($c$select net.http_post(url := %L,
    headers := jsonb_build_object('Content-Type','application/json','x-gcal-cron',(select v from public.cal_google_cfg where k='cron')),
    body := '{"accion":"todo"}'::jsonb, timeout_milliseconds := 120000)$c$, g || 'gcal'));
  perform cron.schedule('cobro-avisos', '7 12 * * *', format($c$select net.http_post(url := %L,
    headers := jsonb_build_object('Content-Type','application/json','x-ut-tarea',(select v from public.ondi_config where k='tareas')), body := '{}'::jsonb)$c$, g || 'cobro-avisos'));
  perform cron.schedule('ventas-enviar', '*/20 12-20 * * 1-5', format($c$select net.http_post(url := %L,
    headers := jsonb_build_object('Content-Type','application/json','x-ut-tarea',(select v from public.ondi_config where k='tareas')), body := '{}'::jsonb)$c$, g || 'ventas-enviar'));
  perform cron.schedule('ondi-integradores', '*/5 * * * *', 'select public.ondi_integradores_revisar()');
  if to_regprocedure('public.ondi_incendio_revisar()') is not null then perform cron.schedule('ondi-incendio', '* * * * *', 'select public.ondi_incendio_revisar()'); end if;   -- desde ondi-1.7.sql
  -- el informe del mes que sale solo (desde ondi-1.8.sql): el día 1 a las 9:05; el 2 y el 3, solo lo que haya fallado
  if to_regclass('public.ondi_informes') is not null then perform cron.schedule('ondi-informe', '5 12 1-3 * *', format($c$select net.http_post(url := %L,
    headers := jsonb_build_object('Content-Type','application/json','x-ondi-cron',(select v from public.ondi_config where k='cron')),
    body := '{"accion":"mensual"}'::jsonb, timeout_milliseconds := 120000)$c$, g || 'ondi-informe')); end if;
  perform cron.schedule('ondi-trafico', '17 4 * * *', 'select public.ondi_trafico_limpiar()');
end $$;
SQL
db -c "select jobname||' · '||schedule from cron.job order by 1" </dev/null

paso "Prueba"
for s in $(ls "$F"); do [ -f "$F/$s/index.ts" ] || continue; case $s in main|hello) continue;; esac
  c=$(curl -s -o /dev/null -w '%{http_code}' -X OPTIONS "http://127.0.0.1:8000/functions/v1/$s")
  case $c in 000|502|503|504) r="NO RESPONDE ($c)";; 500) r="responde (le falta su clave)";; *) r="responde";; esac; printf '%-16s %s\n' "$s" "$r"; done
echo
echo "Listo. Afuera quedan en https://unitytech.uy/base/functions/v1/<nombre>"
echo "Para cargar una clave:  ut clave NOMBRE    ·    para ver cuáles faltan:  ut clave"
