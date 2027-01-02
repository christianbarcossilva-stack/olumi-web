# Ondi Scanner · cómo está armado (para quien lo toque)

El programa es uno solo (Go, `src/`) con su pantalla adentro (`src/ui/`). Se baja como Ondi Scanner, Ondi Cámaras u Ondi Wifi
(la «puerta» la decide el nombre del archivo, ver `puerta()` en `src/main.go`). Se arma con `armar/armar.sh`.

- Publicada: la que baja la gente (`descargas/`, hoy **1.10.1**, 2/1/2027, con el «sí» de Christian). Versión de prueba aparte: `descargas/prueba/` (quedó en la 1.9.4: su página lleva
  a la pública hasta que haya otra para probar) y el workflow «Ondi Scanner · versión de prueba» (`.github/workflows/scanner-prueba.yml`), que la
  abre y corre las pruebas en Mac (Apple e Intel), Windows y Linux. Armarla:
  `BETA=escaneo CANAL=prueba SOLO=scanner sh armar/armar.sh descargas/prueba`
- Pasar la de prueba a publicada (solo con el «sí» de Christian): armar sin `CANAL` en `descargas/` y subir la versión en
  `descargas/version.json` (el aviso de versión nueva de los programas viejos sale de ahí).

## 1.10.1 (publicada, 2/1/2027)

Ondi Cámaras y Ondi Wifi pasan de la beta: lupa del dedo, medir con dos toques, guía con botones y mapa de wifi más fino (`ondi/herr-beta/camaras/LEEME.md`).

## 1.10.0 (publicada, 1/1/2027): Diagnóstico (Christian 1/1: «ya armarlo y ya ponerlo para la versión final»)

Botón «Diagnóstico» con tres pestañas; cada resultado se puede sumar al informe. También andan desde el celular.
- **¿Dónde se corta?** (`src/camino.go`, `/api/camino`): mira cada router hasta el destino una vez por segundo y dice si falla la red, el router o el
  operador (`veredicto`). Sin administrador: `IcmpSendEcho` en Windows, `traceroute` del sistema en la Mac y el aviso de error del socket de ping en Linux.
- **Canal más libre**: las redes de alrededor por canal, con lo que ya leía `/api/wifi`. En la Mac y en Windows hace falta el permiso de Ubicación.
- **Velocidad real** (`src/velocidad.go`): entre dos compus (puerto 47811, código de 6 números, solo IP privadas, se cierra a los 10 minutos o a los
  cinco códigos malos) o entre el celular y la compu. No usa internet.
- Pruebas: `camino_test.go`, `servidor/pruebas/scanner/diagnostico.js`. En los Windows de GitHub el ping no sale a internet (tampoco el de `tracert`):
  se comprobó contra `tracert` en una red armada con Docker.
- **Armar siempre con Go 1.27.5 o más nuevo** (`go version descargas/OndiScanner.exe` lo muestra): los más viejos no tienen los arreglos de seguridad.

## 1.9.4 (publicada, 29/12): actualizar es abrir la nueva (Christian 29/12: «prepara el arreglo… todo tiene que ser fácil para usuario»)

- **La nueva toma el lugar de la vieja** (`src/relevo.go`). Antes, si había un Ondi Scanner abierto, el que se abría después mostraba la pantalla
  del primero, aunque fuera de una versión anterior. Ahora mira la versión del que está abierto: si es más vieja, le pide que se cierre
  (`/api/salir`, así sirve también con las ya publicadas) y sigue la nueva. Con una igual o más nueva, se muestra la que está.
- **En la Mac se instala sola** (`instalar()` en `mac/main.swift`): abierta desde Descargas ofrece «Instalar» o «Actualizar», se copia a
  Aplicaciones (la de antes va a la Papelera) y sigue desde ahí. Abrir una copia vieja o repetida abre la instalada. «Ahora no» no vuelve a preguntar
  hasta que haya algo para actualizar. `--instalar` lo hace sin preguntar y `--sin-instalar` no lo ofrece (pruebas).
