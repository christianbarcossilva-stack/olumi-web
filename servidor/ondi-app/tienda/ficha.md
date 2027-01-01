# Ondi 1.0 · lo que se carga en App Store Connect

Todo está escrito para copiar y pegar. Todo es verdad: no dice nada que la app no haga.
Las capturas están en `tienda/capturas/` y salieron de la app tal como viaja en el iPhone, en la demostración (clientes, equipos y caídas inventados).

---

## 1. Información de la app (App Information)

| Campo | Qué poner |
|---|---|
| Nombre | **Ondi** (si Apple dice que está ocupado: **Ondi Monitor**) |
| Subtítulo (30) | **Tu red y tus cámaras, en 3D** |
| Categoría principal | **Negocios** |
| Categoría secundaria | **Utilidades** |
| Clasificación por edad | Responder **No** a todo → **4+** |
| URL de la política de privacidad | https://unitytech.uy/ondi/privacidad/ |
| Derechos de autor | 2026 Unity Tech |
| Precio | **Gratis** (sin compras dentro de la app) |

## 2. Versión 1.0 (la página de la versión)

**Texto promocional** (170, se puede cambiar sin mandar a revisión):
> Si se cae un switch, Ondi te dice cuál fue la causa y qué quedó sin acceso, en la maqueta 3D del lugar. Y ahora, con widget para la pantalla de inicio.

**Descripción:**
> Ondi es el monitoreo de red pensado para instaladoras de redes y cámaras: cada cliente con sus equipos, sus caídas y la maqueta 3D del lugar.
>
> UNA ALERTA, NO VEINTE
> Si se cae un switch no te llegan veinte avisos sueltos. Ondi sigue los cables documentados y te muestra la causa y todo lo que quedó sin acceso. Cada caída se registra una sola vez y la seguís hasta cerrarla: Nueva, Notificada, Atendida y Cerrada.
>
> EL LUGAR EN 3D
> Cada cliente tiene su maqueta: galpones, cámaras, racks, fibras y gabinetes, con cada equipo en su lugar y su estado en vivo. La recorrés con el dedo, como un juego.
>
> RACKS Y CONEXIONES DOCUMENTADOS
> Qué está conectado en cada boca, por dónde va cada fibra y qué depende de qué. Cada rack puede llevar un código QR pegado afuera: se escanea y abre su documentación.
>
> PARA VARIOS CLIENTES
> Un panel con los clientes que tienen monitoreo contratado, sus equipos en línea y caídos, y las alertas abiertas. El cliente puede entrar a ver su sitio, con el permiso que vos le des: solo mirar, pedir cambios o editar su maqueta.
>
> INFORME DEL MES
> Disponibilidad, caídas y tiempo de arreglo de cada cliente, en una hoja para mandarle en PDF.
>
> WIDGET
> En la pantalla de inicio o en la bloqueada: equipos en línea y caídos, alertas abiertas y cámaras sin señal de un cliente o de todos, y a qué hora se leyó. Lo tocás y abre ese cliente.
>
> PROBALA SIN CUENTA
> «Ver la demostración» abre una instaladora inventada con tres clientes. Probá una caída y mirá cómo te avisa.
>
> Ondi lee el estado de los equipos desde la nube de la marca (UniFi y Meraki, con una clave) o con el integrador de Ondi instalado en una computadora del cliente. Para usarla con tus clientes necesitás una cuenta de Ondi para tu empresa.
>
> Ondi es de Unity Tech.

**Palabras clave** (100):
> monitoreo,red,cámaras,cctv,switch,unifi,alertas,maqueta 3d,rack,fibra,instaladora,nvr,wifi,uptime

**URL de soporte:** https://unitytech.uy/ondi/soporte/
**URL de marketing:** https://unitytech.uy/ondi/

**Novedades de esta versión** (en la 1.0 Apple no las pide; quedan para la 1.1):
> Primera versión para iPhone y iPad, con widget para la pantalla de inicio y la pantalla bloqueada.

