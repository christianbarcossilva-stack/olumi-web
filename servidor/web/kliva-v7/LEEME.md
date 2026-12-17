# Kliva · web v7 (una semana en la planta)

Christian, 26/11 08:12: «hay que actualizar la web como la de olumi».

La web de Kliva con la misma idea que la nueva de Olumi, sobre el motor común. **El punto violeta del logo es una persona que entra a trabajar**: Lucía
llega a la planta, deja su línea pintada en el piso de la vereda a su puesto y las puertas le abren (portería, molinete, vestuario). La cámara viaja de
escena en escena con el scroll, la hora del día funde de una a otra y abajo va el riel de la semana. En la compu, al costado, **la app real** (la beta, en
un teléfono) muestra lo mismo que pasa en la planta: es la misma historia que ya contaba la web anterior, capítulo por capítulo, con los mismos textos.

**Es la página pública desde el 26/11** (`unitytech.uy/kliva/`): Christian la vio en la vista previa y dio el OK («ya podés pasar todo a la página oficial»).
`/nuevo/kliva/` quedó redirigiendo a la pública hasta el 17/12; desde ese día vuelve a tener la vista previa (la sección «Instalar», ver abajo).

## Piezas

| Archivo | Qué es |
| --- | --- |
| `historia.html` | La historia: la maqueta, las chapitas de los equipos, la chapita de lo que pasa, el teléfono con la app, los siete capítulos y el riel |
| `v7.css` | Los estilos de la historia (reemplazan a los de la historia vieja) y lo que aterriza en el resto de la página |
| `v7.js` | El guion: cámara, camino de Lucía, puertas, camión, horas, chapitas, riel, teléfono |
| `escena.mjs` | Escribe la planta: `motor/escenas/kliva-web-v7.json` (edificio de 30 × 15 m con sus puertas con control de acceso) |
| `construir.mjs` | Arma la página a partir de la pública (v6) y de estas piezas |
| `instalar.html`, `instalar.css`, `instalar.js` | **Vista previa (17/12)**: la sección «Instalala en tu servidor» con las placas de descarga de vidrio (`/descargas.js`, `data-placas`) y la planta en plano detrás (ver abajo) |
| `base-v6.html` | Copia de la página pública del 26/11 (la v6). Se usa de base cuando la pública ya sea la v7 |
| `prueba/` | `web.mjs` (recorre y saca fotos), `tanda.sh` (todas las plataformas), `resto.mjs` (sin 3D, secciones, reducir movimiento), `toma.mjs` (probar tomas de cámara), `foto.mjs` (las fotos de respaldo) |

Todo lo que no es la historia (marcas, familia, datos, preguntas, cierre, pie) sale de `base-v6.html` tal cual: un cambio de texto de esas secciones se
hace ahí y se vuelve a armar. **`kliva/index.html` no se edita a mano**: es el resultado de armar.

## Armar

```
node escena.mjs                                      # solo si cambió la planta
node construir.mjs ../../../kliva/index.html                # la pública
node construir.mjs /tmp/k7-sitio/nuevo/kliva/index.html previa   # una vista previa para probar un cambio antes (con SITIO=/tmp/k7-sitio en las pruebas)
```

Después de armar la pública, copiar el resultado a `web/sitio/index.html` del repositorio de Kliva (su armado lo copia a `dist/sitio/`): las dos copias
tienen que ser iguales.

## Cómo está hecha

- **La maqueta** es el motor común en modo Kliva (`/motor/beta/index.html?app=kliva&escena=kliva-web-v7&nuevo=1&ver=1&embebida=1`), el mismo plano 3D que
  trae la app. La página le esconde la barra, le corta las paredes a media altura (`paredes('corte')`) y maneja la cámara (`motor.C`), las horas
  (`ponerHora`) y las puertas (`__maqueta.vivo({ puerta, estado, ev })`, lo mismo que usa la app para mostrar las pasadas en vivo).
- **Las puertas** de la escena: `acc_port` Portería peatonal, `acc_min` y `acc_mout` los molinetes, `acc_ves` Vestuarios, `acc_adm` Administración,
  `acc_dep` Depósito de repuestos, `acc_gate` Portón 2 (el del cerco) y `acc_carga` Portón 1 (la playa de carga). En el guion, `debe(p)` dice cómo tiene que
  estar cada una según la escena; `PASOS` son las que Lucía cruza.
- **El camino** (`ENT` de entrada y `SAL` de salida, en metros) es una cinta violeta que se dibuja con el scroll; `RUTA` dice cuánto va dibujado al llegar a
  cada capítulo. **El camión** del capítulo del portón (`CMN`) lo arma la página con el motor (en modo Kliva el motor no dibuja la capa de logística).
