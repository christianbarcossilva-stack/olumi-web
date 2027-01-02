-- Ondi 1.7 · centrales de incendio, SOLO LECTURA. Va después de ondi-1.6.sql. Se puede correr más de una vez.
-- El integrador escucha lo que la central avisa (SIA DC-09 / Contact ID) o lee sus contactos y registros (Modbus TCP) y reporta
-- con la acción 'incendio'. Acá no hay ninguna orden hacia la central: no existe silenciar, rearmar ni activar.
-- No reemplaza a la central, a la sirena ni a una receptora de alarmas habilitada.
-- estado: sin_datos · normal · alarma · falla · supervision · sin_comunicacion. Nunca se pone «normal» sin haberla leído.

-- ---------- clave de cifrado DC-09 de cada central (kind 'incendio', scope = cliente/central): la app no la puede leer ----------
alter table public.ondi_secretos drop constraint if exists ondi_secretos_kind_check;
alter table public.ondi_secretos add constraint ondi_secretos_kind_check
  check (kind in ('unifi', 'meraki', 'omada', 'mikrotik', 'cisco', 'tplink', 'hikvision', 'dahua', 'intelbras', 'honeywell', 'agente', 'snmp', 'incendio'));

create table if not exists public.ondi_incendio (
  org_id uuid not null,
  site_id text not null,
  id text not null default substr(md5(random()::text || clock_timestamp()::text), 1, 10),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  marca text, modelo text, ubicacion text,
  via text not null check (via in ('contactos', 'modbus', 'dc09')),
  conf jsonb not null default '{}'::jsonb,       -- ip, puerto, unidad, perfil, lazos, puntos, cuenta, cada, cifra
  pieza text,                                    -- la central en la maqueta (motor: tipo 'incendio')
  limpia timestamptz,                            -- hasta cuándo ya se revisó en la central: solo limpia la pantalla de Ondi
  prueba timestamptz,                            -- en prueba hasta: se registra todo, pero no se manda aviso
  estado text not null default 'sin_datos' check (estado in ('sin_datos', 'normal', 'alarma', 'falla', 'supervision', 'sin_comunicacion')),
  com text not null default '',                  -- '' nunca habló · si · no
  error text,
  conds jsonb not null default '[]'::jsonb,      -- lo que está activo ahora
  desde timestamptz not null default now(),      -- desde cuándo está en ese estado
  visto timestamptz,                             -- última vez que la central habló o se pudo leer
  reporte timestamptz,                           -- última vez que el integrador contó algo de ella
  created_at timestamptz not null default now(),
  primary key (org_id, site_id, id),
  foreign key (org_id, site_id) references public.ondi_sites(org_id, id) on delete cascade
);

create table if not exists public.ondi_incendio_eventos (
  uid text primary key,                          -- lo pone el integrador: reenviar no duplica
  org_id uuid not null,
  site_id text not null,
  central text not null,
  at timestamptz not null,                       -- hora del integrador
  recibido timestamptz not null default now(),   -- hora del servidor
  que text not null check (que in ('abre', 'cierra', 'aviso', 'sin_comunicacion', 'comunica', 'limpia')),
  clase text not null check (clase in ('alarma', 'falla', 'supervision', 'aviso')),
  zona text, punto text, texto text not null, codigo text,
  prueba boolean not null default false,
  foreign key (org_id, site_id, central) references public.ondi_incendio(org_id, site_id, id) on delete cascade
);
create index if not exists ondi_ince_k on public.ondi_incendio_eventos (org_id, site_id, central, at desc);
create index if not exists ondi_ince_at on public.ondi_incendio_eventos (at);

alter table public.ondi_integradores add column if not exists incendio jsonb;   -- cuentas que llaman y no están cargadas: ayuda a configurar

do $$ declare t text; begin
  foreach t in array array['ondi_incendio', 'ondi_incendio_eventos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists %I on public.%I', t || '_ver', t);
    execute format('create policy %I on public.%I for select using (public.ondi_staff(org_id) or public.ondi_viewer(org_id, site_id) or public.ondi_super())', t || '_ver', t);
  end loop;
end $$;