**Capturas:**
- iPhone 6,9" (1320 × 2868): `capturas/iphone-6.9/` — **de la 2 a la 5**, en orden. La `1-entrar.jpg` (la pantalla de entrar) **no se sube**: Apple pide capturas de la app en uso, no de la pantalla de entrar (norma 2.3.3), y a veces rechaza por eso.
- iPad 13" (2752 × 2064, apaisadas): `capturas/ipad-13/` — las 4, en orden.
- Apple usa estas para todos los tamaños más chicos.

## 3. Privacidad de la app (App Privacy → «Empezar»)

**¿Recopilás datos de esta app?** → **Sí**.

Marcá solo estos tipos. Para **cada uno** las respuestas son iguales:
- ¿Para qué? → **Funcionalidad de la app** (solo esa).
- ¿Está vinculado a la identidad del usuario? → **Sí**.
- ¿Se usa para rastrear? → **No**.

| Grupo | Tipo | Por qué |
|---|---|---|
| Información de contacto | **Nombre** | el nombre de la cuenta |
| Información de contacto | **Correo electrónico** | para entrar, y los mails de las personas que reciben los avisos |
| Información de contacto | **Número de teléfono** | el WhatsApp de las personas que reciben los avisos de caídas |
| Contenido del usuario | **Fotos o videos** | los planos o fotos que se suben a una maqueta |
| Contenido del usuario | **Atención al cliente** | los pedidos de ayuda que se escriben desde la app |
| Contenido del usuario | **Otro contenido del usuario** | maquetas, documentación de racks, notas, equipos y sus IP |
| Identificadores | **ID de usuario** | el número de la cuenta |

**No** marcar: ubicación, contactos, salud, finanzas, historial de navegación o de búsqueda, uso, diagnóstico, compras ni datos sensibles. Ondi no tiene publicidad ni medición de uso y no usa la ubicación.

## 4. Revisión de la app (App Review Information)

**Cuenta de revisión** (Apple la pide porque la app tiene cuentas): la creás vos, con datos inventados (ver el LEEME, paso 6).
- Usuario: el mail que crees para eso · Contraseña: la que le pongas.

**Notas para el revisor** (en inglés, que es lo que leen):
> Ondi is a network monitoring app for companies that install networks and security cameras (installers). Each installer has an account with its clients; the app shows each client's devices online and offline, alerts, a 3D model of the site and the rack documentation.
>
> HOW TO REVIEW WITHOUT AN ACCOUNT: on the first screen tap "Ver la demostración" (See the demo). It opens a made-up installer with three made-up clients. Tap "Probá una caída" (Try an outage) to see how one outage is reported as one alert, then "Ir al lugar" (Go to the site) for the 3D model with the cause in red. Nothing in the demo is real and nothing is saved.
>
> REVIEW ACCOUNT: the account below belongs to a test company with made-up clients. Real installers connect their equipment through the vendor cloud (UniFi, Meraki) or an on-site integrator, so live device data can only be seen in their accounts.
>
> WIDGET: long-press the Home Screen → Edit → Add Widget → Ondi (small or medium; also Lock Screen). It shows the summary that the app saved on the device the last time it read data (demo or account). Edit the widget to choose a client. Tapping it opens that client.
>
> NATIVE APP, NOT A WEBSITE: the whole app (3D engine, tools and the demo) is bundled inside the app and opens without internet; only account data is read from our server. It adds a WidgetKit widget (Home Screen and Lock Screen, configurable per client) and ondi:// deep links from the widget to each client.
>
> Sign-in is email and password only (Google sign-in is not offered inside the app). The "Imprimir o guardar PDF" button in the monthly report opens the iOS share sheet with the PDF (Print, Save to Files, Mail).
>
> Account deletion: Ajustes (Settings) → Mi cuenta → Eliminar mi cuenta. There are no in-app purchases. The camera is only used if the user chooses "Take Photo" when uploading a floor plan. All network traffic is HTTPS: account data goes to our own server (unitytech.uy); fonts load from Google Fonts.

**Contacto:** Christian Barcos · el teléfono y el mail de Unity Tech.

## 5. Cifrado

No hace falta responder nada: la app lo declara sola (`ITSAppUsesNonExemptEncryption = NO`, solo https del sistema).
