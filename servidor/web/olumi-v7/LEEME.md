# Web de Olumi v7 · el camino del pedido y las animaciones nuevas

Pedido del 26/11: «hay que mejorar la web, que el camino sea mejor y nuevas animaciones para que impacte más».

**Es la página oficial de Olumi (`unitytech.uy/olumi/`) desde el 26/11/2026**, con el OK de Christian («quedó muy buena la página, podés poner como oficial»).
**Desde el 18/12 noche su entrada es el inicio D** (la marca «olumi» con el punto que recorre el plano y la pila de placas del pedido T‑0152): ver «Inicio versión D» abajo; la de antes se puede volver a poner en un minuto desde git (ver «Volver a la anterior»).

Esta carpeta (`servidor/web/olumi-v7/`) tiene las fuentes de la página, cómo se arma y cómo se prueba. `servidor/` no se publica (lo saca `actualizar.sh`).

**`olumi/index.html` no se edita a mano**: se cambia la fuente y se vuelve a armar (lleva un aviso arriba). Lo de abajo de la historia (CRM, seguridad, la app, rubros, funciones, **planes y precios**, descargas, preguntas) sale de `base-v6.html`; la historia, el cierre, el estilo y el guion, de `historia.html`, `cierre.html`, `v7.css` y `v7.js`.

## La idea (una sola)
El punto naranja del logo es **un pedido que recorre la empresa**. En la maqueta deja su línea pintada en el piso:
recepción → pasillo → el escritorio del técnico → depósito → portón → la camioneta → la entrada de vehículos → la calle → el cliente («Barraca Norte», el galpón del oeste).
La cámara viaja con él y descansa en cada escena; la hora del día funde de una a otra (la portada es de noche en el tema oscuro: el primer scroll es un amanecer);
abajo va el riel del día (7:42 · 7:43 · 9:58 · 10:42 · 19:30). El resto de la página aterriza con el movimiento de la identidad (una curva, de a uno, en orden de lectura).
Con «reducir movimiento» nada se anima.

## En Windows, grabada (23/12)
La gente que la probó en Windows decía que se le caía el navegador. Medido en Windows (`servidor/pruebas/windows/`, ramas `eq-web-*`): la maqueta en vivo tiene a la placa compilando 16 a 25 s (un solo programa, hasta 9 s) y pide 500 a 680 MB.
Por eso va en vivo solo en Mac y iPad; en el resto de las compus se ve **la película**: el mismo recorrido, 161 cuadros en `olumi/img/viaje/` (`pelicula()` en `v7.js`), que el scroll va pasando. No usa la placa.
`?3d=1` fuerza la maqueta en vivo, `?3d=0` la película. **Si cambia la escena, una toma, una hora o el camino, se vuelve a grabar**: `node prueba/pelicula.js CARPETA` (1 h 15 sin placa), `python3 prueba/pelicula.py CARPETA` y subir `VPEL`.
En Ondi, Kliva y la portada, en esas compus quedan las fotos.

## Piezas
- `historia.html` · la historia (portada + 7 escenas) y el riel `nav.dia`. Desde el 18/12 su portada es el inicio D (la marca, el eslogan, los botones y la pila), con la capa del pedido (`hc-capa`) y el lienzo del plano (`hdRed`).
- `inicio-d/inicio.css` e `inicio-d/inicio.js` · el estilo y el guion del inicio D (los mete `construir.py`; el guion va después del de la página). `inicio-d/prueba-d.js`, sus capturas con el ciclo congelado.
- `cierre.html` · el cierre «Tu empresa, en Olumi. Desde hoy.» (`#probar`).
- `v7.css` · todo lo nuevo de estilo (se mete antes de `.vprev{` de la v6).
- `v7.js` · el guion completo de la página (reemplaza al de la v6).
- `base-v6.html` · la página anterior (v6, del 26/11): de ahí salen las secciones de abajo de la historia. **Para cambiar una tarjeta de funciones, un precio o una pregunta, se edita acá** y se vuelve a armar.
- `construir.py SALIDA [previa]` · arma la página: toma `olumi/index.html` del repositorio y, si esa ya es la v7, `base-v6.html`. Antes revisa `v7.js` con `node --check` y no arma una página rota.
  Con `previa` sale sin indexar y con la chapita «Vista previa» (para `nuevo/olumi/`).
