# Ondi Scanner 1.0 (iPhone y iPad) · lo que se carga en App Store Connect

Para copiar y pegar. Todo es verdad: la versión de iPhone **no** muestra MAC ni fabricante, **no** hace ping y **no** lee la señal del wifi (Apple no lo deja a ninguna app), y eso no se promete.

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

## 2. Versión 1.0

**Texto promocional:**
> Recorré la red wifi en segundos y mirá qué hay: cámaras, grabadores, routers, impresoras y computadoras, con sus servicios y su página web.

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
> Abrí la página del equipo o copiá su IP.
>
> PARA EL TRABAJO
> Filtrá por tipo, buscá por IP o nombre y compartí la lista en CSV para abrirla en Excel.
>
> PRIVADO
> Lo que encuentra queda en el teléfono. No pide cuenta, no tiene publicidad ni medición de uso.
>
> El iPhone no deja que ninguna app vea la MAC ni el fabricante de los equipos ni haga ping. Para eso está Ondi Scanner para Windows y Mac, gratis en unitytech.uy/ondi/scanner.
>
> Hecho en Uruguay por Unity Tech, los de Ondi: el monitoreo de redes y cámaras con la maqueta 3D de cada lugar.

**Palabras clave** (100):
> escáner,red,wifi,ip,cámaras,cctv,puertos,router,impresora,nvr,lan,red local,dispositivos,ondi

**Soporte:** https://unitytech.uy/ondi/soporte/ · **Marketing:** https://unitytech.uy/ondi/scanner/

**Capturas** (las sacás vos, ver el LEEME paso 4): iPhone 6,9" (1320 × 2868) y iPad 13" (2064 × 2752).

## 3. Privacidad de la app

**¿Recopilás datos de esta app?** → **No** («Datos no recopilados»). Lo que escanea queda en el teléfono.

## 4. Revisión

Sin cuenta. **Notas para el revisor:**
> Ondi Scanner scans the local Wi-Fi network the device is connected to and lists the devices that answer (IP address, open services, web page title, reverse-DNS name). No account is needed and nothing leaves the device; the list can be shared as a CSV file.
> On the first scan iOS asks for Local Network access: tap Allow and tap "Escanear" again (it can also be enabled in Settings → Privacy & Security → Local Network). On a network with few devices the list may only show the router and the device itself.
> iOS does not allow apps to read MAC addresses or send ping, so the app does not offer those features.

## 5. Cifrado

Al subir cada compilación, App Store Connect pregunta por el cifrado: responder **«Ninguno de los algoritmos mencionados»** (la app no cifra nada por su cuenta).
