# Web de Ondi v7 · el camino de una alerta

Pedido de Christian del 26/11 (08:12): «hay que actualizar la web como la de olumi». El modelo es la v7 de Olumi (`servidor/web/olumi-v7/`).

Esta carpeta tiene las fuentes de la página, cómo se arma y cómo se prueba. `servidor/` no se publica.

## La historia
Corre sobre el motor común (`/motor/beta/`) con la escena `motor/escenas/ondi-web.json`: **Parque Logístico Norte**, un parque **inventado**. Por privacidad no puede ser ningún cliente real.

| Escena | Hora | Qué pasa |
|---|---|---|
| 0 | — | Portada, de noche. |
| 1 | — | El parque entero con tres chapitas: Galpón N1, Sala técnica y Portería. |
| 2 | 03:07 | Se cae el AP-13 (rojo en la maqueta) y llegan los avisos al teléfono. |
| 3 | 03:08 | La línea roja recorre el cable desde el AP hasta el switch del rack N1. Se pone rojo el rack, y lo que cuelga queda gris («sin acceso»): AP-14, C-07 y C-08. |
| 4 | 07:40 | Amanece. El furgón de la instaladora viene por la ruta, pasa la barrera y estaciona frente a la sala técnica, con la línea azul detrás. |
| 5 | 08:15 | El técnico aparece en el rack. Al lado, la cámara C-07. |
| 6 | 08:32 | Todo vuelve a verde, incluida la línea del cable. |

La chapita (`.tk3`) cuenta por dónde va la noche:

| Estado | Color |
|---|---|
| AP-13 sin señal | rojo |
| SW-N1, la causa | rojo |
| T-0143 Martín lo tomó | azul |
| En camino | azul |
| Entró al parque | azul |
| En la sala técnica | azul |
| Resuelto | verde |

Abajo va el riel de la noche (03:07 · 03:08 · 07:40 · 08:15 · 08:32). El resto de la página aterriza de a uno, y el cierre dibuja el logo hilo por hilo.

Con «reducir movimiento» nada se anima. Sin maqueta (teléfono con poca memoria, o si a los 14 s no cargó) queda una foto: `ondi/img/parque-{noche,dia}{,-m}.webp`, que se saca con `prueba/fotos.js`.

## Piezas
- `escena.py`: arma `motor/escenas/ondi-web.json`. Es una escena nueva y solo de esta página; no cambia nada del motor.
- `historia.html`: la historia (portada y 6 escenas) y el riel `nav.dia`. La portada conserva el rack 3D de la web anterior (`rack3d.js`, con el globo y el reloj).
- `cierre.html`: el cierre «Tus clientes, en Ondi. Desde hoy.».
- `v7.css`: todo lo nuevo de estilo. Va al final del `<style>` de la página y usa los colores de Ondi: `--et`, `--ti`, `--az`, `--ro`, `--ve`.
- `v7.js`: el guion de la historia. Al guion de siempre se le saca lo de la maqueta vieja (`/ondi/maqueta/`); el tema, las marcas, la traza y el rack que se toca siguen ahí.
- `base-v6.html`: copia de la página pública del 26/11, para cuando la v7 ya sea la pública.
- `construir.py SALIDA [previa]`: arma la página. Antes revisa `v7.js` con `node --check`.

## Armar
```
python3 servidor/web/ondi-v7/escena.py                                   # la escena del parque (si se cambia)
python3 servidor/web/ondi-v7/construir.py nuevo/ondi/index.html previa   # una vista previa (hoy no hay: /nuevo/ondi/ lleva a /ondi/)
python3 servidor/web/ondi-v7/construir.py ondi/index.html                # la pública (solo con el OK de Christian)
```
Al pasarla a pública, `nuevo/ondi/index.html` vuelve a ser la redirección a `/ondi/`.

## El guion (`v7.js`)
- **`TOMA`**: una toma por escena, `[centro x, centro z, giro, inclinación, distancia, corrimiento]`.
  - La cámara queda en `centro + distancia·cos(incl)·(sin giro, cos giro)`; con giro 0 mira hacia −z.
  - `ANG` aleja las vistas enteras en pantalla angosta.
- **Las dos líneas**:
  - `CABLE` es la línea del aviso, del AP-13 al rack. `cableDe(S)` dice cuánto va dibujado.
  - `RUTA` es el viaje del furgón. `vanDe(S)` dice cuánto va dibujado.
  - Las arma `cinta()`. Igual que en Olumi, los números se arman con `T.Float32BufferAttribute` del motor y llevan `polygonOffset` −20/−18.
- **El furgón** (`van`) va a la punta de su línea (`ponVan`, cada cuadro). El técnico (`tec`) aparece en la sala técnica cuando el furgón llega.
- **`equipos()`** pone el estado de las piezas (`ok`, `crit`, `off`) y las rearma con `MQ.rehacerId`, solo cuando cambia el tramo de la historia.
- **La hora** sale de `data-hora`, o de `data-hora-dia` con la página en modo día. Si el visitante cambia día o noche, la maqueta cambia con él (con un `MutationObserver` sobre `data-tema`).
- **El scroll, el teléfono y la cámara** se resuelven igual que en la v7 de Olumi; ver su `LEEME.md`. El corte en el teléfono está en 900 px, el mismo de la web de Ondi.