- `prueba/` · `logica.js` (la historia con números), `web.js` (recorre y saca capturas), `tanda.sh` (todas las plataformas), `sin3d.js` (sin maqueta queda la foto), `fotos.js` (saca esas fotos de la portada: `olumi/img/oficina-{noche,dia}{,-m}.webp`), `quieta.js` (quién sigue pidiendo cuadros), `srv.js`.

## Armar
```
python3 servidor/web/olumi-v7/construir.py olumi/index.html                  # la oficial
python3 servidor/web/olumi-v7/construir.py nuevo/olumi/index.html previa     # una vista previa (sin indexar, con la chapita) para mostrar un cambio antes de publicarlo
```
Después de mostrar una vista previa, `nuevo/olumi/index.html` vuelve a ser la redirección a `/olumi/` (`git show bec815b:nuevo/olumi/index.html`).
Lo que se sube es lo que se probó: después de armar, `node prueba/logica.js` y `node prueba/sin3d.js` (las dos tienen que terminar en «todo bien»).

## El guion (`v7.js`), lo que hay que saber
- `TOMA` · una toma por escena: `[centro x, centro z, giro, inclinación, distancia, corrimiento]`. El sexto número corre la escena hacia la derecha en la compu
  (fracción del ancho) para que quede en el hueco entre el texto y el teléfono; lo aplica `correr()`. `ANG` cambia el centro de alguna toma en pantalla angosta.
- `PIE` y `VAN` · el camino en metros de la maqueta (a pie por la oficina; después la camioneta). `redondear()` hace las curvas; un tercer número en un punto es su radio.
- `RUTA` · cuánto del camino va dibujado al llegar a cada escena. `CAM.tec`, `CAM.dep` y `CAM.van` son las marcas (técnico, depósito, camioneta).
- La línea es una cinta propia en la escena del motor (`armarCamino`). **Dos cosas que costaron**: los arreglos de números los arma el motor en su ventana
  (`T.Float32BufferAttribute`; uno de esta ventana da «Unsupported buffer data format») y lleva `polygonOffset` −20/−18 porque los pisos y calles del motor ya traen el suyo.
- La chapita `T‑0152 · …` cuenta **por dónde va el pedido** (`estado()`: Ticket nuevo → Lo toma Diego → Retira los materiales → Cargado en la camioneta → En camino → Firmado → Resuelto), no la escena que se lee.
  Va arriba del punto (abajo si arriba la tapan la barra o el riel). En la compu esquiva el teléfono o la tarjeta **solo si están a su altura** (`devs`) y los renglones del texto de la escena
  (`renglones()`: renglón por renglón con `Range.getClientRects`, no la caja; con la letra de verdad los títulos miden distinto que en las pruebas). Si no hay lugar entre el texto y el teléfono, gana el teléfono.
- La Fiorino (`veh_v1qk61`) espera de culata; cuando el pedido llega, el punto se sube al techo y ella lo lleva (`ponVan`, cada cuadro: si el motor rearma las piezas al cambiar de claro a oscuro, se vuelve a ubicar sola).
  Diego está dos veces en la escena, como en la v6: sentado en su escritorio (`per_p9kwpc`) y parado junto a la camioneta (`w26`). Su silla queda vacía cuando el pedido sale del escritorio
  (el punto que va al depósito y a la camioneta es él, llevándolo); el que está parado se sube cuando la camioneta arranca y baja si se vuelve atrás.
- El motor arranca con su propio vuelo de presentación (`motor.ir(enc, 1.8)`): en `listo()` se corta con `M.ir(toma, .001)`. **Sin eso pelea con la cámara de la historia** (la cámara quedaba en el encuadre del motor).
- El tiempo de cada cuadro se toma del reloj (hasta 0,2 s): en un equipo lento la entrada no queda en cámara lenta.
- `ponHora` saca una foto del lienzo (`#fund`) y la desvanece sobre la hora nueva (1,1 s).
- **Fuera de la pantalla la maqueta no dibuja** (`M.cada` envuelto con `vis`): su gente se movía sola y gastaba placa y batería mientras se leía el resto de la página.
- La escena se revalida antes de abrir la maqueta (`fetch(…,{cache:'no-cache'})`): el motor la pide sin versión y el navegador podía quedarse horas con la anterior.
- Si no hay maqueta (teléfono con poca memoria, o a los 14 s no cargó), `cine.sin3d` pone una foto de la oficina en su lugar y esconde el cartel «Armando la oficina», que antes quedaba para siempre. Si la maqueta llega después, entra igual y la foto se va. Si cambia la toma de la portada o la escena, las fotos se vuelven a sacar con `prueba/fotos.js`.
- Sin guion (o si a los 5 s no corrió), `html` pierde la clase `js` y todo se muestra sin esperar animaciones.

