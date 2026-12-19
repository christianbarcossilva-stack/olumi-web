-- Panel master de Unity Tech (unitytech.uy/admin/): ver el flujo de todo, rescatar lo trancado y que nada se haga sin dejar rastro · 19/12/2026 · SIN APLICAR.
-- NO SE APLICA sin el «sí» de Christian (cambia la base). El panel anda sin esto: donde hace falta dice «Falta activar».
-- Va DESPUÉS de admin-1912.sql y de sincro-1912.sql (si falta alguno, este archivo para sin tocar nada y dice cuál).
-- Probado en un Postgres 16 vacío con servidor/pruebas/admin/probar-master.sh (arma lo mínimo de la base, aplica los tres dos veces seguidas y prueba).
--
-- Qué suma:
--   1. El registro no se borra: admin_registro solo admite agregar (ni update, ni delete, ni truncate: tampoco las funciones ni el administrador).
--      Cada fila guarda además la sesión, el equipo y la IP, y si se pidió el código.
--   2. master_ok(): la puerta de cada función del panel master. Administrador de Unity Tech (is_platform_admin) + sesión con la doble
--      verificación (aal2); para lo peligroso, además, el código del teléfono de hace menos de 5 minutos (lo mira en la base: auth.mfa_amr_claims).
--   3. Aviso de cada entrada: la primera vez que una sesión usa el panel queda «Entró al panel» (equipo, IP, hora) y la base le pide a la
--      función ingreso-aviso que mande el correo (y, si está cargado AVISOS_WEBHOOK, el WhatsApp por Girvo). Aunque alguien llame a la base sin
--      la página, el aviso sale igual: lo dispara la primera función master que use.
--   4. master_flujo(): la torre de control (buzón de la Sincronía, trabajos de Girvo, entradas de WhatsApp y correo a Olumi, cobros de Mercado Pago,
--      Ondi y sus integradores, licencias de Kliva, tareas de la base). master_empresa(o): la línea de tiempo de una empresa en todas las apps
--      (y deja anotado que se miró).
--   5. Rescate (todas con código y registro): master_reintentar, master_reintentar_todo, master_sincro (por empresa), master_freno (todas),
--      master_sincro_quien (quién la puede prender), master_girvo (pausar o prender un flujo) y master_peligro (lo anota y exige el código
--      antes de las acciones de siempre: suspender, cobrar, entrar a ayudar).
--   6. La Sincronía la prende solo Unity Tech mientras no exista el cobro: es UNA línea (abajo, «LA LÍNEA»). Se cambia también desde el panel.
--   7. kliva_licencias.visto: cuándo Kliva (o el cliente) pidió su licencia por última vez (lo anota la función kliva-licencia).
-- Todo pide is_platform_admin() adentro. Nada lo puede llamar un visitante. Las tablas que falten (Girvo, Kliva, Ondi…) se saltean.
-- Después de aplicarlo cambia la huella de permisos de la base (servidor/propio/base/permisos.huella): cada función pone los suyos abajo.
-- Para aplicar (cuando Christian diga), en el servidor:
--   docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < master-1912.sql
-- Se puede aplicar las veces que haga falta. Después: funciones.sh (ingreso-aviso y kliva-licencia cambiaron).

do $$ begin
  if to_regclass('public.admin_registro') is null then raise exception 'Primero admin-1912.sql (no cambié nada)'; end if;
  if to_regclass('public.ut_eventos') is null then raise exception 'Primero sincro-1912.sql (no cambié nada)'; end if;
end $$;

-- 6. LA LÍNEA: mientras sea true, la Sincronía de una empresa la prende solo Unity Tech (el dueño la puede ajustar o apagar).
--    Para que la prenda también el dueño: cambiar 'true' por 'false' y aplicar, o desde el panel (Flujo › Sincronía).
insert into public.ut_config (k, v) values ('sincro_solo_unitytech', 'true') on conflict (k) do nothing;   -- ← LA LÍNEA

-- 1. Registro que no se borra -----------------------------------------------------------------------
alter table public.admin_registro add column if not exists sesion uuid;
alter table public.admin_registro add column if not exists ip text;
alter table public.admin_registro add column if not exists equipo text;
alter table public.admin_registro add column if not exists con_codigo boolean not null default false;
create or replace function public.admin_registro_intocable() returns trigger language plpgsql as $$
begin raise exception 'el registro del panel no se cambia ni se borra'; end $$;
drop trigger if exists admin_registro_solo_agregar on public.admin_registro;
create trigger admin_registro_solo_agregar before update or delete on public.admin_registro for each row execute function public.admin_registro_intocable();
drop trigger if exists admin_registro_sin_vaciar on public.admin_registro;
create trigger admin_registro_sin_vaciar before truncate on public.admin_registro for each statement execute function public.admin_registro_intocable();

