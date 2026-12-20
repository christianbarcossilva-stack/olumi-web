#!/bin/bash
# Prueba servidor/supabase/jornadas-1.67.sql en un Postgres vacío y aparte (no toca la base de verdad). Arma lo mínimo (auth.uid, members, docs
# con las reglas de siempre de personal-1.38 y una regla de lectura del portal del cliente), con datos inventados, aplica el archivo dos veces
# y prueba quién lee, crea, corrige y borra jornadas: técnico, otro técnico, subcontratista, encargado, Administración, cliente.
#   bash servidor/pruebas/jornada/probar-sql.sh      (necesita Postgres 16: initdb, pg_ctl, psql)
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); SQL=$AQUI/../../supabase/jornadas-1.67.sql
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/jornada-sql-XXXX); P=${PUERTO:-55443}
chmod 755 "$D"; chown -R postgres "$D" 2>/dev/null || true
como() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
como "$BIN/initdb -D $D/db -A trust -U postgres >/dev/null"
como "$BIN/pg_ctl -D $D/db -o '-p $P -k $D -c listen_addresses=' -l $D/log -w start >/dev/null"
trap 'como "$BIN/pg_ctl -D $D/db -m fast stop >/dev/null"; rm -rf "$D"' EXIT
q() { psql -h "$D" -p "$P" -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
O=11111111-1111-4111-8111-111111111111
DUE=00000000-0000-4000-8000-0000000000a1; TEC=00000000-0000-4000-8000-0000000000a2; TEC2=00000000-0000-4000-8000-0000000000a3
SUB=00000000-0000-4000-8000-0000000000a4; ENC=00000000-0000-4000-8000-0000000000a5; ADM=00000000-0000-4000-8000-0000000000a6; CLI=00000000-0000-4000-8000-0000000000a7
q <<SQL
create role anon nologin; create role authenticated nologin;
create schema auth; grant usage on schema auth to authenticated, anon;
create function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid \$\$;
create table public.members (org_id uuid, user_id uuid, role text, client_id text);
create table public.docs (org_id uuid, col text, id text, data jsonb, updated_at timestamptz default now(), primary key (org_id, col, id));
alter table public.docs enable row level security;
grant usage on schema public to anon, authenticated; grant select, insert, update, delete on public.docs to authenticated; grant select on public.members to authenticated;
create function public.rol(o uuid) returns text language sql stable security definer set search_path = public as \$\$ select role from members where org_id = o and user_id = auth.uid() \$\$;
create function public.is_soporte(o uuid) returns boolean language sql stable as \$\$ select false \$\$;
create function public.is_staff(o uuid) returns boolean language sql stable security definer set search_path = public as \$\$ select coalesce(public.rol(o) in ('owner','admin','encargado','ventas','administracion','tecnico','viewer'), false) \$\$;
create function public.is_lead(o uuid) returns boolean language sql stable security definer set search_path = public as \$\$ select coalesce(public.rol(o) in ('owner','admin','encargado'), false) \$\$;
create function public.can_write(o uuid) returns boolean language sql stable security definer set search_path = public as \$\$ select coalesce(public.rol(o) in ('owner','admin','encargado','ventas','administracion','tecnico'), false) \$\$;
create function public.org_has(o uuid, f text) returns boolean language sql stable as \$\$ select true \$\$;
-- lo peor para nosotros: el subcontratista no tiene ninguna regla propia para jornadas (la que trae el archivo es la única)
create function public.sub_can_read(o uuid, c text, i text, d jsonb) returns boolean language sql stable as \$\$ select false \$\$;
create function public.sub_can_save(o uuid, c text, i text, d jsonb) returns boolean language sql stable as \$\$ select false \$\$;
create function public.my_client_id(o uuid) returns text language sql stable security definer set search_path = public as \$\$ select client_id from members where org_id = o and user_id = auth.uid() and role = 'cliente' \$\$;
create function public.client_can_read(o uuid, c text, i text, d jsonb) returns boolean language sql stable as \$\$ select public.my_client_id(o) is not null and c in ('tickets','trabajos') and d->>'clienteId' = public.my_client_id(o) \$\$;
create policy docs_client_read on public.docs for select using (public.client_can_read(org_id, col, id, data));
create policy docs_delete on public.docs for delete using (public.can_write(org_id));
SQL
q -f "$AQUI/../../supabase/personal-1.38.sql" >/dev/null 2>&1 || { echo "personal-1.38.sql no se pudo aplicar"; q -f "$AQUI/../../supabase/personal-1.38.sql"; }
q <<SQL
insert into public.members values ('$O','$DUE','owner',null),('$O','$TEC','tecnico',null),('$O','$TEC2','tecnico',null),('$O','$SUB','subcontratista',null),('$O','$ENC','encargado',null),('$O','$ADM','administracion',null),('$O','$CLI','cliente','c1');
insert into public.docs values ('$O','trabajos','j1','{"clienteId":"c1","titulo":"Visita"}');
SQL
echo "== aplico jornadas-1.67.sql dos veces seguidas"
q -f "$SQL" 2>&1 | grep -v 'does not exist, skipping' || true
q -f "$SQL" >/dev/null 2>&1 && echo "   bien (la segunda vez tampoco falla)"
FALLO=0; ok() { echo "   bien · $1"; }; mal() { echo "   MAL · $1"; FALLO=1; }
usr() { printf "set role authenticated; select set_config('request.jwt.claim.sub', '%s', false);\n%s\n" "$1" "$2" | q 2>&1 | tail -n +2; }
prueba() { local r; r=$(usr "$1" "$2" || true); if [[ "$r" == *ERROR* || "$r" == *error* ]]; then [ "$3" = no ] && ok "$4" || mal "$4 → $r"; else [ "$3" = si ] && ok "$4" || mal "$4 → (pasó) $r"; fi; }
cuenta() { usr "$1" "select count(*) from docs where col = 'jornadas'${2:-};"; }
HOY=2026-12-20; J='{"tec":"%s","fecha":"'$HOY'","inicio":1797760000000,"fin":null,"geoIni":null,"veh":null,"cambios":[],"origen":"app"}'
up() { printf "insert into docs (org_id,col,id,data) values ('$O','jornadas','%s','%s') on conflict (org_id,col,id) do update set data = excluded.data;" "$1" "$2"; }
echo "== crear"
prueba $TEC "$(up ${TEC}_$HOY "$(printf "$J" $TEC)")" si "el técnico crea su jornada (como la app: upsert)"
prueba $TEC "$(up ${TEC2}_$HOY "$(printf "$J" $TEC2)")" no "el técnico NO crea la de un compañero"
prueba $TEC "$(up ${TEC}_2026-12-21 "$(printf "$J" $TEC)")" no "el id tiene que ser tec_fecha"
prueba $SUB "$(up ${SUB}_$HOY "$(printf "$J" $SUB)")" si "el subcontratista crea la suya"
prueba $SUB "$(up ${TEC2}_$HOY "$(printf "$J" $TEC2)")" no "el subcontratista NO crea la de otro"
prueba $ENC "$(up ${TEC2}_$HOY "$(printf "$J" $TEC2)")" si "el encargado crea la de un técnico"
prueba $CLI "$(up ${CLI}_$HOY "$(printf "$J" $CLI)")" no "el cliente no crea jornadas"
echo "== leer"
[ "$(cuenta $TEC)" = 1 ] && ok "el técnico ve solo la suya" || mal "el técnico ve $(cuenta $TEC)"
[ "$(cuenta $SUB)" = 1 ] && ok "el subcontratista ve solo la suya" || mal "el subcontratista ve $(cuenta $SUB)"
[ "$(cuenta $ENC)" = 3 ] && ok "el encargado ve las 3" || mal "el encargado ve $(cuenta $ENC)"
[ "$(cuenta $ADM)" = 3 ] && ok "Administración ve las 3" || mal "Administración ve $(cuenta $ADM)"
[ "$(cuenta $DUE)" = 3 ] && ok "el dueño ve las 3" || mal "el dueño ve $(cuenta $DUE)"
[ "$(cuenta $CLI)" = 0 ] && ok "el cliente no ve ninguna" || mal "el cliente ve $(cuenta $CLI)"
[ "$(usr $CLI "select count(*) from docs where col = 'trabajos';")" = 1 ] && ok "el cliente sigue viendo lo suyo (trabajos)" || mal "el portal se rompió"
[ "$(usr $TEC "select count(*) from docs where col = 'trabajos';")" = 1 ] && ok "el técnico sigue viendo los trabajos" || mal "el técnico no ve trabajos"
echo "== cerrar y corregir"
CI='[{"campo":"inicio","antes":1797760000000,"despues":1797759000000,"por":"%s","at":1797770000000,"motivo":"%s"}]'
prueba $TEC "update docs set data = jsonb_set(data,'{fin}','1797790000000') where col='jornadas' and id='${TEC}_$HOY';" si "el técnico cierra su día (fin sin cambios anotados)"
prueba $TEC "update docs set data = jsonb_set(data,'{fin}','1797791000000') where col='jornadas' and id='${TEC}_$HOY';" no "cambiar una hora que ya estaba sin anotar el motivo NO"
prueba $TEC "update docs set data = data || jsonb_build_object('inicio',1797759000000,'cambios','$(printf "$CI" $TEC '')'::jsonb) where col='jornadas' and id='${TEC}_$HOY';" no "con el motivo vacío NO"
prueba $TEC "update docs set data = data || jsonb_build_object('inicio',1797759000000,'cambios','$(printf "$CI" $ENC 'x')'::jsonb) where col='jornadas' and id='${TEC}_$HOY';" no "a nombre de otro NO"
prueba $TEC "update docs set data = data || jsonb_build_object('inicio',1797759000000,'cambios','$(printf "$CI" $TEC 'Me olvidé')'::jsonb) where col='jornadas' and id='${TEC}_$HOY';" si "el técnico corrige el inicio con motivo"
prueba $TEC "update docs set data = jsonb_set(data,'{cambios}','[]') where col='jornadas' and id='${TEC}_$HOY';" no "borrar lo anotado NO"
prueba $TEC2 "update docs set data = jsonb_set(data,'{veh}','{\"hecha\":true}') where col='jornadas' and id='${TEC}_$HOY';" si "otro técnico no la toca (0 filas, sin error)"
[ "$(usr $DUE "select count(*) from docs where data->>'veh' is null and jsonb_array_length(data->'cambios') = 1 and col='jornadas' and id='${TEC}_$HOY';")" = "1" ] && ok "  … y sigue igual" || mal "otro técnico la cambió"
prueba $ENC "update docs set data = data || jsonb_build_object('fin',1797792000000,'cambios',data->'cambios' || '[{\"campo\":\"fin\",\"antes\":1797790000000,\"despues\":1797792000000,\"por\":\"$ENC\",\"at\":1797800000000,\"motivo\":\"Se quedó a cerrar el rack\"}]'::jsonb) where col='jornadas' and id='${TEC}_$HOY';" si "el encargado corrige la de un técnico con motivo"
[ "$(usr $DUE "select jsonb_array_length(data->'cambios') from docs where col='jornadas' and id='${TEC}_$HOY';")" = 2 ] && ok "  … quedan los 2 cambios anotados" || mal "faltan cambios"
echo "== borrar"
usr $TEC "delete from docs where col='jornadas' and id='${TEC}_$HOY';" >/dev/null || true
[ "$(usr $DUE "select count(*) from docs where col='jornadas' and id='${TEC}_$HOY';")" = 1 ] && ok "el técnico no puede borrar su jornada" || mal "el técnico la borró"
usr $ENC "delete from docs where col='jornadas' and id='${TEC2}_$HOY';" >/dev/null
[ "$(usr $DUE "select count(*) from docs where col='jornadas' and id='${TEC2}_$HOY';")" = 0 ] && ok "el encargado sí puede" || mal "el encargado no pudo borrar"
echo "== otras colecciones siguen igual"
prueba $TEC "insert into docs values ('$O','trabajos','j2','{\"titulo\":\"Nueva\"}');" si "el técnico sigue guardando trabajos"
prueba $TEC "update docs set data = data || '{\"estado\":\"terminado\"}' where col='trabajos' and id='j1';" si "y actualizándolos"
[ $FALLO = 0 ] && echo "jornadas-1.67.sql: todo bien" || { echo "jornadas-1.67.sql: hay cosas MAL"; exit 1; }