## El scroll
`anclas()` da el scroll que deja cada escena en su lugar y `upd()` saca de ahí por dónde va la historia (`S`, de 0 a 7, con decimales entre escenas).
- Compu: el centro de cada escena al centro de la pantalla. Con menos de 1280 de ancho el texto no pasa del 46 % y la escena se corre un poco más (`correr()`).
- Teléfono y tablet de pie (hasta 860 px): **el título de la escena al 62 % del alto** (`ZONA`) y la escena activa es `round(S)`.
- La portada siempre es 0 con la página sin bajar. `yDe(i)` lo usan el riel y las pruebas (`__olumiHist.y(i)`).

## Teléfono y tablet de pie
Antes el texto de cada escena cruzaba por encima de la maqueta y no se leía. Ahora **la maqueta es una ventana arriba (44 % del alto) y la historia pasa por debajo**:
- `.cine .bg` mide 44svh + 36 px, va por encima de las escenas (`z-index:2`) y termina en una cortina que funde. La maqueta y la foto de fundido miden 44svh
  (lienzo casi cuadrado: se ve la oficina entera sin alejar la cámara y dibuja menos).
- Cada escena se enciende (`.on`) cuando su aparato entra a la pantalla, así sus animaciones se ven.
- En `correr()`: de cerca, la cámara se acerca un 16 % más y la escena baja (arriba la tapan la barra y el riel).

## La escena (`motor/escenas/olumi-web-v7.json`)
La usan esta página y la portada de unitytech.uy (desde el 26/11; la anterior, `olumi-web.json`, se borró ese día: queda en git). Es la de la v6 más:
- **Entrada de vehículos** al final de la calle interna: la vereda se abre entre x −2,2 y 2,2 (`w2` termina en −2,2 y sigue `w2b` desde 2,2; `ver2` arranca en 2,2),
  con un paño de hormigón `acc1` (hormigón y no «calzada»: así los cordones de las dos calles se cortan ahí) y los cantos `w2c`, `w2d`, `ver2c`. La columna de luz `w7` se corrió a x −5,2.
- Los autos de la calle (`w23`, `w24`, `w25`) estaban atravesados (r = π/2): ahora van a lo largo, junto al cordón y por su mano. En el motor un vehículo mira a +x con r = 0.
- El nombre de la escena está en `ESC` (`v7.js`) y en `index.html` de la raíz (la portada). **Si la escena cambia, se le cambia el nombre** (`olumi-web-v8.json`): el motor la pide sin versión y el servidor no le pone vencimiento, así que el navegador puede quedarse horas con la anterior.

## Probar (regla del 25/11: web al día, estética y todas las plataformas)
`prueba/plataformas.js` (18/12): el primer pantallazo en 1920, 1440, 1024, 820 y 390, de día y de noche, en los seis idiomas (francés, chino e hindi, que la página todavía no ofrece, como borrador) y con «reducir movimiento», con la CSP del sitio (la de `servidor/propio/sitio.inc`, con su nonce): errores, violaciones de la CSP, atributos `on…=`, scroll al costado, textos del inicio que se pisan, se cortan o quedan en castellano. `OUT=/carpeta TRES=es node prueba/plataformas.js` (con la maqueta en castellano; ~25 min).
```
cd servidor/web/olumi-v7/prueba
node logica.js                                                        # la historia con números (tiene que terminar en «todo bien»)
node sin3d.js                                                         # sin maqueta: queda la foto de la oficina (también «todo bien»)
OUT=/tmp/w7 W=1440 H=900 MID=4.45 SECC='#crm,#probar' node web.js     # una pasada con capturas
./tanda.sh                                                            # teléfono, tablet de pie y acostada, claro, 1280, oscuro y sin movimiento
```
- Todas prueban la página oficial del repositorio (`/olumi/`); `PAG=/nuevo/olumi/` prueba una vista previa. `SITIO=/carpeta` pone otra copia del sitio por delante (para probar una página armada fuera del repositorio).
- El 3D sin placa de video va con `--use-gl=angle --use-angle=gl-egl`. De lejos y a 1440 cada cuadro puede tardar más de un segundo: no es la página.
- La página tiene `scroll-behavior:smooth`: en las pruebas se baja con `scrollTo({top,behavior:'instant'})`, y antes de mirar se espera a que `__olumiHist.S` llegue
  (el aviso de scroll llega con el cuadro siguiente; con el 3D lento, la quietud de antes engaña).
