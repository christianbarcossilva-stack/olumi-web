# servidor/supabase · la historia de la base (ya no hay Supabase en la nube)

Desde el 9/12/2026 la base es propia (`unitytech.uy/base`, en el servidor de Unity Tech). Esta carpeta queda como historia.

- **Los `.sql`** son los cambios de la base en el orden en que se corrieron (ya están todos aplicados en la base propia).
  Un cambio nuevo se escribe acá con su número de versión y se corre en la base propia. **Siempre con sus permisos escritos**
  (`revoke … from public, anon, authenticated` y `grant` a quien corresponda): ver `servidor/propio/LEEME.md`.
- **Pendientes de aplicar (17/12/2026):** `seguridad-1.66.sql` (sesiones abiertas, códigos de rescate y aviso de equipo nuevo: se puede
  correr cuando se quiera, las betas andan igual antes y después) y `mfa-datos-1.66.sql` (la base exige la doble verificación para los datos:
  recién cuando todas las apps pidan el código al entrar; reemplaza a `mfa-1.51.sql`, que no se corre). Se prueban sin la base de verdad con
  `bash servidor/pruebas/seguridad/probar-sql.sh`. La función nueva `ingreso-aviso` (el correo) se instala con `funciones.sh`.
- **Pendiente de aplicar (19/12/2026):** `admin-1912.sql`, para el panel de administración (`unitytech.uy/admin/`): registro de quién hizo qué,
  lista única de empresas de Olumi, Ondi y Kliva, cobros de todas juntas y los días de gracia editables (los deja en 21, lo pedido: más de 20).
  El panel anda sin esto y dice «falta activar». Se prueba sin la base de verdad con `bash servidor/pruebas/admin/probar-sql.sh`.
- **Pendiente de aplicar (19/12/2026):** `sincro-1912.sql`, la Sincronía (paso 1): el buzón común de las apps (`ut_eventos`), el contador de
  tickets sin números repetidos (sigue desde el más alto que haya, Odoo incluido), el ticket automático de Ondi a la hora de caído y «Tus apps».
  Las betas andan sin esto y dicen «falta activar». Se prueba sin la base de verdad con `bash servidor/pruebas/sincro/probar-sql.sh`.
  Después de aplicarlo hay que reinstalar Girvo (el cartero está en `servidor/automatizacion/sincro.mjs`).
- **Pendiente de aplicar (19/12/2026):** `master-1912.sql`, el panel master (`unitytech.uy/admin/`): Flujo (lo trancado de la Sincronía, Girvo,
  entradas, Mercado Pago, Ondi, Kliva y tareas de la base), «Qué le pasó» de cada empresa, el rescate (reintentar, freno general, Sincronía por
  empresa, pausar un flujo de Girvo) con el código del teléfono de hace menos de 5 minutos, el aviso de cada entrada y el registro que no se borra.
  **Va después de `admin-1912.sql` y `sincro-1912.sql`.** Trae LA LÍNEA `sincro_solo_unitytech` (la Sincronía la prende solo Unity Tech mientras
  no exista el cobro). Después: `funciones.sh` (cambiaron `ingreso-aviso` y `kliva-licencia`). Se prueba con `bash servidor/pruebas/admin/probar-master.sh`.
  Aparte y opcional, **recién cuando la cuenta de Christian tenga la doble verificación**: `master-aal2-1912.sql` (toda función de administración
  pide la sesión con el código, no solo las del panel master).
- **Las funciones del servidor ya no están acá.** Viven en `servidor/propio/base/funciones/<nombre>/index.ts` y se instalan con
  `bash /srv/unitytech/base/funciones.sh`. Las copias `.ts` que había en esta carpeta eran más viejas que lo publicado y se
  borraron el 12/12 para que nadie arregle una función en el lugar equivocado (quedan en la historia de git).
- `ondi-plano-ia.ts` y `ondi-probar.ts` **nunca se publicaron** (ni en Supabase ni en la base propia), aunque la app de Ondi las
  nombra. Cuando se quieran prender, se pasan a `servidor/propio/base/funciones/` con sus claves.
- `ONDI-LEEME.md` cuenta cómo se puso en marcha Ondi en Supabase: vale como historia, no como instrucciones.
