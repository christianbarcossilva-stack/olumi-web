-- Prueba de seguridad-1.66.sql y mfa-datos-1.66.sql sobre base-falsa.sql. Cada renglón dice «bien» o «FALLA».
\pset tuples_only on
\pset format unaligned
create temp table r (t text);
create or replace function pg_temp.ok(c boolean, t text) returns text language sql as $$ select case when c then 'bien   ' else 'FALLA  ' end || t $$;
grant all on r to public;
insert into auth.users values ('11111111-1111-1111-1111-111111111111','ana@demo.uy','{"name":"Ana"}'), ('22222222-2222-2222-2222-222222222222','otro@demo.uy','{}');
-- primer ingreso de la cuenta (Chrome en Mac): no avisa · otra versión de Chrome en la misma Mac: tampoco
insert into auth.sessions (id,user_id,aal,user_agent,ip) values ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','aal1','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36','190.1.2.3');
insert into auth.sessions (id,user_id,aal,user_agent,ip) values ('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','aal1','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/132.0.1.0 Safari/537.36','190.1.2.4');
-- iPhone: la base de cuentas crea la sesión y después le pone el navegador; avisa una sola vez
insert into auth.sessions (id,user_id,aal) values ('aaaaaaaa-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','aal1');
update auth.sessions set user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1', ip='200.40.1.1' where id='aaaaaaaa-0000-0000-0000-000000000003';
update auth.sessions set user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1 X' where id='aaaaaaaa-0000-0000-0000-000000000003';
insert into auth.refresh_tokens (session_id, token) values ('aaaaaaaa-0000-0000-0000-000000000003','r3');
select pg_temp.ok(count(*) = 1 and max(body ->> 'sesion') = 'aaaaaaaa-0000-0000-0000-000000000003', 'un solo pedido de correo, por el iPhone') from net.llamadas;
select pg_temp.ok(count(*) = 2, 'dos equipos conocidos (Mac e iPhone)') from public.equipos_conocidos;
set role service_role;
select pg_temp.ok(public.ingreso_aviso_datos('aaaaaaaa-0000-0000-0000-000000000003') ->> 'email' = 'ana@demo.uy', 'la función del correo recibe el correo de Ana');
select pg_temp.ok(public.ingreso_aviso_datos('aaaaaaaa-0000-0000-0000-000000000003') is null, 'y no puede pedirlo dos veces');
reset role;
set role authenticated;
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal1","session_id":"aaaaaaaa-0000-0000-0000-000000000001"}',false);
select pg_temp.ok(count(*) = 3 and count(*) filter (where actual) = 1 and bool_and(nuevo = (id = 'aaaaaaaa-0000-0000-0000-000000000003')), 'Ana ve sus 3 sesiones, cuál es esta y cuál fue un equipo nuevo') from public.mis_sesiones();
\set ON_ERROR_STOP 0
\set QUIET on
select 'FALLA  el usuario lee la tabla de códigos' from public.mfa_rescate;
select 'FALLA  el usuario pide los datos del correo' where public.ingreso_aviso_datos('aaaaaaaa-0000-0000-0000-000000000003') is null;
select pg_temp.ok(not public.cerrar_sesion('aaaaaaaa-0000-0000-0000-000000000001'), 'no puede cerrar su propia sesión por acá');
select pg_temp.ok(public.cerrar_sesion('aaaaaaaa-0000-0000-0000-000000000003'), 'cierra la del iPhone');
select 'FALLA  crea códigos sin la sesión verificada' where public.mfa_rescate_crear() is not null;
reset role;
select pg_temp.ok(count(*) = 0, 'los pases del iPhone se borraron con su sesión') from auth.refresh_tokens;
insert into auth.mfa_factors (id,user_id,status) values ('ffffffff-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','verified');
set role authenticated;
select pg_temp.ok(count(*) = 0, 'con doble verificación y sesión sin verificar no ve sus sesiones') from public.mis_sesiones();
select pg_temp.ok(not public.cerrar_sesion('aaaaaaaa-0000-0000-0000-000000000002'), 'ni cierra otras');
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal2","session_id":"aaaaaaaa-0000-0000-0000-000000000001"}',false);
create temp table cods as select unnest(public.mfa_rescate_crear()) c;
select pg_temp.ok(count(*) = 10 and count(distinct c) = 10 and bool_and(c ~ '^[0-9a-hjkmnp-tv-z]{5}-[0-9a-hjkmnp-tv-z]{5}$'), '10 códigos distintos del tipo xxxxx-xxxxx') from cods;
select pg_temp.ok((public.mfa_rescate_estado() ->> 'quedan')::int = 10, 'quedan 10');
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal1","session_id":"aaaaaaaa-0000-0000-0000-000000000002"}',false);
select pg_temp.ok(not public.mfa_rescate_usar('zzzzz-zzzzz'), 'un código inventado no sirve');
select pg_temp.ok(public.mfa_rescate_usar(upper(replace((select min(c) from cods), '-', ' '))), 'un código bueno sirve (en mayúsculas y con espacio)');
select pg_temp.ok(not public.mfa_rescate_usar((select max(c) from cods)), 'después no sirve otro: la doble verificación quedó apagada');
reset role;
select pg_temp.ok(count(*) = 0, 'Ana quedó sin doble verificación') from auth.mfa_factors;
insert into auth.mfa_factors (id,user_id,status) values ('ffffffff-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','verified');
set role authenticated;
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal2"}',false);
truncate cods; insert into cods select unnest(public.mfa_rescate_crear());
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal1"}',false);
select pg_temp.ok(count(*) filter (where not x) = 5, '5 códigos malos') from (select public.mfa_rescate_usar('aaaaa-aaaa' || n) x from generate_series(1, 5) n) q;
select 'FALLA  el sexto intento no quedó frenado' where public.mfa_rescate_usar((select min(c) from cods)) is not null;
select null from set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","aal":"aal1"}',false);
select pg_temp.ok(count(*) = 0, 'otra cuenta no ve las sesiones de Ana') from public.mis_sesiones();
select pg_temp.ok(not public.cerrar_sesion('aaaaaaaa-0000-0000-0000-000000000002'), 'ni las cierra');
select pg_temp.ok(public.mfa_rescate_estado() is null, 'ni ve sus códigos');
reset role;
set role anon;
select 'FALLA  un visitante ve sesiones' from public.mis_sesiones();
reset role;
\echo ·· mfa-datos-1.66.sql
\i :datos
set role authenticated;
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal1"}',false);
select pg_temp.ok(count(*) = 0, 'Ana sin el código no lee datos') from public.docs;
select 'FALLA  la base no frena el pedido de Ana sin el código' || public.mfa_pre()::text;
select null from set_config('request.path','/rpc/mfa_rescate_usar',false);
select pg_temp.ok(public.mfa_pre()::text = '', 'pero sí puede entrar con un código de rescate');
select null from set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","aal":"aal2"}',false);
select pg_temp.ok(count(*) = 1, 'con el código lee') from public.docs;
select null from set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","aal":"aal1"}',false);
select null from set_config('request.path','/docs',false);
select pg_temp.ok(count(*) = 1, 'sin doble verificación, sigue igual') from public.docs;
select pg_temp.ok(public.mfa_pre()::text = '', 'y la base no lo frena');
reset role;
