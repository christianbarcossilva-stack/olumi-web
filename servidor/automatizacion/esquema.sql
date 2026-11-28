-- Girvo, el motor de automatización de Unity Tech (reemplazo de n8n). Multiempresa: todo cuelga de org_id (la misma org de las apps).
-- Solo lo usa el motor con la clave de servicio: RLS prendido y sin políticas, así nadie más lo lee.

create table if not exists auto_flujos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  receta text not null,                                   -- plantilla de origen (servidor/automatizacion/plantillas)
  nombre text not null default '',
  prendido boolean not null default false,
  modo text not null default 'sombra' check (modo in ('sombra', 'real')),  -- sombra: hace todo menos mandar o registrar
  ajustes jsonb not null default '{}',
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),  -- 32 letras al azar; va en la dirección del webhook
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create table if not exists auto_claves (                  -- claves de cada empresa, cifradas en el VPS (AES-256-GCM)
  org_id uuid not null,
  nombre text not null,
  valor text not null,
  actualizado timestamptz not null default now(),
  primary key (org_id, nombre)
);

create table if not exists auto_estado (                  -- lo que cada flujo recuerda (bloqueados, pidió parar, último aviso)
  flujo_id uuid not null references auto_flujos on delete cascade,
  clave text not null,
  valor jsonb not null,
  actualizado timestamptz not null default now(),
  primary key (flujo_id, clave)
);

create table if not exists auto_trabajos (                -- cola durable: un reinicio no pierde lo que estaba esperando
  id bigserial primary key,
  flujo_id uuid not null references auto_flujos on delete cascade,
  org_id uuid not null,
  paso text not null,
  datos jsonb not null default '{}',
  correr_en timestamptz not null default now(),
  intentos int not null default 0,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'corriendo', 'listo', 'error')),
  tomado_en timestamptz,
  error text,
  creado timestamptz not null default now()
);
create index if not exists auto_trabajos_cola on auto_trabajos (correr_en) where estado = 'pendiente';

create table if not exists auto_ejecuciones (             -- registro de cada paso; se guarda 30 días
  id bigserial primary key,
  flujo_id uuid not null references auto_flujos on delete cascade,
  org_id uuid not null,
  trabajo_id bigint,
  paso text not null,
  estado text not null,                                   -- ok | fin | error | sombra
  ms int,
  gasto_usd numeric(10, 5) not null default 0,
  detalle jsonb,
  creado timestamptz not null default now()
);
create index if not exists auto_ejecuciones_org on auto_ejecuciones (org_id, creado desc);
create index if not exists auto_ejecuciones_flujo on auto_ejecuciones (flujo_id, creado desc);

create table if not exists auto_gasto (                   -- gasto de IA por empresa y por mes, con tope
  org_id uuid not null,
  mes text not null,                                      -- '2026-11'
  usd numeric(10, 5) not null default 0,
  tope_usd numeric(10, 2) not null default 20,
  primary key (org_id, mes)
);

alter table auto_flujos enable row level security;
alter table auto_claves enable row level security;
alter table auto_estado enable row level security;
alter table auto_trabajos enable row level security;
alter table auto_ejecuciones enable row level security;
alter table auto_gasto enable row level security;

-- Toma hasta n trabajos vencidos sin que dos motores agarren el mismo; respeta un máximo a la vez por empresa.
-- Los que quedaron "corriendo" más de 10 minutos (el motor se cayó) vuelven a la cola.
create or replace function auto_tomar(n int, por_empresa int default 3)
returns setof auto_trabajos language plpgsql security definer set search_path = public as $$
begin
  update auto_trabajos set estado = 'pendiente' where estado = 'corriendo' and tomado_en < now() - interval '10 minutes';
  return query
  with ocupadas as (select org_id, count(*) c from auto_trabajos where estado = 'corriendo' group by org_id),
  candidatos as (
    select t.id, row_number() over (partition by t.org_id order by t.correr_en) rn, coalesce(o.c, 0) c
    from auto_trabajos t left join ocupadas o using (org_id)
    where t.estado = 'pendiente' and t.correr_en <= now()
  ),
  elegidos as (
    select t.id from auto_trabajos t join candidatos k on k.id = t.id
    where k.rn + k.c <= por_empresa order by t.correr_en limit n for update of t skip locked
  )
  update auto_trabajos t set estado = 'corriendo', tomado_en = now(), intentos = t.intentos + 1
  from elegidos e where t.id = e.id returning t.*;
end $$;

