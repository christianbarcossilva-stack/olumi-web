-- Girvo · propuesta del 15/12 (segunda vuelta) · SIN APLICAR. La usan las herramientas «Ver la oportunidad en Olumi» y
-- «Calificar la oportunidad en Olumi» de los agentes (servidor/automatizacion/crm.mjs) y la plantilla «Califica prospectos y actualiza el CRM».
-- Sin estas funciones las dos herramientas contestan «Olumi todavía no tiene la función para calificar» y el agente sigue sin romper nada.
--
-- auto_oportunidad_ver(org, tel): la oportunidad abierta de quien escribe (por su teléfono), con lo calificado y el próximo paso. Solo lee.
-- auto_oportunidad_calificar(org, tel, agente, calif, paso, nota, crear): completa la calificación (las 4 preguntas del termómetro de Olumi,
--   formato `calif: {pres, decide, cuando, nec, por, agente, en}` que dejó el equipo de Olumi) y anota el próximo paso.
--   Reglas:
--   · Lo que contestó una PERSONA en Olumi no se pisa: el agente solo llena las preguntas vacías. Si toda la calificación es del agente,
--     la puede corregir con lo nuevo que dijo el cliente.
--   · Solo valores que Olumi conoce (pres: si|ver|no · decide: si|no · cuando: ya|pronto|sin · nec: si|mas|no); lo demás se ignora.
--   · Próximo paso: si una persona ya tiene algo programado en esa oportunidad, no se suma otro (se devuelve ese). Si el que hay es del
--     agente, se mueve. Si no hay nada, se crea una actividad (auto = 'agente') para el responsable de la oportunidad.
--   · Todo queda en la bitácora de la oportunidad: «Calificación de <agente> por WhatsApp: …».
--   · Sin oportunidad abierta: si `crear` trae datos, crea una (etapa Nuevo, origen WhatsApp); si no, no hace nada.
--   · Nunca toca etapa, monto, responsable ni nada más de la oportunidad.
-- Las llama solo el motor de Girvo (con la clave de servicio): nadie desde la página ni un visitante.
-- Para aplicar (en la consola del servidor nuevo, cuando Christian diga): psql … -f calificar-1512.sql. Se puede aplicar las veces que haga falta.
-- No va en esquema.sql a propósito: el instalador de Girvo aplica ese archivo entero cada vez que se corre.

create or replace function auto_oportunidad_ver(org uuid, tel text)
returns json language plpgsql stable security definer set search_path = public as $$
declare t8 text := right(regexp_replace(coalesce(tel, ''), '\D', '', 'g'), 8); cid text; cnom text; op record; act record;
begin
  if org is null or length(t8) < 8 then return null; end if;
  select c.id, c.data ->> 'nombre' into cid, cnom from docs c where c.org_id = org and c.col = 'clientes'
    and exists (select 1 from jsonb_array_elements_text(jsonb_build_array(coalesce(c.data ->> 'telefono', '')) ||
        coalesce((select jsonb_agg(x ->> 'telefono') from jsonb_array_elements(case when jsonb_typeof(c.data -> 'contactos') = 'array' then c.data -> 'contactos' else '[]' end) x), '[]')) t
      where length(regexp_replace(coalesce(t, ''), '\D', '', 'g')) >= 8 and right(regexp_replace(t, '\D', '', 'g'), 8) = t8)
    limit 1;
  select o.id, o.data into op from docs o where o.org_id = org and o.col = 'oportunidades'
    and coalesce(o.data ->> 'etapa', 'nuevo') not in ('gan', 'per')
    and ((cid is not null and o.data ->> 'clienteId' = cid)
      or right(regexp_replace(coalesce(o.data -> 'contactoWeb' ->> 'tel', ''), '\D', '', 'g'), 8) = t8
      or right(regexp_replace(coalesce(o.data -> 'contactoWa' ->> 'tel', ''), '\D', '', 'g'), 8) = t8)
    order by coalesce((o.data ->> 'actualizado')::bigint, 0) desc limit 1;
  if op.id is null then return json_build_object('oportunidad', null, 'cliente', cnom); end if;
  select a.id, a.data into act from docs a where a.org_id = org and a.col = 'actividades' and a.data ->> 'oportunidadId' = op.id
    and not coalesce((a.data ->> 'hecha')::boolean, false) order by a.data ->> 'fecha' limit 1;
  return json_build_object('cliente', cnom, 'oportunidad', json_build_object(
    'id', op.id, 'titulo', op.data ->> 'titulo', 'etapa', coalesce(op.data ->> 'etapa', 'nuevo'), 'servicio', op.data ->> 'servicio',
    'responsable', op.data ->> 'responsable', 'calif', coalesce(op.data -> 'calif', '{}'),
    'proximo', case when act.id is null then null else json_build_object('titulo', act.data ->> 'titulo', 'fecha', act.data ->> 'fecha', 'del_agente', act.data ->> 'auto' = 'agente') end));
end $$;

