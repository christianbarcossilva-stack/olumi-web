\set ON_ERROR_STOP 1
set client_min_messages = notice;
create function pg_temp.ok(t text, v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'MAL  %', t; end if; end $$;
create function pg_temp.falla(t text, q text, e text) returns void language plpgsql as $$ begin begin execute q; exception when others then if sqlerrm not like '%' || e || '%' then raise exception 'MAL  % → %', t, sqlerrm; end if; return; end; raise exception 'MAL  % (lo dejó)', t; end $$;
\set O '''11111111-1111-1111-1111-111111111111'''
\set I '''22222222-2222-2222-2222-222222222222'''
insert into orgs (id, name) values (:O, 'Instaladora de prueba'), ('11111111-1111-1111-1111-111111111112', 'Otra');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'ana@demo.uy'), ('00000000-0000-0000-0000-000000000002', 'otro@demo.uy'), ('00000000-0000-0000-0000-000000000003', 'it@demo.uy');
insert into members (org_id, user_id, role) values (:O, '00000000-0000-0000-0000-000000000001', 'owner'), ('11111111-1111-1111-1111-111111111112', '00000000-0000-0000-0000-000000000002', 'owner');
insert into ondi_sites (org_id, id, name) values (:O, 's1', 'Depósito de prueba'), (:O, 's2', 'Otro lugar');
insert into ondi_accesos (org_id, site_id, user_id) values (:O, 's1', '00000000-0000-0000-0000-000000000003');
insert into ondi_integradores (id, org_id, site_id, token_hash, visto) values (:I, :O, 's1', 'x', now());
create function pg_temp.rep(c jsonb, e jsonb default '[]') returns int language sql as $$ select ondi_incendio_reporte('22222222-2222-2222-2222-222222222222', jsonb_build_array(c), e) $$;
create function pg_temp.ev(c text, que text, cl text, z text, t text) returns jsonb language sql as $$ select jsonb_build_array(jsonb_build_object('uid', md5(random()::text), 'central', c, 'at', now(), 'que', que, 'clase', cl, 'zona', z, 'texto', t)) $$;
create function pg_temp.co(cl text, z text, t text) returns jsonb language sql as $$ select jsonb_build_array(jsonb_build_object('k', cl || z, 'clase', cl, 'zona', z, 'texto', t, 'desde', now())) $$;

-- permisos y validaciones
set prueba.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
select pg_temp.falla('otra empresa no carga', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"dc09","conf":{"cuenta":"1234"}}')$$, :O), 'sin_permiso');
set prueba.uid = '00000000-0000-0000-0000-000000000003';
select pg_temp.falla('el cliente no carga', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"dc09","conf":{"cuenta":"1234"}}')$$, :O), 'sin_permiso');
set prueba.uid = '00000000-0000-0000-0000-000000000001';
select pg_temp.falla('IP de afuera', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"contactos","conf":{"ip":"8.8.8.8","puntos":[{"fc":2,"dir":0,"clase":"alarma","activo":1}]}}')$$, :O), 'ip_invalida');
select pg_temp.falla('función de escritura', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"contactos","conf":{"ip":"192.168.1.5","puntos":[{"fc":5,"dir":0,"clase":"alarma","activo":1}]}}')$$, :O), 'entradas_invalidas');
select pg_temp.falla('sin entradas', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"contactos","conf":{"ip":"192.168.1.5"}}')$$, :O), 'entradas_invalidas');
select pg_temp.falla('clave mala', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"dc09","clave":"abc","conf":{"cuenta":"1234"}}')$$, :O), 'clave_invalida');
select ondi_incendio_guardar(:O, 's1', '{"nombre":"Central nave 1","marca":"Prueba","modelo":"M1","via":"contactos","conf":{"ip":"192.168.1.5","puntos":[{"fc":2,"dir":0,"clase":"alarma","activo":1},{"fc":2,"dir":1,"clase":"falla","activo":0}]}}') c1 \gset
select ondi_incendio_guardar(:O, 's1', '{"nombre":"Central oficinas","via":"dc09","clave":"000102030405060708090A0B0C0D0E0F","conf":{"cuenta":"ab12"}}') c2 \gset
select pg_temp.falla('cuenta repetida', format($$select ondi_incendio_guardar(%L, 's1', '{"nombre":"X","via":"dc09","conf":{"cuenta":"AB12"}}')$$, :O), 'cuenta_repetida');
select pg_temp.ok('nace sin datos, no normal', (select bool_and(estado = 'sin_datos') and count(*) = 2 from ondi_incendio));
select pg_temp.ok('cifra queda anotado', (select (conf->>'cifra')::boolean and conf->>'cuenta' = 'AB12' from ondi_incendio where id = :'c2'));
select pg_temp.falla('la clave no se lee', 'select value from ondi_secretos', 'permission denied');
select pg_temp.falla('no se escribe directo', $$update ondi_incendio set estado = 'normal'$$, 'permission denied');
select pg_temp.falla('no se inventa un reporte', format($$select ondi_incendio_reporte(%L, '[]', '[]')$$, :I), 'permission denied');
set prueba.uid = '00000000-0000-0000-0000-000000000003'; select pg_temp.ok('el cliente ve las suyas', (select count(*) = 2 from ondi_incendio));
set prueba.uid = '00000000-0000-0000-0000-000000000002'; select pg_temp.ok('otra empresa no ve nada', (select count(*) = 0 from ondi_incendio));
reset role; set prueba.uid = '00000000-0000-0000-0000-000000000001';

