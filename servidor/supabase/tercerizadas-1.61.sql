-- Olumi 1.61 · Empresas tercerizadas (PROPUESTA, SIN APLICAR: espera el sí de Christian)
-- Correr una sola vez en la base (SQL Editor → Run). Se puede volver a correr: borra y crea las mismas reglas.
--
-- Qué agrega la app (beta 1.61), todo en la tabla docs:
--   · col 'tercerizadas': la ficha de cada empresa (RUT, contacto, tarifas, gente, papeles de la Ley 18.251, pagos).
--   · col 'partes': el parte diario de cada subcontratista (id «<uid>-AAAA-MM-DD»), que el encargado aprueba o devuelve.
--   · en 'trabajos' y 'tareas': tercerizadaId, asignacion {estado,at,motivo,por} y, en trabajos, marcas [{k,at,foto,geo,m,por}].
--
-- Qué cambia con esto:
--   1) Las tarifas, los pagos y los papeles de las tercerizadas los ven solo el dueño, los administradores, el encargado y
--      Administración (hoy cualquier persona del equipo podría leerlos). Cada subcontratista ve solo la ficha de su empresa.
--   2) La ficha la cambian solo dueño, administradores, encargado y Administración.
--   3) El subcontratista puede leer y mandar SU parte (no el de otro) mientras no esté aprobado; aprobarlo o devolverlo
--      es del encargado para arriba.
--
-- ANTES DE CORRERLO, revisar que el subcontratista ya pueda guardar en 'trabajos' y 'tareas' donde está asignado
-- (aceptar/rechazar y marcar llegada y fin con foto escriben ahí). Ver qué permite hoy:
--   select pg_get_functiondef('public.sub_can_save(uuid,text,text,jsonb)'::regprocedure);
--   select pg_get_functiondef('public.sub_can_read(uuid,text,text,jsonb)'::regprocedure);
-- Si sub_can_save no deja 'trabajos' con data->'tecnicos' que lo incluya (o 'tareas' con data->'asignados'), hay que sumarlo.

-- 1) Lectura de 'tercerizadas' y 'partes': restricción que se suma a la regla de lectura de siempre
drop policy if exists docs_read_tercerizadas on public.docs;
create policy docs_read_tercerizadas on public.docs as restrictive for select
  using (col not in ('tercerizadas', 'partes')
         or public.is_lead(org_id) or public.is_rrhh(org_id)
         or (col = 'tercerizadas' and public.is_sub(org_id) and coalesce(data->'gente', '[]'::jsonb) ? auth.uid()::text)
         or (col = 'partes' and data->>'por' = auth.uid()::text));

-- 2) Escritura de 'tercerizadas': solo jefes y Administración
drop policy if exists docs_ins_tercerizadas on public.docs;
create policy docs_ins_tercerizadas on public.docs as restrictive for insert
  with check (col <> 'tercerizadas' or public.is_lead(org_id) or public.is_rrhh(org_id));
drop policy if exists docs_upd_tercerizadas on public.docs;
create policy docs_upd_tercerizadas on public.docs as restrictive for update
  using (col <> 'tercerizadas' or public.is_lead(org_id) or public.is_rrhh(org_id))
  with check (col <> 'tercerizadas' or public.is_lead(org_id) or public.is_rrhh(org_id));

-- 3) 'partes': el subcontratista lee y manda el suyo; aprobar o devolver es del encargado para arriba
drop policy if exists docs_sub_partes_read on public.docs;
create policy docs_sub_partes_read on public.docs for select
  using (col = 'partes' and public.is_sub(org_id) and data->>'por' = auth.uid()::text);
drop policy if exists docs_sub_terc_read on public.docs;
create policy docs_sub_terc_read on public.docs for select
  using (col = 'tercerizadas' and public.is_sub(org_id) and coalesce(data->'gente', '[]'::jsonb) ? auth.uid()::text);
drop policy if exists docs_sub_partes_ins on public.docs;
create policy docs_sub_partes_ins on public.docs for insert
  with check (col = 'partes' and public.is_sub(org_id) and data->>'por' = auth.uid()::text
              and id = auth.uid()::text || '-' || (data->>'fecha') and data->>'estado' = 'enviado');
drop policy if exists docs_sub_partes_upd on public.docs;
create policy docs_sub_partes_upd on public.docs for update
  using (col = 'partes' and public.is_sub(org_id) and data->>'por' = auth.uid()::text and coalesce(data->>'estado', '') in ('enviado', 'devuelto'))
  with check (col = 'partes' and public.is_sub(org_id) and data->>'por' = auth.uid()::text and data->>'estado' = 'enviado');
drop policy if exists docs_partes_estado on public.docs;
create policy docs_partes_estado on public.docs as restrictive for update
  using (col <> 'partes' or public.is_lead(org_id) or data->>'por' = auth.uid()::text)
  with check (col <> 'partes' or public.is_lead(org_id) or (data->>'por' = auth.uid()::text and data->>'estado' = 'enviado'));

select 'listo' as olumi_1_61,
  (select count(*) from docs where col = 'tercerizadas') as tercerizadas,
  (select count(*) from docs where col = 'partes') as partes;
