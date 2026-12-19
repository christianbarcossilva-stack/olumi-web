-- Panel de administración de Unity Tech (unitytech.uy/admin/) · 19/12/2026 · SIN APLICAR.
-- NO SE APLICA sin el «sí» de Christian (cambia la base). El panel anda sin esto: donde haga falta dice «Falta activar».
-- Probado en un Postgres 16 vacío con servidor/pruebas/admin/probar-sql.sh (crea lo mínimo de la base de verdad, aplica dos veces y prueba).
--
-- Qué suma (no cambia nada de lo que ya existe):
--   1. admin_registro + admin_anotar + admin_registro_ver: quién hizo qué desde el panel (cambiar plan, suspender, entrar a ayudar…).
--   2. admin_empresas(): una sola lista con lo que cada empresa tiene en Olumi, Ondi y Kliva, sus usuarios y su último ingreso.
--   3. admin_cobros(dias): los cobros de todas las empresas juntos (hoy el panel los pide empresa por empresa con admin_billing).
--   4. admin_cobro_ajustes() y admin_set_gracia(dias): ver y cambiar desde el panel los días de gracia antes de suspender.
--      Y deja la gracia en 21 días: Christian pidió (26/11) MÁS de 20 días antes de suspender, como Netflix; cobro-2.0.sql la había dejado en 14.
--      Solo si cobro-2.0.sql ya está aplicado (si no, cobro_ajustes no existe y esta parte no hace nada).
-- Todo pide is_platform_admin(), como las admin_* de siempre. Nada lo puede llamar un visitante.
-- Después de aplicarlo, la huella de permisos de la base cambia (servidor/propio/base/permisos.huella), igual que pasó con Girvo:
-- estas funciones ponen sus propios permisos (abajo de cada una).
-- Para aplicar (cuando Christian diga), en el servidor nuevo:
--   docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < admin-1912.sql
-- Se puede aplicar las veces que haga falta.

-- 1. Registro de acciones del panel ---------------------------------------------------------------
create table if not exists public.admin_registro (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  user_id uuid,
  email text,
  accion text not null,
  app text,
  org_id uuid,
  empresa text,
  detalle jsonb not null default '{}'
);
create index if not exists admin_registro_creado on public.admin_registro (creado desc);
create index if not exists admin_registro_org on public.admin_registro (org_id, creado desc);
alter table public.admin_registro enable row level security;
-- sin políticas: nadie la lee ni la escribe directo, solo por las funciones de abajo. Nadie la puede cambiar ni borrar.
revoke all on table public.admin_registro from public, anon, authenticated;

-- anota una acción. La empresa (nombre) y el correo los pone la base, no el navegador.
create or replace function public.admin_anotar(accion text, app text default null, o uuid default null, detalle jsonb default '{}')
returns bigint language plpgsql security definer set search_path = public as $$
declare i bigint; mail text; nom text;
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  accion := left(trim(coalesce(accion, '')), 80);
  if accion = '' then raise exception 'falta_accion'; end if;
  if app is not null and app not in ('olumi', 'ondi', 'kliva', 'girvo', 'panel') then raise exception 'app_desconocida'; end if;
  if detalle is null or jsonb_typeof(detalle) <> 'object' then detalle := '{}'; end if;
  if length(detalle::text) > 4000 then detalle := jsonb_build_object('recortado', true); end if;
  if (select count(*) from admin_registro r where r.user_id = auth.uid() and r.creado > now() - interval '1 hour') >= 600 then
    raise exception 'demasiados_intentos';
  end if;
  select u.email into mail from auth.users u where u.id = auth.uid();
  if o is not null then select g.name into nom from orgs g where g.id = o; end if;
  insert into admin_registro (user_id, email, accion, app, org_id, empresa, detalle)
    values (auth.uid(), mail, accion, app, o, nom, detalle) returning id into i;
  return i;
end $$;

