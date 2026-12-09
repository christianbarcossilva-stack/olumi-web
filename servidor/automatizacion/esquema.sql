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

-- ── v0.3 · Agentes: instrucciones, modelos, herramientas, memoria por persona y conocimiento de la empresa ──
-- Un agente es de una empresa (org). Su memoria y sus documentos nunca se mezclan con los de otra.
create table if not exists auto_agentes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  nombre text not null,
  descripcion text not null default '',
  config jsonb not null default '{}',      -- { instrucciones, modelos[], temperatura, pasos, tope_usd, herramientas{}, memoria{}, pruebas[] }
  version int not null default 1,
  prendido boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create table if not exists auto_agente_versiones (
  agente_id uuid not null references auto_agentes on delete cascade,
  numero int not null,
  config jsonb not null,
  nota text not null default '',
  autor text not null default '',
  creado timestamptz not null default now(),
  primary key (agente_id, numero)
);
create table if not exists auto_memoria (                 -- lo que el agente sabe de cada persona; se ve y se corrige desde la página
  agente_id uuid not null references auto_agentes on delete cascade,
  contacto text not null,                                 -- número (598…) o correo
  nombre text not null default '',
  hechos jsonb not null default '[]',                     -- [{ t: 'vive en Las Piedras', c: fecha }]
  charla jsonb not null default '[]',                     -- últimos mensajes: [{ r: 'u' | 'a', t, c }]
  pasado timestamptz,                                     -- cuándo se la pasó a una persona del equipo
  actualizado timestamptz not null default now(),
  primary key (agente_id, contacto)
);
create table if not exists auto_documentos (              -- conocimiento: precios, manuales, preguntas frecuentes
  id bigserial primary key,
  agente_id uuid not null references auto_agentes on delete cascade,
  titulo text not null,
  origen text not null default '',
  partes int not null default 0,
  letras int not null default 0,
  creado timestamptz not null default now()
);
create table if not exists auto_conocimiento (             -- cada documento en partes, con búsqueda en español (sin acentos)
  id bigserial primary key,
  documento_id bigint not null references auto_documentos on delete cascade,
  agente_id uuid not null,
  n int not null,
  texto text not null,
  busqueda tsvector generated always as (to_tsvector('spanish'::regconfig, translate(lower(texto), 'áéíóúüñ', 'aeiouun'))) stored
);
create index if not exists auto_conocimiento_busqueda on auto_conocimiento using gin (busqueda);
create index if not exists auto_conocimiento_agente on auto_conocimiento (agente_id);
create table if not exists auto_gasto_agente (
  agente_id uuid not null references auto_agentes on delete cascade,
  mes text not null,
  usd numeric(10, 5) not null default 0,
  primary key (agente_id, mes)
);
create table if not exists auto_aprobaciones (            -- lo que espera el OK de una persona antes de hacerse
  id bigserial primary key,
  org_id uuid not null,
  flujo_id uuid references auto_flujos on delete cascade,
  nodo text not null,
  corrida uuid,
  resumen text not null,
  detalle jsonb not null default '{}',
  datos jsonb not null default '{}',                      -- con qué seguir; se borra al decidir
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada', 'vencida')),
  decidido_por text,
  decidido timestamptz,
  creado timestamptz not null default now()
);
create index if not exists auto_aprobaciones_pendientes on auto_aprobaciones (creado) where estado = 'pendiente';
alter table auto_trabajos alter column flujo_id drop not null;
alter table auto_trabajos add column if not exists agente_id uuid references auto_agentes on delete cascade;
alter table auto_ejecuciones alter column flujo_id drop not null;
alter table auto_ejecuciones add column if not exists agente_id uuid references auto_agentes on delete cascade;
create index if not exists auto_ejecuciones_corrida_sola on auto_ejecuciones (corrida);
alter table auto_agentes enable row level security;
alter table auto_agente_versiones enable row level security;
alter table auto_memoria enable row level security;
alter table auto_documentos enable row level security;
alter table auto_conocimiento enable row level security;
alter table auto_gasto_agente enable row level security;
alter table auto_aprobaciones enable row level security;

