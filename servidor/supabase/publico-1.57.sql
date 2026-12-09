-- Olumi 1.57 · la página pública de la empresa, como GoHighLevel: pedir presupuesto, reservar una visita y calificar el trabajo.
-- Usa el mismo link público que ya existía («?pedir=código», tabla orgs.request_code). Todo entra como dato de la empresa:
--   pedir presupuesto  → oportunidad nueva (Cómo llegó: Web / redes) + seguimiento «Responder la consulta» para el vendedor que toca
--   reservar visita    → trabajo con «reserva pendiente» en el horario libre + seguimiento «Confirmar la reserva»
--   calificar (1 a 5)  → queda en el trabajo; con nota baja abre un reclamo; con nota alta devuelve el link de reseñas de Google
-- La configuración vive en docs/config/empresa → data.publico (la arma Ajustes › Tu página para clientes).
-- Frenos al abuso como en public_request: campo trampa «web», tope por hora por empresa y por día por teléfono.

create or replace function public.public_request_info(code text)
returns json language plpgsql stable security definer set search_path to 'public' as $function$
declare g record; cfg jsonb; p jsonb;
begin
  select id, name into g from orgs where request_code = lower(trim(code));
  if g.id is null then return null; end if;
  select data into cfg from docs where org_id = g.id and col = 'config' and id = 'empresa';
  p := coalesce(cfg->'publico', '{}'::jsonb);
  return json_build_object(
    'nombre', coalesce(nullif(cfg->>'nombre', ''), g.name),
    'telefono', coalesce(cfg->>'telefono', ''),
    'presupuesto', coalesce((p->'presupuesto'->>'on')::boolean, true),
    'falla', coalesce((p->'falla'->>'on')::boolean, true),
    'reservas', case when coalesce((p->'reservas'->>'on')::boolean, false)
      then json_build_object('servicios', coalesce(p->'reservas'->'servicios', '[{"n":"Visita técnica","h":1}]'::jsonb)) else null end);
end $function$;

create or replace function public.public_lead(code text, d jsonb)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare o uuid; cfg jsonb; tel text; nom text; msg text; serv text; cid text; i text; a text; resp text := ''; vend jsonb; n int; ahora bigint; loc timestamp;
begin
  select id into o from orgs where request_code = lower(trim(code));
  if o is null then raise exception 'link_invalido'; end if;
  if coalesce(d->>'web', '') <> '' then raise exception 'rechazado'; end if;
  select data into cfg from docs where org_id = o and col = 'config' and id = 'empresa';
  if coalesce((cfg->'publico'->'presupuesto'->>'on')::boolean, true) = false then raise exception 'link_invalido'; end if;
  nom := left(trim(coalesce(d->>'nombre', '')), 120);
  tel := regexp_replace(coalesce(d->>'telefono', ''), '\D', '', 'g');
  msg := left(trim(coalesce(d->>'mensaje', '')), 3000);
  serv := left(trim(coalesce(d->>'servicio', '')), 60);
  if nom = '' or length(tel) < 8 or msg = '' then raise exception 'faltan_datos'; end if;
  ahora := (extract(epoch from now()) * 1000)::bigint;
  if (select count(*) from docs where org_id = o and col = 'oportunidades' and data->>'fuente' = 'formulario'
      and coalesce((data->>'creado')::bigint, 0) > ahora - 3600000) >= 20 then raise exception 'demasiados'; end if;
  if (select count(*) from docs where org_id = o and col = 'oportunidades' and data->'contactoWeb'->>'tel' = tel
      and coalesce((data->>'creado')::bigint, 0) > ahora - 86400000) >= 3 then raise exception 'demasiados'; end if;
  select x.id into cid from docs x where x.org_id = o and x.col = 'clientes'
    and right(regexp_replace(coalesce(x.data->>'telefono', ''), '\D', '', 'g'), 8) = right(tel, 8) limit 1;
  -- vendedor por turno entre los elegidos en Ajustes
  vend := cfg->'publico'->'presupuesto'->'vendedores';
  if jsonb_typeof(vend) = 'array' and jsonb_array_length(vend) > 0 then
    select count(*) into n from docs where org_id = o and col = 'oportunidades' and data->>'fuente' = 'formulario';
    resp := vend->>(n % jsonb_array_length(vend));
  end if;
  i := to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint) || substr(md5(random()::text), 1, 6);
  insert into docs (org_id, col, id, data) values (o, 'oportunidades', i, jsonb_build_object(
    'titulo', left(case when serv <> '' then serv || ' · ' || nom else regexp_replace(msg, '\s+', ' ', 'g') end, 90),
    'servicio', serv, 'etapa', 'nuevo', 'prob', 10, 'moneda', 'UYU', 'prioridad', 0,
    'origen', 'Web / redes', 'fuente', 'formulario', 'clienteId', coalesce(cid, ''), 'responsable', coalesce(resp, ''),
    'obra', left(trim(coalesce(d->>'direccion', '')), 300), 'notas', msg,
    'contactoWeb', jsonb_build_object('nombre', nom, 'telefono', left(trim(d->>'telefono'), 40), 'tel', tel,
      'email', left(trim(coalesce(d->>'email', '')), 150), 'direccion', left(trim(coalesce(d->>'direccion', '')), 300),
      'departamento', left(trim(coalesce(d->>'departamento', '')), 40)),
    'creado', ahora, 'actualizado', ahora));
  loc := now() at time zone 'America/Montevideo';
  a := 'au-web-' || i;
  insert into docs (org_id, col, id, data) values (o, 'actividades', a, jsonb_build_object(
    'tipo', 'llamada', 'fecha', to_char(loc, 'YYYY-MM-DD"T"HH24:MI'), 'titulo', 'Responder la consulta de ' || nom,
    'oportunidadId', i, 'clienteId', coalesce(cid, ''), 'responsable', coalesce(resp, ''), 'hecha', false, 'auto', 'web', 'creado', ahora));
  return i;
