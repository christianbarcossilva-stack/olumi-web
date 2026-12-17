-- =====================================================================
-- Olumi 1.66 y Ondi (betas) · Seguridad de las cuentas: sesiones abiertas, códigos de rescate y aviso de equipo nuevo.
-- Pendientes B4 del plan de seguridad (17/12/2026). SIN APLICAR. Se puede correr más de una vez.
-- Dónde: en la base del servidor propio (psql … -f seguridad-1.66.sql). Después, la foto de permisos (permisos.sql y
-- permisos.huella) se pone al día como en el commit 0e12b7c.
--
-- Se puede correr cuando se quiera: las betas andan igual antes y después. Mientras no esté, en Ajustes → Seguridad
-- no aparece la lista de equipos ni los códigos de rescate (sí «Cerrar sesión en los otros equipos», que es de la base de cuentas).
-- NO cambia quién lee qué datos: eso es mfa-datos-1.66.sql, aparte y con su propia condición.
--
-- Qué crea (nada se borra ni se cambia de lo que hay):
--   1. mfa_ok()                 ¿esta sesión puede tocar cosas sensibles? (la misma de mfa-1.51.sql, que no se aplicó)
--   2. mis_sesiones()           los equipos donde la cuenta tiene la sesión abierta (y si es un equipo nuevo) · cerrar_sesion(id) cierra uno
--   3. mfa_rescate (tabla)      10 códigos de rescate por cuenta, guardados como huella (bcrypt), atados al factor activo
--      mfa_rescate_crear()      códigos nuevos (pide la sesión verificada con el código del teléfono, aal2)
--      mfa_rescate_estado()     cuántos quedan · mfa_rescate_usar(codigo) entra con uno: apaga la doble verificación
--                               para volver a activarla con el teléfono nuevo (5 errores seguidos: 15 minutos de espera)
--   4. equipos_conocidos y ingresos_aviso (tablas) y el disparador ingreso_anotar en auth.sessions: cuando una cuenta entra
--      desde un equipo que nunca usó, le pide a la función ingreso-aviso que mande el correo. Si la función o el correo
--      no están, no pasa nada: la entrada nunca se frena. ingreso_aviso_datos() solo la llama esa función (service_role).
-- Las tablas nuevas no tienen reglas por fila ni permisos para anon/authenticated: solo se usan por estas funciones.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net;

-- 1. ¿Puede tocar cosas sensibles? Sí con la sesión verificada (aal2) o si la cuenta no tiene doble verificación.
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;

-- 2. Sesiones abiertas de la propia cuenta. Primero, los equipos que ya usó cada cuenta y los avisos de ingreso (los usa también el punto 4)
create table if not exists public.equipos_conocidos (
  user_id uuid not null references auth.users (id) on delete cascade,
  huella text not null,                 -- equipo_huella(navegador)
  equipo text,
  sesion uuid,                          -- la sesión con la que se estrenó
  primero timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  primary key (user_id, huella)
);
create table if not exists public.ingresos_aviso (
  sesion uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  creado timestamptz not null default now(),
  avisado timestamptz
);
alter table public.equipos_conocidos enable row level security;
alter table public.ingresos_aviso enable row level security;
revoke all on public.equipos_conocidos, public.ingresos_aviso from public, anon, authenticated;

-- la huella de un equipo: navegador y sistema sin números de versión (una actualización de Chrome no es un equipo nuevo)
create or replace function public.equipo_huella(ua text) returns text
language sql immutable set search_path = '' as $$ select md5(regexp_replace(lower(coalesce(ua, '')), '[0-9._]+', '', 'g')) $$;