## Probar
```
cd servidor/web/ondi-v7/prueba
OUT=/tmp/x W=1440 H=900 node web.js     # recorre la historia y saca una captura por escena (DEV='iPhone 13', TEMA=dia, QUIETO=1)
./tanda.sh                              # compu, compu chica, iPad, iPhone y Android; claro y oscuro; sin movimiento
node mirar.js /tmp/x "tx,tz,yaw,pitch,d;…" [hora]   # mira la escena sola desde varias tomas (para ajustar)
node fotos.js                           # las fotos para cuando no hay maqueta
```

## Idiomas (28/11)
Al armar, `construir` suma los idiomas con `servidor/web/idiomas_web.py`: la capa común `/idiomas.js` con el diccionario de las webs (`/i18n/web/<idioma>.json`, compartido por Unity Tech, Olumi, Ondi y Kliva) y el selector en el pie. Hoy las tres webs ofrecen español, inglés y portugués (`IDIOMAS` en ese archivo); francés, chino e hindi se suman cuando su diccionario esté completo. **Texto nuevo en la web = sumarlo al diccionario** (en la consola: `localStorage.setItem('web.i18n.juntar','1')`, recargar con `?idioma=en`, recorrer y `idiomas.faltan()`), y subir `V_DIC`.

## Velocidad (16/12)
Christian: «las web noto que cargan un poco lento». La maqueta pesa ~2,5 MB y su guion corre en el mismo hilo que la página, así que ahora:
- **La foto de la maqueta se ve desde el primer momento** (`sin3d` arranca puesto); la maqueta entra encima cuando está lista y la foto se va, como antes.
  Las fotos se achican con `python3 servidor/web/aliviar-fotos.py 'patrón'` (correrlo después de volver a sacarlas con `prueba/fotos.js`, solo sobre las que se sacaron: una foto ya aliviada que se vuelve a pasar pierde calidad).
  Las del teléfono (`-m`) se sacan a 390 × 844 tocando «Ver en 3D», así la foto y el 3D arrancan con el mismo encuadre. **Si cambia la foto, se sube el `?v=` con que `v7.css` la pide** (16/12 tarde: `?v=2`, con los muebles nuevos).
- **En la compu** la maqueta se abre sola cuando la página terminó de cargar y el navegador está libre (`despues()` en `v7.js`).
- **En el teléfono** (hasta 860 px y dedo) se abre al tocar «Ver en 3D» (`.ver3d`, en el lugar del cartel «Armando…»): medido con CPU de celular, la maqueta dejaba la página trabada unos 8 s de los primeros 15.
- Las letras salen de `/letras/` (ya no de Google), declaradas en la misma página.

## La identidad de Scanner (17/12)
Christian: «ahora que quedó tan bien la de scanner, tendríamos que poner un fondo parecido a ondi […] y también hacer las mismas placas de descargas para ondi».
- **Letras**: títulos y marca en **Oxanium** (la de Ondi desde el 17/12); el texto, los botones y el menú en Barlow. `--fd` apunta a «Oxanium k», la misma letra con `size-adjust:90%` (a la par de la Barlow Condensed de antes sin tocar cada tamaño). El reloj del teléfono de la escena 03:07 sigue en Barlow Condensed: es del teléfono, no de Ondi.
- **Fondo**: tres luces (hilo azul, naranja y aguamarina) y la red de puntos que se prende con los colores de los hilos cuando pasa la onda (`redFondo` en el guion de `base-v6.html`, el mismo dibujo que `RED3` de Scanner). En la tapa vive a la izquierda, donde la maqueta se funde (máscara al 34–58 % del ancho), y la onda sale del rack 3D; en el teléfono va debajo de la ventana de la maqueta y la onda baja desde ella. En las descargas, la onda sale de la placa «Para esta compu» cuando el bloque entra a la pantalla. Sin puntos ni líneas sobre los renglones de texto ni sobre botones y tarjetas; con «reducir movimiento», el cuadro final quieto. En el teléfono, las descargas quedan solo con las luces.
- **Descargas**: las placas de vidrio de `descargas.js` (`data-placas`, `--dl-fd` en Oxanium) a la izquierda; el navegador y el celular al costado, en vidrio.

