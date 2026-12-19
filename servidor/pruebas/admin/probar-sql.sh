#!/bin/bash
# Prueba admin-1912.sql en un Postgres vacío y aparte (no toca la base de verdad): arma lo mínimo de la base (auth.users, orgs, members,
# is_platform_admin, docs, ondi_empresas, kliva_licencias y billing_events sin la columna app), aplica el archivo dos veces y prueba
# que un administrador ve y anota, que alguien sin permiso no ve nada y que el visitante no puede llamar a nada.
#   bash servidor/pruebas/admin/probar-sql.sh      (necesita los programas de Postgres 16: initdb, pg_ctl, psql)
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); SQL=$AQUI/../../supabase/admin-1912.sql
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/admin-sql-XXXX); P=${PUERTO:-55439}
chown -R postgres "$D" 2>/dev/null || true
como() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
como "$BIN/initdb -D $D/db -A trust -U postgres >/dev/null"
como "$BIN/pg_ctl -D $D/db -o '-p $P -k $D -c listen_addresses=' -l $D/log -w start >/dev/null"
trap 'como "$BIN/pg_ctl -D $D/db -m fast stop >/dev/null"; rm -rf "$D"' EXIT
q() { psql -h "$D" -p "$P" -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
q <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth; grant usage on schema auth to authenticated, anon;
create table auth.users (id uuid primary key, email text, last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.orgs (id uuid primary key, name text, plan text default 'gratis', paid_until timestamptz, trial_ends timestamptz, founder boolean default false, created_at timestamptz default now());
create table public.members (org_id uuid, user_id uuid, role text, email text, display_name text);
create table public.platform_admins (user_id uuid primary key);
create function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from platform_admins where user_id = auth.uid()) $$;
create table public.docs (org_id uuid, id text);
create table public.ondi_empresas (org_id uuid primary key, plan text default 'prueba', activo boolean default true, notas text, created_at timestamptz default now());
create table public.kliva_licencias (id uuid primary key default gen_random_uuid(), org_id uuid, cliente text, plan text, equipos int, hasta timestamptz, estado text default 'activa', creado timestamptz default now());
create table public.billing_events (id bigserial primary key, org_id uuid, created_at timestamptz default now(), kind text, status text, amount numeric, currency text);
grant usage on schema public to anon, authenticated;
insert into auth.users values ('00000000-0000-4000-8000-0000000000a1', 'admin@ejemplo.uy', now()), ('00000000-0000-4000-8000-0000000000b2', 'otro@ejemplo.uy', now() - interval '3 days');
insert into public.platform_admins values ('00000000-0000-4000-8000-0000000000a1');
insert into public.orgs (id, name, plan, paid_until) values
  ('11111111-1111-4111-8111-111111111111', 'Instalaciones Demo', 'pro', now() + interval '10 days'),
  ('22222222-2222-4222-8222-222222222222', 'Redes Ejemplo', 'gratis', null),
  ('33333333-3333-4333-8333-333333333333', 'Accesos Ejemplo', 'gratis', null);
insert into public.members values ('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-0000000000b2', 'owner', 'otro@ejemplo.uy', 'Otro'),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-4000-8000-0000000000b2', 'cliente', null, null);
insert into public.docs values ('11111111-1111-4111-8111-111111111111', 'x');
insert into public.ondi_empresas (org_id, plan) values ('22222222-2222-4222-8222-222222222222', 'pro');
insert into public.kliva_licencias (org_id, cliente, plan, equipos, hasta) values ('33333333-3333-4333-8333-333333333333', 'Accesos Ejemplo', 'pro', 15, now() + interval '30 days');
insert into public.billing_events (org_id, kind, status, amount, currency) values ('11111111-1111-4111-8111-111111111111', 'payment', 'approved', 59.78, 'USD');
SQL
echo "== aplico admin-1912.sql dos veces"
q -f "$SQL" 2>&1 | grep -v 'already exists, skipping' || true; q -f "$SQL" >/dev/null 2>&1; echo "   bien"
ok() { echo "   bien · $1"; }; mal() { echo "   MAL · $1"; FALLO=1; }; FALLO=0
como_usuario() { printf "set role authenticated; select set_config('request.jwt.claim.sub', '%s', false);\n%s\n" "$1" "$2" | q 2>&1 | tail -n +2 || true; }
A=00000000-0000-4000-8000-0000000000a1; B=00000000-0000-4000-8000-0000000000b2
echo "== administrador"
r=$(como_usuario $A "select json_array_length(admin_empresas());"); [ "$r" = 3 ] && ok "admin_empresas: 3 empresas" || mal "admin_empresas dio: $r"
r=$(como_usuario $A "select (x->'olumi'->>'usa') || ',' || coalesce(x->'ondi'->>'plan','-') || ',' || coalesce(x->'kliva'->>'equipos','-') || ',' || (x->>'usuarios') from json_array_elements(admin_empresas()) x order by x->>'nombre';" | tr '\n' ' ')
[ "$r" = "false,-,15,0 true,-,-,1 false,pro,-,0 " ] && ok "qué tiene cada una en Olumi, Ondi y Kliva: $r" || mal "lo de cada app dio: $r"
r=$(como_usuario $A "select admin_anotar('Cambió el plan de Olumi', 'olumi', '11111111-1111-4111-8111-111111111111', '{\"de\":\"gratis\",\"a\":\"pro\"}');"); [ "$r" = 1 ] && ok "admin_anotar anota (id $r)" || mal "admin_anotar dio: $r"
r=$(como_usuario $A "select email || ' · ' || accion || ' · ' || empresa from admin_registro_ver(30);"); [ "$r" = "admin@ejemplo.uy · Cambió el plan de Olumi · Instalaciones Demo" ] && ok "admin_registro_ver: $r" || mal "admin_registro_ver dio: $r"
r=$(como_usuario $A "select count(*) from admin_registro_ver(30, '22222222-2222-4222-8222-222222222222');"); [ "$r" = 0 ] && ok "el registro de otra empresa sale vacío" || mal "registro filtrado dio: $r"
r=$(como_usuario $A "select admin_anotar('x', 'otra');" ); echo "$r" | grep -q app_desconocida && ok "una app que no existe no se anota" || mal "app desconocida dio: $r"
r=$(como_usuario $A "select (x->>'app') || ' ' || (x->>'monto') from json_array_elements(admin_cobros(90)) x;"); [ "$r" = "olumi 59.78" ] && ok "admin_cobros sin la columna app: $r" || mal "admin_cobros dio: $r"
q -c "alter table public.billing_events add column app text not null default 'olumi'; insert into public.billing_events (org_id, app, kind, status, amount, currency) values ('33333333-3333-4333-8333-333333333333', 'kliva', 'payment', 'approved', 120.78, 'USD');"
r=$(como_usuario $A "select string_agg(x->>'app', ',' order by x->>'app') from json_array_elements(admin_cobros(90)) x;"); [ "$r" = "kliva,olumi" ] && ok "admin_cobros con la columna app (cobro-2.0): $r" || mal "admin_cobros con app dio: $r"
r=$(como_usuario $A "select admin_cobro_ajustes() is null;"); [ "$r" = t ] && ok "sin cobro-2.0: admin_cobro_ajustes da vacío" || mal "ajustes sin cobro-2.0 dio: $r"
r=$(como_usuario $A "select admin_set_gracia(25);"); echo "$r" | grep -q falta_cobro_2 && ok "sin cobro-2.0: admin_set_gracia avisa que falta" || mal "set_gracia sin cobro-2.0 dio: $r"
echo "== con cobro-2.0 (cobro_ajustes con gracia 14)"
q -c "create table public.cobro_ajustes (clave text primary key, valor jsonb not null, nota text); alter table public.cobro_ajustes enable row level security; insert into public.cobro_ajustes values ('gracia_dias', '14', 'x'), ('avisos_dias', '[1,5,10]', 'x');"
q -f "$SQL" >/dev/null 2>&1
r=$(como_usuario $A "select admin_cobro_ajustes()->>'gracia_dias';"); [ "$r" = 21 ] && ok "la gracia pasa de 14 a 21 días" || mal "gracia dio: $r"
r=$(como_usuario $A "select admin_set_gracia(30); select admin_cobro_ajustes()->>'gracia_dias';" | tail -1); [ "$r" = 30 ] && ok "admin_set_gracia(30) la cambia" || mal "set_gracia dio: $r"
q -f "$SQL" >/dev/null 2>&1; r=$(como_usuario $A "select admin_cobro_ajustes()->>'gracia_dias';"); [ "$r" = 30 ] && ok "volver a aplicar no pisa los 30" || mal "reaplicar dio: $r"
r=$(como_usuario $A "select count(*) from admin_registro_ver(30) where accion like 'Cambió los días%';"); [ "$r" = 1 ] && ok "el cambio de gracia queda en el registro" || mal "registro de gracia dio: $r"
r=$(como_usuario $A "select admin_set_gracia(0);"); echo "$r" | grep -q dias_fuera_de_rango && ok "0 días no se acepta" || mal "gracia 0 dio: $r"
echo "== alguien que no es administrador"
for f in "admin_empresas()" "admin_cobros(30)" "admin_registro_ver(30)" "admin_anotar('x')" "admin_cobro_ajustes()" "admin_set_gracia(40)"; do
  r=$(como_usuario $B "select $f;"); echo "$r" | grep -q sin_permiso && ok "$f: sin_permiso" || mal "$f dio: $r"; done
r=$(printf "set role authenticated; select set_config('request.jwt.claim.sub', '%s', false);\nselect count(*) from admin_registro;\n" $B | q 2>&1 | tail -1 || true); echo "$r" | grep -q "permission denied" && ok "la tabla del registro no se lee directo" || mal "la tabla dio: $r"
echo "== visitante (anon)"
for f in "admin_empresas()" "admin_cobros(30)" "admin_registro_ver(30)" "admin_anotar('x')" "admin_cobro_ajustes()" "admin_set_gracia(40)"; do
  r=$(printf "set role anon;\nselect $f;\n" | q 2>&1 || true); echo "$r" | grep -q "permission denied" && ok "$f: cerrado" || mal "$f dio: $r"; done
[ $FALLO = 0 ] && echo "TODO BIEN" || { echo "HAY FALLAS"; exit 1; }
