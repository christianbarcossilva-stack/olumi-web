-- Paso aparte del panel master · 19/12/2026 · SIN APLICAR. Que TODA función de administración de Unity Tech pida la doble verificación.
-- Hoy, con solo la contraseña de un administrador, alguien podría llamar a la base sin pasar por el panel (admin_set_plan, ondi_super_empresa,
-- auto_cambiar…): esas funciones miran is_platform_admin(), que no pregunta por el código. Este archivo la hace exigir la sesión con el código (aal2).
-- NO SE APLICA sin el «sí» de Christian y RECIÉN cuando su cuenta ya tenga la doble verificación activa: desde ese momento el Panel Unity Tech
-- de Olumi, el de Ondi, Girvo y este panel le piden el código al entrar (sin código, «tu cuenta no tiene permiso»).
-- Va después de master-1912.sql. Se puede aplicar las veces que haga falta. Probado con servidor/pruebas/admin/probar-master.sh.
-- Cómo: la función de siempre pasa a llamarse is_platform_admin_sin_codigo (no se toca por dentro) y is_platform_admin() la llama y además
-- exige aal2. Las reglas por fila que ya la nombraban (por ejemplo, quién lee kliva_licencias) siguen con la de siempre: solo LEEN, y lo que
-- cambia datos pasa por las funciones, que la buscan por nombre.
-- Para volver atrás: drop function public.is_platform_admin(); alter function public.is_platform_admin_sin_codigo() rename to is_platform_admin;
do $$ begin
  if to_regprocedure('public.is_platform_admin_sin_codigo()') is null then alter function public.is_platform_admin() rename to is_platform_admin_sin_codigo; end if;
end $$;
create or replace function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.is_platform_admin_sin_codigo(), false) and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$$;
revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated, service_role;
notify pgrst, 'reload schema';
