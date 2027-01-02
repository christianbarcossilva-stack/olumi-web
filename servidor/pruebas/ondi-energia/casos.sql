\set ON_ERROR_STOP 1
create function pg_temp.ok(t text, v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'MAL  %', t; end if; end $$;
\set O '''11111111-1111-1111-1111-111111111111'''
\set I '''22222222-2222-2222-2222-222222222222'''
insert into orgs (id, name) values (:O, 'Instaladora de prueba'), ('11111111-1111-1111-1111-111111111112', 'Otra');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'ana@demo.uy'), ('00000000-0000-0000-0000-000000000002', 'otro@demo.uy'), ('00000000-0000-0000-0000-000000000003', 'it@demo.uy');
insert into members (org_id, user_id, role) values (:O, '00000000-0000-0000-0000-000000000001', 'owner'), ('11111111-1111-1111-1111-111111111112', '00000000-0000-0000-0000-000000000002', 'owner');
insert into ondi_sites (org_id, id, name) values (:O, 's1', 'Depósito de prueba');
insert into ondi_accesos (org_id, site_id, user_id) values (:O, 's1', '00000000-0000-0000-0000-000000000003');
insert into ondi_integradores (id, org_id, site_id, token_hash, visto) values (:I, :O, 's1', 'x', now());
insert into ondi_equipos (org_id, site_id, id, marca, tipo, nombre, ip) values (:O, 's1', 'u1', 'otra', 'ups', 'UPS rack', '192.168.1.60'), (:O, 's1', 'c1', 'otra', 'camara', 'Cámara', '192.168.1.61');
create function pg_temp.rep(u jsonb, c jsonb default '[]') returns int language sql as $$ select ondi_energia_reporte('22222222-2222-2222-2222-222222222222', jsonb_build_array(u), c) $$;
create function pg_temp.ab(k text) returns int language sql as $$ select count(*)::int from ondi_alertas where uid = 'ups:u1:' || k and estado = 'nueva' $$;