## Las descargas como una patchera (17/12, solo en la vista previa)
Christian (17/12 18:40): «quiero que la parte de descargas mejore en todas y que cada una le ponga toque de su marca, quiero que me sorprendan».
- **La idea**: cada salida de la sección es una **boca RJ45 numerada** de una patchera, con su número y el color de su hilo (TIA-598): 01 Windows azul, 02 Mac naranja, 03 Linux verde, 04 Navegador marrón, 05 iPhone y Android gris. Las dos luces dicen el estado, como en Ondi: apagada = libre, ámbar = esperando (la placa de esta compu, el celular que todavía no está en las tiendas), verde = conectada (el navegador).
- **Al entrar el bloque**, las bocas parpadean una vez en el orden en que se ven, como un switch al prender.
- **Al tocar «Descargar»** (aviso `utdl:descarga` de `descargas.js`, sin tocar el componente): entra el patch cord del color del hilo, la boca negocia en ámbar y queda en verde, la luz entra por el cable y recorre el borde de la placa, la placa queda con el anillo de su hilo, la red del fondo se prende desde esa placa y se abre «Cómo se abre la primera vez» (si es la de esta compu). Tocarla otra vez solo vuelve a pasar la luz.
- La etiqueta «Para esta compu» pasa a ser una etiqueta de cable (`.etq`), y las placas, sus botones y las tarjetas del navegador y el celular quedan del mismo vidrio con las esquinas de Ondi (6 px las tarjetas, 4 px los botones).
- Con «reducir movimiento»: nada parpadea ni se anima; la placa queda conectada. Arregla además, en esta página, que con «reducir movimiento» el vidrio de la placa tapaba el botón (en `descargas.js` pasa en todas las páginas con `data-placas`).
- Piezas: `bajar.css` y `bajar.js`; `construir.py` las suma **solo con `previa`** (el guion va adentro del de la página, al lado de `redFondo`, y la onda sale de la placa `.od-va`). `construir.py ondi/index.html` sigue dando la pública idéntica.
- **Para pasarlo a público** (con el «sí» de Christian): en `construir.py` sacar el `if previa:` de las dos líneas de `bajar` (que queden siempre) y armar la pública.

- 17/12 20:19: la patchera de las descargas y la hoja de después de bajar (`data-despues="1700"`) pasaron a la pública con el «sí» de Christian.

## Menos oscura y lo que llegó a la app (18/12)
- **Noche:** fondos un escalón más claros (`--et` #1A1D21, `--pap` #262B30), grises de texto AA (`--ti2` #B9C1C7, `--ti3` #A7AFB5) y azul de texto `#4A86FF`. Los botones usan `--azb` (`#2E6AEF` de noche): el blanco encima llega a AA (con #3B7BFF era 3,8). La placa de descargas usa `data-acento="var(--azb,var(--az))"`.
  La maqueta y su foto de noche llevan `filter:contrast(.88) brightness(1.12) saturate(1.05)` (en `v7.css`). De día `--ti3` #636C72 y el texto que pasa sobre la maqueta es más oscuro.
- **#llego** «Lo último que llegó a Ondi» (oficial desde el 16/12, antes de #nuevo «para probar»): Escaneo de red, Cámaras y Wifi con sus capturas (`img/herr-*.webp`, sacadas de las de las páginas de Ondi Scanner, Cámaras y Wifi, con datos de ejemplo) y tres líneas: relevamiento de conexiones y energía, la maqueta entre varios y los cables en 3D. `construir.py` cuenta 8 cabeceras.

## Herramientas gratis en las descargas (vista previa 18/12; pública desde el 19/12)
Christian (18/12 20:56): Ondi Scanner, Cámaras y Wifi «no se están promocionando en la web y estaría bueno que aparezcan en descargar».
- **La franja** «Herramientas gratis para el técnico» va dentro de #descargas, debajo de las placas: tres tarjetas (`.caja.hz`) que son las **bocas 06, 07 y 08** de la misma patchera, con los hilos que siguen en el código de colores (blanco, rojo y negro). Cada una con su ícono, una línea, «Descargar gratis» y «Ver más» a su página.
- **«Descargar gratis»** baja el programa de esta compu (la lista de `descargas.js`; abajo dice el sistema y el tamaño) y enchufa su boca igual que las placas (`conectar` de `bajar.js`): entra el cable de su color, la boca negocia y queda verde, la luz recorre la tarjeta (en verde: el blanco y el negro no se verían en uno de los dos temas) y la onda del fondo sale de ahí. Después queda «Cómo se abre la primera vez», a su página.
- **En el teléfono y la tablet** no hay descarga: queda un solo botón, «Ver más», y «Se baja desde la compu». Sin JavaScript, solo «Ver más».
- **El pie** suma la columna «Herramientas».
- Piezas: `herramientas.html`, `herramientas.css`, `herramientas.js` (va dentro del guion de `bajar.js`, usa `boca` y `conectar`). `construir.py` las suma **solo con `previa`**. Textos: `servidor/web/idiomas-herramientas.py`.
- **Pública desde el 19/12** (Christian 19/12 00:07: «subir todo a web oficial»; es el mismo pedido del 18/12 20:56 que la portada): `construir.py` las suma siempre. `/nuevo/ondi/` lleva a `/ondi/`.

## El pie (19/12)
El pie lleva el símbolo de Unity Tech (el icosaedro) con «UNITY TECH», la frase de la portada («Unity Tech hace el software que ordena las instalaciones.») y Kliva en «Apps». Lo pone `construir.py` con `servidor/web/marca/pie.py` (el mismo de Olumi, Kliva y Girvo).
