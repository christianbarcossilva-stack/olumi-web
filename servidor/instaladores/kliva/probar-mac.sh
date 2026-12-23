#!/bin/bash
# Prueba el instalador de Kliva en una Mac (GitHub Actions): instala el .pkg como lo haría una persona, comprueba que el servicio
# arranca con su usuario, que Kliva contesta y sirve los idiomas, que vuelve solo si se cae, y desinstala (dejando y borrando los datos).
# Uso: bash servidor/instaladores/kliva/probar-mac.sh arm64|x64
set -uo pipefail
ARQ=${1:?arm64 o x64}; H=$(cd "$(dirname "$0")" && pwd); SAL=$(cd "$H/.." && pwd)/salida
PKG=$SAL/Kliva-Mac.pkg; [ "$ARQ" = x64 ] && PKG=$SAL/Kliva-Mac-Intel.pkg
DATOS="/Library/Application Support/Kliva"
falla() { echo "::error::$1"; sudo tail -40 /Library/Logs/Kliva/kliva.log 2>/dev/null; exit 1; }
espera() { for _ in $(seq 1 60); do eval "$2" >/dev/null 2>&1 && return 0; sleep 1; done; falla "No pasó: $1"; }
contesta() { curl -fsS --max-time 3 http://localhost:8088/ 2>/dev/null | grep -i kliva >/dev/null; }   # sin grep -q: cortaría el curl y con pipefail daría error
plano() { for f in motor/index.html motor/maqueta.js motor/iconos/volumen-g.webp olumi/beta/vendor/pdfjs/pdf.min.js letras/hanken-grotesk.woff2; do curl -fsSI --max-time 5 "http://localhost:8088/$f" >/dev/null || return 1; done; }   # el motor 3D de la vista Plano, completo

echo "== El paquete: arquitectura y contenido"
pkgutil --check-signature "$PKG" || true
pkgutil --expand "$PKG" /tmp/kliva-pkg && grep -q "hostArchitectures" /tmp/kliva-pkg/Distribution || falla "Sin arquitectura en el paquete"
echo "== Instalar"
sudo KLIVA_SIN_ABRIR=1 installer -pkg "$PKG" -target / || falla "installer falló"
for f in /Library/Kliva/node /Library/Kliva/app/server/kliva.mjs /Library/LaunchDaemons/uy.unitytech.kliva.plist /Applications/Kliva/Kliva.app "/Applications/Kliva/Desinstalar Kliva.command"; do [ -e "$f" ] || falla "Falta $f"; done
file /Library/Kliva/node | grep -q "$( [ "$ARQ" = x64 ] && echo x86_64 || echo arm64)" || falla "Node no es de esta arquitectura"
codesign -v /Library/Kliva/node || falla "Node sin firma (el chip Apple no lo deja correr)"
espera "el servicio está cargado" "sudo launchctl print system/uy.unitytech.kliva"
espera "Kliva contesta en http://localhost:8088" contesta
espera "El plano 3D está completo" plano
[ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8088/i18n/en.json)" = 200 ] || falla "No sirve los idiomas"
USR=$(ps -o user= -p "$(pgrep -f /Library/Kliva/app/server/kliva.mjs | head -1)"); [ "$USR" = _kliva ] || falla "Kliva corre como $USR, no como _kliva"
echo "== La primera instalación"
curl -fsS -X POST -H 'content-type: application/json' http://localhost:8088/api/setup -d '{"db":{"engine":"sqlite"},"org":"Prueba","admin":{"name":"Ana","email":"ana@ejemplo.uy","password":"una-clave-larga-1"}}' | grep token >/dev/null || falla "La instalación inicial no devolvió sesión"
sudo test -f "$DATOS/config.json" || falla "La configuración no quedó en $DATOS"
echo "== Si se cae, vuelve solo"
sudo pkill -9 -f /Library/Kliva/app/server/kliva.mjs; sleep 2
espera "Kliva vuelve después de caerse" contesta
echo "== Desinstalar dejando los datos, reinstalar y desinstalar borrando"
sudo /Library/Kliva/desinstalar.sh || falla "desinstalar falló"
sudo launchctl print system/uy.unitytech.kliva >/dev/null 2>&1 && falla "El servicio quedó"
[ -e /Library/Kliva ] && falla "Quedó /Library/Kliva"; [ -e /Applications/Kliva ] && falla "Quedó /Applications/Kliva"
sudo test -f "$DATOS/config.json" || falla "Desinstalar borró los datos"
sudo KLIVA_SIN_ABRIR=1 installer -pkg "$PKG" -target / || falla "reinstalar falló"
espera "Kliva contesta después de reinstalar" contesta
[ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8088/api/me)" = 503 ] && falla "Al reinstalar perdió la instalación inicial"
sudo /Library/Kliva/desinstalar.sh --borrar-datos || falla "desinstalar falló"
sudo test -e "$DATOS" && falla "Con --borrar-datos los datos quedaron"
dscl . -read /Users/_kliva >/dev/null 2>&1 && falla "Quedó el usuario _kliva"
echo "Kliva en Mac $ARQ: todo bien"
