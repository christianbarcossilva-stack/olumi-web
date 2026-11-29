-- Olumi · 28/11/2026 · la app avisa cuando a un cliente le falla algo (Christian 28/11 22:09 «hacé todas»; propuesta del 27/11)
-- Se guarda solo el error (sin datos del cliente): qué falló, en qué pantalla, en qué versión y en qué navegador. La app limpia el texto antes
-- de mandarlo (sin correos, teléfonos ni números largos). Lo ve solo el equipo de Unity Tech, en el Panel Unity Tech.
create table if not exists public.app_errores (
  id bigint generated always as identity primary key,
  org_id uuid references public.orgs(id) on delete cascade,
  app text not null default 'olumi',
  version text,
  vista text,
  mensaje text not null,
  donde text,
  navegador text,
  veces int not null default 1,
  primero timestamptz not null default now(),
  ultimo timestamptz not null default now()
);
create index if not exists app_errores_ultimo on public.app_errores (ultimo desc);
create index if not exists app_errores_org on public.app_errores (org_id, mensaje);
alter table public.app_errores enable row level security;
-- sin políticas: nadie la lee ni la escribe directo; solo por las dos funciones de abajo
revoke all on public.app_errores from anon, authenticated;

-- la app manda un error: si el mismo ya llegó de esa empresa en las últimas 24 h, se suma a la cuenta; tope de 60 por empresa y por hora
create or replace function public.reportar_error(o uuid, m text, d text default null, v text default null, ver text default null, nav text default null, ap text default 'olumi')
returns void language plpgsql security definer set search_path = public as $$
declare ya bigint;
begin
  if o is null or not public.is_member(o) then return; end if;
  m := left(coalesce(m,''),300); if m = '' then return; end if;
  if (select count(*) from app_errores where org_id = o and ultimo > now() - interval '1 hour') >= 60 then return; end if;
  select id into ya from app_errores where org_id = o and mensaje = m and coalesce(vista,'') = coalesce(left(v,40),'') and ultimo > now() - interval '24 hours' order by ultimo desc limit 1;
  if ya is not null then
    update app_errores set veces = veces + 1, ultimo = now(), version = coalesce(left(ver,20),version), navegador = coalesce(left(nav,60),navegador) where id = ya;
  else
    insert into app_errores (org_id, app, version, vista, mensaje, donde, navegador) values (o, left(coalesce(ap,'olumi'),20), left(ver,20), left(v,40), m, left(d,300), left(nav,60));
  end if;
end $$;
revoke all on function public.reportar_error(uuid,text,text,text,text,text,text) from public, anon;
grant execute on function public.reportar_error(uuid,text,text,text,text,text,text) to authenticated;

-- el Panel Unity Tech los lee (solo el equipo de Unity Tech)
create or replace function public.admin_errores(dias int default 7)
returns table (id bigint, empresa text, app text, version text, vista text, mensaje text, donde text, navegador text, veces int, primero timestamptz, ultimo timestamptz)
language sql security definer set search_path = public stable as $$
  select e.id, o.name, e.app, e.version, e.vista, e.mensaje, e.donde, e.navegador, e.veces, e.primero, e.ultimo
  from app_errores e left join orgs o on o.id = e.org_id
  where public.is_platform_admin() and e.ultimo > now() - make_interval(days => least(greatest(dias,1),90))
  order by e.ultimo desc limit 300
$$;
revoke all on function public.admin_errores(int) from public, anon;
grant execute on function public.admin_errores(int) to authenticated;