end $function$;

-- horarios libres para reservar: días y horas de Ajustes, sin pisar los trabajos ya agendados (hasta «cupo» a la vez)
create or replace function public.public_slots(code text, serv int default 0)
returns json language plpgsql stable security definer set search_path to 'public' as $function$
declare o uuid; cfg jsonb; r jsonb; durh double precision; cupo int; desde time; hasta time; antic int; adel int;
  ahora timestamp; d date; t timestamp; fin timestamp; tope timestamp; ocup int; horas jsonb; outp jsonb := '[]'::jsonb;
begin
  select id into o from orgs where request_code = lower(trim(code));
  if o is null then return null; end if;
  select data into cfg from docs where org_id = o and col = 'config' and id = 'empresa';
  r := cfg->'publico'->'reservas';
  if r is null or coalesce((r->>'on')::boolean, false) = false then return '[]'::json; end if;
  durh := coalesce(nullif(r->'servicios'->greatest(serv, 0)->>'h', '')::double precision, 1);
  if durh <= 0 or durh > 12 then durh := 1; end if;
  cupo := greatest(1, coalesce(nullif(r->>'cupo', '')::int, 1));
  desde := coalesce(nullif(r->>'desde', '')::time, '09:00'); hasta := coalesce(nullif(r->>'hasta', '')::time, '17:00');
  antic := greatest(0, coalesce(nullif(r->>'antic', '')::int, 24)); adel := least(60, greatest(1, coalesce(nullif(r->>'adelante', '')::int, 14)));
  ahora := now() at time zone 'America/Montevideo';
  for k in 0..adel loop
    d := ahora::date + k;
    continue when not (coalesce(r->'dias', '[1,2,3,4,5]'::jsonb) @> to_jsonb(extract(isodow from d)::int));
    horas := '[]'::jsonb; t := d + desde; tope := d + hasta;
    while t + make_interval(secs => durh * 3600) <= tope loop
      fin := t + make_interval(secs => durh * 3600);
      if t >= ahora + make_interval(hours => antic) then
        select count(*) into ocup from docs where org_id = o and col = 'trabajos' and data->>'fecha' = d::text
          and coalesce(data->>'estado', '') <> 'terminado' and coalesce(data->'reserva'->>'estado', '') <> 'rechazada'
          and d + coalesce(nullif(data->>'hora', '')::time, '09:00') < fin
          and d + coalesce(nullif(data->>'hora', '')::time, '09:00') + make_interval(secs => coalesce(nullif(data->>'duracion', '')::double precision, 2) * 3600) > t;
        if ocup < cupo then horas := horas || to_jsonb(to_char(t, 'HH24:MI')); end if;
      end if;
      t := t + interval '1 hour';
    end loop;
    if jsonb_array_length(horas) > 0 then outp := outp || jsonb_build_object('fecha', d::text, 'horas', horas); end if;
  end loop;
  return outp::json;