- `SIN3D=1` corta la maqueta (para mirar el resto de la página sin esperar).
- El navegador de las pruebas tiene que estar en español (`LANG=es_UY.UTF-8 LANGUAGE=es node logica.js`): en inglés la capa de idiomas traduce las chapitas y `logica.js` da 9 mal sin que nada esté roto (17/12).
- Lo que anima el motor por dentro (el técnico subiendo) no se ve en `motor.dirty`: se espera mirando la pieza.
- Antes de mostrar: mirarla en un navegador de verdad (3D y animación). El 26/11 se miró en vivo en el navegador de la app de Claude en la Mac (1024 × 768 y tamaño teléfono): ahí salió lo de la chapita.
  Ese navegador, con el panel escondido, corre la página en segundo plano (un cuadro por segundo): sirve para ver cómo queda, no para medir fluidez.

## Descargas con placas y el recorrido del pedido (17/12, solo en la vista previa)
Christian, por la web nueva de Ondi Scanner: «si podés pasar el diseño al resto de apps para que las armen con el diseño de cada página».
- `descargas.html` · la sección `#descargas` nueva: arriba «Windows, Mac y Linux» con las **placas de vidrio** del componente común (`descargas.js?v=7`, `data-placas`);
  abajo, en dos, las tarjetas de siempre (Navegador; iPhone y Android). Nada se sacó: son los mismos textos y enlaces, reordenados.
  El botón principal de las placas lleva la tinta grafito de los botones naranjas de la página (`data-tinta="#1E1F23"`; antes iba en blanco, que sobre el naranja se lee peor).
- `descargas.css` · su estilo. **Ojo**: `--dl-fd` (la letra del nombre del sistema) se pone en `.dlc` y no en el bloque `data-descargas`: adentro el componente usa `--f` para otra cosa (un color).
- `recorrido.js` · el fondo de la sección: un plano de pasillos y calles y los pedidos (el punto naranja) que van de un lugar a otro por el camino con menos vueltas,
  con las esquinas redondeadas, y dejan la línea pintada que se apaga sola; el lugar al que llegan se enciende y late. Cerca del texto la red se desvanece y los pedidos no pasan
  (renglón por renglón, como la chapita); debajo del vidrio van más bajos y lo evitan. Dos lienzos (la red quieta y lo que se mueve), 30 cuadros por segundo, se borra solo donde cambió,
  no dibuja fuera de la pantalla; con «reducir movimiento», un cuadro quieto. `window.__recorrido.est` para las pruebas.
- `construir.py … previa` las mete; **la pública sigue igual** (armada sin `previa` sale idéntica a `olumi/index.html`). Con el «sí» de Christian se sacan los dos `if previa` del bloque «17/12» en `construir.py`
  (y el `1 if previa else 2` de la grilla) y se arma la oficial.

## Tu descarga es un pedido (17/12 noche, solo en la vista previa)
Christian: «quiero que la parte de descargas mejore en todas y que cada una le ponga toque de su marca, quiero que me sorprendan».
- `pedido.js` escucha `utdl:descarga` (el aviso del componente común): el punto sale del logo de la barra, corre por su borde de abajo, baja por los pasillos del plano
  (la grilla de `recorrido.js`, Dijkstra con costo por vuelta, sin pisar texto, fotos, vidrio ni las otras placas) y llega arriba al medio de la placa. Su chapita
  (`T‑0153 · Ticket nuevo` → `En camino`, el número sigue al de la historia) va donde no tape texto. Al llegar: el borde se enciende por los dos lados (`.pd-borde`),
  la onda, y queda `T‑0153 · Entregado · H:MM` en el lugar de «Para esta compu»; si es la placa de esta compu se abre «Cómo se abre la primera vez».
  Sin pasillo libre (teléfono) llega sin viaje; con «reducir movimiento», quieta. `window.__pedido` para las pruebas.
