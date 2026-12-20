-- Sincronía 1 · el buzón común de las apps, el contador de tickets y el ticket automático de Ondi · 19/12/2026 · SIN APLICAR.
-- NO SE APLICA sin el «sí» de Christian (cambia la base). Las betas andan sin esto: donde hace falta dicen «Falta activar».
-- Probado en un Postgres 16 vacío con servidor/pruebas/sincro/probar-sql.sh (arma lo mínimo de la base, aplica dos veces seguidas y prueba).
-- Decisiones de Christian (19/12): buzón común con Girvo como cartero · el ticket se abre a la hora de caído el equipo (60 min de fábrica,
-- ajustable por empresa) · Sincronía US$ 19/mes por empresa (el cobro NO está acá: va en el paso 3).
--
-- Qué suma:
--   1. ut_eventos: el buzón. Cada app deja anotado «lo que pasó» (una fila por hecho, sin repetir: org + clave única).
--      Girvo (servidor/automatizacion/sincro.mjs) lo reparte con las recetas de fábrica. Si algo falla reintenta; nada se pierde.
--   2. ut_sincro (por empresa: prendida o no, y los ajustes de cada receta) y ut_config (el freno para todas las empresas a la vez).
--   3. ut_contadores + ut_numero_siguiente: números de ticket sin repetir. El contador es por empresa y sigue siempre desde el número
--      más alto que ya haya (la numeración que venía de Odoo se respeta). ondi_alerta_ticket (el botón de Ondi) pasa a usarlo.
--   4. Ondi → buzón: un disparador en ondi_alertas anota «se cayó» (al abrirse la alerta) y «volvió» (si ya tenía ticket).
--   5. Las recetas de las filas 1, 2 y 3 de la propuesta: ut_ondi_caido (a los N minutos abre el ticket; 5 o más equipos del mismo lugar
--      caídos en 60 s → un solo «Corte general»; pasado el tope por hora → un solo ticket que junta el resto) y ut_ondi_volvio (anota en el
--      ticket «volvió HH:MM, estuvo caído N min» y propone cerrarlo cuando volvió todo; lo cierra una persona).
--   6. Para las apps: ut_sincro_ver / ut_sincro_guardar (Ajustes de Ondi beta), ut_ticket_numero (Olumi beta) y ut_mis_apps («Tus apps»).
-- Al cliente final no le llega nada: el ticket es interno de la instaladora.
-- Después de aplicarlo cambia la huella de permisos de la base (servidor/propio/base/permisos.huella): cada función pone los suyos abajo.
-- Para aplicar (cuando Christian diga), en el servidor:
--   docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < sincro-1912.sql
-- Se puede aplicar las veces que haga falta. Va después de ondi-1.3.sql (que ya está aplicado).

-- 1. El buzón -------------------------------------------------------------------------------------
create table if not exists public.ut_eventos (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.orgs(id) on delete cascade,
  app text not null check (app in ('olumi', 'ondi', 'kliva', 'herr', 'cobro')),
  tipo text not null,                    -- 'ondi.equipo.caido', 'ondi.equipo.volvio'… (después: 'kliva.puerta.forzada', 'olumi.visita.llego')
  clave text not null,                   -- para no repetir: 'ondi:alerta:1234:caido'
  lugar text,                            -- el cliente de la instaladora (site_id de Ondi)
  datos jsonb not null default '{}',     -- lo mínimo: ids, nombres, hora. Nunca huellas, caras ni fotos.
  creado timestamptz not null default now(),
  proximo timestamptz not null default now(),   -- no antes de esta hora (la receta puede pedir esperar)
  estado text not null default 'pendiente' check (estado in ('pendiente', 'tomado', 'hecho', 'error', 'ignorado', 'sin_sincro')),
  intentos int not null default 0,
  tomado timestamptz,
  hecho timestamptz,
  resultado jsonb,
  unique (org_id, clave)
);
create index if not exists ut_eventos_cola on public.ut_eventos (proximo) where estado in ('pendiente', 'tomado');
create index if not exists ut_eventos_org on public.ut_eventos (org_id, creado desc);
alter table public.ut_eventos enable row level security;
revoke all on table public.ut_eventos from public, anon, authenticated;   -- sin políticas: se lee y se escribe solo por las funciones

create table if not exists public.ut_sincro (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  activa boolean not null default false,
  recetas jsonb not null default '{}',   -- {"ondi.caido>olumi.ticket": {"on": true, "min": 60, "corte": 5, "tope": 10}}
  por uuid,
  actualizado timestamptz not null default now()
);
alter table public.ut_sincro enable row level security;
revoke all on table public.ut_sincro from public, anon, authenticated;

