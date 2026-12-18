# arma el .tar.gz de Linux de una puerta («Ondi Scanner», «Ondi Cámaras», «Ondi Wifi»): una carpeta con el programa (con el
# nombre de la puerta, que es lo que decide qué herramienta abre: puerta() en src/main.go), su ícono, un LEEME y
# «agregar-al-menu.sh», que lo suma al menú de aplicaciones de esa persona (sin administrador).
# Uso: python3 armar/linux.py motor ícono.png versión salida.tar.gz "Nombre" Archivo "Descripción"
import io, sys, tarfile, time
bin_, png, version, salida, nombre, archivo, desc = sys.argv[1:8]
ident = 'unitytech-' + archivo.lower()
leeme = f'''{nombre} {version} para Linux · Unity Tech · https://unitytech.uy/ondi/scanner/

Cómo se abre
  1. Descomprimí este archivo (doble clic, o en la terminal: tar xzf {archivo}-Linux.tar.gz).
  2. Entrá a la carpeta {archivo} y abrí «{archivo}» (doble clic, o ./{archivo} en la terminal).
     Si hay Chrome, Chromium, Edge o Brave se abre en su propia ventana; si no, en el navegador
     (http://127.0.0.1:47800/). Al cerrar la ventana, el programa se cierra solo a los 3 minutos.
  3. Opcional: ./agregar-al-menu.sh lo suma al menú de aplicaciones (sin administrador). Si después movés la carpeta,
     corrélo de nuevo.

Qué necesita
  · Linux de 64 bits (x86 o ARM). No hay que instalar nada más.
  · Para medir el wifi: NetworkManager (nmcli), que traen Ubuntu, Mint, Fedora y casi todos los de escritorio.
  · Para medir la demora de cada equipo usa «ping», que viene en casi todos los Linux.

También se usa desde la terminal: ./{archivo} --ayuda
'''
menu = f'''#!/bin/sh
# suma {nombre} al menú de aplicaciones de esta persona (sin administrador)
D=$(cd "$(dirname "$0")" && pwd)
A="${{XDG_DATA_HOME:-$HOME/.local/share}}/applications"; mkdir -p "$A"
cat > "$A/{ident}.desktop" <<EOF
[Desktop Entry]
Type=Application
Name={nombre}
Comment={desc}
Exec="$D/{archivo}"
Icon=$D/icono.png
Terminal=false
Categories=Network;Utility;
EOF
command -v update-desktop-database >/dev/null && update-desktop-database -q "$A" || true
echo "Listo: {nombre} quedó en el menú de aplicaciones."
'''
t = tarfile.open(salida, 'w:gz', compresslevel=9)
def pon(n, datos, modo):
    i = tarfile.TarInfo(f'{archivo}/{n}'); i.size = len(datos); i.mode = modo; i.mtime = time.time(); i.uname = i.gname = 'root'
    t.addfile(i, io.BytesIO(datos))
d = tarfile.TarInfo(archivo); d.type = tarfile.DIRTYPE; d.mode = 0o755; d.mtime = time.time(); t.addfile(d)
pon(archivo, open(bin_, 'rb').read(), 0o755)
pon('icono.png', open(png, 'rb').read(), 0o644)
pon('LEEME.txt', leeme.encode(), 0o644)
pon('agregar-al-menu.sh', menu.encode(), 0o755)
t.close(); print(salida)
