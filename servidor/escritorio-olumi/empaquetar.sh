#!/bin/bash
# Olumi escritorio · arma Olumi-Windows.zip, Olumi-Mac.zip y Olumi-Mac-Intel.zip a partir de Electron (sin npm).
# Uso: bash escritorio/empaquetar.sh   (deja los zip en escritorio/build/)
set -e
V=v38.3.0; H=$(cd "$(dirname "$0")" && pwd); D=$H/dl; B=$H/build; mkdir -p $D $B
for a in win32-x64 darwin-arm64 darwin-x64; do [ -f $D/electron-$a.zip ] || curl -sSL -o $D/electron-$a.zip https://github.com/electron/electron/releases/download/$V/electron-$V-$a.zip; done
rm -rf $B/Olumi-*; cd $B
unzip -q $D/electron-win32-x64.zip -d Olumi-Windows && mv Olumi-Windows/electron.exe Olumi-Windows/Olumi.exe && rm -f Olumi-Windows/resources/default_app.asar && cp -r $H/app Olumi-Windows/resources/app
(cd Olumi-Windows/locales && ls | grep -v -E '^(es|es-419|en-US|en-GB)\.pak$' | xargs rm -f)
for a in arm64 x64; do n=Olumi-Mac; [ $a = x64 ] && n=Olumi-Mac-Intel; mkdir $n; unzip -q $D/electron-darwin-$a.zip -d $n
  (cd $n && mv Electron.app Olumi.app && rm -f LICENSE LICENSES.chromium.html version && cd Olumi.app/Contents && mv MacOS/Electron MacOS/Olumi && rm -f Resources/default_app.asar Resources/electron.icns && cp -r $H/app Resources/app && cp $H/olumi.icns Resources/ && python3 - <<'PY'
import plistlib;p='Info.plist';d=plistlib.load(open(p,'rb'))
d.update({'CFBundleName':'Olumi','CFBundleDisplayName':'Olumi','CFBundleIdentifier':'uy.unitytech.olumi','CFBundleExecutable':'Olumi','CFBundleIconFile':'olumi.icns','CFBundleShortVersionString':'1.15.0','CFBundleVersion':'1.15.0','NSHumanReadableCopyright':'© 2026 Unity Tech','NSCameraUsageDescription':'Olumi usa la cámara para fotos de relevamiento y leer códigos.','NSMicrophoneUsageDescription':'Olumi usa el micrófono para notas de voz.','LSApplicationCategoryType':'public.app-category.business'});d.pop('CFBundleURLTypes',None);plistlib.dump(d,open(p,'wb'))
PY
  ); cp "$H/Instalar Olumi.command" $n/; done
cp $H/LEEME-windows.txt Olumi-Windows/LEEME.txt
zip -qr9 Olumi-Windows.zip Olumi-Windows; zip -qry9 Olumi-Mac.zip Olumi-Mac; zip -qry9 Olumi-Mac-Intel.zip Olumi-Mac-Intel; ls -la *.zip
