# Ondi Scanner · cómo está armado (para quien lo toque)

El programa es uno solo (Go, `src/`) con su pantalla adentro (`src/ui/`). Se baja como Ondi Scanner, Ondi Cámaras u Ondi Wifi
(la «puerta» la decide el nombre del archivo, ver `puerta()` en `src/main.go`). Se arma con `armar/armar.sh`.

- Publicada: la que baja la gente (`descargas/`, hoy 1.5.0). Versión de prueba aparte: `descargas/prueba/` (hoy 1.6.1), con
  su página propia sin indexar y el workflow «Ondi Scanner · versión de prueba» (`.github/workflows/scanner-prueba.yml`), que la
  abre y corre las pruebas en Mac (Apple e Intel), Windows y Linux. Armarla:
  `BETA=escaneo CANAL=prueba SOLO=scanner sh armar/armar.sh descargas/prueba`
- Pasar la de prueba a publicada (solo con el «sí» de Christian): armar sin `CANAL` en `descargas/` y subir la versión en
  `descargas/version.json` (el aviso de versión nueva de los programas viejos sale de ahí).

## 1.6.1 (prueba, 18/12): lo que pidió Christian mirando la 1.6

- **Lista densa** (vista «Lista»): una línea por equipo (32 px), con el ícono chico del tipo al principio (`OndiVisual.mini`,
  `ondi/herr-beta/escaneo/visual.js`: el mismo dibujo en 24 × 24 sobre una ficha del color del tipo, con los hilos de la fibra:
  cámara azul, grabador violeta, access point aqua, switch verde, router naranja, impresora marrón, NAS pizarra, compu negra,
  celular rosa, IoT amarillo). Columnas que se ordenan (la IP como número), las que no entran se van según el ancho de la lista
  (consultas de contenedor). Buscar en todos los datos, varias palabras a la vez («ap patio», «vlan 40», «rtsp»), lo encontrado
  marcado, la cuenta «14 de 263». Teclado: `/` busca, flechas recorren y abren la ficha, Esc cierra. 263 equipos se pintan en
  menos de 20 ms; 1000, en menos de 100 ms. La vista de tarjetas pasa a llamarse «Íconos».
- **Ping continuo** (`src/ping.go`, `/api/ping`): con el ping del sistema (sin permisos de administrador), uno por segundo, a uno
  o a varios (hasta 64). Desde la fila (botón al final), la ficha (latido, mín./prom./máx., perdidos y TTL) o una IP que no
  está en la lista (se busca y aparece «Hacerle ping»). Arriba de la lista, la tira con los que se están pingueando y «Parar
  todos». El programa deja de pinguear solo lo que nadie pidió en 5 segundos.
- **La red de esta compu** (`misRedes()` en `src/escaneo.go`, `src/placas_*.go`): primero la placa por donde sale (la de la
  ruta por defecto), con su máscara de verdad; si es wifi, el nombre de la red (Windows: `netsh`; Mac: la app con Localización
  o `ipconfig getsummary`; Linux: `iwgetid`, `iw` o NetworkManager). Un botón por placa para elegirla; se puede escribir a
  mano. Una red más grande que /22 propone la /24 de la compu y lo explica (si es /20 o /21, ofrece también «Toda»). Se filtran
  las placas virtuales (VPN, máquinas virtuales, contenedores).
- **Idiomas** (`src/idioma.go`, `src/ui/traducir.js`): ver abajo.
- **Arreglo**: en la ficha, «Servicios» salía «(80), (554), (37777)» cuando el escaneo no traía el nombre (pasa con los equipos
  que vienen del SNMP o de los anuncios). Ahora el nombre sale del puerto: «HTTP 80 · RTSP 554 · SDK Dahua 37777», igual en la
  lista, el CSV y el informe.

## Idiomas

16: es, en, pt, fr, de, it, ru, zh-CN, ja, ko, ar (de derecha a izquierda), hi, tr, pl, id, vi.

