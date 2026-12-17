# Ondi Scanner 1.1 (iPhone y iPad) · lo que se carga en App Store Connect

Para copiar y pegar. Todo es verdad:
- La versión de iPhone **sí hace ping**: ICMP sin privilegios, y si no contesta, prueba la conexión a puertos comunes. Siempre dice cuál de los dos usó.
- **No** muestra MAC ni fabricante y **no** lee la señal del wifi, porque Apple no lo deja a ninguna app. Eso no se promete.

## 1. Información de la app

| Campo | Qué poner |
|---|---|
| Nombre | **Ondi Scanner** |
| Subtítulo (30) | **Qué equipos hay en tu wifi** |
| Categoría principal | **Utilidades** · secundaria: **Herramientas para desarrolladores** |
| Clasificación por edad | **No** a todo → **4+** |
| Política de privacidad | https://unitytech.uy/ondi/privacidad/#scanner |
| Derechos de autor | 2026 Unity Tech |
| Precio | **Gratis**, sin compras dentro de la app |

## 2. Versión 1.1

**Novedades de esta versión** (la primera vez que se sube, este campo no aparece: va directo la descripción):
> • Widget con ping: fijá hasta 6 equipos (el router, el grabador, el switch) y miralos desde la pantalla de inicio. Tocá Ping y los prueba al momento, sin abrir la app.
> • Control «Ping al router» para el Centro de control, la pantalla bloqueada y el botón de Acción.
> • Ping desde la ficha de cada equipo, con sus milisegundos.

**Texto promocional:**
> Recorré la red wifi en segundos y mirá qué hay: cámaras, grabadores, routers e impresoras. Y con el widget, hacele ping a tus equipos sin abrir la app.

**Descripción:**
> Ondi Scanner recorre la red wifi a la que está conectado tu iPhone o iPad y te muestra los equipos que responden.
>
> POR CADA EQUIPO
> • Su dirección IP y el nombre que le da el router.
> • Qué servicios atiende: web, video RTSP, Hikvision, Dahua, SSH, Winbox, impresión, carpetas compartidas y más.
> • El título de su página web.
> • Qué tipo de equipo parece: cámara o grabador, router, access point, impresora, computadora, NAS, IoT o celular.
>
> DESDE LA FICHA
> Hacele ping, abrí su página o copiá su IP.
>
> WIDGET CON PING
> Fijá hasta 6 equipos en el widget de la pantalla de inicio. Cada uno muestra si responde, en cuántos milisegundos y si fue por ping o por un puerto. Tocá Ping y los prueba al momento, sin abrir la app. Con el control «Ping al router», lo mismo desde el Centro de control o el botón de Acción.
>
> PARA EL TRABAJO
> Filtrá por tipo, buscá por IP o nombre y compartí la lista en CSV para abrirla en Excel.
>
> PRIVADO
> Lo que encuentra queda en el teléfono. No pide cuenta, no tiene publicidad ni medición de uso.
>
> El iPhone no deja que ninguna app vea la MAC ni el fabricante de los equipos. Para eso está Ondi Scanner para Windows y Mac, gratis en unitytech.uy/ondi/scanner.
>
> Hecho en Uruguay por Unity Tech, los de Ondi: el monitoreo de redes y cámaras con la maqueta 3D de cada lugar.

**Palabras clave** (100):
> escáner,red,wifi,ip,cámaras,cctv,puertos,router,impresora,nvr,lan,red local,ping,widget,ondi

**Soporte:** https://unitytech.uy/ondi/soporte/ · **Marketing:** https://unitytech.uy/ondi/scanner/

**Capturas:** las sacás vos, ver el LEEME, paso 4.
- iPhone 6,9" (1320 × 2868), con una de la pantalla de inicio con el widget.
- iPad 13" (2064 × 2752).

## 3. Privacidad de la app

**¿Recopilás datos de esta app?** → **No** («Datos no recopilados»).
- Lo que escanea y los equipos del widget quedan en el teléfono.
- El widget y el control prueban los equipos directo desde el teléfono, sin pasar por ningún servidor.

## 4. Revisión

Sin cuenta. **Notas para el revisor:**
> Ondi Scanner scans the local Wi-Fi network the device is connected to and lists the devices that answer (IP address, open services, web page title, reverse-DNS name). No account is needed and nothing leaves the device; the list can be shared as a CSV file.
> On the first scan iOS asks for Local Network access: tap Allow and tap "Escanear" again (it can also be enabled in Settings → Privacy & Security → Local Network). On a network with few devices the list may only show the router and the device itself.
> Widget and control: open a device and tap "Fijar en el widget" (pin to widget). The Home Screen widget shows the pinned devices; its "Ping" button sends an ICMP echo (unprivileged datagram socket, like Apple's SimplePing sample) and, at the same time, tries a TCP connection to common ports; it shows which one answered and the time in milliseconds. The "Ping al router" control (Control Center) pings the first pinned device. Devices are only tested while the phone is on the same network; otherwise the widget shows "Otra red".
> iOS does not allow apps to read MAC addresses, so the app does not offer that feature.

## 5. Cifrado

Ya está declarado en la app (`ITSAppUsesNonExemptEncryption` = NO: no cifra nada por su cuenta). App Store Connect ya no pregunta al subir cada compilación. Si alguna vez pregunta: **«Ninguno de los algoritmos mencionados»**.
