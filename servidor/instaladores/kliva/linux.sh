#!/bin/bash
# Arma Kliva para Linux: kliva-linux-x64.tar.gz o kliva-linux-arm64.tar.gz (servidores, mini PC, Raspberry Pi de 64 bits).
# Adentro: Node 22 oficial, Kliva, instalar.sh (lo deja como servicio de systemd) y desinstalar.sh.
# Uso: bash servidor/instaladores/kliva/linux.sh x64|arm64   (deja el .tar.gz en servidor/instaladores/salida/)
set -euo pipefail
ARQ=${1:?x64 o arm64}
H=$(cd "$(dirname "$0")" && pwd); INST=$(cd "$H/.." && pwd); SAL=$INST/salida; mkdir -p "$SAL"
VER=$(python3 -c "import json;print(json.load(open('$H/app/package.json'))['version'])")
T=$(mktemp -d); D=$T/kliva; mkdir -p "$D"
if [ -n "${KLIVA_NODE:-}" ]; then   # para probar el armado sin bajar Node (usa uno que ya está en la máquina)
  cp "$KLIVA_NODE" "$D/node"; echo "== Kliva $VER para Linux $ARQ con $("$KLIVA_NODE" --version) (local)"; : > "$D/LICENCIA-node.txt"
else
  BASE=https://nodejs.org/dist/latest-v22.x
  LINEA=$(curl -fsSL $BASE/SHASUMS256.txt | grep -E " node-v[0-9.]+-linux-$ARQ\.tar\.xz$" | head -1)
  HASH=${LINEA%% *}; ARCH=${LINEA##* }
  echo "== Kliva $VER para Linux $ARQ con $ARCH"
  curl -fsSL -o "$T/node.txz" "$BASE/$ARCH"
  [ "$(sha256sum "$T/node.txz" | cut -d' ' -f1)" = "$HASH" ] || { echo "Node bajado no coincide con su SHA-256"; exit 1; }
  tar -xJf "$T/node.txz" -C "$T"
  cp "$T"/node-v*/bin/node "$D/node"; cp "$T"/node-v*/LICENSE "$D/LICENCIA-node.txt"
fi
cp -R "$H/app" "$D/app"
cp "$H/linux/instalar.sh" "$H/linux/desinstalar.sh" "$H/linux/recuperar.sh" "$H/linux/kliva.service" "$D/"; cp "$H/linux/LEEME.txt" "$D/LEEME.txt"
chmod 755 "$D/node" "$D/instalar.sh" "$D/desinstalar.sh" "$D/recuperar.sh"
tar -C "$T" --owner=0 --group=0 -czf "$SAL/kliva-linux-$ARQ.tar.gz" kliva
ls -la "$SAL/kliva-linux-$ARQ.tar.gz"
