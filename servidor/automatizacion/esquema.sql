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
create index if not exists auto_trabajos_en_mano on auto_trabajos (org_id, tomado_en) where estado = 'corriendo';
create index if not exists auto_trabajos_viejos on auto_trabajos (creado) where estado in ('listo', 'error');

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
create index if not exists auto_ejecuciones_cuando on auto_ejecuciones (creado desc);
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
-- El motor renueva los que tiene en la mano cada 30 segundos: los que llevan 5 minutos sin renovarse (se cayó) vuelven a la cola.
create or replace function auto_tomar(n int, por_empresa int default 3)
returns setof auto_trabajos language plpgsql security definer set search_path = public as $$
begin
  update auto_trabajos set estado = 'pendiente' where estado = 'corriendo' and tomado_en < now() - interval '5 minutes';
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

-- ── Panel (unitytech.uy/girvo): solo administradores de Unity Tech (is_platform_admin) ──
create table if not exists auto_motor (                   -- latido del motor: el panel muestra si está en línea
  id int primary key default 1 check (id = 1),
  visto timestamptz not null default now(),
  version text not null default ''
);
alter table auto_motor enable row level security;

-- ── Quién puede qué. Una empresa entra a Girvo con las cuentas de Olumi que ya tiene, cuando Unity Tech le prende el acceso ──
-- Niveles: 1 mira · 2 arma (flujos, agentes, pruebas, aprobaciones) · 3 administra (prende, pone a funcionar, claves, equipo) · 4 Unity Tech.
-- El dueño y los administradores de la empresa son nivel 3; a los demás se lo da la empresa, de a uno. Los clientes de la empresa, nunca.
create table if not exists auto_empresas (
  org_id uuid primary key,
  activa boolean not null default false,                  -- sin esto solo la maneja Unity Tech
  equipo jsonb not null default '{}',                     -- { usuario: 1 | 2 | 3 }
  numeros text[] not null default '{}',                   -- los números de WhatsApp (Evolution) de esta empresa: no puede usar otros
  variables jsonb not null default '{}',                  -- {{var.nombre}} en cualquier paso
  max_flujos int check (max_flujos >= 0),                 -- flujos prendidos a la vez; vacío: sin tope
  max_corridas int check (max_corridas >= 0),             -- mensajes de verdad por mes; vacío: sin tope
  creado timestamptz not null default now()
);
create table if not exists auto_registro (                -- quién hizo qué (lo que cambia algo de verdad); se guarda un año
  id bigserial primary key,
  org_id uuid,
  quien text not null default '',
  que text not null,
  sobre text not null default '',
  creado timestamptz not null default now()
);
create index if not exists auto_registro_org on auto_registro (org_id, creado desc);
alter table auto_empresas enable row level security;
alter table auto_registro enable row level security;
alter table auto_gasto add column if not exists corridas int not null default 0;

create or replace function auto_nivel(o uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare n int; bien boolean := true;
begin
  if coalesce(is_platform_admin(), false) then return 4; end if;
  if o is null or auth.uid() is null then return 0; end if;
  select case when m.role in ('cliente', 'pendiente') then 0 when m.role in ('owner', 'admin') then 3 else coalesce((e.equipo ->> m.user_id::text)::int, 0) end into n
    from auto_empresas e join members m on m.org_id = e.org_id and m.user_id = auth.uid() where e.org_id = o and e.activa limit 1;
  -- Con la doble verificación activada en su cuenta, la contraseña sola no alcanza.
  if n > 0 and to_regprocedure('public.mfa_ok()') is not null then execute 'select public.mfa_ok()' into bien; end if;
  return case when bien then coalesce(n, 0) else 0 end;
end $$;
create or replace function auto_mias(n int default 1)     -- las empresas que ve quien entró
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(o.id), '{}') from orgs o where case when coalesce(is_platform_admin(), false) then true
    else o.id in (select m.org_id from members m join auto_empresas e on e.org_id = m.org_id and e.activa where m.user_id = auth.uid()) and auto_nivel(o.id) >= n end;
$$;
create or replace function auto_exigir(o uuid, n int)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auto_nivel(o) < n then raise exception 'sin_permiso'; end if;
end $$;
create or replace function auto_anotar(o uuid, que text, sobre text)
returns void language sql security definer set search_path = public as $$
  insert into auto_registro (org_id, quien, que, sobre) values (o, coalesce(auth.jwt() ->> 'email', ''), que, left(coalesce(sobre, ''), 300));
$$;
-- ¿A este agente lo usa un flujo que está funcionando? Entonces cambiarlo es cambiar lo que sale para afuera.
create or replace function auto_agente_en_vivo(agente uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from auto_agentes a join auto_flujos f on f.org_id = a.org_id, jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) n
    where a.id = agente and f.prendido and f.modo = 'real' and n -> 'ajustes' ->> 'agente' = agente::text);
end $$;

-- Lo primero que pregunta la página: quién soy, qué nivel tengo y en qué empresas.
create or replace function auto_yo()
returns json language plpgsql stable security definer set search_path = public as $$
declare u boolean := coalesce(is_platform_admin(), false); mias uuid[] := auto_mias(); codigo boolean := false; falta boolean := false;
begin
  -- Tiene acceso pero le falta el código de la doble verificación: la página se lo pide.
  if not u and mias = '{}' and to_regprocedure('public.mfa_ok()') is not null then execute 'select not public.mfa_ok()' into codigo; end if;
  if not u and to_regprocedure('public.is_platform_admin_sin_codigo()') is not null then execute 'select coalesce(public.is_platform_admin_sin_codigo(), false)' into falta; end if;
  return json_build_object('unity', u, 'nivel', case when u then 4 else coalesce((select max(auto_nivel(x)) from unnest(mias) x), 0) end,
    'codigo', falta or codigo and exists (select 1 from members m join auto_empresas e on e.org_id = m.org_id and e.activa where m.user_id = auth.uid() and m.role not in ('cliente', 'pendiente')),
    'niveles', coalesce((select json_object_agg(x, auto_nivel(x)) from unnest(mias) x), '{}'));
end $$;

