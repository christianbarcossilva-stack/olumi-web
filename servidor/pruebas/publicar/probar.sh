#!/bin/bash
# Prueba ut-publicar y ut (control, quieto, soltar, volver) en una carpeta aparte, con un repositorio y un GitHub de mentira. No toca ningún servidor.
set -euo pipefail; A="$(cd "$(dirname "$0")/../../propio" && pwd)"; W=$(mktemp -d); trap 'kill $P 2>/dev/null; rm -rf "$W"' EXIT
mkdir -p "$W/s/comun/bin" "$W/api/actions/workflows/control.yml" "$W/api/commits"; cp "$A/ut" "$A/ut-publicar" "$W/s/comun/bin/"; export UT_RAIZ="$W/s"
git init -q -b main "$W/r"; cd "$W/r"; git config user.email a@a; git config user.name a; git config uploadpack.allowAnySHA1InWant true
sube() { for a in olumi ondi kliva motor girvo; do mkdir -p $a; echo "$1" > $a/index.html; done; mkdir -p servidor; echo no > servidor/x; echo "$1" > index.html; git add -A; git commit -qm "$1"; git rev-parse HEAD > "$W/api/commits/main"; }
paso() { echo "{\"workflow_runs\":[{\"head_sha\":\"$1\",\"created_at\":\"$2\"}]}" > "$W/api/actions/workflows/control.yml/runs"; }
(cd "$W/api" && exec python3 -m http.server 8977 --bind 127.0.0.1 >/dev/null 2>&1) & P=$!; sleep 1
export UT_API=http://127.0.0.1:8977 UT_GIT="file://$W/r"; ut() { "$W/s/comun/bin/ut" "$@"; }; pub() { "$W/s/comun/bin/ut-publicar" "$@"; }
mal=0; es() { local v; v=$(cat "$W/s/$2/sitio/index.html" 2>/dev/null || echo nada); [ "$v" = "$3" ] && echo "✓ $1" || { echo "✗ $1: $2 dice «$v», se esperaba «$3»"; mal=1; }; }
echo '{"workflow_runs":[]}' > "$W/api/actions/workflows/control.yml/runs"
sube uno; ut control prender; pub; es "sin ningún control aprobado no publica nada" olumi nada
paso "$(git rev-parse HEAD)" 2026-01-01T10:00:00Z; pub; es "publica el que pasó" olumi uno; es "y la web" web uno
[ ! -e "$W/s/web/sitio/servidor" ] && echo "✓ servidor/ no se publica" || { echo "✗ se publicó servidor/"; mal=1; }
sube roto; pub; es "el que no pasó no llega a los clientes" olumi uno
sube tres; paso "$(git rev-parse HEAD)" 2026-01-01T10:20:00Z; pub; es "el siguiente que pasó, sí" olumi tres
ut volver olumi; es "volver trae la de antes" olumi uno
sube cuatro; paso "$(git rev-parse HEAD)" 2026-01-01T10:30:00Z; pub; es "olumi queda quieto" olumi uno; es "los demás siguen" ondi cuatro
ut soltar olumi; pub forzar; es "al soltarlo vuelve a lo último" olumi cuatro
sube cinco; pub forzar; es "a mano sale aunque no haya pasado el control" olumi cinco; pub; es "y no se deshace solo" olumi cinco
ut control apagar; [ ! -d "$W/s/comun/repo.git" ] && echo "✓ se apaga"; echo; [ $mal = 0 ] && echo "TODO BIEN" || { echo "HAY FALLAS"; exit 1; }
