# Ondi Scanner para iPhone y iPad · versión 1.1 (compilación 1)

**Nuevo en la 1.1:** el **widget con ping** y el **control «Ping al router»**.
- Para tenerlos, la app pasó a ser un **proyecto de Xcode**: `Ondi Scanner.xcodeproj`. Ya viene armado.
- **Reemplaza al `Ondi Scanner.swiftpm`**, que queda en el repositorio solo como historia: no lo abras más. Un App Playground no admite widgets.

**Qué hay en la carpeta:**
- `Ondi Scanner.xcodeproj`: lo que se abre.
- `App/`: la app.
- `OndiScannerWidget/`: el widget y el control.
- `Compartido/`: el ping, que usan los dos.
- `tienda/ficha.md`: los textos, la privacidad y las notas para el revisor.

## Qué hace (y qué no deja Apple)
- **Recorre la red wifi del teléfono**, hasta 1024 direcciones. Un equipo «está» si atiende o rechaza alguno de los puertos comunes.
- **Por cada equipo:** sus servicios (la misma lista que la versión de compu), el título de su página web, el nombre que le da el router y qué tipo de equipo parece.
- **Desde la ficha:** abrir la página del equipo, copiar la IP, **hacer ping** y **fijarlo en el widget**. La lista se comparte en CSV.
- **Ping de verdad:** usa ICMP sin privilegios, como el ejemplo SimplePing de Apple.
  - Al mismo tiempo prueba la conexión a los puertos 80, 443, 554, 8000 y 22.
  - El resultado dice cuál respondió: «2 ms · ping» o «6 ms · puerto 554».
  - Como mucho espera 2 segundos por equipo, y prueba todos a la vez.
- **Lo que el iPhone no deja a ninguna app:** ver la MAC y el fabricante, y leer la señal del wifi. Por eso no hay mapa de calor: para eso está Ondi Scanner para Windows o Mac.
- **Sin multicast:** no usa ONVIF ni SSDP. Apple los habilita solo con un permiso especial que hay que pedirle.

## El widget y el control
- **Widget chico:** los 3 primeros equipos fijados. **Widget mediano:** hasta 6.
  - Cada equipo muestra su punto, su tiempo y cómo respondió.
  - Abajo dice «Probado 05:40».
  - El botón **Ping** los prueba en el momento, sin abrir la app.
  - Sin el botón, iOS lo actualiza cuando quiere: cada 15 minutos o más.
- **Los puntos:**
  - **Verde lleno:** responde.
  - **Aro rojo:** sin respuesta.
  - **Aro gris cortado:** sin probar, en otra red o sin permiso.
  - **Apagado:** el resultado tiene más de 30 minutos.
  - La forma también dice el estado, así se entiende con el modo tintado de iOS 18.
- **Tocar el widget:**
  - En el **mediano**, cada equipo abre su ficha en la app.
  - El **chico** abre la ficha si tiene un solo equipo, y si tiene más, la lista «En el widget». iOS no deja varios toques en el widget chico.
- **Control «Ping al router»** (iOS 18 o más): en el Centro de control, la pantalla bloqueada o el botón de Acción. Prueba el **primer** equipo del widget y muestra el resultado.
- **Solo en la misma red:** si el teléfono no está en la red del equipo, no lo prueba y dice «Otra red». Así nunca marca «Sin respuesta» a un equipo que está bien.
- **El permiso de red local** lo pide la app la primera vez que escanea, y el widget usa ese mismo permiso. Si falta, el widget dice «Falta el permiso».
- **Dónde se eligen:** en la ficha de un equipo, «Fijar en el widget» (hasta 6).
  - En la ficha también se le cambia el nombre.
  - En la lista **«En el widget»** de la pantalla principal se ordenan (Editar) y se sacan (deslizar).

## 1. Abrirlo y probarlo en tu iPhone
1. Si tenés la carpeta de la 1.0 (**Descargas → Unity Tech → Ondi Scanner iPhone**), mandala a la papelera.
2. Descomprimí el zip adentro de **Descargas → Unity Tech**: queda la carpeta **Ondi Scanner iPhone**. Doble clic en **`Ondi Scanner.xcodeproj`**: se abre en Xcode.
3. Arriba, elegí tu **iPhone** enchufado y tocá **▶︎**.
   - El equipo de Apple ya viene puesto: **Christian Barcos (BK488K7F9V)**, el de Olumi.
   - El grupo compartido entre la app y el widget (`group.uy.unitytech.ondiscanner`) lo registra Xcode solo.
   - Si Xcode marca algo en rojo en **Signing & Capabilities**: elegí el objetivo («Ondi Scanner» y después «OndiScannerWidget»), tocá **Try Again**, o elegí de nuevo el equipo.
