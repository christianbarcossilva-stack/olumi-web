# Ondi Scanner · cómo está armado (para quien lo toque)

El programa es uno solo (Go, `src/`) con su pantalla adentro (`src/ui/`). Se baja como Ondi Scanner, Ondi Cámaras u Ondi Wifi
(la «puerta» la decide el nombre del archivo, ver `puerta()` en `src/main.go`). Se arma con `armar/armar.sh`.

- Publicada: la que baja la gente (`descargas/`, hoy 1.5.0). Versión de prueba aparte: `descargas/prueba/` (hoy 1.7.1), con
  su página propia sin indexar y el workflow «Ondi Scanner · versión de prueba» (`.github/workflows/scanner-prueba.yml`), que la
  abre y corre las pruebas en Mac (Apple e Intel), Windows y Linux. Armarla:
  `BETA=escaneo CANAL=prueba SOLO=scanner sh armar/armar.sh descargas/prueba`
- Pasar la de prueba a publicada (solo con el «sí» de Christian): armar sin `CANAL` en `descargas/` y subir la versión en
  `descargas/version.json` (el aviso de versión nueva de los programas viejos sale de ahí).

## 1.7.1 (prueba, 20/12): nombres que dicen qué equipo es

En la red real de Christian (Mac, router ZTE del proveedor) la tarjeta del router decía «UPNP IGD» y el modelo
`&#70;&#54;&#50;&#48;&#49;&#66;`: el router manda su descripción UPnP con entidades numéricas y el programa no las leía.
Código: `src/nombres.go` (con `nombres_test.go`).

- **Los textos de los equipos se decodifican una sola vez, donde se leen** (`limpio()`): entidades HTML/XML numéricas y con
  nombre, también doble-escapadas (`&amp;#70;` → «F»), sin caracteres de control y con los espacios juntos. Pasan por ahí las
  etiquetas XML (`etiqueta()`: UPnP, ONVIF, SADP, las reglas del router), Dahua, los scopes de ONVIF, SNMP/LLDP/CDP
  (`recorte()`), NetBIOS, el DNS inverso y el título y el `Server` de la página. La pantalla, el informe y el CSV siguen
  escapando: es texto, nunca HTML. Además, en los CSV (el del programa y el de `herr-beta/escaneo`) un texto que empieza
  con `= + - @` va con `'` adelante para que Excel no lo tome como fórmula (los números negativos no).
- **El nombre más útil gana** (`ponerNombre()` y `nombrar()`): los genéricos (`generico()`: «UPnP IGD», «IGD»,
  «InternetGatewayDevice», «WANDevice», el `SERVER` «Linux/… UPnP/…», «_gateway» de systemd, «IPC», vacíos) no le ganan a
  ninguno útil. Orden: DNS inverso, NetBIOS, lo que anuncia el equipo (Dahua, ONVIF, SADP, UPnP), el sysName de SNMP; el
  primero útil queda, y el SNMP le gana a uno genérico o al armado. Si al final no hay uno útil: un router se llama
  «Router <Marca> <Modelo>» («Router» traducido; la marca corta de la IEEE o del UPnP: «zte corporation» → «ZTE»; sin
  repetirla si ya está en el modelo), o «Router» solo; a los demás se les saca el genérico si hay modelo o página.
- El `SERVER` de SSDP ya no se usa como modelo; `modelName` y `modelNumber` no se repiten si dicen lo mismo.
- **Un escaneo guardado por la 1.7.0** se ve arreglado al abrir el programa (`arreglarViejo()` en `cargarUltimo()`).
- Pruebas: `go test` (`TestLimpio`, `TestGenerico`, `TestRouterZTE` con la descripción de este caso, `TestPrioridadNombre`);
  `revision.js` suma a la obra falsa un router UPnP en 127.0.0.5 («UPNP IGD», modelo con entidades simples y dobles) y una
  impresora en 127.0.0.6 con HTML y una fórmula escapados (lista, ficha, CSV e informe: «Router ZTE F6201B», el HTML como
  texto, nada ejecutado y la fórmula con `'`).

## 1.7.0 (prueba, 19/12): la revisión de la obra (Christian 19/12: «arrancá con 1 y 2, vamos a meterle todo»)

