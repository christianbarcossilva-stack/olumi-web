-- =====================================================================
-- Olumi 1.65 (beta) · Cobro en el portal con Mercado Pago: el cliente de cada empresa paga la factura o la seña del
-- presupuesto desde su portal, y la plata entra a la cuenta de Mercado Pago DE ESA EMPRESA.
-- SIN APLICAR. NO CORRER sin el «sí» de Christian. Se puede correr más de una vez.
-- Dónde: en la base del servidor propio (psql … -f cobro-portal-1.65.sql). Va junto con la función cobro-cliente.
--
-- Qué crea (nada se borra ni se cambia de lo que hay):
--   1. cobros_mp        la conexión de cada empresa con su Mercado Pago. Las llaves van CIFRADAS por la función
--                       (AES-GCM con una clave que sale de la clave de servicio). Nadie la puede leer desde la app ni el portal:
--                       sin reglas por fila y sin permisos para anon/authenticated; solo la función (service_role).
--   2. cobros_intentos  cada pago que se armó (empresa, documento, monto, moneda, seña o saldo). Mismo encierro.
--   3. cobros_pagos     cada pago aprobado, UNA vez (el número de pago de Mercado Pago es la llave): si el aviso llega
--                       repetido, no se anota dos veces. Mismo encierro.
--   4. cobro_mp_doc()   anota el cobro en la factura o el presupuesto de un solo golpe (sin pisar lo que el equipo esté
--                       cambiando), o marca «pago en proceso», o prende/apaga config/empresa.mpCobros. Solo service_role.
--   5. la tarea diaria «cobro-cliente-renovar» (11:23 UTC) que renueva las llaves de «Conectar» antes de que venzan.
-- =====================================================================

create table if not exists public.cobros_mp (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  modo text not null check (modo in ('oauth', 'token')),
  access_token text not null,          -- cifrado (v1.iv.datos)
  refresh_token text,                  -- cifrado; solo con «Conectar» (oauth)
  expira timestamptz,                  -- oauth: 180 días; la función lo renueva 30 días antes
  mp_user_id text,
  cuenta text,                         -- el apodo de la cuenta, para mostrar «Conectado a …»
  por uuid,                            -- quién la conectó
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists cobros_mp_vendedor on public.cobros_mp (mp_user_id);

create table if not exists public.cobros_intentos (
  id text primary key,                 -- = external_reference de Mercado Pago
  org_id uuid not null references public.orgs(id) on delete cascade,
  col text not null check (col in ('facturas', 'presupuestos')),
  doc_id text not null,
  monto numeric not null,
  moneda text not null check (moneda in ('UYU', 'USD')),
  concepto text not null check (concepto in ('saldo', 'sena')),
  pref_id text,
  estado text not null default 'creado',   -- creado · en_proceso · rechazado · aprobado · error
  mp_payment_id text,
  por uuid,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists cobros_intentos_doc on public.cobros_intentos (org_id, col, doc_id);

create table if not exists public.cobros_pagos (
  mp_id text primary key,
  org_id uuid not null references public.orgs(id) on delete cascade,
  intento text references public.cobros_intentos(id) on delete set null,
  estado text not null,                -- approved · refunded · charged_back
  monto numeric not null,
  moneda text not null,
  creado timestamptz not null default now()
);

-- Encierro: reglas por fila prendidas y SIN ninguna regla = nadie de afuera lee ni escribe. Solo la función (service_role).
alter table public.cobros_mp enable row level security;
alter table public.cobros_intentos enable row level security;
alter table public.cobros_pagos enable row level security;
revoke all on public.cobros_mp, public.cobros_intentos, public.cobros_pagos from public, anon, authenticated;
grant all on public.cobros_mp, public.cobros_intentos, public.cobros_pagos to service_role;

-- Anota en un documento de la empresa, de un solo golpe:
--   cobro  → se suma a data.cobros (si ese número de pago ya está, no se repite)
--   poner  → claves que se agregan o cambian (p. ej. {"mpPago": {...}} o {"mpCobros": {...}})
--   sacar  → claves que se quitan (p. ej. {mpPago} cuando el pago entró)
create or replace function public.cobro_mp_doc(o uuid, c text, i text, cobro jsonb, poner jsonb, sacar text[])
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if c not in ('facturas', 'presupuestos', 'config') or (c = 'config' and i <> 'empresa') then raise exception 'documento_no_permitido'; end if;
  update docs set data = ((case
        when cobro is null then data
        when exists (select 1 from jsonb_array_elements(case when jsonb_typeof(data->'cobros') = 'array' then data->'cobros' else '[]'::jsonb end) e
                     where e->>'mp' = cobro->>'mp') then data
        else jsonb_set(data, '{cobros}', (case when jsonb_typeof(data->'cobros') = 'array' then data->'cobros' else '[]'::jsonb end) || jsonb_build_array(cobro))
      end) || coalesce(poner, '{}'::jsonb)) - coalesce(sacar, '{}'::text[]),
      updated_at = now()
  where org_id = o and col = c and id = i;
  if found then return true; end if;
  if c = 'config' and poner is not null then
    insert into docs (org_id, col, id, data, updated_at) values (o, 'config', 'empresa', poner, now());
    return true;
  end if;
  return false;
end $$;
revoke all on function public.cobro_mp_doc(uuid, text, text, jsonb, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.cobro_mp_doc(uuid, text, text, jsonb, jsonb, text[]) to service_role;

-- 5. Tarea diaria (como cobro-avisos): renovar las llaves de «Conectar con Mercado Pago» antes de que venzan
--    (duran 180 días; la función renueva las que vencen en menos de 30). Por adentro, sin salir a internet.
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule(jobname) from cron.job where jobname = 'cobro-cliente-renovar';
select cron.schedule('cobro-cliente-renovar', '23 11 * * *', $c$select net.http_post(url := 'http://api-gw:8000/functions/v1/cobro-cliente',
  headers := '{"content-type":"application/json"}'::jsonb, body := '{"accion":"renovar"}'::jsonb)$c$);

notify pgrst, 'reload schema';