-- normal → alarma (en el momento, con su zona) → otra zona → vuelve
select pg_temp.ok('normal', pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb, 'visto', now())) = 0);
select pg_temp.ok('normal (base)', (select estado = 'normal' from ondi_incendio where id = :'c1'));
select pg_temp.ok('alarma: una por avisar', pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', pg_temp.co('alarma', '5', 'Alarma de incendio')), pg_temp.ev(:'c1', 'abre', 'alarma', '5', 'Alarma de incendio')) = 1);
select pg_temp.ok('dice la zona', (select equipo = 'Central nave 1 · ALARMA DE INCENDIO · Zona 5 · Alarma de incendio' and tipo = 'incendio' and volvio is null from ondi_alertas where uid = 'inc:' || :'c1' || ':alarma'));
select pg_temp.ok('no se repite', pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', pg_temp.co('alarma', '5', 'Alarma de incendio'))) = 1);
select pg_temp.ok('no se repite (base)', (select count(*) = 1 from ondi_alertas));
update ondi_alertas set avisada = now() - interval '5 minutes';
select pg_temp.ok('otra zona: se avisa de nuevo', pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', pg_temp.co('alarma', '5', 'Alarma de incendio') || pg_temp.co('alarma', '6', 'Alarma de incendio')), pg_temp.ev(:'c1', 'abre', 'alarma', '6', 'Alarma de incendio')) = 1);
select pg_temp.ok('otra zona: se avisa de nuevo (base)', (select equipo like '%· y 1 más' from ondi_alertas));
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'no', 'error', 'no atiende', 'conds', pg_temp.co('alarma', '5', 'Alarma de incendio'))) is not null;
select pg_temp.ok('la alarma no se tapa al cortarse', (select estado = 'alarma' and com = 'no' from ondi_incendio where id = :'c1') and (select count(*) = 1 from ondi_alertas where uid like '%:com' and estado = 'nueva'));
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb)) is not null;
select pg_temp.ok('la alarma que pasó queda abierta hasta que alguien la cierre', (select estado = 'nueva' and volvio is not null from ondi_alertas where uid like '%:alarma'));
select pg_temp.ok('la comunicación que volvió se cierra sola', (select estado = 'cerrada' from ondi_alertas where uid like '%:com'));
select pg_temp.ok('y queda en el historial', (select count(*) = 1 from ondi_incendio_eventos where que = 'comunica'));
-- una alarma que abrió y cerró sin internet también avisa; reenviada no duplica
update ondi_alertas set estado = 'cerrada', avisada = now();
select pg_temp.ev(:'c1', 'abre', 'alarma', '9', 'Pulsador') e \gset
select pg_temp.ok('la que ya pasó también avisa', pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb), :'e') = 1);
select pg_temp.ok('la que ya pasó también avisa (base)', (select volvio is not null and equipo like '%Zona 9 · Pulsador' from ondi_alertas where estado = 'nueva'));
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb), :'e') is not null;
select pg_temp.ok('reenviar no duplica', (select count(*) = 1 from ondi_incendio_eventos where zona = '9'));
-- falla que vuelve se cierra sola · dice normal con algo activo: no se le cree
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'estado', 'normal', 'conds', pg_temp.co('falla', '', 'Batería baja')), pg_temp.ev(:'c1', 'abre', 'falla', '', 'Batería baja')) is not null;
select pg_temp.ok('falla', (select estado = 'falla' from ondi_incendio where id = :'c1') and (select equipo = 'Central nave 1 · Falla · Batería baja' from ondi_alertas where uid like '%:falla'));
select pg_temp.rep(jsonb_build_object('id', :'c1', 'estado', 'normal', 'conds', '[]'::jsonb)) is not null; select pg_temp.ok('sin decir que habló, no es normal', (select estado = 'sin_datos' from ondi_incendio where id = :'c1'));
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb)) is not null; select pg_temp.ok('la falla que volvió se cierra sola', (select estado = 'cerrada' from ondi_alertas where uid like '%:falla'));
-- en prueba: se registra y no se avisa
update ondi_alertas set estado = 'cerrada', avisada = now(); select ondi_incendio_marca(:O, 's1', :'c1', 'prueba', 60);
select pg_temp.ok('en prueba no avisa', pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', pg_temp.co('alarma', '1', 'Alarma de incendio')), pg_temp.ev(:'c1', 'abre', 'alarma', '1', 'Alarma de incendio')) = 0);
select pg_temp.ok('en prueba no avisa (base)', (select equipo like 'EN PRUEBA · %' from ondi_alertas where estado = 'nueva') and (select prueba from ondi_incendio_eventos order by recibido desc, prueba desc limit 1));
select ondi_incendio_marca(:O, 's1', :'c1', 'prueba', 0); select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb)) is not null;
-- el integrador se calla: falla, nunca normal; la que no habló nunca sigue sin datos
update ondi_incendio set reporte = now() - interval '4 minutes' where id = :'c1';
select pg_temp.ok('revisar encuentra una', ondi_incendio_revisar() = 1); select pg_temp.ok('y no la repite', ondi_incendio_revisar() = 0); select pg_temp.ok('sin comunicación', (select estado = 'sin_comunicacion' from ondi_incendio where id = :'c1') and (select estado = 'sin_datos' from ondi_incendio where id = :'c2'));
-- cambiar por dónde se lee borra lo que se creía saber; revisada es solo para DC-09; borrar cierra lo suyo
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', '[]'::jsonb)) is not null; select ondi_incendio_guardar(:O, 's1', jsonb_build_object('id', :'c1', 'nombre', 'Central nave 1', 'via', 'modbus', 'conf', '{"ip":"192.168.1.6","perfil":"notifier","lazos":2}'::jsonb));
select pg_temp.ok('al cambiarla vuelve a sin datos', (select estado = 'sin_datos' and com = '' and conf->>'perfil' = 'notifier' from ondi_incendio where id = :'c1'));
select pg_temp.falla('revisada, solo DC-09', format($$select ondi_incendio_marca(%L, 's1', %L, 'revisada')$$, :O, :'c1'), 'no_existe');
select ondi_incendio_guardar(:O, 's1', jsonb_build_object('id', :'c2', 'nombre', 'Central oficinas', 'via', 'dc09', 'conf', '{"cuenta":"AB12"}'::jsonb)); select pg_temp.ok('editar no borra la clave', (select count(*) = 1 from ondi_secretos where kind = 'incendio') and (select (conf->>'cifra')::boolean from ondi_incendio where id = :'c2'));
select ondi_incendio_guardar(:O, 's1', jsonb_build_object('id', :'c2', 'nombre', 'Central oficinas', 'via', 'dc09', 'sin_clave', true, 'conf', '{"cuenta":"AB12"}'::jsonb)); select pg_temp.ok('sacar la clave la borra', (select count(*) = 0 from ondi_secretos where kind = 'incendio'));
select pg_temp.rep(jsonb_build_object('id', :'c1', 'com', 'si', 'conds', pg_temp.co('alarma', '2', 'x')), pg_temp.ev(:'c1', 'abre', 'alarma', '2', 'x')) is not null;
select id a from ondi_alertas where estado = 'nueva' and uid like '%:alarma' order by id desc limit 1 \gset
select ondi_alerta_ticket(:a) is not null; select pg_temp.ok('el ticket dice lo que es', (select data->>'titulo' like 'Central de incendio: Central nave 1 · %' and data->>'descripcion' not like '%caído%' from docs where col = 'tickets'));
select ondi_incendio_borrar(:O, 's1', :'c1'); select pg_temp.ok('borrar cierra sus alertas y su historial', (select count(*) = 0 from ondi_alertas where estado in ('nueva', 'notificada') and uid like 'inc:' || :'c1' || '%') and (select count(*) = 0 from ondi_incendio_eventos));
select pg_temp.ok('la tarea de cada minuto quedó una vez', (select count(*) = 1 from cron.job where jobname = 'ondi-incendio'));
\echo bien: ondi-1.7.sql