-- Para el motor (clave de servicio): buscar en el conocimiento y sumar el gasto del agente.
create or replace function auto_buscar(agente uuid, consulta text, n int default 4)
returns table (titulo text, texto text, puntaje real) language sql stable security definer set search_path = public as $$
  with q as (select nullif(replace(plainto_tsquery('spanish', translate(lower(left(coalesce(consulta, ''), 600)), 'áéíóúüñ', 'aeiouun'))::text, '&', '|'), '') s)
  select d.titulo, c.texto, ts_rank_cd(c.busqueda, q.s::tsquery)
  from q, auto_conocimiento c join auto_documentos d on d.id = c.documento_id
  where q.s is not null and c.agente_id = agente and c.busqueda @@ q.s::tsquery
  order by 3 desc limit least(greatest(auto_buscar.n, 1), 8);
$$;
create or replace function auto_gasto_de_agente(agente uuid, usd numeric, tope numeric)
returns boolean language sql security definer set search_path = public as $$
  insert into auto_gasto_agente (agente_id, mes, usd) values (agente, to_char(now() at time zone 'America/Montevideo', 'YYYY-MM'), usd)
  on conflict (agente_id, mes) do update set usd = auto_gasto_agente.usd + excluded.usd
  returning usd < tope;
$$;
revoke all on function auto_buscar(uuid, text, int), auto_gasto_de_agente(uuid, numeric, numeric) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function auto_buscar(uuid, text, int), auto_gasto_de_agente(uuid, numeric, numeric) to service_role;
  end if;
end $$;

-- ── Funciones de la página (solo administradores) ──
create or replace function auto_agente(agente uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return (select json_build_object('id', a.id, 'org', a.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', a.nombre, 'descripcion', a.descripcion,
      'config', a.config, 'version', a.version, 'prendido', a.prendido, 'actualizado', a.actualizado,
      'gasto', coalesce((select g.usd from auto_gasto_agente g where g.agente_id = a.id and g.mes = to_char(now() at time zone 'America/Montevideo', 'YYYY-MM')), 0),
      'versiones', coalesce((select json_agg(json_build_object('numero', v.numero, 'nota', v.nota, 'autor', v.autor, 'creado', v.creado) order by v.numero desc)
        from (select * from auto_agente_versiones v where v.agente_id = a.id order by v.numero desc limit 30) v), '[]'),
      'memoria', coalesce((select json_agg(json_build_object('contacto', m.contacto, 'nombre', m.nombre, 'hechos', m.hechos, 'mensajes', jsonb_array_length(m.charla),
          'charla', m.charla, 'pasado', m.pasado, 'actualizado', m.actualizado) order by m.actualizado desc)
        from (select * from auto_memoria m where m.agente_id = a.id order by m.actualizado desc limit 200) m), '[]'),
      'documentos', coalesce((select json_agg(json_build_object('id', d.id, 'titulo', d.titulo, 'origen', d.origen, 'partes', d.partes, 'letras', d.letras, 'creado', d.creado) order by d.creado desc)
        from auto_documentos d where d.agente_id = a.id), '[]'),
      'flujos', coalesce((select json_agg(json_build_object('id', f.id, 'nombre', f.nombre)) from auto_flujos f
        where f.org_id = a.org_id and exists (select 1 from jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) n where n -> 'ajustes' ->> 'agente' = a.id::text)), '[]'))
    from auto_agentes a left join orgs o on o.id = a.org_id where a.id = agente);
end $$;