Seguridad y problemas de red típicos de obra, **solo lectura**: nunca inicia sesión en un equipo, nunca prueba contraseñas
(ni las de fábrica) y nunca cambia nada; mira lo que cada equipo anuncia o contesta sin clave. Entrar y cambiar la
configuración sería la versión Pro (anotada abajo, no hacerla). Código: `src/revision.go` (los avisos, sus textos en
`avisoTxt` y el semáforo), `src/dhcp.go`, `src/ruta.go`; base de fallas: `src/datos/seguridad.json`.

- **Por equipo** (semáforo rojo crítico, ámbar para revisar, verde bien; las luces son las de las bocas RJ45):
  sin activar (Hikvision SADP), fallas conocidas por marca + modelo + fecha del firmware (CVE-2021-36260, CVE-2017-7921/7923,
  CVE-2021-33044, CVE-2021-33045, cada una con su fuente; si el equipo no dice la fecha del firmware lo dice y no adivina),
  firmware de hace más de 4 años, Telnet (rojo) y FTP, video RTSP que contesta un DESCRIBE sin clave (rojo), ONVIF que
  contesta GetDeviceInformation sin clave (y de paso da el firmware), página solo HTTP en cámaras, UPnP prendido en la
  cámara, puertos abiertos a internet por UPnP del router (lee las reglas del router con GetGenericPortMappingEntry, solo
  leer), IP repetida (anuncios con dos MAC, la ARP del router por SNMP que ve otra MAC, o la MAC distinta a la del escaneo
  anterior del lugar), otra red, IP de fábrica por marca (Hikvision 192.168.1.64, Dahua 192.168.1.108…), máscara distinta
  a la de la red, y el enlace de su boca si se leyó el switch: 10 Mb/s, 100 Mb/s en un equipo de 1000 (AP, NAS, compu,
  switch, router; una cámara a 100 es normal), medio dúplex y errores de CRC (EtherLike-MIB).
- **La red**: cuántos servidores DHCP contestan (DHCPDISCOVER + DHCPINFORM por broadcast, sin pedir nunca la IP: no hay
  DHCPREQUEST). Usa el puerto 68: en Linux hace falta root; en Windows no se comparte con el cliente del sistema; en la Mac
  se intenta compartir. Si no se puede, dice «DHCP sin revisar». La puerta de enlace (ping o un puerto) y el DNS (pregunta
  por example.com: responde y encuentra, responde sin internet, o no responde), el UPnP del router y los enlaces entre
  switches.
- **Dónde se ve**: arriba de la lista («Revisión»: el semáforo y lo que pasa, que filtran la lista; la red, que explica
  qué pasa y qué hacer al tocarla), una luz por equipo (columna que se ordena; en el celular, en la esquina del ícono), las
  etiquetas de la fila, la ficha (cada aviso con por qué, qué hacer, CVSS y la fuente), el CSV (columnas «Revisión», «Qué
  pasa y qué hacer» y «Firmware»), el informe para el cliente (sección «Revisión de seguridad y de la red») y la Terminal.
  Los filtros viejos «IP repetida», «En otra red», «Sin activar» y «Telnet o FTP abierto» pasaron a la revisión (no hay
  dos botones que hagan lo mismo). Un escaneo de antes de la 1.7 se ve igual que antes y, al leer los switches, se revisa.
- **Sumar una falla conocida**: una entrada en `src/datos/seguridad.json` (marca, modelos como expresión regular, fechas
  del firmware afectadas y la fuente pública), el resumen se traduce como cualquier texto (`i18n/extraer.js` lo junta).
- **Pendiente de verificar con equipos reales**: el aviso «sin activar» de Dahua (su DHDiscover no está documentado en
  fuentes públicas: no se adivina), y los formatos de versión de Dahua por ONVIF.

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
- `node servidor/pruebas/scanner/revision.js` — 1.7: la obra falsa (`camaras-falsas.py --obra`, `dhcp-falso.py` y
  `switch-falso.py` con el AP a 100 Mb/s en medio dúplex y el NAS con errores de CRC); necesita Linux y root.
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
