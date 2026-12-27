#!/usr/bin/env python3
"""Sube solo los ?v= de los archivos de Ondi beta que cambiaron respecto de origin/main (los que pide index.html y los que se importan entre ellos), y pone al día
el número de los módulos del motor que Ondi usa (íconos). Se corre antes de subir:  python3 servidor/ondi_version.py   (--ver: solo muestra)"""
import hashlib, re, subprocess, sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[1]; B = RAIZ / 'ondi/beta'; M = RAIZ / 'motor/beta'
def base(p):
    r = subprocess.run(['git', 'show', f'origin/main:{p}'], cwd=RAIZ, capture_output=True); return r.stdout.decode() if r.returncode == 0 else None
arch = {f.name: f.read_text() for f in [*B.glob('*.js'), *B.glob('*.css'), B / 'index.html']}; viejo = {n: base(f'ondi/beta/{n}') for n in arch}; sin = lambda s: re.sub(r'(\.(?:js|css))\?v=\d+', r'\1?v=', s)   # el número de un dato (fotos.json) sí cuenta: si cambia, el archivo que lo pide tiene que bajar de nuevo
motor = {k: max(int(v) for v in re.findall(re.escape(k) + r'\?v=(\d+)', ''.join(f.read_text() for f in M.glob('*.js')) + (M / 'index.html').read_text()) or [1]) for k in ('iconos.js',)}
for n, s in arch.items(): arch[n] = re.sub(r'(motor/beta/)(iconos\.js)\?v=\d+', lambda m: f'{m[1]}{m[2]}?v={motor[m[2]]}', s)
# los datos de la demostración también se piden con número (el navegador los guarda 30 días): si cambió una escena o las fotos, sube el suyo
crudo = lambda p: subprocess.run(['git', 'show', f'origin/main:ondi/beta/{p}'], cwd=RAIZ, capture_output=True).stdout
for datos, en, q in ((['escenas/sim-parque.json', 'escenas/sim-frigorifico.json', 'escenas/sim-barraca.json'], 'index.html', re.compile(r"('escenas/sim-' \+ id \+ '\.json\?v=)(\d+)")), (['escenas/fotos.json'], 'fotos.js', re.compile(r'(escenas/fotos\.json\?v=)(\d+)'))):
    if len(q.findall(arch[en])) != 1: sys.exit(f'{en}: esperaba un solo número para {datos[0]}')
    if any((B / d).read_bytes() != crudo(d) for d in datos): v = int(q.search(viejo[en] or arch[en])[2]) + 1; arch[en] = q.sub(lambda m: m[1] + str(v), arch[en]); print(f'  {datos[0]} → v={v}')
cambio = {n for n, s in arch.items() if n != 'index.html' and (viejo[n] is None or viejo[n] != s and (sin(viejo[n]) != sin(s) or 'motor/beta' in s and re.findall(r'iconos\.js\?v=\d+', viejo[n]) != re.findall(r'iconos\.js\?v=\d+', s)))}
usa = lambda s, n: re.search(r'(?<![\w/-])(?:\./)?' + re.escape(n) + r'\?v=\d+', s)
while True:
    mas = {n for n, s in arch.items() if n != 'index.html' and n not in cambio and any(usa(s, c) for c in cambio)}
    if not mas: break
    cambio |= mas
for n in sorted(cambio):
    q = re.compile(r'(?<![\w/-])((?:\./)?' + re.escape(n) + r'\?v=)(\d+)'); vs = [int(m[1]) for s in viejo.values() if s for m in q.findall(s)]; v = max(vs) + 1 if vs else 1; print(f'  {n} → v={v}')
    for k in arch: arch[k] = q.sub(lambda m: m[1] + str(v), arch[k])
# la versión de la beta (aldia.js compara la de la página abierta con la publicada): una huella de todo lo que lleva
META = re.compile(r'(<meta name="ondi-version" content=")[^"]*'); arch['index.html'] = META.sub(r'\1', arch['index.html'])
ver = 'ondi-beta-' + hashlib.sha256(''.join(n + arch[n] for n in sorted(arch)).encode()).hexdigest()[:10]; arch['index.html'] = META.sub(lambda m: m[1] + ver, arch['index.html'])
if '--ver' not in sys.argv:
    (B / 'version.json').write_text('{"cache": "%s"}\n' % ver)
    for n, s in arch.items(): (B / n).write_text(s) if (B / n).read_text() != s else None
print('sin cambios' if not cambio else f'{len(cambio)} archivos')
