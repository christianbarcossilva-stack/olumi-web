-- Prueba de la base de Girvo en un Postgres vacío: quién puede qué, el avance de un paso y las tablas propias.
-- Uso: createdb girvo_prueba; psql -v ON_ERROR_STOP=1 -d girvo_prueba -f prueba/acceso.sql   (desde servidor/automatizacion). Termina con «TODO BIEN».
\set QUIET 1
do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$; do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema auth; grant usage on schema auth to public;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('x.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email', current_setting('x.uid', true)) $$;
create table orgs (id uuid primary key, name text); create table members (org_id uuid, user_id uuid, role text, display_name text, email text);
create function is_platform_admin() returns boolean language sql stable as $$ select coalesce(current_setting('x.admin', true), '') = '1' $$;
create function mfa_ok() returns boolean language sql stable as $$ select coalesce(current_setting('x.sin_codigo', true), '') <> '1' $$;
insert into orgs values ('00000000-0000-0000-0000-00000000000a', 'Una'), ('00000000-0000-0000-0000-00000000000b', 'Otra');
insert into members values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'owner', 'Dueña', 'd@una'), ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a2', 'tecnico', 'Teo', 't@una'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a3', 'cliente', 'Cli', 'c@una'), ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'owner', 'Bruno', 'b@otra');
\ir ../esquema.sql
\ir ../esquema.sql
create function soy(u text, admin text default '', sin text default '') returns void language sql as $$ select set_config('x.uid', case when u = '' then '' else '00000000-0000-0000-0000-0000000000' || u end, false), set_config('x.admin', admin, false), set_config('x.sin_codigo', sin, false); select $$;
create function no(que text, sentencia text, dice text default 'sin_permiso') returns void language plpgsql as $$
begin execute sentencia; raise exception 'DEJÓ PASAR: %', que; exception when others then if sqlerrm like 'DEJÓ PASAR%' or sqlerrm not like '%' || dice || '%' then raise exception '% → %', que, sqlerrm; end if; end $$;
create function va(que text, b boolean) returns void language plpgsql as $$ begin if b is not true then raise exception 'MAL: %', que; end if; end $$;
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set D '''{"v":1,"nodos":[{"id":"t","bloque":"disparo.aviso","ajustes":{}},{"id":"p","bloque":"ia.agente","ajustes":{}}],"enlaces":[{"de":"t","a":"p"}]}'''
\o /dev/null
-- Unity Tech arma un flujo en cada empresa; nadie más entra hasta que prende el acceso
select soy('', '1');
select auto_flujo_crear(:A, 'Flujo de Una', :D) fa \gset
select auto_flujo_crear(:B, 'Flujo de Otra', :D) fb \gset
select auto_clave_poner(:A, 'entrada', 'v2:' || repeat('A', 60));
select auto_clave_poner(:B, 'groq', 'v2:' || repeat('A', 60));
select auto_agente_guardar(null, :B, 'Agente de Otra', '', '{"instrucciones":"x"}', 0) ->> 'id' agb \gset
select auto_modulo_guardar(null, '{"slug":"comun","titulo":"Común","campos":[],"pedido":{"metodo":"GET","url":"https://x.com"}}', 0);
select soy('a1'); select va('sin acceso no hay nivel', auto_nivel(:A) = 0); select no('panel sin acceso', 'select auto_panel()');
select soy('', '1'); select auto_empresa_poner(:A, '{"activa":true,"numeros":["ventas"],"max_flujos":1,"max_corridas":2}');
select soy('a1');
select va('la dueña administra', auto_nivel(:A) = 3); select va('no la otra', auto_nivel(:B) = 0); select va('ve una sola empresa', auto_mias() = array[:A::uuid]);
select soy('a1', '', '1'); select va('sin el código, nivel 0', auto_nivel(:A) = 0); select va('y la página se lo pide', (auto_yo() ->> 'codigo')::boolean); select soy('a1');
-- El panel, las ejecuciones, las conexiones y los usos: solo lo suyo
select va('panel: una empresa', json_array_length(auto_panel() -> 'empresas') = 1 and json_array_length(auto_panel() -> 'flujos') = 1 and json_array_length(auto_panel() -> 'agentes') = 0);
select va('conexiones: solo las suyas', json_array_length(auto_conexiones() -> 'claves') = 1 and auto_conexiones() -> 'claves' -> 0 ->> 'nombre' = 'entrada'); select va('usos: solo lo suyo', json_array_length(auto_usos() -> 'flujos') = 1);
select no('abrir el flujo de otra', format('select auto_flujo(%L)', :'fb')); select no('borrador en otra', format('select auto_borrador(%L, null)', :'fb')); select no('probar otra', format('select auto_probar(%L, %L)', :'fb', 'x'));
select no('prender otra', format('select auto_cambiar(%L, true)', :'fb')); select no('copiar de otra', format('select auto_flujo_copiar(%L, %L, %L)', :'fb', :A, 'x')); select no('copiar a otra', format('select auto_flujo_copiar(%L, %L, %L)', :'fa', :B, 'x'));
select no('agente de otra', format('select auto_agente(%L)', :'agb')); select no('guardar agente de otra diciendo que es mía', format('select auto_agente_guardar(%L, %L, %L, %L, %L, 1)', :'agb', :A, 'x', '', '{}'));
select no('clave de otra', format('select auto_clave_poner(%L, %L, %L)', :B, 'groq', 'v2:' || repeat('A', 60))); select no('llave de Unity Tech', format('select auto_clave_poner(%L, %L, %L)', :A, 'evolution', 'v2:' || repeat('A', 60))); select no('borrar llave de Unity Tech', format('select auto_clave_borrar(%L, %L)', :A, 'entrada'));
select no('la base', 'select auto_base()'); select no('filas de la base', 'select auto_base_filas(''members'')'); select no('la aplicación', 'select auto_app_poner(''google'', ''12345678'', ''v2:AAAA'')'); select no('darse más tope', format('select auto_empresa_poner(%L, %L)', :A, '{"activa":true}'));
select no('módulo de todas', 'select auto_modulo_guardar(null, ''{"slug":"otro","titulo":"O","campos":[],"pedido":{"metodo":"GET","url":"https://x.com"}}'', 0)'); select no('tocar el módulo común', format('select auto_modulo_borrar(%L)', (select id from auto_modulos where slug = 'comun')));
select auto_modulo_guardar(null, jsonb_build_object('org', :A, 'slug', 'mio', 'titulo', 'Mío', 'campos', '[]'::jsonb, 'pedido', '{"metodo":"GET","url":"https://x.com"}'::jsonb), 0);
select soy('a1'); select auto_cambiar(:'fa', true); select auto_flujo_crear(:A, 'Segundo', :D) fa2 \gset
select no('tope de flujos', format('select auto_cambiar(%L, true)', :'fa2'), 'tope_flujos'); select auto_cambiar(:'fa', null, 'real');
-- El equipo: mirar, armar, administrar
select soy('a2'); select no('técnico sin permiso', format('select auto_flujo(%L)', :'fa')); select soy('a1'); select auto_equipo_poner(:A, '00000000-0000-0000-0000-0000000000a2', 1);
select no('darle permiso a un cliente', format('select auto_equipo_poner(%L, %L, 2)', :A, '00000000-0000-0000-0000-0000000000a3'), 'persona_invalida');
select soy('a2'); select va('mira, sin la dirección', auto_flujo(:'fa') ->> 'nombre' = 'Flujo de Una' and auto_flujo(:'fa') ->> 'token' is null); select no('mirar no arma', format('select auto_borrador(%L, null)', :'fa'));
select soy('a1'); select auto_equipo_poner(:A, '00000000-0000-0000-0000-0000000000a2', 2);
select soy('a2'); select auto_borrador(:'fa', :D); select auto_guardar(:'fa2', :D, 1); select no('armar no publica lo que ya funciona', format('select auto_guardar(%L, %L, 1)', :'fa', :D)); select no('armar no prende', format('select auto_cambiar(%L, true)', :'fa2')); select no('armar no toca claves', format('select auto_clave_poner(%L, %L, %L)', :A, 'groq', 'v2:' || repeat('A', 60))); select no('armar no ve el equipo', format('select auto_equipo(%L)', :A));
select soy('a3'); select no('un cliente de la empresa', format('select auto_flujo(%L)', :'fa')); select soy('b1'); select no('la otra empresa, sin acceso', format('select auto_flujo(%L)', :'fb')); select soy('', ''); select no('sin cuenta', format('select auto_flujo(%L)', :'fa')); select no('panel sin cuenta', 'select auto_panel()');
select soy('a1'); select va('queda anotado quién hizo qué', json_array_length(auto_equipo(:A) -> 'registro') >= 4);
select token t1 from auto_flujos where id = :'fa' \gset
select auto_flujo_direccion(:'fa'); select va('dirección nueva, la de antes no anda', not exists (select 1 from auto_flujos where token = :'t1'));
-- El avance de un paso: todo o nada, una sola vez, con tope por mes
select va('arranca', auto_avanzar(jsonb_build_object('org', :A, 'flujo', :'fa', 'cuenta', true, 'sigue', jsonb_build_array(jsonb_build_object('paso', 'p', 'datos', '{"d":{}}'::jsonb, 'en', now())), 'registro', jsonb_build_object('flujo_id', :'fa', 'corrida', gen_random_uuid(), 'paso', 'disparo.aviso', 'estado', 'ok', 'detalle', '{}'::jsonb))));
select id j from auto_tomar(5) where paso = 'p' \gset
select va('cierra y sigue', auto_avanzar(jsonb_build_object('org', :A, 'flujo', :'fa', 'trabajo', :j, 'intento', 1, 'estado', 'listo', 'sigue', jsonb_build_array(jsonb_build_object('paso', 'p', 'datos', '{}'::jsonb, 'en', now() + interval '1 hour')))));
select no('dos veces el mismo', format('select auto_avanzar(%L)', jsonb_build_object('org', :A, 'flujo', :'fa', 'trabajo', :j, 'intento', 1, 'estado', 'listo', 'sigue', jsonb_build_array(jsonb_build_object('paso', 'p', 'datos', '{}'::jsonb, 'en', now())))), 'ya_tomado');
select va('no duplicó lo que sigue', (select count(*) from auto_trabajos where flujo_id = :'fa' and paso = 'p') = 2);
select va('dentro del tope', auto_avanzar(jsonb_build_object('org', :A, 'flujo', :'fa', 'cuenta', true))); select va('pasado el tope no arranca', not auto_avanzar(jsonb_build_object('org', :A, 'flujo', :'fa', 'cuenta', true)));
select va('el panel cuenta', (auto_panel() -> 'flujos' -> 0 ->> 'hoy')::int = 1 and json_array_length(auto_panel() -> 'ejecuciones') = 1 and json_array_length(auto_panel((select max(id) from auto_ejecuciones)) -> 'ejecuciones') = 0);
select auto_tablero(7);
-- Tablas propias y variables
select auto_tabla_guardar(null, :A, 'Clientes', array['Nombre', 'Teléfono']) tb \gset
select va('suma', (auto_tabla_usar(:A, 'guardar', 'clientes', '{"datos":{"Nombre":"Ana","Teléfono":"099","otra":"x"}}') ->> 'nueva') is not null); select va('cambia', (auto_tabla_usar(:A, 'guardar', 'Clientes', '{"columna":"Teléfono","valor":"099","datos":{"Nombre":"Ana B"}}') ->> 'cambiadas')::int = 1);
select va('lee', auto_tabla_usar(:A, 'leer', 'Clientes', '{"columna":"Nombre","valor":"ana b"}') -> 'filas' -> 0 ->> 'Teléfono' = '099'); select no('tabla de otra', format('select auto_tabla_usar(%L, %L, %L)', :B, 'leer', 'Clientes'), 'no hay una tabla');
select auto_tabla_guardar(:'tb', null, 'Clientes', array['Nombre', 'Celular'], '{"Teléfono":"Celular"}'); select va('renombra la columna con lo que tenía', auto_tabla_filas(:'tb') -> 'filas' -> 0 -> 'datos' ->> 'Celular' = '099');
select va('trae varias', auto_tabla_sumar(:'tb', '[{"Nombre":"B"},{"x":"y"}]') = 1); select soy('a2'); select auto_tabla_fila(:'tb', null, '{"Nombre":"C"}'); select no('armar no borra tablas', format('select auto_tabla_borrar(%L)', :'tb')); select soy('b1'); select no('ver la tabla de otra', format('select auto_tabla_filas(%L)', :'tb')); select soy('a1');
select va('variables', auto_variables(:A, '{"horario":"9 a 18"}') ->> 'horario' = '9 a 18'); select no('variable rara', format('select auto_variables(%L, %L)', :A, '{"__proto__ x":"1"}'), 'variables_invalidas');
-- Permisos: un visitante no llama a nada; las del motor, ni con cuenta; las de adentro, nadie de afuera
select va('visitante: nada', not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'auto\_%' and has_function_privilege('anon', p.oid, 'execute')));
select va('con cuenta: ni las del motor ni las de adentro', not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('auto_avanzar', 'auto_tomar', 'auto_tabla_usar', 'auto_sumar_gasto', 'auto_buscar', 'auto_nivel', 'auto_mias', 'auto_exigir', 'auto_anotar', 'auto_agente_en_vivo') and has_function_privilege('authenticated', p.oid, 'execute')));
select va('las tablas: nadie directo', not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'auto\_%' and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select') or not c.relrowsecurity)));
select va('ninguna función sin control', not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'auto\_%' and has_function_privilege('authenticated', p.oid, 'execute') and p.prosrc !~ 'auto_exigir|auto_mias|auto_agente_guardar'));
\o
\echo TODO BIEN
