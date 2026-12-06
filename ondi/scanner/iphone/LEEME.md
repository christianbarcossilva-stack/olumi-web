# Ondi Scanner para iPhone y iPad

Es un «App Playground» (`Ondi Scanner.swiftpm`): una carpeta que Xcode abre directamente, sin proyecto `.xcodeproj`.

## Qué hace (y qué no deja Apple)
- **Recorre la red wifi del teléfono**, hasta 1024 direcciones. Un equipo «está» si atiende o rechaza alguno de los puertos comunes.
- **Por cada equipo muestra:**
  - los servicios, con la misma lista que Ondi Scanner de la compu;
  - el título de su página web;
  - el nombre que le da el router;
  - qué tipo de equipo es.
- **Desde la ficha:** abrir la página del equipo y copiar la IP. La lista se comparte como CSV.
- **Lo que el iPhone no deja a ninguna app:**
  - ver la MAC ni el fabricante;
  - hacer ping;
  - leer la señal del wifi.

  Por eso no hay mapa de calor. Para eso está Ondi Scanner para Windows o Mac, que también se maneja desde el teléfono con «Usar desde el celular».
- **Sin multicast:** no usa ONVIF ni SSDP, porque Apple los habilita solo con un permiso especial que hay que pedirle.

## Cómo se arma (en la Mac, con Xcode 15 o más nuevo)
1. Doble clic en `Ondi Scanner.swiftpm`: se abre en Xcode.
2. Arriba, elegir el iPhone enchufado (o un simulador) y tocar ▶︎.
   - La primera vez Xcode pide el equipo de Apple: elegir el de Unity Tech (BK488K7F9V).
   - La primera vez que escanea, el teléfono pregunta si la app puede buscar en la red local: tocar **Permitir**.
3. Para el App Store:
   1. En appstoreconnect.apple.com, crear la app «Ondi Scanner» con el identificador `uy.unitytech.ondiscanner`.
   2. En Xcode: **Product → Archive → Distribute App → App Store Connect**.

## Ficha del App Store
- **Categoría:** Utilidades. **Precio:** gratis.
- **Privacidad (etiqueta de Apple):** «Datos no recopilados». Lo que encuentra queda en el teléfono.
- **Política:** https://unitytech.uy/ondi/privacidad/#scanner
- **Soporte:** https://unitytech.uy/ondi/soporte/
- **Notas para la revisión:**
  > The app scans the local Wi-Fi network the device is connected to and lists the devices that answer (IP, services, web page title). No account is needed. Allow local network access when asked.

## Estado
- **Sin compilar todavía:** se escribió sin una Mac. Si Xcode marca errores, se arreglan con lo que diga.
- **Sin probar en un iPhone real.**