-- lo que se hizo en los últimos días (de una empresa o de todas), lo más nuevo primero
create or replace function public.admin_registro_ver(dias int default 30, o uuid default null)
returns table (id bigint, creado timestamptz, email text, accion text, app text, org_id uuid, empresa text, detalle jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return query select r.id, r.creado, r.email, r.accion, r.app, r.org_id, coalesce(g.name, r.empresa), r.detalle
    from admin_registro r left join orgs g on g.id = r.org_id
    where r.creado > now() - make_interval(days => least(greatest(coalesce(dias, 30), 1), 365))
      and (o is null or r.org_id = o)
    order by r.creado desc limit 500;
end $$;

-- 2. Una sola lista de empresas, con lo que tiene en cada app -------------------------------------
-- Olumi: «usa» = tiene algo guardado en Olumi (docs), o un plan, una prueba o es fundador.
-- Ondi: si está en ondi_empresas. Kliva: sus licencias vigentes. Las tablas que no existan se saltean (la base puede no tener Kliva o Ondi).
create or replace function public.admin_empresas()
returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  execute format($q$select coalesce(json_agg(x order by x.nombre), '[]') from (
      select g.id, g.name nombre, g.created_at creado,
        json_build_object('usa', %s or coalesce(g.founder, false) or coalesce(g.plan, 'gratis') <> 'gratis' or g.trial_ends is not null,
          'plan', g.plan, 'pago_hasta', g.paid_until, 'prueba_hasta', g.trial_ends, 'fundador', g.founder) olumi,
        %s ondi, %s kliva,
        (select count(*) from members m where m.org_id = g.id and m.role not in ('cliente', 'pendiente')) usuarios,
        (select max(u.last_sign_in_at) from members m join auth.users u on u.id = m.user_id where m.org_id = g.id) ultimo_ingreso,
        (select coalesce(m.email, u.email) from members m left join auth.users u on u.id = m.user_id where m.org_id = g.id and m.role = 'owner' limit 1) duenio
      from orgs g) x$q$,
    case when to_regclass('public.docs') is not null then 'exists (select 1 from public.docs d where d.org_id = g.id)' else 'false' end,
    case when to_regclass('public.ondi_empresas') is not null
      then '(select json_build_object(''plan'', e.plan, ''activo'', e.activo, ''notas'', e.notas, ''desde'', e.created_at) from public.ondi_empresas e where e.org_id = g.id)'
      else 'null::json' end,
    case when to_regclass('public.kliva_licencias') is not null
      then '(select case when count(*) > 0 then json_build_object(''licencias'', count(*), ''equipos'', sum(l.equipos), ''hasta'', max(l.hasta), ''plan'', (array_agg(l.plan order by l.creado desc))[1]) end from public.kliva_licencias l where l.org_id = g.id and l.estado = ''activa'')'
      else 'null::json' end) into r;
  return r;
end $$;

-- 3. Los cobros de todas las empresas juntos ------------------------------------------------------
-- billing_events (Olumi) suma la columna «app» con cobro-2.0.sql: si todavía no la tiene, todo cuenta como Olumi.
create or replace function public.admin_cobros(dias int default 90)
returns json language plpgsql stable security definer set search_path = public as $$
declare r json; con_app boolean;
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if to_regclass('public.billing_events') is null then return '[]'; end if;
  con_app := exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'billing_events' and column_name = 'app');
  execute format($q$select coalesce(json_agg(x order by x.creado desc), '[]') from (
      select b.id, b.org_id, g.name empresa, %s app, b.kind tipo, b.status estado, b.amount monto, b.currency moneda, b.created_at creado
      from public.billing_events b left join orgs g on g.id = b.org_id
      where b.created_at > now() - make_interval(days => %s) order by b.created_at desc limit 500) x$q$,
    case when con_app then 'b.app' else '''olumi''::text' end, least(greatest(coalesce(dias, 90), 1), 730)) into r;
  return r;
end $$;

-- 4. Días de gracia antes de suspender (cobro_ajustes, de cobro-2.0.sql) -----------------------
-- Lo pedido: más de 20 días. Se sube a 21 solo si estaba por debajo (no pisa un número que Christian haya puesto más alto).
do $g$ begin
  if to_regclass('public.cobro_ajustes') is not null then
    update public.cobro_ajustes set valor = '21' where clave = 'gracia_dias' and (valor #>> '{}')::int < 21;
  end if;
end $g$;

create or replace function public.admin_cobro_ajustes()
returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if to_regclass('public.cobro_ajustes') is null then return null; end if;
  execute 'select json_object_agg(clave, valor) from public.cobro_ajustes' into r;
  return r;
end $$;

create or replace function public.admin_set_gracia(dias int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if dias is null or dias < 1 or dias > 120 then raise exception 'dias_fuera_de_rango'; end if;
  if to_regclass('public.cobro_ajustes') is null then raise exception 'falta_cobro_2'; end if;
  execute 'insert into public.cobro_ajustes (clave, valor, nota) values (''gracia_dias'', to_jsonb($1), ''Días después de la fecha pagada hasta pasar a «solo para mirar»'')
           on conflict (clave) do update set valor = excluded.valor' using dias;
  insert into admin_registro (user_id, email, accion, app, detalle)
    select auth.uid(), u.email, 'Cambió los días de gracia antes de suspender', 'panel', jsonb_build_object('dias', dias) from auth.users u where u.id = auth.uid();
end $$;

-- Permisos: solo quien entró (adentro se fija que sea administrador de Unity Tech). Nunca el visitante.
revoke all on function public.admin_anotar(text, text, uuid, jsonb) from public, anon;
revoke all on function public.admin_registro_ver(int, uuid) from public, anon;
revoke all on function public.admin_empresas() from public, anon;
revoke all on function public.admin_cobros(int) from public, anon;
revoke all on function public.admin_cobro_ajustes() from public, anon;
revoke all on function public.admin_set_gracia(int) from public, anon;
grant execute on function public.admin_anotar(text, text, uuid, jsonb) to authenticated;
grant execute on function public.admin_registro_ver(int, uuid) to authenticated;
grant execute on function public.admin_empresas() to authenticated;
grant execute on function public.admin_cobros(int) to authenticated;
grant execute on function public.admin_cobro_ajustes() to authenticated;
grant execute on function public.admin_set_gracia(int) to authenticated;
notify pgrst, 'reload schema';
