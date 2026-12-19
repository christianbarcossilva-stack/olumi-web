#!/bin/sh
# Arma Ondi Scanner y sus puertas, Ondi Cámaras y Ondi Wifi, para Windows, Mac y Linux, desde cualquier compu con Go, Node
# (Playwright) y Python (Pillow). Por dentro es el mismo programa: cada puerta abre su herramienta según el nombre con el
# que se bajó (ver puerta() en src/main.go) y lleva su propio nombre, ícono e identificador.
# Las tres abren en su propia ventana: en Windows con WebView2 (src/ventana_windows.go); en la Mac la app trae el lanzador
# con la ventana (mac/main.swift compilado en mac/lanzador, que arma el workflow «Ondi Scanner · ventana» en un Mac).
# Uso: sh ondi/scanner/armar/armar.sh [carpeta]   (por defecto deja los archivos en ondi/scanner/descargas)
# Versión de prueba (no toca la publicada):
#   BETA=escaneo CANAL=prueba SOLO=scanner sh ondi/scanner/armar/armar.sh descargas/prueba
#   BETA: esas herramientas salen de ondi/herr-beta · CANAL: se ve en la pantalla y en version.json · SOLO: arma solo esa puerta
set -e
cd "$(dirname "$0")/.."
[ -f mac/lanzador ] || { echo "falta mac/lanzador: subí mac/main.swift y esperá al workflow «Ondi Scanner · ventana»"; exit 1; }
SAL=${1:-descargas}
V=$(grep -o 'VERSION = "[^"]*"' src/main.go | cut -d'"' -f2)
T=$(mktemp -d)
mkdir -p "$SAL"; SAL=$(cd "$SAL" && pwd)
# las herramientas (Ondi Cámaras, Ondi Wifi) van adentro del programa, con la misma ruta que en la web
python3 armar/herramientas.py poner ${BETA:+--beta $BETA}
LD="-s -w${CANAL:+ -X main.canal=$CANAL}"
trap 'python3 armar/herramientas.py sacar; rm -f src/rsrc_windows_amd64.syso; rm -rf "$T"' EXIT
# el motor de la Mac (Apple e Intel juntos) es el mismo para las tres puertas
(cd src && GOOS=darwin GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -ldflags "$LD" -o "$T/os-arm64" . && GOOS=darwin GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "$LD" -o "$T/os-amd64" .)
python3 armar/lipo.py "$T/ondi-scanner" "$T/os-arm64" "$T/os-amd64"
# Linux (x86 y ARM): un solo motor por arquitectura; la puerta la decide el nombre del archivo, igual que en Windows
(cd src && for a in amd64 arm64; do GOOS=linux GOARCH=$a CGO_ENABLED=0 go build -trimpath -ldflags "$LD" -o "$T/linux-$a" . || exit 1; done)
puerta() { # clave, nombre, archivo, ícono, identificador de la Mac, descripción
  [ -z "$SOLO" ] || [ "$SOLO" = "$1" ] || return 0
  [ "$1" = scanner ] || [ -f "src/ui/ondi/herr/$1/index.html" ] || { echo "sin $2 (falta ondi/herr/$1)"; return 0; }
  mkdir -p "$T/$1"
  node armar/iconos.js "$4" "$T/$1" && python3 armar/iconos.py "$T/$1"
  # Windows: el ícono, el nombre y la versión van pegados al .exe, así que se compila una vez por puerta
  RSRC_NOMBRE="$2" RSRC_ARCHIVO="$3" RSRC_DESC="$6" go run armar/rsrc/main.go "$T/$1/ondi.ico" "$V" src/rsrc_windows_amd64.syso
  (cd src && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "$LD -H windowsgui" -o "$SAL/$3.exe" .)
  rm -f src/rsrc_windows_amd64.syso
  python3 armar/app.py "$T/ondi-scanner" "$T/$1/ondi.icns" "$V" "$SAL/$3-Mac.zip" "$2" "$5" "$3"
  python3 armar/linux.py "$T/linux-amd64" "$T/$1/win.png" "$V" "$SAL/$3-Linux.tar.gz" "$2" "$3" "$6"
  python3 armar/linux.py "$T/linux-arm64" "$T/$1/win.png" "$V" "$SAL/$3-Linux-ARM.tar.gz" "$2" "$3" "$6"
}
puerta scanner "Ondi Scanner" OndiScanner ../icono.svg uy.unitytech.ondiscanner "Ondi Scanner: escáner de red gratuito de Ondi"
puerta camaras "Ondi Cámaras" OndiCamaras ../herr/camaras/icono.svg uy.unitytech.ondicamaras "Ondi Cámaras: diseño de CCTV con cobertura DORI y vista 3D"
puerta wifi "Ondi Wifi" OndiWifi ../herr/wifi/icono.svg uy.unitytech.ondiwifi "Ondi Wifi: predecir y medir el wifi sobre el plano"
printf '{"version":"%s","fecha":"%s"%s}\n' "$V" "$(date +%Y-%m-%d)" "${CANAL:+,\"canal\":\"$CANAL\"}" > "$SAL/version.json"
# las huellas SHA-256 (la página de descarga las muestra para copiar y comprobar el archivo: descargas.js, «sumas»)
(cd "$SAL" && sha256sum *.exe *.zip *.tar.gz > sha256.txt)
ls -la "$SAL"
