-- =====================================================================
-- Olumi 1.73 · El reparto entre socios no lo cambia uno solo. Se puede correr más de una vez. NO aplicado todavía: hace falta el sí de Christian.
--
-- Qué cuida: el porcentaje, el jornal, cómo participa y qué usuario es cada socio; que entre o salga un socio; y cuánto se guarda la empresa (reserva y reservaAbo).
-- Cuándo: si hay otro socio con usuario en la app. Mientras el dueño está solo, cambia lo que quiere. Quien está «solo por jornal» no es socio: ni avala ni frena.
-- Cómo: uno propone (gestion_propone) y se aplica recién cuando los demás avalan (gestion_avala), cada uno desde su usuario y con la contraseña puesta hace menos de 10 minutos.
-- Queda guardado quién lo pidió, quién lo avaló, cuándo y qué decía antes. Nadie puede editar ni borrar ese registro desde la app.
-- También: los porcentajes propios de un vendedor (cotiz, «com:») los escribe la empresa, no el vendedor.
-- Lo que no cubre: quien administra el servidor puede tocar la base a mano. Para eso está el contrato firmado.
-- Para volver atrás: drop trigger gestion_cuida on public.gestion_docs; drop function public.gestion_cuida(), public.gestion_propone(uuid, jsonb), public.gestion_avala(uuid, uuid, boolean), public.gestion_otros(uuid, uuid); drop table public.gestion_avales;
-- Prueba: node servidor/pruebas/gestion/avales.mjs
-- =====================================================================
create table if not exists public.gestion_avales (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references public.orgs(id) on delete cascade, por uuid not null, creado timestamptz not null default now(),
  cambios jsonb not null check (jsonb_typeof(cambios) = 'array' and pg_column_size(cambios) < 30000), avales uuid[] not null default '{}', estado text not null default 'pendiente' check (estado in ('pendiente', 'hecho', 'no')), cerrado timestamptz, cerro uuid);
create index if not exists gestion_avales_org on public.gestion_avales (org_id, creado desc);

-- los socios con usuario, menos «yo». Si ningún socio está atado al dueño de la cuenta, el dueño cuenta igual: nadie lo saltea por no haber elegido su usuario
create or replace function public.gestion_otros(o uuid, yo uuid) returns uuid[]
language sql security definer stable set search_path = '' as $$
  with s as (select (data ->> 'uid')::uuid u from public.gestion_docs where org_id = o and col = 'socios' and data ->> 'uid' ~ '^[0-9a-f-]{36}$' and coalesce(data ->> 'de', '') <> 'jor'),
       d as (select user_id u from public.members where org_id = o and role = 'owner')
  select coalesce(array_agg(distinct u), '{}') from (select u from s union select u from d where exists (select 1 from s) and not exists (select 1 from s join d using (u))) x where u is distinct from yo
$$;

-- lo que no se puede cambiar a mano. Corre con los permisos de quien escribe: desde las funciones de abajo (y desde el servidor) pasa
create or replace function public.gestion_cuida() returns trigger language plpgsql set search_path = '' as $$
declare k text; o uuid := coalesce(new.org_id, old.org_id); toca boolean := false;
begin
  if current_user not in ('authenticated', 'anon') then return coalesce(new, old); end if;
  if tg_op <> 'DELETE' and new.col = 'cotiz' and new.id like 'com:%' and not public.gestion_puede(o, 'costos') then raise exception 'Los porcentajes los cambia la empresa.'; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.gestion_docs d where d.org_id = new.org_id and d.col = new.col and d.id = new.id) then return new; end if; -- es un cambio: lo mira el UPDATE
  if tg_op = 'UPDATE' and (new.org_id, new.col, new.id) is distinct from (old.org_id, old.col, old.id) and ('socios' in (new.col, old.col) or 'param' in (new.col, old.col)) then toca := true; end if;
  if tg_op in ('INSERT', 'DELETE') then toca := coalesce(new.col, old.col) = 'socios' or (tg_op = 'DELETE' and old.col = 'param');
  elsif new.col = 'socios' then foreach k in array array['pct', 'uid', 'dia', 'de'] loop toca := toca or coalesce(nullif(new.data ->> k, 'todo'), '') is distinct from coalesce(nullif(old.data ->> k, 'todo'), ''); end loop;
  elsif new.col = 'param' then foreach k in array array['reserva', 'reservaAbo'] loop toca := toca or (new.data ->> k) is distinct from (old.data ->> k); end loop; end if;
  if toca and cardinality(public.gestion_otros(o, auth.uid())) > 0 then raise exception 'Este cambio lo tiene que avalar tu socio.'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists gestion_cuida on public.gestion_docs;
create trigger gestion_cuida before insert or update or delete on public.gestion_docs for each row execute function public.gestion_cuida();

