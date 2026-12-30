-- =====================================================================
-- Olumi 1.69 · Gestión: costos, cotizaciones por dentro, precios del proveedor y socios. SIN APLICAR (espera el «sí» de Christian). Se puede correr más de una vez.
--
-- Por qué una tabla aparte: en «docs» cualquiera del equipo puede leer casi todo (salvo sueldos). Lo que cuesta un trabajo y lo que retira un socio no pueden ir ahí:
-- esconderlo en la pantalla no alcanza. No toca ninguna tabla, función ni regla que ya exista.
--
-- Quién puede (lo decide la base, no la pantalla):
--   · Gestión (costos, ganancia, mercado, reglas): el dueño, y quien él habilite («costos»). Los socios van aparte («socios»).
--   · Cotizar: dueño, administrador y ventas (el dueño lo puede sacar o dar). Leen «venta», que son precios ya hechos, y solo SUS cotizaciones. Nunca un costo.
--   · Reglas: cada uno lee las de su rol y las de todos, y marca que las leyó. Clientes: nada.
-- Para volver atrás: drop table public.gestion_docs, public.gestion_permisos; drop function public.gestion_puede(uuid, text), public.gestion_doc(uuid, text, text, jsonb, boolean);
-- Prueba: node servidor/pruebas/gestion/permisos.mjs
-- =====================================================================
create table if not exists public.gestion_permisos (
  org_id uuid not null references public.orgs(id) on delete cascade, user_id uuid not null,
  cotizar boolean, costos boolean not null default false, socios boolean not null default false, primary key (org_id, user_id));

create table if not exists public.gestion_docs (
  org_id uuid not null references public.orgs(id) on delete cascade,
  col text not null check (col in ('param', 'costeos', 'provcat', 'mercado', 'venta', 'cotiz', 'reglas', 'leido', 'socios', 'socmov')), id text not null check (length(id) between 1 and 80),
  data jsonb not null check (pg_column_size(data) < 400000), updated_at timestamptz not null default now(), updated_by uuid default auth.uid(), primary key (org_id, col, id));

-- c: 'cotizar', 'costos', 'socios' o 'permisos' (repartir permisos es solo del dueño)
create or replace function public.gestion_puede(o uuid, c text) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.members m left join public.gestion_permisos p on p.org_id = m.org_id and p.user_id = m.user_id
    where m.org_id = o and m.user_id = auth.uid() and (m.role = 'owner' or (m.role in ('admin', 'encargado', 'ventas', 'administracion') and case c
      when 'costos' then coalesce(p.costos, false) when 'socios' then coalesce(p.socios, false) when 'cotizar' then coalesce(p.costos, false) or coalesce(p.cotizar, m.role in ('admin', 'ventas')) else false end)))
$$;
-- cada documento, según de qué es
create or replace function public.gestion_doc(o uuid, c text, i text, d jsonb, escribe boolean) returns boolean
language sql security definer stable set search_path = '' as $$
  select case
    when c in ('param', 'costeos', 'provcat', 'mercado') then public.gestion_puede(o, 'costos')
    when c in ('socios', 'socmov') then public.gestion_puede(o, 'socios')
    when c = 'venta' then public.gestion_puede(o, case when escribe then 'costos' else 'cotizar' end)
    when c = 'cotiz' then public.gestion_puede(o, 'costos') or (public.gestion_puede(o, 'cotizar') and d ->> 'vendedor' = auth.uid()::text)
    when c = 'reglas' then case when i = 'socios' then public.gestion_puede(o, 'socios') else public.gestion_puede(o, 'costos')
      or (not escribe and exists (select 1 from public.members m where m.org_id = o and m.user_id = auth.uid() and m.role not in ('cliente', 'pendiente') and i in ('todos', m.role))) end
    when c = 'leido' then (not escribe and public.gestion_puede(o, 'costos')) or (i = auth.uid()::text and exists (select 1 from public.members m where m.org_id = o and m.user_id = auth.uid() and m.role not in ('cliente', 'pendiente')))
    else false end
$$;
revoke all on function public.gestion_puede(uuid, text), public.gestion_doc(uuid, text, text, jsonb, boolean) from public, anon;
grant execute on function public.gestion_puede(uuid, text), public.gestion_doc(uuid, text, text, jsonb, boolean) to authenticated, service_role;

alter table public.gestion_docs enable row level security;
alter table public.gestion_permisos enable row level security;
drop policy if exists gestion_docs_lee on public.gestion_docs;
create policy gestion_docs_lee on public.gestion_docs for select to authenticated using (public.gestion_doc(org_id, col, id, data, false));
drop policy if exists gestion_docs_crea on public.gestion_docs;
create policy gestion_docs_crea on public.gestion_docs for insert to authenticated with check (public.gestion_doc(org_id, col, id, data, true));
drop policy if exists gestion_docs_cambia on public.gestion_docs;
create policy gestion_docs_cambia on public.gestion_docs for update to authenticated using (public.gestion_doc(org_id, col, id, data, true)) with check (public.gestion_doc(org_id, col, id, data, true));
drop policy if exists gestion_docs_borra on public.gestion_docs;
create policy gestion_docs_borra on public.gestion_docs for delete to authenticated using (public.gestion_doc(org_id, col, id, data, true));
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
