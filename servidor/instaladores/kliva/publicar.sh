#!/usr/bin/env bash
# Sube a la release «kliva» los instaladores que ya pasaron su prueba (los que se nombran) y pone al día sus huellas; los demás quedan como están.
# Lo llama GitHub Actions desde la carpeta donde bajó los archivos:  publicar.sh Kliva-Mac.pkg …
set -euo pipefail
H=$(cd "$(dirname "$0")" && pwd); V=$(python3 -c "import json;print(json.load(open('$H/app/package.json'))['version'])"); S=Kliva-instaladores-sha256.txt
ls -la "$@"
gh release view kliva >/dev/null 2>&1 || gh release create kliva --title "Kliva · instaladores" --notes "Instaladores de Kliva"
gh release download kliva -p "$S" -O antes.txt 2>/dev/null || : > antes.txt
sha256sum "$@" > nuevas.txt
{ cat nuevas.txt; awk 'NR==FNR { ya[$2]; next } !($2 in ya)' nuevas.txt antes.txt; } | sort -k2 > "$S"
cat "$S"
gh release upload kliva "$@" "$S" --clobber
gh release edit kliva --notes "Kliva · instaladores para Windows, Mac (Apple e Intel) y Linux (x64 y ARM). Último en salir: $V ($*). Se bajan desde https://unitytech.uy/descargas/ · SHA-256 en $S"
