-- Girvo · propuesta del 15/12 · SIN APLICAR. La usa el «Tablero» (girvo/nuevo.js, con «Probar lo nuevo» prendido).
-- Sin esta función el tablero igual anda, pero cuenta solo los últimos 200 pasos y agrupa por flujo.
--
-- auto_tablero(dias): lo que hizo cada agente y cada flujo en los últimos N días (1 a 30: el registro se guarda 30 días), para calcular las horas ahorradas.
--   · solo lee auto_ejecuciones, auto_flujos, auto_agentes y orgs; no crea tablas ni cambia nada;
--   · cuenta como «de verdad» lo que no fue en prueba (detalle.sombra / detalle.prueba) y aparte lo de prueba;
--   · el agente de cada paso sale de la fila (charlas de prueba) o del paso «Agente» del dibujo publicado del flujo;
--   · los minutos por tarea los pone la página (se pueden cambiar ahí): la función devuelve solo cantidades.
-- Para aplicar (en la consola del servidor nuevo, cuando Christian diga): psql … -f tablero-1512.sql. Se puede aplicar las veces que haga falta.
-- No va en esquema.sql a propósito: el instalador de Girvo aplica esquema.sql entero cada vez que se corre.

create or replace function auto_tablero(dias int default 7)
returns json language plpgsql stable security definer set search_path = public as $$
declare n int := least(greatest(coalesce(dias, 7), 1), 30);
  hoy date := (now() at time zone 'America/Montevideo')::date;
  desde timestamptz := ((hoy - (n - 1))::timestamp) at time zone 'America/Montevideo';
begin
  if not coalesce(is_platform_admin(), false) then raise exception 'sin_permiso'; end if;
  return (
    with pasos as (
      select e.id, e.creado, e.corrida, e.paso, e.estado, e.gasto_usd, e.detalle, e.flujo_id, coalesce(nullif(f.nombre, ''), f.receta) flujo, coalesce(o.name, '—') empresa,
        (e.creado at time zone 'America/Montevideo')::date dia,
        coalesce(e.agente_id, (select (x -> 'ajustes' ->> 'agente')::uuid from jsonb_array_elements(coalesce(f.definicion -> 'nodos', '[]')) x
          where x ->> 'id' = e.nodo and x -> 'ajustes' ->> 'agente' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' limit 1)) agente_id,
        not (coalesce(e.detalle ->> 'sombra', '') = 'true' or coalesce(e.detalle ->> 'prueba', '') = 'true') de_verdad
      from auto_ejecuciones e left join auto_flujos f on f.id = e.flujo_id left join orgs o on o.id = e.org_id
      where e.creado >= desde and e.estado <> 'error'),
    -- cada cosa que hizo un agente: una respuesta y cada herramienta que usó bien
    hechos as (
      select p.agente_id, p.dia, p.de_verdad, 'respuesta' tarea from pasos p
        where p.paso in ('ia.agente', 'agente') and (p.detalle ->> 'resumen' like 'Contestó%' or coalesce(p.detalle ->> 'respuesta', '') <> '')
      union all
      select p.agente_id, p.dia, p.de_verdad, u ->> 'herramienta' from pasos p, jsonb_array_elements(coalesce(p.detalle -> 'usadas', '[]')) u
        where p.paso in ('ia.agente', 'agente') and coalesce(u ->> 'herramienta', '') <> '' and coalesce(u ->> 'ok', 'true') <> 'false'
      union all
      select null, p.dia, p.de_verdad, 'aviso' from pasos p where p.paso = 'whatsapp.enviar'),
    por_agente as (
      select h.agente_id, jsonb_object_agg(h.tarea, h.n) filter (where h.de_verdad) acciones, jsonb_object_agg(h.tarea, h.n) filter (where not h.de_verdad) en_prueba
      from (select agente_id, de_verdad, tarea, count(*) n from hechos where agente_id is not null group by 1, 2, 3) h group by h.agente_id),
    por_dia as (
      select d.dia, jsonb_object_agg(d.tarea, d.n) acciones from (select dia, tarea, count(*) n from hechos where de_verdad group by 1, 2) d group by d.dia)
    select json_build_object('ahora', now(), 'dias', n,
      'serie', (select json_agg(json_build_object('dia', g::date, 'acciones', coalesce(pd.acciones, '{}')) order by g)
        from generate_series(hoy - (n - 1), hoy, interval '1 day') g left join por_dia pd on pd.dia = g::date),
      'agentes', coalesce((select json_agg(json_build_object('id', a.id, 'nombre', a.nombre, 'empresa', coalesce(o.name, '—'),
          'conversaciones', (select count(distinct p.corrida) from pasos p where p.agente_id = a.id and p.paso in ('ia.agente', 'agente')),
          'acciones', coalesce(pa.acciones, '{}'), 'en_prueba', coalesce(pa.en_prueba, '{}'),
          'gasto', coalesce((select sum(p.gasto_usd) from pasos p where p.agente_id = a.id), 0),
          'ultimas', coalesce((select json_agg(json_build_object('creado', u.creado, 'resumen', left(coalesce(u.detalle ->> 'resumen', 'Contestó: «' || (u.detalle ->> 'respuesta') || '»', 'Decidió no contestar'), 200), 'flujo', u.flujo, 'prueba', not u.de_verdad) order by u.creado desc)
            from (select * from pasos p where p.agente_id = a.id and p.paso in ('ia.agente', 'agente') order by p.creado desc limit 3) u), '[]'))
        order by o.name, a.nombre) from auto_agentes a left join orgs o on o.id = a.org_id left join por_agente pa on pa.agente_id = a.id), '[]'),
      'flujos', coalesce((select json_agg(json_build_object('id', x.flujo_id, 'nombre', x.flujo, 'empresa', x.empresa, 'avisos', x.avisos, 'habria', x.habria) order by x.avisos + x.habria desc)
        from (select p.flujo_id, p.flujo, p.empresa, count(*) filter (where p.de_verdad) avisos, count(*) filter (where not p.de_verdad) habria
          from pasos p where p.paso = 'whatsapp.enviar' group by 1, 2, 3) x), '[]'),
      'derivaciones', coalesce((select json_agg(json_build_object('creado', p.creado, 'agente', coalesce(a.nombre, 'Agente'), 'flujo_id', p.flujo_id, 'flujo', p.flujo, 'corrida', p.corrida,
          'motivo', left(regexp_replace(u ->> 'resumen', '^Se lo pasó al equipo:\s*', ''), 200), 'prueba', not p.de_verdad) order by p.creado desc)
        from pasos p cross join lateral jsonb_array_elements(coalesce(p.detalle -> 'usadas', '[]')) u left join auto_agentes a on a.id = p.agente_id
        where u ->> 'herramienta' = 'persona_pasar'), '[]')));
end $$;

-- Permisos: como las demás funciones de la página, solo para quien entró (adentro se fija que sea administrador de Unity Tech). Nada para visitantes.
revoke all on function auto_tablero(int) from public, anon, authenticated;
grant execute on function auto_tablero(int) to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'postgres') then alter function auto_tablero(int) owner to postgres; end if; end $$;
notify pgrst, 'reload schema';
