#!/bin/bash
# Pone una contraseña temporal al administrador de Kliva.  Uso: sudo /opt/kliva/recuperar.sh [correo]
[ "$(id -u)" = 0 ] || { echo "Correlo con sudo"; exit 1; }
cd /; exec runuser -u kliva -- env KLIVA_DATA=/var/lib/kliva /opt/kliva/node --disable-warning=ExperimentalWarning /opt/kliva/app/server/kliva.mjs --recuperar "$@"
