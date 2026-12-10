# Video de presentación de Ondi

Graba el editor real, cuadro por cuadro, con datos inventados (el rack de prueba de `../motor` y `mapeo-video.xlsx`).

- `node marca.js intro` y `node marca.js cierre`: apertura y cierre con la marca.
- `node dosd.js excel|cero|fibra`: escenas en la documentación 2D.
- `node tresd.js armado|cables`: escenas en el inspector 3D (lentas: dibuja por software).
- `./armar.sh salida.mp4`: pasa cada escena a Full HD con fundidos y las une.

Cómo sale parejo: el reloj de la página se instala y **se frena** (`pausar()` en `lib.js`); cada cuadro avanza 1/30 s con `clock.fastForward` y se captura a 2560×1440 (1280×720 × 2), que después se baja a 1920×1080. Las animaciones de la capa (rótulos, carteles, cursor) van por `requestAnimationFrame`, porque el reloj frenado no mueve las transiciones de CSS.

## Sonido

`sonido.py` sintetiza todo (sin muestras de terceros) y lo pone en el cuadro exacto de cada acción. Cada guion anota sus eventos en `eventos-<escena>.json` (clic, equipo, cable, rótulo, cartel…). Para sacarlos sin volver a grabar: `SECO=1 DSF=1 node dosd.js excel` (mismos pasos y mismo reloj, sin capturas). La escena de cables hay que correrla en seco con `DSF=2`: con 1 los toques caen en otro lugar.

Sonidos: la firma de Ondi (aire, golpe del logo, cuatro notas, una por letra, y el «ping» del radar), clic, tecla, equipo que calza en el rack, traba del RJ45 al enchufar, desenchufar, ajuste aplicado, aire al acercar o girar, y un acorde en cada cartel de escena.
