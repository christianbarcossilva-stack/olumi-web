#!/bin/bash
# Ondi Integrador · lo saca de esta Mac. El enlace se da de baja desde Ondi (Cliente → Integraciones).
cd "$(dirname "$0")" || exit 1
B=/usr/local/bin/ondi-integrador; [ -x "$B" ] || B=./ondi-integrador
clear
echo "Ondi Integrador · desinstalar"
echo
sudo "$B" desinstalar && echo "Listo: ya no corre en esta Mac." || echo "No se pudo desinstalar."
echo; read -r -p "Tocá Enter para cerrar."
