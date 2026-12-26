#!/bin/bash
# Aplica un archivo de cambios (el mismo que se suelta sobre la maqueta: quita, pon, set, era) a una maqueta guardada de Ondi, sin que nadie tenga que abrirla.
#   maqueta.sh <sitio> <archivo.json[.gz]>            solo dice qué haría
#   maqueta.sh <sitio> <archivo.json[.gz]> aplicar    guarda antes una copia en ondi/respaldos y lo aplica en un paso; si alguien guardó en el medio, no toca nada
#   maqueta.sh <sitio> volver <copia.json>            vuelve a dejar la maqueta como estaba en esa copia
# Las reglas son las de traerCambios (motor/maqueta.js): lo que alguien ya cambió a mano se respeta, y si las piezas que toca no están, es de otro lugar.
set -euo pipefail
B=${UT_BASE:-/srv/unitytech/base}; COPIAS=${UT_COPIAS:-/srv/unitytech/ondi/respaldos/maquetas}
[ $# -ge 2 ] || { sed -n 2,6p "$0" | sed 's/^# \{0,1\}//'; exit 1; }
if [ -z "${UT_PSQL:-}" ]; then set -a; . "$B/config/.env"; set +a; export PGPASSWORD="$POSTGRES_PASSWORD"; UT_PSQL="docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres"; fi
export UT_PSQL COPIAS; mkdir -p "$COPIAS"; chmod 700 "$COPIAS"
exec python3 - "$@" <<'P'
import sys, os, re, json, gzip, shlex, subprocess, datetime
site, arch, modo = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else '')
if not re.fullmatch(r'[\w:-]{1,64}', site): sys.exit('Ese sitio no es válido')
def sql(q):
    r = subprocess.run(shlex.split(os.environ['UT_PSQL']) + ['-qAtX', '-v', 'ON_ERROR_STOP=1'], input=q, capture_output=True, text=True)
    if r.returncode: sys.exit('La base contestó: ' + r.stderr[:400])
    return r.stdout.strip()
filas = sql(f"select json_build_object('org', org_id, 'sello', updated_at::text, 'data', data) from public.ondi_maquetas where site_id = '{site}';").splitlines()
if len(filas) != 1: sys.exit(f'Hay {len(filas)} maquetas con ese sitio: no toco nada')
F = json.loads(filas[0]); data = F['data']
def copia():
    f = os.path.join(os.environ['COPIAS'], f"{site}-{datetime.datetime.now():%Y%m%d-%H%M%S-%f}.json")
    with open(os.open(f, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as h: json.dump(F, h, ensure_ascii=False)
    return f
def guardar(nueva):
    t = json.dumps(nueva, ensure_ascii=False); m = '$ut' + os.urandom(6).hex() + '$'
    n = sql(f"with c as (update public.ondi_maquetas set data = {m}{t}{m}::jsonb where site_id = '{site}' and org_id = '{F['org']}' and updated_at = '{F['sello']}'::timestamptz returning updated_at) select updated_at::text from c;")
    if not n: sys.exit('Alguien guardó esta maqueta recién: no toqué nada. Probá de nuevo')
    if json.loads(sql(f"select data from public.ondi_maquetas where site_id = '{site}';")) != nueva: sys.exit('OJO: lo guardado no es igual a lo que se mandó. Volvé con la copia')
    return n
if arch == 'volver':
    v = json.load(open(modo)); f = copia(); print('Vuelta atrás guardada:', guardar(v['data']), '· lo de recién quedó en', f); sys.exit()
j = json.load(gzip.open(arch, 'rt', encoding='utf8') if arch.endswith('.gz') else open(arch, encoding='utf8'))
esc = data.get('escena') or {}; P = esc.get('piezas')
if not isinstance(P, list): sys.exit('Esa maqueta no es del motor nuevo')
T = {p['id']: p for p in P}; quita, pon, sets, era = j.get('quita') or [], j.get('pon') or [], j.get('set') or {}, j.get('era') or {}
if (sum(i in T for i in sets) < len(sets) / 2) if sets else not any(i in T for i in quita): sys.exit('Esos cambios son de otro lugar: acá no están las piezas que tocan')
def limpia(x):   # lo que el motor anota mientras trabaja (_algo) y los huecos que pone solo no cuentan
    if isinstance(x, dict): return {k: limpia(v) for k, v in x.items() if not k.startswith('_')}
    return [limpia(v) for v in x if not (isinstance(v, dict) and v.get('_p'))] if isinstance(x, list) else x
igual = lambda a, b: limpia(a) == limpia(b)
sale = set(quita) | {q['id'] for q in pon}; nuevas = [q['id'] for q in pon if not igual(T.get(q['id']), q)]; ajust, tuyos, N = [], [], []
for p in P:
    if p['id'] in sale: continue
    s = sets.get(p['id'])
    if s:
        e, p, c = era.get(p['id']) or {}, dict(p), 0
        for k, v in s.items():
            if igual(p.get(k), v): continue
            if k in e and not igual(p.get(k), e[k]): tuyos.append(f"{p['id']}.{k}"); continue
            p.pop(k, None) if v is None else p.__setitem__(k, v); c = 1
        if c: ajust.append(p['id'])
    N.append(p)
N += pon; fuera = [i for i in quita if i in T and i not in {q["id"] for q in pon}]
print(f"{esc.get('nombre') or site} · guardada {F['sello']} · {len(P)} piezas → {len(N)}\n  nuevas o rehechas: {len(nuevas)} · ajustadas: {len(ajust)} · sacadas: {len(fuera)} · respetadas porque alguien las cambió: {', '.join(tuyos) or 'ninguna'}")
if not (nuevas or ajust or fuera): print('Ya estaban puestos.'); sys.exit()
if modo != 'aplicar': print('No toqué nada. Para aplicarlo: agregá «aplicar»'); sys.exit()
f = copia(); print('Copia de antes:', f); print('Aplicado:', guardar({**data, 'escena': {**esc, 'piezas': N}}))
P
