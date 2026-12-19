#!/bin/bash
# Prueba sincro-1912.sql en un Postgres vacío y aparte (no toca la base de verdad). Arma lo mínimo de la base (auth.users, orgs, members,
# is_platform_admin, docs de Olumi, ondi_sites, ondi_alertas, ondi_equipos_estado, ondi_actividad, ondi_empresas, kliva_licencias), con datos
# inventados, aplica el archivo dos veces seguidas y prueba las caídas como las anota Ondi (ondi-unifi): 30 min (no abre), 70 min (abre),
# vuelve sola (anota y propone cerrar), corte de 8 equipos (un ticket), tope por hora, dos tickets a la vez (números distintos), permisos.
# Al final corre Girvo de verdad (servidor/automatizacion/sincro.mjs) contra esta base (punta-a-punta.mjs).
#   bash servidor/pruebas/sincro/probar-sql.sh      (necesita los programas de Postgres 16: initdb, pg_ctl, psql; y Node 22)
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); SQL=$AQUI/../../supabase/sincro-1912.sql
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/sincro-sql-XXXX); P=${PUERTO:-55441}
chmod 755 "$D"; chown -R postgres "$D" 2>/dev/null || true
como() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
como "$BIN/initdb -D $D/db -A trust -U postgres >/dev/null"
como "$BIN/pg_ctl -D $D/db -o '-p $P -k $D -c listen_addresses= -c max_connections=60' -l $D/log -w start >/dev/null"
trap 'como "$BIN/pg_ctl -D $D/db -m fast stop >/dev/null"; rm -rf "$D"' EXIT
q() { psql -h "$D" -p "$P" -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
A=11111111-1111-4111-8111-111111111111; B=22222222-2222-4222-8222-222222222222
DUE=00000000-0000-4000-8000-0000000000a1; TEC=00000000-0000-4000-8000-0000000000a2; CLI=00000000-0000-4000-8000-0000000000a3; OTRO=00000000-0000-4000-8000-0000000000b1
q <<SQL
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; grant usage on schema auth to authenticated, anon, service_role;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid \$\$;
create table public.orgs (id uuid primary key, name text, plan text default 'gratis', trial_ends timestamptz, founder boolean default false);
create table public.members (org_id uuid, user_id uuid, role text, email text);
create table public.platform_admins (user_id uuid primary key);
create function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public as \$\$ select exists (select 1 from platform_admins where user_id = auth.uid()) \$\$;
create table public.docs (org_id uuid, col text, id text, data jsonb, updated_at timestamptz default now(), primary key (org_id, col, id));
create table public.ondi_sites (org_id uuid, id text, name text, data jsonb default '{}', primary key (org_id, id));
create table public.ondi_empresas (org_id uuid primary key, plan text default 'prueba', activo boolean default true);
create table public.kliva_licencias (id uuid primary key default gen_random_uuid(), org_id uuid, estado text default 'activa');
create table public.ondi_actividad (id bigint generated always as identity primary key, org_id uuid, site_id text, user_id uuid, email text, que text not null, detalle text, created_at timestamptz not null default now());
create table public.ondi_equipos_estado (org_id uuid not null, site_id text not null, uid text not null, silenciado boolean not null default false, primary key (org_id, site_id, uid));
create table public.ondi_alertas (id bigint generated always as identity primary key, org_id uuid not null, site_id text not null, uid text not null, equipo text not null, tipo text, modelo text, ip text,
  estado text not null default 'nueva', desde timestamptz not null default now(), volvio timestamptz, cerrada timestamptz, ticket_id text, ticket_numero text, nota text, avisada timestamptz,
  avisos jsonb not null default '[]', por uuid, actualizado timestamptz not null default now());
create unique index ondi_alertas_abierta on public.ondi_alertas (org_id, site_id, uid) where estado in ('nueva', 'notificada');
create function public.ondi_editor(o uuid) returns boolean language sql stable security definer set search_path = public as \$\$ select exists (select 1 from members where org_id = o and user_id = auth.uid() and role in ('owner', 'admin', 'encargado', 'tecnico')) \$\$;
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
insert into auth.users values ('$DUE', 'duena@ejemplo.uy'), ('$TEC', 'tecnico@ejemplo.uy'), ('$CLI', 'cliente@ejemplo.uy'), ('$OTRO', 'otro@ejemplo.uy');
insert into public.orgs (id, name, plan) values ('$A', 'Instalaciones Demo', 'pro'), ('$B', 'Redes Ejemplo', 'gratis');
insert into public.members values ('$A', '$DUE', 'owner', 'duena@ejemplo.uy'), ('$A', '$TEC', 'tecnico', 'tecnico@ejemplo.uy'), ('$A', '$CLI', 'cliente', 'cliente@ejemplo.uy'), ('$B', '$OTRO', 'owner', 'otro@ejemplo.uy');
insert into public.ondi_empresas (org_id) values ('$A'), ('$B');
insert into public.ondi_sites values ('$A', 's1', 'Parque Norte', '{"olumiCliente": "c1", "direccion": "Ruta 1 km 24"}'), ('$A', 's2', 'Depósito Cerro', '{"olumiCliente": "c4"}'), ('$A', 's3', 'Clínica Prado', '{}'), ('$B', 'x1', 'Galpón Sur', '{}');
-- tickets que ya había: la numeración vieja (Odoo) llega a 127
insert into public.docs (org_id, col, id, data) values ('$A', 'tickets', 'v1', '{"numero": "T-0040", "titulo": "Viejo"}'), ('$A', 'tickets', 'v2', '{"numero": "T-0127", "titulo": "Importado de Odoo"}'),
  ('$A', 'clientes', 'c1', '{"nombre": "Parque Norte"}'), ('$B', 'tickets', 'w1', '{"numero": "T-0003"}');
SQL
echo "== aplico sincro-1912.sql dos veces seguidas"
q -f "$SQL" 2>&1 | grep -v 'already exists, skipping\|does not exist, skipping' || true
q -f "$SQL" >/dev/null 2>&1 && echo "   bien (la segunda vez tampoco falla)"
ok() { echo "   bien · $1"; }; mal() { echo "   MAL · $1"; FALLO=1; }; FALLO=0
como_usuario() { printf "set role authenticated; select set_config('request.jwt.claim.sub', '%s', false);\n%s\n" "$1" "$2" | q 2>&1 | tail -n +2 || true; }
srv() { printf "set role service_role;\n%s\n" "$1" | q 2>&1 || true; }
# una vuelta del cartero, como Girvo (toma lo que toca y llama a la receta de cada nota)
cartero() { srv "select case tipo when 'ondi.equipo.caido' then ut_ondi_caido(id) when 'ondi.equipo.volvio' then ut_ondi_volvio(id) end from ut_eventos_tomar(100);" >/dev/null; }
# una caída como la anota ondi-unifi: la alerta nueva con la hora en que la vio caída
caida() { q -c "insert into ondi_alertas (org_id, site_id, uid, equipo, modelo, ip, desde) values ('$1', '$2', '$3', '$4', 'IPC-2431', '$5', now() - interval '$6 minutes');"; }
id_de() { q -c "select id from ondi_alertas where uid = '$1' order by id desc limit 1;"; }
# Ondi, en su próxima revisión, ve que volvió: si no tenía ticket la cierra, si tenía le pone la hora
vuelve() { q -c "update ondi_alertas set volvio = now(), actualizado = now(), estado = case when estado = 'nueva' then 'cerrada' else estado end, cerrada = case when estado = 'nueva' then now() end where uid = '$1' and volvio is null;"; }
tk() { q -c "select data->>'$2' from docs where org_id = '$A' and col = 'tickets' and id = (select ticket_id from ondi_alertas where uid = '$1' order by id desc limit 1);"; }

echo "== sin la Sincronía prendida no se abre nada"
caida $A s1 'unifi:aa01' 'Cámara portón' '10.0.0.7' 70; cartero
r=$(q -c "select estado from ut_eventos order by id desc limit 1;"); [ "$r" = sin_sincro ] && ok "la nota queda «sin_sincro»" || mal "sin Sincronía dio: $r"
r=$(q -c "select count(*) from docs where col = 'tickets' and org_id = '$A';"); [ "$r" = 2 ] && ok "no hay ticket nuevo" || mal "tickets: $r"
q -c "delete from ondi_alertas; delete from ut_eventos;"

echo "== la dueña la prende desde Ajustes de Ondi (60 min de fábrica)"
r=$(como_usuario $TEC "select ut_sincro_guardar('$A', true);"); echo "$r" | grep -q sin_permiso && ok "un técnico no la puede prender" || mal "técnico dio: $r"
r=$(como_usuario $DUE "select ut_sincro_guardar('$A', true)->'recetas'->'ondi.caido>olumi.ticket';"); [ "$r" = '{"on": true, "min": 60, "tope": 10, "corte": 5}' ] && ok "prendida, con lo de fábrica: $r" || mal "prender dio: $r"
r=$(como_usuario $TEC "select (ut_sincro_ver('$A')->>'activa') || ' ' || (ut_sincro_ver('$A')->>'puede');"); [ "$r" = "true false" ] && ok "el técnico la ve prendida pero no la puede cambiar" || mal "ver técnico: $r"
r=$(como_usuario $CLI "select ut_sincro_ver('$A');"); echo "$r" | grep -q sin_permiso && ok "el cliente no ve nada" || mal "cliente dio: $r"
r=$(como_usuario $OTRO "select ut_sincro_ver('$A');"); echo "$r" | grep -q sin_permiso && ok "otra empresa no ve nada" || mal "otra empresa dio: $r"

echo "== caída de 30 minutos: no abre"
caida $A s1 'unifi:aa01' 'Cámara portón' '10.0.0.7' 30; cartero
r=$(q -c "select estado || ' ' || (resultado->>'accion') || ' ' || (proximo > now() + interval '29 minutes' and proximo < now() + interval '31 minutes') from ut_eventos order by id desc limit 1;")
[ "$r" = "pendiente esperar true" ] && ok "a los 30 min la nota espera hasta la hora de caído" || mal "30 min dio: $r"
vuelve 'unifi:aa01'; q -c "update ut_eventos set proximo = now();"; cartero   # pasa la hora
r=$(q -c "select estado || ' · ' || (resultado->>'motivo') from ut_eventos order by id desc limit 1;"); echo "$r" | grep -q "^ignorado · volvió solo a las [0-2][0-9]:[0-5][0-9], a los 30 min" && ok "volvió antes: $r" || mal "volvió antes dio: $r"
r=$(q -c "select count(*) from docs where col = 'tickets' and org_id = '$A';"); [ "$r" = 2 ] && ok "sin ticket" || mal "tickets: $r"
r=$(q -c "select count(*) from ut_eventos where tipo = 'ondi.equipo.volvio';"); [ "$r" = 0 ] && ok "y como no tenía ticket, «volvió» no anota nada" || mal "notas de volvió: $r"

echo "== caída de 70 minutos: abre el ticket"
caida $A s1 'unifi:aa02' 'Cámara depósito' '10.0.0.8' 70; cartero
r=$(tk 'unifi:aa02' numero); [ "$r" = T-0128 ] && ok "número T-0128 (sigue después del 127 que venía de Odoo)" || mal "número: $r"
r=$(tk 'unifi:aa02' titulo); [ "$r" = "Equipo caído: Cámara depósito · Parque Norte" ] && ok "título: $r" || mal "título: $r"
r=$(q -c "select (data->>'clienteId') || ' ' || (data->>'origen') || ' ' || (data->>'estado') || ' ' || (data#>>'{ondi,site}') || ' ' || (data#>>'{ondi,equipos,0,uid}') || ' ' || (data#>>'{ondi,auto}') from docs where data->>'numero' = 'T-0128';")
[ "$r" = "c1 Ondi nuevo s1 unifi:aa02 true" ] && ok "cliente, origen, estado y el equipo para abrir la maqueta parada en él: $r" || mal "datos: $r"
r=$(tk 'unifi:aa02' descripcion); echo "$r" | grep -q "Cámara depósito (IPC-2431) · IP 10.0.0.8 · caído desde [0-3][0-9]/12 [0-2][0-9]:[0-5][0-9]" && echo "$r" | grep -q "Al cliente no se le avisó nada" && ok "detalle con equipo, IP y hora (24 h)" || mal "detalle: $r"
r=$(q -c "select estado || ' ' || ticket_numero from ondi_alertas where uid = 'unifi:aa02';"); [ "$r" = "notificada T-0128" ] && ok "la alerta de Ondi queda «notificada» con su ticket" || mal "alerta: $r"
r=$(q -c "select count(*) from ondi_actividad where que = 'Ticket automático en Olumi';"); [ "$r" = 1 ] && ok "queda en la actividad de Ondi" || mal "actividad: $r"

echo "== vuelve sola: se anota y se propone cerrar (no se cierra sola)"
vuelve 'unifi:aa02'; cartero
r=$(tk 'unifi:aa02' descripcion); echo "$r" | grep -q "Ondi · Cámara depósito: volvió [0-2][0-9]:[0-5][0-9], estuvo caído 70 min. Ya anda todo: se puede cerrar el ticket." && ok "anotado en el ticket" || mal "anotación: $r"
r=$(q -c "select (data#>>'{ondi,proponerCierre}') || ' ' || (data->>'estado') || ' ' || (data#>>'{ondi,volvieron,0,min}') from docs where data->>'numero' = 'T-0128';"); [ "$r" = "true nuevo 70" ] && ok "propone cerrarlo y sigue abierto (lo cierra una persona)" || mal "propuesta: $r"

echo "== corte general: 8 equipos del mismo lugar en el mismo minuto → un solo ticket"
for i in 1 2 3 4 5 6 7 8; do caida $A s2 "unifi:bb0$i" "Cámara $i" "10.0.1.$i" 65; done
q -c "update ondi_alertas set desde = (select min(desde) from ondi_alertas where site_id = 's2') where site_id = 's2';"   # Ondi los ve caer en la misma revisión
cartero
r=$(q -c "select count(distinct ticket_numero) || ' ' || count(*) from ondi_alertas where site_id = 's2' and estado = 'notificada';"); [ "$r" = "1 8" ] && ok "los 8 con el mismo ticket" || mal "corte: $r"
r=$(tk 'unifi:bb01' titulo); [ "$r" = "Corte general en Depósito Cerro: 8 equipos" ] && ok "$r" || mal "título del corte: $r"
r=$(q -c "select (data->>'tipo') || ' ' || jsonb_array_length(data#>'{ondi,equipos}') from docs where data->>'titulo' like 'Corte general%';"); [ "$r" = "emergencia 8" ] && ok "va como emergencia, con los 8 equipos" || mal "corte datos: $r"
r=$(q -c "select string_agg(resultado->>'accion', ',' order by resultado->>'accion') from ut_eventos where lugar = 's2';"); [ "$r" = "corte,ya_tenia,ya_tenia,ya_tenia,ya_tenia,ya_tenia,ya_tenia,ya_tenia" ] && ok "una nota abre el corte, las otras 7 lo encuentran hecho" || mal "notas del corte: $r"
vuelve 'unifi:bb01'; cartero
r=$(tk 'unifi:bb01' 'ondi'); echo "$r" | grep -q '"proponerCierre": false' && ok "vuelve 1 de 8: se anota pero todavía no propone cerrar" || mal "1 de 8: $r"
for i in 2 3 4 5 6 7 8; do vuelve "unifi:bb0$i"; done; cartero
r=$(q -c "select (data#>>'{ondi,proponerCierre}') || ' ' || jsonb_array_length(data#>'{ondi,volvieron}') from docs where data->>'titulo' like 'Corte general%';"); [ "$r" = "true 8" ] && ok "volvieron los 8: propone cerrarlo" || mal "8 de 8: $r"
echo "== 4 equipos caídos juntos (menos de 5) → un ticket cada uno"
for i in 1 2 3 4; do caida $A s3 "unifi:cc0$i" "Lector $i" "10.0.2.$i" 61; done
q -c "update ondi_alertas set desde = (select min(desde) from ondi_alertas where site_id = 's3') where site_id = 's3';"; cartero
r=$(q -c "select count(distinct ticket_numero) from ondi_alertas where site_id = 's3';"); [ "$r" = 4 ] && ok "4 tickets" || mal "4 caídos: $r"

echo "== dos tickets a la vez: números distintos"
q -c "update ut_sincro set recetas = '{}' where org_id = '$A';"
caida $A s1 'unifi:dd01' 'Switch piso 1' '10.0.3.1' 75; caida $A s3 'unifi:dd02' 'Switch piso 2' '10.0.3.2' 75
E1=$(q -c "select id from ut_eventos where datos->>'uid' = 'unifi:dd01';"); E2=$(q -c "select id from ut_eventos where datos->>'uid' = 'unifi:dd02';")
srv "select ut_ondi_caido($E1);" >/dev/null & srv "select ut_ondi_caido($E2);" >/dev/null &
for i in $(seq 1 10); do como_usuario $TEC "select ut_ticket_numero('$A');" >> "$D/numeros" & done; wait
a=$(tk 'unifi:dd01' numero); b=$(tk 'unifi:dd02' numero)
[ -n "$a" ] && [ -n "$b" ] && [ "$a" != "$b" ] && ok "las dos recetas a la vez: $a y $b" || mal "a la vez: «$a» «$b»"
r=$( (cat "$D/numeros"; q -c "select data->>'numero' from docs where col = 'tickets' and org_id = '$A';") | sort | uniq -d | wc -l); [ "$r" = 0 ] && ok "y 10 tickets de Olumi pedidos al mismo tiempo: ningún número repetido en toda la empresa" || mal "repetidos: $r"
r=$(como_usuario $TEC "select ut_ticket_numero('$B');"); echo "$r" | grep -q sin_permiso && ok "un técnico no saca números de otra empresa" || mal "otra empresa dio: $r"
r=$(como_usuario $CLI "select ut_ticket_numero('$A');"); echo "$r" | grep -q sin_permiso && ok "el cliente no saca números" || mal "cliente dio: $r"
q -c "insert into docs (org_id, col, id, data) values ('$A', 'tickets', 'nav', '{\"numero\": \"T-0500\"}');"
r=$(como_usuario $TEC "select ut_ticket_numero('$A');"); [ "$r" = T-0501 ] && ok "si Olumi guardó uno más alto sin pedir número, sigue desde ahí: $r" || mal "más alto dio: $r"

echo "== el botón «Abrir ticket en Olumi» de la alerta usa el mismo contador"
caida $A s1 'unifi:ee01' 'NVR' '10.0.4.1' 3; ID=$(id_de 'unifi:ee01')
r=$(como_usuario $TEC "select ondi_alerta_ticket($ID, 'Lo vio el técnico');"); [ "$r" = T-0502 ] && ok "botón: $r" || mal "botón dio: $r"
r=$(tk 'unifi:ee01' ondi); echo "$r" | grep -q '"auto": false' && ok "queda marcado como abierto por una persona" || mal "auto: $r"
q -c "update ut_eventos set proximo = now() where datos->>'uid' = 'unifi:ee01';"; cartero
r=$(q -c "select resultado->>'accion' from ut_eventos where datos->>'uid' = 'unifi:ee01' and tipo = 'ondi.equipo.caido';"); [ "$r" = ya_tenia ] && ok "a la hora, la receta ve que ya tenía ticket y no abre otro" || mal "ya tenía: $r"

echo "== tope por hora (la empresa lo baja a 2) → lo que sigue va a un solo ticket"
como_usuario $DUE "select ut_sincro_guardar('$A', true, 'ondi.caido>olumi.ticket', '{\"tope\": 2}');" >/dev/null
q -c "update ut_eventos set hecho = now() - interval '2 hours' where resultado->>'accion' in ('ticket', 'corte');"   # lo de antes es de otra hora
for i in 1 2 3 4; do caida $A s1 "unifi:ff0$i" "Cámara pasillo $i" "10.0.5.$i" "$((60 + i * 3))"; cartero; done
r=$(q -c "select string_agg(resultado->>'accion', ',' order by id) from ut_eventos where datos->>'uid' like 'unifi:ff%';"); [ "$r" = "ticket,ticket,tope,tope" ] && ok "2 tickets y después se juntan: $r" || mal "tope dio: $r"
r=$(q -c "select count(distinct ticket_numero) from ondi_alertas where uid in ('unifi:ff03', 'unifi:ff04');"); [ "$r" = 1 ] && ok "el 3.º y el 4.º en el mismo ticket" || mal "tope ticket: $r"
r=$(tk 'unifi:ff04' titulo); [ "$r" = "Muchas caídas a la vez: 2 equipos sin ticket propio" ] && ok "$r" || mal "título tope: $r"

echo "== lo que no abre ticket"
como_usuario $DUE "select ut_sincro_guardar('$A', true, 'ondi.caido>olumi.ticket', '{\"tope\": 50}');" >/dev/null
q -c "insert into ondi_equipos_estado values ('$A', 's1', 'unifi:gg01', true);"; caida $A s1 'unifi:gg01' 'Cámara silenciada' '10.0.6.1' 90; cartero
r=$(q -c "select resultado->>'motivo' from ut_eventos where datos->>'uid' = 'unifi:gg01';"); [ "$r" = "el equipo está silenciado" ] && ok "un equipo silenciado" || mal "silenciado: $r"
q -c "insert into ondi_alertas (org_id, site_id, uid, equipo, desde, avisada) values ('$A', 's1', 'unifi:gg02', 'Ya estaba caído', now() - interval '3 hours', now());"
r=$(q -c "select count(*) from ut_eventos where datos->>'uid' = 'unifi:gg02';"); [ "$r" = 0 ] && ok "uno que ya estaba caído al empezar a monitorear (ni nota)" || mal "ya caído: $r"
caida $B x1 'unifi:hh01' 'Cámara otra empresa' '10.9.0.1' 90; cartero
r=$(q -c "select estado from ut_eventos where org_id = '$B';"); [ "$r" = sin_sincro ] && ok "otra empresa sin Sincronía: nada (aunque la de al lado la tenga)" || mal "otra empresa: $r"
r=$(q -c "select count(*) from docs where org_id = '$B' and col = 'tickets';"); [ "$r" = 1 ] && ok "y su Olumi no se toca" || mal "Olumi de B: $r"
q -c "insert into platform_admins values ('$OTRO');"
r=$(como_usuario $DUE "select ut_sincro_freno(true);"); echo "$r" | grep -q sin_permiso && ok "el freno general no lo toca una empresa" || mal "freno empresa: $r"
como_usuario $OTRO "select ut_sincro_freno(true);" >/dev/null; caida $A s1 'unifi:gg03' 'Con freno' '10.0.6.3' 90; cartero
r=$(q -c "select estado from ut_eventos where datos->>'uid' = 'unifi:gg03';"); [ "$r" = sin_sincro ] && ok "con el freno general puesto no abre nada" || mal "freno: $r"
como_usuario $OTRO "select ut_sincro_freno(false);" >/dev/null; q -c "delete from platform_admins;"

echo "== ajustes: se guardan con límites"
r=$(como_usuario $DUE "select ut_sincro_guardar('$A', true, 'ondi.caido>olumi.ticket', '{\"min\": 1, \"corte\": 999, \"tope\": 0, \"x\": 5}')->'recetas'->'ondi.caido>olumi.ticket';")
[ "$r" = '{"on": true, "min": 5, "tope": 1, "corte": 100}' ] && ok "fuera de rango se ajusta y lo desconocido no se guarda: $r" || mal "límites: $r"
r=$(como_usuario $DUE "select ut_sincro_guardar('$A', true, 'otra.receta', '{}');"); echo "$r" | grep -q receta_desconocida && ok "una receta que no existe no se acepta" || mal "receta rara: $r"
r=$(como_usuario $DUE "select json_array_length(ut_sincro_ver('$A')->'historial') > 0;"); [ "$r" = t ] && ok "el historial muestra lo último que hizo" || mal "historial: $r"

echo "== «Tus apps»"
r=$(como_usuario $DUE "select (x->>'nombre') || ' ' || (x->>'olumi') || ' ' || (x->>'ondi') || ' ' || (x->>'kliva') from json_array_elements(ut_mis_apps()) x;"); [ "$r" = "Instalaciones Demo true true false" ] && ok "$r" || mal "mis apps: $r"
q -c "insert into kliva_licencias (org_id) values ('$A');"
r=$(como_usuario $DUE "select x->>'kliva' from json_array_elements(ut_mis_apps()) x;"); [ "$r" = true ] && ok "con una licencia de Kliva vigente, Kliva también" || mal "kliva: $r"
r=$(como_usuario $CLI "select json_array_length(ut_mis_apps());"); [ "$r" = 0 ] && ok "el cliente de la instaladora no ve el menú" || mal "cliente apps: $r"

echo "== el visitante y la app no tocan lo de adentro"
for f in "ut_sincro_ver('$A')" "ut_sincro_guardar('$A', true)" "ut_ticket_numero('$A')" "ut_mis_apps()" "ut_sincro_freno(false)"; do
  r=$(printf "set role anon;\nselect $f;\n" | q 2>&1 || true); echo "$r" | grep -q "permission denied" && ok "visitante · $f: cerrado" || mal "visitante · $f dio: $r"; done
for f in "ut_ondi_caido(1)" "ut_ondi_volvio(1)" "ut_eventos_tomar(1)" "ut_evento_fin(1, 'hecho')" "ut_evento('$A', 'ondi', 'x', 'y')" "ut_numero_siguiente('$A', 'tickets', 'T')" "ut_eventos_limpiar()"; do
  r=$(como_usuario $DUE "select $f;"); echo "$r" | grep -q "permission denied" && ok "la app · $f: cerrado" || mal "la app · $f dio: $r"; done
r=$(como_usuario $DUE "select count(*) from ut_eventos;"); echo "$r" | grep -q "permission denied" && ok "el buzón no se lee directo" || mal "buzón directo: $r"

echo "== un buzón roto no frena a Ondi"
q -c "alter table ut_eventos rename to ut_eventos_x;"
r=$(caida $A s1 'unifi:zz01' 'Igual se guarda' '10.0.9.1' 1 2>&1; q -c "select count(*) from ondi_alertas where uid = 'unifi:zz01';"); echo "$r" | tail -1 | grep -q '^1$' && ok "la alerta se guardó igual" || mal "buzón roto: $r"
q -c "alter table ut_eventos_x rename to ut_eventos;"

echo "== Girvo de verdad (sincro.mjs) contra esta base"
q -c "delete from ondi_alertas; update ut_sincro set recetas = '{}';"
PGHOST=$D PGPORT=$P node "$AQUI/punta-a-punta.mjs" || FALLO=1
[ $FALLO = 0 ] && echo "TODO BIEN" || { echo "HAY FALLAS"; exit 1; }
