# Reglas para publicar Olumi

1. **Todo cambio nuevo va primero a pruebas**: `unitytech.uy/olumi/beta/` (carpeta `olumi/beta/`). Usa los datos reales, muestra la franja "Versión de prueba" y las funciones marcadas como en prueba (`enPrueba()`, por ejemplo En vivo) solo se ven ahí.
2. **Christian (o Giancarlo) lo prueba** en compu y celular. Si está bien, dice "aprobado".
3. **Recién ahí se pasa a la app de los clientes**: `unitytech.uy/olumi/app/` (carpeta `olumi/app/`), y a la Mac para iPhone/Android.
4. **Días de publicación**: martes y jueves, no a la noche ni el fin de semana. Arreglos urgentes de un error, cuando haga falta.
5. **Nada a medio terminar en la app de los clientes**: si una función no está pulida, queda detrás de `enPrueba()` o de un extra (`has('...')`).
6. Cada publicación a clientes lleva una línea en "Novedades" (LEEME) con lo que cambió para ellos.
7. Al pasar a clientes se actualiza `olumi/app/version.json` (versión y fecha): la página de descargas lo muestra. Después se arma la versión de iPhone y Android con el mismo número.

## Cómo se pasa la beta a clientes (desde la 1.61, 17/12)
- `python3 servidor/olumi_pase.py VERSION CACHE` (por ejemplo `python3 servidor/olumi_pase.py 1.61 57`): arma `olumi/app/` desde `olumi/beta/`. **`olumi/app/` no se edita a mano.**
  El index es el mismo de la beta (la app se da cuenta sola por la dirección); cambian la versión que informa, la caché del `sw.js` (`olumi-app-vNN`, siempre una nueva), el `manifest`, `version.json`, y no van `demo-cliente.html` ni `avatares.html`.
- **Llaves** arriba de `servidor/olumi_pase.py` (cada una se cambia ahí y se vuelve a correr el pase con caché nueva):
  - `TERCERIZADAS = True` (prendida el 17/12, con `servidor/supabase/tercerizadas-1.61.sql` aplicado).
  - `WA_AVISOS = False` (20/12): los avisos automáticos de la visita por WhatsApp (1.63) no salen; Ajustes dice «falta activarlos». WhatsApp → Olumi está en pausa (Christian, 19/12): se prende solo con su sí.
  - `COBRO_PORTAL = False` (20/12): sin «Pagar» en el portal ni «Link de pago» (el portal muestra los datos para transferir). Se prende después de cargar las claves `MP_COBROS_*` con `ut clave` y probar un pago.
- La demo con datos inventados (`olumi/beta/demo-cliente.html`, el portal como lo ve un cliente) la arma `servidor/olumi_demo.py` (el pase la arma solo). Datos en `servidor/olumi-demo/datos.json`, nunca nombres reales.
- Después del pase: las copias para iPhone y Android con el mismo número.

## Regla de calidad (Christian, 7/11)
- La meta es **la mejor app y el mejor software del rubro, y a la vez el más seguro**.
- Código lo más corto y eficiente posible: nada escrito de más, nada repetido, sin líneas que sobren; si algo se puede hacer igual de bien con menos, se acorta.
- Ninguna optimización puede bajar la calidad, la seguridad ni romper lo que ya anda: se prueba antes y después.
- Revisión completa del código: martes 10/11, antes de pasar la beta a clientes.

## Direcciones (quedan fijas, decisión de Christian 7/11) — todas piden usuario y contraseña
- **unitytech.uy/olumi/app/** → Olumi para clientes.
- **unitytech.uy/olumi/beta/** → Olumi en pruebas anticipadas; pasa a clientes solo cuando Christian lo decide.
- **unitytech.uy/ondi/app/** → Ondi para clientes (hoy todavía es la demo sin cuentas; pasa a pedir contraseña cuando la beta de Ondi se apruebe).
- **unitytech.uy/ondi/beta/** → Ondi en pruebas anticipadas.
- unitytech.uy/olumi/ y unitytech.uy/ondi/ siguen siendo las páginas de cada producto (ventas, planes, descargas).

## Páginas web (unitytech.uy, /olumi/, /ondi/)
- Todas usan el estilo común `familia.css` + `familia.js` (raíz del sitio): letra del sistema, nav global "Unity Tech · Olumi · Ondi", nav de cada producto, botones píldora, modo claro/oscuro (sigue al equipo, con botón ◐ que se recuerda en `ut.theme`).
- Cada producto define solo sus colores en su página: `--acc` (botón), `--acc-2` (acento en oscuro), `--acc-ink` (texto sobre el botón), `--acc-t` (acento para texto).
- Si se cambia `familia.css`, subir el `?v=` en todas las páginas para que llegue enseguida.
- La Oficina viva vive en `olumi/oficina/` y se embebe con `?embed=1` (recibe el tema y avisa su alto).
- Darvi (antes Estiba) está en pausa desde el 18/11: fuera de línea y sin vínculo con las otras apps (ver README).
- **La página de Olumi (`olumi/index.html`) se arma, no se edita a mano** (desde el 26/11): fuentes, armado y pruebas en `servidor/web/olumi-v7/` (ver su `LEEME.md`). Para cambiar una tarjeta, un precio o una pregunta se edita `base-v6.html` ahí y se corre `construir.py`.
- La oficina de ejemplo de la web (la página de Olumi y la portada) es la escena `motor/escenas/olumi-web-v7.json`. Si se cambia, se le cambia el nombre (el navegador la guarda).
- Regla del sitio: nada de nombres reales de clientes en lo público.
