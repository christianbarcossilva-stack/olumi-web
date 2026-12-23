#!/usr/bin/env python3
"""Taller de afuera · en qué se van los triángulos de un modelo: python cuenta.py <modelo> [detalle]. Agrupa por la línea del guion que los hizo."""
import sys, traceback, importlib
from pathlib import Path
AQUI = Path(__file__).resolve().parent; sys.path.insert(0, str(AQUI))
from banco import Banco; from acabados import MODELOS
for f in sorted((AQUI / 'piezas').glob('*.py')):
    if f.stem != '__init__': importlib.import_module('piezas.' + f.stem)
C = {}
class B(Banco):
    def pon(s, v, nr, uv, f, zona):
        t = [q for q in traceback.extract_stack() if '/piezas/' in q.filename]; k = (t[-1].name, t[-1].lineno, (t[-1].line or '')[:0]) if t else ('?', 0, ''); C.setdefault(k, [0, set()]); C[k][0] += sum(len(q) - 2 for q in f); C[k][1].add(zona); return super().pon(v, nr, uv, f, zona)
q = int(sys.argv[2]) if len(sys.argv) > 2 else 0; m = B(q); MODELOS[sys.argv[1]]['f'](m); tot = sum(sum(len(t) - 2 for t in p[3]) for p in m.partes); print('total', tot, '(lo espejado cuenta una vez abajo)')
for (n, l, _), (c, z) in sorted(C.items(), key=lambda x: -x[1][0])[:45]: print(f'{c:6d}  {n}:{l}  {" ".join(sorted(z))}')