- La copia instalada va sin la marca de «descargada» (la persona ya aprobó la bajada) y, si la Mac no la deja abrir, sigue la bajada. `probar-mac.sh` instala así las tres puertas.
- `probar-mac.sh` y `probar-windows.ps1`, con `DESC=descargas/prueba`, abren la publicada y encima la de prueba.

## 1.9.3 (publicada, 29/12): más equipos a la vista (Christian 28/12: «este recuadro ocupa mucho, necesito ver más equipos abajo, que es lo importante»)

- **La revisión, en un renglón** (antes tres): el semáforo, los problemas (primero lo crítico, y dentro de eso lo de la red) y «La red», con una luz
  por chequeo que está bien o sin revisar; al tocarlo se abren. Los problemas de la red (`mal`, `ojo`) están siempre en el renglón. Lo que no entra queda
  detrás de «+N» (`revAjustar`, mide antes de pintar), con luz roja si guarda algo crítico. En el celular, el renglón se corre con el dedo.
- **Compu y tablet** (final de `estilo.css`): el encabezado, la barra de escanear, los filtros y el pie, más bajos. Con una sola red, su botón va al lado del campo.
- En 1440 × 860 entran 15 equipos (antes 8); en 1024 × 768, 9 (antes 1). `diseno.js` y `revision.js` lo comprueban.

## 1.9.2 (23/12)

Lo mismo que la 1.9.1 de prueba, para las tres puertas (Scanner, Cámaras y Wifi, con lo que estaba en `herr-beta/`), y la marca «MAC privada (celular o compu)»
traducida en los 16 idiomas (`fabDe` en `app.js`, `fabT` en `informe.go`). Los programas 1.5.0 avisan solos que hay una nueva. Falta: firma de Apple y de Microsoft,
probar con un switch de verdad y que revise un nativo los idiomas de abajo.

## 1.9.1 (prueba, 22/12): Cisco Catalyst con VLAN (Christian 22/12: «son marca Cisco y TP-Link, son los más habituales en Uruguay»)

Un Catalyst con IOS arma el BRIDGE-MIB por VLAN: con la clave sola muestra la VLAN 1, y en esa tabla solo están las bocas con enlace.
Hasta la 1.9.0 las bocas salían de ahí, así que un Catalyst de 28 bocas con VLAN podía mostrar una sola. Ahora, si es IOS
(`esIOS`, por la descripción), las bocas salen de las interfaces (`bocasIOS`: sin la de administración, las VLAN ni las de la pila), y la
tabla de MAC se lee en cada VLAN con `enVLAN` («clave@20» en v1 y v2c, el contexto «vlan-20» en v3). Vale para leer la red, para `/bocas`
y para `/aca`. Los CBS, SG y Catalyst 1200 y 1300 no son IOS y se leen como siempre. `/hola` suma `"ios"` a `puede`, y Ondi lo pide.
- Prueba: `TestCatalyst` contra `switch-falso.py --catalyst` (imita a un C1000: una tabla por VLAN, solo bocas con enlace, sin Q-BRIDGE), por v1,
  v2c y v3. **Falta un Catalyst de verdad**, y una pila de varios switches con una sola IP: se lee entera, pero en el rack Ondi la toma como un switch.

## 1.9.0 (prueba, 22/12): relevar la patchera con la red (Christian 22/12: «en una red que ya está hace años, ¿cómo hacemos rápido la búsqueda de la patchera?»)

La pantalla del programa no cambia: son tres pedidos nuevos para Ondi web (con el código de 6 números, como los demás), que usa
«Relevar las conexiones» de la documentación (`ondi/beta/relevo.js`). Todo en `src/vigilar.go`:

- **POST /bocas** `{version, comunidad… | guardada, lugar, equipos: "ip, ip"}`: líneas JSON mientras la página siga abierta. Primero `sw`
  (las interfaces de cada switch y cuáles tienen enlace) o `mal` (por qué no); después `cae`, `vuelve`, `salto` (se apagó y volvió entre
  dos miradas: cambió ifLastChange), `reinicio` (cambiaron todas juntas), `mudo` y `habla` (dejó de contestar y volvió) y un `pulso` por
  mirada. Mira ifOperStatus cada 0,8 s, hasta 12 switches, con el tope común de 50 pedidos por segundo. Con el switch de prueba avisa en
  menos de 1 segundo; en uno real depende de cada cuánto actualice sus datos.
