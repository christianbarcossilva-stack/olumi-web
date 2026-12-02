-- Ondi 1.6 · puertos en vivo: el integrador lee los switches y routers por SNMP (solo lectura) y reporta cada 5 minutos
-- el estado de cada puerto, el tráfico, los errores, los vecinos (LLDP/CDP) y las MAC que ve. Va después de ondi-1.5.sql.
-- La comunidad SNMP se guarda en ondi_secretos (kind 'snmp', scope = cliente): la app no la puede leer, solo cambiarla.
-- Se puede correr más de una vez.

-- ---------- comunidad SNMP por cliente ----------
alter table public.ondi_secretos drop constraint if exists ondi_secretos_kind_check;
alter table public.ondi_secretos add constraint ondi_secretos_kind_check
  check (kind in ('unifi', 'meraki', 'omada', 'mikrotik', 'cisco', 'tplink', 'hikvision', 'dahua', 'intelbras', 'honeywell', 'agente', 'snmp'));

create or replace function public.ondi_set_snmp(o uuid, s text, comunidad text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare k text := trim(coalesce(comunidad, ''));
begin
  if not public.ondi_editor(o) then raise exception 'sin_permiso'; end if;
  if not exists (select 1 from ondi_sites where org_id = o and id = s) then raise exception 'sin_cliente'; end if;
  if k = '' then delete from ondi_secretos where org_id = o and scope = s and kind = 'snmp'; return false; end if;
  if length(k) > 64 or k ~ '[[:cntrl:]]' then raise exception 'comunidad_invalida'; end if;
  insert into ondi_secretos (org_id, scope, kind, value, hint, updated_by, updated_at)
    values (o, s, 'snmp', k, null, auth.uid(), now())
    on conflict (org_id, scope, kind) do update set value = excluded.value, hint = null, updated_by = excluded.updated_by, updated_at = now();
  return true;
end $$;
revoke execute on function public.ondi_set_snmp(uuid, text, text) from anon, public;
grant execute on function public.ondi_set_snmp(uuid, text, text) to authenticated;

-- si el cliente tiene comunidad cargada (sin mostrarla) y cuándo se cambió
create or replace function public.ondi_snmp_hay(o uuid, s text) returns timestamptz
language sql stable security definer set search_path = public as $$
  select updated_at from ondi_secretos where org_id = o and scope = s and kind = 'snmp'
    and (public.ondi_staff(o) or public.ondi_viewer(o, s) or public.ondi_super());
$$;
revoke execute on function public.ondi_snmp_hay(uuid, text) from anon, public;
grant execute on function public.ondi_snmp_hay(uuid, text) to authenticated;

-- ---------- lo que se leyó de cada switch ----------
create table if not exists public.ondi_snmp (
  org_id uuid not null,
  site_id text not null,
  eq_id text not null,                 -- ondi_equipos.id
  ok boolean not null default false,
  error text,
  sys jsonb not null default '{}'::jsonb, -- nombre, descripción, lugar, desde cuándo está prendido
  arp jsonb not null default '{}'::jsonb, -- MAC → IP (si el equipo la tiene)
  at timestamptz not null default now(),
  primary key (org_id, site_id, eq_id)
);

-- estado actual de cada puerto (una fila por interfaz)
create table if not exists public.ondi_puertos (
  org_id uuid not null,
  site_id text not null,
  eq_id text not null,
  if_index int not null,
  nombre text, descr text, alias text,
  tipo int, fisico boolean not null default false,
  adm smallint, op smallint,           -- 1 arriba · 2 abajo (IF-MIB)
  vel bigint,                          -- Mb/s
  in_bps double precision, out_bps double precision,
  err bigint,                          -- errores nuevos en la última lectura
  poe boolean,
  cambio timestamptz,                  -- desde cuándo está así
  vecinos jsonb not null default '[]'::jsonb,
  macs jsonb not null default '[]'::jsonb,
  nmacs int not null default 0,
  at timestamptz not null default now(),
  primary key (org_id, site_id, eq_id, if_index)
);

-- historia del tráfico: una fila cada 5 minutos por puerto arriba; se guarda 30 días
create table if not exists public.ondi_trafico (
  org_id uuid not null,
  site_id text not null,
  eq_id text not null,
  if_index int not null,
  at timestamptz not null,
  in_bps real, out_bps real, err int
);
create index if not exists ondi_trafico_k on public.ondi_trafico (org_id, site_id, eq_id, if_index, at);
create index if not exists ondi_trafico_at on public.ondi_trafico (at);

do $$ declare t text; begin
  foreach t in array array['ondi_snmp', 'ondi_puertos', 'ondi_trafico'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_ver', t);
    execute format('create policy %I on public.%I for select using (public.ondi_staff(org_id) or public.ondi_viewer(org_id, site_id) or public.ondi_super())', t || '_ver', t);
  end loop;
end $$;

-- limpieza diaria de la historia vieja
create or replace function public.ondi_trafico_limpiar() returns int
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  delete from ondi_trafico where at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.ondi_trafico_limpiar() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule('ondi-trafico') where exists (select 1 from cron.job where jobname = 'ondi-trafico');
  perform cron.schedule('ondi-trafico', '17 4 * * *', 'select public.ondi_trafico_limpiar()');
exception when others then raise notice 'pg_cron no está: la historia de tráfico no se limpia sola';
end $$;

-- 02/12: la VLAN sin etiqueta de cada puerto (PVID) y su nombre, como los tiene el switch
alter table public.ondi_puertos add column if not exists vlan int;
alter table public.ondi_puertos add column if not exists vlan_n text;

select 'listo' as ondi_1_6;