- `pedido.css` · la chapita, el borde, el punto del logo en los íconos redondos (`.ic`, como el logo) y el filo de vidrio de Navegador e iPhone y Android.
- `construir.py … previa` los mete (y hace que el fondo esquive también los pasos abiertos, `.utdl-pasos li`). Para pasarlo a público con el «sí» de Christian:
  sacar el `if previa:` de ese bloque, pasar el `.utdl-pasos li` a `recorrido.js` y armar la oficial.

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

## Comparación de precios (17/12)
Christian (17/12 08:50) aprobó sumar a Planes la comparación con los más conocidos (`#comparar`, en `base-v6.html`, después de la nota de pago): barras de lo que paga un equipo de 5 o de 15 (mes a mes o pagando el año; el botón cambia `data-k` = `m5`, `a5`, `m15`, `a15`), qué trae cada uno (en el teléfono, una tarjeta por renglón) y ServiceTitan aparte. Regla: la web muestra solo lo real; los números de terceros van con «aprox.» y la fecha en el pie.
- Cada barra lleva su precio en las cuatro vistas y su largo (`--m5`… = precio / el más caro de esa vista). Si cambia un precio, se recalculan los cuatro largos de esa vista.
- Fuentes (diciembre de 2026): Jobber Connect, getjobber.com/pricing (1 usuario, extra US$ 29, opción de 12 meses) y la tabla por tramos de axisconsulting.io y unstack.us (5 usuarios: 199 mes a mes, 149 el año; 15: 399 y 299). Housecall Pro, housecallpro.com/pricing (Essentials 5 usuarios 189/149; Max 8 usuarios 329/299 y extra US$ 35). Odoo Estándar para Uruguay US$ 11,20 mes a mes y 8,95 el año (captura de Christian del 27/11 y oec.sh); su CFE con Uruware y su WhatsApp, en la documentación de Odoo. ServiceTitan: contratos anuales o de varios años según su informe anual; aprox. US$ 245 a 500 por técnico según projul.com.
- Textos nuevos en `/i18n/web/en.json` y `pt.json` (diccionario v8).

- 17/12 20:19: «tu descarga es un pedido» y la hoja de después de bajar (`data-despues="3400"`, espera a que el pedido llegue) pasaron a la pública con el «sí» de Christian.

## Inicios A, B y C (18/12, vistas previas; borradas el 19/12)
Tres versiones del inicio para elegir (A «el pedido en vivo, en vidrio», B «la red de pedidos de tu empresa», C «la marca que se mueve»). Christian eligió mezclarlas: es el **inicio D**, el de hoy (abajo).
El 19/12 (Christian: «sacar lo que no se use») se borraron sus carpetas (`inicio-a/`, `inicio-b/`, `inicio-c/`) y sus páginas: `/nuevo/olumi-a/`, `-b/` y `-c/` llevan a `/olumi/`. Quedan en git: `git show 9e531766:servidor/web/olumi-v7/LEEME.md` cuenta cada una, y `git checkout 9e531766 -- servidor/web/olumi-v7/inicio-a` (o `-b`, `-c`) las devuelve.

## Menos oscura y lo que llegó a la app (18/12)
Christian: «mejorar la web que se ve oscura de más, depende mucho del monitor» y «subir a la web todo lo nuevo».
- **Noche:** el fondo pasa de `#030304` a `#111215`, el vidrio sube un escalón y los grises de texto (`--ink2` .76, `--ink3` .6) llegan a AA; de día `--ink2` .72 y `--ink3` .64.
  La maqueta y su foto de noche llevan `filter:contrast(.88) brightness(1.12) saturate(1.05)` (en `v7.css`): los negros de la escena suben hasta el gris del fondo. En un monitor común el 60 % de la primera pantalla estaba por debajo de 16 de 255 (se ve negro puro); ahora casi nada.
