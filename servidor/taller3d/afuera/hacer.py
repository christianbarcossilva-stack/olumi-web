#!/usr/bin/env python3
"""Taller de afuera · arma los archivos que baja el motor. Uso, con el Python que tiene bpy:  python hacer.py tractor semi   (esos)   ·   python hacer.py todo   ·   --lista
Deja un .bin por modelo en motor/beta/3d/ (el mismo formato de los muebles, con su propia unidad) y actualiza motor/beta/afuera-datos.js. Lo que no cambió queda igual."""
import sys, json, re, time, struct, zlib, hashlib, importlib, numpy as np
from pathlib import Path
AQUI = Path(__file__).resolve().parent; sys.path[:0] = [str(AQUI)]; RAIZ = AQUI.parents[2]; SAL = RAIZ / 'motor/beta/3d'; DAT = RAIZ / 'motor/beta/afuera-datos.js'
from banco import Banco; from taller import juntar; from acabados import MODELOS, ACAB, AO_FIJO; import exportar; from exportar import sombra, oct_, plano, orden
exportar.PASAN |= {z for z, a in ACAB.items() if a[4] == 'v'}   # los vidrios no hacen sombra de contacto
for f in sorted((AQUI / 'piezas').glob('*.py')):
    if f.stem != '__init__': importlib.import_module('piezas.' + f.stem)
CON_UV = {'goma', 'cargaV', 'cargaT', 'rotulo', 'rotuloP', 'chapaR', 'malla'}   # las demás zonas no llevan textura
CAB = '// Lo de afuera · datos de cada modelo (lo escribe servidor/taller3d/afuera/hacer.py; no se edita a mano).\n// ACAB: color, aspereza, metal, barniz, qué es y, en los vidrios, cuánto tapan · b: medida [largo, alto, ancho] · k: unidad del archivo (décimas de milímetro) · t: triángulos por detalle · h: huella · e: es un equipo (chico, limpio, con luz de estado) · s: solo se ve de cerca\n'
def leer(): t = DAT.read_text() if DAT.exists() else ''; return {k: json.loads(v) for k, v in re.findall(r"^  '([\w-]+)': (\{.*\}),?$", t, re.M)}
def escribir(D): lam = hashlib.md5(b''.join((SAL / f).read_bytes() for f in ('mugre.webp', 'rotulos.webp') if (SAL / f).exists())).hexdigest()[:6]; DAT.write_text(CAB + f"export const LAMINAS = '{lam}';\nexport const ACAB = " + json.dumps(ACAB, ensure_ascii=False, separators=(',', ':')) + ';\nexport const AFUERA = {\n' + '\n'.join(f"  '{k}': {json.dumps(D[k], ensure_ascii=False, separators=(',', ':'))}," for k in MODELOS if k in D) + '\n};\n')
def armar(q):
    lods, cuerpo, info, k = [], b'', [], None
    for d in range(3):
        m = Banco(d); q['f'](m); m.partes = [(v, n, u if z in CON_UV else np.zeros_like(u), f, z) for v, n, u, f, z in m.partes]; P, N, U, Z = juntar(m.partes); m_, c = orden(Z, len(P)); inv = np.empty(c, int); inv[m_[m_ >= 0]] = np.where(m_ >= 0)[0]; P, N, U = P[inv], N[inv], U[inv]; Z = {z: m_[t] for z, t in Z.items()}
        S = sombra(P, N, Z, q.get('apoyo', 'piso'), (32, 18, 10)[d], q.get('alcance', .9))
        for z, x in AO_FIJO.items():
            if z in Z: S[np.unique(Z[z])] = x
        E = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); NE = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
        if k is None: k = next(x for x in (1, 2, 5, 10, 20, 50) if np.abs(E).max() < 3.25 * x)
        assert len(P) < 65536 and np.abs(U).max() < 3.27, ('se pasa', np.abs(U).max()); O = oct_(NE); p, u = np.round(E * 1e4 / k).astype(int), np.round(U * 1e4).astype(int)
        cuerpo += b''.join([*(plano(p[:, i]) for i in range(3)), *(plano(O[:, i], 8) for i in range(2)), *(plano(u[:, i]) for i in range(2)), plano(np.round(S * 255), 8)]) + b''.join(plano(t.ravel()) for t in Z.values()); lods.append({'v': len(P), 'z': [[z, len(t)] for z, t in Z.items()]}); info.append((len(P), sum(len(t) for t in Z.values())))
        if d == 0: lo, hi = E.min(0), E.max(0)
    c = json.dumps({'v': 1, 'l': lods}, separators=(',', ':')).encode(); c += b' ' * (-(len(c) + 4) % 4); z = zlib.compress(struct.pack('<I', len(c)) + c + cuerpo, 9)
    return z, {'b': [round(float(x), 3) for x in hi - lo], 'c': [round(float(x), 3) for x in ((hi[0] + lo[0]) / 2, lo[1], (hi[2] + lo[2]) / 2)], 'k': k, 't': [t for _, t in info], 'h': hashlib.md5(z).hexdigest()[:6], **({'e': 1} if q.get('equipo') else {}), **({'s': 1} if q.get('solo') else {})}
def main(a):
    if '--lista' in a: print('\n'.join(MODELOS)); return
    D = leer(); SAL.mkdir(exist_ok=True)
    for k in (list(MODELOS) if 'todo' in a else a): t = time.time(); z, d = armar(MODELOS[k]); (SAL / (k + '.bin')).write_bytes(z); D[k] = d; print(f"{k:16s} {d['b']} centro {d['c']} tris {d['t']} {len(z) / 1024:5.1f} KB {time.time() - t:4.1f}s", flush=True); escribir(D)
main(sys.argv[1:])
