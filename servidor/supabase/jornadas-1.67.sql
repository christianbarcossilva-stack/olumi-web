-- Olumi 1.67 · Jornada del técnico (PROPUESTA, SIN APLICAR: espera el sí de Christian)
-- Correr una sola vez en la base (SQL Editor → Run). Se puede volver a correr: borra y crea las mismas reglas.
--
-- Qué agrega la app (beta 1.67), todo en la tabla docs:
--   · col 'jornadas': un documento por técnico y día, id «<uid>_AAAA-MM-DD»,
--     data {tec, fecha, inicio, fin, geoIni, veh:{hecha, fallas, nota, fotos}, cambios:[{campo, antes, despues, por, at, motivo}], origen}.
--
-- Qué cambia con esto:
--   1) Cada técnico (y cada subcontratista) lee, crea y cambia SOLO su jornada. Hoy cualquiera del equipo podría leer o
--      escribir la de otro (la regla general deja escribir cualquier colección).
--   2) Dueño, administradores, encargado y Administración leen y corrigen la de todos. Borrar, solo ellos.
--   3) El portal del cliente no ve jornadas (ya no las veía: client_can_read no las nombra; esto lo deja explícito).
--   4) Lo que se corrige queda anotado: la lista «cambios» solo se puede alargar (no se borra ni se reescribe lo de antes),
--      y cambiar una hora que ya estaba exige anotar el cambio a nombre de quien lo hace.
--   5) El id tiene que ser «tec_fecha» (así no hay dos jornadas del mismo técnico el mismo día).
-- Lo que se aprobó antes (1.38 personal, 1.61 tercerizadas) no se toca. No usa is_sub (por si 1.61 no está aplicada).

create or replace function public.jornada_ok(o uuid, i text, d jsonb) returns boolean
language sql security definer stable set search_path = public as $$
  select i = coalesce(d->>'tec', '') || '_' || coalesce(d->>'fecha', '')
     and coalesce(d->>'fecha', '') ~ '^\d{4}-\d{2}-\d{2}$'
     and (d->>'tec' = auth.uid()::text or public.is_lead(o) or public.is_rrhh(o))
$$;
create or replace function public.jornada_propia_sub(o uuid, i text, d jsonb) returns boolean
language sql security definer stable set search_path = public as $$
  select d->>'tec' = auth.uid()::text and i = auth.uid()::text || '_' || coalesce(d->>'fecha', '')
     and exists (select 1 from members where org_id = o and user_id = auth.uid() and role = 'subcontratista')
$$;

-- 1) restricciones que se suman a las reglas de siempre
drop policy if exists docs_jornadas_read on public.docs;
create policy docs_jornadas_read on public.docs as restrictive for select
  using (col <> 'jornadas' or data->>'tec' = auth.uid()::text or public.is_lead(org_id) or public.is_rrhh(org_id));
drop policy if exists docs_jornadas_ins on public.docs;
create policy docs_jornadas_ins on public.docs as restrictive for insert
  with check (col <> 'jornadas' or public.jornada_ok(org_id, id, data));
drop policy if exists docs_jornadas_upd on public.docs;
create policy docs_jornadas_upd on public.docs as restrictive for update
  using (col <> 'jornadas' or data->>'tec' = auth.uid()::text or public.is_lead(org_id) or public.is_rrhh(org_id))
  with check (col <> 'jornadas' or public.jornada_ok(org_id, id, data));
drop policy if exists docs_jornadas_del on public.docs;
create policy docs_jornadas_del on public.docs as restrictive for delete
  using (col <> 'jornadas' or public.is_lead(org_id) or public.is_rrhh(org_id));

-- 2) el subcontratista: su propia jornada (la regla general no le deja escribir colecciones nuevas)
drop policy if exists docs_sub_jornada_read on public.docs;
create policy docs_sub_jornada_read on public.docs for select using (col = 'jornadas' and public.jornada_propia_sub(org_id, id, data));
drop policy if exists docs_sub_jornada_ins on public.docs;
create policy docs_sub_jornada_ins on public.docs for insert with check (col = 'jornadas' and public.jornada_propia_sub(org_id, id, data));
drop policy if exists docs_sub_jornada_upd on public.docs;
create policy docs_sub_jornada_upd on public.docs for update
  using (col = 'jornadas' and public.jornada_propia_sub(org_id, id, data))
  with check (col = 'jornadas' and public.jornada_propia_sub(org_id, id, data));

-- 3) lo corregido queda anotado (solo desde la app: el servidor y Girvo no pasan por acá)
create or replace function public.jornada_cambios() returns trigger
language plpgsql security definer set search_path = public as $$
declare viejo jsonb := coalesce(old.data->'cambios', '[]'::jsonb); nuevo jsonb := coalesce(new.data->'cambios', '[]'::jsonb); n int; k text; quien text := auth.uid()::text;
begin
  if quien is null then return new; end if;
  n := jsonb_array_length(viejo);
  if jsonb_typeof(nuevo) <> 'array' or jsonb_array_length(nuevo) < n
     or (n > 0 and (select jsonb_agg(e order by o) from jsonb_array_elements(nuevo) with ordinality t(e, o) where o <= n) <> viejo) then
    raise exception 'jornada: los cambios anotados no se pueden borrar ni reescribir';
  end if;
  foreach k in array array['inicio', 'fin'] loop
    if (old.data->>k) is not null and (new.data->>k) is distinct from (old.data->>k)
       and not exists (select 1 from jsonb_array_elements(nuevo) with ordinality t(e, o)
                       where o > n and e->>'campo' = k and e->>'por' = quien and coalesce(trim(e->>'motivo'), '') <> '') then
      raise exception 'jornada: para cambiar «%» hay que anotar el motivo', k;
    end if;
  end loop;
  if exists (select 1 from jsonb_array_elements(nuevo) with ordinality t(e, o) where o > n and e->>'por' is distinct from quien) then
    raise exception 'jornada: cada cambio va a nombre de quien lo hace';
  end if;
  return new;
end $$;
drop trigger if exists jornada_cambios on public.docs;
create trigger jornada_cambios before update on public.docs
  for each row when (new.col = 'jornadas') execute function public.jornada_cambios();

revoke execute on function public.jornada_ok(uuid, text, jsonb) from public, anon;
revoke execute on function public.jornada_propia_sub(uuid, text, jsonb) from public, anon;
revoke execute on function public.jornada_cambios() from public, anon, authenticated;
grant execute on function public.jornada_ok(uuid, text, jsonb) to authenticated;
grant execute on function public.jornada_propia_sub(uuid, text, jsonb) to authenticated;

select 'listo' as olumi_1_67, (select count(*) from docs where col = 'jornadas') as jornadas;