- **POST /aca** (mismo pedido): en qué switch y boca está la MAC de esta compu. Primero la boca que no une switches y tiene menos equipos
  detrás; `enl: true` si solo se la ve a través de otro switch.
- **POST /ping** `{ips}`: el ping continuo de la 1.6.1, ahora también para Ondi web (switches sin administración).
- `/hola` dice `puede: ["red","bocas","aca","ping"]`: así Ondi sabe si el programa abierto sirve para esto.
- Pruebas: `TestMirarBocas` (`vigilar_test.go`) contra `servidor/pruebas/scanner/switch-falso.py --control PUERTO`, que prende y apaga
  bocas en marcha, por v1, v2c y v3; y `servidor/pruebas/documentacion/relevar-red.js` del lado de Ondi. **Falta probarlo con un switch de verdad.**

## 1.8.0 (prueba, 20/12): diseño con volumen, en dos versiones (Christian 20/12: «con esa calidad tiene que tener el software, ¿se puede mejorar todo?», «vamos con todo»)

Con el mismo tratamiento que el ícono nuevo (el radar grafito de `servidor/iconos/radar3d.py`): luz de arriba a la izquierda,
cantos con brillo, sombra de apoyo, materiales y luces con halo. La pantalla sigue siendo la misma (nada se sacó): cambia cómo se ve.

- **Los equipos con volumen** (`ondi/herr-beta/escaneo/visual.js`, común con Ondi Escaneo web): 18 dibujos SVG hechos en código
  (96 × 72, el más pesado, el switch con sus 16 bocas, 5,3 KB): router, switch, cámara bullet, domo, torreta y PTZ, grabador, access point, celular, tablet,
  compu de escritorio (monitor y gabinete), notebook, Mac, impresora, NAS, IoT, televisor o Chromecast y «equipo». Materiales:
  plástico (blanco de día, grafito de noche, como el ícono), aluminio, plástico oscuro, vidrio de lente con su reflejo y
  pantallas con fondo y reflejo. Solo degradados (sin filtros): 1000 dibujos no pesan. Las lucecitas de estado toman el color
  de la revisión (`figura(e, tipo, sem)`: v, a, r). Los colores de los materiales son variables de CSS (`--ovc1`…): de día y de
  noche, y al cambiar el tema se rearman los degradados (Chromium no los repintaba solo).
  - Formas nuevas (`formaV(e)`): **notebook** (por el modelo o el nombre: MacBook, ThinkPad, Latitude…, o «NB-»), **Mac** (el
    identificador de Bonjour: iMac, Mac mini, Mac14,2…) y **televisor o Chromecast** (Bonjour `_googlecast`, `_airplay`,
    `_androidtvremote2` o el nombre). Lo que dice «Qué es» en la lista, el CSV y el informe no cambia. Arreglo: las Hikvision
    `DS-2CD2T…` (la T es bullet) se dibujaban como domo.
  - **Los íconos chicos de la lista** (24 px): la ficha del color del tipo con relieve (degradado, brillo arriba, sombra) y la
    silueta con su sombrita (dos `<use>`, sin filtros); los huecos en el color del tipo más oscuro, como hundidos.
- **La ventana** (`src/ui/`): arriba a la izquierda el radar grafito (`src/ui/icono.svg` = `ondi/scanner/icono.svg`; antes era el
  de Ondi). Lo que es de Ondi («Mandar a Ondi», el aviso de abajo) lleva el ícono azul de Ondi (`src/ui/ondi.svg` =
  `servidor/iconos/ondi-3d.svg`). Las letras de Ondi: Oxanium en títulos, Barlow en el texto, IBM Plex Mono en IP y MAC (salen de
  `letras/`, que el armado mete en el programa: `herr-beta/escaneo/archivos.txt`). La pantalla vacía: el radar 3D con el barrido
  que gira (quieto con «reducir movimiento»). Las luces de la revisión como LED de boca RJ45, con brillo y halo.
