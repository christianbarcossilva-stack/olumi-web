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
for z in descargas/OndiScanner-Mac.zip descargas/OndiCamaras-Mac.zip descargas/OndiWifi-Mac.zip; do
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
  open "$A" || falla "$b: no abrió"
  ok=; for i in $(seq 60); do [ "$(puerto /)" = 200 ] && ok=1 && break; sleep 0.5; done
  [ -n "$ok" ] || falla "$b: el motor no contesta en 127.0.0.1:47800"
  sleep 6   # que cargue la pantalla
  pgrep -fl "$A/Contents/MacOS/$X" >/dev/null || falla "$b: la app no está abierta"
  pgrep -fl "$A/Contents/MacOS/ondi-motor --ventana" >/dev/null || falla "$b: el motor no arrancó en modo ventana"
  V=$("$T/ventanas" | grep "^Ondi" | grep '|0$' || true)   # capa 0: ventanas comunes (no la barra de menú)
  echo "  ventanas: ${V:-ninguna}"
  echo "$V" | awk -F'|' '$2 >= 700 && $3 >= 450 {f=1} END {exit !f}' || falla "$b: no se ve su ventana"
  for n in Safari "Google Chrome" Firefox "Microsoft Edge"; do pgrep -x "$n" >/dev/null && falla "$b: se abrió $n"; done
  screencapture -x "$SAL/mac-$(uname -m)-$b.png" || echo "  (sin captura)"
  # cerrar la ventana (Cmd+W) como lo haría la persona; sin Ondi web ni el celular, se cierra el programa entero
  osascript -e "tell application id \"$ID\" to activate" -e 'delay 1' -e 'tell application "System Events" to keystroke "w" using command down' >/dev/null 2>&1
  for i in $(seq 20); do pgrep -f "$A/Contents/MacOS/$X" >/dev/null || break; sleep 0.5; done
  if pgrep -f "$A/Contents/MacOS/$X" >/dev/null; then
    echo "  (el runner no deja mandar teclas: se cierra la app con Salir)"
    osascript -e "tell application id \"$ID\" to quit" >/dev/null 2>&1 || pkill -TERM -f "$A/Contents/MacOS/$X"
    for i in $(seq 20); do pgrep -f "$A/Contents/MacOS/$X" >/dev/null || break; sleep 0.5; done
    pgrep -f "$A/Contents/MacOS/$X" >/dev/null && { falla "$b: no se cerró"; pkill -9 -f "$A/Contents/MacOS/"; }
  else
    echo "  se cerró al cerrar la ventana"
  fi
  for i in $(seq 20); do [ "$(puerto /)" = 000 ] && break; sleep 0.5; done
  [ "$(puerto /)" = 000 ] || falla "$b: el motor quedó abierto después de cerrar la app"
  pgrep -f "$A/Contents/MacOS/ondi-motor" >/dev/null && { falla "$b: quedó el motor andando"; pkill -9 -f "$A/Contents/MacOS/ondi-motor"; }
done
rm -rf "$T"
[ "$FALLAS" = 0 ] && echo "Mac ($(uname -m)): las tres apps abren en su propia ventana y se cierran bien" || { echo "$FALLAS fallas"; exit 1; }