-- Suma gasto y dice si la empresa todavía está bajo el tope.
create or replace function auto_sumar_gasto(org uuid, usd numeric)
returns boolean language sql security definer set search_path = public as $$
  insert into auto_gasto (org_id, mes, usd, tope_usd)   -- el tope pasa de un mes al siguiente
  values (org, to_char(now() at time zone 'America/Montevideo', 'YYYY-MM'), usd, coalesce((select g.tope_usd from auto_gasto g where g.org_id = org order by g.mes desc limit 1), 20))
  on conflict (org_id, mes) do update set usd = auto_gasto.usd + excluded.usd
  returning usd < tope_usd;
$$;

revoke all on function auto_tomar(int, int) from public, anon, authenticated;
revoke all on function auto_sumar_gasto(uuid, numeric) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function auto_tomar(int, int), auto_sumar_gasto(uuid, numeric) to service_role;
  end if;
end $$;

-- ── Panel (unitytech.uy/admin/automatizacion): solo administradores de Unity Tech (is_platform_admin) ──
create table if not exists auto_motor (                   -- latido del motor: el panel muestra si está en línea
  id int primary key default 1 check (id = 1),
  visto timestamptz not null default now(),
  version text not null default ''
);
alter table auto_motor enable row level security;

create or replace function auto_panel()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return json_build_object(
    'ahora', now(),
    'motor', (select row_to_json(m) from auto_motor m),
    'flujos', coalesce((select json_agg(json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'receta', f.receta, 'nombre', f.nombre,
        'prendido', f.prendido, 'modo', f.modo, 'actualizado', f.actualizado,
        'hoy', (select count(*) from auto_ejecuciones e where e.flujo_id = f.id and e.creado > now() - interval '24 hours'),
        'errores', (select count(*) from auto_ejecuciones e where e.flujo_id = f.id and e.estado = 'error' and e.creado > now() - interval '24 hours'),
        'ultima', (select max(e.creado) from auto_ejecuciones e where e.flujo_id = f.id)) order by o.name, f.nombre)
      from auto_flujos f left join orgs o on o.id = f.org_id), '[]'),
    'cola', (select json_build_object('esperando', count(*) filter (where estado = 'pendiente'), 'corriendo', count(*) filter (where estado = 'corriendo'),
        'trabados', count(*) filter (where estado = 'error' and creado > now() - interval '7 days')) from auto_trabajos),
    'gasto', coalesce((select json_agg(json_build_object('org', g.org_id, 'empresa', coalesce(o.name, '—'), 'usd', g.usd, 'tope', g.tope_usd))
      from auto_gasto g left join orgs o on o.id = g.org_id where g.mes = to_char(now() at time zone 'America/Montevideo', 'YYYY-MM')), '[]'),
    'ejecuciones', coalesce((select json_agg(x order by x.creado desc) from (
      select e.id, e.flujo_id, coalesce(f.nombre, f.receta) flujo, coalesce(o.name, '—') empresa, e.paso, e.estado, e.ms, e.gasto_usd, e.detalle, e.creado
      from auto_ejecuciones e join auto_flujos f on f.id = e.flujo_id left join orgs o on o.id = e.org_id order by e.creado desc limit 150) x), '[]'));
end $$;