create or replace function auto_oportunidad_calificar(org uuid, tel text, agente text, calif jsonb, paso jsonb default null, nota text default '', crear jsonb default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  t8 text := right(regexp_replace(coalesce(tel, ''), '\D', '', 'g'), 8);
  ag text := left(coalesce(nullif(trim(agente), ''), 'Agente'), 60);
  ahora bigint := (extract(epoch from now()) * 1000)::bigint;
  hoy date := (now() at time zone 'America/Montevideo')::date;
  validos jsonb := '{"pres":["si","ver","no"],"decide":["si","no"],"cuando":["ya","pronto","sin"],"nec":["si","mas","no"]}';
  preg jsonb := '{"pres":"Plata","decide":"Decide","cuando":"Para cuándo","nec":"Necesidad"}';
  txt jsonb := '{"pres":{"si":"sí","ver":"lo está viendo","no":"no"},"decide":{"si":"sí","no":"otra persona"},"cuando":{"ya":"este mes","pronto":"en 1 a 3 meses","sin":"sin apuro"},"nec":{"si":"la tiene clara","mas":"más o menos","no":"todavía no"}}';
  v json; oid text; o jsonb; cf jsonb; nuevo jsonb; k text; val text; puestos text[] := '{}'; respetados text[] := '{}';
  de_persona boolean; creada boolean := false; act record; a_id text; fecha text; tipo text; titulo text; paso_res jsonb := null; linea text; cid text;
begin
  if org is null or length(t8) < 8 then return json_build_object('ok', false, 'motivo', 'sin_telefono'); end if;
  perform pg_advisory_xact_lock(hashtext('auto_calificar:' || org::text || ':' || t8));   -- dos mensajes seguidos del mismo número no crean dos oportunidades
  v := auto_oportunidad_ver(org, tel);
  oid := v -> 'oportunidad' ->> 'id';
  if oid is null then
    if crear is null or jsonb_typeof(crear) <> 'object' then return json_build_object('ok', false, 'motivo', 'sin_oportunidad'); end if;
    -- oportunidad nueva, como las que entran por la página pública (publico-1.57.sql), pero con origen WhatsApp
    select c.id into cid from docs c where c.org_id = org and c.col = 'clientes'
      and right(regexp_replace(coalesce(c.data ->> 'telefono', ''), '\D', '', 'g'), 8) = t8 limit 1;
    oid := to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint) || substr(md5(random()::text), 1, 6);
    insert into docs (org_id, col, id, data) values (org, 'oportunidades', oid, jsonb_build_object(
      'titulo', left(coalesce(nullif(trim(crear ->> 'titulo'), ''), 'Consulta por WhatsApp' || coalesce(' · ' || nullif(trim(crear ->> 'nombre'), ''), '')), 90),
      'servicio', left(coalesce(crear ->> 'servicio', ''), 60), 'etapa', 'nuevo', 'prob', 10, 'moneda', 'UYU', 'prioridad', 0,
      'origen', 'WhatsApp', 'fuente', 'agente', 'clienteId', coalesce(cid, ''), 'responsable', left(coalesce(crear ->> 'responsable', ''), 120),
      'notas', left(coalesce(crear ->> 'notas', ''), 3000),
      'contactoWa', jsonb_build_object('nombre', left(coalesce(crear ->> 'nombre', ''), 120), 'tel', regexp_replace(tel, '\D', '', 'g')),
      'creado', ahora, 'actualizado', ahora,
      'bitacora', jsonb_build_array(jsonb_build_object('id', 'b' || substr(md5(random()::text), 1, 10), 'ts', ahora, 'by', ag, 'tipo', 'sys',
        'text', 'La creó ' || ag || ' con la charla de WhatsApp'))));
    creada := true;
  end if;

  select d.data into o from docs d where d.org_id = org and d.col = 'oportunidades' and d.id = oid for update;
  cf := coalesce(o -> 'calif', '{}');
  -- ¿lo calificado es de una persona? (por = su nombre o correo). Entonces solo se llenan las preguntas vacías.
  de_persona := coalesce(cf ->> 'por', '') not in ('', 'agente');
  nuevo := cf;
  foreach k in array array['pres', 'decide', 'cuando', 'nec'] loop
    val := lower(trim(coalesce(calif ->> k, '')));
    continue when val = '' or not (validos -> k) ? val;
    if coalesce(cf ->> k, '') <> '' and de_persona then
      if cf ->> k <> val then respetados := respetados || k; end if;
      continue;
    end if;
    if coalesce(cf ->> k, '') <> val then nuevo := nuevo || jsonb_build_object(k, val); puestos := puestos || k; end if;
  end loop;
  if array_length(puestos, 1) > 0 then
    nuevo := nuevo || jsonb_build_object('en', ahora);
    if not de_persona then nuevo := nuevo || jsonb_build_object('por', 'agente', 'agente', ag); end if;
    if coalesce(trim(nota), '') <> '' then nuevo := nuevo || jsonb_build_object('nota', left(trim(nota), 300)); end if;
  end if;

  -- próximo paso
  if paso is not null and jsonb_typeof(paso) = 'object' and coalesce(trim(paso ->> 'titulo'), '') <> '' then
    titulo := left(trim(paso ->> 'titulo'), 120);
    tipo := case when paso ->> 'tipo' in ('visita', 'llamada', 'reunion', 'mensaje', 'tarea') then paso ->> 'tipo' else 'llamada' end;
    fecha := coalesce(paso ->> 'fecha', '');
    if fecha !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' or fecha::timestamp::date < hoy or fecha::timestamp::date > hoy + 60 then
      fecha := to_char(hoy + 1, 'YYYY-MM-DD') || 'T09:00';
    end if;
    select a.id, a.data into act from docs a where a.org_id = org and a.col = 'actividades' and a.data ->> 'oportunidadId' = oid
      and not coalesce((a.data ->> 'hecha')::boolean, false) order by (a.data ->> 'auto' = 'agente'), a.data ->> 'fecha' limit 1;
    if act.id is not null and coalesce(act.data ->> 'auto', '') <> 'agente' then
      paso_res := jsonb_build_object('estado', 'ya_habia', 'titulo', act.data ->> 'titulo', 'fecha', act.data ->> 'fecha');
    elsif act.id is not null then
      update docs set data = data || jsonb_build_object('titulo', titulo, 'tipo', tipo, 'fecha', fecha, 'actualizado', ahora), updated_at = now()
        where org_id = org and col = 'actividades' and id = act.id;
      paso_res := jsonb_build_object('estado', 'movido', 'titulo', titulo, 'fecha', fecha);
    else
      a_id := 'au-ag-' || oid || '-' || substr(md5(random()::text), 1, 4);
      insert into docs (org_id, col, id, data) values (org, 'actividades', a_id, jsonb_build_object(
        'tipo', tipo, 'fecha', fecha, 'titulo', titulo, 'oportunidadId', oid, 'clienteId', coalesce(o ->> 'clienteId', ''),
        'responsable', coalesce(o ->> 'responsable', ''), 'hecha', false, 'auto', 'agente', 'agente', ag, 'creado', ahora));
      paso_res := jsonb_build_object('estado', 'nuevo', 'titulo', titulo, 'fecha', fecha);
    end if;
  end if;

  if array_length(puestos, 1) > 0 or coalesce(paso_res ->> 'estado', '') in ('nuevo', 'movido') then
    linea := 'Calificación de ' || ag || ' por WhatsApp: ' || coalesce((select string_agg((preg ->> p) || ': ' || (txt -> p ->> (nuevo ->> p)), ' · ') from unnest(puestos) p), 'sin cambios')
      || case when coalesce(trim(nota), '') <> '' and array_length(puestos, 1) > 0 then ' («' || left(trim(nota), 160) || '»)' else '' end
      || case when paso_res ->> 'estado' in ('nuevo', 'movido') then ' · Próximo paso: ' || (paso_res ->> 'titulo') || ' (' || to_char((paso_res ->> 'fecha')::timestamp, 'DD/MM HH24:MI') || ')' else '' end;
    update docs set data = data || jsonb_build_object('calif', nuevo, 'actualizado', ahora,
        'bitacora', (select coalesce(jsonb_agg(b order by n), '[]') from (select b, n from jsonb_array_elements(coalesce(data -> 'bitacora', '[]') ||
          jsonb_build_array(jsonb_build_object('id', 'b' || substr(md5(random()::text), 1, 10), 'ts', ahora, 'by', ag, 'tipo', 'sys', 'text', linea))) with ordinality x(b, n)
          order by n desc limit 300) y)), updated_at = now()
      where org_id = org and col = 'oportunidades' and id = oid;
  end if;

  return json_build_object('ok', true, 'oportunidad', oid, 'titulo', coalesce(o ->> 'titulo', ''), 'creada', creada,
    'puestos', to_json(puestos), 'respetados', to_json(respetados), 'paso', paso_res, 'calif', nuevo);
end $$;

-- Permisos: nadie desde la página ni un visitante; solo el motor (clave de servicio).
revoke all on function auto_oportunidad_ver(uuid, text) from public, anon, authenticated;
revoke all on function auto_oportunidad_calificar(uuid, text, text, jsonb, jsonb, text, jsonb) from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then
  grant execute on function auto_oportunidad_ver(uuid, text) to service_role;
  grant execute on function auto_oportunidad_calificar(uuid, text, text, jsonb, jsonb, text, jsonb) to service_role;
end if; end $$;
do $$ begin if exists (select 1 from pg_roles where rolname = 'postgres') then
  alter function auto_oportunidad_ver(uuid, text) owner to postgres;
  alter function auto_oportunidad_calificar(uuid, text, text, jsonb, jsonb, text, jsonb) owner to postgres;
end if; end $$;
notify pgrst, 'reload schema';