end $function$;

create or replace function public.public_book(code text, d jsonb)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare o uuid; cfg jsonb; r jsonb; s jsonb; tel text; nom text; cid text; i text; a text; serv int; durh double precision; libre json; ok boolean := false; ahora bigint; loc timestamp; sn text;
begin
  select id into o from orgs where request_code = lower(trim(code));
  if o is null then raise exception 'link_invalido'; end if;
  if coalesce(d->>'web', '') <> '' then raise exception 'rechazado'; end if;
  select data into cfg from docs where org_id = o and col = 'config' and id = 'empresa';
  r := cfg->'publico'->'reservas';
  if r is null or coalesce((r->>'on')::boolean, false) = false then raise exception 'link_invalido'; end if;
  nom := left(trim(coalesce(d->>'nombre', '')), 120);
  tel := regexp_replace(coalesce(d->>'telefono', ''), '\D', '', 'g');
  if nom = '' or length(tel) < 8 or coalesce(d->>'fecha', '') = '' or coalesce(d->>'hora', '') = '' then raise exception 'faltan_datos'; end if;
  ahora := (extract(epoch from now()) * 1000)::bigint;
  if (select count(*) from docs where org_id = o and col = 'trabajos' and data ? 'reserva'
      and coalesce((data->>'creado')::bigint, 0) > ahora - 3600000) >= 15 then raise exception 'demasiados'; end if;
  if (select count(*) from docs where org_id = o and col = 'trabajos' and data->'contactoWeb'->>'tel' = tel
      and coalesce((data->>'creado')::bigint, 0) > ahora - 86400000) >= 2 then raise exception 'demasiados'; end if;
  serv := greatest(0, coalesce(nullif(d->>'servicio', '')::int, 0));
  s := coalesce(r->'servicios'->serv, '{"n":"Visita técnica","h":1}'::jsonb);
  sn := left(coalesce(nullif(s->>'n', ''), 'Visita técnica'), 60);
  durh := coalesce(nullif(s->>'h', '')::double precision, 1); if durh <= 0 or durh > 12 then durh := 1; end if;
  -- el horario tiene que seguir libre
  libre := public.public_slots(code, serv);
  select exists(select 1 from json_array_elements(libre) e where e->>'fecha' = d->>'fecha'
    and exists(select 1 from json_array_elements_text(e->'horas') h where h = d->>'hora')) into ok;
  if not ok then raise exception 'ocupado'; end if;
  select x.id into cid from docs x where x.org_id = o and x.col = 'clientes'
    and right(regexp_replace(coalesce(x.data->>'telefono', ''), '\D', '', 'g'), 8) = right(tel, 8) limit 1;
  i := to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint) || substr(md5(random()::text), 1, 6);
  insert into docs (org_id, col, id, data) values (o, 'trabajos', i, jsonb_build_object(
    'estado', 'programado', 'fecha', d->>'fecha', 'hora', d->>'hora', 'duracion', durh, 'tecnicos', '[]'::jsonb,
    'titulo', sn || ' · ' || nom, 'clienteId', coalesce(cid, ''), 'clienteNombre', nom,
    'obra', left(trim(coalesce(d->>'direccion', '')), 300), 'notas', left(trim(coalesce(d->>'nota', '')), 2000), 'origen', 'Web',
    'reserva', jsonb_build_object('estado', 'pendiente', 'servicio', sn, 'creada', ahora),
    'contactoWeb', jsonb_build_object('nombre', nom, 'telefono', left(trim(d->>'telefono'), 40), 'tel', tel,
      'email', left(trim(coalesce(d->>'email', '')), 150), 'direccion', left(trim(coalesce(d->>'direccion', '')), 300),
      'departamento', left(trim(coalesce(d->>'departamento', '')), 40)),
    'creado', ahora, 'actualizado', ahora));
  loc := now() at time zone 'America/Montevideo';
  a := 'au-res-' || i;
  insert into docs (org_id, col, id, data) values (o, 'actividades', a, jsonb_build_object(
    'tipo', 'llamada', 'fecha', to_char(loc, 'YYYY-MM-DD"T"HH24:MI'),
    'titulo', 'Confirmar la reserva de ' || nom || ' (' || to_char((d->>'fecha')::date, 'DD/MM') || ' ' || (d->>'hora') || ')',
    'clienteId', coalesce(cid, ''), 'trabajoId', i, 'responsable', coalesce(r->>'aviso', ''), 'hecha', false, 'auto', 'reserva', 'creado', ahora));
  return json_build_object('fecha', d->>'fecha', 'hora', d->>'hora', 'servicio', sn);
