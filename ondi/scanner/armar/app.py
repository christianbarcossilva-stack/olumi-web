# arma la app de la Mac de una puerta («Ondi Scanner.app», «Ondi Cámaras.app», «Ondi Wifi.app») y la comprime en un zip
# que conserva el permiso de ejecutar. Es la app con ventana propia: el lanzador (mac/main.swift, compilado para Apple e
# Intel en mac/lanzador por el workflow «Ondi Scanner · ventana») abre la ventana y arranca adentro el motor (ondi-motor).
# El nombre de la app es lo que decide qué herramienta abre (puerta() en src/main.go).
# Uso: python3 armar/app.py motor ícono.icns versión salida.zip ["Nombre"] [identificador] [ejecutable]
import os, sys, zipfile, time
bin_, icns, version, salida = sys.argv[1:5]
nombre = sys.argv[5] if len(sys.argv) > 5 else 'Ondi Scanner'
ident = sys.argv[6] if len(sys.argv) > 6 else 'uy.unitytech.ondiscanner'
exe = sys.argv[7] if len(sys.argv) > 7 else 'OndiScanner'
mac = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mac')
lanzador = os.path.join(mac, 'lanzador')
if not os.path.isfile(lanzador):
    sys.exit('falta mac/lanzador (la ventana de la Mac): lo compila el workflow «Ondi Scanner · ventana» en un Mac al subir mac/main.swift')
app = nombre + '.app'   # la Mac puede devolver la «á» descompuesta (a + tilde): puerta() acepta las dos formas
plist = open(os.path.join(mac, 'Info.plist'), encoding='utf-8').read()
for k, v in (('__NOMBRE__', nombre), ('__ID__', ident), ('__EXE__', exe), ('__VERSION__', version)):
    plist = plist.replace(k, v)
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
pon(f'{app}/Contents/MacOS/{exe}', open(lanzador, 'rb').read(), 0o100755)
pon(f'{app}/Contents/MacOS/ondi-motor', open(bin_, 'rb').read(), 0o100755)
pon(f'{app}/Contents/Resources/ondi.icns', open(icns, 'rb').read(), 0o100644)
z.close(); print(salida)
