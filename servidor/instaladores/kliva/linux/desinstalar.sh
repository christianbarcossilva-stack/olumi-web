#!/bin/bash
# Saca Kliva: para el servicio y borra el programa. Los datos (/var/lib/kliva) quedan, salvo que se pida --borrar-datos.
# Uso: sudo /opt/kliva/desinstalar.sh [--borrar-datos]
[ "$(id -u)" = 0 ] || { echo "Correlo con sudo"; exit 1; }
systemctl disable --now kliva 2>/dev/null || true
rm -f /etc/systemd/system/kliva.service; systemctl daemon-reload 2>/dev/null || true
if command -v ufw >/dev/null; then ufw delete allow 8088/tcp >/dev/null 2>&1 || true; fi
if [ "${1:-}" = --borrar-datos ]; then
  rm -rf /var/lib/kliva; userdel kliva 2>/dev/null || true
  echo "Kliva y sus datos quedaron borrados."
else
  echo "Kliva quedó desinstalado. Los datos siguen en /var/lib/kliva (vuelven si lo instalás de nuevo)."
fi
rm -rf /opt/kliva
