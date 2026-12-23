#!/usr/bin/env python3
"""Sube solo el número de los relevamientos de Olumi beta si cambió algo en olumi/beta/relevar/ respecto de origin/main. Todos llevan el mismo: RV_V en index.html, la lista de
sw.js y lo que se importan entre ellos (sin eso, el navegador sigue usando 30 días lo que ya tenía). Se corre antes de subir:  python3 servidor/olumi_version.py
Si dice que subió, hay que volver a armar las demos: python3 servidor/olumi_demo.py"""
import re, subprocess
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[1]; B = RAIZ / 'olumi/beta'; R = [*sorted((B / 'relevar').glob('*.js')), *sorted((B / 'relevar').glob('*.css'))]
def base(p):
    r = subprocess.run(['git', 'show', f'origin/main:{p.relative_to(RAIZ).as_posix()}'], cwd=RAIZ, capture_output=True); return r.stdout.decode() if r.returncode == 0 else None
ENTRE = re.compile(r'(\./(?:%s)\?v=)\d+' % '|'.join(re.escape(f.name) for f in R)); CONST = re.compile(r'(\bRV_V=)(\d+)'); LISTA = re.compile(r"('relevar/' \+ f \+ '\?v=)(\d+)")
sin = lambda s: ENTRE.sub(r'\1', s); viejo = {f: base(f) for f in R}; I, W = B / 'index.html', B / 'sw.js'
if all(viejo[f] is not None and sin(viejo[f]) == sin(f.read_text(encoding='utf8')) for f in R): print('relevamientos: sin cambios')
else:
    v = int(CONST.search(base(I))[2]) + 1
    for f, q in [*((f, ENTRE) for f in R), (I, CONST), (W, LISTA)]:
        s = f.read_text(encoding='utf8'); s2, n = q.subn(lambda m: m[1] + str(v), s)
        if f in (I, W) and n != 1: raise SystemExit(f'{f.name}: esperaba un solo número y hay {n}')
        if s2 != s: f.write_text(s2, encoding='utf8')
    print(f'relevamientos → v={v}. Falta: python3 servidor/olumi_demo.py')