-- ---------- alta y cambios (todo validado acá; la app no escribe en la tabla) ----------
create or replace function public.ondi_incendio_guardar(o uuid, s text, d jsonb) returns text
language plpgsql volatile security definer set search_path = public as $$
declare cid text := nullif(d->>'id', ''); v text := d->>'via'; c jsonb := coalesce(d->'conf', '{}'); k text := regexp_replace(coalesce(d->>'clave', ''), '\s', '', 'g');
  ip text := nullif(trim(c->>'ip'), ''); p int := coalesce((c->>'puerto')::int, case v when 'dc09' then 9999 else 502 end); cta text := upper(trim(coalesce(c->>'cuenta', ''))); pts jsonb; nc jsonb; ci boolean;
begin
  if not public.ondi_editor(o) then raise exception 'sin_permiso'; end if;
  if not exists (select 1 from ondi_sites where org_id = o and id = s) then raise exception 'sin_cliente'; end if;
  if v not in ('contactos', 'modbus', 'dc09') or v is null then raise exception 'via_invalida'; end if;
  if p not between 1 and 65535 or v = 'dc09' and p < 1024 then raise exception 'puerto_invalido'; end if;
  if ip is not null and (ip !~ '^\d{1,3}(\.\d{1,3}){3}$' or not (ip::inet <<= '10.0.0.0/8' or ip::inet <<= '172.16.0.0/12' or ip::inet <<= '192.168.0.0/16')) then raise exception 'ip_invalida'; end if;
  if v <> 'dc09' and ip is null then raise exception 'ip_invalida'; end if;
  if v = 'dc09' then
    if cta !~ '^[0-9A-F]{3,16}$' then raise exception 'cuenta_invalida'; end if;
    if exists (select 1 from ondi_incendio where org_id = o and site_id = s and via = 'dc09' and conf->>'cuenta' = cta and id is distinct from cid) then raise exception 'cuenta_repetida'; end if;
    if k <> '' and (k !~ '^[0-9A-Fa-f]+$' or length(k) not in (32, 48, 64)) then raise exception 'clave_invalida'; end if;
  end if;
  if v = 'contactos' or v = 'modbus' and coalesce(c->>'perfil', '') = '' then
    select jsonb_agg(jsonb_build_object('fc', (x->>'fc')::int, 'dir', (x->>'dir')::int, 'bit', coalesce((x->>'bit')::int, -1), 'clase', x->>'clase', 'zona', left(coalesce(x->>'zona', ''), 60),
        'texto', left(coalesce(x->>'texto', ''), 80), 'activo', case when (x->>'activo')::int = 0 then 0 else 1 end))
      into pts from (select x from jsonb_array_elements(coalesce(c->'puntos', '[]')) x limit 129) q;
    if pts is null or jsonb_array_length(pts) > 128 or exists (select 1 from jsonb_array_elements(pts) x where (x->>'fc')::int not between 1 and 4 or (x->>'dir')::int not between 0 and 65535
      or (x->>'bit')::int not between -1 and 15 or coalesce(x->>'clase', '') not in ('alarma', 'falla', 'supervision')) then raise exception 'entradas_invalidas'; end if;
  end if;
  if cid is not null and not exists (select 1 from ondi_incendio where org_id = o and site_id = s and id = cid) then raise exception 'no_existe'; end if;
  if cid is null then
    if (select count(*) from ondi_incendio where org_id = o and site_id = s) >= 40 then raise exception 'demasiadas'; end if;
    cid := substr(md5(random()::text || clock_timestamp()::text), 1, 10);
  end if;
  ci := v = 'dc09' and not coalesce((d->>'sin_clave')::boolean, false) and (k <> '' or exists (select 1 from ondi_secretos where org_id = o and scope = s || '/' || cid and kind = 'incendio'));
  nc := jsonb_strip_nulls(jsonb_build_object('ip', ip, 'puerto', p, 'cada', least(greatest(coalesce((c->>'cada')::int, case v when 'dc09' then 300 else 2 end), 1), 90000)))
    || case v when 'dc09' then jsonb_build_object('cuenta', cta, 'cifra', ci)
       else jsonb_build_object('unidad', least(greatest(coalesce((c->>'unidad')::int, 1), 0), 255)) || case when pts is null then jsonb_build_object('perfil', 'notifier', 'lazos', least(greatest(coalesce((c->>'lazos')::int, 1), 1), 10)) else jsonb_build_object('puntos', pts) end end;
  insert into ondi_incendio (org_id, site_id, id, nombre, marca, modelo, ubicacion, via, conf, pieza)
    values (o, s, cid, left(trim(d->>'nombre'), 80), left(d->>'marca', 60), left(d->>'modelo', 80), left(d->>'ubicacion', 120), v, nc, left(d->>'pieza', 80))
    on conflict (org_id, site_id, id) do update set nombre = excluded.nombre, marca = excluded.marca, modelo = excluded.modelo, ubicacion = excluded.ubicacion, pieza = excluded.pieza,
      -- si cambia por dónde se lee, lo de antes ya no vale: vuelve a «sin datos» hasta la próxima lectura
      estado = case when (ondi_incendio.via, ondi_incendio.conf) is distinct from (excluded.via, excluded.conf) and ondi_incendio.estado <> 'alarma' then 'sin_datos' else ondi_incendio.estado end,
      com = case when (ondi_incendio.via, ondi_incendio.conf) is distinct from (excluded.via, excluded.conf) then '' else ondi_incendio.com end,
      via = excluded.via, conf = excluded.conf;
  if v = 'dc09' then update ondi_incendio set conf = conf || jsonb_build_object('puerto', p) where org_id = o and site_id = s and via = 'dc09'; end if;   -- el integrador escucha en un solo puerto
  if k <> '' and ci then
    insert into ondi_secretos (org_id, scope, kind, value, updated_by, updated_at) values (o, s || '/' || cid, 'incendio', upper(k), auth.uid(), now())
      on conflict (org_id, scope, kind) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  elsif not ci then delete from ondi_secretos where org_id = o and scope = s || '/' || cid and kind = 'incendio'; end if;
  return cid;
