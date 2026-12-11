#!/bin/bash
# Olumi · instala la app en Aplicaciones y la deja lista para abrir (firma local, sin avisos de "dañada").
cd "$(dirname "$0")"
if [ ! -d Olumi.app ]; then echo "No encuentro Olumi.app al lado de este archivo."; read -p "Enter para cerrar"; exit 1; fi
echo "Preparando Olumi…"
xattr -cr Olumi.app 2>/dev/null
codesign --force --deep --sign - Olumi.app 2>/dev/null
rm -rf /Applications/Olumi.app 2>/dev/null
if cp -R Olumi.app /Applications/ 2>/dev/null; then DEST=/Applications/Olumi.app; else mkdir -p "$HOME/Applications"; rm -rf "$HOME/Applications/Olumi.app"; cp -R Olumi.app "$HOME/Applications/"; DEST="$HOME/Applications/Olumi.app"; fi
echo "Listo: $DEST"
open "$DEST"
echo "Ya podés cerrar esta ventana. La próxima vez abrí Olumi desde Aplicaciones o Launchpad."