- **Las tomas**: `TOMA[i] = [x, z, giro, inclinación, distancia, corrimiento]`, una por capítulo; `ANG` son los cambios para pantalla angosta. Para probar
  una toma sin tocar el guion: `node prueba/toma.mjs 1440 900 "4:18.5,16.5,.52,.8,36,.06"`.
- **El teléfono** carga `/kliva/beta/?cine=1` y le pide cada escena con `postMessage({ kliva: 'cine', ev, tema })`: los capítulos se llaman igual que en
  la app (`inicio, alta, pasa, rechazo, abre, cae, baja`). Por eso lo que dice la chapita de la maqueta coincide con lo que muestra la app (Lucía Fernández,
  Vestuarios 7:52, tarjeta no registrada en el Molinete de entrada 9:15, Portón 2 a las 11:03, la Controladora de portones a las 14:20). Si cambia la
  historia de la app (`03-demo.js`, `STORY`), hay que cambiar acá los textos de `chipDe()`.
- **Pantallas**: desde 1100 px de ancho va el teléfono; entre 861 y 1099, la maqueta a pantalla completa sin teléfono; hasta 860 (teléfono y tablet de
  pie), la maqueta es una ventana arriba y la historia pasa por debajo.
- **Sin maqueta** (teléfono con poca memoria, navegador sin 3D o no cargó en 14 s) queda una foto de la planta: `kliva/img/planta-noche.webp`,
  `planta-dia.webp` y sus «-m». Se vuelven a sacar con `node prueba/foto.mjs ../../../kliva/img` si cambia la planta.
- **Con «reducir movimiento»** nada se anima: la cámara salta, el camión aparece estacionado y las chapitas no entran con retraso.

## Lo que se cuida

- Solo lo que ya corre: las chapitas del alta nombran marcas que hoy reciben personas (Control iD, Hikvision, Intelbras, Dahua y los relojes ZKTeco). Las
  controladoras ZKTeco todavía no reciben personas: en la planta no llevan tilde de alta.
- Los datos son inventados (Planta Ruta 5, Lucía Fernández y los nombres de la demostración). Nunca un cliente real.
- El cartel amarillo de arriba («Kliva está en beta: todavía no tiene instalaciones con equipos reales») se sacó el 26/11 por pedido de Christian
  («eso no vende»), de la pública y de la vista previa. No volver a ponerlo. El estado real sigue dicho en la letra chica de Marcas («Estado de hoy»).

## Probar

```
cd prueba && ./tanda.sh        # deja capturas en /tmp/k7-<plataforma>/ y el registro en /tmp/k7-tanda.log
```

Con `SITIO=/carpeta` se pone por delante una copia de trabajo (la página recién armada, la escena o una beta sin publicar). Después de la tanda hay que
mirar las capturas: la tanda no decide sola si se ve bien.

## Idiomas (28/11)
Al armar, `construir` suma los idiomas con `servidor/web/idiomas_web.py`: la capa común `/idiomas.js` con el diccionario de las webs (`/i18n/web/<idioma>.json`, compartido por Unity Tech, Olumi, Ondi y Kliva) y el selector en el pie. Hoy las tres webs ofrecen español, inglés y portugués (`IDIOMAS` en ese archivo); francés, chino e hindi se suman cuando su diccionario esté completo. **Texto nuevo en la web = sumarlo al diccionario** (en la consola: `localStorage.setItem('web.i18n.juntar','1')`, recargar con `?idioma=en`, recorrer y `idiomas.faltan()`), y subir `V_DIC`.

## Velocidad (16/12)
Christian: «las web noto que cargan un poco lento». La maqueta pesa ~2,5 MB y su guion corre en el mismo hilo que la página, así que ahora:
- **La foto de la maqueta se ve desde el primer momento** (`sin3d` arranca puesto); la maqueta entra encima cuando está lista y la foto se va, como antes.
  Las fotos se achican con `python3 servidor/web/aliviar-fotos.py 'patrón'` (correrlo después de volver a sacarlas con `prueba/foto.mjs`, solo sobre las que se sacaron: una foto ya aliviada que se vuelve a pasar pierde calidad).
  Las del teléfono (`-m`) se sacan a 390 × 844 tocando «Ver en 3D», así la foto y el 3D arrancan con el mismo encuadre. **Si cambia la foto, se sube el `?v=` con que `v7.css` la pide** (16/12 tarde: `?v=2`, con los muebles nuevos).
