#!/bin/bash
# Prueba de verdad del .tar.gz de Linux publicado en un Ubuntu de GitHub (pantalla virtual): que abra la pantalla en una
# ventana de Chrome en modo app (sin pestañas ni barra de direcciones) y que el motor conteste. Deja una captura.
# Uso: xvfb-run -a bash ondi/scanner/armar/probar-linux.sh <carpeta de capturas>
set -eu
cd "$(dirname "$0")/.."
SAL="$1"; mkdir -p "$SAL"; T="$(mktemp -d)"
tar xzf "${DESC:-descargas}/OndiScanner-Linux.tar.gz" -C "$T"   # DESC=descargas/prueba prueba la versión de prueba
# Chrome recién instalado en el runner: sin la pantalla de bienvenida (en una compu de verdad ya se abrió alguna vez)
mkdir -p "$HOME/.config/google-chrome" && touch "$HOME/.config/google-chrome/First Run"
"$T/OndiScanner/OndiScanner" & P=$!
for i in $(seq 60); do curl -sf -o /dev/null http://127.0.0.1:47800/ && break; sleep 0.5; done
curl -sf -o /dev/null http://127.0.0.1:47800/ || { echo "FALLA: el motor no contesta"; exit 1; }
sleep 8
pgrep -af '[-]-app=http://127.0.0.1:47800/' | cut -c1-160 || { echo "FALLA: no se abrió la ventana en modo app"; exit 1; }
# Chrome en la pantalla virtual a veces tarda en pintar (la captura salía blanca, 737 bytes): se repite hasta que haya algo
for i in $(seq 8); do import -window root "$SAL/linux-OndiScanner.png"; [ "$(stat -c %s "$SAL/linux-OndiScanner.png")" -gt 20000 ] && break; sleep 4; done
kill $P; pkill -f '[-]-app=http://127.0.0.1:47800/' || true
echo "Linux: abre en una ventana de Chrome en modo app (sin pestañas)"