-- la sesión de quien llama: equipo e IP como los anotó la base de cuentas (si no, lo que dice el pedido)
create or replace function public.master_quien() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid; r jsonb; h json;
begin
  if s is not null and to_regclass('auth.sessions') is not null then
    execute 'select jsonb_build_object(''ip'', host(ip), ''equipo'', left(user_agent, 300)) from auth.sessions where id = $1' into r using s;
  end if;
  if r is null or r ->> 'ip' is null then
    h := nullif(current_setting('request.headers', true), '')::json;
    r := coalesce(r, '{}') || jsonb_strip_nulls(jsonb_build_object('ip', nullif(trim(split_part(coalesce(h ->> 'x-forwarded-for', h ->> 'x-real-ip', ''), ',', 1)), ''),
      'equipo', left(h ->> 'user-agent', 300)));
  end if;
  return r || jsonb_build_object('sesion', s);
exception when others then return jsonb_build_object('sesion', s);
end $$;

-- anota con la cuenta, la sesión, el equipo y la IP (la empresa y el correo los pone la base, no el navegador)
create or replace function public.master_anotar(accion text, app text default null, o uuid default null, detalle jsonb default '{}', con_codigo boolean default false)
returns bigint language plpgsql security definer set search_path = public as $$
declare i bigint; q jsonb := public.master_quien();
begin
  accion := left(trim(coalesce(accion, '')), 80);
  if accion = '' then raise exception 'falta_accion'; end if;
  if app is not null and app not in ('olumi', 'ondi', 'kliva', 'girvo', 'panel', 'sincro') then raise exception 'app_desconocida'; end if;
  if detalle is null or jsonb_typeof(detalle) <> 'object' then detalle := '{}'; end if;
  if length(detalle::text) > 4000 then detalle := jsonb_build_object('recortado', true); end if;
  insert into admin_registro (user_id, email, accion, app, org_id, empresa, detalle, sesion, ip, equipo, con_codigo)
    values (auth.uid(), (select u.email from auth.users u where u.id = auth.uid()), accion, app, o, (select g.name from orgs g where g.id = o), detalle,
      nullif(q ->> 'sesion', '')::uuid, q ->> 'ip', q ->> 'equipo', coalesce(master_anotar.con_codigo, false)) returning id into i;
  return i;
end $$;

-- el admin_anotar de siempre (admin-1912) pasa a guardar también sesión, equipo e IP. Misma firma: el panel no cambia.
create or replace function public.admin_anotar(accion text, app text default null, o uuid default null, detalle jsonb default '{}')
returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if (select count(*) from admin_registro r where r.user_id = auth.uid() and r.creado > now() - interval '1 hour') >= 600 then raise exception 'demasiados_intentos'; end if;
  return public.master_anotar(accion, app, o, detalle);
end $$;