create or replace function auto_cambiar(flujo uuid, prender boolean default null, nuevo_modo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  update auto_flujos set prendido = coalesce(prender, prendido), modo = coalesce(nuevo_modo, modo), actualizado = now() where id = flujo;
end $$;

create or replace function auto_poner_tope(org uuid, tope numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  insert into auto_gasto (org_id, mes, tope_usd) values (org, to_char(now() at time zone 'America/Montevideo', 'YYYY-MM'), tope)
  on conflict (org_id, mes) do update set tope_usd = excluded.tope_usd;
end $$;

revoke all on function auto_panel(), auto_cambiar(uuid, boolean, text), auto_poner_tope(uuid, numeric) from public, anon;
grant execute on function auto_panel(), auto_cambiar(uuid, boolean, text), auto_poner_tope(uuid, numeric) to authenticated;

-- ── v0.2 · Girvo: cada flujo es un dibujo de bloques que se ve y se cambia desde la página ──
-- definicion = { v, nodos: [{ id, bloque, nombre, x, y, ajustes }], enlaces: [{ de, a, salida }] }. Es solo datos: el motor nunca ejecuta texto de acá.
alter table auto_flujos add column if not exists definicion jsonb;
alter table auto_flujos add column if not exists version int not null default 0;
alter table auto_flujos alter column receta set default 'dibujo';            -- receta: plantilla de origen (servidor/automatizacion/plantillas)
alter table auto_ejecuciones add column if not exists corrida uuid;          -- todos los pasos de un mismo mensaje
alter table auto_ejecuciones add column if not exists nodo text;             -- qué bloque del dibujo fue
create index if not exists auto_ejecuciones_corrida on auto_ejecuciones (flujo_id, corrida);

create table if not exists auto_versiones (                -- cada vez que se guarda el dibujo queda una versión para volver atrás
  flujo_id uuid not null references auto_flujos on delete cascade,
  numero int not null,
  definicion jsonb not null,
  nota text not null default '',
  autor text not null default '',
  creado timestamptz not null default now(),
  primary key (flujo_id, numero)
);
alter table auto_versiones enable row level security;

-- Revisa la forma del dibujo (no lo que hace cada bloque: eso lo controla el motor). Devuelve null si está bien.
create or replace function auto_validar(d jsonb)
returns text language plpgsql immutable set search_path = public as $$
declare n jsonb; e jsonb; ids text[] := '{}';
begin
  if jsonb_typeof(d -> 'nodos') <> 'array' or jsonb_typeof(d -> 'enlaces') <> 'array' then return 'faltan nodos o enlaces'; end if;
  if octet_length(d::text) > 300000 then return 'el dibujo es demasiado grande'; end if;
  if jsonb_array_length(d -> 'nodos') not between 1 and 60 or jsonb_array_length(d -> 'enlaces') > 200 then return 'demasiados pasos'; end if;
  for n in select * from jsonb_array_elements(d -> 'nodos') loop
    if coalesce(n ->> 'id', '') !~ '^[a-z0-9_-]{1,40}$' or coalesce(n ->> 'bloque', '') !~ '^[a-z.]{1,40}$' then return 'paso con id o bloque raro'; end if;
    if n ->> 'id' = any (ids) then return 'id repetido: ' || (n ->> 'id'); end if;
    if jsonb_typeof(coalesce(n -> 'ajustes', '{}')) <> 'object' then return 'ajustes raros en ' || (n ->> 'id'); end if;
    ids := ids || (n ->> 'id');
  end loop;
  for e in select * from jsonb_array_elements(d -> 'enlaces') loop
    if not (e ->> 'de' = any (ids) and e ->> 'a' = any (ids)) then return 'flecha a un paso que no existe'; end if;
    if coalesce(e ->> 'salida', 'sigue') not in ('sigue', 'si', 'no') then return 'salida rara'; end if;
  end loop;
  return null;
end $$;

-- Guarda el dibujo como versión nueva. base = la versión que tenía abierta la página: si alguien guardó en el medio, no pisa.
create or replace function auto_guardar(flujo uuid, dibujo jsonb, base int, nota text default '')
returns int language plpgsql security definer set search_path = public as $$
declare err text; n int;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  err := auto_validar(dibujo);
  if err is not null then raise exception 'dibujo_invalido: %', err; end if;
  update auto_flujos f set definicion = dibujo, version = f.version + 1, actualizado = now() where f.id = flujo and f.version = base returning f.version into n;
  if n is null then raise exception 'otro_cambio'; end if;
  insert into auto_versiones (flujo_id, numero, definicion, nota, autor) values (flujo, n, dibujo, left(coalesce(nota, ''), 200), coalesce(auth.jwt() ->> 'email', ''));
  return n;
end $$;

-- Un flujo con su dibujo, sus versiones y las últimas corridas (sin los datos de cada paso, que se piden de a uno con auto_paso).
create or replace function auto_flujo(flujo uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return (select json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', f.nombre, 'receta', f.receta, 'prendido', f.prendido,
      'modo', f.modo, 'version', f.version, 'definicion', f.definicion, 'actualizado', f.actualizado,
      'fallas', coalesce((select (s.valor #>> '{}')::int from auto_estado s where s.flujo_id = f.id and s.clave = 'fallas'), 0),
      'versiones', coalesce((select json_agg(json_build_object('numero', v.numero, 'nota', v.nota, 'autor', v.autor, 'creado', v.creado) order by v.numero desc)
        from (select * from auto_versiones v where v.flujo_id = f.id order by v.numero desc limit 30) v), '[]'),
      'pasos', coalesce((select json_agg(json_build_object('id', e.id, 'corrida', e.corrida, 'nodo', e.nodo, 'bloque', e.paso, 'estado', e.estado, 'ms', e.ms,
          'gasto', e.gasto_usd, 'detalle', e.detalle - 'datos', 'creado', e.creado, 'trabajo', e.trabajo_id,
          'reintentable', exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error')) order by e.creado, e.id)
        from auto_ejecuciones e where e.flujo_id = f.id and e.corrida in (
          select c.corrida from auto_ejecuciones c where c.flujo_id = f.id and c.corrida is not null group by c.corrida order by max(c.creado) desc limit 15)), '[]'))
    from auto_flujos f left join orgs o on o.id = f.org_id where f.id = flujo);
end $$;

-- Lo que había en los datos del flujo después de un paso (para el detalle en la página).
create or replace function auto_paso(ejecucion bigint)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return (select json_build_object('id', e.id, 'nodo', e.nodo, 'detalle', e.detalle, 'creado', e.creado) from auto_ejecuciones e where e.id = ejecucion);
end $$;

-- «Probar con un mensaje»: el motor lo corre enseguida, sin esperas y sin mandar nada (aunque el flujo esté apagado).
create or replace function auto_probar(flujo uuid, texto text, de text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); o uuid;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select f.org_id into o from auto_flujos f where f.id = flujo;
  if o is null then raise exception 'no_existe'; end if;
  insert into auto_trabajos (flujo_id, org_id, paso, datos) values (flujo, o, '__probar',
    jsonb_build_object('texto', left(coalesce(texto, ''), 2000), 'de', left(coalesce(de, ''), 20), 'corrida', c, 'prueba', true));
  return c;
end $$;

-- Vuelve a poner en la cola un paso que quedó en error (con los datos que tenía).
create or replace function auto_reintentar(trabajo bigint)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  update auto_trabajos set estado = 'pendiente', intentos = 0, correr_en = now(), error = null where id = trabajo and estado = 'error';
  return found;
end $$;

-- Panel general: ahora con versión, fallas seguidas y los pasos agrupables por corrida.
create or replace function auto_panel()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return json_build_object(
    'ahora', now(),
    'motor', (select row_to_json(m) from auto_motor m),
    'flujos', coalesce((select json_agg(json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'receta', f.receta, 'nombre', f.nombre,
        'prendido', f.prendido, 'modo', f.modo, 'actualizado', f.actualizado, 'version', f.version, 'pasos', coalesce(jsonb_array_length(f.definicion -> 'nodos'), 0),
        'fallas', coalesce((select (s.valor #>> '{}')::int from auto_estado s where s.flujo_id = f.id and s.clave = 'fallas'), 0),
        'hoy', (select count(distinct e.corrida) from auto_ejecuciones e where e.flujo_id = f.id and e.creado > now() - interval '24 hours'),
        'errores', (select count(*) from auto_ejecuciones e where e.flujo_id = f.id and e.estado = 'error' and e.creado > now() - interval '24 hours'),
        'ultima', (select max(e.creado) from auto_ejecuciones e where e.flujo_id = f.id)) order by o.name, f.nombre)
      from auto_flujos f left join orgs o on o.id = f.org_id), '[]'),
    'cola', (select json_build_object('esperando', count(*) filter (where estado = 'pendiente'), 'corriendo', count(*) filter (where estado = 'corriendo'),
        'trabados', count(*) filter (where estado = 'error' and creado > now() - interval '7 days')) from auto_trabajos),
    'gasto', coalesce((select json_agg(json_build_object('org', g.org_id, 'empresa', coalesce(o.name, '—'), 'usd', g.usd, 'tope', g.tope_usd))
      from auto_gasto g left join orgs o on o.id = g.org_id where g.mes = to_char(now() at time zone 'America/Montevideo', 'YYYY-MM')), '[]'),
    'ejecuciones', coalesce((select json_agg(x order by x.creado desc, x.id desc) from (
      select e.id, e.flujo_id, coalesce(nullif(f.nombre, ''), f.receta) flujo, coalesce(o.name, '—') empresa, e.corrida, e.nodo, e.paso, e.estado, e.ms, e.gasto_usd,
        e.detalle - 'datos' detalle, e.creado, e.trabajo_id trabajo,
        exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error') reintentable
      from auto_ejecuciones e join auto_flujos f on f.id = e.flujo_id left join orgs o on o.id = e.org_id order by e.creado desc, e.id desc limit 300) x), '[]'));
end $$;

revoke all on function auto_validar(jsonb), auto_guardar(uuid, jsonb, int, text), auto_flujo(uuid), auto_paso(bigint), auto_probar(uuid, text, text), auto_reintentar(bigint), auto_panel() from public, anon;
grant execute on function auto_guardar(uuid, jsonb, int, text), auto_flujo(uuid), auto_paso(bigint), auto_probar(uuid, text, text), auto_reintentar(bigint), auto_panel() to authenticated;

-- Volver a una versión anterior: se guarda como versión nueva (no se pierde nada de lo que había).
create or replace function auto_volver(flujo uuid, numero int, base int)
returns int language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select v.definicion into d from auto_versiones v where v.flujo_id = flujo and v.numero = auto_volver.numero;
  if d is null then raise exception 'no_existe'; end if;
  return auto_guardar(flujo, d, base, 'Volví a la versión ' || numero);
end $$;
revoke all on function auto_volver(uuid, int, int) from public, anon;
grant execute on function auto_volver(uuid, int, int) to authenticated;
