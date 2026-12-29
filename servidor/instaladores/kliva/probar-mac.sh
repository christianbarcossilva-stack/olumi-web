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
if curl -fsSL -o "$V/k.pkg" "https://github.com/christianbarcossilva-stack/olumi-web/releases/download/kliva/$(basename "$PKG")"; then
  sudo KLIVA_SIN_ABRIR=1 installer -pkg "$V/k.pkg" -target / >/dev/null || falla "No se instaló la versión publicada"
  espera "la publicada contesta" contesta; echo "publicada: $(api GET /api/state | campo version)"; sembrar || falla "No se pudieron cargar datos en la publicada"
  sudo KLIVA_SIN_ABRIR=1 installer -pkg "$PKG" -target / >/dev/null || falla "No se instaló encima"
  espera "contesta después de actualizar" contesta; sigue
  sudo /Library/Kliva/desinstalar.sh --borrar-datos >/dev/null
else echo "::warning::No se pudo bajar la versión publicada: no se probó actualizar"; fi

echo "== El paquete: arquitectura y contenido"
pkgutil --check-signature "$PKG" || true
pkgutil --expand "$PKG" /tmp/kliva-pkg && grep -q "hostArchitectures" /tmp/kliva-pkg/Distribution || falla "Sin arquitectura en el paquete"
echo "== Instalar"
sudo installer -pkg "$PKG" -target / || falla "installer falló"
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
echo "== La ventana propia"
APP=/Applications/Kliva/Kliva.app; plutil -lint "$APP/Contents/Info.plist" >/dev/null || falla "Info.plist mal armado"
codesign -v "$APP" || falla "La app quedó sin firma"
lipo -archs "$APP/Contents/MacOS/Kliva" | grep -q "$([ "$ARQ" = x64 ] && echo x86_64 || echo arm64)" || falla "La app no es de esta arquitectura"
# el instalador la abre solo al terminar; se cierra para abrirla en modo prueba (y Safari, que lo abría la versión de antes)
espera "el instalador abre la ventana al terminar" "pgrep -f MacOS/Kliva"; pkill -f MacOS/Kliva; pkill -x Safari; sleep 1
rm -f /tmp/kliva-ventana.json /tmp/kliva-ventana.log; open --stderr /tmp/kliva-ventana.log "$APP" --args --prueba /tmp/kliva-ventana.json || falla "La app no abre"
sleep 7; screencapture -x "$SAL/captura-kliva-mac-$ARQ.png" || true
# la captura va también al registro, chica: así se puede mirar cómo quedó sin entrar a GitHub
sips -Z 900 -s format jpeg -s formatOptions 45 "$SAL/captura-kliva-mac-$ARQ.png" --out /tmp/c.jpg >/dev/null 2>&1 && { echo "CAPTURA $(base64 -i /tmp/c.jpg | tr -d '\n')"; }
for _ in $(seq 1 40); do [ -s /tmp/kliva-ventana.json ] && break; sleep 1; done
[ -s /tmp/kliva-ventana.json ] || { cat /tmp/kliva-ventana.log; pgrep -fl MacOS/Kliva; ls ~/Library/Logs/DiagnosticReports 2>/dev/null; sudo log show --last 2m --style compact --predicate 'process == "Kliva"' 2>/dev/null | tail -40; falla "la ventana no cargó Kliva"; }
cat /tmp/kliva-ventana.json; echo
grep -q '"pantalla":true' /tmp/kliva-ventana.json || falla "La ventana abrió pero no muestra Kliva"
for n in Safari "Google Chrome" Firefox; do pgrep -x "$n" >/dev/null && falla "Se abrió $n en vez de la ventana de Kliva"; done
echo "== Recuperar la contraseña"
[ -x "/Applications/Kliva/Recuperar la contraseña.command" ] || falla "Falta «Recuperar la contraseña» en Aplicaciones"
recupera /Library/Kliva/recuperar.sh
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