- **Dos versiones del estilo para comparar** (`html[data-estilo]`, al final de `estilo.css`), en **Apariencia** (botón del círculo
  a medias, arriba a la derecha, al lado del de cerrar):
  - **A «Estudio»** (la de entrada): superficies mate con relieve suave, botones como teclas (se hunden al tocarlos, los filtros
    elegidos quedan hundidos), campos hundidos, el botón azul con brillo, y los equipos de la ficha y de Íconos sobre un fondo de
    estudio de fotos.
  - **B «Vidrio»**: fondo de color (los azules, aqua y violeta de Ondi) y vidrio translúcido como macOS 26 en la barra de arriba,
    la de escanear, los filtros, la revisión, las fichas de Íconos, la ficha del equipo y los paneles; la lista queda sólida para
    leer bien (no todo de vidrio).
  - El mismo panel tiene el **modo noche** (el interruptor común de las apps, `tema.js`) y «Automático» (como la compu). Queda en
  esta compu (`localStorage`: `ondi.scanner.estilo`, `ondi.scanner.tema`) y se pone antes de pintar (sin parpadeo). En la prueba
  dice «Versión de prueba: probá los dos estilos y decinos cuál queda.». Cuando Christian elija, la otra se puede sacar o dejar
  como opción. El menú de idiomas (idiomas.js) de noche ahora también va oscuro.
- Textos nuevos en los 16 idiomas (Apariencia, Estudio, Vidrio, Modo noche, Automático, Notebook, Mac, Televisor o Chromecast…).
- Pruebas: `servidor/pruebas/scanner/diseno.js` (nueva): los 18 dibujos distintos y livianos, Apariencia (estilo y tema, que
  quedan), 1068 equipos en menos de 400 ms, y las capturas de A y B en 1440/1024/768/390, claro y oscuro, con la red grande y una
  revisión de obra inventada, ficha, Íconos, Red y la pantalla vacía. Más las de siempre (`go test`, `lista.js`, `funciones.js`,
  `celular.js`, `moviles.js` con 360 px, `revision.js`, `redes.js`, `revisar-web.js`, herr-beta escaneo y el motor).

## 1.7.3 (prueba, 20/12)
- Ícono propio del programa: `ondi/scanner/icono.svg`, el radar en grafito con volumen (estilo de los íconos de Apple), elegido por Christian («vamos con la B»). Antes el programa usaba `ondi/icono.svg`, el de la app Ondi, y en el Dock se confundían. Lo usan `armar/armar.sh` (puerta scanner) y `armar/kit-mac.sh`. Ondi sigue azul.

## 1.7.2 (prueba, 20/12): celulares y tablets (Christian 20/12: «falta que aparezca el celular iPhone conectado»)

Christian probó la 1.7.1 en su casa y su iPhone, en el mismo wifi, no aparecía: un equipo existía solo si contestaba el ping
o uno de los TCP 80/443/554/445/22, y un iPhone (o un Android) con la pantalla bloqueada no hace ninguna de las dos cosas.
La tabla ARP se usaba solo para ponerle la MAC a los que ya habían contestado, y no había Bonjour.
Código: `src/vecinos.go` (la tabla ARP con su estado), `src/mdns.go` (Bonjour), `src/moviles.go` (qué es un celular y la
MAC que cambia), `src/datos/modelos.json` (los modelos de Apple), y lo que los junta en `src/nucleo.go`.

