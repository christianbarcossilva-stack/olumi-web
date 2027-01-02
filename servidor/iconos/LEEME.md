# Íconos con volumen (familia «3D», 20/12/2026)

Christian (20/12): «algo más 3D como Apple, todos los íconos con más detalle»; Ondi en azul y Ondi Scanner en gris (eligió la B, grafito). «Si ya metele, vamos con todo»: la misma familia para Cámaras, Wifi, Olumi y Kliva.

Lenguaje común: base squircle (rx 230 en 1024) con gradiente y luz arriba a la izquierda, piezas con material (metal, vidrio, plástico), brillo especular, sombras suaves y canto de vidrio fino. Herramientas de Ondi sobre grafito (como el Scanner); Olumi y Kliva sobre su carbón `#1E1F23`, con su misma forma y colores.

- `iconos3d.py`: genera **toda** la familia (`python3 iconos3d.py`). Cada `X-3d.svg` (con esquinas: Mac, web, Windows) sale también como `X-3d-ios.svg` (a sangre, sin esquinas ni canto: iOS pone la máscara). Solo degradados, `feGaussianBlur` y `feDropShadow` con la zona del filtro en todo el lienzo, para que Safari lo dibuje igual que Chrome.
- `radar3d.py`: el radar de Ondi y del Scanner (y las pruebas A/B/C del 20/12 si se corre solo).
- `ondi-3d(-noche).svg`, `-ios`: Ondi azul; de noche grafito con cian. Exportados a `servidor/ondi-app/nativo/App/Assets/AppIcon.appiconset/` (1024, RGB sin alfa).
- `ondi-3d-chico.svg` y `scanner-3d-chico.svg` (1/1/2027, Christian: «me gustan esos iconos»): para verse de 18 a 48 px, sin grilla y con el radar más grande. Logo adentro de Ondi (`ondi/beta/icono.svg`, en lugar de los hilos) y de los dos widgets.
- `scanner-3d(-ios)-noche.svg`: el Scanner de noche, para el iPhone (`ondi/scanner/armar/icono-iphone.py`).
- `scanner-3d.svg`: Ondi Scanner, grafito con punto azul (= `ondi/scanner/icono.svg`).
- `camaras-3d.svg`: Ondi Cámaras, cámara bala de aluminio con visera y lente de vidrio, y el cono de cobertura verde/amarillo/naranja.
- `wifi-3d.svg`: Ondi Wifi, los dos arcos (azul y verde) como piezas con espesor y el punto amarillo.
- `olumi-3d.svg`: Olumi, el aro amarillo como anillo macizo y el punto naranja.
- `kliva-3d.svg`: Kliva, la K de aluminio, el paso punteado y el punto violeta (la persona que entra).
- Solo Ondi tiene ícono de noche; los demás ya son oscuros y no lo necesitan.

## Dónde está aplicado (prueba) y qué falta para el pase (solo con el «sí» de Christian)

**Ondi Cámaras y Ondi Wifi** — ya están en la prueba: `ondi/herr-beta/camaras/icono.svg` y `ondi/herr-beta/wifi/icono.svg` (favicon, cabecera y logo de los informes). Al pasar `herr-beta` → `herr` quedan en lo público, y `ondi/scanner/armar/armar.sh` arma los programas Ondi Cámaras y Ondi Wifi (.exe/.app) con ese mismo `../herr/<herramienta>/icono.svg`. Las páginas públicas `ondi/camaras/` y `ondi/wifi/` y la tienda/descargas que muestren el ícono viejo: revisar y cambiar en el mismo pase.

**Ondi** — en la beta ya está. Para el pase, además de copiar `ondi/beta` a `ondi/app`: `ondi/app/icono-{180,192,512}.png` ← `pase/ondi-*.png` (el manifest, `maskable` aparte con `pase/ondi-512-maskable.png`), `ondi/icono.svg` ← `ondi-3d-chico.svg`, el logo de los hilos en `ondi/index.html` y `ondi/scanner/index.html`, y el programa de compu (`servidor/escritorio-ondi`, `icono.png` y `ondi.icns`).

**Olumi** — no se tocó nada de la app ni de la web. Archivos listos en `pase/`:
- `olumi/app/icono-180.png` y `olumi/beta/icono-180.png` (apple-touch) ← `pase/olumi-180.png`
- `olumi/app|beta/icono-192.png` (favicon de `olumi/index.html` y de la app) ← `pase/olumi-192.png`
- `olumi/app|beta/icono-512.png` ← `pase/olumi-512.png`. El manifest dice `"purpose": "any maskable"`: conviene separarlo en dos entradas, `any` con `olumi-512.png` y `maskable` con `pase/olumi-512-maskable.png` (a sangre; el dibujo entra en la zona segura).
- Mac `servidor/escritorio-olumi/olumi.icns` y Windows `servidor/instaladores/olumi.ico`: generarlos con las mismas herramientas del Scanner (dejan el margen y la sombra de la grilla de macOS):
  `cd ondi/scanner && T=$(mktemp -d) && node armar/iconos.js ../../servidor/iconos/olumi-3d.svg $T && python3 armar/iconos.py $T` → `$T/ondi.icns` y `$T/ondi.ico`, renombrar a `olumi.*`.
- iPhone/iPad (cuando se arme): `AppIcon.appiconset` ← `pase/olumi-1024-ios.png` (1024, RGB sin alfa).
- El logo plano de la cabecera de la web (`olumi/index.html`, SVG en línea) es la marca, no el ícono de la app: queda como está salvo que Christian pida otra cosa.

**Kliva** — no se tocó nada. Archivos listos en `pase/`:
- `kliva/icono.svg` (favicon de la web) ← `kliva-3d.svg`; `kliva/icono-180.png` (apple-touch) ← `pase/kliva-180.png`
- Mac: `servidor/instaladores/kliva/icono-512.png` (de ahí `mac.sh` arma `kliva.icns`) ← `pase/kliva-mac-512.png` (ya con el margen de macOS)
- Windows `servidor/instaladores/kliva.ico`: con el mismo comando de arriba sobre `kliva-3d.svg`.
- iPhone (si se arma): `pase/kliva-1024-ios.png`.
- Los `*-asistente.bmp` de los instaladores de Windows llevan el ícono viejo: rehacerlos en el pase si se quiere todo parejo.

Revisión: Chromium y librsvg (otro motor) dan el mismo dibujo (diferencia < 0,4 %). WebKit no se pudo instalar en el servidor de pruebas: mirar una vez en Safari antes del pase.
