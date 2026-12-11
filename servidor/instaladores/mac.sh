#!/bin/bash
# Arma las imágenes de disco de Mac de una app de escritorio (Olumi u Ondi) y las prueba:
#   <App>-Mac.dmg (chip Apple) y <App>-Mac-Intel.dmg. Al abrir el .dmg se ve la app y la carpeta Aplicaciones para arrastrarla.
# Corre en una Mac (GitHub Actions macos-latest, o la Mac de Christian): necesita hdiutil, codesign, ditto y python3, que ya trae macOS.
# Uso: bash servidor/instaladores/mac.sh olumi   (deja los .dmg en servidor/instaladores/salida/)
# Firma: local («ad hoc»). Sin el certificado Developer ID de Apple, la primera vez la Mac pide «Abrir igual» en Privacidad y seguridad.
# Con el certificado: exportar FIRMA="Developer ID Application: …" antes de correrlo (y después notarizar con notarytool).
set -euo pipefail
APP=${1:?olumi u ondi}; N="$(tr '[:lower:]' '[:upper:]' <<<"${APP:0:1}")${APP:1}"
H=$(cd "$(dirname "$0")" && pwd); F="$H/../escritorio-$APP"; S="$H/salida"; T=$(mktemp -d); E=v38.3.0
V=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$F/app/package.json")
FIRMA=${FIRMA:--}
mkdir -p "$S"
echo "== $N $V (Electron $E)"
for a in arm64 x64; do
  [ $a = arm64 ] && out="$N-Mac.dmg" || out="$N-Mac-Intel.dmg"
  d="$T/$a"; mkdir -p "$d/dmg"
  curl -fsSL -o "$d/e.zip" "https://github.com/electron/electron/releases/download/$E/electron-$E-darwin-$a.zip"
  ditto -x -k "$d/e.zip" "$d/x"
  mv "$d/x/Electron.app" "$d/dmg/$N.app"; C="$d/dmg/$N.app/Contents"
  mv "$C/MacOS/Electron" "$C/MacOS/$N"
  rm -f "$C/Resources/default_app.asar" "$C/Resources/electron.icns"
  cp -R "$F/app" "$C/Resources/app"; cp "$F/$APP.icns" "$C/Resources/"
  python3 - "$C/Info.plist" "$N" "$APP" "$V" <<'PY'
import plistlib, sys
p, n, app, v = sys.argv[1:]
d = plistlib.load(open(p, 'rb'))
d.update({'CFBundleName': n, 'CFBundleDisplayName': n, 'CFBundleIdentifier': 'uy.unitytech.' + app, 'CFBundleExecutable': n,
          'CFBundleIconFile': app + '.icns', 'CFBundleShortVersionString': v, 'CFBundleVersion': v,
          'NSHumanReadableCopyright': '© 2026 Unity Tech', 'LSApplicationCategoryType': 'public.app-category.business'})
if app == 'olumi':
    d.update({'NSCameraUsageDescription': 'Olumi usa la cámara para fotos de relevamiento y leer códigos.',
              'NSMicrophoneUsageDescription': 'Olumi usa el micrófono para notas de voz.'})
d.pop('CFBundleURLTypes', None)
plistlib.dump(d, open(p, 'wb'))
PY
  codesign --force --deep --sign "$FIRMA" "$d/dmg/$N.app"
  codesign --verify --deep --strict "$d/dmg/$N.app"
  ln -s /Applications "$d/dmg/Aplicaciones"
  rm -f "$S/$out"
  hdiutil create -quiet -volname "$N" -srcfolder "$d/dmg" -fs HFS+ -format UDZO -imagekey zlib-level=9 -ov "$S/$out"
  [ "$FIRMA" != - ] && codesign --sign "$FIRMA" "$S/$out"

  echo "== Probar $out"
  hdiutil verify -quiet "$S/$out"
  m=$(hdiutil attach -nobrowse -readonly -noautoopen "$S/$out" | awk -F'\t' '/\/Volumes\//{print $NF}' | tail -1)
  [ -d "$m/$N.app" ] || { echo "::error::El dmg no trae $N.app"; exit 1; }
  [ -L "$m/Aplicaciones" ] || { echo "::error::El dmg no trae el atajo a Aplicaciones"; exit 1; }
  codesign --verify --deep --strict "$m/$N.app"
  arq=$(lipo -archs "$m/$N.app/Contents/MacOS/$N"); echo "Arquitectura: $arq · macOS mínimo: $(/usr/libexec/PlistBuddy -c 'Print :LSMinimumSystemVersion' "$m/$N.app/Contents/Info.plist" 2>/dev/null || echo '?')"
  [ $a = arm64 ] && [ "$arq" != arm64 ] && { echo "::error::Se esperaba arm64"; exit 1; }
  [ $a = x64 ] && [ "$arq" != x86_64 ] && { echo "::error::Se esperaba x86_64"; exit 1; }
  if [ "$(uname -m)" = "$( [ $a = arm64 ] && echo arm64 || echo x86_64)" ]; then
    # se copia a una carpeta como haría la persona al arrastrarla a Aplicaciones, y se abre
    rm -rf "$T/abrir" && mkdir "$T/abrir" && ditto "$m/$N.app" "$T/abrir/$N.app"
    open -n "$T/abrir/$N.app"; sleep 20
    pgrep -x "$N" >/dev/null || { echo "::error::$N no quedó abierto"; exit 1; }
    # foto de la pantalla (si la Mac lo permite): achicada, va al registro del paso
    if screencapture -x "$T/c.png" 2>/dev/null && sips -Z 960 -s format jpeg "$T/c.png" --out "$S/captura-$APP-mac.jpg" >/dev/null 2>&1; then
      echo "CAPTURA-INICIO $APP-mac"; base64 -i "$S/captura-$APP-mac.jpg" | tr -d '\n' | fold -w 4000 | sed 's/^/CAPTURA /'; echo; echo CAPTURA-FIN; fi
    echo "$N abrió y sigue abierto"; pkill -x "$N" || true; sleep 2
  else echo "(esta Mac es $(uname -m): no se abre la de $a)"; fi
  hdiutil detach -quiet "$m"
  ls -la "$S/$out"
done
rm -rf "$T"