drop function if exists public.admin_registro_ver(int, uuid);
create function public.admin_registro_ver(dias int default 30, o uuid default null)
returns table (id bigint, creado timestamptz, email text, accion text, app text, org_id uuid, empresa text, detalle jsonb, ip text, equipo text, con_codigo boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return query select r.id, r.creado, r.email, r.accion, r.app, r.org_id, coalesce(g.name, r.empresa), r.detalle, r.ip, r.equipo, r.con_codigo
    from admin_registro r left join orgs g on g.id = r.org_id
    where r.creado > now() - make_interval(days => least(greatest(coalesce(dias, 30), 1), 365)) and (o is null or r.org_id = o)
    order by r.creado desc limit 500;
end $$;

-- 3. Aviso de cada entrada ------------------------------------------------------------------------
create table if not exists public.master_avisos (
  token uuid primary key default gen_random_uuid(),
  registro bigint not null,
  creado timestamptz not null default now(),
  avisado timestamptz
);
alter table public.master_avisos enable row level security;
revoke all on table public.master_avisos from public, anon, authenticated;

-- una vez por sesión: «Entró al panel» y el pedido del aviso. Nunca frena la entrada si el aviso no puede salir.
create or replace function public.master_entrada_anotar() returns jsonb language plpgsql security definer set search_path = public as $$
declare s uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid; i bigint; t uuid; mandado boolean := false;
begin
  perform pg_advisory_xact_lock(hashtext('master-entrada:' || coalesce(s::text, auth.uid()::text, '')));
  select r.id into i from admin_registro r where r.accion = 'Entró al panel' and r.user_id = auth.uid()
    and (r.sesion = s or (s is null and r.creado > now() - interval '15 minutes')) order by r.id desc limit 1;
  if i is not null then return jsonb_build_object('registro', i, 'nueva', false); end if;
  i := public.master_anotar('Entró al panel', 'panel', null, '{}', true);
  insert into master_avisos (registro) values (i) returning token into t;
  delete from master_avisos where creado < now() - interval '30 days';
  begin
    if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null then
      perform net.http_post(url := 'http://api-gw:8000/functions/v1/ingreso-aviso', body := jsonb_build_object('panel', t),
        headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000);
      mandado := true;
    end if;
  exception when others then mandado := false;
  end;
  return jsonb_build_object('registro', i, 'nueva', true, 'aviso', mandado);
end $$;

-- lo que necesita el correo del aviso: UNA vez y en los 15 minutos después de entrar (solo la función ingreso-aviso, con la clave de servicio)
create or replace function public.master_entrada_datos(t uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  update master_avisos set avisado = now() where token = t and avisado is null and creado > now() - interval '15 minutes';
  if not found then return null; end if;
  select jsonb_build_object('email', coalesce(u.email, a.email), 'nombre', u.raw_user_meta_data ->> 'name', 'equipo', a.equipo, 'ip', a.ip, 'cuando', a.creado)
    into r from master_avisos m join admin_registro a on a.id = m.registro left join auth.users u on u.id = a.user_id where m.token = t;
  return r;
end $$;

-- 2. La puerta de cada función del panel master ---------------------------------------------------
-- fuerte: lo peligroso pide además el código del teléfono de hace menos de 5 minutos.
create or replace function public.master_codigo_reciente() returns boolean language plpgsql stable security definer set search_path = public as $$
declare s uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid; t timestamptz;
begin
  if s is not null and to_regclass('auth.mfa_amr_claims') is not null then
    execute 'select max(updated_at) from auth.mfa_amr_claims where session_id = $1 and authentication_method = ''totp''' into t using s;
  end if;
  if t is null then   -- lo que dice la llave de la sesión (amr: [{method:'totp', timestamp}])
    select to_timestamp(max((a ->> 'timestamp')::bigint)) into t from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) a
      where a ->> 'method' = 'totp' and (a ->> 'timestamp') ~ '^\d+$';
  end if;
  return t is not null and t > now() - interval '5 minutes';
end $$;

create or replace function public.master_ok(fuerte boolean default false) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then raise exception 'falta_doble_verificacion'; end if;
  perform public.master_entrada_anotar();
  if fuerte and not public.master_codigo_reciente() then raise exception 'pedir_codigo'; end if;
end $$;

-- el panel la llama al entrar (después del código): deja «Entró al panel» y manda el aviso. Devuelve si la Sincronía la prende solo Unity Tech.
create or replace function public.master_entrada() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then raise exception 'falta_doble_verificacion'; end if;
  return public.master_entrada_anotar() || jsonb_build_object('quien', public.master_quien() - 'sesion');
end $$;

-- lee algo que puede no estar en esta base (Girvo, Kliva, Ondi, tareas): null si falta. Solo la usan las funciones de acá adentro.
create or replace function public.master_leer(q text) returns json language plpgsql security definer set search_path = public as $$
declare r json;
begin
  execute q into r; return coalesce(r, '[]'::json);
exception when undefined_table or undefined_column or undefined_function or invalid_schema_name or insufficient_privilege then return null;
end $$;

-- 4. La torre de control --------------------------------------------------------------------------
-- Cada pedazo es lo mínimo para ver si algo se trancó: cuándo, de qué empresa y por qué. Ningún texto de los clientes.
create or replace function public.master_flujo() returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.master_ok();
  return json_build_object('ahora', now(),
    'freno', coalesce((select v = 'true'::jsonb from ut_config where k = 'frenada'), false),
    'solo_unitytech', coalesce((select v = 'true'::jsonb from ut_config where k = 'sincro_solo_unitytech'), false),
    -- el buzón de la Sincronía: cuántas notas en cada estado y las trancadas o con error (7 días)
    'buzon', public.master_leer($q$select json_build_object(
        'pendientes', count(*) filter (where estado = 'pendiente'), 'tomadas', count(*) filter (where estado = 'tomado'),
        'hechas', count(*) filter (where estado = 'hecho' and hecho > now() - interval '24 hours'),
        'ignoradas', count(*) filter (where estado in ('ignorado', 'sin_sincro') and hecho > now() - interval '24 hours'),
        'errores', count(*) filter (where estado = 'error' and creado > now() - interval '7 days'),
        'mal', (select coalesce(json_agg(x order by x.creado), '[]') from (
          select e.id, e.org_id org, g.name empresa, e.app, e.tipo, e.estado, e.creado, e.proximo, e.tomado, e.intentos,
            coalesce(e.resultado ->> 'error', e.resultado ->> 'motivo') detalle,
            case when e.estado = 'error' then 'error' when e.estado = 'tomado' then 'tomado' else 'espera' end motivo
          from ut_eventos e left join orgs g on g.id = e.org_id
          where (e.estado = 'error' and e.creado > now() - interval '7 days') or (e.estado = 'tomado' and e.tomado < now() - interval '10 minutes')
             or (e.estado = 'pendiente' and e.proximo < now() - interval '2 minutes')
          order by e.creado limit 100) x))
      from ut_eventos$q$),
    -- Girvo: el motor, la cola y los trabajos trancados o con error (7 días)
    'girvo', public.master_leer($q$select json_build_object(
        'motor', (select json_build_object('visto', m.visto, 'version', m.version) from auto_motor m where m.id = 1),
        'esperando', count(*) filter (where t.estado = 'pendiente'), 'corriendo', count(*) filter (where t.estado = 'corriendo'),
        'mal', (select coalesce(json_agg(x order by x.creado), '[]') from (
          select t2.id, t2.org_id org, g.name empresa, coalesce(nullif(f.nombre, ''), f.receta) flujo, t2.flujo_id, t2.paso, t2.estado, t2.creado, t2.correr_en, t2.tomado_en, t2.intentos,
            left(t2.error, 200) detalle, case when t2.estado = 'error' then 'error' when t2.estado = 'corriendo' then 'corriendo' else 'espera' end motivo
          from auto_trabajos t2 left join auto_flujos f on f.id = t2.flujo_id left join orgs g on g.id = t2.org_id
          where (t2.estado = 'error' and t2.creado > now() - interval '7 days') or (t2.estado = 'corriendo' and t2.tomado_en < now() - interval '10 minutes')
             or (t2.estado = 'pendiente' and t2.correr_en < now() - interval '5 minutes')
          order by t2.creado limit 100) x),
        'flujos', (select coalesce(json_agg(json_build_object('id', f.id, 'org', f.org_id, 'empresa', g.name, 'nombre', coalesce(nullif(f.nombre, ''), f.receta), 'prendido', f.prendido,
            'errores', (select count(*) from auto_ejecuciones e where e.flujo_id = f.id and e.estado = 'error' and e.creado > now() - interval '24 hours'),
            'ultima', (select max(e.creado) from auto_ejecuciones e where e.flujo_id = f.id)) order by g.name, f.nombre), '[]')
          from auto_flujos f left join orgs g on g.id = f.org_id where not coalesce(f.archivado, false)))
      from auto_trabajos t$q$),
    -- lo que entra a Olumi por WhatsApp y por correo: cuándo fue lo último de cada empresa (sin el texto)
    'entradas', public.master_leer($q$select coalesce(json_agg(x order by x.ultima desc), '[]') from (
        select d.org_id org, g.name empresa, case when d.data ->> 'canal' = 'mail' then 'correo' else 'whatsapp' end canal, max(d.updated_at) ultima,
          count(*) filter (where d.updated_at > now() - interval '24 hours') hoy
        from docs d join orgs g on g.id = d.org_id where d.col = 'entradas' and d.updated_at > now() - interval '30 days' group by 1, 2, 3 limit 200) x$q$),
    -- Mercado Pago: lo que avisó en los últimos 7 días (cobros, suscripciones, licencias de Kliva)
    'cobros', public.master_leer($q$select coalesce(json_agg(x order by x.creado desc), '[]') from (
        select b.id, b.org_id org, g.name empresa, to_jsonb(b) ->> 'app' app, b.kind tipo, b.status estado, b.amount monto, b.currency moneda, b.created_at creado
        from billing_events b left join orgs g on g.id = b.org_id where b.created_at > now() - interval '7 days' order by b.created_at desc limit 60) x$q$),
    -- Ondi: alertas abiertas por empresa, los integradores (último reporte de cada uno) y la revisión cada 5 minutos
    'ondi', json_build_object(
      'alertas', public.master_leer($q$select coalesce(json_agg(x order by x.n desc), '[]') from (
          select a.org_id org, g.name empresa, count(*) n, min(a.desde) desde, count(*) filter (where a.ticket_id is null) sin_ticket
          from ondi_alertas a left join orgs g on g.id = a.org_id where a.estado in ('nueva', 'notificada') group by 1, 2 limit 200) x$q$),
      'integradores', public.master_leer($q$select coalesce(json_agg(x order by x.visto nulls first), '[]') from (
          select i.id, i.org_id org, g.name empresa, coalesce(s.name, i.site_id) sitio, i.visto, i.version, i.reporte
          from ondi_integradores i left join orgs g on g.id = i.org_id left join ondi_sites s on s.org_id = i.org_id and s.id = i.site_id
          where i.estado = 'activo' limit 300) x$q$),
      'revision', public.master_leer($q$select coalesce(json_agg(x), '[]') from (
          select j.jobname nombre, j.active activa, (select max(d.end_time) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'succeeded') bien,
            (select d.status from cron.job_run_details d where d.jobid = j.jobid order by d.runid desc limit 1) ultimo
          from cron.job j where j.jobname in ('ondi-revisar', 'ondi-integradores')) x$q$)),
    -- Kliva: cada licencia vigente y cuándo la pidió por última vez
    'kliva', public.master_leer($q$select coalesce(json_agg(x order by x.visto nulls first), '[]') from (
        select l.id, l.org_id org, l.cliente, l.plan, l.equipos, l.hasta, l.visto, l.enviada_en from kliva_licencias l where l.estado = 'activa' limit 300) x$q$),
    -- las tareas de la base que fallaron (24 h) y las llamadas de la base a sus funciones que no anduvieron (lo que guarda pg_net: unas horas)
    'tareas', public.master_leer($q$select coalesce(json_agg(x order by x.cuando desc), '[]') from (
        select j.jobname nombre, d.status estado, left(d.return_message, 200) detalle, d.start_time cuando
        from cron.job_run_details d join cron.job j on j.jobid = d.jobid where d.status <> 'succeeded' and d.start_time > now() - interval '24 hours'
        order by d.start_time desc limit 30) x$q$),
    'llamadas', public.master_leer($q$select json_build_object('fallas', count(*) filter (where r.status_code >= 400 or r.error_msg is not null or r.timed_out),
        'total', count(*), 'ultima_falla', max(r.created) filter (where r.status_code >= 400 or r.error_msg is not null or r.timed_out))
      from net._http_response r where r.created > now() - interval '24 hours'$q$),
    -- la Sincronía de cada empresa que la tiene o que usa Ondi
    'sincro', public.master_leer($q$select coalesce(json_agg(x order by x.activa desc, x.empresa), '[]') from (
        select g.id org, g.name empresa, coalesce(s.activa, false) activa, s.actualizado,
          (select count(*) from ut_eventos e where e.org_id = g.id and e.estado in ('pendiente', 'tomado')) pendientes,
          (select count(*) from ut_eventos e where e.org_id = g.id and e.estado = 'error' and e.creado > now() - interval '7 days') errores,
          (select max(e.hecho) from ut_eventos e where e.org_id = g.id and e.estado = 'hecho') ultima
        from orgs g left join ut_sincro s on s.org_id = g.id
        where s.org_id is not null or exists (select 1 from ondi_empresas oe where oe.org_id = g.id) limit 500) x$q$));
end $$;

-- «Qué le pasó a esta empresa»: todo lo de todas las apps en una línea, lo más nuevo primero. Mirarla queda anotado (una vez cada 10 min).
create or replace function public.master_empresa(o uuid, dias int default 7) returns json language plpgsql security definer set search_path = public as $$
declare d int := least(greatest(coalesce(dias, 7), 1), 90); desde timestamptz; L jsonb := '[]'; x json;
begin
  perform public.master_ok();
  if not exists (select 1 from orgs where id = o) then raise exception 'no_existe'; end if;
  desde := now() - make_interval(days => d);
  if not exists (select 1 from admin_registro r where r.user_id = auth.uid() and r.org_id = o and r.accion = 'Miró lo que le pasó a la empresa' and r.creado > now() - interval '10 minutes') then
    perform public.master_anotar('Miró lo que le pasó a la empresa', 'panel', o, jsonb_build_object('dias', d));
  end if;
  -- cada fuente: {c: cuándo, app, que, det, tono}. Las que no estén en esta base se saltean.
  foreach x in array array[
    public.master_leer(format($q$select json_agg(json_build_object('c', r.creado, 'app', 'panel', 'que', r.accion, 'det', r.email, 'tono', '')) from admin_registro r where r.org_id = %L and r.creado > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', s.created_at, 'app', 'cuenta', 'que', 'Entró ' || coalesce(u.email, 'alguien'), 'det', left(s.user_agent, 200), 'tono', '', 'equipo', true))
      from auth.sessions s join members m on m.user_id = s.user_id and m.org_id = %L left join auth.users u on u.id = s.user_id where s.created_at > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', a.created_at, 'app', 'ondi', 'que', a.que, 'det', concat_ws(' · ', a.detalle, a.email), 'tono', '')) from ondi_actividad a where a.org_id = %L and a.created_at > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(y) from (
        select json_build_object('c', a.desde, 'app', 'ondi', 'que', 'Se cayó ' || a.equipo, 'det', concat_ws(' · ', s.name, nullif(a.ip, ''), a.ticket_numero), 'tono', 'mal') y
          from ondi_alertas a left join ondi_sites s on s.org_id = a.org_id and s.id = a.site_id where a.org_id = %1$L and a.desde > %2$L
        union all select json_build_object('c', a.volvio, 'app', 'ondi', 'que', 'Volvió ' || a.equipo, 'det', s.name, 'tono', 'ok')
          from ondi_alertas a left join ondi_sites s on s.org_id = a.org_id and s.id = a.site_id where a.org_id = %1$L and a.volvio > %2$L) z$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', e.creado, 'app', 'sincro', 'que', case e.estado when 'error' then 'La Sincronía no pudo con «' || e.tipo || '»' else 'La Sincronía tiene «' || e.tipo || '» esperando' end,
        'det', coalesce(e.resultado ->> 'error', e.resultado ->> 'motivo'), 'tono', 'mal', 'reintentar', json_build_object('tipo', 'buzon', 'id', e.id)))
      from ut_eventos e where e.org_id = %L and e.creado > %L and (e.estado = 'error' or (e.estado = 'tomado' and e.tomado < now() - interval '10 minutes') or (e.estado = 'pendiente' and e.proximo < now() - interval '2 minutes'))$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', z.c, 'app', 'girvo', 'que', 'Girvo · ' || z.flujo || case when z.mal > 0 then ': falló en «' || z.nodo || '»' else '' end,
        'det', z.pasos || ' pasos', 'tono', case when z.mal > 0 then 'mal' else '' end)) from (
        select min(e.creado) c, coalesce(nullif(f.nombre, ''), f.receta, 'flujo') flujo, count(*) pasos, count(*) filter (where e.estado = 'error') mal,
          (array_agg(coalesce(e.nodo, e.paso) order by (e.estado = 'error') desc, e.creado))[1] nodo
        from auto_ejecuciones e left join auto_flujos f on f.id = e.flujo_id where e.org_id = %L and e.creado > %L group by e.corrida, f.nombre, f.receta order by 1 desc limit 60) z$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', t.creado, 'app', 'girvo', 'que', 'Girvo · trabajo con error: ' || t.paso, 'det', left(t.error, 160), 'tono', 'mal',
        'reintentar', json_build_object('tipo', 'girvo', 'id', t.id))) from auto_trabajos t where t.org_id = %L and t.estado = 'error' and t.creado > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', b.created_at, 'app', coalesce(to_jsonb(b) ->> 'app', 'olumi'), 'que', 'Mercado Pago: ' || b.kind, 'det', concat_ws(' · ', b.status, b.amount || ' ' || b.currency),
        'tono', case when b.status in ('approved', 'authorized', 'ok') then 'ok' when b.status in ('rejected', 'cancelled', 'usd_rechazado') or b.status like 'error%%' then 'mal' else '' end))
      from billing_events b where b.org_id = %L and b.created_at > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', e.ultimo, 'app', e.app, 'que', 'Error en la app (' || e.veces || '×)', 'det', left(e.mensaje, 160), 'tono', 'aviso'))
      from app_errores e where e.org_id = %L and e.ultimo > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', d.updated_at, 'app', 'olumi', 'que', case when d.data ->> 'canal' = 'mail' then 'Entró un correo a la bandeja' else 'Entró un WhatsApp a la bandeja' end,
        'det', d.data ->> 'tipo', 'tono', '')) from docs d where d.org_id = %L and d.col = 'entradas' and d.updated_at > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', d.updated_at, 'app', 'olumi', 'que', 'Ticket ' || coalesce(d.data ->> 'numero', '') || coalesce(' · ' || nullif(d.data ->> 'origen', ''), ''),
        'det', left(d.data ->> 'titulo', 120), 'tono', '')) from docs d where d.org_id = %L and d.col = 'tickets' and d.updated_at > %L$q$, o, desde)),
    public.master_leer(format($q$select json_agg(json_build_object('c', l.creado, 'app', 'kliva', 'que', 'Licencia de Kliva ' || l.plan || ' · ' || l.equipos || ' equipos', 'det', l.origen, 'tono', ''))
      from kliva_licencias l where l.org_id = %L and l.creado > %L$q$, o, desde))
  ] loop
    if x is not null and json_typeof(x) = 'array' then L := L || x::jsonb; end if;
  end loop;
  return json_build_object('dias', d,
    'linea', (select coalesce(json_agg(e order by (e ->> 'c')::timestamptz desc), '[]') from (select e from jsonb_array_elements(L) e where e ->> 'c' is not null order by (e ->> 'c')::timestamptz desc limit 300) z),
    'sincro', (select json_build_object('activa', coalesce(s.activa, false), 'actualizado', s.actualizado) from (select 1) u left join ut_sincro s on s.org_id = o),
    'flujos', public.master_leer(format($q$select coalesce(json_agg(json_build_object('id', f.id, 'nombre', coalesce(nullif(f.nombre, ''), f.receta), 'prendido', f.prendido) order by f.nombre), '[]')
      from auto_flujos f where f.org_id = %L and not coalesce(f.archivado, false)$q$, o)),
    'integradores', public.master_leer(format($q$select coalesce(json_agg(json_build_object('sitio', coalesce(s.name, i.site_id), 'visto', i.visto, 'version', i.version)), '[]')
      from ondi_integradores i left join ondi_sites s on s.org_id = i.org_id and s.id = i.site_id where i.org_id = %L and i.estado = 'activo'$q$, o)));