end $$;

create or replace function public.ondi_incendio_borrar(o uuid, s text, c text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare n text;
begin
  if not public.ondi_editor(o) then raise exception 'sin_permiso'; end if;
  delete from ondi_incendio where org_id = o and site_id = s and id = c returning nombre into n;
  if n is null then raise exception 'no_existe'; end if;
  delete from ondi_secretos where org_id = o and scope = s || '/' || c and kind = 'incendio';
  update ondi_alertas set estado = 'cerrada', cerrada = now(), nota = 'Se borró la central de Ondi', actualizado = now()
    where org_id = o and site_id = s and uid like 'inc:' || c || ':%' and estado in ('nueva', 'notificada');
  insert into ondi_actividad (org_id, site_id, user_id, email, que, detalle) values (o, s, auth.uid(), (select email from auth.users where id = auth.uid()), 'Central de incendio borrada', n);
end $$;

-- «en prueba» por un rato (hasta 8 horas; 0 = terminar): se registra todo y se ve, pero no se mandan avisos.
-- «ya lo revisé»: para las que avisan por DC-09 y no mandan la restauración. Solo limpia Ondi, no toca la central.
create or replace function public.ondi_incendio_marca(o uuid, s text, c text, que text, minutos int default 0) returns void
language plpgsql volatile security definer set search_path = public as $$
declare n text;
begin
  if not public.ondi_editor(o) then raise exception 'sin_permiso'; end if;
  if que = 'prueba' then update ondi_incendio set prueba = case when minutos > 0 then now() + make_interval(mins => least(minutos, 480)) end where org_id = o and site_id = s and id = c returning nombre into n;
  elsif que = 'revisada' then update ondi_incendio set limpia = now() where org_id = o and site_id = s and id = c and via = 'dc09' returning nombre into n;
  else raise exception 'no_existe'; end if;
  if n is null then raise exception 'no_existe'; end if;
  insert into ondi_actividad (org_id, site_id, user_id, email, que, detalle) values (o, s, auth.uid(), (select email from auth.users where id = auth.uid()),
    case when que = 'revisada' then 'Central de incendio: revisada en el lugar' when minutos > 0 then 'Central de incendio: en prueba ' || least(minutos, 480) || ' min' else 'Central de incendio: fin de la prueba' end, n);
end $$;

-- ---------- alertas ----------
-- una por central y por clase. La de alarma no se cierra sola nunca: la cierra una persona
create or replace function public.ondi_incendio_alerta(x public.ondi_incendio, cl text, nueva boolean, activa boolean, t text, d timestamptz) returns void
language plpgsql volatile security definer set search_path = public as $$
declare u text := 'inc:' || x.id || ':' || cl; a ondi_alertas; pr boolean := coalesce(x.prueba > now(), false);
  eq text := left(x.nombre || ' · ' || case cl when 'alarma' then 'ALARMA DE INCENDIO' when 'falla' then 'Falla' when 'supervision' then 'Supervisión' else 'Sin comunicación' end || coalesce(' · ' || nullif(t, ''), ''), 300);
begin
  select * into a from ondi_alertas where org_id = x.org_id and site_id = x.site_id and uid = u and estado in ('nueva', 'notificada') for update;
  if nueva and a.id is null then
    insert into ondi_alertas (org_id, site_id, uid, equipo, tipo, modelo, ip, desde, volvio, avisada, avisos)
      values (x.org_id, x.site_id, u, case when pr then 'EN PRUEBA · ' else '' end || eq, 'incendio', nullif(concat_ws(' ', x.marca, x.modelo), ''), x.conf->>'ip', d, case when not activa then now() end,
        case when pr then now() end, case when pr then jsonb_build_array(jsonb_build_object('at', now(), 'nota', 'La central estaba en prueba: no se avisó.')) else '[]' end)
      on conflict do nothing;
  elsif nueva then   -- se sumó otra zona: se actualiza y, si ya se había avisado hace rato, se avisa de nuevo
    update ondi_alertas set equipo = case when pr then 'EN PRUEBA · ' else '' end || eq, volvio = case when activa then null else now() end, actualizado = now(),
      avisada = case when cl = 'alarma' and not pr and avisada < now() - interval '2 minutes' then null else avisada end where id = a.id;
  elsif not activa and a.id is not null and a.volvio is null then
    update ondi_alertas set volvio = now(), actualizado = now(), estado = case when cl <> 'alarma' and a.estado = 'nueva' then 'cerrada' else a.estado end,
      cerrada = case when cl <> 'alarma' and a.estado = 'nueva' then now() end, nota = case when cl <> 'alarma' and a.estado = 'nueva' then 'Volvió sola' else a.nota end where id = a.id;
  end if;
end $$;

-- lo que cuenta el integrador (solo la función del servidor la puede llamar). Devuelve cuántas alarmas quedaron por avisar
create or replace function public.ondi_incendio_reporte(i uuid, centrales jsonb, eventos jsonb, ajenas jsonb default '{}') returns int
language plpgsql volatile security definer set search_path = public as $$
declare it ondi_integradores; c jsonb; x ondi_incendio; e record; cl text; cs jsonb; es text; cm text; t text; d timestamptz; hubo boolean; act boolean; ids text[];
begin
  select * into it from ondi_integradores where id = i and estado = 'activo';
  if it.id is null then raise exception 'sin_integrador'; end if;
  for c in select * from jsonb_array_elements(centrales) limit 40 loop
    select * into x from ondi_incendio where org_id = it.org_id and site_id = it.site_id and id = c->>'id' for update;
    continue when x.id is null;
    cm := case when c->>'com' in ('si', 'no') then c->>'com' else '' end;
    select coalesce(jsonb_agg(jsonb_build_object('k', left(y->>'k', 60), 'clase', y->>'clase', 'zona', left(y->>'zona', 60), 'punto', left(y->>'punto', 60), 'texto', left(y->>'texto', 200), 'codigo', left(y->>'codigo', 20), 'desde', y->>'desde')), '[]')
      into cs from (select y from jsonb_array_elements(coalesce(c->'conds', '[]')) y where y->>'clase' in ('alarma', 'falla', 'supervision') limit 300) q;
    -- el estado se vuelve a sacar acá con la misma regla del integrador: la alarma manda, y sin comunicación nunca es normal
    es := case when cs @> '[{"clase":"alarma"}]' then 'alarma' when cm = 'no' then 'sin_comunicacion' when cm = '' then 'sin_datos' when cs @> '[{"clase":"falla"}]' then 'falla' when cs @> '[{"clase":"supervision"}]' then 'supervision' else 'normal' end;
    with n as (insert into ondi_incendio_eventos (uid, org_id, site_id, central, at, que, clase, zona, punto, texto, codigo, prueba)
      select left(v->>'uid', 40), x.org_id, x.site_id, x.id, least(coalesce((v->>'at')::timestamptz, now()), now()), v->>'que', v->>'clase', left(v->>'zona', 60), left(v->>'punto', 60), left(coalesce(v->>'texto', ''), 200), left(v->>'codigo', 20), coalesce(x.prueba > now(), false)
      from jsonb_array_elements(eventos) v where v->>'central' = x.id and length(v->>'uid') >= 16 and v->>'que' in ('abre', 'cierra', 'aviso', 'sin_comunicacion', 'comunica', 'limpia') and v->>'clase' in ('alarma', 'falla', 'supervision', 'aviso')
      on conflict (uid) do nothing returning uid) select array_agg(uid) into ids from n;
    if x.com = 'no' and cm = 'si' and not exists (select 1 from ondi_incendio_eventos where uid = any(ids) and que = 'comunica') then
      insert into ondi_incendio_eventos (uid, org_id, site_id, central, at, que, clase, texto) values (gen_random_uuid()::text, x.org_id, x.site_id, x.id, now(), 'comunica', 'falla', 'Volvió la comunicación con la central'); end if;
    update ondi_incendio set estado = es, com = cm, error = left(c->>'error', 200), conds = cs, desde = case when estado = es then desde else now() end,
      visto = coalesce(least((c->>'visto')::timestamptz, now()), visto), reporte = now() where org_id = x.org_id and site_id = x.site_id and id = x.id;
    foreach cl in array array['alarma', 'falla', 'supervision'] loop
      act := cs @> jsonb_build_array(jsonb_build_object('clase', cl));
      select count(*) > 0, min(at) into hubo, d from ondi_incendio_eventos where uid = any(ids) and que = 'abre' and clase = cl;
      -- el texto: lo primero que avisó y cuántas más hay
      select string_agg(q.l, ' · ') into t from (select concat_ws(' · ', case when q1.zona <> '' then case when q1.zona ~ '^\d+$' then 'Zona ' || q1.zona else q1.zona end end, nullif(q1.texto, '')) l from (
          select y->>'zona' zona, y->>'texto' texto, y->>'desde' ds from jsonb_array_elements(cs) y where y->>'clase' = cl
          union all select zona, texto, at::text from ondi_incendio_eventos where not act and uid = any(ids) and que = 'abre' and clase = cl order by 3 limit 1) q1) q;
      t := t || coalesce(' · y ' || nullif(greatest((select count(*) from jsonb_array_elements(cs) y where y->>'clase' = cl) - 1, 0), 0) || ' más', '');
      perform ondi_incendio_alerta(x, cl, hubo, act, t, coalesce(d, now()));
    end loop;
    perform ondi_incendio_alerta(x, 'com', cm = 'no' and x.com is distinct from 'no', cm = 'no', left(c->>'error', 160), now());
  end loop;
  update ondi_integradores set visto = now(), incendio = case when ajenas = '{}' then null else ajenas end where id = i;
  return (select count(*) from ondi_alertas where org_id = it.org_id and site_id = it.site_id and uid like 'inc:%:alarma' and estado in ('nueva', 'notificada') and avisada is null);
end $$;

-- cada minuto: si el integrador dejó de contar, la central pasa a «sin comunicación» (una alarma que estaba abierta sigue a la vista)
create or replace function public.ondi_incendio_revisar() returns int
language plpgsql volatile security definer set search_path = public as $$
declare x ondi_incendio; n int := 0;
begin
  for x in select * from ondi_incendio where reporte < now() - interval '3 minutes' and com <> 'no' for update skip locked loop
    update ondi_incendio set com = 'no', estado = case when estado = 'alarma' then estado else 'sin_comunicacion' end, desde = case when estado = 'alarma' then desde else now() end, error = 'El integrador dejó de reportar'
      where org_id = x.org_id and site_id = x.site_id and id = x.id;
    insert into ondi_incendio_eventos (uid, org_id, site_id, central, at, que, clase, texto) values (gen_random_uuid()::text, x.org_id, x.site_id, x.id, now(), 'sin_comunicacion', 'falla', 'Sin comunicación: el integrador dejó de reportar');
    perform ondi_incendio_alerta(x, 'com', true, true, 'el integrador dejó de reportar', x.reporte); n := n + 1;
  end loop;
  delete from ondi_incendio_eventos where at < now() - interval '2 years';
  return n;
end $$;

-- ---------- el ticket de Olumi dice lo que es (antes siempre decía «Equipo caído») ----------
create or replace function public.ondi_alerta_ticket(a bigint, detalle text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r ondi_alertas; s ondi_sites; num text; tid text := gen_random_uuid()::text; ms bigint := (extract(epoch from now()) * 1000)::bigint; inc boolean;
begin
  select * into r from ondi_alertas where id = a;
  if r.id is null or not public.ondi_editor(r.org_id) then raise exception 'sin_permiso'; end if;
  if r.ticket_id is not null then return r.ticket_numero; end if;
  if to_regclass('public.docs') is null then raise exception 'sin_olumi'; end if;
  inc := r.tipo is not distinct from 'incendio';
  select * into s from ondi_sites where org_id = r.org_id and id = r.site_id;
  execute 'select ''T-'' || lpad((coalesce(max(nullif(regexp_replace(data->>''numero'', ''\D'', '''', ''g''), '''')::int), 0) + 1)::text, 4, ''0'') from docs where org_id = $1 and col = ''tickets'''
    into num using r.org_id;
  execute 'insert into docs (org_id, col, id, data, updated_at) values ($1, ''tickets'', $2, $3, now())'
    using r.org_id, tid, jsonb_build_object(
      'numero', num, 'titulo', case when inc then 'Central de incendio: ' else 'Equipo caído: ' end || r.equipo || coalesce(' · ' || s.name, ''),
      'clienteId', coalesce(s.data->>'olumiCliente', ''), 'tipo', 'reclamo', 'estado', 'nuevo', 'origen', 'Ondi',
      'obra', coalesce(s.data->>'direccion', s.name, ''),
      'descripcion', coalesce(detalle, '') || case when detalle is null or detalle = '' then '' else E'\n\n' end
        || 'Alerta de Ondi: ' || r.equipo || coalesce(' (' || nullif(r.modelo, '') || ')', '') || coalesce(' · IP ' || nullif(r.ip, ''), '')
        || case when inc then ' · desde ' else ' · caído desde ' end || to_char(r.desde at time zone 'America/Montevideo', 'DD/MM HH24:MI'),
      'creado', ms, 'actualizado', ms, 'ondiAlerta', r.id, 'ondiCliente', r.site_id);
  update ondi_alertas set estado = 'notificada', ticket_id = tid, ticket_numero = num, por = auth.uid(), actualizado = now() where id = a;
  insert into ondi_actividad (org_id, site_id, user_id, email, que, detalle)
    values (r.org_id, r.site_id, auth.uid(), (select email from auth.users where id = auth.uid()), 'Ticket en Olumi', num || ' · ' || r.equipo);
  return num;
end $$;

revoke execute on function public.ondi_incendio_guardar(uuid, text, jsonb), public.ondi_incendio_borrar(uuid, text, text), public.ondi_incendio_marca(uuid, text, text, text, int) from public, anon;
grant execute on function public.ondi_incendio_guardar(uuid, text, jsonb), public.ondi_incendio_borrar(uuid, text, text), public.ondi_incendio_marca(uuid, text, text, text, int) to authenticated;
revoke execute on function public.ondi_incendio_alerta(public.ondi_incendio, text, boolean, boolean, text, timestamptz), public.ondi_incendio_reporte(uuid, jsonb, jsonb, jsonb), public.ondi_incendio_revisar() from public, anon, authenticated;
grant execute on function public.ondi_incendio_reporte(uuid, jsonb, jsonb, jsonb), public.ondi_incendio_revisar() to service_role;

do $$ begin
  perform cron.unschedule('ondi-incendio') where exists (select 1 from cron.job where jobname = 'ondi-incendio');
  perform cron.schedule('ondi-incendio', '* * * * *', 'select public.ondi_incendio_revisar()');
exception when others then raise notice 'pg_cron no está: si el integrador se corta, las centrales no pasan solas a «sin comunicación»';
end $$;

select 'listo' as ondi_1_7;
