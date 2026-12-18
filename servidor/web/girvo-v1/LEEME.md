# Girvo · web pública v1 (una noche en la tienda)

Christian, 18/12 11:45: «en la web de unity falta Girvo y habíamos hablado de subir a la web todo lo nuevo». Y 11:46: «mejorar la web que se ve
oscura de más, depende mucho del monitor».

La web de Girvo con el mismo esquema que las de Olumi, Ondi y Kliva: barra con secciones, día y noche, una historia que se cuenta bajando, secciones,
cierre y pie con el idioma. **La historia**: son las 23:41, la tienda cerró y Lucía escribe por WhatsApp. El dibujo del flujo (el mismo que arma la
app: llega un WhatsApp → esperar que termine → agente → pedir tu aprobación → responder → guardar en la memoria; y «Si falla» → avisarme) queda
quieto al costado y cada capítulo prende su paso: el pulso viaja por el cable y abajo va el registro de la ejecución, con la hora. En la portada el
flujo corre solo, en ciclo (el «Ciclo» del ícono).

## Dónde vive

- **La web: `unitytech.uy/girvo/`** (`girvo/index.html`, indexable). **La app: `unitytech.uy/girvo/app/`** (`girvo/app/index.html`; sus archivos siguen
  en `girvo/`, por eso ahí todo va con ruta absoluta `/girvo/…`). Se eligió así (como `/olumi/` y `/olumi/app/`) porque no rompe nada:
  - `/girvo/config.js` (la configuración de la base propia que sirve nginx desde el servidor, `servidor/propio/girvo/instalar.sh`) no cambia de lugar.
  - El motor sigue leyendo `girvo/catalogo.json` y `girvo/plantillas/` de siempre. Los webhooks `/h/…` no se tocan.
  - Los enlaces viejos siguen llegando a la app: la web desvía sola `/girvo/#flujo=…`, `#conexiones`, `#agente=…` (todo `#…` que no sea una sección de
    la web) y `?nuevo=1` a `/girvo/app/` con lo mismo. `/admin/automatizacion/` desvía a `/girvo/app/`. Los avisos del motor ya mandan `/girvo/app/#…`.
  - **Quien ya entró como administrador en ese navegador** ve en la portada «Ya entraste como administrador. Abrir tu Girvo» (y el botón de la barra
    pasa a «Abrir tu Girvo»): un toque. La app anota `girvo.admin` en el navegador al confirmar que la cuenta es de administración y lo borra al salir.

## Piezas

| Archivo | Qué es |
| --- | --- |
| `pagina.html` | La página (textos en español). `{{CSS}}` y `{{JS}}` se reemplazan al armar |
| `web.css` | Estilos. Noche grafito (no negra), superficies que se despegan, aguamarina `#1FD1B2`; texto noche `#66E6D0`, día `#00715F` |
| `web.js` | El guion: las tres formas del dibujo (dos columnas en la compu, tres en tablet, columna en el teléfono con la cámara siguiendo al paso), el pulso, el registro, el ciclo de la portada, la aprobación, el riel, las pestañas de «Así se ve» y el idioma |
| `traducciones.py` | Cada texto en inglés, portugués, francés, chino e hindi → `i18n/girvo/<idioma>.json` |
| `construir.py` | Arma `girvo/index.html` y **no escribe nada si falta una traducción** (dice cuál) |
| `prueba/srv.mjs` | Servidor local con la misma CSP de `sitio.inc` (nonce en cada `<script>`) y la base de mentira para la app |
| `prueba/fotos.mjs` | Las fotos de «Así se ve» con la app de verdad y datos inventados (Casa Ejemplo, Lucía), de día y de noche → `girvo/img/*.webp`, y `girvo/og.png` |
| `prueba/web.mjs` | La prueba: 1440, 820 y 390, día y noche, seis idiomas, capítulos, contraste AA de todo texto, desbordes, botones repetidos, CSP, desvíos y administrador |

## Armar y probar

```
python3 servidor/web/girvo-v1/traducciones.py      # si cambió un texto (y subir V_DIC en construir.py)
python3 servidor/web/girvo-v1/construir.py
cd servidor/web/girvo-v1/prueba && node srv.mjs & node web.mjs      # capturas en /tmp/girvo-web/
node fotos.mjs                                                       # solo si cambió la app (subir el ?v= de las fotos en pagina.html)
```

**`girvo/index.html` no se edita a mano.** Texto nuevo = sumarlo a `traducciones.py` (si no, `construir.py` no arma).

## Lo que se cuida

- **Estado honesto**: «Hoy lo usamos puertas adentro · muy pronto para tu empresa», sin precio, «Avisame cuando salga» por correo a `hola@unitytech.uy`.
- **Solo lo que ya corre y está a la vista de todos en la app** (no lo de «Probar lo nuevo»: Tablero, «Juntar», Instagram, «¿Qué sigue?» no se nombran).
  No se promete lo que falta (acceso por cliente, conexión con cuentas de Google/Microsoft, armar flujos desde un texto).
- **No se nombran otras marcas** en los textos (ni la herramienta de la que se traen flujos). Las fotos se eligieron sin pantallas con marcas de terceros.
- **Datos inventados**: la tienda, Lucía y Casa Ejemplo. Nunca un cliente real.
- **Nunca dos botones iguales a la vista**: el de la barra aparece cuando el de la portada ya no se ve y se va cuando llega el del cierre.
- **Contraste AA** en todo texto, de día y de noche (lo mide `prueba/web.mjs`). Con «reducir movimiento» el flujo queda quieto y completo.
- Idiomas: la capa común `/idiomas.js` con el diccionario propio `/i18n/girvo/` (los de `/i18n/web/` son de una sola línea y los tocan otros equipos).
  El idioma elegido acá vale para las otras webs (`web.idioma`) y al revés.