-- El equipo de una empresa en Girvo: quién entra y qué puede. Lo maneja quien administra la empresa.
create or replace function auto_equipo(org uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform auto_exigir(org, 3);
  return (select json_build_object('activa', coalesce(e.activa, false), 'numeros', coalesce(e.numeros, '{}'), 'max_flujos', e.max_flujos, 'max_corridas', e.max_corridas,
      'corridas', coalesce((select g.corridas from auto_gasto g where g.org_id = auto_equipo.org and g.mes = to_char(now() at time zone 'America/Montevideo', 'YYYY-MM')), 0),
      'tope', (select g.tope_usd from auto_gasto g where g.org_id = auto_equipo.org order by g.mes desc limit 1),
      'personas', coalesce((select json_agg(json_build_object('id', m.user_id, 'nombre', coalesce(nullif(m.display_name, ''), m.email, '—'), 'email', m.email, 'rol', m.role,
          'nivel', case when m.role in ('owner', 'admin') then 3 else coalesce((e.equipo ->> m.user_id::text)::int, 0) end, 'fijo', m.role in ('owner', 'admin')) order by m.role in ('owner', 'admin') desc, m.display_name)
        from members m where m.org_id = auto_equipo.org and m.role not in ('cliente', 'pendiente')), '[]'),
      'registro', coalesce((select json_agg(json_build_object('quien', r.quien, 'que', r.que, 'sobre', r.sobre, 'creado', r.creado) order by r.id desc) from (select * from auto_registro r where r.org_id = auto_equipo.org order by r.id desc limit 60) r), '[]'))
    from (select 1) x left join auto_empresas e on e.org_id = auto_equipo.org);
end $$;
create or replace function auto_equipo_poner(org uuid, usuario uuid, nivel int)
returns void language plpgsql security definer set search_path = public as $$
declare quien text;
begin
  perform auto_exigir(org, 3);
  select coalesce(nullif(m.display_name, ''), m.email) into quien from members m where m.org_id = auto_equipo_poner.org and m.user_id = usuario and m.role not in ('cliente', 'pendiente', 'owner', 'admin');
  if not found or nivel not between 0 and 3 then raise exception 'persona_invalida'; end if;
  insert into auto_empresas (org_id, equipo) values (org, jsonb_build_object(usuario, nivel))
    on conflict (org_id) do update set equipo = case when nivel = 0 then auto_empresas.equipo - usuario::text else auto_empresas.equipo || jsonb_build_object(usuario, nivel) end;
  perform auto_anotar(org, (array['le sacó Girvo a', 'dejó mirar a', 'dejó armar a', 'dejó administrar a'])[nivel + 1], quien);
end $$;
-- Prender el acceso de una empresa, sus números y sus topes: solo Unity Tech.
create or replace function auto_empresa_poner(org uuid, datos jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare n text[];
begin
  perform auto_exigir(null, 4);
  if not exists (select 1 from orgs where id = org) then raise exception 'empresa desconocida'; end if;
  select coalesce(array_agg(distinct x), '{}') into n from jsonb_array_elements_text(coalesce(datos -> 'numeros', '[]')) x where x ~ '^[A-Za-z0-9_.-]{1,60}$';
  insert into auto_empresas (org_id, activa, numeros, max_flujos, max_corridas) values (org, coalesce((datos ->> 'activa')::boolean, false), n, (datos ->> 'max_flujos')::int, (datos ->> 'max_corridas')::int)
    on conflict (org_id) do update set activa = excluded.activa, numeros = excluded.numeros, max_flujos = excluded.max_flujos, max_corridas = excluded.max_corridas;
  perform auto_anotar(org, case when (datos ->> 'activa')::boolean then 'prendió el acceso' else 'apagó el acceso' end, coalesce('con los números ' || nullif(array_to_string(n, ', '), ''), 'sin números de WhatsApp'));
end $$;
-- Variables de la empresa. Con null solo las lee. No son para claves: las claves van en Conexiones.
create or replace function auto_variables(org uuid, nuevas jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir(org, case when nuevas is null then 1 else 2 end);
  if nuevas is not null then
    if jsonb_typeof(nuevas) <> 'object' or octet_length(nuevas::text) > 20000 or exists (select 1 from jsonb_each(nuevas) x(k, v) where k !~ '^[a-z_][a-z0-9_]{0,40}$' or jsonb_typeof(v) <> 'string') then raise exception 'variables_invalidas'; end if;
    insert into auto_empresas (org_id, variables) values (org, nuevas) on conflict (org_id) do update set variables = excluded.variables;
    perform auto_anotar(org, 'cambió', 'las variables de la empresa');
  end if;
  return coalesce((select e.variables from auto_empresas e where e.org_id = org), '{}');
end $$;
-- Cambiar la dirección de un flujo (si se le escapó a alguien): la de antes deja de andar en el momento.
create or replace function auto_flujo_direccion(flujo uuid)
returns text language plpgsql security definer set search_path = public as $$
declare t text; o uuid := (select f.org_id from auto_flujos f where f.id = flujo);
begin
  perform auto_exigir(o, 3);
  update auto_flujos f set token = replace(gen_random_uuid()::text, '-', ''), actualizado = now() where f.id = flujo returning token into t;
  perform auto_anotar(o, 'cambió la dirección de', '«' || (select nombre from auto_flujos where id = flujo) || '»');
  return t;
end $$;

-- ── El avance de un paso, en un solo pedido y todo o nada (lo llama el motor) ──
-- p = { org, flujo, trabajo, intento, estado, error, en, registro, sigue: [{ paso, datos, en }], bien, cuenta }. Devuelve false si la empresa llegó a
-- su tope de mensajes del mes (cuenta = arranca una corrida de verdad). Si ese trabajo ya lo tomó otro motor, no hace nada y avisa.
create or replace function auto_avanzar(p jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare o uuid := (p ->> 'org')::uuid; f uuid := (p ->> 'flujo')::uuid; m text := to_char(now() at time zone 'America/Montevideo', 'YYYY-MM'); n int; r jsonb := p -> 'registro';
begin
  if (p ->> 'cuenta')::boolean then
    insert into auto_gasto (org_id, mes, corridas, tope_usd) values (o, m, 1, coalesce((select g.tope_usd from auto_gasto g where g.org_id = o order by g.mes desc limit 1), 20))
      on conflict (org_id, mes) do update set corridas = auto_gasto.corridas + 1 returning corridas into n;
    if n > (select e.max_corridas from auto_empresas e where e.org_id = o) then return false; end if;
  end if;
  if p ->> 'trabajo' is not null then
    update auto_trabajos t set estado = p ->> 'estado', error = p ->> 'error', datos = case when p ->> 'estado' = 'listo' then '{}' else t.datos end, correr_en = coalesce((p ->> 'en')::timestamptz, t.correr_en)
      where t.id = (p ->> 'trabajo')::bigint and (p ->> 'intento' is null or (t.estado = 'corriendo' and t.intentos = (p ->> 'intento')::int));
    if not found then raise exception 'ya_tomado'; end if;
  end if;
  insert into auto_trabajos (flujo_id, org_id, paso, datos, correr_en) select f, o, x ->> 'paso', x -> 'datos', (x ->> 'en')::timestamptz from jsonb_array_elements(coalesce(p -> 'sigue', '[]')) x;
  if jsonb_typeof(r) = 'object' then
    insert into auto_ejecuciones (flujo_id, agente_id, org_id, trabajo_id, corrida, nodo, paso, estado, ms, gasto_usd, detalle)
      values ((r ->> 'flujo_id')::uuid, (r ->> 'agente_id')::uuid, o, (r ->> 'trabajo_id')::bigint, (r ->> 'corrida')::uuid, r ->> 'nodo', coalesce(r ->> 'paso', ''), r ->> 'estado', (r ->> 'ms')::int, coalesce((r ->> 'gasto_usd')::numeric, 0), r -> 'detalle');
  end if;
  if (p ->> 'bien')::boolean then delete from auto_estado where flujo_id = f and clave = 'fallas'; end if;
  return true;
end $$;

-- ── Tablas propias: datos de la empresa que usan los flujos (clientes, turnos, pedidos) y se ven y cambian desde la página ──
create table if not exists auto_tablas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  nombre text not null,
  columnas text[] not null,
  creado timestamptz not null default now()
);
create unique index if not exists auto_tablas_nombre on auto_tablas (org_id, lower(nombre));
create table if not exists auto_filas (
  id bigserial primary key,
  tabla_id uuid not null references auto_tablas on delete cascade,
  datos jsonb not null default '{}',
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists auto_filas_tabla on auto_filas (tabla_id, id desc);
alter table auto_tablas enable row level security;
alter table auto_filas enable row level security;

-- Deja solo las columnas de la tabla, todo como texto y con largo máximo.
create or replace function auto_tabla_limpia(cols text[], d jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(k, left(v #>> '{}', 5000)), '{}') from jsonb_each(case when jsonb_typeof(d) = 'object' then d else '{}' end) x(k, v) where k = any (cols) and v <> 'null';
$$;
-- Lo que hace el motor con una tabla de SU empresa: leer, guardar (cambia la fila donde una columna vale algo, o suma una) y borrar.
create or replace function auto_tabla_usar(org uuid, hacer text, tabla text, p jsonb default '{}')
returns json language plpgsql security definer set search_path = public as $$
declare t auto_tablas; d jsonb; c text := nullif(p ->> 'columna', ''); v text := lower(trim(coalesce(p ->> 'valor', ''))); n int; i bigint;
begin
  select * into t from auto_tablas x where x.org_id = org and lower(x.nombre) = lower(trim(tabla));
  if t.id is null then raise exception 'no hay una tabla «%»', left(tabla, 60); end if;
  if c is not null and not c = any (t.columnas) then raise exception 'la tabla «%» no tiene una columna «%»', t.nombre, left(c, 40); end if;
  if hacer = 'leer' then
    return json_build_object('cuantas', (select count(*) from auto_filas f where f.tabla_id = t.id and (c is null or lower(trim(coalesce(f.datos ->> c, ''))) = v)),
      'filas', coalesce((select json_agg(jsonb_build_object('fila', x.id) || x.datos order by x.id) from (select f.id, f.datos from auto_filas f where f.tabla_id = t.id and (c is null or lower(trim(coalesce(f.datos ->> c, ''))) = v)
        order by f.id desc limit least(greatest(coalesce((p ->> 'maximo')::int, 100), 1), 1000)) x), '[]'));
  elsif hacer = 'borrar' then
    if c is null then raise exception 'para borrar hay que decir de qué filas'; end if;
    delete from auto_filas f where f.tabla_id = t.id and lower(trim(coalesce(f.datos ->> c, ''))) = v; get diagnostics n = row_count;
    return json_build_object('borradas', n);
  end if;
  d := auto_tabla_limpia(t.columnas, p -> 'datos');
  if d = '{}' then raise exception 'ninguno de los datos es una columna de «%»', t.nombre; end if;
  perform 1 from auto_tablas x where x.id = t.id for update;        -- dos mensajes a la vez no crean la misma fila dos veces
  if c is not null then
    update auto_filas f set datos = f.datos || d, actualizado = now() where f.tabla_id = t.id and lower(trim(coalesce(f.datos ->> c, ''))) = v; get diagnostics n = row_count;
    if n > 0 then return json_build_object('cambiadas', n); end if;
  end if;
  if (select count(*) from auto_filas f where f.tabla_id = t.id) >= 50000 then raise exception 'la tabla «%» llegó a 50.000 filas', t.nombre; end if;
  insert into auto_filas (tabla_id, datos) values (t.id, d) returning id into i;
  return json_build_object('nueva', i);
end $$;
-- Lo que hace la página con las tablas.
create or replace function auto_tablas_ver()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', t.id, 'org', t.org_id, 'nombre', t.nombre, 'columnas', t.columnas, 'filas', (select count(*) from auto_filas f where f.tabla_id = t.id)) order by t.nombre), '[]') from auto_tablas t where t.org_id = any (auto_mias());
$$;
create or replace function auto_tabla_guardar(tabla uuid, org uuid, nombre text, columnas text[], renombrar jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid := tabla; k text; v text;
begin
  perform auto_exigir(coalesce((select t.org_id from auto_tablas t where t.id = tabla), org), 2);
  if length(trim(coalesce(nombre, ''))) not between 1 and 60 then raise exception 'tabla_invalida: el nombre va de 1 a 60 letras'; end if;
  if coalesce(array_length(columnas, 1), 0) not between 1 and 40 or exists (select 1 from unnest(columnas) c where c !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9_ ]{0,39}$' or c = 'fila') or (select count(distinct lower(c)) from unnest(columnas) c) <> array_length(columnas, 1) then
    raise exception 'tabla_invalida: las columnas van de 1 a 40, sin repetir, con letras y números'; end if;
  if tabla is null then
    if (select count(*) from auto_tablas t where t.org_id = auto_tabla_guardar.org) >= 100 then raise exception 'tabla_invalida: la empresa llegó a 100 tablas'; end if;
    insert into auto_tablas (org_id, nombre, columnas) values (org, trim(nombre), columnas) returning id into i;
  else
    for k, v in select * from jsonb_each_text(renombrar) loop
      if v = any (columnas) and k <> v then update auto_filas f set datos = (f.datos - k) || jsonb_build_object(v, f.datos -> k) where f.tabla_id = tabla and f.datos ? k; end if;
    end loop;
    update auto_tablas t set nombre = trim(auto_tabla_guardar.nombre), columnas = auto_tabla_guardar.columnas where t.id = tabla;
  end if;
  return i;
exception when unique_violation then raise exception 'tabla_invalida: ya hay una tabla con ese nombre';
end $$;
create or replace function auto_tabla_borrar(tabla uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare t auto_tablas;
begin
  select * into t from auto_tablas x where x.id = tabla;
  perform auto_exigir(t.org_id, 3);
  delete from auto_tablas x where x.id = tabla;
  perform auto_anotar(t.org_id, 'borró', 'la tabla «' || t.nombre || '»');
  return true;
end $$;
create or replace function auto_tabla_filas(tabla uuid, buscar text default '', desde int default 0, limite int default 50)
returns json language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || replace(replace(replace(trim(coalesce(buscar, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform auto_exigir((select t.org_id from auto_tablas t where t.id = tabla), 1);
  return json_build_object('total', (select count(*) from auto_filas f where f.tabla_id = tabla and (q = '%%' or f.datos::text ilike q)),
    'filas', coalesce((select json_agg(json_build_object('id', x.id, 'datos', x.datos, 'actualizado', x.actualizado) order by x.id desc) from (select * from auto_filas f where f.tabla_id = tabla and (q = '%%' or f.datos::text ilike q)
      order by f.id desc limit least(greatest(limite, 1), 5000) offset greatest(desde, 0)) x), '[]'));
end $$;
create or replace function auto_tabla_fila(tabla uuid, fila bigint, datos jsonb)   -- fila sin número: nueva; datos null: borrar
returns bigint language plpgsql security definer set search_path = public as $$
declare t auto_tablas; i bigint := fila;
begin
  select * into t from auto_tablas x where x.id = tabla;
  perform auto_exigir(t.org_id, 2);
  if datos is null then delete from auto_filas f where f.id = fila and f.tabla_id = tabla;
  elsif fila is null then
    if (select count(*) from auto_filas f where f.tabla_id = tabla) >= 50000 then raise exception 'tabla_llena'; end if;
    insert into auto_filas (tabla_id, datos) values (tabla, auto_tabla_limpia(t.columnas, datos)) returning id into i;
  else update auto_filas f set datos = auto_tabla_limpia(t.columnas, auto_tabla_fila.datos), actualizado = now() where f.id = fila and f.tabla_id = tabla; end if;
  return i;
end $$;
create or replace function auto_tabla_sumar(tabla uuid, filas jsonb)               -- traer una planilla (CSV): hasta 5000 filas por vez
returns int language plpgsql security definer set search_path = public as $$
declare t auto_tablas; n int;
begin
  select * into t from auto_tablas x where x.id = tabla;
  perform auto_exigir(t.org_id, 2);
  if jsonb_typeof(filas) <> 'array' or jsonb_array_length(filas) > 5000 or octet_length(filas::text) > 5000000 or (select count(*) from auto_filas f where f.tabla_id = tabla) + jsonb_array_length(filas) > 50000 then raise exception 'tabla_llena'; end if;
  insert into auto_filas (tabla_id, datos) select tabla, auto_tabla_limpia(t.columnas, x) from jsonb_array_elements(filas) x where auto_tabla_limpia(t.columnas, x) <> '{}';
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function auto_cambiar(flujo uuid, prender boolean default null, nuevo_modo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o uuid := (select f.org_id from auto_flujos f where f.id = flujo); tope int := (select e.max_flujos from auto_empresas e where e.org_id = o);
begin
  perform auto_exigir(o, 3);
  if prender and tope is not null and (select count(*) from auto_flujos f where f.org_id = o and f.prendido and f.id <> flujo) >= tope then raise exception 'tope_flujos: %', tope; end if;
  update auto_flujos set prendido = coalesce(prender, prendido), modo = coalesce(nuevo_modo, modo), actualizado = now() where id = flujo;
  perform auto_anotar(o, case when prender then 'prendió' when prender = false then 'apagó' when nuevo_modo = 'real' then 'puso a funcionar' else 'pasó a prueba' end, 'el flujo «' || (select nombre from auto_flujos where id = flujo) || '»');
end $$;

create or replace function auto_poner_tope(org uuid, tope numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir(org, 3);
  insert into auto_gasto (org_id, mes, tope_usd) values (org, to_char(now() at time zone 'America/Montevideo', 'YYYY-MM'), tope)
  on conflict (org_id, mes) do update set tope_usd = excluded.tope_usd;
end $$;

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

-- Lo que había en los datos del flujo después de un paso (para el detalle en la página).
create or replace function auto_paso(ejecucion bigint)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform auto_exigir((select e.org_id from auto_ejecuciones e where e.id = ejecucion), 1);
  return (select json_build_object('id', e.id, 'nodo', e.nodo, 'detalle', e.detalle, 'creado', e.creado) from auto_ejecuciones e where e.id = ejecucion);
end $$;

-- Vuelve a poner en la cola un paso que quedó en error (con los datos que tenía).
create or replace function auto_reintentar(trabajo bigint)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir((select t.org_id from auto_trabajos t where t.id = trabajo), 2);
  update auto_trabajos set estado = 'pendiente', intentos = 0, correr_en = now(), error = null where id = trabajo and estado = 'error';
  return found;
end $$;

-- Volver a una versión anterior: se guarda como versión nueva (no se pierde nada de lo que había).
create or replace function auto_volver(flujo uuid, numero int, base int)
returns int language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 2);
  select v.definicion into d from auto_versiones v where v.flujo_id = flujo and v.numero = auto_volver.numero;
  if d is null then raise exception 'no_existe'; end if;
  return auto_guardar(flujo, d, base, 'Volví a la versión ' || numero);
end $$;

-- El dibujo de una versión guardada, para comparar dos versiones en la página (solo lee).
create or replace function auto_version(flujo uuid, numero int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 1);
  return (select v.definicion from auto_versiones v where v.flujo_id = flujo and v.numero = auto_version.numero);
end $$;

-- ── v0.7 · Trabajos que pide la página al motor: copiloto, entrar con una cuenta y mirar un servidor MCP. La respuesta queda en auto_ejecuciones ──
create or replace function auto_pedir(org uuid, que text, datos jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); ok text[] := case que when 'copiloto' then array['pedido', 'charla', 'dibujo', 'error'] when 'cuenta' then array['nombre', 'cifrado'] when 'mcp' then array['url', 'conexion'] end;
begin
  perform auto_exigir(org, case when que = 'cuenta' then 3 else 2 end);
  if ok is null or jsonb_typeof(datos) <> 'object' or octet_length(datos::text) > 400000 or not exists (select 1 from orgs where id = org) then raise exception 'pedido_invalido'; end if;
  insert into auto_trabajos (org_id, paso, datos) values (org, '__' || que, (select coalesce(jsonb_object_agg(k, v), '{}') from jsonb_each(datos) x(k, v) where k = any (ok)) || jsonb_build_object('corrida', c));
  return c;
end $$;
-- La aplicación de Google o Microsoft de Unity Tech: el identificador es público (va en la dirección a la que se manda a la persona) y el secreto llega cifrado.
alter table auto_motor add column if not exists apps jsonb not null default '{}';
create or replace function auto_app_poner(prov text, id text, cifrado text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir(null, 4);
  if prov not in ('google', 'microsoft') or auto_app_poner.id !~ '^[A-Za-z0-9._-]{8,200}$' or cifrado !~ '^v2:[A-Za-z0-9+/=]+$' or length(cifrado) > 4003 then raise exception 'app_invalida'; end if;
  update auto_motor m set apps = m.apps || jsonb_build_object(prov, jsonb_build_object('id', auto_app_poner.id, 'secreto', cifrado)) where m.id = 1;
  return found;
end $$;
-- Qué usa cada flujo y cada agente (para saber qué depende de una conexión o de un módulo antes de tocarlos) y cuánto cuesta cada mensaje de un agente.
create or replace function auto_usos()
returns json language plpgsql stable security definer set search_path = public as $$
declare mias uuid[] := auto_mias();
begin
  return json_build_object(
    'flujos', coalesce((select json_agg(json_build_object('id', f.id, 'org', f.org_id, 'nombre', f.nombre, 'prendido', f.prendido, 'pasos',
        (select json_agg(json_build_object('nombre', n ->> 'nombre', 'bloque', n ->> 'bloque', 'conexion', n -> 'ajustes' ->> 'conexion', 'secreto', n -> 'ajustes' ->> 'secreto', 'modelos', n -> 'ajustes' -> 'modelos', 'agente', n -> 'ajustes' ->> 'agente'))
         from jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) n))) from auto_flujos f where f.archivado is null and f.org_id = any (mias)), '[]'),
    'agentes', coalesce((select json_agg(json_build_object('id', a.id, 'org', a.org_id, 'nombre', a.nombre, 'prendido', a.prendido, 'modelos', a.config -> 'modelos', 'mcp', (select json_agg(m ->> 'conexion') from jsonb_array_elements(case when jsonb_typeof(a.config -> 'mcp') = 'array' then a.config -> 'mcp' else '[]' end) m where (m ->> 'on')::boolean),
        'herramientas', (select json_object_agg(h.key, h.value ->> 'conexion') from jsonb_each(coalesce(a.config -> 'herramientas', '{}')) h where (h.value ->> 'on')::boolean))) from auto_agentes a where a.org_id = any (mias)), '[]'),
    'costos', coalesce((select json_agg(x) from (select e.detalle -> 'ia' ->> 'agente' agente, count(*) mensajes, sum(e.gasto_usd) usd, round(avg((e.detalle -> 'ia' -> 'fichas' ->> 0)::numeric + (e.detalle -> 'ia' -> 'fichas' ->> 1)::numeric)) fichas, round(avg(e.ms)) ms
        from auto_ejecuciones e where e.creado > now() - interval '30 days' and e.org_id = any (mias) and e.detalle -> 'ia' ->> 'agente' is not null and e.gasto_usd > 0 group by 1) x), '[]'));
end $$;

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
-- La guardia (17/12): ritmo de mensajes del número y los intentos de manipular al agente (solo el motivo y la fecha, nunca el texto).
alter table auto_memoria add column if not exists guardia jsonb not null default '{}';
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

-- ── Funciones de la página (solo administradores) ──
create or replace function auto_agente(agente uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform auto_exigir((select a.org_id from auto_agentes a where a.id = agente), 1);
  return (select json_build_object('id', a.id, 'org', a.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', a.nombre, 'descripcion', a.descripcion,
      'config', a.config, 'version', a.version, 'prendido', a.prendido, 'actualizado', a.actualizado,
      'gasto', coalesce((select g.usd from auto_gasto_agente g where g.agente_id = a.id and g.mes = to_char(now() at time zone 'America/Montevideo', 'YYYY-MM')), 0),
      'versiones', coalesce((select json_agg(json_build_object('numero', v.numero, 'nota', v.nota, 'autor', v.autor, 'creado', v.creado) order by v.numero desc)
        from (select * from auto_agente_versiones v where v.agente_id = a.id order by v.numero desc limit 30) v), '[]'),
      'memoria', coalesce((select json_agg(json_build_object('contacto', m.contacto, 'nombre', m.nombre, 'hechos', m.hechos, 'mensajes', jsonb_array_length(m.charla),
          'charla', m.charla, 'pasado', m.pasado, 'guardia', m.guardia -> 'intentos', 'actualizado', m.actualizado) order by m.actualizado desc)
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
  org := coalesce((select a.org_id from auto_agentes a where a.id = agente), org);
  perform auto_exigir(org, case when auto_agente_en_vivo(agente) then 3 else 2 end);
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
  select v.config into c from auto_agente_versiones v where v.agente_id = agente and v.numero = auto_agente_volver.numero;
  select * into a from auto_agentes where id = agente;
  if c is null or a.id is null then raise exception 'no_existe'; end if;
  return auto_agente_guardar(agente, a.org_id, a.nombre, a.descripcion, c, base, 'Volví a la versión ' || numero);
end $$;

create or replace function auto_agente_prender(agente uuid, prender boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir((select a.org_id from auto_agentes a where a.id = agente), 3);
  update auto_agentes set prendido = prender, actualizado = now() where id = agente;
  return found;
end $$;

-- Memoria de una persona: corregir lo que sabe, u olvidarla del todo.
create or replace function auto_memoria_poner(agente uuid, contacto text, nombre text, hechos jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir((select a.org_id from auto_agentes a where a.id = agente), 2);
  if jsonb_typeof(hechos) <> 'array' or jsonb_array_length(hechos) > 100 or octet_length(hechos::text) > 40000 then raise exception 'memoria_invalida'; end if;
  insert into auto_memoria (agente_id, contacto, nombre, hechos) values (agente, left(contacto, 120), left(coalesce(nombre, ''), 120), hechos)
  on conflict (agente_id, contacto) do update set nombre = excluded.nombre, hechos = excluded.hechos, actualizado = now();
  return true;
end $$;
create or replace function auto_memoria_borrar(agente uuid, contacto text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir((select a.org_id from auto_agentes a where a.id = agente), 2);
  delete from auto_memoria m where m.agente_id = agente and m.contacto = auto_memoria_borrar.contacto;
  return found;
end $$;

-- Documentos: llegan ya partidos desde la página (cada parte hasta 4000 letras).
create or replace function auto_doc_cargar(agente uuid, titulo text, origen text, partes text[])
returns bigint language plpgsql security definer set search_path = public as $$
declare d bigint;
begin
  perform auto_exigir((select a.org_id from auto_agentes a where a.id = agente), case when auto_agente_en_vivo(agente) then 3 else 2 end);
  if not exists (select 1 from auto_agentes where id = agente) then raise exception 'no_existe'; end if;
  if coalesce(array_length(partes, 1), 0) not between 1 and 400 or exists (select 1 from unnest(partes) p where length(p) > 4000) then raise exception 'documento_invalido'; end if;
  insert into auto_documentos (agente_id, titulo, origen, partes, letras) values (agente, left(trim(titulo), 160), left(coalesce(origen, ''), 160), array_length(partes, 1),
    (select sum(length(p)) from unnest(partes) p)) returning id into d;
  insert into auto_conocimiento (documento_id, agente_id, n, texto) select d, agente, i, p from unnest(partes) with ordinality u(p, i);
  return d;
end $$;
create or replace function auto_doc_borrar(documento bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select d.agente_id into a from auto_documentos d where d.id = documento;
  perform auto_exigir((select x.org_id from auto_agentes x where x.id = a), case when auto_agente_en_vivo(a) then 3 else 2 end);
  delete from auto_documentos where id = documento;
  return found;
end $$;

-- Charlar con el agente desde la página: corre en modo prueba (nada sale afuera) con un contacto de prueba.
create or replace function auto_agente_charla(agente uuid, mensaje text, contacto text default 'prueba')
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); o uuid;
begin
  perform auto_exigir((select a.org_id from auto_agentes a where a.id = agente), 2);
  select a.org_id into o from auto_agentes a where a.id = agente;
  if o is null then raise exception 'no_existe'; end if;
  insert into auto_trabajos (org_id, agente_id, paso, datos) values (o, agente, '__agente',
    jsonb_build_object('mensaje', left(coalesce(mensaje, ''), 4000), 'contacto', left(coalesce(nullif(contacto, ''), 'prueba'), 60), 'corrida', c, 'prueba', true));
  return c;
end $$;
create or replace function auto_agente_corrida(corrida uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  return coalesce((select json_agg(json_build_object('id', e.id, 'estado', e.estado, 'ms', e.ms, 'gasto', e.gasto_usd, 'detalle', e.detalle, 'creado', e.creado) order by e.id)
    from auto_ejecuciones e where e.corrida = auto_agente_corrida.corrida and e.org_id = any (auto_mias())), '[]');
end $$;

-- Aprobar o rechazar algo que espera: si se aprueba, el paso vuelve a la cola con el OK; los datos se borran al decidir.
create or replace function auto_decidir(aprobacion bigint, aprobar boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare a auto_aprobaciones; quien text := coalesce(auth.jwt() ->> 'email', '');
begin
  perform auto_exigir((select x.org_id from auto_aprobaciones x where x.id = aprobacion), 2);
  select * into a from auto_aprobaciones where id = aprobacion and estado = 'pendiente' for update;
  if a.id is null then return false; end if;
  update auto_aprobaciones set estado = case when aprobar then 'aprobada' else 'rechazada' end, decidido_por = quien, decidido = now(), datos = '{}' where id = a.id;
  if aprobar then
    insert into auto_trabajos (flujo_id, org_id, paso, datos) values (a.flujo_id, a.org_id, a.nodo, a.datos || jsonb_build_object('aprobado', a.id));
  else
    insert into auto_ejecuciones (flujo_id, org_id, corrida, nodo, paso, estado, ms, detalle) values (a.flujo_id, a.org_id, a.corrida, a.nodo, coalesce(a.detalle ->> 'bloque', ''), 'fin', 0,
      jsonb_build_object('resumen', 'No se hizo: lo rechazó ' || coalesce(nullif(quien, ''), 'alguien del equipo'), 'salida', 'fin'));
  end if;
  perform auto_anotar(a.org_id, case when aprobar then 'aprobó' else 'rechazó' end, left(a.resumen, 200));
  return true;
end $$;

-- Flujo nuevo (en blanco o desde una plantilla) y copia de un flujo a otra empresa. Nacen apagados y en prueba.
create or replace function auto_flujo_crear(org uuid, nombre text, dibujo jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare err text; i uuid;
begin
  perform auto_exigir(org, 2);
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
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 1);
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
create or replace function auto_clave_borrar(org uuid, nombre text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir(org, case when nombre in ('entrada', 'evolution') then 4 else 3 end);
  delete from auto_claves c where c.org_id = org and c.nombre = auto_clave_borrar.nombre;
  if not found then return false; end if;
  perform auto_anotar(org, 'borró', 'la conexión «' || nombre || '»');
  return true;
end $$;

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
alter table auto_modulos add column if not exists org_id uuid;        -- vacío: de Unity Tech, para todas las empresas
alter table auto_modulos enable row level security;
create or replace function auto_modulo_guardar(modulo uuid, datos jsonb, base int)
returns json language plpgsql security definer set search_path = public as $$
declare r auto_modulos; c jsonb; o uuid;
begin
  o := case when modulo is null then nullif(datos ->> 'org', '')::uuid else (select m.org_id from auto_modulos m where m.id = modulo) end;
  perform auto_exigir(o, case when o is null then 4 else 2 end);   -- sin empresa: es de todas, y solo lo toca Unity Tech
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
    insert into auto_modulos (org_id, slug, titulo, ayuda, icono, campos, pedido, conexion, guardar_en)
      values (o, datos ->> 'slug', trim(datos ->> 'titulo'), left(coalesce(datos ->> 'ayuda', ''), 600), left(coalesce(nullif(datos ->> 'icono', ''), 'modulo'), 30), datos -> 'campos', datos -> 'pedido', coalesce(datos ->> 'conexion', ''), coalesce(datos ->> 'guardar_en', ''))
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
declare s text; o uuid;
begin
  select org_id into o from auto_modulos where id = modulo;
  perform auto_exigir(o, case when o is null then 4 else 3 end);
  select slug into s from auto_modulos where id = modulo;
  if exists (select 1 from auto_flujos f, jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) n where n ->> 'bloque' = 'mod.' || s) then raise exception 'en_uso'; end if;
  delete from auto_modulos where id = modulo;
  return found;
end $$;

-- ── v0.4 · Borrador y publicado, ejecuciones con búsqueda, conexiones que se prueban y la base a la vista ──
alter table auto_flujos add column if not exists borrador jsonb;                   -- lo que se está editando; los mensajes de verdad usan «definicion»
alter table auto_flujos add column if not exists borrador_en timestamptz;
alter table auto_flujos add column if not exists descripcion text not null default '';
alter table auto_flujos add column if not exists archivado timestamptz;           -- archivado: apagado y fuera de la lista (nunca se borra)
alter table auto_claves add column if not exists ok boolean;                        -- resultado de la última prueba de la conexión
alter table auto_claves add column if not exists detalle text;
alter table auto_claves add column if not exists probada timestamptz;

-- Qué puede tener un dibujo: pasos, flechas (con las salidas de todos los bloques) y notas.
create or replace function auto_validar(d jsonb)
returns text language plpgsql immutable set search_path = public as $$
declare n jsonb; e jsonb; ids text[] := '{}';
begin
  if jsonb_typeof(d -> 'nodos') <> 'array' or jsonb_typeof(d -> 'enlaces') <> 'array' then return 'faltan nodos o enlaces'; end if;
  if octet_length(d::text) > 300000 then return 'el dibujo es demasiado grande'; end if;
  if jsonb_array_length(d -> 'nodos') not between 1 and 80 or jsonb_array_length(d -> 'enlaces') > 240 then return 'demasiados pasos'; end if;
  for n in select * from jsonb_array_elements(d -> 'nodos') loop
    if coalesce(n ->> 'id', '') !~ '^[a-z0-9_-]{1,40}$' or coalesce(n ->> 'bloque', '') !~ '^[a-z.]{1,40}$' then return 'paso con id o bloque raro'; end if;
    if n ->> 'id' = any (ids) then return 'id repetido: ' || (n ->> 'id'); end if;
    if jsonb_typeof(coalesce(n -> 'ajustes', '{}')) <> 'object' then return 'ajustes raros en ' || (n ->> 'id'); end if;
    if coalesce(n -> 'ajustes' ->> 'si_falla', 'reintentar') not in ('reintentar', 'seguir', 'error') then return '«si falla» raro en ' || (n ->> 'id'); end if;
    ids := ids || (n ->> 'id');
  end loop;
  for e in select * from jsonb_array_elements(d -> 'enlaces') loop
    if not (e ->> 'de' = any (ids) and e ->> 'a' = any (ids)) then return 'flecha a un paso que no existe'; end if;
    if coalesce(e ->> 'salida', 'sigue') not in ('sigue', 'si', 'no', 'a', 'b', 'c', 'd', 'otro', 'vacio', 'error', 'comando', 'escribir', 'mandar', 'revisar', 'nada', 'baja', 'rebote') then return 'salida rara'; end if;
  end loop;
  if d ? 'notas' then
    if jsonb_typeof(d -> 'notas') <> 'array' or jsonb_array_length(d -> 'notas') > 40 then return 'demasiadas notas'; end if;
    for n in select * from jsonb_array_elements(d -> 'notas') loop
      if jsonb_typeof(n) <> 'object' or length(coalesce(n ->> 'texto', '')) > 2000 then return 'una nota es demasiado larga'; end if;
    end loop;
  end if;
  return null;
end $$;

-- El borrador se guarda solo mientras se edita. No cambia nada de lo que está funcionando. Con null se descarta.
create or replace function auto_borrador(flujo uuid, dibujo jsonb)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare err text; t timestamptz := now();
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 2);
  if dibujo is not null then
    err := auto_validar(dibujo);
    if err is not null then raise exception 'dibujo_invalido: %', err; end if;
  end if;
  update auto_flujos set borrador = dibujo, borrador_en = case when dibujo is null then null else t end where id = flujo;
  if not found then raise exception 'no_existe'; end if;
  return t;
end $$;

-- Publicar: el dibujo pasa a ser el que usan los mensajes de verdad y queda como versión nueva. base = la versión que tenía abierta
-- la página: si alguien publicó en el medio, no pisa.
create or replace function auto_guardar(flujo uuid, dibujo jsonb, base int, nota text default '')
returns int language plpgsql security definer set search_path = public as $$
declare err text; n int;
begin
  -- Publicar sobre un flujo que ya está funcionando cambia lo que sale para afuera: lo hace quien administra.
  perform auto_exigir(f.org_id, case when f.prendido and f.modo = 'real' then 3 else 2 end) from (select 1) x left join auto_flujos f on f.id = flujo;
  err := auto_validar(dibujo);
  if err is not null then raise exception 'dibujo_invalido: %', err; end if;
  update auto_flujos f set definicion = dibujo, borrador = null, borrador_en = null, version = f.version + 1, actualizado = now() where f.id = flujo and f.version = base returning f.version into n;
  if n is null then raise exception 'otro_cambio'; end if;
  insert into auto_versiones (flujo_id, numero, definicion, nota, autor) values (flujo, n, dibujo, left(coalesce(nota, ''), 200), coalesce(auth.jwt() ->> 'email', ''));
  perform auto_anotar(f.org_id, 'publicó', 'la versión ' || n || ' de «' || f.nombre || '»') from auto_flujos f where f.id = flujo;
  return n;
end $$;

-- Un flujo con su dibujo publicado, su borrador, sus versiones y las últimas corridas (los datos de cada paso se piden con auto_paso).
create or replace function auto_flujo(flujo uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 1);
  return (select json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', f.nombre, 'descripcion', f.descripcion, 'receta', f.receta, 'prendido', f.prendido,
      'modo', f.modo, 'version', f.version, 'nivel', auto_nivel(f.org_id), 'token', case when auto_nivel(f.org_id) >= 2 then f.token end,   -- la dirección del flujo es una llave
       'definicion', f.definicion, 'borrador', f.borrador, 'borrador_en', f.borrador_en, 'actualizado', f.actualizado,
      'archivado', f.archivado, 'si_falla_flujo', f.ajustes ->> 'si_falla_flujo',
      'fallas', coalesce((select (s.valor #>> '{}')::int from auto_estado s where s.flujo_id = f.id and s.clave = 'fallas'), 0),
      'versiones', coalesce((select json_agg(json_build_object('numero', v.numero, 'nota', v.nota, 'autor', v.autor, 'creado', v.creado) order by v.numero desc)
        from (select * from auto_versiones v where v.flujo_id = f.id order by v.numero desc limit 50) v), '[]'),
      'pasos', coalesce((select json_agg(json_build_object('id', e.id, 'corrida', e.corrida, 'nodo', e.nodo, 'bloque', e.paso, 'estado', e.estado, 'ms', e.ms,
          'gasto', e.gasto_usd, 'detalle', e.detalle - 'datos', 'creado', e.creado, 'trabajo', e.trabajo_id,
          'reintentable', exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error')) order by e.creado, e.id)
        from auto_ejecuciones e where e.flujo_id = f.id and e.corrida in (
          select c.corrida from auto_ejecuciones c where c.flujo_id = f.id and c.corrida is not null group by c.corrida order by max(c.creado) desc limit 30)), '[]'))
    from auto_flujos f left join orgs o on o.id = f.org_id where f.id = flujo);
end $$;

-- «Probar»: el motor lo corre enseguida, sin esperas y sin mandar nada (aunque el flujo esté apagado). Con borrador = true prueba lo que
-- se está editando sin publicarlo.
drop function if exists auto_probar(uuid, text, text);
create or replace function auto_probar(flujo uuid, texto text, de text default '', borrador boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); o uuid;
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 2);
  select f.org_id into o from auto_flujos f where f.id = flujo;
  if o is null then raise exception 'no_existe'; end if;
  insert into auto_trabajos (flujo_id, org_id, paso, datos) values (flujo, o, '__probar',
    jsonb_build_object('texto', left(coalesce(texto, ''), 4000), 'de', left(coalesce(de, ''), 20), 'corrida', c, 'prueba', true, 'borrador', coalesce(borrador, false)));
  return c;
end $$;

-- Probar desde un paso con los datos que se le den (los de una corrida anterior, por ejemplo): corre en prueba, nada sale afuera.
create or replace function auto_probar_desde(flujo uuid, nodo text, datos jsonb default '{}', borrador boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); o uuid;
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 2);
  if jsonb_typeof(coalesce(datos, '{}')) <> 'object' or octet_length(coalesce(datos, '{}')::text) > 50000 then raise exception 'datos_invalidos'; end if;
  select f.org_id into o from auto_flujos f where f.id = flujo;
  if o is null then raise exception 'no_existe'; end if;
  insert into auto_trabajos (flujo_id, org_id, paso, datos) values (flujo, o, '__desde',
    jsonb_build_object('nodo', left(coalesce(nodo, ''), 40), 'd', coalesce(datos, '{}'), 'corrida', c, 'prueba', true, 'borrador', coalesce(borrador, false)));
  return c;
end $$;

-- Ajustes del flujo: nombre, descripción y a qué flujo avisar si falla (de la misma empresa).
create or replace function auto_flujo_ajustar(flujo uuid, nuevo_nombre text default null, nueva_descripcion text default null, errores uuid default null, sin_errores boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare o uuid; o2 uuid;
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 2);
  select f.org_id into o from auto_flujos f where f.id = flujo;
  if o is null then raise exception 'no_existe'; end if;
  if errores is not null then
    select f.org_id into o2 from auto_flujos f where f.id = errores;
    if o2 is distinct from o or errores = flujo then raise exception 'otra_empresa_o_el_mismo'; end if;
  end if;
  update auto_flujos f set nombre = coalesce(nullif(trim(left(nuevo_nombre, 80)), ''), f.nombre), descripcion = coalesce(left(nueva_descripcion, 400), f.descripcion),
      ajustes = case when sin_errores then f.ajustes - 'si_falla_flujo' when errores is not null then f.ajustes || jsonb_build_object('si_falla_flujo', errores) else f.ajustes end,
      actualizado = now()
   where f.id = flujo;
end $$;

-- Archivar un flujo: se apaga y sale de la lista. No se borra nada (versiones, registro); se puede volver a traer.
create or replace function auto_flujo_archivar(flujo uuid, archivar boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir((select f.org_id from auto_flujos f where f.id = flujo), 3);
  update auto_flujos set archivado = case when archivar then now() else null end, prendido = case when archivar then false else prendido end, actualizado = now() where id = flujo;
  perform auto_anotar(f.org_id, case when archivar then 'archivó' else 'sacó del archivo' end, 'el flujo «' || f.nombre || '»') from auto_flujos f where f.id = flujo;
end $$;

-- Ejecuciones: una fila por mensaje (corrida), con búsqueda en lo que hizo cada paso y filtro por estado, flujo y empresa.
create or replace function auto_corridas(buscar text default '', solo text default 'todo', flujo uuid default null, empresa uuid default null, antes timestamptz default null, limite int default 50)
returns json language plpgsql stable security definer set search_path = public as $$
declare mias uuid[] := auto_mias(); q text := replace(replace(replace(trim(coalesce(buscar, '')), '\', '\\'), '%', '\%'), '_', '\_');
begin
  return coalesce((select json_agg(x order by x.fin desc) from (
    select * from (
      select c.corrida id, u.flujo_id, u.agente_id, coalesce(nullif(f.nombre, ''), f.receta, a.nombre, '—') flujo, coalesce(o.name, '—') empresa, c.inicio, c.fin, c.pasos, c.gasto, c.prueba, c.sombra,
        u.nodo, u.paso bloque, u.detalle ->> 'resumen' resumen, u.detalle ->> 'error' error, u.detalle ->> 'pista' pista, c.trabados,
        case when u.estado = 'error' then case when coalesce((u.detalle ->> 'final')::boolean, false) or c.trabados > 0 then 'error' else 'reintenta' end
             when u.estado = 'ok' then 'curso' when u.estado = 'espera' then 'espera' else 'listo' end estado
      from (
        select e.corrida, min(e.creado) inicio, max(e.creado) fin, count(*) pasos, sum(e.gasto_usd) gasto,
          bool_or(coalesce((e.detalle ->> 'prueba')::boolean, false)) prueba, bool_or(coalesce((e.detalle ->> 'sombra')::boolean, false)) sombra,
          (array_agg(e.id order by e.creado desc, e.id desc))[1] ultimo,
          count(*) filter (where exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error')) trabados
        from auto_ejecuciones e
        where e.corrida is not null and e.org_id = any (mias) and (auto_corridas.flujo is null or e.flujo_id = auto_corridas.flujo) and (auto_corridas.empresa is null or e.org_id = auto_corridas.empresa)
        group by e.corrida
        having (auto_corridas.antes is null or max(e.creado) < auto_corridas.antes) and (q = '' or bool_or(e.detalle::text ilike '%' || q || '%'))
      ) c join auto_ejecuciones u on u.id = c.ultimo left join auto_flujos f on f.id = u.flujo_id left join auto_agentes a on a.id = u.agente_id left join orgs o on o.id = u.org_id
    ) y
    where solo = 'todo' or (solo = 'error' and y.estado in ('error', 'reintenta')) or (solo = 'espera' and y.estado in ('espera', 'curso'))
       or (solo = 'prueba' and (y.prueba or y.sombra)) or (solo = 'real' and not (y.prueba or y.sombra))
    order by y.fin desc limit least(greatest(coalesce(limite, 50), 1), 200)) x), '[]');
end $$;

-- Todos los pasos de una corrida (para abrirla desde Ejecuciones).
create or replace function auto_corrida(corrida uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  return coalesce((select json_agg(json_build_object('id', e.id, 'flujo_id', e.flujo_id, 'flujo', coalesce(nullif(f.nombre, ''), f.receta, a.nombre, '—'), 'empresa', coalesce(o.name, '—'),
      'corrida', e.corrida, 'nodo', e.nodo, 'paso', e.paso, 'bloque', e.paso, 'estado', e.estado, 'ms', e.ms, 'gasto', e.gasto_usd, 'detalle', e.detalle - 'datos', 'creado', e.creado,
      'trabajo', e.trabajo_id, 'reintentable', exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error')) order by e.creado, e.id)
    from auto_ejecuciones e left join auto_flujos f on f.id = e.flujo_id left join auto_agentes a on a.id = e.agente_id left join orgs o on o.id = e.org_id
    where e.corrida = auto_corrida.corrida and e.org_id = any (auto_mias())), '[]');
end $$;

-- Reintentar de una vez todo lo que quedó en error en varias corridas. Devuelve cuántos pasos volvieron a la cola.
create or replace function auto_reintentar_corridas(corridas uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare n int; mias uuid[] := auto_mias(2);
begin
  update auto_trabajos t set estado = 'pendiente', intentos = 0, correr_en = now(), error = null
   where t.estado = 'error' and t.org_id = any (mias) and t.id in (select e.trabajo_id from auto_ejecuciones e where e.corrida = any (corridas));
  get diagnostics n = row_count;
  return n;
end $$;

-- Conexiones: cargar una clave (cifrada en el navegador) la manda a probar sola; también se puede probar cuando se quiera.
create or replace function auto_clave_probar(org uuid, nombre text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir(org, 2);
  if not exists (select 1 from auto_claves c where c.org_id = org and c.nombre = auto_clave_probar.nombre) then return false; end if;
  insert into auto_trabajos (org_id, paso, datos) values (org, '__clave', jsonb_build_object('nombre', nombre));
  return true;
end $$;
create or replace function auto_clave_poner(org uuid, nombre text, cifrada text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform auto_exigir(org, case when nombre in ('entrada', 'evolution') then 4 else 3 end);   -- esas dos son llaves de Unity Tech
  -- (Postgres no acepta repeticiones de más de 255 en una expresión: el largo se mira aparte)
  if nombre !~ '^[a-z0-9_-]{2,30}$' or cifrada !~ '^v2:[A-Za-z0-9+/=]+$' or length(cifrada) not between 43 and 4003 or not exists (select 1 from orgs where id = org) then raise exception 'clave_invalida'; end if;
  insert into auto_claves (org_id, nombre, valor, actualizado) values (org, auto_clave_poner.nombre, cifrada, now())
  on conflict on constraint auto_claves_pkey do update set valor = excluded.valor, actualizado = now(), ok = null, detalle = null, probada = null;
  insert into auto_trabajos (org_id, paso, datos) values (org, '__clave', jsonb_build_object('nombre', nombre));
  perform auto_anotar(org, 'cargó', 'la conexión «' || nombre || '»');
  return true;
end $$;
-- Qué claves tiene cada empresa y si andan (nunca el valor).
create or replace function auto_conexiones()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  return json_build_object('publica', (select publica from auto_motor where id = 1),
    'apps', (select json_object_agg(k, v ->> 'id') from auto_motor m, jsonb_each(m.apps) x(k, v) where m.id = 1),
    'claves', coalesce((select json_agg(json_build_object('org', c.org_id, 'nombre', c.nombre, 'actualizado', c.actualizado, 'desdePagina', c.valor like 'v2:%',
      'ok', c.ok, 'detalle', c.detalle, 'probada', c.probada)) from auto_claves c where c.org_id = any (auto_mias())), '[]'));
end $$;

-- Panel general: motor, empresas, flujos (con su actividad de la semana), agentes, aprobaciones, cola, gasto y lo último que pasó.
-- Una sola lectura de la semana sirve para todos los números. «desde»: el último paso que la página ya tiene; de ahí para atrás no se repite.
drop function if exists auto_panel();
create or replace function auto_panel(desde bigint default 0)
returns json language plpgsql stable security definer set search_path = public as $$
declare mes_actual text := to_char(now() at time zone 'America/Montevideo', 'YYYY-MM'); u boolean := coalesce(is_platform_admin(), false); mias uuid[] := auto_mias();
  hoy date := (now() at time zone 'America/Montevideo')::date;
begin
  if mias = '{}' and not u then raise exception 'sin_permiso'; end if;
  return (
    with paso as materialized (
      select e.flujo_id, e.corrida, e.creado > now() - interval '24 hours' ultimas, (e.creado at time zone 'America/Montevideo')::date dia, e.estado = 'error' mal
      from auto_ejecuciones e where e.creado >= (hoy - 6)::timestamp at time zone 'America/Montevideo' and e.org_id = any (mias)),
    dias as (select d::date dia from generate_series(hoy - 6, hoy, interval '1 day') d),
    por_dia as (select dia, count(distinct corrida) n, count(distinct corrida) filter (where mal) malas from paso group by 1),
    por_flujo as (select flujo_id, count(distinct corrida) filter (where ultimas) hoy, count(*) filter (where mal and ultimas) errores from paso group by 1),
    por_flujo_dia as (select flujo_id, dia, count(distinct corrida) n from paso group by 1, 2)
    select json_build_object(
    'ahora', now(), 'nivel', case when u then 4 else (select max(auto_nivel(x)) from unnest(mias) x) end,
    'motor', (select to_jsonb(m) - 'apps' from auto_motor m),
    'empresas', coalesce((select json_agg(json_build_object('id', o.id, 'nombre', o.name, 'nivel', case when u then 4 else auto_nivel(o.id) end, 'activa', coalesce(e.activa, false), 'numeros', coalesce(e.numeros, '{}'),
        'max_corridas', e.max_corridas, 'corridas', coalesce((select g.corridas from auto_gasto g where g.org_id = o.id and g.mes = mes_actual), 0)) order by o.name) from orgs o left join auto_empresas e on e.org_id = o.id where o.id = any (mias)), '[]'),
    'modulos', coalesce((select json_agg(row_to_json(m) order by m.titulo) from auto_modulos m where m.org_id is null or m.org_id = any (mias)), '[]'),
    'serie', (select json_agg(json_build_object('dia', d.dia, 'corridas', coalesce(p.n, 0), 'errores', coalesce(p.malas, 0)) order by d.dia) from dias d left join por_dia p using (dia)),
    'conexiones_rotas', (select count(*) from auto_claves c where c.ok is false and c.org_id = any (mias)),
    'flujos', coalesce((select json_agg(json_build_object('id', f.id, 'org', f.org_id, 'empresa', coalesce(o.name, '—'), 'receta', f.receta, 'nombre', f.nombre, 'descripcion', f.descripcion,
        'prendido', f.prendido, 'modo', f.modo, 'actualizado', f.actualizado, 'version', f.version, 'pasos', coalesce(jsonb_array_length(f.definicion -> 'nodos'), 0),
        'archivado', f.archivado, 'borrador', f.borrador is not null,
        'bloques', coalesce((select json_agg(distinct n ->> 'bloque') from jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) n), '[]'),
        'fallas', coalesce((select (s.valor #>> '{}')::int from auto_estado s where s.flujo_id = f.id and s.clave = 'fallas'), 0),
        'hoy', coalesce(p.hoy, 0), 'errores', coalesce(p.errores, 0),
        'semana', (select json_agg(coalesce(x.n, 0) order by d.dia) from dias d left join por_flujo_dia x on x.dia = d.dia and x.flujo_id = f.id),
        'ultima', (select e.creado from auto_ejecuciones e where e.flujo_id = f.id order by e.creado desc limit 1)) order by o.name, f.nombre)
      from auto_flujos f left join orgs o on o.id = f.org_id left join por_flujo p on p.flujo_id = f.id where f.org_id = any (mias)), '[]'),
    'agentes', coalesce((select json_agg(json_build_object('id', a.id, 'org', a.org_id, 'empresa', coalesce(o.name, '—'), 'nombre', a.nombre, 'descripcion', a.descripcion,
        'prendido', a.prendido, 'version', a.version, 'modelo', a.config -> 'modelos' ->> 0, 'tope', a.config -> 'tope_usd',
        'herramientas', (select count(*) from jsonb_each(coalesce(a.config -> 'herramientas', '{}')) h where (h.value ->> 'on')::boolean),
        'personas', (select count(*) from auto_memoria m where m.agente_id = a.id and m.contacto not like 'prueba%'),
        'documentos', (select count(*) from auto_documentos d where d.agente_id = a.id),
        'gasto', coalesce((select g.usd from auto_gasto_agente g where g.agente_id = a.id and g.mes = mes_actual), 0)) order by o.name, a.nombre)
      from auto_agentes a left join orgs o on o.id = a.org_id where a.org_id = any (mias)), '[]'),
    'aprobaciones', coalesce((select json_agg(json_build_object('id', p.id, 'flujo_id', p.flujo_id, 'flujo', f.nombre, 'empresa', coalesce(o.name, '—'), 'nodo', p.nodo,
        'resumen', p.resumen, 'detalle', p.detalle, 'creado', p.creado) order by p.creado)
      from auto_aprobaciones p left join auto_flujos f on f.id = p.flujo_id left join orgs o on o.id = p.org_id where p.estado = 'pendiente' and p.org_id = any (mias)), '[]'),
    'cola', (select json_build_object('esperando', count(*) filter (where estado = 'pendiente'), 'corriendo', count(*) filter (where estado = 'corriendo'),
        'trabados', count(*) filter (where estado = 'error' and creado > now() - interval '7 days')) from auto_trabajos where estado <> 'listo' and org_id = any (mias)),
    'gasto', coalesce((select json_agg(json_build_object('org', g.org_id, 'empresa', coalesce(o.name, '—'), 'usd', g.usd, 'tope', g.tope_usd))
      from auto_gasto g left join orgs o on o.id = g.org_id where g.mes = mes_actual and g.org_id = any (mias)), '[]'),
    'ejecuciones', coalesce((select json_agg(x order by x.creado desc, x.id desc) from (
      select e.id, e.flujo_id, coalesce(nullif(f.nombre, ''), f.receta) flujo, coalesce(o.name, '—') empresa, e.corrida, e.nodo, e.paso, e.estado, e.ms, e.gasto_usd,
        e.detalle - 'datos' detalle, e.creado, e.trabajo_id trabajo,
        exists (select 1 from auto_trabajos t where t.id = e.trabajo_id and t.estado = 'error') reintentable
      from auto_ejecuciones e join auto_flujos f on f.id = e.flujo_id left join orgs o on o.id = e.org_id where e.org_id = any (mias) and e.id > desde order by e.creado desc, e.id desc limit 200) x), '[]')));
end $$;

-- El tablero de horas ahorradas: lo que hizo cada agente y cada flujo en los últimos N días (1 a 30). Los minutos por tarea los pone la página.
create or replace function auto_tablero(dias int default 7)
returns json language plpgsql stable security definer set search_path = public as $$
declare mias uuid[] := auto_mias(); n int := least(greatest(coalesce(dias, 7), 1), 30);
  hoy date := (now() at time zone 'America/Montevideo')::date;
  desde timestamptz := ((hoy - (n - 1))::timestamp) at time zone 'America/Montevideo';
begin
  return (
    with pasos as (
      select e.id, e.creado, e.corrida, e.paso, e.estado, e.gasto_usd, e.detalle, e.flujo_id, coalesce(nullif(f.nombre, ''), f.receta) flujo, coalesce(o.name, '—') empresa,
        (e.creado at time zone 'America/Montevideo')::date dia,
        coalesce(e.agente_id, (select (x -> 'ajustes' ->> 'agente')::uuid from jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) x
          where x ->> 'id' = e.nodo and x -> 'ajustes' ->> 'agente' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' limit 1)) agente_id,
        not (coalesce(e.detalle ->> 'sombra', '') = 'true' or coalesce(e.detalle ->> 'prueba', '') = 'true') de_verdad
      from auto_ejecuciones e left join auto_flujos f on f.id = e.flujo_id left join orgs o on o.id = e.org_id
      where e.creado >= desde and e.estado <> 'error' and e.org_id = any (mias)),
    -- cada cosa que hizo un agente: una respuesta y cada herramienta que usó bien
    hechos as (
      select p.agente_id, p.dia, p.de_verdad, 'respuesta' tarea from pasos p
        where p.paso in ('ia.agente', 'agente') and (p.detalle ->> 'resumen' like 'Contestó%' or coalesce(p.detalle ->> 'respuesta', '') <> '')
      union all
      select p.agente_id, p.dia, p.de_verdad, u ->> 'herramienta' from pasos p, jsonb_array_elements(coalesce(p.detalle -> 'usadas', '[]')) u
        where p.paso in ('ia.agente', 'agente') and coalesce(u ->> 'herramienta', '') <> '' and coalesce(u ->> 'ok', 'true') <> 'false'
      union all
      select null, p.dia, p.de_verdad, 'aviso' from pasos p where p.paso = 'whatsapp.enviar'),
    por_agente as (
      select h.agente_id, jsonb_object_agg(h.tarea, h.n) filter (where h.de_verdad) acciones, jsonb_object_agg(h.tarea, h.n) filter (where not h.de_verdad) en_prueba
      from (select agente_id, de_verdad, tarea, count(*) n from hechos where agente_id is not null group by 1, 2, 3) h group by h.agente_id),
    por_dia as (
      select d.dia, jsonb_object_agg(d.tarea, d.n) acciones from (select dia, tarea, count(*) n from hechos where de_verdad group by 1, 2) d group by d.dia)
    select json_build_object('ahora', now(), 'dias', n,
      'serie', (select json_agg(json_build_object('dia', g::date, 'acciones', coalesce(pd.acciones, '{}')) order by g)
        from generate_series(hoy - (n - 1), hoy, interval '1 day') g left join por_dia pd on pd.dia = g::date),
      'agentes', coalesce((select json_agg(json_build_object('id', a.id, 'nombre', a.nombre, 'empresa', coalesce(o.name, '—'),
          'conversaciones', (select count(distinct p.corrida) from pasos p where p.agente_id = a.id and p.paso in ('ia.agente', 'agente')),
          'acciones', coalesce(pa.acciones, '{}'), 'en_prueba', coalesce(pa.en_prueba, '{}'),
          'gasto', coalesce((select sum(p.gasto_usd) from pasos p where p.agente_id = a.id), 0),
          'ultimas', coalesce((select json_agg(json_build_object('creado', u.creado, 'resumen', left(coalesce(u.detalle ->> 'resumen', 'Contestó: «' || (u.detalle ->> 'respuesta') || '»', 'Decidió no contestar'), 200), 'flujo', u.flujo, 'prueba', not u.de_verdad) order by u.creado desc)
            from (select * from pasos p where p.agente_id = a.id and p.paso in ('ia.agente', 'agente') order by p.creado desc limit 3) u), '[]'))
        order by o.name, a.nombre) from auto_agentes a left join orgs o on o.id = a.org_id left join por_agente pa on pa.agente_id = a.id where a.org_id = any (mias)), '[]'),
      'flujos', coalesce((select json_agg(json_build_object('id', x.flujo_id, 'nombre', x.flujo, 'empresa', x.empresa, 'avisos', x.avisos, 'habria', x.habria) order by x.avisos + x.habria desc)
        from (select p.flujo_id, p.flujo, p.empresa, count(*) filter (where p.de_verdad) avisos, count(*) filter (where not p.de_verdad) habria
          from pasos p where p.paso = 'whatsapp.enviar' group by 1, 2, 3) x), '[]'),
      'derivaciones', coalesce((select json_agg(json_build_object('creado', p.creado, 'agente', coalesce(a.nombre, 'Agente'), 'flujo_id', p.flujo_id, 'flujo', p.flujo, 'corrida', p.corrida,
          'motivo', left(regexp_replace(u ->> 'resumen', '^Se lo pasó al equipo:\s*', ''), 200), 'prueba', not p.de_verdad) order by p.creado desc)
        from pasos p cross join lateral jsonb_array_elements(coalesce(p.detalle -> 'usadas', '[]')) u left join auto_agentes a on a.id = p.agente_id
        where u ->> 'herramienta' = 'persona_pasar'), '[]')));
end $$;

-- ── La base, a la vista: tamaño, tablas, tareas programadas y archivos. Solo lee, y solo para administradores de Unity Tech ──
create or replace function auto_base()
returns json language plpgsql stable security definer set search_path = public as $$
declare tareas json := '[]'; archivos json; usuarios bigint; t record; n bigint; tablas jsonb := '[]';
begin
  perform auto_exigir(null, 4);
  if to_regclass('cron.job') is not null then execute 'select coalesce(json_agg(json_build_object(''nombre'', jobname, ''cuando'', schedule, ''activa'', active) order by jobname), ''[]'') from cron.job' into tareas; end if;
  if to_regclass('storage.objects') is not null then execute 'select json_build_object(''cantidad'', count(*), ''bytes'', coalesce(sum((metadata ->> ''size'')::bigint), 0)) from storage.objects' into archivos; end if;
  if to_regclass('auth.users') is not null then execute 'select count(*) from auth.users' into usuarios; end if;
  for t in select c.oid, c.relname, c.relrowsecurity from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' order by c.relname loop
    execute format('select count(*) from public.%I', t.relname) into n;
    tablas := tablas || jsonb_build_object('nombre', t.relname, 'filas', n, 'bytes', pg_total_relation_size(t.oid), 'protegida', t.relrowsecurity,
      'columnas', (select count(*) from pg_attribute a where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped));
  end loop;
  return json_build_object('ahora', now(), 'version', split_part(current_setting('server_version'), ' ', 1), 'bytes', pg_database_size(current_database()),
    'usuarios', usuarios, 'archivos', archivos, 'tareas', tareas, 'tablas', tablas,
    'conectados', (select count(*) from pg_stat_activity where datname = current_database()));
end $$;

-- Las filas de una tabla, de a tandas. Lo que parece una clave (token, secret, password…) sale tapado y los textos largos, recortados.
create or replace function auto_base_filas(tabla text, limite int default 30, desde int default 0)
returns json language plpgsql stable security definer set search_path = public as $$
declare o oid; cols text; orden text; total bigint; filas json;
begin
  perform auto_exigir(null, 4);
  select c.oid into o from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' and c.relname = tabla;
  if o is null then raise exception 'no_existe'; end if;
  select string_agg(case
      when a.attname ~* '(secret|token|password|passwd|api_?key|private_key|credential|_hash$|^pin$|_pin$|otp)' or (tabla = 'auto_claves' and a.attname = 'valor') then format('%L::text as %I', '•••', a.attname)
      when ty.typname in ('json', 'jsonb', 'text', 'varchar', 'bytea') or ty.typcategory = 'A' then format('case when length(%1$I::text) > 300 then left(%1$I::text, 300) || ''…'' else %1$I::text end as %1$I', a.attname)
      else format('%I', a.attname) end, ', ' order by a.attnum)
    into cols from pg_attribute a join pg_type ty on ty.oid = a.atttypid where a.attrelid = o and a.attnum > 0 and not a.attisdropped;
  select a.attname into orden from pg_attribute a where a.attrelid = o and a.attnum > 0 and not a.attisdropped and a.attname in ('creado', 'created_at', 'inserted_at') order by a.attnum limit 1;
  execute format('select count(*) from public.%I', tabla) into total;
  execute format('select coalesce(json_agg(t), ''[]'') from (select %s from public.%I %s limit %s offset %s) t', cols, tabla,
    case when orden is null then '' else format('order by %I desc', orden) end, least(greatest(coalesce(limite, 30), 1), 100), greatest(coalesce(desde, 0), 0)) into filas;
  return json_build_object('tabla', tabla, 'total', total, 'filas', filas,
    'columnas', (select json_agg(json_build_object('nombre', a.attname, 'tipo', format_type(a.atttypid, a.atttypmod)) order by a.attnum) from pg_attribute a where a.attrelid = o and a.attnum > 0 and not a.attisdropped));
end $$;

-- ── Prospectos de Olumi (30/12): Girvo le escribe a las empresas por contactar y deja anotado lo que mandó y lo que contestaron. ──
-- Los datos son de Olumi (docs, col «prospectos»; cómo salen los correos está en docs «config/prospectos»). Las reglas viven acá, no en el flujo:
--   · un turno por vez en cada empresa; de lunes a viernes, en el horario y con el tope por día que puso la empresa (40 como mucho);
--   · nunca a quien pidió que no le escriban, ni dos veces a la misma: lo que quedó «saliendo» más de una hora no se repite, se avisa;
--   · en «los reviso antes» solo sale lo que una persona aprobó.
create or replace function auto_prospecto_poner(org uuid, prospecto text, saca text[], pone jsonb) returns void language plpgsql security definer set search_path = public as $$
begin update docs set data = (data - saca) || pone, updated_at = now() where org_id = org and col = 'prospectos' and id = prospecto; end $$;
create or replace function auto_prospecto_tomar(org uuid, probar boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb; a jsonb; p record; que text; modo text; tope int; hoy int; ah timestamp := now() at time zone 'America/Montevideo'; ms bigint := floor(extract(epoch from now()) * 1000); una_hora bigint := 3600000; emp jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('prospectos'), hashtext(org::text));
  select data into c from docs where org_id = org and col = 'config' and id = 'prospectos';
  if c is null then return jsonb_build_object('nada', 'sin_configurar'); end if;
  if not probar and coalesce((c->>'girvo')::bigint, 0) < ms - una_hora then update docs set data = data || jsonb_build_object('girvo', ms), updated_at = now() where org_id = org and col = 'config' and id = 'prospectos'; end if;
  a := coalesce(c->'auto', '{}'); modo := coalesce(a->>'modo', 'no'); tope := least(40, greatest(1, coalesce((a->>'tope')::int, 15)));
  if probar and modo = 'no' then modo := 'reviso'; end if;
  if modo not in ('reviso', 'solo') then return jsonb_build_object('nada', 'apagado'); end if;
  if not probar and (extract(isodow from ah) > 5 or extract(hour from ah) < coalesce((a->>'desde')::int, 9) or extract(hour from ah) >= coalesce((a->>'hasta')::int, 18)) then return jsonb_build_object('nada', 'fuera_de_hora'); end if;
  if not probar then
    perform auto_prospecto_poner(org, d.id, '{}', '{"envio":{"estado":"error","error":"Se cortó al mandarlo. Mirá en Enviados si salió antes de repetirlo."}}') from docs d
      where d.org_id = org and d.col = 'prospectos' and d.data->'envio'->>'estado' = 'saliendo' and coalesce((d.data->'envio'->>'t')::numeric, 0) < ms - una_hora;
  end if;
  select count(*) into hoy from docs d where d.org_id = org and d.col = 'prospectos' and (d.data->'envio'->>'estado' = 'saliendo' or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(d.data->'contactos') = 'array' then d.data->'contactos' else '[]' end) x
    where x->>'por' = 'girvo' and x->>'canal' = 'correo' and (to_timestamp((x->>'t')::numeric / 1000) at time zone 'America/Montevideo')::date = ah::date));
  if not probar and hoy >= tope then return jsonb_build_object('nada', 'tope', 'hoy', hoy); end if;
  -- primero lo que ya está escrito y aprobado; después, la próxima por escribir (en «los reviso antes», mientras no haya más de un día de correos esperando)
  select d.id, d.data into p from docs d where d.org_id = org and d.col = 'prospectos' and coalesce(d.data->>'baja', '') <> 'true' and d.data->>'email' ~* '^[^[:space:]@<>"]+@[^[:space:]@<>"]+\.[a-z]{2,}$'
      and nullif(d.data->'borrador'->>'texto', '') is not null and (d.data->'envio'->>'estado' = 'cola' or (modo = 'solo' and d.data->>'estado' = 'nuevo' and jsonb_typeof(coalesce(d.data->'envio', 'null')) = 'null'))
    order by (d.data->'envio'->>'t')::numeric nulls last, d.id limit 1;
  que := 'mandar';
  if p.id is null then
    que := 'escribir';
    if modo = 'reviso' and (select count(*) from docs d where d.org_id = org and d.col = 'prospectos' and d.data->>'estado' = 'nuevo' and d.data->'borrador'->>'texto' is not null and jsonb_typeof(coalesce(d.data->'envio', 'null')) = 'null') >= tope then return jsonb_build_object('nada', 'hay_para_revisar', 'hoy', hoy); end if;
    select d.id, d.data into p from docs d where d.org_id = org and d.col = 'prospectos' and d.data->>'estado' = 'nuevo' and coalesce(d.data->>'baja', '') <> 'true' and d.data->>'email' ~* '^[^[:space:]@<>"]+@[^[:space:]@<>"]+\.[a-z]{2,}$'
        and d.data->'borrador'->>'texto' is null and jsonb_typeof(coalesce(d.data->'envio', 'null')) = 'null' and coalesce((d.data->>'escribe')::numeric, 0) < ms - una_hora
        and not exists (select 1 from docs o where o.org_id = org and o.col = 'prospectos' and o.id <> d.id and lower(o.data->>'email') = lower(d.data->>'email') and (o.data->>'baja' = 'true' or jsonb_array_length(case when jsonb_typeof(o.data->'contactos') = 'array' then o.data->'contactos' else '[]' end) > 0))
      order by (d.data->>'creado')::numeric nulls last, d.id limit 1;
    if p.id is null then return jsonb_build_object('nada', 'no_quedan', 'hoy', hoy); end if;
  end if;
  if not probar then perform auto_prospecto_poner(org, p.id, '{}', case que when 'mandar' then jsonb_build_object('envio', jsonb_build_object('estado', 'saliendo', 't', ms)) else jsonb_build_object('escribe', ms) end); end if;
  select data into emp from docs where org_id = org and col = 'config' and id = 'empresa';
  return jsonb_build_object('hacer', que, 'id', p.id, 'modo', modo, 'hoy', hoy, 'tope', tope, 'prospecto', p.data - array['contactos', 'borrador', 'envio', 'escribe', 'clienteId', 'oportunidadId'], 'asunto', p.data->'borrador'->>'asunto', 'texto', p.data->'borrador'->>'texto',
    'propuesta', coalesce((select x from jsonb_array_elements(case when jsonb_typeof(c->'propuestas') = 'array' then c->'propuestas' else '[]' end) x order by x->>'id' = p.data->>'ofrece' desc nulls last limit 1), 'null'),
    'yo', jsonb_build_object('nosotros', coalesce(nullif(emp->>'nombre', ''), (select o.name from orgs o where o.id = org), ''), 'telefono', coalesce(emp->>'telefono', ''), 'vendedor', coalesce((select m.display_name from members m where m.org_id = org and m.user_id::text = p.data->>'por' limit 1), '')));
end $$;
-- que: borrador (quedó para revisar), enviado, error (esa dirección no va) o vuelve (falló la casilla: espera otro turno)
create or replace function auto_prospecto_anotar(org uuid, prospecto text, que text, d jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare p jsonb; ms bigint := floor(extract(epoch from now()) * 1000);
begin
  select data into p from docs where org_id = org and col = 'prospectos' and id = prospecto for update;
  if p is null then return jsonb_build_object('ok', false, 'motivo', 'no_existe'); end if;
  if que = 'borrador' then perform auto_prospecto_poner(org, prospecto, array['escribe'], jsonb_build_object('borrador', jsonb_build_object('asunto', left(d->>'asunto', 250), 'texto', left(d->>'texto', 6000), 't', ms, 'por', 'girvo')));
  elsif que = 'enviado' then perform auto_prospecto_poner(org, prospecto, array['escribe', 'borrador', 'envio'], jsonb_build_object('estado', case when coalesce(p->>'estado', 'nuevo') = 'nuevo' then 'contactado' else p->>'estado' end,
      'contactos', (case when jsonb_typeof(p->'contactos') = 'array' then p->'contactos' else '[]' end) || jsonb_build_array(jsonb_build_object('t', ms, 'canal', 'correo', 'por', 'girvo', 'asunto', left(d->>'asunto', 250), 'texto', left(d->>'texto', 6000)))));
  elsif que = 'error' then perform auto_prospecto_poner(org, prospecto, array['escribe'], jsonb_build_object('envio', jsonb_build_object('estado', 'error', 'error', left(d->>'error', 200))));
  elsif que = 'vuelve' then perform auto_prospecto_poner(org, prospecto, array['escribe'], jsonb_build_object('borrador', jsonb_build_object('asunto', left(d->>'asunto', 250), 'texto', left(d->>'texto', 6000), 't', ms, 'por', 'girvo'), 'envio', jsonb_build_object('estado', 'cola', 't', ms)));
  else return jsonb_build_object('ok', false, 'motivo', 'que'); end if;
  return jsonb_build_object('ok', true);
end $$;
-- Contestó una empresa a la que se le escribió (por su correo o por su dominio, si no es un correo gratuito), pidió la baja o el correo rebotó.
create or replace function auto_prospecto_respuesta(org uuid, de text, que text, d jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public as $$
declare p record; ms bigint := floor(extract(epoch from now()) * 1000); dom text := lower(split_part(de, '@', 2)); cs jsonb; est text;
begin
  if de !~ '^[^@]+@[^@]+$' then return jsonb_build_object('ok', false); end if;
  select x.id, x.data into p from docs x where x.org_id = org and x.col = 'prospectos' and jsonb_typeof(x.data->'contactos') = 'array' and jsonb_array_length(x.data->'contactos') > 0
      and (lower(x.data->>'email') = lower(de) or (que <> 'rebote' and dom !~ '^(gmail|hotmail|outlook|yahoo|live|icloud|adinet|vera|montevideo)\.' and lower(split_part(x.data->>'email', '@', 2)) = dom))
    order by lower(x.data->>'email') = lower(de) desc limit 1 for update;
  if p.id is null then return jsonb_build_object('ok', false); end if;
  if d->>'id' is not null and exists (select 1 from jsonb_array_elements(p.data->'contactos') x where x->>'id' = d->>'id') then return jsonb_build_object('ok', true, 'repetido', true, 'empresa', p.data->>'empresa'); end if;
  if que = 'rebote' then
    select jsonb_agg(case when x->>'canal' = 'correo' and x->>'de' is null then x || '{"rebote":true}' else x end order by i) into cs from jsonb_array_elements(p.data->'contactos') with ordinality t(x, i);
    est := case when p.data->>'estado' = 'contactado' and not exists (select 1 from jsonb_array_elements(cs) x where x->>'de' is null and x->>'rebote' is null) then 'nuevo' else p.data->>'estado' end;
    perform auto_prospecto_poner(org, p.id, '{}', jsonb_build_object('contactos', cs, 'estado', est, 'envio', '{"estado":"error","error":"Rebotó: esa dirección no recibe correos."}'::jsonb));
  else
    perform auto_prospecto_poner(org, p.id, array['borrador', 'envio'], jsonb_build_object('contactos', (p.data->'contactos') || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('t', ms, 'canal', 'correo', 'de', 'ellos', 'id', d->>'id', 'texto', nullif(left(d->>'texto', 3000), '')))),
      'estado', case when que = 'baja' then 'no' when coalesce(p.data->>'estado', 'nuevo') in ('nuevo', 'contactado', 'no') then 'respondio' else p.data->>'estado' end) || case when que = 'baja' then '{"baja":true}'::jsonb else '{}'::jsonb end);
  end if;
  return jsonb_build_object('ok', true, 'empresa', p.data->>'empresa', 'id', p.id);
end $$;

-- ── Permisos, todos juntos: las funciones de la página solo para quien entró (y adentro se fijan en su nivel en esa empresa);
--    las del motor, solo con la clave de servicio. Nada para quien no entró. ──
do $$ declare f record; t text;
  tablas text[] := array['auto_flujos', 'auto_claves', 'auto_estado', 'auto_trabajos', 'auto_ejecuciones', 'auto_gasto', 'auto_motor', 'auto_versiones', 'auto_agentes', 'auto_agente_versiones', 'auto_memoria', 'auto_documentos', 'auto_conocimiento', 'auto_gasto_agente', 'auto_aprobaciones', 'auto_modulos', 'auto_empresas', 'auto_registro', 'auto_tablas', 'auto_filas'];
  de_la_pagina text[] := array['auto_cambiar', 'auto_poner_tope', 'auto_paso', 'auto_reintentar', 'auto_volver', 'auto_version', 'auto_pedir', 'auto_app_poner', 'auto_usos', 'auto_agente', 'auto_agente_guardar', 'auto_agente_volver', 'auto_agente_prender', 'auto_memoria_poner', 'auto_memoria_borrar', 'auto_doc_cargar', 'auto_doc_borrar', 'auto_agente_charla', 'auto_agente_corrida', 'auto_decidir', 'auto_flujo_crear', 'auto_flujo_copiar', 'auto_clave_borrar', 'auto_modulo_guardar', 'auto_modulo_borrar', 'auto_borrador', 'auto_guardar', 'auto_flujo', 'auto_probar', 'auto_probar_desde', 'auto_flujo_ajustar', 'auto_flujo_archivar', 'auto_corridas', 'auto_corrida', 'auto_reintentar_corridas', 'auto_clave_probar', 'auto_clave_poner', 'auto_conexiones', 'auto_panel', 'auto_base', 'auto_base_filas', 'auto_tablero', 'auto_yo', 'auto_equipo', 'auto_equipo_poner', 'auto_empresa_poner', 'auto_variables', 'auto_flujo_direccion', 'auto_tablas_ver', 'auto_tabla_guardar', 'auto_tabla_borrar', 'auto_tabla_filas', 'auto_tabla_fila', 'auto_tabla_sumar'];
  del_motor text[] := array['auto_tomar', 'auto_sumar_gasto', 'auto_buscar', 'auto_gasto_de_agente', 'auto_validar', 'auto_avanzar', 'auto_tabla_usar', 'auto_prospecto_tomar', 'auto_prospecto_anotar', 'auto_prospecto_respuesta'];
  de_adentro text[] := array['auto_nivel', 'auto_mias', 'auto_exigir', 'auto_anotar', 'auto_agente_en_vivo', 'auto_tabla_limpia', 'auto_prospecto_poner'];   -- solo las llaman las otras funciones
begin
  for f in select p.oid::regprocedure::text firma, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname = any (de_la_pagina || del_motor || de_adentro) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    if f.proname = any (de_la_pagina) then execute format('grant execute on function %s to authenticated', f.firma);
    elsif f.proname = any (del_motor) and exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f.firma); end if;
  end loop;
  -- Las tablas: el motor (clave de servicio) las usa enteras; nadie más las lee (RLS prendido y sin políticas).
  -- Todo queda a nombre de «postgres», como el resto de la base, para que las funciones de la página vean sus tablas.
  foreach t in array tablas loop
    execute format('revoke all on table public.%I from public, anon, authenticated', t);   -- la página entra solo por las funciones de arriba
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant all on table public.%I to service_role', t);
    end if;
    if exists (select 1 from pg_roles where rolname = 'postgres') then execute format('alter table public.%I owner to postgres', t); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    for f in select c.oid::regclass::text nombre from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'S' and c.relname like 'auto\_%' loop
      execute format('grant usage, select on sequence %s to service_role', f.nombre);
    end loop;
  end if;
  if exists (select 1 from pg_roles where rolname = 'postgres') then
    for f in select p.oid::regprocedure::text firma from pg_proc p join pg_namespace s on s.oid = p.pronamespace
             where s.nspname = 'public' and p.proname = any (de_la_pagina || del_motor || de_adentro) loop
      execute format('alter function %s owner to postgres', f.firma);
    end loop;
  end if;
end $$;

-- Que la puerta de la base (PostgREST) vea las funciones nuevas sin reiniciarla.
notify pgrst, 'reload schema';
