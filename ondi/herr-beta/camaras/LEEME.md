# Ondi Cámaras (en prueba) · lo que cambió el 18/12/2026

Diseño de CCTV sobre el plano: cobertura DORI con la lente real de cada modelo, paredes que tapan, vista 3D con los píxeles de la cámara, grabación, informe para el cliente. Esta carpeta es la versión en prueba (la usa la app de Ondi beta); lo publicado sigue en `ondi/herr/camaras/`.

## 1/1/2027: con el dedo y la primera vez, publicado el 2/1 (Christian: «que se vean y sean más certeras a la hora de usarse»)
- **Lupa** (`comun/lupa.js`, también en Ondi Wifi): en el celular y la tableta agranda lo que tapa el dedo. Paredes, personas, autos, rack y access points quedan donde se suelta; medir y la escala se marcan con dos toques, una punta y la otra.
- **Elegir una cámara de la lista** en el celular mandaba el plano afuera de la pantalla: `centrarEn` usa lo que deja libre la hoja y no mueve nada si ya se ve.
- **La guía** tiene un botón que hace cada paso, textos propios para el dedo, y el plano se corre para que no lo tape.
- **Ondi Wifi**: el mapa se calcula cada 10 cm en lugares chicos (antes 20): los bordes detrás de las paredes salen lisos.
- Prueba: `servidor/pruebas/herr/dedo.js`.

## Lo nuevo (comparado con JVSG IP Video System Design Tool, IPVM Camera Calculator, CCTV Design Tool y Axis Site Designer)
- **Catálogo de 32 modelos** (antes 19), con las marcas que más se instalan en la región: Hikvision, Dahua, Intelbras, Uniview, TP-Link VIGI, Hanwha, Ubiquiti, Axis y Reolink. Cada renglón lleva la hoja de datos de donde sale (nombre y enlace), y ahora también el consumo PoE (`w`), la protección (`ip`) y el WDR. Con el consumo de la hoja, el PoE deja de ser «estimado». Cómo sumar un modelo: el comentario de arriba de `catalogo.js`.
- **Mis modelos**: una cámara armada a mano (resolución, sensor, focal, ángulo) se guarda como un modelo más; los proyectos que la usan la llevan adentro (`P.mios`), así se abren igual en otra compu o en Ondi.
- **La cámara de costado** (`perfil.js`): a escala, con lo que abarca la imagen, la zona ciega, hasta dónde llega cada nivel y una persona de referencia. Se arrastra: la cámara sube y baja; en el resto, apunta. Avisa si ve las caras desde muy arriba (más de 30°), si no identifica en ningún punto o si mira al cielo.
- **Que Ondi la ubique** (`sugerir.js`): en una zona pedida, prueba cientos de lugares (pegados a paredes y columnas, o postes si no hay paredes), alturas y lentes del catálogo con las mismas cuentas de la pantalla, y propone las tres más simples que cumplen. Se ve punteada en el plano y se pone con un clic.
- **Mosaico** (botón arriba, Mayús M): todas las cámaras juntas como en la pantalla del grabador, de día o de noche, con el nivel que le da cada una a la cara o la patente; se guarda como imagen y va en el informe.
- **Lista de materiales** en la pestaña Grabación: cámaras por modelo, grabador, discos, switch PoE, cable, cajas estancas, conectores, capuchones y cordones; se saca lo que no va, se agregan renglones a mano y se baja como planilla (CSV para Excel en español). La misma lista va en el informe.
- **Copiar, cortar y pegar** (Ctrl C, X, V) donde está el mouse, también en otro proyecto; en el menú del botón derecho.
- **Planos DXF** (`dxf.js`): las capas de muros se vuelven paredes que tapan, el resto queda de fondo, y la escala sale del archivo. El DWG es cerrado: se guarda como DXF desde el programa de dibujo (la herramienta lo avisa).
- **Informe**: suma el mosaico de día y de noche, la cámara de costado de cada una y la lista de materiales con lo agregado a mano.
- **Idiomas**: español, inglés y portugués (`i18n/`, con la capa común `idiomas.js`). Adentro de Ondi toma el idioma de Ondi. El informe en PDF sigue en español.
- **Identidad de Ondi**: Oxanium en títulos, Barlow en el texto, IBM Plex Mono en códigos, botones de 4 px y tarjetas de 6 px. Las horas en 24 h.

## Pruebas (todas con `HERR=herr-beta`)
`cuentas.mjs` (cada lente contra su hoja), `grabacion.mjs`, `sugerir.mjs` (sugerir, DXF, costado, modelos propios), `pixeles.mjs`, `interfaz.mjs`, `flujo.mjs` y `mejoras.mjs` (lo nuevo en el navegador, idiomas, Ondi, compu/tablet/celular, claro y oscuro). Sin `HERR`, las de siempre prueban lo publicado.

## Pasar a publicado (solo con el «sí» de Christian)
Copiar esta carpeta sobre `ondi/herr/camaras/` (también `i18n/`, `dxf.js`, `perfil.js`, `sugerir.js`) y armar el programa; `archivos.txt` ya lista `idiomas.js` y las letras. Actualizar la página pública `ondi/camaras/` con lo nuevo.
