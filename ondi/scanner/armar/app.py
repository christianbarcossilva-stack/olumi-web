# arma la app de la Mac de una puerta («Ondi Scanner.app», «Ondi Cámaras.app», «Ondi Wifi.app») y la comprime en un zip
# que conserva el permiso de ejecutar. El nombre de la app es lo que decide qué herramienta abre (puerta() en src/main.go).
# Uso: python3 armar/app.py motor ícono.icns versión salida.zip ["Nombre"] [identificador]
import sys, zipfile, time
bin_, icns, version, salida = sys.argv[1:5]
nombre = sys.argv[5] if len(sys.argv) > 5 else 'Ondi Scanner'
ident = sys.argv[6] if len(sys.argv) > 6 else 'uy.unitytech.ondiscanner'
app = nombre + '.app'   # la Mac puede devolver la «á» descompuesta (a + tilde): puerta() acepta las dos formas
plist = f'''<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>{nombre}</string><key>CFBundleDisplayName</key><string>{nombre}</string>
<key>CFBundleIdentifier</key><string>{ident}</string><key>CFBundleVersion</key><string>{version}</string><key>CFBundleShortVersionString</key><string>{version}</string>
<key>CFBundleExecutable</key><string>ondi-scanner</string><key>CFBundleIconFile</key><string>ondi</string><key>CFBundlePackageType</key><string>APPL</string>
<key>LSMinimumSystemVersion</key><string>11.0</string><key>LSUIElement</key><true/><key>NSHumanReadableCopyright</key><string>© Unity Tech</string>
</dict></plist>'''
z = zipfile.ZipFile(salida, 'w', zipfile.ZIP_DEFLATED, compresslevel=9)
def info(n, modo):
    i = zipfile.ZipInfo(n, time.localtime()[:6]); i.external_attr = (modo << 16); i.create_system = 3
    i.flag_bits |= 0x800   # nombres en UTF-8 (el Archivador de la Mac lo respeta)
    return i
def pon(n, datos, modo):
    i = info(n, modo); i.compress_type = zipfile.ZIP_DEFLATED; z.writestr(i, datos)
for d in ('', 'Contents/', 'Contents/MacOS/', 'Contents/Resources/'):
    i = info(f'{app}/{d}', 0o40755); i.external_attr |= 0x10; z.writestr(i, b'')
pon(f'{app}/Contents/Info.plist', plist.encode(), 0o100644)
pon(f'{app}/Contents/PkgInfo', b'APPL????', 0o100644)
pon(f'{app}/Contents/MacOS/ondi-scanner', open(bin_, 'rb').read(), 0o100755)
pon(f'{app}/Contents/Resources/ondi.icns', open(icns, 'rb').read(), 0o100644)
z.close(); print(salida)