create table if not exists public.ut_config (k text primary key, v jsonb not null);
alter table public.ut_config enable row level security;
revoke all on table public.ut_config from public, anon, authenticated;
insert into public.ut_config (k, v) values ('frenada', 'false') on conflict (k) do nothing;

create table if not exists public.ut_contadores (
  org_id uuid not null references public.orgs(id) on delete cascade,
  clave text not null,
  valor numeric not null default 0,
  primary key (org_id, clave)
);
alter table public.ut_contadores enable row level security;
revoke all on table public.ut_contadores from public, anon, authenticated;

grant select, insert, update, delete on public.ut_eventos, public.ut_sincro, public.ut_config, public.ut_contadores to service_role;

-- deja una nota en el buzón (si ya estaba, no la repite) y despierta al cartero
create or replace function public.ut_evento(o uuid, app text, tipo text, clave text, lugar text default null, datos jsonb default '{}', cuando timestamptz default now())
returns bigint language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare i bigint;
begin
  insert into ut_eventos (org_id, app, tipo, clave, lugar, datos, proximo) values (o, app, left(tipo, 80), left(clave, 200), left(lugar, 120), coalesce(datos, '{}'), coalesce(cuando, now()))
    on conflict (org_id, clave) do nothing returning id into i;
  if i is not null then perform pg_notify('ut_eventos', i::text); end if;
  return i;
end $$;

-- 2. Recetas y quién puede ------------------------------------------------------------------------
-- el rol en la empresa (el de Olumi y Ondi); un administrador de Unity Tech cuenta como «admin»
create or replace function public.ut_rol(o uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from members where org_id = o and user_id = auth.uid() limit 1),
    case when coalesce(public.is_platform_admin(), false) then 'admin' end)
$$;
create or replace function public.ut_staff(o uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.ut_rol(o) not in ('cliente', 'pendiente'), false)
$$;

-- los ajustes de una receta: los de fábrica con lo que cambió la empresa encima
create or replace function public.ut_receta(o uuid, r text) returns jsonb language sql stable security definer set search_path = public as $$
  select (case r when 'ondi.caido>olumi.ticket' then '{"on": true, "min": 60, "corte": 5, "tope": 10}'::jsonb else '{}'::jsonb end)
    || coalesce((select s.recetas -> r from ut_sincro s where s.org_id = o and jsonb_typeof(s.recetas -> r) = 'object'), '{}')
$$;
-- ¿corre esta receta? La Sincronía prendida en la empresa, la receta prendida y el freno general suelto.
create or replace function public.ut_receta_corre(o uuid, r text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select activa from ut_sincro where org_id = o), false)
    and coalesce((public.ut_receta(o, r) ->> 'on')::boolean, false)
    and not coalesce((select v = 'true'::jsonb from ut_config where k = 'frenada'), false)
$$;

