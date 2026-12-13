# Instaladores de Olumi y Ondi para Windows, Mac y Linux (11/12/2026; Linux desde el 12/12)

Christian, 11/12: «hay que verificar que cuando se ejecuta una descarga de un programa sea compatible para Windows, sea compatible para Mac,
que cada cosa tenga su botón». Hasta hoy Olumi y Ondi para la compu se bajaban como **.zip**: en Windows mucha gente abre el .exe
desde adentro del zip y no anda (le faltan los archivos de al lado), y en la Mac hay que abrir el zip y mover la app a mano.

## Qué se arma

| Archivo | Para | Qué es |
| --- | --- | --- |
| `Olumi-Instalador-Windows.exe` / `Ondi-Instalador-Windows.exe` | Windows 10 y 11 (64 bits) | Asistente en español: instala en `%LOCALAPPDATA%\Programs\<App>` sin pedir administrador, deja el acceso en el menú Inicio y en el escritorio, y aparece en Configuración → Aplicaciones para desinstalarla |
| `Olumi-Mac.dmg` / `Ondi-Mac.dmg` | Mac con chip Apple (M1 en adelante) | Imagen de disco: se abre y se arrastra la app a Aplicaciones |
| `Olumi-Mac-Intel.dmg` / `Ondi-Mac-Intel.dmg` | Mac con procesador Intel | Lo mismo, para Intel |
| `Olumi-Linux.deb` / `Ondi-Linux.deb` | Ubuntu, Debian, Mint, Pop!_OS y parecidos (64 bits) | Paquete: doble clic → Instalar (o `sudo apt install ./Olumi-Linux.deb`). Queda en `/opt/<App>`, en el menú de aplicaciones y como comando `olumi`/`ondi`; se desinstala desde el centro de software o con `sudo apt remove olumi` |
| `Olumi-Linux-ARM.deb` / `Ondi-Linux-ARM.deb` | Lo mismo en compus ARM de 64 bits | Igual que el de arriba |
| `Olumi-Linux.tar.gz` / `-ARM.tar.gz` (y los de Ondi) | Cualquier otro Linux (Fedora, Arch…), sin instalar | Portátil: se descomprime y se abre `olumi.sh`. Si el sistema no deja el aislamiento de Chromium sin instalar, abre sin él en vez de cerrarse |
| `*-instaladores-sha256.txt` | — | La huella de cada archivo, para comprobar que llegó entero |

Van a las mismas releases de siempre (`escritorio` para Olumi, `ondi-escritorio` para Ondi), **al lado** de los .zip, que no se tocan
(sirven como versión portátil, sin instalar).

## Cómo se arma

Lo hace GitHub Actions solo (`.github/workflows/instaladores.yml`, «Instaladores · Windows y Mac») cada vez que cambia algo de
`servidor/instaladores/`, `servidor/escritorio-olumi/` o la app de `servidor/escritorio-ondi/`. También se puede correr a mano desde
GitHub → Actions → «Instaladores · Windows y Mac» → Run workflow.

1. **Windows** (en una máquina Windows de GitHub): `windows.ps1` baja Electron 38.3.0 (la misma versión de los zip), le pone a
   `Olumi.exe` el ícono, el nombre y la versión (rcedit), y arma el asistente con NSIS (`instalador.nsi`).
   Después `probar-windows.ps1` lo **instala en silencio, revisa los accesos y el registro, abre la app 20 segundos y la desinstala**.
2. **Mac** (en una Mac de GitHub): `mac.sh` arma la app para chip Apple y para Intel, la firma en forma local («ad hoc»), arma el .dmg
   con el atajo a Aplicaciones, lo verifica, lo monta, revisa la firma y la arquitectura y **abre la versión de chip Apple 20 segundos**.
3. **Linux** (en una máquina Ubuntu de GitHub): `linux.sh` arma el .deb y el .tar.gz para x86 y ARM a partir de Electron 38.3.0
   para Linux, y **instala el .deb, revisa el menú y el permiso del aislamiento, abre la app 20 segundos en una pantalla virtual
   y la desinstala**. En cualquier Ubuntu: `PROBAR=1 bash servidor/instaladores/linux.sh olumi`.
4. Si las seis pruebas pasan, `publicar` sube los archivos a las releases.

Cada prueba deja en el registro del paso una foto de la pantalla (el asistente de Windows, la app abierta en Windows, en la Mac y en Linux),
entre las líneas `CAPTURA-INICIO` y `CAPTURA-FIN`, en base64.

**En la web**: los botones salen de `/descargas.js` (la lista `CAT`). Si cambia el nombre de un archivo o su tamaño, se cambia ahí
(una línea por archivo); lo de Ondi Scanner y el integrador lee la versión y el tamaño solo, del servidor.

En la Mac de Christian también se puede armar a mano: `bash servidor/instaladores/mac.sh olumi` (deja los .dmg en `servidor/instaladores/salida/`).

## Lo que todavía falta (y quién)

- **Firma de Apple (Developer ID) y notarización** — Christian, con su cuenta de Apple Developer: sin eso, la primera vez la Mac dice que
  no puede comprobar la app y hay que ir a Configuración del Sistema → Privacidad y seguridad → **Abrir igual** (una sola vez).
  Con el certificado: `FIRMA="Developer ID Application: …" bash servidor/instaladores/mac.sh olumi` y después
  `xcrun notarytool submit Olumi-Mac.dmg --wait` y `xcrun stapler staple Olumi-Mac.dmg`. Para hacerlo en GitHub hay que cargar el
  certificado y la clave como secretos del repositorio (nunca en el código).
- **Firma de Windows** (certificado de firma de código) — Christian: sin firma, Windows SmartScreen muestra «Windows protegió su PC» →
  **Más información** → **Ejecutar de todas formas**. Con un certificado se firma el .exe con `signtool` antes de publicarlo.
- El .dmg es de dos versiones (Apple e Intel) y no una sola «universal»: la universal necesita la herramienta de Electron que junta las
  dos (`@electron/universal`) y duplica el tamaño.
