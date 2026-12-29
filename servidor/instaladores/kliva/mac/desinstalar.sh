#!/bin/bash
# Saca Kliva de la Mac: para el servicio y borra el programa. Los datos (/Library/Application Support/Kliva) quedan,
# salvo que se pida --borrar-datos. Se corre con sudo (lo hace «Desinstalar Kliva» en Aplicaciones → Kliva).
[ "$(id -u)" = 0 ] || { echo "Correlo con sudo"; exit 1; }
pkill -f /Applications/Kliva/Kliva.app/Contents/MacOS/Kliva 2>/dev/null || true
launchctl bootout system/uy.unitytech.kliva 2>/dev/null || true
rm -f /Library/LaunchDaemons/uy.unitytech.kliva.plist
rm -rf /Applications/Kliva /Library/Logs/Kliva
pkgutil --forget uy.unitytech.kliva >/dev/null 2>&1 || true
if [ "${1:-}" = --borrar-datos ]; then
  rm -rf "/Library/Application Support/Kliva"
  dscl . -delete /Users/_kliva 2>/dev/null || true; dscl . -delete /Groups/_kliva 2>/dev/null || true
  echo "Kliva y sus datos quedaron borrados."
else
  echo "Kliva quedó desinstalado. Los datos siguen en /Library/Application Support/Kliva (vuelven si lo instalás de nuevo)."
fi
rm -rf /Library/Kliva
