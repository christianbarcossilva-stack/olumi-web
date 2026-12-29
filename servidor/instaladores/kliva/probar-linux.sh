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
# actualizar: con la versión publicada ya instalada y con datos, la nueva se pone encima y sigue todo (la misma cuenta, la misma persona)
api() { curl -fsS --max-time 10 -X "$1" -H 'content-type: application/json' ${TOKEN:+-H "authorization: Bearer $TOKEN"} "http://localhost:8088$2" ${3:+-d "$3"}; }
campo() { python3 -c "import sys,json;print(json.load(sys.stdin)['$1'])"; }
VER=$(python3 -c "import json;print(json.load(open('$H/app/package.json'))['version'])")
sembrar() { TOKEN=; TOKEN=$(api POST /api/setup '{"db":{"engine":"sqlite"},"org":"Prueba","admin":{"name":"Ana","email":"ana@ejemplo.uy","password":"una-clave-larga-1"}}' | campo token) && api POST /api/people '{"name":"Rosa Ejemplo"}' >/dev/null; }
sigue() { TOKEN=; [ "$(api GET /api/state | campo version)" = "$VER" ] || falla "No quedó la versión $VER"
  TOKEN=$(api POST /api/login '{"email":"ana@ejemplo.uy","password":"una-clave-larga-1"}' | campo token) || falla "Después de actualizar no se puede entrar"
  api GET /api/people | grep "Rosa Ejemplo" >/dev/null || falla "Al actualizar se perdieron las personas"; }
# recuperar la contraseña: la temporal entra y la de antes ya no
recupera() { local nueva; nueva=$(sudo "$1" </dev/null | awk '/Contraseña:/{print $2}'); [ -n "$nueva" ] || falla "Recuperar no dio una contraseña"
  TOKEN=; api POST /api/login "{\"email\":\"ana@ejemplo.uy\",\"password\":\"$nueva\"}" | grep token >/dev/null || falla "La contraseña temporal no entra"
  api POST /api/login '{"email":"ana@ejemplo.uy","password":"una-clave-larga-1"}' >/dev/null 2>&1 && falla "La contraseña de antes seguía entrando"; return 0; }
echo "== Actualizar desde la publicada"
V=$(mktemp -d)
if curl -fsSL -o "$V/k.tgz" "https://github.com/christianbarcossilva-stack/olumi-web/releases/download/kliva/kliva-linux-$ARQ.tar.gz"; then
  tar -xzf "$V/k.tgz" -C "$V" && (cd "$V/kliva" && sudo ./instalar.sh >/dev/null) || falla "No se instaló la versión publicada"
  espera "la publicada contesta" contesta; echo "publicada: $(api GET /api/state | campo version)"; sembrar || falla "No se pudieron cargar datos en la publicada"
  mkdir "$V/n" && tar -xzf "$SAL/kliva-linux-$ARQ.tar.gz" -C "$V/n" && (cd "$V/n/kliva" && sudo ./instalar.sh >/dev/null) || falla "No se instaló encima"
  espera "contesta después de actualizar" contesta; sigue
  sudo /opt/kliva/desinstalar.sh --borrar-datos >/dev/null
else echo "::warning::No se pudo bajar la versión publicada: no se probó actualizar"; fi
echo "== Instalar de cero"
T=$(mktemp -d); tar -xzf "$SAL/kliva-linux-$ARQ.tar.gz" -C "$T" || falla "No se descomprime"
(cd "$T/kliva" && sudo ./instalar.sh) || falla "instalar.sh falló"
systemctl is-enabled kliva | grep -q enabled || falla "El servicio no arranca con el equipo"
espera "Kliva contesta" contesta
espera "El plano 3D está completo" plano
[ "$(ps -o user= -p "$(systemctl show -p MainPID --value kliva)")" = kliva ] || falla "Kliva no corre con su usuario"
[ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8088/i18n/en.json)" = 200 ] || falla "No sirve los idiomas"
curl -fsS -X POST -H 'content-type: application/json' http://localhost:8088/api/setup -d '{"db":{"engine":"sqlite"},"org":"Prueba","admin":{"name":"Ana","email":"ana@ejemplo.uy","password":"una-clave-larga-1"}}' | grep token >/dev/null || falla "La instalación inicial no devolvió sesión"
sudo test -f /var/lib/kliva/config.json || falla "La configuración no quedó en /var/lib/kliva"
recupera /opt/kliva/recuperar.sh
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
