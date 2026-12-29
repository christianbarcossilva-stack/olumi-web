#!/bin/bash
# Arma el instalador de Kliva para Mac: Kliva-Mac.pkg (chip Apple) o Kliva-Mac-Intel.pkg.
# Kliva queda como servicio de la Mac (LaunchDaemon): arranca con la compu aunque nadie inicie sesión y vuelve solo si se cae.
# Corre en una Mac (GitHub Actions). Baja Node 22 oficial, comprobado con su lista SHA-256.
# Uso: bash servidor/instaladores/kliva/mac.sh arm64|x64   (deja el .pkg en servidor/instaladores/salida/)
set -euo pipefail
ARQ=${1:?arm64 o x64}
H=$(cd "$(dirname "$0")" && pwd); INST=$(cd "$H/.." && pwd); SAL=$INST/salida; mkdir -p "$SAL"
VER=$(python3 -c "import json;print(json.load(open('$H/app/package.json'))['version'])")
NOMBRE=Kliva-Mac; [ "$ARQ" = x64 ] && NOMBRE=Kliva-Mac-Intel
T=$(mktemp -d); RAIZ=$T/raiz; mkdir -p "$RAIZ/Library/Kliva" "$RAIZ/Library/LaunchDaemons" "$RAIZ/Applications"

# Node 22, el último de esa línea
BASE=https://nodejs.org/dist/latest-v22.x
LINEA=$(curl -fsSL $BASE/SHASUMS256.txt | grep -E " node-v[0-9.]+-darwin-$ARQ\.tar\.gz$" | head -1)
HASH=${LINEA%% *}; ARCH=${LINEA##* }
echo "== Kliva $VER para Mac $ARQ con $ARCH"
curl -fsSL -o "$T/node.tgz" "$BASE/$ARCH"
[ "$(shasum -a 256 "$T/node.tgz" | cut -d' ' -f1)" = "$HASH" ] || { echo "Node bajado no coincide con su SHA-256"; exit 1; }
tar -xzf "$T/node.tgz" -C "$T"
cp "$T"/node-v*/bin/node "$RAIZ/Library/Kliva/node"
cp "$T"/node-v*/LICENSE "$RAIZ/Library/Kliva/LICENCIA-node.txt"
cp -R "$H/app" "$RAIZ/Library/Kliva/app"
for s in desinstalar recuperar; do cp "$H/mac/$s.sh" "$RAIZ/Library/Kliva/$s.sh"; chmod 755 "$RAIZ/Library/Kliva/$s.sh"; done
cp "$H/mac/uy.unitytech.kliva.plist" "$RAIZ/Library/LaunchDaemons/"

# /Applications/Kliva: «Kliva» es la app, con su propia ventana (mac/ventana.swift); «Recuperar la contraseña» da una temporal; «Desinstalar Kliva» pide la contraseña y saca todo menos los datos
APP="$RAIZ/Applications/Kliva/Kliva.app"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -target "$([ "$ARQ" = x64 ] && echo x86_64 || echo arm64)-apple-macos12" "$H/mac/ventana.swift" -o "$APP/Contents/MacOS/Kliva"
ICONOS=$T/kliva.iconset; mkdir -p "$ICONOS"
for s in 16 32 128 256 512; do sips -z $s $s "$H/icono-512.png" --out "$ICONOS/icon_${s}x${s}.png" >/dev/null; d=$((s*2)); sips -z $d $d "$H/icono-512.png" --out "$ICONOS/icon_${s}x${s}@2x.png" >/dev/null; done
iconutil -c icns "$ICONOS" -o "$APP/Contents/Resources/kliva.icns"
cat > "$APP/Contents/Info.plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Kliva</string><key>CFBundleDisplayName</key><string>Kliva</string>
  <key>CFBundleIdentifier</key><string>uy.unitytech.kliva.abrir</string><key>CFBundleExecutable</key><string>Kliva</string>
  <key>CFBundleIconFile</key><string>kliva.icns</string><key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VER</string><key>CFBundleVersion</key><string>$VER</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string><key>LSApplicationCategoryType</key><string>public.app-category.business</string>
  <key>NSHighResolutionCapable</key><true/><key>CFBundleDevelopmentRegion</key><string>es</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
  <key>NSHumanReadableCopyright</key><string>© 2026 Unity Tech</string>
</dict></plist>
PL
cat > "$RAIZ/Applications/Kliva/Desinstalar Kliva.command" <<'D'
#!/bin/bash
echo "Desinstalar Kliva: te va a pedir la contraseña de la Mac."
sudo /Library/Kliva/desinstalar.sh && echo "Listo. Podés cerrar esta ventana."
D
cat > "$RAIZ/Applications/Kliva/Recuperar la contraseña.command" <<'R'
#!/bin/bash
echo "Recuperar la contraseña de Kliva: primero te va a pedir la clave de esta Mac."
sudo /Library/Kliva/recuperar.sh; echo "Ya podés cerrar esta ventana."
R
chmod 755 "$RAIZ/Applications/Kliva/"*.command
cp "$H/mac/LEEME.txt" "$RAIZ/Applications/Kliva/LEEME.txt"

# firma ad hoc (sin certificado): el chip Apple no deja correr un programa sin ninguna firma
codesign --force --sign - "$RAIZ/Library/Kliva/node"
codesign --force --sign - "$APP"

mkdir -p "$T/scripts"; cp "$H/mac/preinstall" "$H/mac/postinstall" "$T/scripts/"; chmod 755 "$T/scripts/"*
# la app va siempre a Aplicaciones → Kliva (sin esto, el instalador de Mac la pone donde encuentre otra copia con el mismo nombre)
pkgbuild --analyze --root "$RAIZ" "$T/partes.plist"
plutil -replace 0.BundleIsRelocatable -bool NO "$T/partes.plist"; plutil -replace 0.BundleIsVersionChecked -bool NO "$T/partes.plist"
pkgbuild --root "$RAIZ" --component-plist "$T/partes.plist" --scripts "$T/scripts" --identifier uy.unitytech.kliva --version "$VER" --install-location / --ownership recommended "$T/kliva.pkg"
sed -e "s/@VER@/$VER/g" -e "s/@ARQ@/$([ "$ARQ" = x64 ] && echo x86_64 || echo arm64)/g" "$H/mac/distribucion.xml" > "$T/distribucion.xml"
mkdir -p "$T/recursos"; cp "$H/mac/bienvenida.html" "$H/mac/listo.html" "$T/recursos/"
productbuild --distribution "$T/distribucion.xml" --resources "$T/recursos" --package-path "$T" "$SAL/$NOMBRE.pkg"
ls -la "$SAL/$NOMBRE.pkg"