end $$;

-- 5. Rescate: todo con el código de hace menos de 5 minutos y anotado -----------------------------
-- reintentar una nota del buzón ('buzon') o un trabajo de Girvo ('girvo') que quedó con error o trancado
create or replace function public.master_reintentar(tipo text, id bigint) returns boolean language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  perform public.master_ok(true);
  if tipo = 'buzon' then
    update ut_eventos e set estado = 'pendiente', proximo = now(), intentos = 0, tomado = null, hecho = null where e.id = master_reintentar.id and e.estado in ('error', 'tomado', 'pendiente') returning e.org_id into o;
  elsif tipo = 'girvo' then
    execute 'update auto_trabajos set estado = ''pendiente'', intentos = 0, correr_en = now(), error = null, tomado_en = null where id = $1 and estado in (''error'', ''corriendo'', ''pendiente'') returning org_id' into o using id;
  else raise exception 'tipo_desconocido'; end if;
  if o is null then return false; end if;
  perform public.master_anotar('Reintentó ' || case tipo when 'buzon' then 'una nota de la Sincronía' else 'un trabajo de Girvo' end, case tipo when 'buzon' then 'sincro' else 'girvo' end, o, jsonb_build_object('id', id), true);
  return true;
end $$;

-- reintentar de una vez todo lo trancado o con error (7 días) del buzón o de Girvo, de una empresa o de todas
create or replace function public.master_reintentar_todo(tipo text, o uuid default null) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.master_ok(true);
  if tipo = 'buzon' then
    update ut_eventos e set estado = 'pendiente', proximo = now(), intentos = 0, tomado = null, hecho = null
     where (o is null or e.org_id = o) and ((e.estado = 'error' and e.creado > now() - interval '7 days') or (e.estado = 'tomado' and e.tomado < now() - interval '10 minutes'));
  elsif tipo = 'girvo' then
    execute 'update auto_trabajos set estado = ''pendiente'', intentos = 0, correr_en = now(), error = null, tomado_en = null
      where ($1 is null or org_id = $1) and ((estado = ''error'' and creado > now() - interval ''7 days'') or (estado = ''corriendo'' and tomado_en < now() - interval ''10 minutes''))' using o;
  else raise exception 'tipo_desconocido'; end if;
  get diagnostics n = row_count;
  perform public.master_anotar('Reintentó todo lo trancado ' || case tipo when 'buzon' then 'de la Sincronía' else 'de Girvo' end, case tipo when 'buzon' then 'sincro' else 'girvo' end, o, jsonb_build_object('cuantos', n), true);
  return n;
