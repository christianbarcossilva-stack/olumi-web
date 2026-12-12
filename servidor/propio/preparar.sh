#!/bin/bash
# Servidor propio de Unity Tech · deja la base lista y publica las webs y las apps, cada producto en su carpeta.
# Vale para este servidor y para cualquier otro (Debian 12/13 o Ubuntu 22.04/24.04). Se puede correr las veces que haga falta.
#   curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/preparar.sh | bash
# No lleva ni pide contraseñas ni claves. No toca lo que el servidor ya traía (por ejemplo, un panel de juegos).
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Hay que correrlo como root."; exit 1; }
RAIZ=${UT_RAIZ:-/srv/unitytech}; REPO=christianbarcossilva-stack/olumi-web; PRUEBA=${UT_PRUEBA:-}
export DEBIAN_FRONTEND=noninteractive
paso() { printf '\n== %s\n' "$*"; }

paso "1 de 6 · Herramientas y hora de Uruguay"
if [ -z "$PRUEBA" ]; then
  apt-get update -qq
  apt-get install -y -qq curl ca-certificates rsync jq fail2ban ufw python3-systemd dnsutils >/dev/null
  command -v nginx >/dev/null || apt-get install -y -qq nginx >/dev/null
  command -v docker >/dev/null || echo "   Aviso: este servidor no tiene Docker; hace falta para n8n, Girvo y la base (se instala cuando toque)."
  timedatectl set-timezone America/Montevideo
fi
echo "   listo · $(date '+%d/%m/%Y %H:%M')"

paso "2 de 6 · Una carpeta por producto"
declare -A QUE=(
  [web]="La web pública: la portada de Unity Tech, la web de cada producto, ventas y legales."
  [olumi]="Olumi: la app de clientes y su versión de prueba."
  [ondi]="Ondi: la app de clientes, su versión de prueba, el integrador y Ondi Scanner."
  [kliva]="Kliva: la web, la demostración y la cuenta de licencias."
  [motor]="El motor 3D que comparten Olumi, Ondi y Kliva (oficial y de prueba)."
  [girvo]="Girvo: las automatizaciones propias (el reemplazo de n8n)."
  [n8n]="n8n y el WhatsApp de los asistentes, hasta que Girvo los reemplace."
  [juego]="El juego nuevo."
  [base]="La base de datos propia: cuentas, datos y archivos de las apps."
)
for a in web olumi ondi kliva motor girvo n8n juego base; do
  mkdir -p "$RAIZ/$a"/{datos,config,respaldos}; chmod 700 "$RAIZ/$a/config" "$RAIZ/$a/respaldos"
  [ -f "$RAIZ/$a/LEEME.md" ] || cat > "$RAIZ/$a/LEEME.md" <<L
# $a

${QUE[$a]}

