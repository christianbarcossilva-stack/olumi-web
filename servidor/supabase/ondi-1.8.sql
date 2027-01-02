-- Ondi 1.8 · energía (UPS y cortes de luz) e informe mensual automático. Va después de ondi-1.7.sql. Se puede correr más de una vez.
-- La UPS es un equipo cargado a mano (ondi_equipos, tipo 'ups'); el integrador la lee (solo lectura) y cuenta acá con la acción 'energia'.
-- Lo que no se pudo leer queda ok = false: nunca se muestra como normal.

create table if not exists public.ondi_energia (
  org_id uuid not null, site_id text not null, eq_id text not null,
  ok boolean not null default false,
  error text,
  estado text check (estado in ('linea', 'bateria', 'baja', 'aviso')),   -- lo último que se leyó
  texto text, modelo text,
  carga real, minutos real, salida real, entrada real,                   -- % · min · % · V; null = la UPS no lo informa
  desde timestamptz, corte timestamptz,                                  -- desde cuándo está así · desde cuándo no hay luz
  visto timestamptz, at timestamptz not null default now(),              -- última lectura buena · último reporte
  primary key (org_id, site_id, eq_id),
  foreign key (org_id, site_id) references public.ondi_sites(org_id, id) on delete cascade
);
create table if not exists public.ondi_cortes (
  org_id uuid not null, site_id text not null, eq_id text not null,
  desde timestamptz not null, hasta timestamptz,
  primary key (org_id, site_id, eq_id, desde),
  foreign key (org_id, site_id) references public.ondi_sites(org_id, id) on delete cascade
);
-- un renglón por cliente y por mes: es lo que impide mandar dos veces el mismo informe
create table if not exists public.ondi_informes (
  org_id uuid not null, site_id text not null, mes date not null,
  estado text not null check (estado in ('mandando', 'mandado', 'fallo')),
  intentos int not null default 1, emails int not null default 0, whatsapp int not null default 0, nota text,
  at timestamptz not null default now(),
  primary key (org_id, site_id, mes),
  foreign key (org_id, site_id) references public.ondi_sites(org_id, id) on delete cascade
);

do $$ declare t text; begin
  foreach t in array array['ondi_energia', 'ondi_cortes', 'ondi_informes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists %I on public.%I', t || '_ver', t);
    execute format('create policy %I on public.%I for select using (public.ondi_staff(org_id) %s or public.ondi_super())', t || '_ver', t, case when t <> 'ondi_informes' then 'or public.ondi_viewer(org_id, site_id)' else '' end);
  end loop;
end $$;

