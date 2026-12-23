#!/bin/bash
# Prueba Kliva para Linux (GitHub Actions, Ubuntu): descomprime, instala como servicio, comprueba que contesta, que vuelve si se cae,
# y desinstala (dejando y borrando los datos).
# Uso: bash servidor/instaladores/kliva/probar-linux.sh x64|arm64
set -uo pipefail
ARQ=${1:?x64 o arm64}; H=$(cd "$(dirname "$0")" && pwd); SAL=$(cd "$H/.." && pwd)/salida
falla() { echo "::error::$1"; sudo journalctl -u kliva --no-pager -n 40 2>/dev/null; exit 1; }
espera() { for _ in $(seq 1 60); do eval "$2" >/dev/null 2>&1 && return 0; sleep 1; done; falla "No pasó: $1"; }
contesta() { curl -fsS --max-time 3 http://localhost:8088/ 2>/dev/null | grep -i kliva >/dev/null; }   # sin grep -q: cortaría el curl y con pipefail daría error
plano() { for f in motor/index.html motor/maqueta.js motor/iconos/volumen-g.webp olumi/beta/vendor/pdfjs/pdf.min.js letras/hanken-grotesk.woff2; do curl -fsSI --max-time 5 "http://localhost:8088/$f" >/dev/null || return 1; done; }   # el motor 3D de la vista Plano, completo
T=$(mktemp -d); tar -xzf "$SAL/kliva-linux-$ARQ.tar.gz" -C "$T" || falla "No se descomprime"
(cd "$T/kliva" && sudo ./instalar.sh) || falla "instalar.sh falló"
systemctl is-enabled kliva | grep -q enabled || falla "El servicio no arranca con el equipo"
espera "Kliva contesta" contesta
espera "El plano 3D está completo" plano
[ "$(ps -o user= -p "$(systemctl show -p MainPID --value kliva)")" = kliva ] || falla "Kliva no corre con su usuario"
[ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8088/i18n/en.json)" = 200 ] || falla "No sirve los idiomas"
curl -fsS -X POST -H 'content-type: application/json' http://localhost:8088/api/setup -d '{"db":{"engine":"sqlite"},"org":"Prueba","admin":{"name":"Ana","email":"ana@ejemplo.uy","password":"una-clave-larga-1"}}' | grep token >/dev/null || falla "La instalación inicial no devolvió sesión"
sudo test -f /var/lib/kliva/config.json || falla "La configuración no quedó en /var/lib/kliva"
sudo kill -9 "$(systemctl show -p MainPID --value kliva)"; sleep 2
espera "Kliva vuelve después de caerse" contesta
sudo /opt/kliva/desinstalar.sh || falla "desinstalar falló"
systemctl is-active kliva >/dev/null 2>&1 && falla "El servicio quedó"
sudo test -f /var/lib/kliva/config.json || falla "Desinstalar borró los datos"
(cd "$T/kliva" && sudo ./instalar.sh) >/dev/null || falla "reinstalar falló"
espera "Kliva contesta después de reinstalar" contesta
[ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8088/api/me)" = 503 ] && falla "Al reinstalar perdió la instalación inicial"
sudo /opt/kliva/desinstalar.sh --borrar-datos || falla "desinstalar falló"
sudo test -e /var/lib/kliva && falla "Con --borrar-datos los datos quedaron"
echo "Kliva en Linux $ARQ: todo bien"