4. En el iPhone: **Escanear**. La primera vez el teléfono pregunta si puede **buscar en la red local**: tocá **Permitir** y escaneá de nuevo. Si no, la app te avisa.
5. Tocá el router → **Fijar en el widget**. Hacé lo mismo con dos o tres equipos más.
6. **Poné el widget:** mantené apretada la pantalla de inicio → **Editar → Agregar widget** → **Ondi Scanner** → chico o mediano.
7. **Poné el control:** abrí el Centro de control → mantené apretado → **Agregar un control** → **Ondi Scanner** → «Ping al router».

## 2. Crear la ficha en App Store Connect (si todavía no está)
1. **appstoreconnect.apple.com → Apps → «+» → Nueva app.**
   - Plataforma **iOS**.
   - Nombre **Ondi Scanner**.
   - Idioma **Español (México)**.
   - ID del paquete **uy.unitytech.ondiscanner** (aparece después del paso 1).
   - SKU **ONDI-SCANNER-001**.
   - Acceso total → **Crear**.
2. Copiá los textos de `tienda/ficha.md`. Privacidad: **Datos no recopilados**.

## 3. Subirla
1. En Xcode, arriba, elegí **Any iOS Device (arm64)**.
2. **Product → Archive** → **Distribute App → App Store Connect → Distribute**. El widget va adentro de la app: es una sola subida.
3. **El cifrado** ya está declarado en la app («no usa cifrado propio»), así que App Store Connect ya no pregunta.
4. Probala por TestFlight y después mandala a revisión (como Ondi).

## 4. Las capturas (las sacás vos)
Desde acá no se pueden sacar: hace falta el iPhone de verdad escaneando una red.
- **iPhone (6,9"):**
  - Con tu iPhone 17 Pro Max, escaneá la red **de tu casa o de la oficina**, nunca la de un cliente.
  - Sacá 3 o 4 capturas (botón lateral + subir volumen): la lista, el filtro de cámaras, la ficha de un equipo y la pantalla de inicio con el widget.
  - Salen justo del tamaño que pide Apple (1320 × 2868).
- **iPad (13"):**
  - En Xcode elegí el simulador **iPad Pro 13-inch** y tocá ▶︎.
  - Escaneá y guardá cada pantalla con **⌘S**. Queda en el Escritorio, en 2064 × 2752.
- Revisá que no se lea el nombre de ningún cliente en las capturas.

## Cuando cambie algo
- La versión y el número de compilación están en `ondi/scanner/armar/xcode-iphone.py` (`VERSION`, `COMPILACION`). La app y el widget llevan siempre los mismos, porque Apple lo exige.
- Lo cambia Claude: sube el número, vuelve a armar el proyecto y te pasa el zip. Vos repetís **Product → Archive**.

## Para Claude (no hace falta leerlo)
- **El proyecto se arma con un script:** `python3 ondi/scanner/armar/xcode-iphone.py`. Los identificadores son fijos: correrlo de nuevo da el mismo archivo.
- **Los íconos:** `iconos-iphone.py` (los de la app y los del widget) e `icono-iphone.py` (el ícono de la app de día, de noche y tintado, y el logo del widget).
- **Las pruebas sin iPhone:** `sh pruebas/probar.sh`. Hace `swiftc -parse` de todo y prueba el resultado, los textos, el árbitro ping o puerto, el paquete ICMP, el guardado y un ping real a 127.0.0.1.
- **Mínimos:** la app pide iOS 16 (como la 1.0) y el widget, iOS 17 (es el que tiene botones). El control aparece desde iOS 18.

## Estado (17/12)
- **Probado acá, con Swift 6.0.3 para Linux:**
  - 62 de 62 pruebas de la lógica, entre ellas un ping ICMP real.
  - El proyecto, leído y guardado con la gema `xcodeproj` sin cambios.
  - Todo el Swift, revisado contra un SDK de mentira.
- **Sin compilar con el SDK de iOS, sin probar en un iPhone real.** Si Xcode marca algo, mandame el texto del error.
