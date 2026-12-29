#!/bin/bash
# Pone una contraseña temporal al administrador de Kliva (lo usa «Recuperar la contraseña» en Aplicaciones → Kliva). Se corre con sudo.
[ "$(id -u)" = 0 ] || { echo "Correlo con sudo"; exit 1; }
cd /; exec sudo -u _kliva env KLIVA_DATA="/Library/Application Support/Kliva" /Library/Kliva/node --disable-warning=ExperimentalWarning /Library/Kliva/app/server/kliva.mjs --recuperar "$@"