- \`sitio/\`      lo que se publica (lo trae solo \`ut publicar\` desde el repositorio). \`sitio.anterior/\` es la versión de antes.
- \`datos/\`      lo que este producto guarda en este servidor.
- \`config/\`     sus claves y ajustes. Solo root. Nunca van al repositorio ni a un chat.
- \`respaldos/\`  sus respaldos (los últimos 14). Si necesita un respaldo especial, lo hace \`respaldar.sh\`.
- \`compose.yml\` sus servicios (si los tiene), siempre escuchando en 127.0.0.1.

Todo lo de este producto está acá adentro: para llevarlo a otro servidor se copia esta carpeta.
L
done
mkdir -p "$RAIZ/comun"/{bin,nginx,config,tmp} "$RAIZ/web/descargas"; chmod 700 "$RAIZ/comun/config"
echo "   $RAIZ: $(ls "$RAIZ" | tr '\n' ' ')"

paso "3 de 6 · Bajar la última versión"
T=$(mktemp -d -p "$RAIZ/comun/tmp" prep-XXXXXX); trap 'rm -rf "$T"' EXIT
LLAVE="$RAIZ/comun/config/github.token"; A=(); [ -s "$LLAVE" ] && A=(-H "Authorization: Bearer $(cat "$LLAVE")")
if [ -n "${UT_TARBALL:-}" ]; then cp "$UT_TARBALL" "$T/r.tgz"; V=${UT_VERSION:-}
else
  V=$(curl -fsSL "https://api.github.com/repos/$REPO/commits/main" -H "Accept: application/vnd.github.sha" "${A[@]}" || true)
  if [ -s "$LLAVE" ]; then curl -fsSL "${A[@]}" -H "Accept: application/vnd.github+json" "https://api.github.com/repos/$REPO/tarball/main" -o "$T/r.tgz"
  else curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" -o "$T/r.tgz"; fi
fi
mkdir "$T/p"; tar xzf "$T/r.tgz" -C "$T/p" --strip-components=3 --wildcards '*/servidor/propio/*'
for f in ut ut-publicar ut-nginx ut-revisar ut-salud ut-respaldo-fuera ut-vigia; do install -m 755 "$T/p/$f" "$RAIZ/comun/bin/$f"; done
sed "s#/srv/unitytech#$RAIZ#g" "$T/p/sitio.inc" > "$RAIZ/comun/nginx/sitio.inc"; mkdir -p "$RAIZ/comun/nginx/rutas" "$RAIZ/comun/acme"
install -m 644 "$T/p/LEEME.md" "$RAIZ/LEEME.md"
echo "   herramientas en $RAIZ/comun/bin · versión ${V:0:7}"

paso "4 de 6 · Publicar las webs y las apps, cada una en su carpeta"
UT_RAIZ="$RAIZ" UT_TARBALL="$T/r.tgz" UT_VERSION="$V" "$RAIZ/comun/bin/ut-publicar" forzar | sed 's/^/   /'

if [ -z "$PRUEBA" ]; then
  paso "5 de 6 · Puerta de entrada (nginx) y tareas automáticas"
  "$RAIZ/comun/bin/ut-nginx" | sed 's/^/   /' || true
  ln -sfn "$RAIZ/comun/bin/ut" /usr/local/bin/ut
  cat > /etc/systemd/system/ut-publicar.service <<U
[Unit]
Description=Unity Tech: trae la última versión de las webs y las apps
[Service]
Type=oneshot
ExecStart=$RAIZ/comun/bin/ut-publicar
U
  cat > /etc/systemd/system/ut-publicar.timer <<'U'
[Unit]
Description=Unity Tech: revisa cada 10 minutos si hay versión nueva
[Timer]
OnBootSec=2min
OnUnitActiveSec=10min
[Install]
WantedBy=timers.target
U
  cat > /etc/systemd/system/ut-respaldo.service <<U
[Unit]
Description=Unity Tech: respaldo de cada producto
[Service]
Type=oneshot
ExecStart=$RAIZ/comun/bin/ut respaldar
U
  cat > /etc/systemd/system/ut-respaldo.timer <<'U'
[Unit]
Description=Unity Tech: respaldo de cada producto, todas las noches
[Timer]
OnCalendar=*-*-* 03:40:00
Persistent=true
[Install]
WantedBy=timers.target
U
  systemctl daemon-reload; systemctl enable --now ut-publicar.timer ut-respaldo.timer >/dev/null 2>&1
  echo "   publicación: cada 10 minutos · respaldo: todas las noches a las 3:40"

  paso "6 de 6 · Seguridad básica"
  cat > /etc/fail2ban/jail.d/unitytech.conf <<'J'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
J
  systemctl enable fail2ban >/dev/null 2>&1; systemctl restart fail2ban && echo "   bloqueo de 1 hora al que erra 5 contraseñas: activo"
  SSHP=$(sshd -T 2>/dev/null | awk '/^port /{print $2}' | head -1); SSHP=${SSHP:-22}
  for p in "$SSHP" 80 443; do ufw allow "$p/tcp" >/dev/null; done
  [ -e "$RAIZ/comun/nginx/sin-previa" ] || ufw allow 8088/tcp >/dev/null   # la vista previa por IP, solo mientras exista
  # lo que el servidor ya tenía abierto hacia afuera por otros programas (por ejemplo el panel de juegos) se respeta
  ss -tlnH | awk '$4 !~ /^(127\.|\[::1\])/ {n=split($4,a,":"); print a[n]}' | sort -un | while read -r p; do
    case "$p" in "$SSHP"|80|443|8088|25|53|5355) ;; *) ufw allow "$p/tcp" >/dev/null; echo "   se deja abierto el puerto $p (ya estaba en uso)";; esac; done
  "$RAIZ/comun/bin/ut-salud" | sed 's/^/ /'
  "$RAIZ/comun/bin/ut-vigia" instalar | sed 's/^/   /'
  ufw --force enable >/dev/null && echo "   cortafuegos: activo ($(ufw status | awk '/ALLOW/{print $1}' | sort -u | tr '\n' ' '))"

  paso "Prueba"
  for u in / /olumi/ /olumi/app/ /ondi/ /ondi/app/ /ondi/beta/ /kliva/ /motor/beta/ /ventas/; do
    printf '   %-14s %s\n' "$u" "$(curl -sk -o /dev/null -w '%{http_code}' --resolve unitytech.uy:443:127.0.0.1 --resolve unitytech.uy:80:127.0.0.1 "$([ -s /etc/letsencrypt/live/unitytech.uy/fullchain.pem ] && echo https || echo http)://unitytech.uy$u")"; done
  echo; "$RAIZ/comun/bin/ut" estado
fi
echo; echo "Listo. El mapa de todo está en $RAIZ/LEEME.md"
