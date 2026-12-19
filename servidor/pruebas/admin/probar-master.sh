#!/bin/bash
# Prueba master-1912.sql (y master-aal2-1912.sql) en un Postgres 16 vacío y aparte: no toca la base de verdad. Arma lo mínimo de la base
# (cuentas con sesiones y doble verificación, orgs, Olumi, Ondi, Kliva, Girvo, cobros, tareas programadas y pg_net) con datos inventados,
# aplica admin-1912.sql, sincro-1912.sql y master-1912.sql (este último dos veces seguidas) y prueba la puerta (administrador + aal2 + código
# reciente), el aviso de cada entrada, el registro que no se borra, la torre de control, la línea de una empresa, el rescate y LA LÍNEA de la Sincronía.
#   bash servidor/pruebas/admin/probar-master.sh      (necesita los programas de Postgres 16: initdb, pg_ctl, psql)
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); SB=$AQUI/../../supabase
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/master-sql-XXXX); P=${PUERTO:-55443}
chmod 755 "$D"; chown -R postgres "$D" 2>/dev/null || true
como() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
como "$BIN/initdb -D $D/db -A trust -U postgres >/dev/null"
como "$BIN/pg_ctl -D $D/db -o '-p $P -k $D -c listen_addresses=' -l $D/log -w start >/dev/null"
trap 'como "$BIN/pg_ctl -D $D/db -m fast stop >/dev/null"; rm -rf "$D"' EXIT
q() { psql -h "$D" -p "$P" -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
A=11111111-1111-4111-8111-111111111111; B=22222222-2222-4222-8222-222222222222
ADM=00000000-0000-4000-8000-0000000000a1; DUE=00000000-0000-4000-8000-0000000000a2; S1=5e550000-0000-4000-8000-000000000001; S2=5e550000-0000-4000-8000-000000000002
q <<SQL
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema net; create schema cron;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', last_sign_in_at timestamptz);
create table auth.sessions (id uuid primary key, user_id uuid, created_at timestamptz default now(), updated_at timestamptz default now(), user_agent text, ip inet, aal text, not_after timestamptz, refreshed_at timestamp);
create table auth.mfa_amr_claims (id uuid primary key default gen_random_uuid(), session_id uuid, created_at timestamptz default now(), updated_at timestamptz default now(), authentication_method text);
create function auth.jwt() returns jsonb language sql stable as \$\$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb \$\$;
create function auth.uid() returns uuid language sql stable as \$\$ select nullif(auth.jwt() ->> 'sub', '')::uuid \$\$;
create table net.llamadas (id serial, url text, body jsonb);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as \$\$ insert into net.llamadas (url, body) values (url, body) returning id \$\$;
create table net._http_response (id bigserial, status_code int, error_msg text, timed_out boolean, created timestamptz default now());
create table cron.job (jobid bigint primary key, jobname text, active boolean default true);
create table cron.job_run_details (runid bigserial primary key, jobid bigint, status text, return_message text, start_time timestamptz, end_time timestamptz);
grant usage on schema auth, net to authenticated, anon, service_role;
create table public.orgs (id uuid primary key, name text, plan text default 'gratis', paid_until timestamptz, trial_ends timestamptz, founder boolean default false, created_at timestamptz default now());
create table public.members (org_id uuid, user_id uuid, role text, email text);
create table public.platform_admins (user_id uuid primary key);
create function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public as \$\$ select exists (select 1 from platform_admins where user_id = auth.uid()) \$\$;
create table public.docs (org_id uuid, col text, id text, data jsonb, updated_at timestamptz default now(), primary key (org_id, col, id));
create table public.ondi_sites (org_id uuid, id text, name text, data jsonb default '{}', primary key (org_id, id));
create table public.ondi_empresas (org_id uuid primary key, plan text default 'prueba', activo boolean default true, notas text, created_at timestamptz default now());
create table public.ondi_actividad (id bigint generated always as identity primary key, org_id uuid, site_id text, user_id uuid, email text, que text not null, detalle text, created_at timestamptz not null default now());
create table public.ondi_equipos_estado (org_id uuid not null, site_id text not null, uid text not null, silenciado boolean not null default false, primary key (org_id, site_id, uid));
create table public.ondi_alertas (id bigint generated always as identity primary key, org_id uuid not null, site_id text not null, uid text not null, equipo text not null, tipo text, modelo text, ip text,
  estado text not null default 'nueva', desde timestamptz not null default now(), volvio timestamptz, cerrada timestamptz, ticket_id text, ticket_numero text, nota text, avisada timestamptz,
  avisos jsonb not null default '[]', por uuid, actualizado timestamptz not null default now());
create table public.ondi_integradores (id uuid primary key default gen_random_uuid(), org_id uuid not null, site_id text not null, estado text default 'activo', version text, visto timestamptz, reporte jsonb default '{}');
create function public.ondi_editor(o uuid) returns boolean language sql stable security definer set search_path = public as \$\$ select exists (select 1 from members where org_id = o and user_id = auth.uid() and role in ('owner', 'admin', 'encargado', 'tecnico')) \$\$;
create table public.kliva_licencias (id uuid primary key default gen_random_uuid(), org_id uuid, cliente text, plan text, equipos int, hasta timestamptz, estado text default 'activa', origen text default 'pago', enviada_en timestamptz, creado timestamptz default now());
create table public.billing_events (id bigserial primary key, org_id uuid, created_at timestamptz default now(), kind text, status text, amount numeric, currency text);
create table public.app_errores (id bigint generated always as identity primary key, org_id uuid, app text default 'olumi', mensaje text, vista text, veces int default 1, ultimo timestamptz default now());
create table public.auto_motor (id int primary key default 1, visto timestamptz default now(), version text default '');
create table public.auto_flujos (id uuid primary key default gen_random_uuid(), org_id uuid, receta text default 'dibujo', nombre text default '', prendido boolean default false, archivado boolean default false, actualizado timestamptz default now());
create table public.auto_trabajos (id bigserial primary key, flujo_id uuid, org_id uuid, paso text, datos jsonb default '{}', correr_en timestamptz default now(), intentos int default 0, estado text default 'pendiente', tomado_en timestamptz, error text, creado timestamptz default now());
create table public.auto_ejecuciones (id bigserial primary key, flujo_id uuid, org_id uuid, trabajo_id bigint, paso text, estado text, ms int, detalle jsonb, creado timestamptz default now(), corrida uuid, nodo text);
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
insert into auth.users (id, email) values ('$ADM', 'admin@ejemplo.uy'), ('$DUE', 'duena@ejemplo.uy');
insert into public.platform_admins values ('$ADM');
insert into auth.sessions (id, user_id, user_agent, ip, aal) values ('$S1', '$ADM', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_2) AppleWebKit/605.1.15 Safari/605.1.15', '203.0.113.7', 'aal2'),
  ('$S2', '$DUE', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2) Safari/604.1', '198.51.100.4', 'aal1');
insert into auth.mfa_amr_claims (session_id, authentication_method, updated_at) values ('$S1', 'totp', now() - interval '20 minutes');
insert into public.orgs (id, name, plan) values ('$A', 'Instalaciones Demo', 'pro'), ('$B', 'Redes Ejemplo', 'gratis');
insert into public.members values ('$A', '$DUE', 'owner', 'duena@ejemplo.uy');
insert into public.ondi_empresas (org_id) values ('$A'), ('$B');
insert into public.ondi_sites values ('$A', 's1', 'Parque Norte', '{}');
insert into public.ondi_alertas (org_id, site_id, uid, equipo, ip, desde, volvio, estado) values ('$A', 's1', 'u1', 'Cámara portón', '10.0.0.7', now() - interval '5 hours', now() - interval '4 hours', 'cerrada');
insert into public.ondi_actividad (org_id, que, detalle) values ('$A', 'Cliente nuevo', 'Parque Norte');
insert into public.ondi_integradores (org_id, site_id, version, visto) values ('$A', 's1', '1.5.2', now() - interval '3 hours');
insert into public.kliva_licencias (org_id, cliente, plan, equipos, hasta) values ('$B', 'Redes Ejemplo', 'pro', 15, now() + interval '20 days');
insert into public.billing_events (org_id, kind, status, amount, currency) values ('$A', 'payment', 'approved', 59.78, 'USD'), ('$B', 'payment', 'rejected', 120, 'USD');
insert into public.app_errores (org_id, mensaje, vista, veces) values ('$A', 'No se pudo leer el plano', 'maqueta', 3);
insert into public.docs (org_id, col, id, data) values ('$A', 'entradas', 'e1', '{"canal": "whatsapp", "tipo": "falla", "texto": "TEXTO PRIVADO DEL CLIENTE"}'), ('$A', 'entradas', 'e2', '{"canal": "mail", "tipo": "presupuesto"}'),
  ('$A', 'tickets', 't1', '{"numero": "T-0128", "titulo": "Equipo caído: Cámara portón", "origen": "Ondi"}');
insert into public.auto_flujos (id, org_id, nombre, prendido) values ('f0000000-0000-4000-8000-000000000001', '$A', 'Avisar a la guardia', true);
insert into public.auto_trabajos (flujo_id, org_id, paso, estado, error, creado) values ('f0000000-0000-4000-8000-000000000001', '$A', 'whatsapp', 'error', 'La conexión de WhatsApp está desconectada', now() - interval '2 hours'),
  ('f0000000-0000-4000-8000-000000000001', '$A', 'esperar', 'pendiente', null, now() - interval '1 hour');
update public.auto_trabajos set correr_en = now() - interval '30 minutes' where paso = 'esperar';
insert into public.auto_ejecuciones (flujo_id, org_id, paso, estado, corrida, nodo) values ('f0000000-0000-4000-8000-000000000001', '$A', 'disparo', 'ok', 'c0000000-0000-4000-8000-000000000001', 'disparo'),
  ('f0000000-0000-4000-8000-000000000001', '$A', 'whatsapp', 'error', 'c0000000-0000-4000-8000-000000000001', 'Mandar WhatsApp');
insert into cron.job values (1, 'ondi-revisar', true), (2, 'cobro-avisos', true);
insert into cron.job_run_details (jobid, status, return_message, start_time, end_time) values (1, 'succeeded', '', now() - interval '4 minutes', now() - interval '4 minutes'), (2, 'failed', 'connection refused', now() - interval '3 hours', now() - interval '3 hours');
insert into net._http_response (status_code, error_msg, timed_out) values (200, null, false), (502, null, false);
SQL
ok() { echo "   bien · $1"; }; mal() { echo "   MAL · $1"; FALLO=1; }; FALLO=0
# claims de la llave de la sesión: quién, aal, sesión y amr (el código)
claims() { printf '{"sub":"%s","aal":"%s","session_id":"%s","amr":[{"method":"password","timestamp":%s}]}' "$1" "$2" "$3" "$(date +%s)"; }
yo() { printf "set role authenticated; select set_config('request.jwt.claims', '%s', false);\n%s\n" "$1" "$2" | q 2>&1 | tail -n +2 || true; }
ADM2=$(claims $ADM aal2 $S1); ADM1=$(claims $ADM aal1 $S1); DUE1=$(claims $DUE aal1 $S2)

echo "== sin admin-1912.sql, master-1912.sql no hace nada"
r=$(q -f "$SB/master-1912.sql" 2>&1 || true); echo "$r" | grep -q 'Primero admin-1912.sql' && ok "para y dice qué falta" || mal "sin admin dio: $r"
r=$(q -c "select to_regclass('public.master_avisos') is null and to_regprocedure('public.master_flujo()') is null;"); [ "$r" = t ] && ok "no creó nada" || mal "creó algo: $r"
echo "== aplico admin-1912, sincro-1912 y master-1912 (este dos veces seguidas)"
q -f "$SB/admin-1912.sql" >/dev/null 2>&1; q -f "$SB/sincro-1912.sql" >/dev/null 2>&1
q -f "$SB/master-1912.sql" 2>&1 | grep -v 'already exists, skipping\|does not exist, skipping' || true
q -f "$SB/master-1912.sql" >/dev/null 2>&1 && ok "la segunda vez tampoco falla"
# un poco de buzón: una nota con error, una esperando de más (el cartero no la tomó) y una hecha
q -c "insert into ut_eventos (org_id, app, tipo, clave, estado, resultado, creado) values ('$A', 'ondi', 'ondi.equipo.caido', 'k1', 'error', '{\"error\": \"la base no contestó\"}', now() - interval '1 hour');
      insert into ut_eventos (org_id, app, tipo, clave, proximo) values ('$A', 'ondi', 'ondi.equipo.caido', 'k2', now() - interval '20 minutes');
      insert into ut_eventos (org_id, app, tipo, clave, estado, hecho) values ('$B', 'ondi', 'ondi.equipo.volvio', 'k3', 'hecho', now());"

echo "== la puerta: administrador + doble verificación"
r=$(yo "$DUE1" "select master_flujo();"); echo "$r" | grep -q sin_permiso && ok "quien no es administrador: sin_permiso" || mal "no admin dio: $r"
r=$(yo "$ADM1" "select master_flujo();"); echo "$r" | grep -q falta_doble_verificacion && ok "administrador sin el código (aal1): falta_doble_verificacion" || mal "aal1 dio: $r"
r=$(printf "set role anon;\nselect master_flujo();\n" | q 2>&1 || true); echo "$r" | grep -q "permission denied" && ok "visitante: cerrado" || mal "anon dio: $r"
for f in "master_leer('select 1')" "master_anotar('x')" "master_ok()" "master_entrada_datos(gen_random_uuid())" "master_entrada_anotar()"; do
  r=$(yo "$ADM2" "select $f;"); echo "$r" | grep -q "permission denied" && ok "$f: no se llama desde afuera" || mal "$f dio: $r"; done

echo "== aviso de cada entrada"
r=$(yo "$ADM2" "select (master_entrada()->>'nueva') || ' ' || (master_entrada()->>'nueva');"); [ "$r" = "true false" ] && ok "la primera vez anota y avisa; la segunda no repite" || mal "entrada dio: $r"
r=$(q -c "select count(*) || ' ' || max(url) from net.llamadas;"); [ "$r" = "1 http://api-gw:8000/functions/v1/ingreso-aviso" ] && ok "pidió UN aviso a ingreso-aviso" || mal "llamadas: $r"
r=$(q -c "select ip || ' · ' || (equipo like '%Macintosh%') || ' · ' || con_codigo from admin_registro where accion = 'Entró al panel';"); [ "$r" = "203.0.113.7 · true · true" ] && ok "quedó con la IP y el equipo de la sesión: $r" || mal "registro de la entrada: $r"
T=$(q -c "select body->>'panel' from net.llamadas limit 1;")
r=$(printf "set role service_role;\nselect master_entrada_datos('%s')->>'email';\nselect master_entrada_datos('%s') is null;\n" "$T" "$T" | q 2>&1 | tr '\n' ' '); [ "$r" = "admin@ejemplo.uy t " ] && ok "la función del aviso lee los datos una sola vez" || mal "datos del aviso: $r"
q -c "delete from net.llamadas;"; r=$(yo "$ADM2" "select master_flujo() is not null;"); r2=$(q -c "select count(*) from net.llamadas;")
[ "$r" = t ] && [ "$r2" = 0 ] && ok "en la misma sesión no vuelve a avisar" || mal "misma sesión: $r $r2"

echo "== la torre de control"
F=$(yo "$ADM2" "select master_flujo();")
j() { printf '%s' "$F" | python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }
[ "$(j "d['buzon']['errores'], len(d['buzon']['mal']), sorted(x['motivo'] for x in d['buzon']['mal'])")" = "1 2 ['error', 'espera']" ] && ok "buzón: el error y la que espera de más, con su motivo" || mal "buzón: $(j "d['buzon']")"
[ "$(j "len(d['girvo']['mal']), sorted(x['motivo'] for x in d['girvo']['mal']), d['girvo']['flujos'][0]['errores']")" = "2 ['error', 'espera'] 1" ] && ok "Girvo: el trabajo con error, el que no arrancó y el flujo con su error" || mal "Girvo: $(j "d['girvo']")"
[ "$(j "sorted((x['canal'], x['hoy']) for x in d['entradas'])")" = "[('correo', 1), ('whatsapp', 1)]" ] && ok "entradas de WhatsApp y correo de Olumi" || mal "entradas: $(j "d['entradas']")"
echo "$F" | grep -q 'TEXTO PRIVADO' && mal "la torre muestra el texto de un cliente" || ok "sin el texto de los mensajes"
[ "$(j "sorted(x['estado'] for x in d['cobros'])")" = "['approved', 'rejected']" ] && ok "cobros de Mercado Pago de la semana" || mal "cobros: $(j "d['cobros']")"
[ "$(j "len(d['ondi']['integradores']), d['ondi']['revision'][0]['nombre']")" = "1 ondi-revisar" ] && ok "Ondi: el integrador (último reporte) y la revisión cada 5 min" || mal "Ondi: $(j "d['ondi']")"
[ "$(j "len(d['kliva']), 'visto' in d['kliva'][0]")" = "1 True" ] && ok "Kliva: la licencia con «visto» (columna nueva)" || mal "Kliva: $(j "d['kliva']")"
[ "$(j "d['tareas'][0]['nombre'], d['llamadas']['fallas']")" = "cobro-avisos 1" ] && ok "tareas de la base que fallaron y llamadas a funciones con error" || mal "tareas: $(j "d['tareas'], d['llamadas']")"
[ "$(j "sorted(x['empresa'] for x in d['sincro']), d['solo_unitytech'], d['freno']")" = "['Instalaciones Demo', 'Redes Ejemplo'] True False" ] && ok "la Sincronía de cada empresa, LA LÍNEA en true y sin freno" || mal "sincro: $(j "d['sincro'], d['solo_unitytech']")"
q -c "drop table public.auto_trabajos cascade;" 2>/dev/null; r=$(yo "$ADM2" "select master_flujo()->>'girvo' is null, master_flujo()->>'buzon' is not null;" | tr '\n' ' ')
[ "$r" = "t|t " ] && ok "sin Girvo en la base: esa parte viene vacía y lo demás anda" || mal "sin Girvo: $r"
q -c "create table public.auto_trabajos (id bigserial primary key, flujo_id uuid, org_id uuid, paso text, datos jsonb default '{}', correr_en timestamptz default now(), intentos int default 0, estado text default 'pendiente', tomado_en timestamptz, error text, creado timestamptz default now());
      insert into public.auto_trabajos (flujo_id, org_id, paso, estado, error, creado) values ('f0000000-0000-4000-8000-000000000001', '$A', 'whatsapp', 'error', 'desconectado', now() - interval '2 hours');"

echo "== «Qué le pasó a esta empresa»"
L=$(yo "$ADM2" "select master_empresa('$A');")
k() { printf '%s' "$L" | python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }
[ "$(k "sorted(set(x['app'] for x in d['linea']))")" = "['cuenta', 'girvo', 'olumi', 'ondi', 'panel', 'sincro']" ] && ok "junta panel, cuentas, Olumi, Ondi, Sincronía y Girvo: $(k "len(d['linea'])") cosas" || mal "apps de la línea: $(k "sorted(set(x['app'] for x in d['linea']))")"
echo "$L" | grep -q 'TEXTO PRIVADO' && mal "la línea muestra el texto de un mensaje" || ok "sin el texto de los mensajes (solo «Entró un WhatsApp»)"
[ "$(k "len(d['flujos']), d['sincro']['activa'], len(d['integradores'])")" = "1 False 1" ] && ok "con sus flujos de Girvo, su Sincronía y sus integradores" || mal "estado de la empresa: $(k "d['flujos'], d['sincro']")"
yo "$ADM2" "select master_empresa('$A');" >/dev/null; r=$(q -c "select count(*) from admin_registro where accion = 'Miró lo que le pasó a la empresa';")
[ "$r" = 1 ] && ok "mirarla queda anotado (una vez cada 10 min)" || mal "miradas anotadas: $r"

echo "== rescate: sin el código reciente no se hace nada"
EV=$(q -c "select id from ut_eventos where clave = 'k1';"); TR=$(q -c "select id from auto_trabajos limit 1;")
for f in "master_reintentar('buzon', $EV)" "master_reintentar_todo('girvo')" "master_sincro('$A', true)" "master_freno(true)" "master_sincro_quien(false)" "master_girvo('f0000000-0000-4000-8000-000000000001', false)" "master_peligro('Suspendió Ondi', 'ondi', '$A')"; do
  r=$(yo "$ADM2" "select $f;"); echo "$r" | grep -q pedir_codigo && ok "$f: pide el código" || mal "$f dio: $r"; done
r=$(q -c "select estado from ut_eventos where id = $EV;"); [ "$r" = error ] && ok "nada cambió" || mal "cambió: $r"
q -c "update auth.mfa_amr_claims set updated_at = now() - interval '1 minute';"
echo "== rescate con el código de hace 1 minuto"
r=$(yo "$ADM2" "select master_reintentar('buzon', $EV);"); r2=$(q -c "select estado || ' ' || intentos from ut_eventos where id = $EV;"); [ "$r" = t ] && [ "$r2" = "pendiente 0" ] && ok "reintentar una nota del buzón" || mal "reintentar buzón: $r $r2"
r=$(yo "$ADM2" "select master_reintentar('girvo', $TR);"); r2=$(q -c "select estado || ' ' || coalesce(error, '-') from auto_trabajos where id = $TR;"); [ "$r" = t ] && [ "$r2" = "pendiente -" ] && ok "reintentar un trabajo de Girvo" || mal "reintentar girvo: $r $r2"
q -c "update auto_trabajos set estado = 'error', error = 'x'; insert into auto_trabajos (org_id, paso, estado, error) values ('$B', 'p', 'error', 'y');"
r=$(yo "$ADM2" "select master_reintentar_todo('girvo', '$A');"); [ "$r" = 1 ] && ok "reintentar todo de una empresa: solo los suyos ($r)" || mal "todo de una: $r"
r=$(yo "$ADM2" "select master_reintentar_todo('girvo');"); [ "$r" = 1 ] && ok "reintentar todo: el que quedaba ($r)" || mal "todo: $r"
r=$(yo "$ADM2" "select master_sincro('$A', true);"); r2=$(q -c "select activa from ut_sincro where org_id = '$A';"); [ "$r" = t ] && [ "$r2" = t ] && ok "prender la Sincronía de una empresa" || mal "sincro: $r $r2"
r=$(yo "$ADM2" "select master_freno(true);"); r2=$(q -c "select v from ut_config where k = 'frenada';"); [ "$r2" = true ] && ok "freno general puesto" || mal "freno: $r $r2"
r=$(q -c "select ut_receta_corre('$A', 'ondi.caido>olumi.ticket');"); [ "$r" = f ] && ok "con el freno, las recetas no corren" || mal "receta con freno: $r"
yo "$ADM2" "select master_freno(false);" >/dev/null; r=$(q -c "select ut_receta_corre('$A', 'ondi.caido>olumi.ticket');"); [ "$r" = t ] && ok "soltar el freno: vuelven a correr" || mal "sin freno: $r"
r=$(yo "$ADM2" "select master_girvo('f0000000-0000-4000-8000-000000000001', false);"); r2=$(q -c "select prendido from auto_flujos;"); [ "$r2" = f ] && ok "pausar un flujo de Girvo" || mal "girvo pausa: $r $r2"
r=$(yo "$ADM2" "select master_peligro('Suspendió Ondi', 'ondi', '$A');"); [ -n "$r" ] && ok "lo peligroso de siempre queda anotado antes (id $r)" || mal "peligro: $r"
r=$(q -c "select count(*) from admin_registro where con_codigo and accion <> 'Entró al panel';"); [ "$r" = 9 ] && ok "las 9 acciones quedaron anotadas con «con código»" || mal "anotadas con código: $r"

echo "== LA LÍNEA: la Sincronía la prende solo Unity Tech"
r=$(yo "$DUE1" "select ut_sincro_ver('$B');"); echo "$r" | grep -q sin_permiso && ok "(la dueña de A no ve B)" || mal "ver B: $r"
q -c "insert into members values ('$B', '$DUE', 'owner', 'duena@ejemplo.uy');"
r=$(yo "$DUE1" "select (ut_sincro_ver('$B')->>'puede') || ' ' || (ut_sincro_ver('$B')->>'la_prende');"); [ "$r" = "false unitytech" ] && ok "Ajustes de Ondi sabe que la prende Unity Tech" || mal "ver: $r"
r=$(yo "$DUE1" "select ut_sincro_guardar('$B', true);"); echo "$r" | grep -q la_prende_unitytech && ok "la dueña no la puede prender" || mal "dueña prende: $r"
r=$(yo "$DUE1" "select ut_sincro_guardar('$A', true, 'ondi.caido>olumi.ticket', '{\"min\": 30}')->'recetas'->'ondi.caido>olumi.ticket'->>'min';"); [ "$r" = 30 ] && ok "si ya está prendida, la dueña la ajusta" || mal "ajustar: $r"
r=$(yo "$DUE1" "select (ut_sincro_guardar('$A', false)->>'activa');"); [ "$r" = false ] && ok "y la puede apagar" || mal "apagar: $r"
yo "$ADM2" "select master_sincro_quien(false);" >/dev/null; r=$(yo "$DUE1" "select ut_sincro_guardar('$B', true)->>'activa';"); [ "$r" = true ] && ok "con LA LÍNEA en false, la prende la dueña" || mal "con false: $r"
q -f "$SB/master-1912.sql" >/dev/null 2>&1; r=$(q -c "select v from ut_config where k = 'sincro_solo_unitytech';"); [ "$r" = false ] && ok "volver a aplicar no pisa lo que se eligió" || mal "reaplicar pisó: $r"

echo "== el registro no se borra"
for x in "update admin_registro set accion = 'x'" "delete from admin_registro" "truncate admin_registro"; do
  r=$(q -c "$x;" 2>&1 || true); echo "$r" | grep -q 'no se cambia ni se borra' && ok "$x: no se puede (ni el dueño de la base)" || mal "$x dio: $r"; done
r=$(yo "$ADM2" "select count(*) from admin_registro_ver(30) where ip is not null;"); [ "$r" -ge 10 ] && ok "admin_registro_ver trae la IP y el equipo ($r filas)" || mal "registro_ver: $r"
r=$(yo "$ADM2" "select admin_anotar('Cambió el plan de Olumi', 'olumi', '$A');"); r2=$(q -c "select ip from admin_registro where id = $r;"); [ "$r2" = 203.0.113.7 ] && ok "admin_anotar (admin-1912) ahora guarda la IP" || mal "admin_anotar: $r $r2"

echo "== master-aal2-1912.sql: que toda función de administración pida la doble verificación"
q -f "$SB/master-aal2-1912.sql" >/dev/null 2>&1; q -f "$SB/master-aal2-1912.sql" >/dev/null 2>&1 && ok "se aplica dos veces"
r=$(yo "$ADM1" "select admin_empresas();"); echo "$r" | grep -q sin_permiso && ok "con solo la contraseña (aal1), admin_empresas: sin_permiso" || mal "aal1 admin_empresas: $r"
r=$(yo "$ADM2" "select json_array_length(admin_empresas());"); [ "$r" = 2 ] && ok "con el código (aal2), anda" || mal "aal2 admin_empresas: $r"
r=$(yo "$ADM2" "select is_platform_admin();"); r2=$(yo "$DUE1" "select is_platform_admin();"); [ "$r$r2" = tf ] && ok "is_platform_admin: el administrador sí, la dueña no" || mal "is_platform_admin: $r $r2"
[ $FALLO = 0 ] && echo "TODO BIEN" || { echo "HAY FALLAS"; exit 1; }