create or replace function auto_agente_guardar(agente uuid, org uuid, nombre text, descripcion text, config jsonb, base int, nota text default '')
returns json language plpgsql security definer set search_path = public as $$
declare r auto_agentes;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if length(trim(coalesce(nombre, ''))) not between 1 and 80 then raise exception 'agente_invalido: el nombre va de 1 a 80 letras'; end if;
  if jsonb_typeof(config) <> 'object' or octet_length(config::text) > 200000 or length(coalesce(config ->> 'instrucciones', '')) > 30000 then raise exception 'agente_invalido: ajustes demasiado grandes'; end if;
  if agente is null then
    if not exists (select 1 from orgs where id = org) then raise exception 'agente_invalido: empresa desconocida'; end if;
    insert into auto_agentes (org_id, nombre, descripcion, config) values (org, trim(nombre), left(coalesce(descripcion, ''), 300), config) returning * into r;
  else
    update auto_agentes a set nombre = trim(auto_agente_guardar.nombre), descripcion = left(coalesce(auto_agente_guardar.descripcion, ''), 300), config = auto_agente_guardar.config,
      version = a.version + 1, actualizado = now() where a.id = agente and a.version = base returning * into r;
    if r.id is null then raise exception 'otro_cambio'; end if;
  end if;
  insert into auto_agente_versiones (agente_id, numero, config, nota, autor) values (r.id, r.version, r.config, left(coalesce(nota, ''), 200), coalesce(auth.jwt() ->> 'email', ''));
  return json_build_object('id', r.id, 'version', r.version);
end $$;

create or replace function auto_agente_volver(agente uuid, numero int, base int)
returns json language plpgsql security definer set search_path = public as $$
declare c jsonb; a auto_agentes;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select v.config into c from auto_agente_versiones v where v.agente_id = agente and v.numero = auto_agente_volver.numero;
  select * into a from auto_agentes where id = agente;
  if c is null or a.id is null then raise exception 'no_existe'; end if;
  return auto_agente_guardar(agente, a.org_id, a.nombre, a.descripcion, c, base, 'Volví a la versión ' || numero);
end $$;

