#!/bin/sh
# Arma Ondi Integrador para Windows (ícono y pedido de administrador), Linux (amd64 y arm64) y Mac (un solo binario para Apple e Intel).
# Uso: sh ondi/integrador/armar.sh   (deja los archivos en ondi/integrador/descargas). Usa las herramientas de ondi/scanner/armar.
set -e
cd "$(dirname "$0")"
V=$(grep -o 'VERSION = "[^"]*"' src/main.go | cut -d'"' -f2)
A=../scanner/armar; T=$(mktemp -d)
node $A/iconos.js ../icono.svg "$T" && python3 $A/iconos.py "$T"
RSRC_NOMBRE="Ondi Integrador" RSRC_DESC="Ondi Integrador: revisa los equipos del cliente y reporta a Ondi" RSRC_ADMIN=1 go run $A/rsrc/main.go "$T/ondi.ico" "$V" src/rsrc_windows_amd64.syso
mkdir -p descargas
(cd src && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o ../descargas/ondi-integrador.exe .)
rm -f src/rsrc_windows_amd64.syso
(cd src && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o ../descargas/ondi-integrador-linux . && GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o ../descargas/ondi-integrador-linux-arm64 .)
# para bajar desde el navegador, Linux va también en .tar.gz: un archivo sin extensión, en un Windows con un programa de imágenes de disco,
# el navegador lo puede guardar como «.iso»; y el .tar.gz conserva el permiso de ejecutar. Adentro va «ondi-integrador».
for a in amd64 arm64; do s=ondi-integrador-linux; [ $a = arm64 ] && s=ondi-integrador-linux-arm64; cp descargas/$s "$T/ondi-integrador" && chmod 755 "$T/ondi-integrador"
  tar --owner=0 --group=0 --numeric-owner --mtime="$(date +%Y-%m-%d) 00:00Z" -C "$T" -cf - ondi-integrador | gzip -9n > descargas/ondi-integrador-linux-$a.tar.gz; done
# Mac: un binario para Apple e Intel (lipo.py) en un .zip con «Instalar Integrador.command», «Desinstalar…» y el LEEME
(cd src && GOOS=darwin GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o "$T/m-arm64" . && GOOS=darwin GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o "$T/m-amd64" .)
M="$T/Ondi Integrador"; mkdir -p "$M"; python3 $A/lipo.py "$M/ondi-integrador" "$T/m-arm64" "$T/m-amd64" >/dev/null && chmod 755 "$M/ondi-integrador"
cp mac/*.command mac/LEEME.txt "$M/" && chmod 755 "$M"/*.command && touch -d "$(date +%Y-%m-%d) 00:00Z" "$M" "$M"/*
rm -f descargas/ondi-integrador-mac.zip; (cd "$T" && zip -qrX9 "$OLDPWD/descargas/ondi-integrador-mac.zip" "Ondi Integrador")
printf '{"version":"%s","fecha":"%s"}\n' "$V" "$(date +%Y-%m-%d)" > descargas/version.json
(cd descargas && sha256sum ondi-integrador.exe ondi-integrador-linux ondi-integrador-linux-arm64 ondi-integrador-linux-amd64.tar.gz ondi-integrador-linux-arm64.tar.gz ondi-integrador-mac.zip > sha256.txt)
ls -la descargas; rm -rf "$T"
