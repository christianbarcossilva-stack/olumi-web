#!/bin/bash
# Arma Olumi u Ondi para Linux y los prueba (12/12/2026):
#   <App>-Linux.deb y <App>-Linux-ARM.deb   Ubuntu, Debian, Mint, Pop!_OS…: doble clic e «Instalar». Queda en el menú de aplicaciones.
#   <App>-Linux.tar.gz y <App>-Linux-ARM.tar.gz   cualquier otro Linux, sin instalar (portátil, como los .zip de Windows y Mac).
# Corre en Linux (GitHub Actions ubuntu-latest, o cualquier Ubuntu): necesita curl, unzip, dpkg-deb y python3.
# Uso: bash servidor/instaladores/linux.sh olumi   (deja los archivos en servidor/instaladores/salida/)
#      PROBAR=1 bash servidor/instaladores/linux.sh olumi   además instala el .deb de esta máquina, lo abre 20 s (xvfb) y lo desinstala.
set -euo pipefail
APP=${1:?olumi u ondi}; N="$(tr '[:lower:]' '[:upper:]' <<<"${APP:0:1}")${APP:1}"
H=$(cd "$(dirname "$0")" && pwd); F="$H/../escritorio-$APP"; S="$H/salida"; T=$(mktemp -d); E=v38.3.0
V=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$F/app/package.json")
DESC=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['description'])" "$F/app/package.json")
mkdir -p "$S"
echo "== $N $V para Linux (Electron $E)"
for a in ${ARQS:-x64 arm64}; do
  [ $a = x64 ] && { deb=amd64; sfx=""; } || { deb=arm64; sfx="-ARM"; }
  d="$T/$a"; mkdir -p "$d"
  curl -fsSL -o "$d/e.zip" "https://github.com/electron/electron/releases/download/$E/electron-$E-linux-$a.zip"
  # la app: /opt/<App>/ con el ejecutable renombrado y la página adentro (como en Windows y Mac)
  o="$d/raiz/opt/$N"; mkdir -p "$o"; unzip -q "$d/e.zip" -d "$o"
  mv "$o/electron" "$o/$APP"; rm -f "$o/resources/default_app.asar" "$o/LICENSE" "$o/version"
  (cd "$o/locales" && ls | grep -v -E '^(es|es-419|en-US|en-GB|pt-BR|pt-PT)\.pak$' | xargs -r rm -f)
  cp -r "$F/app" "$o/resources/app"
  # arranque: si el ayudante del aislamiento no quedó con permisos (portátil, sin instalar) y el sistema no deja usar
  # espacios de usuario, abre sin él en vez de cerrarse con un error que la persona no entiende
  cat > "$o/$APP.sh" <<SH
#!/bin/sh
D=\$(dirname "\$(readlink -f "\$0")")
if [ ! -u "\$D/chrome-sandbox" ] && ! unshare -Ur true 2>/dev/null; then exec "\$D/$APP" --no-sandbox "\$@"; fi
exec "\$D/$APP" "\$@"
SH
  chmod 755 "$o/$APP.sh"
  # menú de aplicaciones e ícono
  mkdir -p "$d/raiz/usr/share/applications" "$d/raiz/usr/share/icons/hicolor/512x512/apps" "$d/raiz/usr/bin"
  cp "$F/app/icono.png" "$d/raiz/usr/share/icons/hicolor/512x512/apps/unitytech-$APP.png"
  cat > "$d/raiz/usr/share/applications/unitytech-$APP.desktop" <<DT
[Desktop Entry]
Type=Application
Name=$N
Comment=$DESC
Exec=/opt/$N/$APP.sh %U
Icon=unitytech-$APP
Terminal=false
Categories=Office;Network;
StartupWMClass=$N
DT
  ln -s "/opt/$N/$APP.sh" "$d/raiz/usr/bin/$APP"

  # .deb
  mkdir -p "$d/raiz/DEBIAN"
  kb=$(du -sk "$d/raiz" | cut -f1)
  cat > "$d/raiz/DEBIAN/control" <<CT
Package: $APP
Version: $V
Architecture: $deb
Maintainer: Unity Tech <soporte@unitytech.uy>
Homepage: https://unitytech.uy/$APP/
Section: misc
Priority: optional
Installed-Size: $kb
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libasound2 | libasound2t64, libgbm1, libdrm2, libxkbcommon0, libxss1, libxtst6, libuuid1, libsecret-1-0, libatspi2.0-0 | libatspi2.0-0t64, xdg-utils
Recommends: libnotify4
Description: $DESC
 Abre $N en su propia ventana, siempre con la última versión.
