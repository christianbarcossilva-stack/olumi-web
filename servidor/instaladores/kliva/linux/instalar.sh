#!/bin/bash
# Instala Kliva como servicio (systemd): el programa en /opt/kliva, los datos en /var/lib/kliva y el usuario «kliva».
# Uso, desde la carpeta que se descomprimió:  sudo ./instalar.sh
set -e
[ "$(id -u)" = 0 ] || { echo "Correlo con sudo: sudo ./instalar.sh"; exit 1; }
command -v systemctl >/dev/null || { echo "Este Linux no tiene systemd: corré Kliva a mano con ./node app/server/kliva.mjs"; exit 1; }
AQUI=$(cd "$(dirname "$0")" && pwd)
systemctl stop kliva 2>/dev/null || true
id kliva >/dev/null 2>&1 || useradd --system --home-dir /var/lib/kliva --shell /usr/sbin/nologin kliva
rm -rf /opt/kliva.nuevo && mkdir -p /opt/kliva.nuevo
cp -R "$AQUI/node" "$AQUI/app" "$AQUI/desinstalar.sh" "$AQUI/recuperar.sh" "$AQUI/LEEME.txt" "$AQUI/LICENCIA-node.txt" /opt/kliva.nuevo/
rm -rf /opt/kliva && mv /opt/kliva.nuevo /opt/kliva
chown -R root:root /opt/kliva; chmod 755 /opt/kliva/node /opt/kliva/desinstalar.sh /opt/kliva/recuperar.sh
mkdir -p /var/lib/kliva; chown kliva:kliva /var/lib/kliva; chmod 700 /var/lib/kliva
install -m 644 "$AQUI/kliva.service" /etc/systemd/system/kliva.service
systemctl daemon-reload
systemctl enable --now kliva
# firewall: si hay ufw prendido, deja entrar al puerto de Kliva
if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then ufw allow 8088/tcp comment Kliva >/dev/null; fi
IP=$(hostname -I 2>/dev/null | awk '{print $1}')
echo
echo "Kliva quedó instalado y andando."
echo "  En este equipo:        http://localhost:8088"
[ -n "$IP" ] && echo "  Desde otra compu:      http://$IP:8088"
echo "  La primera vez pide crear la cuenta de la instaladora."
echo "  Estado: systemctl status kliva · Registro: journalctl -u kliva"
