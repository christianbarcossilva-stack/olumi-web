#!/bin/bash
# Carga una plantilla de Girvo en una empresa, siempre APAGADA y en prueba. No la repite si ya hay un flujo con ese nombre.
#   bash plantilla.sh <id de la empresa> <plantilla> [ajuste=valor …]      p. ej.: bash plantilla.sh d5eb… prospectos-correo usuario=ventas@unitytech.uy
# Los ajustes se ponen en los pasos que los tengan. Las claves no van acá: se cargan en Girvo → Conexiones.
set -euo pipefail
G=${UT_RAIZ:-/srv/unitytech}/girvo/codigo/girvo/plantillas; O=${1:?falta la empresa}; F=${2:?falta la plantilla}; shift 2
[[ $O =~ ^[0-9a-f-]{36}$ && $F =~ ^[a-z-]+$ && -f "$G/$F.json" ]] || { echo "Empresa o plantilla mal escrita"; exit 1; }
python3 - "$G/$F.json" "$O" "$F" "$@" <<'PY' | docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt -1
import json, sys
ruta, org, plantilla, *aj = sys.argv[1:]
d = json.load(open(ruta, encoding='utf8')); d['plantilla'] = plantilla; aj = dict(x.split('=', 1) for x in aj)
for n in d['nodos']:
    for k, v in aj.items():
        if k in n.get('ajustes', {}): n['ajustes'][k] = v
q = lambda s: "'" + s.replace("'", "''") + "'"; J, N = q(json.dumps(d, ensure_ascii=False)) + '::jsonb', q(d['nombre'])
print(f"do $x$ declare e text := auto_validar({J}); begin if not exists (select 1 from orgs where id = '{org}') then raise exception 'esa empresa no existe'; end if; if e is not null then raise exception '%', e; end if; end $x$;")
print(f"with f as (insert into auto_flujos (org_id, receta, nombre, prendido, modo, version, definicion) select '{org}', 'dibujo', {N}, false, 'sombra', 1, {J} where not exists (select 1 from auto_flujos where org_id = '{org}' and nombre = {N}) returning id) insert into auto_versiones (flujo_id, numero, definicion, nota, autor) select id, 1, {J}, 'Desde la plantilla', 'servidor' from f;")
print(f"select nombre || ': ' || case when prendido then 'prendido' else 'apagado' end || ', ' || case modo when 'real' then 'en marcha' else 'en prueba' end from auto_flujos where org_id = '{org}' and nombre = {N};")
PY