- **En la compu** la maqueta se abre sola cuando la página terminó de cargar y el navegador está libre (`despues()` en `v7.js`).
- **En el teléfono** (hasta 860 px y dedo) se abre al tocar «Ver en 3D» (`.ver3d`, en el lugar del cartel «Armando…»): medido con CPU de celular, la maqueta dejaba la página trabada unos 8 s de los primeros 15.
- Las letras salen de `/letras/` (ya no de Google), declaradas en la misma página.

## Instalar: placas de descarga y la planta en plano (17/12, vista previa)
Christian, 17/12 08:55, después del rediseño de Ondi Scanner: «si podés pasar el diseño al resto de apps para que las armen con el diseño de cada página».
- Sección nueva `#instalar` entre «Tus datos» y «Preguntas», con «Descargar» en la barra y en el pie. Las placas son las del componente común
  (`data-placas`, violeta de Kliva con letra `#1E1F23`, `?v=7`); como Kliva ya tiene instaladores (0.6.0), cada placa baja el suyo y queda a mano
  «¿Preferís que lo instalemos nosotros? Pedir la instalación».
- **El fondo** es la planta dibujada en plano (paredes, puertas y su lector). Al llegar a la sección, el alta de Lucía sale del servidor (la tarjeta de
  vidrio de la derecha) por los cables, cada lector se pone verde y su puerta se abre; la tarjeta cuenta los equipos y tilda cada marca. Las marcas son
  las que hoy reciben personas (Hikvision, Dahua, Intelbras, Control iD y los relojes ZKTeco). Nada encima del texto, DPR ≤ 2, una sola vez; con
  «reducir movimiento», la planta ya habilitada y quieta.
- Kliva usa `data-mode` para día y noche y `descargas.js` mira `data-tema`/`data-theme`: `instalar.js` le avisa (`utDescargas.tono()`) al cambiar.
- Pública desde el 17/12 (el «sí» de Christian): se arma siempre, en la pública y en la vista previa.
  (y después sacar la condición en `construir.mjs`).

## Las placas son credenciales (17/12 noche, solo vista previa)
Christian, 17/12 18:40: «quiero que la parte de descargas mejore en todas y que cada una le ponga toque de su marca, quiero que me sorprendan».
- **Las placas son tarjetas de acceso**: cada una lleva en la esquina las ondas de «sin contacto» (en violeta la de esta compu).
- **Al tocar «Descargar»** (el aviso `utdl:descarga` del componente, sin tocarlo): la placa se apoya en el lector (se hunde un poco, las ondas se
  prenden en verde una tras otra) y el botón dice «Acceso concedido» en verde unos segundos. Y **tu servidor se da de alta en la planta como un
  equipo más**: la tarjeta pasa a «Tu servidor, dado de alta», suma la fila «Tu servidor · Windows/Mac/Linux» arriba de las marcas y cuenta
  «13 de 13 equipos»; en el plano sale un cable nuevo de la tarjeta a una puerta que estaba esperando (cerrada y con el lector apagado desde el
  principio: la que queda a la vista cerca de la tarjeta, a la altura de las placas), su lector se pone verde, la puerta se abre y aparece su nombre.
  Si bajás otro sistema, la fila cambia y el lector vuelve a sonar (no se suma otro equipo). En teléfono y tablet el texto tapa el plano: cuenta igual en la tarjeta.
- Con «reducir movimiento», todo eso queda puesto sin moverse. Para lectores de pantalla, un aviso: «Acceso concedido. Tu descarga de Kliva empezó.»
- **Arreglo de paso**: con «reducir movimiento» el botón de las placas no recibía el toque (la placa quedaba en 3D a medias: perspectiva del grupo,
  placa sin transformar, hijos con translateZ y el vidrio). En la vista previa se saca la perspectiva con «reducir movimiento». En la pública de hoy
  pasa igual (y en Ondi, Olumi y Descargas): lo tiene que arreglar el componente común (`descargas.js`, en su regla de «reducir movimiento»).
- Piezas: `instalar-previa.js` (la copia de `instalar.js` con esto) e `instalar-previa.css` (se suma a `instalar.css`). `construir.mjs` las usa solo con `previa`.
- **Pasarlo a la pública** cuando Christian diga sí: `mv instalar-previa.js instalar.js`, pegar `instalar-previa.css` al final de `instalar.css` y
  borrarlo, sacar en `construir.mjs` las dos condiciones `previa` de Instalar, y armar las dos (`node construir.mjs ../../../kliva/index.html` y la previa).