create or replace function auto_agente_prender(agente uuid, prender boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  update auto_agentes set prendido = prender, actualizado = now() where id = agente;
  return found;
end $$;

-- Memoria de una persona: corregir lo que sabe, u olvidarla del todo.
create or replace function auto_memoria_poner(agente uuid, contacto text, nombre text, hechos jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if jsonb_typeof(hechos) <> 'array' or jsonb_array_length(hechos) > 100 or octet_length(hechos::text) > 40000 then raise exception 'memoria_invalida'; end if;
  insert into auto_memoria (agente_id, contacto, nombre, hechos) values (agente, left(contacto, 120), left(coalesce(nombre, ''), 120), hechos)
  on conflict (agente_id, contacto) do update set nombre = excluded.nombre, hechos = excluded.hechos, actualizado = now();
  return true;
end $$;
create or replace function auto_memoria_borrar(agente uuid, contacto text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  delete from auto_memoria m where m.agente_id = agente and m.contacto = auto_memoria_borrar.contacto;
  return found;
end $$;

-- Documentos: llegan ya partidos desde la página (cada parte hasta 4000 letras).
create or replace function auto_doc_cargar(agente uuid, titulo text, origen text, partes text[])
returns bigint language plpgsql security definer set search_path = public as $$
declare d bigint;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if not exists (select 1 from auto_agentes where id = agente) then raise exception 'no_existe'; end if;
  if coalesce(array_length(partes, 1), 0) not between 1 and 400 or exists (select 1 from unnest(partes) p where length(p) > 4000) then raise exception 'documento_invalido'; end if;
  insert into auto_documentos (agente_id, titulo, origen, partes, letras) values (agente, left(trim(titulo), 160), left(coalesce(origen, ''), 160), array_length(partes, 1),
    (select sum(length(p)) from unnest(partes) p)) returning id into d;
  insert into auto_conocimiento (documento_id, agente_id, n, texto) select d, agente, i, p from unnest(partes) with ordinality u(p, i);
  return d;
end $$;
create or replace function auto_doc_borrar(documento bigint)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  delete from auto_documentos where id = documento;
  return found;
end $$;

-- Charlar con el agente desde la página: corre en modo prueba (nada sale afuera) con un contacto de prueba.
create or replace function auto_agente_charla(agente uuid, mensaje text, contacto text default 'prueba')
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); o uuid;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select a.org_id into o from auto_agentes a where a.id = agente;
  if o is null then raise exception 'no_existe'; end if;
  insert into auto_trabajos (org_id, agente_id, paso, datos) values (o, agente, '__agente',
    jsonb_build_object('mensaje', left(coalesce(mensaje, ''), 4000), 'contacto', left(coalesce(nullif(contacto, ''), 'prueba'), 60), 'corrida', c, 'prueba', true));
  return c;
end $$;
create or replace function auto_agente_corrida(corrida uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return coalesce((select json_agg(json_build_object('id', e.id, 'estado', e.estado, 'ms', e.ms, 'gasto', e.gasto_usd, 'detalle', e.detalle, 'creado', e.creado) order by e.id)
    from auto_ejecuciones e where e.corrida = auto_agente_corrida.corrida), '[]');
end $$;

-- Aprobar o rechazar algo que espera: si se aprueba, el paso vuelve a la cola con el OK; los datos se borran al decidir.
create or replace function auto_decidir(aprobacion bigint, aprobar boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare a auto_aprobaciones; quien text := coalesce(auth.jwt() ->> 'email', '');
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select * into a from auto_aprobaciones where id = aprobacion and estado = 'pendiente' for update;
  if a.id is null then return false; end if;
  update auto_aprobaciones set estado = case when aprobar then 'aprobada' else 'rechazada' end, decidido_por = quien, decidido = now(), datos = '{}' where id = a.id;
  if aprobar then
    insert into auto_trabajos (flujo_id, org_id, paso, datos) values (a.flujo_id, a.org_id, a.nodo, a.datos || jsonb_build_object('aprobado', a.id));
  else
    insert into auto_ejecuciones (flujo_id, org_id, corrida, nodo, paso, estado, ms, detalle) values (a.flujo_id, a.org_id, a.corrida, a.nodo, coalesce(a.detalle ->> 'bloque', ''), 'fin', 0,
      jsonb_build_object('resumen', 'No se hizo: lo rechazó ' || coalesce(nullif(quien, ''), 'alguien del equipo'), 'salida', 'fin'));
  end if;
  return true;
end $$;

-- Panel general: suma agentes y lo que espera aprobación.
create or replace function auto_panel()
returns json language plpgsql stable security definer set search_path = public as $$
declare mes_actual text := to_char(now() at time zone 'America/Montevideo', 'YYYY-MM');
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return json_build_object(
    'ahora', now(),
    'motor', (select row_to_json(m) from auto_motor m),
    'empresas', coalesce((select json_agg(json_build_object('id', o.id, 'nombre', o.name) order by o.name) from orgs o), '[]'),
    'modulos', coalesce((select json_agg(row_to_json(m) order by m.titulo) from auto_modulos m), '[]'),
    'flujos', coalesce((select json_agg(json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'receta', f.receta, 'nombre', f.nombre,
        'prendido', f.prendido, 'modo', f.modo, 'actualizado', f.actualizado, 'version', f.version, 'pasos', coalesce(jsonb_array_length(f.definicion -> 'nodos'), 0),
        'fallas', coalesce((select (s.valor #>> '{}')::int from auto_estado s where s.flujo_id = f.id and s.clave = 'fallas'), 0),
        'hoy', (select count(distinct e.corrida) from auto_ejecuciones e where e.flujo_id = f.id and e.creado > now() - interval '24 hours'),
        'errores', (select count(*) from auto_ejecuciones e where e.flujo_id = f.id and e.estado = 'error' and e.creado > now() - interval '24 hours'),
        'ultima', (select max(e.creado) from auto_ejecuciones e where e.flujo_id = f.id)) order by o.name, f.nombre)
      from auto_flujos f left join orgs o on o.id = f.org_id), '[]'),
    'agentes', coalesce((select json_agg(json_build_object('id', a.id, 'org', a.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', a.nombre, 'descripcion', a.descripcion,
        'prendido', a.prendido, 'version', a.version, 'modelo', a.config -> 'modelos' ->> 0, 'tope', a.config -> 'tope_usd',
        'herramientas', (select count(*) from jsonb_each(coalesce(a.config -> 'herramientas', '{}')) h where (h.value ->> 'on')::boolean),
        'personas', (select count(*) from auto_memoria m where m.agente_id = a.id and m.contacto not like 'prueba%'),
        'documentos', (select count(*) from auto_documentos d where d.agente_id = a.id),
        'gasto', coalesce((select g.usd from auto_gasto_agente g where g.agente_id = a.id and g.mes = mes_actual), 0)) order by o.name, a.nombre)
      from auto_agentes a left join orgs o on o.id = a.org_id), '[]'),
    'aprobaciones', coalesce((select json_agg(json_build_object('id', p.id, 'flujo_id', p.flujo_id, 'flujo', f.nombre, 'empresa', coalesce(o.name, '—'), 'nodo', p.nodo,
        'resumen', p.resumen, 'detalle', p.detalle, 'creado', p.creado) order by p.creado)
      from auto_aprobaciones p left join auto_flujos f on f.id = p.flujo_id left join orgs o on o.id = p.org_id where p.estado = 'pendiente'), '[]'),
    'cola', (select json_build_object('esperando', count(*) filter (where estado = 'pendiente'), 'corriendo', count(*) filter (where estado = 'corriendo'),
        'trabados', count(*) filter (where estado = 'error' and creado > now() - interval '7 days')) from auto_trabajos),
    'gasto', coalesce((select json_agg(json_build_object('org', g.org_id, 'empresa', coalesce(o.name, '—'), 'usd', g.usd, 'tope', g.tope_usd))
      from auto_gasto g left join orgs o on o.id = g.org_id where g.mes = mes_actual), '[]'),
    'ejecuciones', coalesce((select json_agg(x order by x.creado desc, x.id desc) from (
      select e.id, e.flujo_id, coalesce(nullif(f.nombre, ''), f.receta) flujo, coalesce(o.name, '—') empresa, e.corrida, e.nodo, e.paso, e.estado, e.ms, e.gasto_usd,
        e.detalle - 'datos' detalle, e.creado, e.trabajo_id trabajo,
        exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error') reintentable
      from auto_ejecuciones e join auto_flujos f on f.id = e.flujo_id left join orgs o on o.id = e.org_id order by e.creado desc, e.id desc limit 300) x), '[]'));
end $$;

revoke all on function auto_agente(uuid), auto_agente_guardar(uuid, uuid, text, text, jsonb, int, text), auto_agente_volver(uuid, int, int), auto_agente_prender(uuid, boolean),
  auto_memoria_poner(uuid, text, text, jsonb), auto_memoria_borrar(uuid, text), auto_doc_cargar(uuid, text, text, text[]), auto_doc_borrar(bigint),
  auto_agente_charla(uuid, text, text), auto_agente_corrida(uuid), auto_decidir(bigint, boolean), auto_panel() from public, anon;
grant execute on function auto_agente(uuid), auto_agente_guardar(uuid, uuid, text, text, jsonb, int, text), auto_agente_volver(uuid, int, int), auto_agente_prender(uuid, boolean),
  auto_memoria_poner(uuid, text, text, jsonb), auto_memoria_borrar(uuid, text), auto_doc_cargar(uuid, text, text, text[]), auto_doc_borrar(bigint),
  auto_agente_charla(uuid, text, text), auto_agente_corrida(uuid), auto_decidir(bigint, boolean), auto_panel() to authenticated;


-- ── v0.3 · Armar flujos desde la página, conexiones por empresa ──
-- El flujo con su dirección de webhook (token), para los disparadores «Llega un aviso».
create or replace function auto_flujo(flujo uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return (select json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', f.nombre, 'receta', f.receta, 'prendido', f.prendido,
      'modo', f.modo, 'version', f.version, 'token', f.token, 'definicion', f.definicion, 'actualizado', f.actualizado,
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

-- Flujo nuevo (en blanco o desde una plantilla) y copia de un flujo a otra empresa. Nacen apagados y en prueba.
create or replace function auto_flujo_crear(org uuid, nombre text, dibujo jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare err text; i uuid;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if not exists (select 1 from orgs where id = org) then raise exception 'empresa desconocida'; end if;
  if length(trim(coalesce(nombre, ''))) not between 1 and 80 then raise exception 'dibujo_invalido: el nombre va de 1 a 80 letras'; end if;
  err := auto_validar(dibujo);
  if err is not null then raise exception 'dibujo_invalido: %', err; end if;
  insert into auto_flujos (org_id, receta, nombre, definicion, version) values (org, coalesce(dibujo ->> 'plantilla', 'dibujo'), trim(nombre), dibujo, 1) returning id into i;
  insert into auto_versiones (flujo_id, numero, definicion, nota, autor) values (i, 1, dibujo, 'Creado', coalesce(auth.jwt() ->> 'email', ''));
  return i;
end $$;
create or replace function auto_flujo_copiar(flujo uuid, org uuid, nombre text)
returns uuid language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select f.definicion into d from auto_flujos f where f.id = flujo;
  if d is null then raise exception 'no_existe'; end if;
  -- los agentes son de cada empresa: en la copia a otra empresa el paso «Agente» queda sin elegir
  if not exists (select 1 from auto_flujos f where f.id = flujo and f.org_id = org) then
    d := jsonb_set(d, '{nodos}', (select jsonb_agg(case when n ->> 'bloque' = 'ia.agente' then jsonb_set(n, '{ajustes,agente}', '""') else n end) from jsonb_array_elements(d -> 'nodos') n));
  end if;
  return auto_flujo_crear(org, nombre, d);
end $$;

-- Conexiones: las claves llegan cifradas desde el navegador con la llave pública del motor (X25519). Ni la base ni la página pueden leerlas.
alter table auto_motor add column if not exists publica text;
create or replace function auto_clave_poner(org uuid, nombre text, cifrada text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if nombre !~ '^[a-z0-9_-]{2,30}$' or cifrada !~ '^v2:[A-Za-z0-9+/=]{40,4000}$' or not exists (select 1 from orgs where id = org) then raise exception 'clave_invalida'; end if;
  insert into auto_claves (org_id, nombre, valor, actualizado) values (org, nombre, cifrada, now())
  on conflict (org_id, nombre) do update set valor = excluded.valor, actualizado = now();
  return true;
end $$;
create or replace function auto_clave_borrar(org uuid, nombre text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  delete from auto_claves c where c.org_id = org and c.nombre = auto_clave_borrar.nombre;
  return found;
end $$;
-- Qué claves tiene cada empresa (solo los nombres y la fecha; nunca el valor).
create or replace function auto_conexiones()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return json_build_object('publica', (select publica from auto_motor where id = 1),
    'claves', coalesce((select json_agg(json_build_object('org', c.org_id, 'nombre', c.nombre, 'actualizado', c.actualizado, 'desdePagina', c.valor like 'v2:%')) from auto_claves c), '[]'));
end $$;
revoke all on function auto_flujo(uuid), auto_flujo_crear(uuid, text, jsonb), auto_flujo_copiar(uuid, uuid, text), auto_clave_poner(uuid, text, text), auto_clave_borrar(uuid, text), auto_conexiones() from public, anon;
grant execute on function auto_flujo(uuid), auto_flujo_crear(uuid, text, jsonb), auto_flujo_copiar(uuid, uuid, text), auto_clave_poner(uuid, text, text), auto_clave_borrar(uuid, text), auto_conexiones() to authenticated;

-- ── Módulos propios: integraciones armadas desde la página (un pedido web con campos), para todas las empresas ──
create table if not exists auto_modulos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z]{2,30}$'),   -- en el dibujo el bloque es «mod.<slug>»; no cambia nunca
  titulo text not null,
  ayuda text not null default '',
  icono text not null default 'modulo',
  campos jsonb not null default '[]',
  pedido jsonb not null default '{}',                           -- { metodo, url, cabeceras, cuerpo, auth_cabecera, auth_prefijo }
  conexion text not null default '',                            -- nombre de la clave de cada empresa (Conexiones)
  guardar_en text not null default '',
  version int not null default 1,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table auto_modulos enable row level security;
create or replace function auto_modulo_guardar(modulo uuid, datos jsonb, base int)
returns json language plpgsql security definer set search_path = public as $$
declare r auto_modulos; c jsonb;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if coalesce(datos ->> 'slug', '') !~ '^[a-z]{2,30}$' then raise exception 'modulo_invalido: el nombre corto va de 2 a 30 letras, sin espacios ni acentos'; end if;
  if length(trim(coalesce(datos ->> 'titulo', ''))) not between 1 and 60 then raise exception 'modulo_invalido: falta el título'; end if;
  if jsonb_typeof(datos -> 'campos') <> 'array' or jsonb_array_length(datos -> 'campos') > 20 then raise exception 'modulo_invalido: demasiados campos'; end if;
  for c in select * from jsonb_array_elements(datos -> 'campos') loop
    if coalesce(c ->> 'k', '') !~ '^[a-z_][a-z0-9_]{0,30}$' or coalesce(c ->> 't', '') not in ('texto', 'largo', 'numero', 'si_no') then
      raise exception 'modulo_invalido: el campo «%» necesita un nombre en minúsculas sin espacios', coalesce(nullif(c ->> 'l', ''), c ->> 'k', '?'); end if;
  end loop;
  if coalesce(datos #>> '{pedido,metodo}', '') not in ('GET', 'POST', 'PUT', 'PATCH', 'DELETE') or coalesce(datos #>> '{pedido,url}', '') !~ '^https://' then
    raise exception 'modulo_invalido: el pedido necesita método y una dirección que empiece con https://'; end if;
  if coalesce(datos ->> 'conexion', '') !~ '^[a-z0-9_-]{0,30}$' or coalesce(datos ->> 'guardar_en', '') !~ '^[a-zA-Z_]?\w{0,40}$' or octet_length(datos::text) > 60000 then
    raise exception 'modulo_invalido: la conexión y «guardar como» van en minúsculas sin espacios'; end if;
  if modulo is null then
    insert into auto_modulos (slug, titulo, ayuda, icono, campos, pedido, conexion, guardar_en)
      values (datos ->> 'slug', trim(datos ->> 'titulo'), left(coalesce(datos ->> 'ayuda', ''), 600), left(coalesce(nullif(datos ->> 'icono', ''), 'modulo'), 30), datos -> 'campos', datos -> 'pedido', coalesce(datos ->> 'conexion', ''), coalesce(datos ->> 'guardar_en', ''))
      returning * into r;
  else
    update auto_modulos m set titulo = trim(datos ->> 'titulo'), ayuda = left(coalesce(datos ->> 'ayuda', ''), 600), icono = left(coalesce(nullif(datos ->> 'icono', ''), 'modulo'), 30), campos = datos -> 'campos',
      pedido = datos -> 'pedido', conexion = coalesce(datos ->> 'conexion', ''), guardar_en = coalesce(datos ->> 'guardar_en', ''), version = m.version + 1, actualizado = now()
      where m.id = modulo and m.version = base returning * into r;
    if r.id is null then raise exception 'otro_cambio'; end if;
  end if;
  return row_to_json(r);
exception when unique_violation then raise exception 'modulo_invalido: ya hay un módulo con ese nombre corto';
end $$;
create or replace function auto_modulo_borrar(modulo uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select slug into s from auto_modulos where id = modulo;
  if exists (select 1 from auto_flujos f, jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) n where n ->> 'bloque' = 'mod.' || s) then raise exception 'en_uso'; end if;
  delete from auto_modulos where id = modulo;
  return found;
end $$;
revoke all on function auto_modulo_guardar(uuid, jsonb, int), auto_modulo_borrar(uuid) from public, anon;
grant execute on function auto_modulo_guardar(uuid, jsonb, int), auto_modulo_borrar(uuid) to authenticated;