- **#nuevo:** «Ya está en la app» (Olumi 1.61 y 1.62, 17/12): las cuatro tarjetas del CRM y abajo «Y para la operación»: Mi día (`nuevo-midia`), listas de control (`nuevo-listas`), informes en PDF (`nuevo-informe`) y sin señal (`nuevo-senal`), y una línea «En prueba» con lo de la beta.
  Las capturas salen de la app publicada (`/olumi/app/`) con la base simulada de la demo (`servidor/olumi-demo/`, datos inventados): guion en `/home/claude/trabajo/webs-1812/capturas-olumi.mjs` (no está en el repositorio).
- Textos nuevos: `servidor/web/idiomas-webs.py` (inglés y portugués; francés, chino e hindi en borrador).

## Inicio versión D · mezcla (18/12; pública desde el 18/12 noche)
Christian 18/12 15:36: «Mezcla sí y vemos qué sale» (lo mejor de A, B y C en un solo inicio). **Pasó a la pública el 18/12 noche** (Christian 21:08 «pasa todo a unitytech.uy», 21:12 «te dejo que elijas vos»: se eligió esta).
- **Qué es · un pedido que cuenta su historia**: de **C**, la marca gigante (la «o» es el aro del logo), su entrada, la oficina que se enciende sala por sala y la hora de Montevideo; con la letra de hoy (en la vista previa una chapita dejaba compararla con Funnel Display: en la pública no va, la identidad de Olumi es definitiva). De **B**, el plano de calles, muy tenue: líneas finas en el lado oscuro que pasan detrás de la letra y se funden con el piso de la maqueta (el velo de B tapa el galpón y el monte y se abre en un hueco suave alrededor de la oficina); sin chapitas de canales ni lluvia de pedidos. De **A**, la pila de placas de vidrio (las clases `.utdl`/`.utdl-placa` de las descargas, inclinación con el puntero, brillo en la activa) en lugar de la línea de estado de C y de la tarjeta, compacta: cada placa dice su paso y su hora, la activa muestra el detalle (alto fijo, no mueve nada); el contador abajo.
- **El ciclo (~26–30 s)**: llega un WhatsApp (una chapita chica de vidrio al lado de la «o», placa «WhatsApp de Barraca Norte») → el punto se despega, sube derecho a la calle de atrás del plano, la recorre y entra por el pasillo a la recepción: onda en perspectiva en el piso, la oficina se enciende («Lo toma Diego») → sale por la puerta a la Fiorino («En camino», onda chica), la camioneta sale por la entrada de vehículos, da la vuelta a la manzana (la calle, la avenida del este, la calle de atrás) y el punto vuelve a la «o» («Firmado», el contador suma una visita). Estela naranja que se apaga, como en las descargas. Las calles del plano se eligen con Dijkstra sobre los cruces que no quedan pegados a la letra (la tinta de cada renglón, no su caja); si no hay camino por el plano, entra como en C (por la fachada) y la vuelta desanda.
- **Teléfono y tablet de pie**: sin plano. La marca debajo de la ventana y una sola placa con su riel de cuatro pasos sobre la maqueta (de A); el punto sube por debajo de la placa a la esquina del edificio, entra, sale a la camioneta y la camioneta baja derecho a la «o». **Reducir movimiento**: todo quieto, el punto en la «o», la pila en «Firmado», el plano quieto.
- **Dónde**: es la portada de `historia.html` (marca, eslogan, botones y pila; la capa del pedido `hc-capa` y el lienzo del plano `hdRed`), más `inicio-d/inicio.css` e `inicio-d/inicio.js`, que mete `construir.py`. `/nuevo/olumi-d/` es una redirección a `/olumi/`. La vista previa (`armar.py`, `inicio.html`, `capa.html`, `red.html`, `idiomas.py`) se fue con el pase: queda en git (38cc6e1). Las de A, B y C (`inicio-a/`, `inicio-b/`, `inicio-c/`) ya no se arman sobre esta historia (buscan la portada de antes): sus páginas en `/nuevo/olumi-a|b|c/` quedan como estaban.
- **La entrada, con poco texto** (Christian: bajo el título, un eslogan de dos renglones como máximo): marca → «Tu empresa, virtual y viva.» → «Del WhatsApp del cliente al informe firmado.» → los dos botones. «Más que un CRM» se sacó de la entrada (con la marca gigante eran cuatro niveles de texto; sigue en la descripción de la página, en el menú «El CRM» y en la sección de abajo) y la marca tiene un poco más de aire hasta el título.
- **Armar y probar**: `python3 servidor/web/olumi-v7/construir.py olumi/index.html`, después `LANG=es_UY.UTF-8 LANGUAGE=es node prueba/logica.js`, `node prueba/sin3d.js` y `OUT=/carpeta TRES=es node prueba/plataformas.js`. En la consola, `__hd.est` dice por dónde va, `__hd.ver(7.5)` congela el ciclo en ese segundo y `__hd.seguir()` lo suelta. `inicio-d/prueba-d.js` saca capturas con el ciclo congelado (`MOM=2,6,9.5,13,17`).
- **Cómo está hecho**: la maqueta no se toca. El plano y el viaje se ven con la cámara del motor (`M.C`, la misma cuenta que `inicio-b/red.js`) o, sin maqueta, con la toma de la foto de la portada (`tomaFoto()`: si cambia la toma de la portada, se cambia ahí). Cada tramo del viaje guarda sus puntos en la pantalla o en metros de la escena y se vuelve a ver con la cámara de ahora (el puntero mueve la cámara y la estela sigue en su calle). El plano se dibuja solo cuando la cámara cambia; el viaje, a 30 cuadros por segundo y solo mientras pasa algo, con el inicio a la vista y la pestaña abierta. Al bajar a la historia el plano se va (la cámara recorre otros lugares).
- **El pase (18/12 noche)**: la portada, la capa y el plano pasaron a `historia.html`; `construir.py` mete `inicio.css` e `inicio.js`; sin la chapita de la letra ni Funnel Display; se sacó el código de la tarjeta de antes (`miniN`, `VIVO` en `v7.js` y su estilo en `v7.css`; `@keyframes pum` queda, lo usa el contador de la pila); la pila un poco más ancha en compu angosta (312 px: en inglés «WhatsApp from Barraca Norte» salía cortado a 1024). Diccionarios: en inglés y portugués «Bajar: …» decía «Download/Baixar» (se corrigió en las tres webs: «Scroll down» / «Descer»), y las dos frases de la tarjeta de antes que faltaban; en francés, chino e hindi (borrador) el título y «Pedir una demo», y en chino la primera placa más corta (todo con `servidor/web/idiomas-webs.py`). Queda para cuando se ofrezcan chino e hindi: ahí «En camino» está traducido como «ya viene» (la clave la comparte Girvo «En camino» en la portada); en la pila es «en viaje».