-- c: [{ col: 'socios' | 'param', id, nuevo: {…} | pone: {…} | quita: true, antes: {…} }]
create or replace function public.gestion_propone(o uuid, c jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare x jsonb; k text; r uuid;
begin
  if auth.uid() is null or not public.mfa_ok() or not public.gestion_puede(o, 'socios') then raise exception 'No tenés permiso para cambiar el reparto.'; end if;
  if jsonb_typeof(c) <> 'array' or jsonb_array_length(c) not between 1 and 12 then raise exception 'No hay nada para cambiar.'; end if;
  for x in select * from jsonb_array_elements(c) loop
    if x ->> 'col' = 'param' and x ->> 'id' = 'empresa' and jsonb_typeof(x -> 'pone') = 'object' and not x ? 'quita' and not x ? 'nuevo' then
      for k in select jsonb_object_keys(x -> 'pone') loop if k not in ('reserva', 'reservaAbo') or (x -> 'pone' ->> k)::numeric not between 0 and 100 then raise exception 'Ese cambio no va por acá.'; end if; end loop;
    elsif x ->> 'col' = 'socios' and length(x ->> 'id') between 1 and 80 and (x ? 'nuevo')::int + (x ? 'pone')::int + coalesce((x ->> 'quita')::boolean, false)::int = 1 then
      if x ? 'pone' then for k in select jsonb_object_keys(x -> 'pone') loop if k not in ('pct', 'uid', 'dia', 'de') then raise exception 'Ese cambio no va por acá.'; end if; end loop; end if;
    else raise exception 'Ese cambio no va por acá.'; end if;
  end loop;
  if cardinality(public.gestion_otros(o, auth.uid())) = 0 then raise exception 'No hay otro socio que lo tenga que avalar.'; end if;
  update public.gestion_avales set estado = 'no', cerrado = now(), cerro = auth.uid() where org_id = o and estado = 'pendiente';
  insert into public.gestion_avales (org_id, por, cambios, avales) values (o, auth.uid(), c, array[auth.uid()]) returning id into r; return r;
end $$;

create or replace function public.gestion_avala(o uuid, i uuid, si boolean) returns text language plpgsql security definer set search_path = '' as $$
declare a public.gestion_avales; x jsonb; yo uuid := auth.uid(); hace bigint; t numeric;
begin
  select * into a from public.gestion_avales where id = i and org_id = o for update;
  if yo is null or not public.mfa_ok() or a.id is null or not (yo = a.por or yo = any (public.gestion_otros(o, null))) then raise exception 'Este pedido no es para vos.'; end if;
  if a.estado <> 'pendiente' then raise exception 'Este pedido ya se cerró.'; end if;
  if not si then update public.gestion_avales set estado = 'no', cerrado = now(), cerro = yo where id = i; return 'no'; end if;
  if yo = a.por then raise exception 'Lo tiene que avalar el otro socio.'; end if;
  select max((q ->> 'timestamp')::bigint) into hace from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]' end) q where q ->> 'method' in ('password', 'totp');
  if hace is null or hace < extract(epoch from now()) - 600 then raise exception 'Poné tu contraseña de nuevo para avalarlo.'; end if;
  update public.gestion_avales set avales = array(select distinct unnest(avales || yo)) where id = i returning * into a;
  if not (public.gestion_otros(o, a.por) <@ a.avales) then return 'falta'; end if;
  for x in select * from jsonb_array_elements(a.cambios) loop
    if x ? 'quita' then delete from public.gestion_docs where org_id = o and col = 'socios' and id = x ->> 'id';
    elsif x ? 'nuevo' then insert into public.gestion_docs (org_id, col, id, data, updated_by) values (o, 'socios', x ->> 'id', x -> 'nuevo', a.por);
    else update public.gestion_docs set data = jsonb_strip_nulls(data || (x -> 'pone')), updated_at = now(), updated_by = a.por where org_id = o and col = x ->> 'col' and id = x ->> 'id'; if not found then raise exception 'Algo cambió desde que se pidió. Pedilo de nuevo.'; end if; end if;
  end loop;
  select sum((data ->> 'pct')::numeric) into t from public.gestion_docs where org_id = o and col = 'socios' and coalesce(data ->> 'de', '') <> 'jor';
  if t > 100.01 then raise exception 'Las partes suman más de 100.'; end if;
  update public.gestion_avales set estado = 'hecho', cerrado = now(), cerro = yo where id = i; return 'hecho';
end $$;

alter table public.gestion_avales enable row level security;
revoke all on public.gestion_avales from anon, authenticated; grant select on public.gestion_avales to authenticated;
drop policy if exists gestion_avales_lee on public.gestion_avales;
create policy gestion_avales_lee on public.gestion_avales for select to authenticated using (public.gestion_puede(org_id, 'socios') or auth.uid() = any (public.gestion_otros(org_id, null)));
drop policy if exists mfa on public.gestion_avales;
create policy mfa on public.gestion_avales as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok());
revoke all on function public.gestion_otros(uuid, uuid), public.gestion_cuida(), public.gestion_propone(uuid, jsonb), public.gestion_avala(uuid, uuid, boolean) from public, anon;
grant execute on function public.gestion_otros(uuid, uuid), public.gestion_propone(uuid, jsonb), public.gestion_avala(uuid, uuid, boolean) to authenticated, service_role;