-- lo que cuenta el integrador. Un corte abre una sola alerta por UPS y se cierra sola cuando vuelve la luz. Devuelve cuántas «batería baja» quedaron por avisar
create or replace function public.ondi_energia_reporte(i uuid, ups jsonb, cortes jsonb default '[]') returns int
language plpgsql volatile security definer set search_path = public as $$
declare it ondi_integradores; u jsonb; e ondi_equipos; c timestamptz; h timestamptz; b boolean; k text; n text; antes text; nuevo boolean;
begin
  select * into it from ondi_integradores where id = i and estado = 'activo';
  if it.id is null then raise exception 'sin_integrador'; end if;
  -- cortes que empezaron y terminaron sin que Ondi se enterara (la luz se llevó internet)
  for u in select * from jsonb_array_elements(cortes) limit 500 loop
    select * into e from ondi_equipos where org_id = it.org_id and site_id = it.site_id and id::text = u->>'id' and tipo = 'ups';
    continue when e.id is null;
    c := (u->>'desde')::timestamptz; h := least((u->>'hasta')::timestamptz, now()); continue when h <= c;
    if exists (select 1 from ondi_cortes where org_id = it.org_id and site_id = it.site_id and eq_id = e.id::text and desde = c) then
      update ondi_cortes set hasta = h where org_id = it.org_id and site_id = it.site_id and eq_id = e.id::text and desde = c and hasta is null;
    else
      insert into ondi_cortes values (it.org_id, it.site_id, e.id::text, c, h);
      insert into ondi_alertas (org_id, site_id, uid, equipo, tipo, modelo, ip, estado, desde, volvio, cerrada, nota, avisada, avisos)
        values (it.org_id, it.site_id, 'ups:' || e.id || ':corte', e.nombre || ' · Se cortó la luz', 'energia', coalesce(e.modelo, ''), e.ip, 'cerrada', c, h, now(), 'Se supo cuando volvió la conexión', now(),
          jsonb_build_array(jsonb_build_object('at', now(), 'nota', 'La luz ya había vuelto: no se avisó.')));
    end if;
  end loop;
  for u in select * from jsonb_array_elements(ups) limit 100 loop
    select * into e from ondi_equipos where org_id = it.org_id and site_id = it.site_id and id::text = u->>'id' and tipo = 'ups';
    continue when e.id is null;
    b := coalesce((u->>'ok')::boolean, false) and u->>'estado' in ('linea', 'bateria', 'baja', 'aviso'); c := nullif(u->>'corte', '')::timestamptz;
    select estado into antes from ondi_energia where org_id = it.org_id and site_id = it.site_id and eq_id = e.id::text; nuevo := false;
    insert into ondi_energia as x (org_id, site_id, eq_id, ok, error, estado, texto, modelo, carga, minutos, salida, entrada, desde, corte, visto, at)
      values (it.org_id, it.site_id, e.id::text, b, case when not b then left(coalesce(u->>'error', 'sin lectura'), 200) end, case when b then u->>'estado' end, left(u->>'texto', 120), left(u->>'modelo', 80),
        (u->>'carga')::real, (u->>'minutos')::real, (u->>'salida')::real, (u->>'entrada')::real, (u->>'desde')::timestamptz, c, case when b then now() end, now())
      on conflict (org_id, site_id, eq_id) do update set ok = excluded.ok, error = excluded.error, estado = coalesce(excluded.estado, x.estado), texto = excluded.texto, modelo = coalesce(nullif(excluded.modelo, ''), x.modelo),
        carga = excluded.carga, minutos = excluded.minutos, salida = excluded.salida, entrada = excluded.entrada, desde = excluded.desde, corte = excluded.corte, visto = coalesce(excluded.visto, x.visto), at = now();
    if c is not null then insert into ondi_cortes values (it.org_id, it.site_id, e.id::text, c, null) on conflict do nothing; nuevo := found; end if;
    foreach k in array array['corte', 'baja'] loop
      n := 'ups:' || e.id || ':' || k;
      if (k = 'corte' and c is not null) or (k = 'baja' and b and u->>'estado' = 'baja') then   -- una sola vez por corte: si alguien la cerró, no vuelve a aparecer
        if (k = 'corte' and nuevo) or (k = 'baja' and antes is distinct from 'baja') then insert into ondi_alertas (org_id, site_id, uid, equipo, tipo, modelo, ip, desde) values (it.org_id, it.site_id, n, e.nombre || case k when 'corte' then ' · Se cortó la luz' else ' · Batería por agotarse' || coalesce(': quedan ' || round((u->>'minutos')::numeric) || ' min', '') end,
          'energia', coalesce(e.modelo, ''), e.ip, case k when 'corte' then c else now() end) on conflict do nothing; end if;
      elsif b then   -- solo con una lectura buena se puede decir que volvió
        update ondi_alertas set volvio = now(), actualizado = now(), estado = case when estado = 'nueva' then 'cerrada' else estado end, cerrada = case when estado = 'nueva' then now() end, nota = case when estado = 'nueva' then 'Volvió la luz' else nota end
          where org_id = it.org_id and site_id = it.site_id and uid = n and estado in ('nueva', 'notificada') and volvio is null;
        if k = 'corte' then update ondi_cortes set hasta = now() where org_id = it.org_id and site_id = it.site_id and eq_id = e.id::text and hasta is null; end if;
      end if;
    end loop;
  end loop;
  update ondi_integradores set visto = now() where id = i;
  return (select count(*) from ondi_alertas where org_id = it.org_id and site_id = it.site_id and uid like 'ups:%:baja' and estado = 'nueva' and avisada is null);
