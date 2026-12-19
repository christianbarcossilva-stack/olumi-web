# Ondi Wifi (beta) · diseñar y medir el wifi sobre el plano

Página propia que sirven la web (`/ondi/herr-beta/wifi/`), el programa Ondi Scanner y la app de Ondi (iframe con `?en=ondi`). Anda sin internet: todo lo de afuera de esta carpeta está en `archivos.txt`.

## Archivos
- `datos.js`: bandas y canales, materiales (ITU-R P.2040, NYU, Hamina), ambientes (ITU-R P.1238), losas, diagramas de antena (de techo, omni y direccional según 3GPP TR 38.901), el catálogo de access points (potencia, ganancia, flujos, generación, consumo PoE, exterior, apertura de la antena; cada número con su fuente en `D.F`), requisitos, perfiles de uso para la capacidad y escalas de color.
- `modelo.js`: las cuentas, sin pantalla (paredes, propagación multipared, antena, capacidad y aire de cada canal, interpolación de lo medido, calibración, plan de canales, ubicar APs). Corre en `calculo.js` (segundo plano) y en las pruebas con Node.
- `paredes-auto.js`: busca los muros en la imagen del plano (trazos oscuros horizontales y verticales), los une en las esquinas, los agrupa por espesor y propone las puertas.
- `app.js` (estado, paneles, capacidad, paredes del plano, AP propio), `lienzo.js` (el dibujo y el puntero), `medir.js` (Ondi Scanner), `informe.js` (PDF y lista de materiales en CSV), `proyectos.js` (IndexedDB, archivos `.ondiwifi`, el ejemplo), `ondi.js` (Guardar y Abrir en Ondi).
- `i18n/en.json`, `i18n/pt.json`: la capa común `idiomas.js` traduce lo que se ve (misma clave de idioma que Ondi: `ondi.idioma`). El informe en PDF sale en español.

## Agregar un access point al catálogo
Una línea en `D.MODELOS` (`datos.js`) con `marca`, `n`, `gen` (`6`, `6E`, `7`), `poe` (W máximos), `ext` si es de exterior, `diag` (`techo`, `omni` o `sector`) y por banda `pot` (dBm), `gan` (dBi), `ss` (flujos) y, si es direccional, `haz` y `hel` (apertura en grados). La fuente va en `D.F` con su dirección. Lo que no está, cada uno lo carga en su proyecto («Un modelo que no está», en la herramienta Access point).

## Pruebas (`servidor/pruebas/herr/wifi/`, apuntan a esta copia; con `ONDI_HERR=herr` a la publicada)
`calculos.js` (cuentas, catálogo, antena, capacidad, paredes del plano) · `recorrido.js` (medir con el Scanner falso) · `editar.js` · `programa.js` · `ondi-web.js` · `informe.js` · `oficina.js` · `novedades.js` (capacidad, AP direccional, paredes del plano, AP propio, CSV) · `pantallas.js` (5 anchos, claro y oscuro, es/en/pt, adentro de Ondi) · `capturas.js`.

## Pasar a publicado (solo con el «sí» de Christian)
Copiar esta carpeta sobre `ondi/herr/wifi/` (sin `LEEME.md` si no se quiere en el programa) y armar Ondi Scanner para que la lleve. Las pruebas se corren con `ONDI_HERR=herr`.
