-- =====================================================================
-- Olumi 1.69 · Gestión: costos, cotizaciones por dentro, precios del proveedor y socios. SIN APLICAR (espera el «sí» de Christian). Se puede correr más de una vez.
--
-- Por qué una tabla aparte: en «docs» cualquiera del equipo puede leer casi todo (salvo sueldos). Lo que cuesta un trabajo y lo que retira un socio no pueden ir ahí:
-- esconderlo en la pantalla no alcanza. No toca ninguna tabla, función ni regla que ya exista.
--
-- Quién puede (lo decide la base, no la pantalla):
--   · Dueño: todo.                · Administrador: costos y cotizaciones; socios solo si el dueño lo habilita.
--   · El resto del equipo: nada, salvo que el dueño lo habilite persona por persona. Clientes y tercerizados: nunca.
-- Para volver atrás: drop table public.gestion_docs, public.gestion_permisos; drop function public.gestion_puede(uuid, text);
-- Prueba: node servidor/pruebas/gestion/permisos.mjs
-- =====================================================================
create table if not exists public.gestion_permisos (
  org_id uuid not null references public.orgs(id) on delete cascade, user_id uuid not null,
  costos boolean not null default false, socios boolean not null default false, primary key (org_id, user_id));

create table if not exists public.gestion_docs (
  org_id uuid not null references public.orgs(id) on delete cascade,
  col text not null check (col in ('param', 'costeos', 'provcat', 'socios', 'socmov')), id text not null check (length(id) between 1 and 80),
  data jsonb not null check (pg_column_size(data) < 400000), updated_at timestamptz not null default now(), updated_by uuid default auth.uid(), primary key (org_id, col, id));

create or replace function public.gestion_puede(o uuid, c text) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.members m left join public.gestion_permisos p on p.org_id = m.org_id and p.user_id = m.user_id
    where m.org_id = o and m.user_id = auth.uid() and (m.role = 'owner'
      or (m.role in ('admin', 'encargado', 'ventas', 'administracion') and case when c in ('socios', 'socmov') then coalesce(p.socios, false) when c = 'permisos' then false
        else m.role = 'admin' or coalesce(p.costos, false) end)))
$$;
revoke all on function public.gestion_puede(uuid, text) from public, anon;
grant execute on function public.gestion_puede(uuid, text) to authenticated, service_role;

alter table public.gestion_docs enable row level security;
alter table public.gestion_permisos enable row level security;
drop policy if exists gestion_docs_todo on public.gestion_docs;
create policy gestion_docs_todo on public.gestion_docs for all to authenticated using (public.gestion_puede(org_id, col)) with check (public.gestion_puede(org_id, col));
drop policy if exists gestion_permisos_lee on public.gestion_permisos;
create policy gestion_permisos_lee on public.gestion_permisos for select to authenticated using (user_id = auth.uid() or public.gestion_puede(org_id, 'permisos'));
drop policy if exists gestion_permisos_cambia on public.gestion_permisos;
create policy gestion_permisos_cambia on public.gestion_permisos for all to authenticated using (public.gestion_puede(org_id, 'permisos')) with check (public.gestion_puede(org_id, 'permisos'));
-- quien tiene la doble verificación entra solo con la sesión verificada (si la base ya tiene mfa_ok, de seguridad-1.66.sql)
do $$ declare t text; begin
  if to_regprocedure('public.mfa_ok()') is not null then foreach t in array array['gestion_docs', 'gestion_permisos'] loop
    execute format('drop policy if exists mfa on public.%I', t);
    execute format('create policy mfa on public.%I as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok())', t); end loop; end if; end $$;

revoke all on public.gestion_docs, public.gestion_permisos from public, anon, authenticated;
grant select, insert, update, delete on public.gestion_docs, public.gestion_permisos to authenticated;
grant all on public.gestion_docs, public.gestion_permisos to service_role;
notify pgrst, 'reload schema';
