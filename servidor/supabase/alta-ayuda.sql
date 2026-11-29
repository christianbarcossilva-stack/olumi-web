-- Olumi 1.54a · 29/11/2026 · datos para facturar y «Escribirle a Unity Tech» (Christian 29/11, por voz)
-- 1) Cada empresa guarda sus datos de factura (los carga antes del primer pago con tarjeta). Los ve el equipo de Unity Tech.
-- 2) El botón de ayuda manda un mensaje a Unity Tech, con la empresa, quién escribe y la pantalla. Lo ve solo el equipo de Unity Tech.
-- No cambia nada de lo que ya existe: suma una columna, una tabla y cinco funciones.

alter table public.orgs add column if not exists facturacion jsonb;

create or replace function public.set_facturacion(o uuid, f jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from members where org_id = o and user_id = auth.uid() and role in ('owner','admin')) then
    raise exception 'solo_duenio';
  end if;
  update orgs set facturacion = (
    select jsonb_object_agg(k, left(f->>k, 200)) from unnest(array['razon','rut','direccion','depto','email','contacto','tel','en','por']) k where f ? k
  ) where id = o;
end $$;
revoke all on function public.set_facturacion(uuid,jsonb) from public, anon;
grant execute on function public.set_facturacion(uuid,jsonb) to authenticated;

create or replace function public.admin_facturacion()
returns table (org_id uuid, empresa text, facturacion jsonb)
language sql security definer set search_path = public stable as $$
  select id, name, facturacion from orgs where public.is_platform_admin() and facturacion is not null order by name
$$;
revoke all on function public.admin_facturacion() from public, anon;
grant execute on function public.admin_facturacion() to authenticated;

create table if not exists public.mensajes_unitytech (
  id bigint generated always as identity primary key,
  org_id uuid references public.orgs(id) on delete cascade,
  user_id uuid,
  nombre text,
  email text,
  mensaje text not null,
  vista text,
  app text,
  version text,
  creado timestamptz not null default now(),
  leido boolean not null default false
);
create index if not exists mensajes_unitytech_creado on public.mensajes_unitytech (creado desc);
alter table public.mensajes_unitytech enable row level security;
-- sin políticas: solo por las funciones de abajo
revoke all on public.mensajes_unitytech from anon, authenticated;

create or replace function public.mensaje_unitytech(o uuid, m text, v text default null, ver text default null, ap text default 'olumi')
returns void language plpgsql security definer set search_path = public as $$
declare mb record;
begin
  select display_name, email into mb from members where org_id = o and user_id = auth.uid();
  if not found then raise exception 'no_miembro'; end if;
  m := left(trim(coalesce(m,'')), 2000); if length(m) < 2 then return; end if;
  if (select count(*) from mensajes_unitytech where user_id = auth.uid() and creado > now() - interval '1 hour') >= 10 then raise exception 'demasiados_intentos'; end if;
  insert into mensajes_unitytech (org_id, user_id, nombre, email, mensaje, vista, app, version)
  values (o, auth.uid(), mb.display_name, mb.email, m, left(v,40), left(ap,20), left(ver,20));
end $$;
revoke all on function public.mensaje_unitytech(uuid,text,text,text,text) from public, anon;
grant execute on function public.mensaje_unitytech(uuid,text,text,text,text) to authenticated;

create or replace function public.admin_mensajes(dias int default 30)
returns table (id bigint, empresa text, nombre text, email text, mensaje text, vista text, app text, version text, creado timestamptz, leido boolean)
language sql security definer set search_path = public stable as $$
  select x.id, o.name, x.nombre, x.email, x.mensaje, x.vista, x.app, x.version, x.creado, x.leido
  from mensajes_unitytech x left join orgs o on o.id = x.org_id
  where public.is_platform_admin() and x.creado > now() - make_interval(days => least(greatest(dias,1),365))
  order by x.leido, x.creado desc limit 300
$$;
revoke all on function public.admin_mensajes(int) from public, anon;
grant execute on function public.admin_mensajes(int) to authenticated;

create or replace function public.admin_mensaje_leido(i bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'solo_unitytech'; end if;
  update mensajes_unitytech set leido = true where id = i;
end $$;
revoke all on function public.admin_mensaje_leido(bigint) from public, anon;
grant execute on function public.admin_mensaje_leido(bigint) to authenticated;
