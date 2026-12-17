-- =====================================================================
-- Olumi 1.66 y Ondi · La base EXIGE la doble verificación para los datos. Reemplaza a mfa-1.51.sql (que nunca se aplicó).
-- SIN APLICAR. Se puede correr más de una vez. Va DESPUÉS de seguridad-1.66.sql (usa su mfa_ok()).
--
-- Quien tiene la doble verificación activada solo lee y escribe con la sesión verificada (aal2): si alguien entra solo con
-- la contraseña, la base no le da nada. Quien no la tiene, sigue igual.
--
-- CUÁNDO CORRERLO: cuando TODAS las apps que entran con estas cuentas pidan el código al entrar. Hoy:
--   · Olumi web (beta y clientes) y portal: sí, desde la 1.51.
--   · Ondi beta: sí, desde el 17/12. Ondi oficial (/ondi/app/): recién cuando se pase la beta (servidor/ondi_pase.py).
--   · Olumi y Ondi del iPhone: con la versión armada desde estas betas o después.
-- Si se corre antes, alguien con doble verificación que abra Ondi oficial o una app vieja del iPhone ve todo vacío.
--
-- Qué hace:
--   1. Una regla «restrictiva» mfa_ok() en cada tabla de public con reglas por fila, y en los archivos (storage.objects).
--      Alcanza también al tiempo real (avisos en vivo), que usa las mismas reglas.
--   2. mfa_pre(): la base la corre antes de cada pedido de la app (PostgREST «db-pre-request»). Frena también a las funciones
--      que leen datos por su cuenta (las «security definer», que no miran las reglas por fila). Deja pasar solo lo necesario
--      para entrar con un código de rescate.
-- Para volver atrás: «alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';» y borrar las
-- reglas «mfa» (drop policy mfa on …).
-- =====================================================================

do $$
declare t record;
begin
  for t in select c.oid::regclass as tabla from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where c.relkind in ('r', 'p') and c.relrowsecurity and (n.nspname = 'public' or (n.nspname = 'storage' and c.relname = 'objects'))
  loop
    execute format('drop policy if exists mfa on %s', t.tabla);
    execute format('create policy mfa on %s as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok())', t.tabla);
  end loop;
end $$;

create or replace function public.mfa_pre() returns void
language plpgsql set search_path = '' as $$   -- sin «security definer»: current_user tiene que ser el de cada pedido
begin
  if current_user = 'authenticated' and not public.mfa_ok()
     and coalesce(current_setting('request.path', true), '') not in ('/rpc/mfa_rescate_usar', '/rpc/mfa_rescate_estado') then
    raise sqlstate 'PT403' using message = 'mfa_requerida', detail = 'Falta el código de la doble verificación.';
  end if;
end $$;
revoke all on function public.mfa_pre() from public, anon, authenticated;
grant execute on function public.mfa_pre() to anon, authenticated, service_role;   -- PostgREST la llama con el rol de cada pedido

alter role authenticator set pgrst.db_pre_request to 'public.mfa_pre';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