## Volver a la anterior (la de antes del inicio D)
La copia `nuevo/olumi-anterior/` se borró el 19/12 (la vuelta atrás queda en git; esa dirección lleva a `/olumi/`). La página pública de antes está **en el commit `9e531766`**. Para volver a ella, desde la raíz del repositorio, en `main` al día:
```
git show 9e531766:nuevo/olumi-anterior/index.html | sed -e '/^<!-- Copia de la página pública de Olumi/d' -e '/<meta name="robots" content="noindex">/d' -e 's#href="/olumi/"#href="./"#g' > olumi/index.html
git add olumi/index.html && git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -m "Olumi (web): vuelve la página de antes del inicio D" && git fetch -q origin main && git rebase -q origin/main && git push -q origin HEAD:main
```
(sale idéntica, byte por byte, a la que estaba el 18/12 antes del pase; el servidor la publica en su próxima vuelta, cada 10 min). Ojo: eso vuelve la página, no las fuentes, y la de antes no tiene el icosaedro en el pie ni lo de después del 18/12; si después se vuelve a armar con `construir.py`, sale el inicio D. Para volver también las fuentes: `git revert` del commit del pase (`9e531766`).

## Lo nuevo, 1.75 (1/1/2027)
Cuatro tarjetas arriba (`nuevo-mandar`, `nuevo-precio`, `nuevo-tiempos`, `nuevo-garantia`), las de la 1.70 bajan a «Para el que cotiza y para el dueño». Las capturas salen de la demo de la beta: `node servidor/web/olumi-v7/prueba/nuevo-175.cjs <carpeta>`, después se achican a 1240 x 757 en webp.
