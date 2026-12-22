#!/bin/bash
# Arma las librerías del motor (beta) en motor/beta/lib/, cada una en un solo archivo achicado y con la versión en el nombre.
#   servidor/motor_lib/armar.sh <carpeta con node_modules: three y esbuild>
# three 0.188 ya no trae su versión achicada: por eso se arma acá. Al cambiar de versión, cambiar también el mapa de importación de motor/beta/index.html y gabinete.html.
set -e; AQUI="$(cd "$(dirname "$0")" && pwd)"; NM="${1:?falta la carpeta con node_modules}"; SAL="$AQUI/../../motor/beta/lib"; mkdir -p "$SAL"
V=$(node -p "require('$NM/three/package.json').version"); V=${V%.0}
NODE_PATH="$NM" "${ESBUILD:-$NM/.bin/esbuild}" "$AQUI/three.js" --bundle --format=esm --minify --target=safari15,chrome100 --legal-comments=none --outfile="$SAL/three-$V.min.js"
cp "$NM/three/LICENSE" "$SAL/three-LICENSE.txt"