-- cierra la nota del buzón con lo que pasó (lo usan las recetas, dentro de la misma transacción)
create or replace function public.ut_evento_cerrar(evento bigint, est text, res jsonb, hasta timestamptz default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update ut_eventos set estado = est, resultado = res, proximo = coalesce(hasta, proximo), tomado = null,
    intentos = case when est = 'pendiente' then 0 else intentos end,   -- esperar no cuenta como intento
    hecho = case when est in ('hecho', 'ignorado', 'sin_sincro', 'error') then now() end where id = evento;
  return res || jsonb_build_object('estado', est);
end $$;

-- 3. Números de ticket sin repetir ----------------------------------------------------------------
-- Siempre el más alto entre el contador y lo que ya hay guardado, más uno. Así sigue la numeración de Odoo y la que Olumi armó
-- en el navegador antes de esto, y dos tickets a la vez nunca salen con el mismo número (la fila del contador hace de turno).
create or replace function public.ut_numero_siguiente(o uuid, coleccion text, prefijo text) returns text
language plpgsql security definer set search_path = public as $$
declare v numeric; m numeric;
begin
  insert into ut_contadores (org_id, clave, valor) values (o, coleccion, 0) on conflict do nothing;
  select valor into v from ut_contadores where org_id = o and clave = coleccion for update;
  if to_regclass('public.docs') is not null then
    execute 'select max(nullif(regexp_replace(data->>''numero'', ''\D'', '''', ''g''), '''')::numeric) from docs where org_id = $1 and col = $2' into m using o, coleccion;
  end if;
  v := greatest(v, coalesce(m, 0)) + 1;
  update ut_contadores set valor = v where org_id = o and clave = coleccion;
  return prefijo || '-' || lpad(v::text, 4, '0');
end $$;
-- el que usa Olumi al crear un ticket desde la app (cualquiera de la empresa menos el cliente)
create or replace function public.ut_ticket_numero(o uuid) returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.ut_staff(o) then raise exception 'sin_permiso'; end if;
  return public.ut_numero_siguiente(o, 'tickets', 'T');
end $$;

-- 4. Ondi → tickets de Olumi ----------------------------------------------------------------------
-- hora de Uruguay en 24 h y duración en palabras cortas
create or replace function public.ut_hm(t timestamptz) returns text language sql immutable as $$ select to_char(t at time zone 'America/Montevideo', 'HH24:MI') $$;
create or replace function public.ut_dur(min int) returns text language sql immutable as $$
  select case when min < 120 then min || ' min' else (min / 60) || ' h ' || lpad((min % 60)::text, 2, '0') || ' min' end
$$;
revoke all on function public.ut_hm(timestamptz), public.ut_dur(int) from public, anon;
grant execute on function public.ut_hm(timestamptz), public.ut_dur(int) to authenticated, service_role;

-- arma el ticket en Olumi con una o varias alertas de un mismo lugar. tipo: 'equipo', 'corte' (corte general) o 'tope' (se pasó del tope).
-- Lo de siempre va en los campos que ya conoce Olumi 1.62 (título, descripción, origen Ondi); lo nuevo, en «ondi» (lo lee Olumi beta):
-- el lugar y los equipos para abrir la maqueta parada en el equipo, qué volvió y si se propone cerrarlo.
create or replace function public.ut_ondi_ticket_crear(o uuid, ids bigint[], tipo text, auto boolean default true, por uuid default null, detalle text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s record; num text; tid text := gen_random_uuid()::text; ms bigint := (extract(epoch from now()) * 1000)::bigint;
  eqs jsonb; n int; primero record; tit text; descr text; sitio text;
begin
  select a.* into primero from ondi_alertas a where a.id = ids[1] and a.org_id = o;
  if primero.id is null then raise exception 'alerta_inexistente'; end if;
  select st.name, st.data into s from ondi_sites st where st.org_id = o and st.id = primero.site_id;
  select jsonb_agg(jsonb_build_object('alerta', a.id, 'site', a.site_id, 'uid', a.uid, 'nombre', a.equipo, 'ip', a.ip, 'modelo', a.modelo, 'desde', a.desde) order by a.desde, a.id),
    count(*) into eqs, n from ondi_alertas a where a.id = any(ids) and a.org_id = o;
  sitio := coalesce(s.name, primero.site_id);
  tit := case tipo when 'corte' then 'Corte general en ' || sitio || ': ' || n || ' equipos'
                   when 'tope' then 'Muchas caídas a la vez: ' || n || ' equipo' || case when n = 1 then '' else 's' end || ' sin ticket propio'
                   else 'Equipo caído: ' || primero.equipo || coalesce(' · ' || s.name, '') end;
  select string_agg(a.equipo || coalesce(' (' || nullif(a.modelo, '') || ')', '') || coalesce(' · IP ' || nullif(a.ip, ''), '')
      || ' · caído desde ' || to_char(a.desde at time zone 'America/Montevideo', 'DD/MM HH24:MI'), E'\n' order by a.desde, a.id)
    into descr from ondi_alertas a where a.id = any(ids) and a.org_id = o;
  descr := coalesce(nullif(detalle, '') || E'\n\n', '')
    || case tipo when 'corte' then 'Ondi vio caer ' || n || ' equipos de ' || sitio || ' a la vez (puede ser un corte de luz o de enlace):' || E'\n'
                 when 'tope' then 'Se pasó el tope de tickets automáticos de esta hora. Estos equipos se juntan acá:' || E'\n'
                 else 'Alerta de Ondi: ' end || descr
    || case when auto then E'\n\n' || 'Lo abrió Ondi solo, porque seguía caído. Al cliente no se le avisó nada.' else '' end;
  num := public.ut_numero_siguiente(o, 'tickets', 'T');
  insert into docs (org_id, col, id, data, updated_at) values (o, 'tickets', tid, jsonb_build_object(
      'numero', num, 'titulo', tit, 'clienteId', coalesce(s.data->>'olumiCliente', ''), 'tipo', case when tipo = 'equipo' then 'reclamo' else 'emergencia' end,
      'estado', 'nuevo', 'origen', 'Ondi', 'obra', coalesce(s.data->>'direccion', s.name, ''), 'descripcion', descr,
      'creado', ms, 'actualizado', ms, 'ondiAlerta', primero.id, 'ondiCliente', primero.site_id,
      'ondi', jsonb_build_object('auto', auto, 'tipo', tipo, 'org', o, 'site', primero.site_id, 'equipos', eqs, 'volvieron', '[]'::jsonb, 'proponerCierre', false)), now());
  update ondi_alertas set estado = 'notificada', ticket_id = tid, ticket_numero = num, por = ut_ondi_ticket_crear.por, actualizado = now() where id = any(ids) and org_id = o;
  insert into ondi_actividad (org_id, site_id, user_id, email, que, detalle)
    values (o, primero.site_id, por, (select email from auth.users where id = por), case when auto then 'Ticket automático en Olumi' else 'Ticket en Olumi' end, num || ' · ' || tit);
  return jsonb_build_object('numero', num, 'ticket', tid, 'equipos', n);
end $$;

-- suma alertas a un ticket que ya existe (el que junta lo que pasó del tope)
create or replace function public.ut_ondi_ticket_sumar(o uuid, tid text, ids bigint[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; eqs jsonb; lineas text; n int;
begin
  select data into d from docs where org_id = o and col = 'tickets' and id = tid for update;
  select jsonb_agg(jsonb_build_object('alerta', a.id, 'site', a.site_id, 'uid', a.uid, 'nombre', a.equipo, 'ip', a.ip, 'modelo', a.modelo, 'desde', a.desde) order by a.desde, a.id),
    string_agg(a.equipo || coalesce(' · IP ' || nullif(a.ip, ''), '') || ' · caído desde ' || to_char(a.desde at time zone 'America/Montevideo', 'DD/MM HH24:MI'), E'\n' order by a.desde, a.id), count(*)
    into eqs, lineas, n from ondi_alertas a where a.id = any(ids) and a.org_id = o;
  d := jsonb_set(d, '{ondi,equipos}', coalesce(d #> '{ondi,equipos}', '[]') || eqs);
  d := d || jsonb_build_object('descripcion', coalesce(d->>'descripcion', '') || E'\n' || lineas, 'actualizado', (extract(epoch from now()) * 1000)::bigint,
    'titulo', 'Muchas caídas a la vez: ' || jsonb_array_length(d #> '{ondi,equipos}') || ' equipos sin ticket propio');
  update docs set data = d, updated_at = now() where org_id = o and col = 'tickets' and id = tid;
  update ondi_alertas set estado = 'notificada', ticket_id = tid, ticket_numero = d->>'numero', actualizado = now() where id = any(ids) and org_id = o;
  return jsonb_build_object('numero', d->>'numero', 'ticket', tid, 'equipos', n);
end $$;

-- Receta fila 1 + 2 (+ tope): «un equipo sigue caído» → ticket en Olumi. La llama Girvo con la nota del buzón; si todavía no se cumplió
-- el tiempo, deja la nota esperando hasta esa hora. Todo en una transacción, con turno por empresa: dos a la vez no se pisan.
create or replace function public.ut_ondi_caido(evento bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e ut_eventos; a record; cfg jsonb; minutos int; corte int; tope int; vence timestamptz; grupo bigint[]; hechos int; r jsonb; tid text; R0 constant text := 'ondi.caido>olumi.ticket';
begin
  select * into e from ut_eventos where id = evento;
  if e.id is null or e.tipo <> 'ondi.equipo.caido' then return jsonb_build_object('estado', 'ignorado', 'motivo', 'no es una caída de Ondi'); end if;
  if not public.ut_receta_corre(e.org_id, R0) then return public.ut_evento_cerrar(evento, 'sin_sincro', jsonb_build_object('motivo', 'la Sincronía o esta receta está apagada')); end if;
  if to_regclass('public.docs') is null then return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', 'la empresa no tiene Olumi')); end if;
  perform pg_advisory_xact_lock(hashtext('ut-ondi-ticket:' || e.org_id::text));
  select al.*, coalesce(ee.silenciado, false) silenciado into a from ondi_alertas al
    left join ondi_equipos_estado ee on ee.org_id = al.org_id and ee.site_id = al.site_id and ee.uid = al.uid
    where al.id = (e.datos->>'alerta')::bigint and al.org_id = e.org_id;
  if a.id is null then return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', 'la alerta ya no está')); end if;
  if a.ticket_id is not null then return public.ut_evento_cerrar(evento, 'hecho', jsonb_build_object('accion', 'ya_tenia', 'numero', a.ticket_numero)); end if;
  if a.volvio is not null or a.estado <> 'nueva' then
    return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', case when a.volvio is not null
      then 'volvió solo a las ' || public.ut_hm(a.volvio) || ', a los ' || greatest(0, round(extract(epoch from a.volvio - a.desde) / 60))::int || ' min: no hizo falta ticket'
      else 'la alerta ya estaba ' || a.estado end));
  end if;
  if a.silenciado then return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', 'el equipo está silenciado')); end if;
  cfg := public.ut_receta(e.org_id, R0);
  minutos := least(greatest(coalesce((cfg->>'min')::int, 60), 5), 1440);
  corte := least(greatest(coalesce((cfg->>'corte')::int, 5), 2), 100);
  tope := least(greatest(coalesce((cfg->>'tope')::int, 10), 1), 200);
  vence := a.desde + make_interval(mins => minutos);
  if now() < vence then return public.ut_evento_cerrar(evento, 'pendiente', jsonb_build_object('accion', 'esperar', 'hasta', vence), vence); end if;
  -- los del mismo lugar que se cayeron en el mismo minuto (Ondi revisa cada 5 min: los de un corte salen juntos) y siguen sin ticket
  select array_agg(al.id order by al.desde, al.id) into grupo from ondi_alertas al
    left join ondi_equipos_estado ee on ee.org_id = al.org_id and ee.site_id = al.site_id and ee.uid = al.uid
    where al.org_id = a.org_id and al.site_id = a.site_id and al.estado = 'nueva' and al.ticket_id is null and al.volvio is null
      and abs(extract(epoch from al.desde - a.desde)) <= 60 and not coalesce(ee.silenciado, false);
  if coalesce(array_length(grupo, 1), 0) < corte then grupo := array[a.id]; end if;
  -- tope por hora y por empresa: pasado el tope, todo lo que siga va a un solo ticket (abierto, de la última hora)
  select count(*) into hechos from ut_eventos x where x.org_id = e.org_id and x.tipo = 'ondi.equipo.caido' and x.estado = 'hecho'
    and x.resultado->>'accion' in ('ticket', 'corte') and x.hecho > now() - interval '1 hour';
  if hechos >= tope then
    select d.id into tid from docs d where d.org_id = e.org_id and d.col = 'tickets' and d.data #>> '{ondi,tipo}' = 'tope'
      and coalesce(d.data->>'estado', 'nuevo') not in ('resuelto', 'cerrado') and d.updated_at > now() - interval '1 hour' order by d.updated_at desc limit 1;
    r := case when tid is null then public.ut_ondi_ticket_crear(e.org_id, grupo, 'tope') else public.ut_ondi_ticket_sumar(e.org_id, tid, grupo) end;
    return public.ut_evento_cerrar(evento, 'hecho', r || jsonb_build_object('accion', 'tope', 'tope', tope));
  end if;
  r := public.ut_ondi_ticket_crear(e.org_id, grupo, case when array_length(grupo, 1) > 1 then 'corte' else 'equipo' end);
  return public.ut_evento_cerrar(evento, 'hecho', r || jsonb_build_object('accion', case when array_length(grupo, 1) > 1 then 'corte' else 'ticket' end, 'minutos', minutos));
end $$;

-- Receta fila 3: «el equipo volvió solo» → se anota en el ticket y, si ya volvió todo lo del ticket, se propone cerrarlo (lo cierra una persona).
create or replace function public.ut_ondi_volvio(evento bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e ut_eventos; a record; d jsonb; min int; linea text; todos boolean; eqs jsonb;
begin
  select * into e from ut_eventos where id = evento;
  if e.id is null or e.tipo <> 'ondi.equipo.volvio' then return jsonb_build_object('estado', 'ignorado', 'motivo', 'no es una vuelta de Ondi'); end if;
  if not public.ut_receta_corre(e.org_id, 'ondi.caido>olumi.ticket') then return public.ut_evento_cerrar(evento, 'sin_sincro', jsonb_build_object('motivo', 'la Sincronía o esta receta está apagada')); end if;
  perform pg_advisory_xact_lock(hashtext('ut-ondi-ticket:' || e.org_id::text));
  select * into a from ondi_alertas where id = (e.datos->>'alerta')::bigint and org_id = e.org_id;
  if a.id is null or a.ticket_id is null or a.volvio is null then return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', 'la alerta no tiene ticket')); end if;
  select data into d from docs where org_id = e.org_id and col = 'tickets' and id = a.ticket_id for update;
  if d is null then return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', 'el ticket ya no existe')); end if;
  if coalesce(d->>'estado', 'nuevo') in ('resuelto', 'cerrado') then return public.ut_evento_cerrar(evento, 'ignorado', jsonb_build_object('motivo', 'el ticket ya estaba cerrado', 'numero', d->>'numero')); end if;
  min := greatest(0, round(extract(epoch from a.volvio - a.desde) / 60))::int;
  linea := a.equipo || ': volvió ' || public.ut_hm(a.volvio) || ', estuvo caído ' || public.ut_dur(min);
  -- en la lista de equipos del ticket se marca este como vuelto
  select jsonb_agg(case when (x->>'alerta')::bigint = a.id then x || jsonb_build_object('volvio', a.volvio, 'min', min) else x end) into eqs
    from jsonb_array_elements(coalesce(d #> '{ondi,equipos}', '[]')) x;
  if d->'ondi' is null then d := d || jsonb_build_object('ondi', jsonb_build_object('tipo', 'equipo', 'org', e.org_id, 'site', a.site_id, 'equipos', '[]'::jsonb, 'volvieron', '[]'::jsonb)); end if;
  d := jsonb_set(d, '{ondi,equipos}', coalesce(eqs, '[]'));
  d := jsonb_set(d, '{ondi,volvieron}', coalesce(d #> '{ondi,volvieron}', '[]') || jsonb_build_array(jsonb_build_object('alerta', a.id, 'equipo', a.equipo, 'hora', public.ut_hm(a.volvio), 'min', min, 'en', a.volvio)));
  todos := not exists (select 1 from ondi_alertas x where x.org_id = e.org_id and x.ticket_id = a.ticket_id and x.volvio is null and x.estado in ('nueva', 'notificada'));
  d := jsonb_set(d, '{ondi,proponerCierre}', to_jsonb(todos));
  d := d || jsonb_build_object('descripcion', coalesce(d->>'descripcion', '') || E'\n\n' || 'Ondi · ' || linea || '.'
      || case when todos then ' Ya anda todo: se puede cerrar el ticket.' else '' end,
    'actualizado', (extract(epoch from now()) * 1000)::bigint);
  update docs set data = d, updated_at = now() where org_id = e.org_id and col = 'tickets' and id = a.ticket_id;
  insert into ondi_actividad (org_id, site_id, que, detalle) values (e.org_id, a.site_id, 'Ondi anotó en el ticket', (d->>'numero') || ' · ' || linea);
  return public.ut_evento_cerrar(evento, 'hecho', jsonb_build_object('accion', 'anotado', 'numero', d->>'numero', 'linea', linea, 'proponerCierre', todos));
end $$;

-- El botón «Abrir ticket en Olumi» de la alerta (Ondi oficial y beta): lo mismo de siempre, pero con el número sin repetir y la maqueta.
create or replace function public.ondi_alerta_ticket(a bigint, detalle text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r ondi_alertas;
begin
  select * into r from ondi_alertas where id = a;
  if r.id is null or not public.ondi_editor(r.org_id) then raise exception 'sin_permiso'; end if;
  if r.ticket_id is not null then return r.ticket_numero; end if;
  if to_regclass('public.docs') is null then raise exception 'sin_olumi'; end if;
  perform pg_advisory_xact_lock(hashtext('ut-ondi-ticket:' || r.org_id::text));
  select * into r from ondi_alertas where id = a;   -- puede que la receta lo haya abierto mientras tanto
  if r.ticket_id is not null then return r.ticket_numero; end if;
  return public.ut_ondi_ticket_crear(r.org_id, array[a], 'equipo', false, auth.uid(), detalle) ->> 'numero';
end $$;

-- Ondi deja la nota en el buzón: «se cayó» al abrirse la alerta, «volvió» cuando vuelve un equipo que ya tenía ticket.
-- Las alertas de un equipo que ya estaba caído al empezar a monitorear (Ondi las marca avisadas al crearlas) no abren ticket.
-- Si el buzón falla, la alerta se guarda igual: nunca frena a Ondi.
create or replace function public.ut_ondi_alerta_evento() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.estado = 'nueva' and new.avisada is null then
      perform public.ut_evento(new.org_id, 'ondi', 'ondi.equipo.caido', 'ondi:alerta:' || new.id || ':caido', new.site_id,
        jsonb_build_object('alerta', new.id, 'uid', new.uid, 'equipo', new.equipo, 'ip', new.ip, 'desde', new.desde));
    end if;
  elsif new.volvio is not null and old.volvio is null and new.ticket_id is not null then
    perform public.ut_evento(new.org_id, 'ondi', 'ondi.equipo.volvio', 'ondi:alerta:' || new.id || ':volvio', new.site_id,
      jsonb_build_object('alerta', new.id, 'uid', new.uid, 'equipo', new.equipo, 'volvio', new.volvio, 'ticket', new.ticket_numero));
  end if;
  return null;
exception when others then
  raise warning 'ut_eventos (no se anotó en el buzón): %', sqlerrm;
  return null;
end $$;
do $$ begin
  if to_regclass('public.ondi_alertas') is not null then
    drop trigger if exists ut_ondi_alertas_evento on public.ondi_alertas;
    create trigger ut_ondi_alertas_evento after insert or update of volvio on public.ondi_alertas for each row execute function public.ut_ondi_alerta_evento();
  end if;
end $$;

-- 5. El cartero (Girvo, con la clave de servicio) -------------------------------------------------
-- toma las notas que tocan (y las que quedaron tomadas más de 10 min: Girvo se reinició a mitad). Dos Girvo no toman la misma.
create or replace function public.ut_eventos_tomar(n int default 20) returns setof public.ut_eventos
language sql security definer set search_path = public as $$
  update ut_eventos e set estado = 'tomado', tomado = now(), intentos = e.intentos + 1
  where e.id in (select id from ut_eventos where (estado = 'pendiente' and proximo <= now()) or (estado = 'tomado' and tomado < now() - interval '10 minutes')
                 order by proximo limit least(greatest(coalesce(n, 20), 1), 100) for update skip locked)
  returning e.*
$$;
-- lo que decide Girvo: reintentar más tarde, error final, o ignorado (no hay receta)
create or replace function public.ut_evento_fin(evento bigint, est text, res jsonb default null, hasta timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if est not in ('pendiente', 'error', 'ignorado', 'hecho') then raise exception 'estado_invalido'; end if;
  update ut_eventos set estado = est, resultado = coalesce(res, resultado), proximo = coalesce(hasta, proximo), tomado = null,
    hecho = case when est = 'pendiente' then null else now() end where id = evento;
end $$;
-- limpieza: lo resuelto se borra a los 90 días; los errores, a los 180 (Girvo lo corre una vez por hora)
create or replace function public.ut_eventos_limpiar() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from ut_eventos where (estado in ('hecho', 'ignorado', 'sin_sincro') and creado < now() - interval '90 days') or (estado = 'error' and creado < now() - interval '180 days');
  get diagnostics n = row_count; return n;
end $$;

-- 6. Para las apps --------------------------------------------------------------------------------
-- lo que ve Ajustes de Ondi beta: si la Sincronía está prendida, los ajustes del ticket automático y lo último que hizo
create or replace function public.ut_sincro_ver(o uuid) returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ut_staff(o) then raise exception 'sin_permiso'; end if;
  return json_build_object(
    'activa', coalesce((select activa from ut_sincro where org_id = o), false),
    'frenada', coalesce((select v = 'true'::jsonb from ut_config where k = 'frenada'), false),
    'puede', public.ut_rol(o) in ('owner', 'admin'),
    'recetas', json_build_object('ondi.caido>olumi.ticket', public.ut_receta(o, 'ondi.caido>olumi.ticket')),
    'historial', coalesce((select json_agg(x order by x.creado desc) from (
        select id, tipo, lugar, datos->>'equipo' equipo, creado, hecho, estado, resultado from ut_eventos
        where org_id = o and estado in ('hecho', 'ignorado', 'error') order by creado desc limit 15) x), '[]'));
end $$;
-- prender o apagar, y cambiar los ajustes de una receta (solo el dueño o un administrador)
create or replace function public.ut_sincro_guardar(o uuid, activa boolean, receta text default null, ajustes jsonb default null) returns json
language plpgsql security definer set search_path = public as $$
declare limpio jsonb := '{}';
begin
  if public.ut_rol(o) is distinct from 'owner' and public.ut_rol(o) is distinct from 'admin' then raise exception 'sin_permiso'; end if;
  if receta is not null and receta <> 'ondi.caido>olumi.ticket' then raise exception 'receta_desconocida'; end if;
  if receta is not null and ajustes is not null and jsonb_typeof(ajustes) = 'object' then
    if ajustes ? 'on' then limpio := limpio || jsonb_build_object('on', coalesce((ajustes->>'on')::boolean, true)); end if;
    if ajustes ? 'min' then limpio := limpio || jsonb_build_object('min', least(greatest((ajustes->>'min')::int, 5), 1440)); end if;
    if ajustes ? 'corte' then limpio := limpio || jsonb_build_object('corte', least(greatest((ajustes->>'corte')::int, 2), 100)); end if;
    if ajustes ? 'tope' then limpio := limpio || jsonb_build_object('tope', least(greatest((ajustes->>'tope')::int, 1), 200)); end if;
  end if;
  insert into ut_sincro (org_id, activa, recetas, por, actualizado)
    values (o, coalesce(ut_sincro_guardar.activa, false), case when receta is null then '{}' else jsonb_build_object(receta, limpio) end, auth.uid(), now())
    on conflict (org_id) do update set activa = coalesce(ut_sincro_guardar.activa, ut_sincro.activa),
      recetas = case when receta is null then ut_sincro.recetas else ut_sincro.recetas || jsonb_build_object(receta, coalesce(ut_sincro.recetas -> receta, '{}') || limpio) end,
      por = auth.uid(), actualizado = now();
  return public.ut_sincro_ver(o);
end $$;
-- el freno para todas las empresas a la vez (panel de Unity Tech)
create or replace function public.ut_sincro_freno(si boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  insert into ut_config (k, v) values ('frenada', to_jsonb(coalesce(si, true))) on conflict (k) do update set v = excluded.v;
end $$;

-- «Tus apps»: las empresas de quien entró y qué apps tiene cada una (Olumi, Ondi, Kliva). Las tablas que falten se saltean.
create or replace function public.ut_mis_apps() returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  execute format($q$select coalesce(json_agg(x order by x.nombre), '[]') from (
      select g.id org, g.name nombre, m.role rol,
        (%s or coalesce(g.founder, false) or coalesce(g.plan, 'gratis') <> 'gratis' or g.trial_ends is not null) olumi,
        %s ondi, %s kliva
      from members m join orgs g on g.id = m.org_id where m.user_id = auth.uid() and m.role not in ('cliente', 'pendiente')) x$q$,
    case when to_regclass('public.docs') is not null then 'exists (select 1 from public.docs d where d.org_id = g.id)' else 'false' end,
    case when to_regclass('public.ondi_empresas') is not null then 'exists (select 1 from public.ondi_empresas e where e.org_id = g.id and e.activo)' else 'false' end,
    case when to_regclass('public.kliva_licencias') is not null then 'exists (select 1 from public.kliva_licencias l where l.org_id = g.id and l.estado = ''activa'')' else 'false' end) into r;
  return r;
end $$;

-- Permisos ----------------------------------------------------------------------------------------
-- Lo de adentro (buzón, recetas, contador): solo el servidor (Girvo con la clave de servicio). Nunca el visitante ni la app.
revoke all on function public.ut_evento(uuid, text, text, text, text, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.ut_receta(uuid, text) from public, anon, authenticated;
revoke all on function public.ut_receta_corre(uuid, text) from public, anon, authenticated;
revoke all on function public.ut_evento_cerrar(bigint, text, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.ut_numero_siguiente(uuid, text, text) from public, anon, authenticated;
revoke all on function public.ut_ondi_ticket_crear(uuid, bigint[], text, boolean, uuid, text) from public, anon, authenticated;
revoke all on function public.ut_ondi_ticket_sumar(uuid, text, bigint[]) from public, anon, authenticated;
revoke all on function public.ut_ondi_caido(bigint) from public, anon, authenticated;
revoke all on function public.ut_ondi_volvio(bigint) from public, anon, authenticated;
revoke all on function public.ut_ondi_alerta_evento() from public, anon, authenticated;
revoke all on function public.ut_eventos_tomar(int) from public, anon, authenticated;
revoke all on function public.ut_evento_fin(bigint, text, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.ut_eventos_limpiar() from public, anon, authenticated;
grant execute on function public.ut_evento(uuid, text, text, text, text, jsonb, timestamptz), public.ut_ondi_caido(bigint), public.ut_ondi_volvio(bigint),
  public.ut_eventos_tomar(int), public.ut_evento_fin(bigint, text, jsonb, timestamptz), public.ut_eventos_limpiar() to service_role;
-- Lo que llaman las apps (adentro se fija quién es): solo quien entró.
revoke all on function public.ut_rol(uuid) from public, anon;
revoke all on function public.ut_staff(uuid) from public, anon;
revoke all on function public.ut_ticket_numero(uuid) from public, anon;
revoke all on function public.ut_sincro_ver(uuid) from public, anon;
revoke all on function public.ut_sincro_guardar(uuid, boolean, text, jsonb) from public, anon;
revoke all on function public.ut_sincro_freno(boolean) from public, anon;
revoke all on function public.ut_mis_apps() from public, anon;
revoke all on function public.ondi_alerta_ticket(bigint, text) from public, anon;
grant execute on function public.ut_rol(uuid), public.ut_staff(uuid), public.ut_ticket_numero(uuid), public.ut_sincro_ver(uuid),
  public.ut_sincro_guardar(uuid, boolean, text, jsonb), public.ut_sincro_freno(boolean), public.ut_mis_apps(), public.ondi_alerta_ticket(bigint, text) to authenticated;
notify pgrst, 'reload schema';