-- con luz, sin inventar nada
select pg_temp.rep('{"id":"u1","ok":true,"estado":"linea","carga":100,"minutos":46,"modelo":"Prueba"}');
select pg_temp.ok('con luz no hay alertas', (select count(*) = 0 from ondi_alertas) and (select ok and estado = 'linea' and carga = 100 and corte is null from ondi_energia where eq_id = 'u1'));
select pg_temp.rep('{"id":"c1","ok":true,"estado":"linea"}'); select pg_temp.ok('solo las UPS', (select count(*) = 1 from ondi_energia));
-- sin lectura no es normal, y no pierde lo último que se supo
select pg_temp.rep('{"id":"u1","ok":false,"error":"no responde"}'); select pg_temp.ok('sin lectura', (select not ok and error = 'no responde' and carga is null and modelo = 'Prueba' from ondi_energia));
-- corte: una alerta, aunque se repita; y si alguien la cierra, no vuelve a aparecer
select pg_temp.rep(jsonb_build_object('id', 'u1', 'ok', true, 'estado', 'bateria', 'carga', 90, 'minutos', 30, 'corte', now() - interval '9 minutes')) from generate_series(1, 3);
select pg_temp.ok('una sola alerta', pg_temp.ab('corte') = 1 and (select count(*) = 1 from ondi_cortes) and (select tipo = 'energia' and equipo = 'UPS rack · Se cortó la luz' from ondi_alertas where uid = 'ups:u1:corte'));
select pg_temp.rep(jsonb_build_object('id', 'u1', 'ok', false, 'error', 'no responde', 'corte', (select desde from ondi_cortes))); select pg_temp.ok('si deja de contestar, el corte sigue abierto', pg_temp.ab('corte') = 1 and (select hasta is null from ondi_cortes));
select pg_temp.ok('batería baja: una por avisar', pg_temp.rep(jsonb_build_object('id', 'u1', 'ok', true, 'estado', 'baja', 'carga', 10, 'minutos', 4, 'corte', (select desde from ondi_cortes))) = 1);
select pg_temp.ok('dice cuánto queda', (select equipo = 'UPS rack · Batería por agotarse: quedan 4 min' from ondi_alertas where uid = 'ups:u1:baja'));
update ondi_alertas set estado = 'cerrada' where uid like 'ups:%'; select pg_temp.rep(jsonb_build_object('id', 'u1', 'ok', true, 'estado', 'baja', 'corte', (select desde from ondi_cortes)));
select pg_temp.ok('cerrada a mano no vuelve', pg_temp.ab('corte') = 0 and pg_temp.ab('baja') = 0);
-- vuelve la luz
update ondi_alertas set estado = 'nueva' where uid like 'ups:%'; select pg_temp.rep('{"id":"u1","ok":true,"estado":"linea","carga":30,"corte":""}');
select pg_temp.ok('se cierran solas', (select bool_and(estado = 'cerrada' and volvio is not null and nota = 'Volvió la luz') from ondi_alertas) and (select hasta is not null from ondi_cortes));
-- un corte entero que pasó sin internet: queda anotado, sin avisar y una sola vez
select pg_temp.rep('{"id":"u1","ok":true,"estado":"linea"}', jsonb_build_array(jsonb_build_object('id', 'u1', 'desde', '2026-12-20T10:00:00Z', 'hasta', '2026-12-20T11:30:00Z'))) from generate_series(1, 2);
select pg_temp.ok('se cuenta al volver', (select count(*) = 2 from ondi_cortes) and (select count(*) = 1 from ondi_alertas where desde = '2026-12-20T10:00:00Z' and estado = 'cerrada' and avisada is not null));
-- el informe de un mes se toma una sola vez
select pg_temp.ok('se reserva', ondi_informe_tomar(:O, 's1', '2026-12-01')); select pg_temp.ok('y no dos', not ondi_informe_tomar(:O, 's1', '2026-12-15'));
update ondi_informes set estado = 'fallo'; select pg_temp.ok('si falló, se prueba de nuevo', ondi_informe_tomar(:O, 's1', '2026-12-01')); update ondi_informes set estado = 'mandado'; select pg_temp.ok('mandado no se repite', not ondi_informe_tomar(:O, 's1', '2026-12-01'));
update ondi_informes set estado = 'fallo', intentos = 5; select pg_temp.ok('hasta cinco veces', not ondi_informe_tomar(:O, 's1', '2026-12-01')); select pg_temp.ok('otro mes sí', ondi_informe_tomar(:O, 's1', '2027-01-01'));
-- permisos
select id as al from ondi_alertas where uid = 'ups:u1:corte' order by id limit 1 \gset
create function pg_temp.niega(q text) returns void language plpgsql as $$ begin begin execute q; exception when insufficient_privilege then return; end; raise exception 'MAL  lo dejó: %', q; end $$;
set prueba.uid = '00000000-0000-0000-0000-000000000003'; set role authenticated;
select pg_temp.ok('el cliente ve su energía y no los envíos', (select count(*) = 1 from ondi_energia) and (select count(*) = 2 from ondi_cortes) and (select count(*) = 0 from ondi_informes));
select pg_temp.niega($$update ondi_energia set ok = true$$); select pg_temp.niega($$select ondi_energia_reporte('22222222-2222-2222-2222-222222222222', '[]')$$); select pg_temp.niega($$select ondi_informe_tomar('11111111-1111-1111-1111-111111111111', 's1', '2026-11-01')$$);
set prueba.uid = '00000000-0000-0000-0000-000000000002'; select pg_temp.ok('otra empresa no ve nada', (select count(*) = 0 from ondi_energia) and (select count(*) = 0 from ondi_cortes) and (select count(*) = 0 from ondi_informes));
set prueba.uid = '00000000-0000-0000-0000-000000000001'; select pg_temp.ok('la instaladora ve todo', (select count(*) = 1 from ondi_energia) and (select count(*) = 2 from ondi_informes));
-- el ticket dice lo que es
select pg_temp.ok('ticket', ondi_alerta_ticket(:al) like 'T-%'); reset role; select pg_temp.ok('no dice «caído»', (select data->>'titulo' like 'Energía: UPS rack · Se cortó la luz%' and data->>'descripcion' !~ 'caído' from docs));
\echo bien: ondi-1.8.sql
