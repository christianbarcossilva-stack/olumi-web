-- Girvo BETA · cambios de base que necesita el motor beta 0.4. ⚠️ NO APLICAR TODAVÍA: es para revisar.
-- No está en esquema.sql a propósito (el instalador del servidor propio aplica esquema.sql en cada corrida).
-- Cuando se apruebe la beta: revisar, pasarlo a esquema.sql y aplicarlo como migración «girvo_beta_04».
-- Todo es aditivo y se puede volver atrás: no borra tablas ni datos, no toca flujos guardados.

-- 1) Salidas nuevas en el dibujo. Hoy auto_validar solo deja «sigue», «si» y «no»; un dibujo con «Elegir camino»,
--    «Para cada uno», «Solo lo nuevo», «Comandos» o «Si falla» no se podría guardar.
create or replace function auto_validar(d jsonb)
returns text language plpgsql immutable set search_path = public as $$
declare n jsonb; e jsonb; ids text[] := '{}';
begin
  if jsonb_typeof(d -> 'nodos') <> 'array' or jsonb_typeof(d -> 'enlaces') <> 'array' then return 'faltan nodos o enlaces'; end if;
  if octet_length(d::text) > 300000 then return 'el dibujo es demasiado grande'; end if;
  if jsonb_array_length(d -> 'nodos') not between 1 and 60 or jsonb_array_length(d -> 'enlaces') > 200 then return 'demasiados pasos'; end if;
  for n in select * from jsonb_array_elements(d -> 'nodos') loop
    if coalesce(n ->> 'id', '') !~ '^[a-z0-9_-]{1,40}$' or coalesce(n ->> 'bloque', '') !~ '^[a-z.]{1,40}$' then return 'paso con id o bloque raro'; end if;
    if n ->> 'id' = any (ids) then return 'id repetido: ' || (n ->> 'id'); end if;
    if jsonb_typeof(coalesce(n -> 'ajustes', '{}')) <> 'object' then return 'ajustes raros en ' || (n ->> 'id'); end if;
    -- «Si falla» de cada paso: solo estos valores (el motor igual ignora cualquier otro)
    if coalesce(n -> 'ajustes' ->> 'si_falla', 'reintentar') not in ('reintentar', 'seguir', 'error') then return '«si falla» raro en ' || (n ->> 'id'); end if;
    ids := ids || (n ->> 'id');
  end loop;
  for e in select * from jsonb_array_elements(d -> 'enlaces') loop
    if not (e ->> 'de' = any (ids) and e ->> 'a' = any (ids)) then return 'flecha a un paso que no existe'; end if;
    if coalesce(e ->> 'salida', 'sigue') not in ('sigue', 'si', 'no', 'a', 'b', 'c', 'd', 'otro', 'vacio', 'error', 'comando') then return 'salida rara'; end if;
  end loop;
  return null;
end $$;
revoke all on function auto_validar(jsonb) from public, anon;

-- 2) Probar desde un paso con datos fijados (el «pin data» de n8n). El motor beta corre el trabajo «__desde»
--    en modo prueba: nada sale afuera y la memoria de la prueba va aparte.
create or replace function auto_probar_desde(flujo uuid, nodo text, datos jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := gen_random_uuid(); o uuid;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  if jsonb_typeof(coalesce(datos, '{}')) <> 'object' or octet_length(coalesce(datos, '{}')::text) > 50000 then raise exception 'datos_invalidos'; end if;
  select f.org_id into o from auto_flujos f where f.id = flujo;
  if o is null then raise exception 'no_existe'; end if;
  insert into auto_trabajos (flujo_id, org_id, paso, datos) values (flujo, o, '__desde',
    jsonb_build_object('nodo', left(coalesce(nodo, ''), 40), 'd', coalesce(datos, '{}'), 'corrida', c, 'prueba', true));
  return c;
end $$;
revoke all on function auto_probar_desde(uuid, text, jsonb) from public, anon;
grant execute on function auto_probar_desde(uuid, text, jsonb) to authenticated;

-- 3) Elegir el flujo de errores de un flujo (se guarda en auto_flujos.ajustes.si_falla_flujo). Solo de la misma empresa.
--    null lo saca.
create or replace function auto_flujo_errores(flujo uuid, destino uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o uuid; o2 uuid;
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  select f.org_id into o from auto_flujos f where f.id = flujo;
  if o is null then raise exception 'no_existe'; end if;
  if destino is not null then
    select f.org_id into o2 from auto_flujos f where f.id = destino;
    if o2 is distinct from o or destino = flujo then raise exception 'otra_empresa_o_el_mismo'; end if;
  end if;
  update auto_flujos set ajustes = case when destino is null then ajustes - 'si_falla_flujo' else ajustes || jsonb_build_object('si_falla_flujo', destino) end, actualizado = now()
   where id = flujo;
end $$;
revoke all on function auto_flujo_errores(uuid, uuid) from public, anon;
grant execute on function auto_flujo_errores(uuid, uuid) to authenticated;
