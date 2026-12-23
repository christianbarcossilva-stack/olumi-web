#!/usr/bin/env python3
"""Taller de muebles · arma los archivos que baja el motor. Uso, con el Python que tiene bpy:
    python hacer.py silla-operativa escritorio      (esos)          python hacer.py todo      (todos)          python hacer.py --lista
Deja un .bin por mueble en motor/beta/3d/ y actualiza motor/beta/muebles-datos.js (medidas, zonas y categorías). Lo que no cambió queda igual."""
import sys, json, re, time, importlib
from pathlib import Path
AQUI = Path(__file__).resolve().parent; sys.path.insert(0, str(AQUI)); RAIZ = AQUI.parents[2]; SAL = RAIZ / 'motor/beta/3d'; DAT = RAIZ / 'motor/beta/muebles-datos.js'
import exportar; from math import cos, sin; from catalogo import MUEBLES, DE_SIEMPRE, JUEGOS
for f in sorted((AQUI / 'modelos').glob('*.py')): importlib.import_module('modelos.' + f.stem)
CAB = '// Muebles realistas · datos de cada modelo (lo escribe servidor/taller3d/muebles/hacer.py; no se edita a mano).\n// b: medida [ancho, alto, fondo] en metros · z: zonas y su acabado de fábrica · e: franja que se estira · t: triángulos por detalle · h: huella del archivo\nexport const DATOS = {\n'
def leer(): t = DAT.read_text() if DAT.exists() else ''; return {k: json.loads(v) for k, v in re.findall(r"^  '([\w-]+)': (\{.*\}),?$", t, re.M)}
def escribir(D): tx = sum((f.stat().st_size + f.stat().st_mtime_ns // 10 ** 9) for f in SAL.glob('*.webp')) % 100000; DAT.write_text(CAB + '\n'.join(f"  '{k}': {json.dumps(D[k], ensure_ascii=False, separators=(',', ':'))}," for k in [*MUEBLES, *JUEGOS] if k in D) + f'\n  _tex: {tx} }};\n')
def juegos(D):   # la caja que ocupa cada juego y dónde quedan el teclado, el mouse y la pantalla (para que la gente teclee)
    for id, (n, L) in JUEGOS.items():
        c = [1e9, 0, 1e9, -1e9, 0, -1e9]; en = {}
        for m, x, y, z, *r in L:
            b, g = D[m]['b'], r[0] if r else 0; en.setdefault(m.split('-')[0], [x, y, z])
            for i in (-.5, .5):
                for k in (-.5, .5): dx, dz = b[0] * i * cos(g) + b[2] * k * sin(g), -b[0] * i * sin(g) + b[2] * k * cos(g); c = [min(c[0], x + dx), 0, min(c[2], z + dz), max(c[3], x + dx), max(c[4], y + b[1]), max(c[5], z + dz)]
        pt = lambda k, dy, dz=0: k in en and [round(en[k][0], 3), round(en[k][1] + dy, 3), round(en[k][2] + dz, 3)]
        D[id] = {'n': n, 'g': 'Tecnología', 'p': 'computadora puesto escritorio equipado juego', 'b': [round(c[3] - c[0], 3), round(c[4], 3), round(c[5] - c[2], 3)], 'z': {'pantalla': 'pantalla'}, 'ap': 'mesa', 'partes': L, 'u': {k: v for k, v in dict(teclado=pt('teclado', .02) or pt('notebook', .014, .03), mouse=pt('mouse', .03), pantalla=pt('monitor', .3) or pt('notebook', .13, -.11)).items() if v}}
def main(a):
    if '--lista' in a:
        for k, q in MUEBLES.items(): print(f"{k:26s} {q['g']:26s} {q['n']}")
        return
    D = leer(); cuales = list(MUEBLES) if 'todo' in a else a; SAL.mkdir(exist_ok=True)
    for k in cuales:
        q = MUEBLES[k]; t = time.time(); mal = exportar.revisar(q['f']); z, d = exportar.armar(q['f'], q); q['z'] = {**q['z'], **{x: DE_SIEMPRE[x] for x in d['zonas'] if x in DE_SIEMPRE and x not in q['z']}}; (SAL / (k + '.bin')).write_bytes(z); faltan = [x for x in d['zonas'] if x not in q['z']]
        D[k] = {'n': q['n'], 'g': q['g'], **({'p': q['p']} if q['p'] else {}), 'b': d['b'], 'z': {x: v for x, v in q['z'].items() if x in d['zonas'] or '=' + x in q['z'].values()}, **({'e': q['e']} if q['e'] else {}), 't': d['t'], 'h': d['h'], **{x: q[x] for x in q if x in ('ap', 'u', 'bajo', 'mesa', 'contra', 'zi', 'chata', 'cerca')}, **({'ap': q['apoyo']} if q['apoyo'] != 'piso' else {})}
        print(f"{k:24s} {d['b']} centro {d['c']} tris {d['t']} {len(z) / 1024:5.1f} KB {time.time() - t:4.1f}s" + (f'  CARAS AL REVÉS {mal}' if mal else '') + (f'  SIN ACABADO {faltan}' if faltan else ''))
    juegos(D); escribir(D); print(f"{len(D)} muebles · {sum(f.stat().st_size for f in SAL.iterdir()) / 1048576:.2f} MB en total")
main(sys.argv[1:])
