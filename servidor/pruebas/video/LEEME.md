# Video de presentación de Ondi

Graba el editor real, cuadro por cuadro, con datos inventados (el rack de prueba de `../motor` y `mapeo-video.xlsx`).

- `node marca.js intro` y `node marca.js cierre`: apertura y cierre con la marca.
- `node dosd.js excel|cero|fibra`: escenas en la documentación 2D.
- `node tresd.js armado|cables`: escenas en el inspector 3D (lentas: dibuja por software).
- `./armar.sh salida.mp4`: pasa cada escena a Full HD con fundidos y las une.

Cómo sale parejo: el reloj de la página se instala y **se frena** (`pausar()` en `lib.js`); cada cuadro avanza 1/30 s con `clock.fastForward` y se captura a 2560×1440 (1280×720 × 2), que después se baja a 1920×1080. Las animaciones de la capa (rótulos, carteles, cursor) van por `requestAnimationFrame`, porque el reloj frenado no mueve las transiciones de CSS.
