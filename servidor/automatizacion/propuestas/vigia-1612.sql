-- Girvo · propuesta del 16/12 · SIN APLICAR. Para que el panel «¿Qué sigue?» de Girvo muestre los avisos del vigía del servidor (ut-vigia).
-- Sin esto el panel anda igual y no dice nada del servidor.
--
-- El vigía (servidor/propio/ut-vigia) mira cada 5 minutos la web, las apps, la base, los respaldos y el candado, y avisa por correo.
-- Después de cada vuelta deja acá lo que está caído y lo último que pasó, llamando a auto_vigia_anotar como administrador de la base
-- (docker exec … psql). La página lo lee con auto_vigia_ver, solo un administrador de Unity Tech.
--   · Una sola fila (id = 1): lo que está caído ahora, cuándo miró por última vez y las últimas 12 líneas de su historia.
--   · Nada de claves, direcciones internas ni correos: solo los textos fijos del vigía («La web (unitytech.uy): no abre»).
-- Para aplicar (en la consola del servidor nuevo, cuando Christian diga): psql … -f vigia-1612.sql. Se puede aplicar las veces que haga falta.
-- Después hay que volver a copiar ut-vigia al servidor (preparar.sh lo hace) para que empiece a anotar.

create table if not exists auto_vigia (
  id int primary key default 1 check (id = 1),
  visto timestamptz not null default now(),         -- última vuelta del vigía
  fallando jsonb not null default '[]',             -- [{ que, falla, desde (segundos epoch) }]
  historia jsonb not null default '[]'              -- últimas líneas de historia.log («16/12 10:05 cayó: …»)
);
alter table auto_vigia enable row level security;   -- sin políticas: nadie la lee ni la escribe directo, solo por las funciones

create or replace function auto_vigia_anotar(j jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into auto_vigia (id, visto, fallando, historia) values (1, now(),
      case when jsonb_typeof(j -> 'fallando') = 'array' then (select coalesce(jsonb_agg(x), '[]') from (select x from jsonb_array_elements(j -> 'fallando') x limit 20) y) else '[]' end,
      case when jsonb_typeof(j -> 'historia') = 'array' then (select coalesce(jsonb_agg(left(x #>> '{}', 200)), '[]') from (select x from jsonb_array_elements(j -> 'historia') x limit 12) y) else '[]' end)
    on conflict (id) do update set visto = excluded.visto, fallando = excluded.fallando, historia = excluded.historia;
end $$;

create or replace function auto_vigia_ver()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return (select json_build_object('visto', v.visto, 'fallando', v.fallando, 'historia', v.historia) from auto_vigia v where v.id = 1);
end $$;

-- Permisos: anotar, solo el administrador de la base (el vigía); ver, quien entró (adentro se fija que sea administrador de Unity Tech).
revoke all on table auto_vigia from public, anon, authenticated;
revoke all on function auto_vigia_anotar(jsonb) from public, anon, authenticated;
revoke all on function auto_vigia_ver() from public, anon, authenticated;
grant execute on function auto_vigia_ver() to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'postgres') then
  alter function auto_vigia_anotar(jsonb) owner to postgres;
  alter function auto_vigia_ver() owner to postgres;
end if; end $$;
notify pgrst, 'reload schema';