-- las sesiones (la más usada primero) y cerrar una que no sea esta
drop function if exists public.mis_sesiones();
create function public.mis_sesiones()
returns table (id uuid, creada timestamptz, usada timestamptz, equipo text, ip text, verificada boolean, actual boolean, nuevo boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.created_at, greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc'), left(s.user_agent, 300),
         host(s.ip), s.aal::text = 'aal2', s.id::text = auth.jwt() ->> 'session_id',
         -- «nuevo»: con esta sesión se estrenó ese equipo, y la cuenta ya había entrado desde otro (lo mismo que dispara el correo)
         coalesce(exists (select 1 from public.equipos_conocidos k where k.user_id = s.user_id and k.primero < e.primero), false)
    from auth.sessions s
    left join public.equipos_conocidos e on e.user_id = s.user_id and e.sesion = s.id
   where s.user_id = auth.uid() and (s.not_after is null or s.not_after > now()) and public.mfa_ok()
   order by 3 desc limit 30;
$$;

create or replace function public.cerrar_sesion(s uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.mfa_ok() then return false; end if;
  delete from auth.sessions where id = s and user_id = auth.uid() and id::text is distinct from auth.jwt() ->> 'session_id';
  return found;   -- sus «pases» para renovar se borran con ella: ese equipo sale en cuanto vence su llave (una hora como mucho)
end $$;

-- 3. Códigos de rescate
create table if not exists public.mfa_rescate (
  user_id uuid primary key references auth.users (id) on delete cascade,
  factor_id uuid not null,              -- valen solo mientras siga activa esa doble verificación
  huellas text[] not null,              -- bcrypt de cada código; el código no se guarda
  creado timestamptz not null default now(),
  fallas int not null default 0,
  frenado_hasta timestamptz
);
alter table public.mfa_rescate enable row level security;
revoke all on public.mfa_rescate from public, anon, authenticated;

-- 10 códigos «xxxxx-xxxxx» (50 bits cada uno, letras de Crockford: sin i, l, o ni u para no confundirlas). Reemplazan a los anteriores.
create or replace function public.mfa_rescate_crear() returns text[]
language plpgsql volatile security definer set search_path = '' as $$
declare f uuid; b bytea; x text; c text[] := '{}'; h text[] := '{}'; a constant text := '0123456789abcdefghjkmnpqrstvwxyz';
begin
  if auth.uid() is null or coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then raise exception 'mfa_aal2'; end if;
  select id into f from auth.mfa_factors where user_id = auth.uid() and status = 'verified' order by created_at limit 1;
  if f is null then raise exception 'mfa_sin_factor'; end if;
  for i in 1..10 loop
    b := extensions.gen_random_bytes(10); x := '';
    for j in 0..9 loop x := x || substr(a, 1 + get_byte(b, j) % 32, 1); end loop;
    c := c || (left(x, 5) || '-' || right(x, 5));
    h := h || extensions.crypt(x, extensions.gen_salt('bf', 8));
  end loop;
  insert into public.mfa_rescate (user_id, factor_id, huellas) values (auth.uid(), f, h)
    on conflict (user_id) do update set factor_id = excluded.factor_id, huellas = excluded.huellas, creado = now(), fallas = 0, frenado_hasta = null;
  return c;
end $$;

create or replace function public.mfa_rescate_estado() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('quedan', coalesce(array_length(r.huellas, 1), 0), 'creado', r.creado)
    from public.mfa_rescate r join auth.mfa_factors f on f.id = r.factor_id and f.status = 'verified'
   where r.user_id = auth.uid();
$$;

-- Entrar con un código (sesión con la contraseña, aal1). Si sirve: se gasta, y la doble verificación queda apagada para
-- activarla de nuevo con el teléfono nuevo (los demás códigos dejan de valer). Si la empresa la exige, la app la pide enseguida.
create or replace function public.mfa_rescate_usar(codigo text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r public.mfa_rescate; x text := translate(lower(regexp_replace(coalesce(codigo, ''), '[^0-9A-Za-z]', '', 'g')), 'ilo', '110');
begin
  if auth.uid() is null then return false; end if;
  select * into r from public.mfa_rescate where user_id = auth.uid() for update;
  if r.user_id is null or not exists (select 1 from auth.mfa_factors where id = r.factor_id and status = 'verified') then return false; end if;
  if r.frenado_hasta > now() then raise exception 'demasiados_intentos'; end if;
  if length(x) = 10 then
    for i in 1..coalesce(array_length(r.huellas, 1), 0) loop
      if extensions.crypt(x, r.huellas[i]) = r.huellas[i] then
        delete from public.mfa_rescate where user_id = auth.uid();
        delete from auth.mfa_factors where user_id = auth.uid();
        return true;
      end if;
    end loop;
  end if;
  update public.mfa_rescate set fallas = case when fallas >= 4 then 0 else fallas + 1 end,
         frenado_hasta = case when fallas >= 4 then now() + interval '15 minutes' end
   where user_id = auth.uid();
  return false;
end $$;

-- 4. Aviso de ingreso desde un equipo nuevo (las tablas están arriba, con las sesiones)
create or replace function public.ingreso_anotar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare h text; habia boolean; nuevo boolean;
begin
  if new.user_agent is null or (tg_op = 'UPDATE' and old.user_agent is not null) then return new; end if;
  h := public.equipo_huella(new.user_agent);
  habia := exists (select 1 from public.equipos_conocidos where user_id = new.user_id);
  insert into public.equipos_conocidos (user_id, huella, equipo, sesion) values (new.user_id, h, left(new.user_agent, 300), new.id)
    on conflict (user_id, huella) do update set ultimo = now() returning (xmax = 0) into nuevo;
  if nuevo and habia then   -- la primera vez de la cuenta no se avisa: no hay con qué comparar
    delete from public.ingresos_aviso where creado < now() - interval '30 days';
    insert into public.ingresos_aviso (sesion, user_id) values (new.id, new.user_id) on conflict do nothing;
    perform net.http_post(url := 'http://api-gw:8000/functions/v1/ingreso-aviso', headers := '{"content-type":"application/json"}'::jsonb,
      body := jsonb_build_object('sesion', new.id), timeout_milliseconds := 10000);
  end if;
  return new;
exception when others then return new;   -- nunca frena una entrada
end $$;
drop trigger if exists ingreso_anotar on auth.sessions;
create trigger ingreso_anotar after insert or update of user_agent on auth.sessions
  for each row execute function public.ingreso_anotar();

-- Lo que necesita el correo, UNA vez por sesión y solo en los 15 minutos después de entrar (la función no puede repetir avisos).
create or replace function public.ingreso_aviso_datos(s uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r jsonb;
begin
  update public.ingresos_aviso set avisado = now() where sesion = s and avisado is null and creado > now() - interval '15 minutes';
  if not found then return null; end if;
  select jsonb_build_object('email', u.email, 'nombre', u.raw_user_meta_data ->> 'name', 'equipo', x.user_agent, 'ip', host(x.ip), 'cuando', x.created_at)
    into r from auth.sessions x join auth.users u on u.id = x.user_id where x.id = s;
  return r;
end $$;

-- permisos escritos (servidor/propio/LEEME.md)
revoke all on function public.mfa_ok(), public.equipo_huella(text), public.mis_sesiones(), public.cerrar_sesion(uuid), public.mfa_rescate_crear(),
  public.mfa_rescate_estado(), public.mfa_rescate_usar(text), public.ingreso_anotar(), public.ingreso_aviso_datos(uuid)
  from public, anon, authenticated;
grant execute on function public.mfa_ok(), public.mis_sesiones(), public.cerrar_sesion(uuid), public.mfa_rescate_crear(),
  public.mfa_rescate_estado(), public.mfa_rescate_usar(text) to authenticated;
grant execute on function public.ingreso_aviso_datos(uuid) to service_role;

notify pgrst, 'reload schema';