- **Los que contestan solo a nivel de red** (`vecinos.go`): después del recorrido, cada IP de la red recorrida que está en
  la tabla ARP de la compu con una MAC válida (no incompleta, ni de difusión, ni multicast) es un equipo, aunque no haya
  contestado el ping ni los puertos. Se marca «Solo a nivel de red» (con el porqué) y en «Respuesta» dice ARP.
  **Para no mostrar equipos que ya se fueron** (la tabla guarda MAC viejas; la Mac, hasta 20 minutos), se toma solo lo que
  el sistema confirmó en este escaneo (el recorrido le manda paquetes a todas las IP, así que el sistema vuelve a preguntar):
  - Linux (`ip -4 neigh`) y Windows (`Get-NetNeighbor` por PowerShell, sin administrador; tarda menos de un segundo):
    REACHABLE, DELAY o PROBE sí; STALE solo si no estaba antes del escaneo; INCOMPLETE, FAILED, Unreachable y las fijas no.
  - Mac (`arp -anl`): la columna «Expire(I)» (cuánto falta para que venza lo último que se recibió de ese equipo): vigente
    sí; vencida solo si no estaba antes. Si el sistema no da el estado (`arp -an`, `arp -a`): solo lo que apareció durante
    el escaneo (se compara la tabla de antes con la de después).
  - Una IP que contestó Bonjour está, aunque su entrada sea vieja. Una MAC que aparece en dos o más IP no suma (un router
    o un AP con proxy ARP contesta por todos). A esos equipos se les busca el nombre en el DNS (el del DHCP del router).
  Los formatos de verdad de cada sistema se anotan en `TestVecinosSistema` (en los runners: Mac Apple e Intel, Windows,
  Linux); `TestLeerARP` prueba Mac (`arp -an` y `-anl`), Linux (`ip neigh` con estados), Windows en inglés y en español y
  Get-NetNeighbor.
- **Bonjour / mDNS** (`mdns.go`), sin permisos de administrador y sin necesitar el puerto 5353 (que en la Mac es de
  mDNSResponder): mientras se recorre, por multicast a 224.0.0.251:5353 por cada placa, desde un puerto cualquiera (los
  equipos contestan directo a ese puerto, «legacy unicast») y, si se puede compartir el 5353 (Go lo abre con
  SO_REUSEADDR/SO_REUSEPORT), también desde ahí. Al terminar, la misma pregunta directo a IP:5353 de cada equipo visto y de
  cada IP de la tabla ARP, con el PTR inverso (`20.0.168.192.in-addr.arpa`, que iOS contesta bloqueado). Se preguntan
  `_companion-link`, `_apple-mobdev2`, `_rdlink`, `_airplay`, `_raop`, `_googlecast`, `_androidtvremote2`, `_hap`,
  `_printer`/`_ipp`, `_smb`, `_http` y otros (`servBonjour`); si llega una instancia sin modelo, se le pide su
  `_device-info` (TXT `model=iPhone18,2`). Se saca el nombre que le puso el dueño (gana sobre el del DNS: es el que
  reconoce el cliente), el host (`iPhone-de-Ana.local`), el modelo (`model`, `rpMd`, `am`, `md`, `ty`, `product`) y los
  servicios. Lo que contesta otro por él (el «Sleep Proxy» de un Apple TV) va a la IP de su registro A. Textos por
  `limpio()`. Nombres con compresión, sin vueltas infinitas y sin romperse con paquetes cortados (`TestBonjourRoto`).
- **Celulares y tablets** (`moviles.go`), tipo `movil` (el que ya existía: así los escaneos guardados y Ondi web siguen
  iguales), «Celular o tablet», color rosa de la fibra, con su dibujo de celular o de tablet (`visual.js`: iPad, Galaxy Tab…)
  en la lista, la vista Íconos y la ficha; el filtro «Celulares» de la barra. Se reconoce, de lo más seguro a lo menos:
  por Bonjour (el modelo iPhone/iPad, o `_apple-mobdev2`, que solo anuncian iOS y iPadOS); por el nombre de la red
  («iPhone», «iPad», «android-…», «Galaxy», «Pixel», «Redmi»…); y, **probable**, por una MAC privada (o de un fabricante de
  celulares si contestó solo ARP) sin ningún puerto abierto: dice «Probablemente un celular» (con puertos: «Celular o
  compu»). Bonjour también dice qué son las Mac (compu), los Chromecast, televisores y HomeKit (IoT) y las impresoras.
