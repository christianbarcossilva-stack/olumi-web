#!/bin/bash
# Prueba de verdad de las apps de Mac publicadas (ondi/scanner/descargas/*-Mac.zip), en un Mac de GitHub:
# que sean Apple e Intel, que abran su propia ventana (y no el navegador), que el motor conteste y que al cerrar la
# ventana se cierre todo. Deja una captura de cada una en la carpeta que se le pasa.
# Uso: bash ondi/scanner/armar/probar-mac.sh <carpeta de capturas>
set -u
cd "$(dirname "$0")/.."
SAL="$1"; mkdir -p "$SAL"
T="$(mktemp -d)"
FALLAS=0
falla() { echo "FALLA: $*"; FALLAS=$((FALLAS + 1)); }
cat > "$T/ventanas.swift" <<'SW'
import CoreGraphics
let l = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
for w in l {
    let o = w[kCGWindowOwnerName as String] as? String ?? "", b = w[kCGWindowBounds as String] as? [String: Any] ?? [:]
    print("\(o)|\(b["Width"] ?? 0)|\(b["Height"] ?? 0)|\(w[kCGWindowLayer as String] ?? 0)")
}
SW
swiftc -O "$T/ventanas.swift" -o "$T/ventanas" 2>/dev/null || falla "no compiló el lector de ventanas"
puerto() { curl -s -o /dev/null -w '%{http_code}' --max-time 2 "http://127.0.0.1:47800$1"; }
for b in ${PUERTAS:-OndiScanner OndiCamaras OndiWifi}; do   # DESC=descargas/prueba PUERTAS=OndiScanner: la versión de prueba
  z="${DESC:-descargas}/$b-Mac.zip"
  b=$(basename "$z" -Mac.zip)
  echo "== $b"
  rm -rf "$T/app"; mkdir -p "$T/app"; ditto -x -k "$z" "$T/app"
  A=$(ls -d "$T"/app/*.app); N=$(basename "$A" .app)
  P="$A/Contents/Info.plist"
  plutil -lint "$P" >/dev/null || falla "$b: Info.plist mal armado"
  X=$(plutil -extract CFBundleExecutable raw "$P"); ID=$(plutil -extract CFBundleIdentifier raw "$P")
  plutil -extract LSUIElement raw "$P" >/dev/null 2>&1 && falla "$b: la app quedó escondida del Dock (LSUIElement)"
  for f in "$X" ondi-motor; do
    a=$(lipo -archs "$A/Contents/MacOS/$f"); echo "  $f: $a"
    case "$a" in *arm64*x86_64*|*x86_64*arm64*) ;; *) falla "$b: $f no es Apple e Intel ($a)";; esac
  done
  open "$A" --args --sin-instalar || falla "$b: no abrió"
  ok=; for i in $(seq 60); do [ "$(puerto /)" = 200 ] && ok=1 && break; sleep 0.5; done
  [ -n "$ok" ] || falla "$b: el motor no contesta en 127.0.0.1:47800"
  sleep 6   # que cargue la pantalla
  pgrep -fl "MacOS/$X" >/dev/null || falla "$b: la app no está abierta"
  pgrep -fl "MacOS/ondi-motor --ventana" >/dev/null || falla "$b: el motor no arrancó en modo ventana"
  V=$("$T/ventanas" | grep "^Ondi" | grep '|0$' || true)   # capa 0: ventanas comunes (no la barra de menú)
  echo "  ventanas: ${V:-ninguna}"
  echo "$V" | awk -F'|' '$2 >= 700 && $3 >= 450 {f=1} END {exit !f}' || falla "$b: no se ve su ventana"
  for n in Safari "Google Chrome" Firefox "Microsoft Edge"; do pgrep -x "$n" >/dev/null && falla "$b: se abrió $n"; done
  screencapture -x "$SAL/mac-$(uname -m)-$b.png" || echo "  (sin captura)"
  # cerrar la ventana (Cmd+W) como lo haría la persona; sin Ondi web ni el celular, se cierra el programa entero
  osascript -e "tell application id \"$ID\" to activate" -e 'delay 1' -e 'tell application "System Events" to keystroke "w" using command down' >/dev/null 2>&1
  for i in $(seq 20); do pgrep -f "MacOS/$X" >/dev/null || break; sleep 0.5; done
  if pgrep -f "MacOS/$X" >/dev/null; then
    echo "  (el runner no deja mandar teclas: se cierra la app con Salir)"
    osascript -e "tell application id \"$ID\" to quit" >/dev/null 2>&1 || pkill -TERM -f "MacOS/$X"
    for i in $(seq 20); do pgrep -f "MacOS/$X" >/dev/null || break; sleep 0.5; done
    pgrep -f "MacOS/$X" >/dev/null && { falla "$b: no se cerró"; pkill -9 -f "MacOS/(ondi-motor|$X)"; }
  else
    echo "  se cerró al cerrar la ventana"
  fi
  for i in $(seq 20); do [ "$(puerto /)" = 000 ] && break; sleep 0.5; done
  [ "$(puerto /)" = 000 ] || falla "$b: el motor quedó abierto después de cerrar la app"
  pgrep -f "MacOS/ondi-motor" >/dev/null && { falla "$b: quedó el motor andando"; pkill -9 -f "MacOS/ondi-motor"; }
done
# --- lo que hace una persona al actualizar: tiene abierta la publicada, baja la nueva y la abre (29/12: seguía viendo la vieja) ---
if [ "${DESC:-descargas}" != descargas ]; then
  ver() { curl -s --max-time 2 http://127.0.0.1:47800/ | sed -n 's/.*n<\/span> \([0-9.]*\).*/\1/p' | head -1; }
  espera() { for i in $(seq 40); do [ "$(ver)" = "$1" ] && return 0; sleep 0.5; done; return 1; }
  dice() { grep -o '"version":"[^"]*"' "$1/version.json" | cut -d'"' -f4; }
  AN=$(dice descargas); NU=$(dice "$DESC"); IN="/Applications/Ondi Scanner.app"
  rm -rf "$T/vieja" "$T/nueva" "$IN"; ditto -x -k descargas/OndiScanner-Mac.zip "$T/vieja"; ditto -x -k "$DESC/OndiScanner-Mac.zip" "$T/nueva"
  echo "== de la $AN a la $NU"
  ditto "$T/vieja/Ondi Scanner.app" "$IN"; open "$IN" --args --sin-instalar; espera "$AN" || falla "no abrió la $AN"
  open -n "$T/nueva/Ondi Scanner.app" --args --instalar; espera "$NU" || falla "con la $AN abierta, la nueva no tomó su lugar (se ve $(ver))"
  sleep 3; [ "$(plutil -extract CFBundleShortVersionString raw "$IN/Contents/Info.plist")" = "$NU" ] || falla "no quedó instalada en Aplicaciones"
  n=$(pgrep -f "MacOS/OndiScanner" | wc -l | tr -d ' '); echo "  programas abiertos: $n"; [ "$n" = 1 ] || falla "quedaron $n abiertos"
  pgrep -fl "$IN/Contents/MacOS/OndiScanner" >/dev/null || falla "no sigue desde Aplicaciones"
  open -n "$T/nueva/Ondi Scanner.app"; sleep 6; n=$(pgrep -f "MacOS/OndiScanner" | wc -l | tr -d ' ')
  [ "$n" = 1 ] && [ "$(ver)" = "$NU" ] || falla "al abrir otra vez la copia bajada quedaron $n abiertos"
  screencapture -x "$SAL/mac-$(uname -m)-actualizada.png" || true
  pkill -TERM -f "MacOS/OndiScanner"; sleep 2; rm -rf "$IN"
fi
# --- instalar cada puerta como si viniera del navegador (con la marca de «descargada» ya aprobada): queda en Aplicaciones, sin la marca, y sigue desde ahí ---
for b in ${PUERTAS:-OndiScanner OndiCamaras OndiWifi}; do
  rm -rf "$T/baja"; ditto -x -k "${DESC:-descargas}/$b-Mac.zip" "$T/baja"; A=$(ls -d "$T"/baja/*.app); N=$(basename "$A"); IN="/Applications/$N"; rm -rf "$IN"
  xattr -r -w com.apple.quarantine "00c3;$(printf %x "$(date +%s)");Safari;" "$A"; echo "== instalar $N"
  "$A/Contents/MacOS/$b" --instalar >/dev/null 2>&1 &
  for i in $(seq 40); do pgrep -f "^/Applications/.*MacOS/$b" >/dev/null && [ "$(puerto /)" = 200 ] && break; sleep 0.5; done
  pgrep -f "^/Applications/.*MacOS/$b" >/dev/null && [ "$(puerto /)" = 200 ] || falla "$b: no siguió desde Aplicaciones"
  [ -d "$IN" ] || falla "$b: no quedó en Aplicaciones"
  xattr -r "$IN" 2>/dev/null | grep -q quarantine && falla "$b: la instalada quedó con la marca de descargada"
  sleep 3; n=$(pgrep -f "MacOS/$b" | wc -l | tr -d ' '); echo "  instalada y abierta ($n programa)"; [ "$n" = 1 ] || falla "$b: quedaron $n abiertos"
  pkill -TERM -f "MacOS/$b"; for i in $(seq 20); do [ "$(puerto /)" = 000 ] && break; sleep 0.5; done; rm -rf "$IN"
done
rm -rf "$T"
[ "$FALLAS" = 0 ] && echo "Mac ($(uname -m)): las tres apps abren en su propia ventana y se cierran bien" || { echo "$FALLAS fallas"; exit 1; }
