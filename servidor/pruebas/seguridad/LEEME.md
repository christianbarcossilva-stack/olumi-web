# Pruebas de la seguridad de las cuentas (Olumi y Ondi beta, 17/12/2026)

Nada de esto toca la base de verdad: todo es simulado y los datos son inventados. Desde la raíz del repositorio:

| Comando | Qué prueba |
|---|---|
| `bash servidor/pruebas/seguridad/probar-sql.sh` | `servidor/supabase/seguridad-1.66.sql` y `mfa-datos-1.66.sql` en un Postgres vacío (con `base-falsa.sql`, lo mínimo de la base de cuentas): sesiones, códigos de rescate, aviso de equipo nuevo, quién puede llamar qué y la exigencia de la doble verificación. |
| `node servidor/pruebas/seguridad/olumi.js` | Olumi beta en 1440, 820 y 390 (`ANCHOS`, `TEMAS`, `CAP=carpeta` para capturas): Ajustes → Seguridad, activar con códigos de rescate, equipos, lo que elige la empresa, «¿Seguís ahí?», cierre por inactividad, entrar con el código o con uno de rescate, aviso de equipo nuevo, obligatoria para todos y sin el SQL nuevo. |
| `node servidor/pruebas/seguridad/ondi.js` | Lo mismo en Ondi beta, más «Mantener abierto» en el Panel (pantalla de monitoreo). |

`cuentas-falsas.js` simula la base de cuentas (el código bueno del teléfono es 123456 y hay 10 códigos de rescate fijos).
Olumi usa la base simulada de `servidor/pruebas/idiomas/`; Ondi, `ondi-base.js`.
