# Ondi Scanner para iPhone y iPad · versión 1.0 (compilación 1)

Es un **App Playground** (`Ondi Scanner.swiftpm`): una carpeta que Xcode abre directo, sin proyecto. No hay que instalar nada más que Xcode.
Ya trae su ícono (el radar de Ondi en gris grafito, distinto del de Ondi, con versión de noche), los íconos propios de la pantalla y el permiso de **red local** con su texto en castellano.

**Qué hay:** `Ondi Scanner.swiftpm/` (la app) · `tienda/ficha.md` (textos, privacidad y notas para el revisor).

## Qué hace (y qué no deja Apple)
- **Recorre la red wifi del teléfono**, hasta 1024 direcciones. Un equipo «está» si atiende o rechaza alguno de los puertos comunes.
- **Por cada equipo:** los servicios (la misma lista que la versión de compu), el título de su página web, el nombre que le da el router y qué tipo de equipo parece.
- **Desde la ficha:** abrir la página del equipo y copiar la IP. La lista se comparte en CSV.
- **Lo que el iPhone no deja a ninguna app:** ver la MAC y el fabricante, hacer ping y leer la señal del wifi. Por eso no hay mapa de calor: para eso está Ondi Scanner para Windows o Mac.
- **Sin multicast:** no usa ONVIF ni SSDP (Apple los habilita solo con un permiso especial que hay que pedirle).

## 1. Abrirlo y probarlo en tu iPhone
1. Descomprimí el zip en **Descargas → Unity Tech → Ondi Scanner iPhone**.
2. Doble clic en **`Ondi Scanner.swiftpm`**: se abre en Xcode.
3. Arriba, elegí tu **iPhone** enchufado y tocá **▶︎**.
   - Si Xcode pide el equipo: elegí **Christian Barcos (BK488K7F9V)**, el de Olumi. Ya viene puesto en el archivo.
4. En el iPhone: **Escanear**. La primera vez el teléfono pregunta si puede **buscar en la red local**: **Permitir**, y escaneá de nuevo (si no, la app te avisa).

## 2. Crear la ficha en App Store Connect
1. **appstoreconnect.apple.com → Apps → «+» → Nueva app.**
   - Plataforma **iOS** · Nombre **Ondi Scanner** · Idioma **Español (México)** · ID del paquete **uy.unitytech.ondiscanner** (aparece después del paso 1) · SKU **ONDI-SCANNER-001** · Acceso total → **Crear**.
2. Copiá los textos de `tienda/ficha.md`. Privacidad: **Datos no recopilados**.

## 3. Subirla
1. En Xcode, arriba, elegí **Any iOS Device (arm64)**.
2. **Product → Archive** → **Distribute App → App Store Connect → Distribute**.
3. En TestFlight, cuando pregunte por el **cifrado**: **«Ninguno de los algoritmos mencionados»**.
4. Probala por TestFlight y después mandala a revisión (como Ondi).

## 4. Las capturas (las sacás vos)
Desde acá no se pueden sacar: hace falta el iPhone de verdad escaneando una red.
- **iPhone (6,9"):** con tu iPhone 17 Pro Max, escaneá la red **de tu casa o de la oficina** (nunca la de un cliente) y sacá 3 o 4 capturas (botón lateral + subir volumen): la lista, el filtro de cámaras, la ficha de un equipo. Salen justo del tamaño que pide Apple (1320 × 2868).
- **iPad (13"):** en Xcode elegí el simulador **iPad Pro 13-inch**, ▶︎, escaneá y guardá cada pantalla con **⌘S** (queda en el Escritorio, 2064 × 2752).
- Revisá que no se lea el nombre de ningún cliente en las capturas.

## Cuando cambie algo
En `Package.swift` subí `bundleVersion` (por ejemplo `"1"` → `"2"`) y repetí **Product → Archive**.

## Estado
- **Revisado para Xcode 26 / iOS 26** (16/12): se corrigió lo que el SDK nuevo marca como error (un dato que se escribía desde dos hilos) y el nombre por DNS ya no frena el recorrido. Las funciones de red (direcciones, rangos, tipo de equipo) se probaron con el compilador de Swift: 15 de 15. **La pantalla y la parte de red de Apple no se pudieron compilar sin una Mac**: si Xcode marca algo, mandame el texto del error.
- **Sin probar en un iPhone real.**
