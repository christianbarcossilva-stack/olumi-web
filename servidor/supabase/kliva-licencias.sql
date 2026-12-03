-- Licencias de Kliva en línea (3/12/2026). La usa la función kliva-licencia.
-- Cada fila es una licencia firmada. «clave» es el enlace secreto del cliente (unitytech.uy/kliva/licencia/?c=…):
-- al renovar, la licencia nueva hereda la clave y la anterior pasa a «reemplazada», así el enlace siempre muestra la vigente.
create table if not exists public.kliva_licencias (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.orgs(id) on delete set null,
  cliente text not null,
  plan text not null,
  equipos int not null check (equipos between 1 and 5000),
  hasta timestamptz,
  estado text not null default 'activa' check (estado in ('activa', 'reemplazada', 'anulada')),
  licencia text not null,
  licencia_id text,
  clave text not null unique default encode(extensions.gen_random_bytes(32), 'hex'),
  origen text not null default 'panel' check (origen in ('panel', 'pago')),
  emitida_por uuid,
  email text,
  pais text,
  prospecto_id uuid references public.ventas_prospectos(id) on delete set null,
  notas text,
  enviada_en timestamptz,
  creado timestamptz not null default now()
);
create index if not exists kliva_licencias_org on public.kliva_licencias (org_id) where estado = 'activa';
alter table public.kliva_licencias enable row level security;
drop policy if exists kliva_licencias_leer on public.kliva_licencias;
create policy kliva_licencias_leer on public.kliva_licencias for select using (
  public.is_platform_admin()
  or exists (select 1 from public.members m where m.org_id = kliva_licencias.org_id
             and m.user_id = auth.uid() and m.role in ('owner', 'admin'))
);
comment on table public.kliva_licencias is 'Licencias de Kliva emitidas en línea (función kliva-licencia). clave = enlace secreto del cliente; solo escribe el servidor.';

-- La clave privada que firma las licencias vive en la bóveda; solo el servidor la lee.
create or replace function public.kliva_clave_firma(nueva text default null) returns text
language plpgsql security definer set search_path to 'public' as $$
declare v text;
begin
  select decrypted_secret into v from vault.decrypted_secrets where name = 'kliva_clave_firma' limit 1;
  if v is null and nueva is not null then
    perform vault.create_secret(nueva, 'kliva_clave_firma', 'Clave privada que firma las licencias de Kliva (función kliva-licencia)');
    v := nueva;
  end if;
  return v;
end $$;
revoke all on function public.kliva_clave_firma(text) from public, anon, authenticated;
grant execute on function public.kliva_clave_firma(text) to service_role;