end $$;

-- prender o pausar la Sincronía de una empresa (no toca sus ajustes)
create or replace function public.master_sincro(o uuid, activa boolean) returns boolean language plpgsql security definer set search_path = public as $$
declare antes boolean;
begin
  perform public.master_ok(true);
  if o is null or activa is null or not exists (select 1 from orgs where id = o) then raise exception 'datos_invalidos'; end if;
  select s.activa into antes from ut_sincro s where s.org_id = o;
  insert into ut_sincro (org_id, activa, por, actualizado) values (o, activa, auth.uid(), now())
    on conflict (org_id) do update set activa = excluded.activa, por = excluded.por, actualizado = now();
  perform public.master_anotar(case when activa then 'Prendió la Sincronía' else 'Pausó la Sincronía' end, 'sincro', o, jsonb_build_object('activa', jsonb_build_object('de', coalesce(antes, false), 'a', activa)), true);
  return activa;
end $$;

-- el freno general: la Sincronía de todas las empresas para hasta que se suelte (las notas esperan en el buzón)
create or replace function public.master_freno(si boolean) returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform public.master_ok(true);
  if si is null then raise exception 'datos_invalidos'; end if;
  insert into ut_config (k, v) values ('frenada', to_jsonb(si)) on conflict (k) do update set v = excluded.v;
  perform public.master_anotar(case when si then 'Frenó la Sincronía de todas las empresas' else 'Soltó el freno de la Sincronía' end, 'sincro', null, '{}', true);
  return si;