CT
  cat > "$d/raiz/DEBIAN/postinst" <<'PI'
#!/bin/sh
set -e
# el ayudante del aislamiento de Chromium tiene que ser del administrador y con el bit setuid
PI
  echo "chown root:root /opt/$N/chrome-sandbox && chmod 4755 /opt/$N/chrome-sandbox" >> "$d/raiz/DEBIAN/postinst"
  echo 'command -v update-desktop-database >/dev/null && update-desktop-database -q /usr/share/applications || true' >> "$d/raiz/DEBIAN/postinst"
  echo 'command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -q -t /usr/share/icons/hicolor || true' >> "$d/raiz/DEBIAN/postinst"
  chmod 755 "$d/raiz/DEBIAN/postinst"
  rm -f "$S/$N-Linux$sfx.deb"
  dpkg-deb --root-owner-group -Zxz --build "$d/raiz" "$S/$N-Linux$sfx.deb" >/dev/null

  # .tar.gz portátil: la carpeta de la app sola
  rm -f "$S/$N-Linux$sfx.tar.gz"
  tar -C "$d/raiz/opt" --owner=0 --group=0 -czf "$S/$N-Linux$sfx.tar.gz" "$N"

  echo "== Revisar $N-Linux$sfx"
  dpkg-deb -I "$S/$N-Linux$sfx.deb" | grep -E 'Package|Version|Architecture'
  dpkg-deb -c "$S/$N-Linux$sfx.deb" > "$d/lista.txt"
  grep -q "opt/$N/resources/app/main.js" "$d/lista.txt" || { echo "::error::El .deb no trae la app"; exit 1; }
  file "$o/$APP" | grep -q "$( [ $a = x64 ] && echo x86-64 || echo aarch64)" || { echo "::error::Arquitectura equivocada"; exit 1; }
  ls -la "$S/$N-Linux$sfx.deb" "$S/$N-Linux$sfx.tar.gz"
done

if [ "${PROBAR:-}" = 1 ] && [ "$(uname -m)" = x86_64 ]; then
  echo "== Probar: instalar, abrir 20 s, desinstalar"
  export DEBIAN_FRONTEND=noninteractive
  SUDO=$([ "$(id -u)" = 0 ] || echo sudo)
  $SUDO apt-get install -y -qq "$S/$N-Linux.deb" >/dev/null
  [ -u "/opt/$N/chrome-sandbox" ] || { echo "::error::chrome-sandbox sin setuid"; exit 1; }
  [ -f "/usr/share/applications/unitytech-$APP.desktop" ] || { echo "::error::No quedó en el menú"; exit 1; }
  command -v "$APP" >/dev/null || { echo "::error::No quedó el comando $APP"; exit 1; }
  # como root Chromium no arranca con aislamiento: la prueba abre como un usuario común si hay uno, y si no sin aislamiento
  U=$(id -un); X=""; [ "$U" = root ] && X="--no-sandbox"
  xvfb-run -a -s "-screen 0 1280x820x24" sh -c "$APP $X >/tmp/$APP-linux.log 2>&1 & sleep 20; \
    (command -v import >/dev/null && import -window root /tmp/captura-$APP-linux.png) || (command -v xwd >/dev/null && xwd -root -silent > /tmp/c.xwd && convert /tmp/c.xwd /tmp/captura-$APP-linux.png) || true; \
    pgrep -x '$APP' >/dev/null && echo '$N abrió y sigue abierto' || { echo '::error::$N no quedó abierto'; cat /tmp/$APP-linux.log; exit 1; }; pkill -x '$APP' || true"
  if [ -f "/tmp/captura-$APP-linux.png" ] && command -v convert >/dev/null; then
    convert "/tmp/captura-$APP-linux.png" -resize 960x "$S/captura-$APP-linux.jpg"
    echo "CAPTURA-INICIO $APP-linux"; base64 -w0 "$S/captura-$APP-linux.jpg" | fold -w 4000 | sed 's/^/CAPTURA /'; echo; echo CAPTURA-FIN
  fi
  $SUDO apt-get remove -y -qq "$APP" >/dev/null
  [ ! -e "/opt/$N/$APP" ] || { echo "::error::Quedó instalado después de desinstalar"; exit 1; }
  echo "Se instaló, abrió y desinstaló bien"
fi
rm -rf "$T"
