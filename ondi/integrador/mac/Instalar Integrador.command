#!/bin/bash
# Ondi Integrador · lo deja andando en esta Mac como servicio del sistema (arranca solo, aunque nadie inicie sesión).
# Pide la contraseña de administrador de la Mac y el código que da Ondi (Cliente → Integraciones → Conectar el integrador).
cd "$(dirname "$0")" || exit 1
xattr -dr com.apple.quarantine . 2>/dev/null   # lo bajado de internet queda marcado y macOS no lo dejaría arrancar
clear
echo "Ondi Integrador · Unity Tech"
echo
echo "Te va a pedir la contraseña de esta Mac (la de administrador). Mientras la escribís no se ven los caracteres: es normal."
echo
sudo ./ondi-integrador