end $$;

-- quién puede prender la Sincronía: solo Unity Tech (true) o también el dueño de la empresa (false). Es LA LÍNEA de arriba, desde el panel.
create or replace function public.master_sincro_quien(solo_unitytech boolean) returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform public.master_ok(true);
  if solo_unitytech is null then raise exception 'datos_invalidos'; end if;
  insert into ut_config (k, v) values ('sincro_solo_unitytech', to_jsonb(solo_unitytech)) on conflict (k) do update set v = excluded.v;
  perform public.master_anotar(case when solo_unitytech then 'La Sincronía la prende solo Unity Tech' else 'La Sincronía la puede prender el dueño de la empresa' end, 'sincro', null, '{}', true);
  return solo_unitytech;
end $$;

-- pausar o prender un flujo de Girvo de una empresa
create or replace function public.master_girvo(flujo uuid, prender boolean) returns boolean language plpgsql security definer set search_path = public as $$
declare o uuid; nom text;
begin
  perform public.master_ok(true);
  if prender is null then raise exception 'datos_invalidos'; end if;
  execute 'update auto_flujos set prendido = $2, actualizado = now() where id = $1 returning org_id, coalesce(nullif(nombre, ''''), receta)' into o, nom using flujo, prender;
  if o is null then raise exception 'no_existe'; end if;
  perform public.master_anotar(case when prender then 'Prendió un flujo de Girvo' else 'Pausó un flujo de Girvo' end, 'girvo', o, jsonb_build_object('flujo', nom), true);
  return prender;
end $$;

-- antes de lo peligroso de siempre (suspender, cobrar a mano, entrar a ayudar o como soporte): exige el código reciente y lo anota.
-- El panel la llama primero y, solo si pasa, hace la acción con la función de siempre.
create or replace function public.master_peligro(accion text, app text default null, o uuid default null, detalle jsonb default '{}') returns bigint
language plpgsql security definer set search_path = public as $$
begin
  perform public.master_ok(true);
  return public.master_anotar(accion, app, o, detalle, true);
end $$;

-- 6. La Sincronía mientras no exista el cobro: si LA LÍNEA está en true, prenderla en una empresa que la tenía apagada lo hace solo Unity Tech.
--    (Es ut_sincro_guardar de sincro-1912.sql con ese control adelante; lo demás, igual.)
create or replace function public.ut_sincro_guardar(o uuid, activa boolean, receta text default null, ajustes jsonb default null) returns json
language plpgsql security definer set search_path = public as $$
declare limpio jsonb := '{}';
begin
  if public.ut_rol(o) is distinct from 'owner' and public.ut_rol(o) is distinct from 'admin' then raise exception 'sin_permiso'; end if;
  if coalesce(ut_sincro_guardar.activa, false) and not coalesce(public.is_platform_admin(), false)
     and coalesce((select v = 'true'::jsonb from ut_config where k = 'sincro_solo_unitytech'), false)
     and not coalesce((select s.activa from ut_sincro s where s.org_id = o), false) then raise exception 'la_prende_unitytech'; end if;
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
-- y Ajustes de Ondi lo sabe: «la_prende» = 'unitytech' cuando el dueño todavía no la puede prender
create or replace function public.ut_sincro_ver(o uuid) returns json language plpgsql stable security definer set search_path = public as $$
declare activa boolean := coalesce((select s.activa from ut_sincro s where s.org_id = o), false);
  solo boolean := coalesce((select v = 'true'::jsonb from ut_config where k = 'sincro_solo_unitytech'), false) and not coalesce(public.is_platform_admin(), false);
begin
  if not public.ut_staff(o) then raise exception 'sin_permiso'; end if;
  return json_build_object(
    'activa', activa,
    'frenada', coalesce((select v = 'true'::jsonb from ut_config where k = 'frenada'), false),
    'puede', public.ut_rol(o) in ('owner', 'admin') and (activa or not solo),
    'la_prende', case when solo and not activa then 'unitytech' end,
    'recetas', json_build_object('ondi.caido>olumi.ticket', public.ut_receta(o, 'ondi.caido>olumi.ticket')),
    'historial', coalesce((select json_agg(x order by x.creado desc) from (
        select id, tipo, lugar, datos->>'equipo' equipo, creado, hecho, estado, resultado from ut_eventos
        where org_id = o and estado in ('hecho', 'ignorado', 'error') order by creado desc limit 15) x), '[]'));
end $$;

-- 7. Kliva: cuándo pidió su licencia por última vez (lo anota la función kliva-licencia; sin esta columna no anota y sigue andando)
do $$ begin
  if to_regclass('public.kliva_licencias') is not null then alter table public.kliva_licencias add column if not exists visto timestamptz; end if;
end $$;

-- Permisos ----------------------------------------------------------------------------------------
-- Lo de adentro: nadie de afuera (ni el visitante ni quien entró). master_entrada_datos, solo la función del aviso (clave de servicio).
revoke all on function public.admin_registro_intocable() from public, anon, authenticated;
revoke all on function public.master_quien() from public, anon, authenticated;
revoke all on function public.master_anotar(text, text, uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.master_entrada_anotar() from public, anon, authenticated;
revoke all on function public.master_entrada_datos(uuid) from public, anon, authenticated;
revoke all on function public.master_codigo_reciente() from public, anon, authenticated;
revoke all on function public.master_ok(boolean) from public, anon, authenticated;
revoke all on function public.master_leer(text) from public, anon, authenticated;
grant execute on function public.master_entrada_datos(uuid) to service_role;
-- Lo que llama el panel (adentro se fija que sea administrador, con doble verificación y, si es peligroso, el código reciente): solo quien entró.
revoke all on function public.admin_anotar(text, text, uuid, jsonb) from public, anon;
revoke all on function public.admin_registro_ver(int, uuid) from public, anon;
revoke all on function public.master_entrada() from public, anon;
revoke all on function public.master_flujo() from public, anon;
revoke all on function public.master_empresa(uuid, int) from public, anon;
revoke all on function public.master_reintentar(text, bigint) from public, anon;
revoke all on function public.master_reintentar_todo(text, uuid) from public, anon;
revoke all on function public.master_sincro(uuid, boolean) from public, anon;
revoke all on function public.master_freno(boolean) from public, anon;
revoke all on function public.master_sincro_quien(boolean) from public, anon;
revoke all on function public.master_girvo(uuid, boolean) from public, anon;
revoke all on function public.master_peligro(text, text, uuid, jsonb) from public, anon;
revoke all on function public.ut_sincro_guardar(uuid, boolean, text, jsonb) from public, anon;
revoke all on function public.ut_sincro_ver(uuid) from public, anon;
grant execute on function public.admin_anotar(text, text, uuid, jsonb), public.admin_registro_ver(int, uuid), public.master_entrada(), public.master_flujo(),
  public.master_empresa(uuid, int), public.master_reintentar(text, bigint), public.master_reintentar_todo(text, uuid), public.master_sincro(uuid, boolean),
  public.master_freno(boolean), public.master_sincro_quien(boolean), public.master_girvo(uuid, boolean), public.master_peligro(text, text, uuid, jsonb),
  public.ut_sincro_guardar(uuid, boolean, text, jsonb), public.ut_sincro_ver(uuid) to authenticated;
notify pgrst, 'reload schema';