- **El modelo legible**: `src/datos/modelos.json` (datos, no código): identificador de Apple → nombre comercial, iPhone
  desde el 8 (incluidos 16e, 17, 17 Pro, 17 Pro Max, Air, 17e, 18 Pro, 18 Pro Max y Duo) e iPad desde 2017 (incluidos
  los M4/M5 y el mini A20 Pro). Fuentes: everymac.com (listas de identificadores de iPhone, iPad e iPhone Duo) y
  theapplewiki.com (iPhone18,5, iPhone19,2, iPhone19,3), consultadas el 20/12/2026. Si no está, se muestra el
  identificador tal cual. En la ficha y el CSV: «iPhone 17 Pro Max (iPhone18,2)». Sumar uno nuevo: una línea en el JSON.
- **La MAC que cambia** (iOS «Dirección privada de Wi-Fi» rotativa, Android aleatoria): dos MAC privadas en la misma IP
  (la del escaneo anterior o la que ve el router por SNMP) no dan «IP repetida» ni «Cambió la MAC» (`rotada()` en
  `revision.go`); si una de las dos es de fábrica (una cámara reemplazada por un celular, por ejemplo) sí se avisa. Al
  comparar con el escaneo anterior, un celular con MAC privada que no se encuentra por la MAC es el mismo si la vieja
  también era privada y tiene el mismo nombre útil o la misma IP (no sale «Nuevo» y conserva su nota). Los celulares
  que no están no se listan como «Ya no responde»: van y vienen. Un celular nunca queda en rojo por no tener puertos.
- **Dónde se ve**: la lista (ícono, «Solo a nivel de red», ARP en Respuesta), el estado «Solo a nivel de red» arriba de
  la lista (filtra), la ficha («Responde: Solo a nivel de red» y por qué, el modelo con su identificador, los servicios
  Bonjour, «Se encontró por: la tabla ARP de esta compu, Bonjour (mDNS)»; sin «Encender» en los celulares), buscar
  (también por el identificador y los servicios), el CSV («Estado»), el informe («Celular», «Tablet», «Probablemente un
  celular»; en Servicios, «Solo a nivel de red») y la Terminal. Textos nuevos en los 16 idiomas.
- Pruebas: `go test` (`TestLeerARP`, `TestSoloRed`, `TestVecinosSistema`, `TestBonjourIPhone` con las respuestas de un
  iPhone armadas con el formato de iOS —compresión, cache-flush, TTL 10, AAAA y NSEC que se ignoran; no son capturas de un
  iPhone real—, `TestBonjourChromecast`, `TestBonjourRoto`, `TestPreguntaMDNS`, `TestModelos`, `TestCelulares`,
  `TestMACRotada`) y `servidor/pruebas/scanner/moviles.js` (necesita Linux y root): una red falsa de verdad (un puente y
  tres equipos en su propio espacio de red) con un iPhone que no contesta el ping ni los puertos pero sí ARP y Bonjour
  (`iphone-falso.py`), un Android solo ARP con MAC aleatoria y un equipo de siempre; lista, filtro, ficha, Íconos, CSV,
  informe, claro y oscuro, compu, tablet y celular, los 16 idiomas y un segundo escaneo con la MAC del iPhone cambiada.
- **Sin probar con un iPhone real**: que un iPhone 17 Pro Max bloqueado conteste el PTR inverso y el `_device-info` en la
  red de Christian (lo dicen las fuentes y así se armó el iPhone falso, pero no se vio un paquete de verdad), y el
  comportamiento de la tabla ARP de la Mac con un celular que se fue hace minutos.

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
- `node servidor/pruebas/scanner/diseno.js` — 1.8: los dos estilos (Estudio y Vidrio), el tema y los equipos con volumen, con capturas
  (usa el 47800: si está ocupado, `unshare -n sh -c 'ip link set lo up; node …'`).
- `node servidor/pruebas/scanner/moviles.js` — 1.7.2: celulares y tablets con una red falsa de verdad (netns, puente,
  `iphone-falso.py`); necesita Linux, root, iproute2, iptables y ping.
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
