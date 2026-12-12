#!/bin/bash
# Deja la base propia igual que estaba en Supabase en todo lo que una copia no trae. Se puede repetir.
#   bash /srv/unitytech/base/ajustar.sh
#   1. Permisos de los archivos subidos, tiempo real de los documentos y limpieza del historial (extras.sql).
#   2. Ajustes de las cuentas y de la API iguales a los de Supabase:
#        · no se puede crear una cuenta con un número de teléfono (venía prendido de fábrica y sin verificar);
#        · la API busca también en «extensions», como en Supabase;
#        · un correo de cuenta que no dice a dónde volver (el alta de Olumi) vuelve a la app de Olumi, como en Supabase
#          (la copia lo había dejado en la portada, que no sabe recibir ese enlace).
#   3. Asuntos y textos de los correos de las cuentas en castellano (los arma correo.yml; salen cuando esté SMTP_PASS).
#      En el mismo archivo va el ajuste de sesiones de Supabase: el pase de renovar sirve 10 segundos.
# No toca datos. Si cambia un ajuste, reinicia solo ese servicio (unos segundos).
set -euo pipefail
RAIZ=${UT_RAIZ:-/srv/unitytech}; B=$RAIZ/base; S=$B/stack; E=$B/config/.env
[ -f "$E" ] || { echo "Falta la base propia."; exit 1; }
PGP=$(grep -m1 '^POSTGRES_PASSWORD=' "$E" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')
sql() { PGPASSWORD="$PGP" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
paso() { printf '\n== %s\n' "$*"; }

paso "Lo que la copia no trae (archivos, tiempo real, limpieza)"
[ -s "$B/extras.sql" ] || { echo "Falta $B/extras.sql (se baja con: ut actualizar)"; exit 1; }
{ echo 'begin;'; cat "$B/extras.sql"; echo 'commit;'; } | sql
sql -c "select 'reglas de archivos: '||count(*) from pg_policies where schemaname='storage' and tablename='objects'" </dev/null
sql -c "select 'tiempo real publica: '||coalesce(string_agg(schemaname||'.'||tablename,', '),'nada') from pg_publication_tables where pubname='supabase_realtime'" </dev/null
sql -c "select 'tareas programadas: '||string_agg(jobname,', ' order by jobname) from cron.job" </dev/null

paso "Ajustes de las cuentas y de la API"
CAMBIO=""
poner() { local k=$1 v=$2 s=$3; if [ "$(grep -m1 "^$k=" "$E" | cut -d= -f2-)" = "$v" ]; then return 0; fi
  if grep -q "^$k=" "$E"; then sed -i "s|^$k=.*|$k=$v|" "$E"; else printf '%s=%s\n' "$k" "$v" >> "$E"; fi
  echo "   $k=$v"; case " $CAMBIO " in *" $s "*) ;; *) CAMBIO="$CAMBIO $s";; esac; }
poner ENABLE_PHONE_SIGNUP false auth
poner ENABLE_PHONE_AUTOCONFIRM false auth
poner ENABLE_ANONYMOUS_USERS false auth
poner PGRST_DB_EXTRA_SEARCH_PATH public,extensions rest
poner SITE_URL https://unitytech.uy/olumi/app/ auth

paso "Correos de las cuentas en castellano"
# correo.yml se suma a la base (como ut.yml): asuntos y plantillas. Las plantillas se publican con la web, en /correo/.
if [ -s "$B/correo.yml" ]; then
  if ! cmp -s "$B/correo.yml" "$S/correo.yml"; then cp "$B/correo.yml" "$S/correo.yml"; CAMBIO="$CAMBIO auth"; echo "   plantillas y asuntos actualizados"; fi
  if ! grep -q '^COMPOSE_FILE=docker-compose.yml:ut.yml:correo.yml$' "$E"; then sed -i 's|^COMPOSE_FILE=.*|COMPOSE_FILE=docker-compose.yml:ut.yml:correo.yml|' "$E"; CAMBIO="$CAMBIO auth"; fi
fi

if [ -n "$CAMBIO" ]; then
  servicios=$(echo $CAMBIO | tr ' ' '\n' | sort -u | tr '\n' ' ')
  paso "Reinicio de: $servicios"
  ( cd "$S" && docker compose config -q && docker compose up -d $servicios >/dev/null 2>&1 ) || { echo "No pude reiniciar: revisar con «cd $S && docker compose config»"; exit 1; }
  AK=$(grep -m1 '^ANON_KEY=' "$E" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')
  pide() { curl -s -o /dev/null -m 5 -w '%{http_code}' -H "apikey: $AK" "http://127.0.0.1:8000$1"; }
  for i in $(seq 1 30); do [ "$(pide /auth/v1/settings)" = 200 ] && [ "$(pide '/rest/v1/plans?select=id&limit=1')" = 200 ] && break; sleep 2; done
  sql -c "notify pgrst, 'reload schema'" </dev/null
  echo "   cuentas: $(pide /auth/v1/settings) · api: $(pide '/rest/v1/plans?select=id&limit=1')"
  [ "$(pide /auth/v1/settings)" = 200 ] || { echo "LAS CUENTAS NO VOLVIERON: mirar «docker logs supabase-auth | tail»"; exit 1; }
else echo "   ya estaba todo igual"; fi
# a dónde cae un enlace de correo que no trae destino (se prueba con un enlace inválido: no toca ninguna cuenta)
cae=$(curl -s -o /dev/null -m 8 -w '%{redirect_url}' 'http://127.0.0.1:8000/auth/v1/verify?token=prueba&type=signup' | cut -d'#' -f1 | cut -d'?' -f1)
echo "   un correo de cuenta sin destino vuelve a: ${cae:-no contestó}"
[ "$cae" = "https://unitytech.uy/olumi/app/" ] || { echo "TENÍA QUE VOLVER A https://unitytech.uy/olumi/app/"; exit 1; }
echo; echo "Listo."