- La primera vez que se abre, la **bienvenida** para elegir el idioma (con el del sistema ya marcado y cada idioma escrito en su
  idioma). Después se cambia con el globo de arriba. Queda en esta compu (`idioma.txt` en la carpeta de configuración) y lo usan
  la pantalla, el teléfono, el informe para el cliente y las otras puertas.
- **Ondi Cámaras y Ondi Wifi** tienen su capa (`idiomas.js`, es/en/pt). Cuando el programa las abre les pasa el idioma una vez
  (`idiomaHerramientas()` en `src/idioma.go`; si no lo tienen, inglés). Si después se cambia adentro de ellas, se respeta.
  Probado con sus versiones de prueba adentro (`lista.js` arma con `--beta escaneo,camaras,wifi`).
- **Cómo se traduce**: la pantalla está escrita en español; `t('texto en español', { n })` busca en el diccionario
  (`src/ui/i18n/<idioma>.json`, el programa lo mete en la página, no se espera nada). Lo que manda el programa (errores de SNMP,
  de la red, etc.) pasa por `tS()`, que reconoce las claves con `{x}` (lista en `i18n/servidor.txt`). El informe se traduce en
  Go con `T()` y el mismo diccionario.
- **Agregar o cambiar un texto**: escribirlo en español en el código, `node ondi/scanner/i18n/extraer.js` (rehace `es.txt`:
  «id|texto», el id sale del texto), agregar la línea «id|traducción» en cada `i18n/<idioma>.txt` y
  `node ondi/scanner/i18n/armar.js` (arma los JSON y avisa lo que falta o tiene distintas marcas `{x}`, `%d`, `<b>`).
  `go test` (TestDiccionarios) y `servidor/pruebas/scanner/lista.js` fallan si queda algo sin traducir.
- **Que lo revise un nativo** (traducciones hechas con cuidado de los términos de redes, pero sin revisión humana):
  - Antes de publicar, sí o sí: **ar** (árabe), **hi** (hindi), **ja** (japonés), **ko** (coreano), **zh-CN** (chino), **vi**
    (vietnamita), **tr** (turco: «switch» se dejó en inglés para no confundir con «anahtar», que es la clave) y **pl** (polaco).
  - Conviene: **ru**, **id**, **de**, **it**, **fr**.
  - Revisadas por el mismo criterio que la web: **en**, **pt** (pt-BR: «Escanear», «varredura»).
  - Lo que no se traduce a propósito: IP, MAC, VLAN, PoE, SNMP, LLDP, CDP, RTSP, ONVIF, SADP, NAS, IoT, Wi-Fi, nombres de marcas
    y de protocolos (HTTP, SSH, RDP, SMB, Telnet, FTP, Winbox, SDK Hikvision/Dahua).

## Pruebas

- `cd ondi/scanner/src && go test .` (SNMP, red falsa, cofre, LLDP/CDP, idiomas, diccionarios, `netsh`, ping real a 127.0.0.1
  —en los runners de Mac, Windows y Linux—, las redes de la compu).
- `node servidor/pruebas/scanner/lista.js` — 1.6.1: lista densa con 263 equipos (red-grande.js), ping, red automática,
  bienvenida y los 16 idiomas en compu y celular (sin textos sin traducir, sin desbordes, árabe de derecha a izquierda,
  informe y otras puertas).
- `redes.js` (1.6, necesita root), `funciones.js`, `celular.js`, `revisar-web.js` (escriben `idioma.txt` = es para no ver la
  bienvenida).

## Anotado para más adelante (no hecho)

- **Versión Pro** (Christian 18/12, «queda anotado, pero no hacerlo»): entrar a la configuración de las cámaras y cambiarles la
  IP desde el programa, como SADP de Hikvision o ConfigTool de Dahua. Hoy Ondi Scanner solo lee y lo dice.
- Pedido del equipo de Wifi (pendiente): medir velocidad real (tipo iperf) entre la compu y otro Ondi Scanner; `iw scan` con
  «last seen» en Linux; ruido en Windows.