end $$;

-- se reserva antes de mandar: dos vueltas a la vez no mandan dos. Si n8n no lo tomó, se prueba hasta 5 veces; si se cortó a la mitad ('mandando'), no se repite: pudo haber salido
create or replace function public.ondi_informe_tomar(o uuid, s text, m date) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare t boolean;
begin
  insert into ondi_informes as x (org_id, site_id, mes, estado) values (o, s, date_trunc('month', m)::date, 'mandando')
    on conflict (org_id, site_id, mes) do update set estado = 'mandando', intentos = x.intentos + 1, at = now() where x.estado = 'fallo' and x.intentos < 5
    returning true into t;
  return coalesce(t, false);
end $$;

-- ---------- el ticket de Olumi también dice cuando es la luz ----------
create or replace function public.ondi_alerta_ticket(a bigint, detalle text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r ondi_alertas; s ondi_sites; num text; tid text := gen_random_uuid()::text; ms bigint := (extract(epoch from now()) * 1000)::bigint; inc boolean; luz boolean;
begin
  select * into r from ondi_alertas where id = a;
  if r.id is null or not public.ondi_editor(r.org_id) then raise exception 'sin_permiso'; end if;
  if r.ticket_id is not null then return r.ticket_numero; end if;
  if to_regclass('public.docs') is null then raise exception 'sin_olumi'; end if;
  inc := r.tipo is not distinct from 'incendio'; luz := r.tipo is not distinct from 'energia';
  select * into s from ondi_sites where org_id = r.org_id and id = r.site_id;
  execute 'select ''T-'' || lpad((coalesce(max(nullif(regexp_replace(data->>''numero'', ''\D'', '''', ''g''), '''')::int), 0) + 1)::text, 4, ''0'') from docs where org_id = $1 and col = ''tickets'''
    into num using r.org_id;
  execute 'insert into docs (org_id, col, id, data, updated_at) values ($1, ''tickets'', $2, $3, now())'
    using r.org_id, tid, jsonb_build_object(
      'numero', num, 'titulo', case when inc then 'Central de incendio: ' when luz then 'Energía: ' else 'Equipo caído: ' end || r.equipo || coalesce(' · ' || s.name, ''),
      'clienteId', coalesce(s.data->>'olumiCliente', ''), 'tipo', 'reclamo', 'estado', 'nuevo', 'origen', 'Ondi',
      'obra', coalesce(s.data->>'direccion', s.name, ''),
      'descripcion', coalesce(detalle, '') || case when detalle is null or detalle = '' then '' else E'\n\n' end
        || 'Alerta de Ondi: ' || r.equipo || coalesce(' (' || nullif(r.modelo, '') || ')', '') || coalesce(' · IP ' || nullif(r.ip, ''), '')
        || case when inc or luz then ' · desde ' else ' · caído desde ' end || to_char(r.desde at time zone 'America/Montevideo', 'DD/MM HH24:MI'),
      'creado', ms, 'actualizado', ms, 'ondiAlerta', r.id, 'ondiCliente', r.site_id);
  update ondi_alertas set estado = 'notificada', ticket_id = tid, ticket_numero = num, por = auth.uid(), actualizado = now() where id = a;
  insert into ondi_actividad (org_id, site_id, user_id, email, que, detalle)
    values (r.org_id, r.site_id, auth.uid(), (select email from auth.users where id = auth.uid()), 'Ticket en Olumi', num || ' · ' || r.equipo);
  return num;
end $$;

revoke execute on function public.ondi_energia_reporte(uuid, jsonb, jsonb), public.ondi_informe_tomar(uuid, text, date) from public, anon, authenticated;
grant execute on function public.ondi_energia_reporte(uuid, jsonb, jsonb), public.ondi_informe_tomar(uuid, text, date) to service_role;

select 'listo' as ondi_1_8;