end $function$;

-- calificación del trabajo: el link «?calificar=…» lleva una llave propia de cada trabajo (data.encuesta.t)
create or replace function public.public_survey_info(t text)
returns json language plpgsql stable security definer set search_path to 'public' as $function$
declare j record; cfg jsonb; c jsonb;
begin
  if length(coalesce(t, '')) < 16 then return null; end if;
  select org_id, id, data into j from docs where col = 'trabajos' and data->'encuesta'->>'t' = t limit 1;
  if j.id is null then return null; end if;
  select data into cfg from docs where org_id = j.org_id and col = 'config' and id = 'empresa';
  select data into c from docs where org_id = j.org_id and col = 'clientes' and id = j.data->>'clienteId';
  return json_build_object('empresa', coalesce(nullif(cfg->>'nombre', ''), (select name from orgs where id = j.org_id)),
    'telefono', coalesce(cfg->>'telefono', ''), 'trabajo', coalesce(j.data->>'titulo', ''), 'fecha', j.data->>'fecha',
    'cliente', coalesce(c->>'contacto', c->>'nombre', j.data->>'clienteNombre', ''),
    'nota', (j.data->'encuesta'->>'n')::int);
end $function$;

create or replace function public.public_survey(t text, n int, txt text)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare j record; cfg jsonb; um int; g text; nt int; tk text; ahora bigint;
begin
  if length(coalesce(t, '')) < 16 or n is null or n < 1 or n > 5 then raise exception 'faltan_datos'; end if;
  select org_id, id, data into j from docs where col = 'trabajos' and data->'encuesta'->>'t' = t limit 1;
  if j.id is null then raise exception 'link_invalido'; end if;
  if j.data->'encuesta' ? 'n' then raise exception 'ya'; end if;
  select data into cfg from docs where org_id = j.org_id and col = 'config' and id = 'empresa';
  um := coalesce(nullif(cfg->'publico'->'resenas'->>'umbral', '')::int, 3);
  g := coalesce(cfg->'publico'->'resenas'->>'google', '');
  ahora := (extract(epoch from now()) * 1000)::bigint;
  update docs set data = jsonb_set(data, '{encuesta}', (data->'encuesta') || jsonb_build_object('n', n, 'txt', left(trim(coalesce(txt, '')), 1500), 'at', ahora))
    where org_id = j.org_id and col = 'trabajos' and id = j.id;
  if n <= um then
    select coalesce(max(nullif(regexp_replace(data->>'numero', '\D', '', 'g'), '')::int), 0) + 1 into nt from docs where org_id = j.org_id and col = 'tickets';
    tk := to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint) || substr(md5(random()::text), 1, 6);
    insert into docs (org_id, col, id, data) values (j.org_id, 'tickets', tk, jsonb_build_object(
      'numero', 'T-' || lpad(nt::text, 4, '0'),
      'titulo', left('Cliente disconforme: ' || coalesce(j.data->>'titulo', 'trabajo'), 90),
      'descripcion', 'Calificó con ' || n || ' de 5 el trabajo del ' || coalesce(to_char((j.data->>'fecha')::date, 'DD/MM/YYYY'), '') ||
        case when trim(coalesce(txt, '')) <> '' then E'.\n\nComentario: ' || left(trim(txt), 1500) else '.' end,
      'tipo', 'reclamo', 'estado', 'nuevo', 'origen', 'Calificación', 'clienteId', coalesce(j.data->>'clienteId', ''),
      'trabajoId', j.id, 'proyectoId', coalesce(j.data->>'proyectoId', ''), 'obra', coalesce(j.data->>'obra', ''),
      'fotos', '[]'::jsonb, 'responsable', '', 'creado', ahora, 'actualizado', ahora));
    return json_build_object('ok', true, 'google', null);
  end if;
  return json_build_object('ok', true, 'google', nullif(g, ''));
end $function$;

grant execute on function public.public_lead(text, jsonb), public.public_slots(text, int), public.public_book(text, jsonb),
  public.public_survey_info(text), public.public_survey(text, int, text) to anon, authenticated;
