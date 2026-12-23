#!/usr/bin/env python3
"""Taller de muebles · bosquejo rápido: dibuja un mueble en uno o dos segundos sin Blender ni navegador (z-buffer en numpy, luz simple y sombra de contacto).
Sirve para ver la forma mientras se modela; el aspecto de verdad se mira con visor/ver.cjs. Uso: python bosquejo.py modelo salida.png [vistas: t,frente,lado,atras,ta,arriba,bajo o giro:inclinación:acerca:x:y:z] [detalle]"""
import sys, re, importlib, numpy as np
from pathlib import Path
from PIL import Image
AQUI = Path(__file__).resolve().parent; sys.path.insert(0, str(AQUI))
import exportar; from taller import Taller, juntar, uni; from catalogo import MUEBLES, DE_SIEMPRE
COL = {i: c for i, c in re.findall(r"\['([\w-]+)', '[^']*', '(#[0-9a-f]{6})'\]", (AQUI.parents[2] / 'motor/beta/muebles3d.js').read_text())}
lin = lambda h: (np.array([int(h[k:k + 2], 16) / 255 for k in (1, 3, 5)])) ** 2.2
V = {'t': (.62, .34), 'frente': (0, .12), 'lado': (1.571, .1), 'atras': (3.1416, .14), 'ta': (2.52, .3), 'arriba': (.3, 1.2), 'bajo': (.6, -.35), 'izq': (-.7, .3)}
def dibujar(mallas, vista, W, H, SS=2):   # mallas: [(P, N, A, T, colores por triángulo, brillo)]
    w, h = W * SS, H * SS; Z = np.full((h, w), np.inf); C = np.zeros((h, w, 3)) + lin('#c9ccce'); P0 = np.concatenate([m[0] for m in mallas]); lo, hi = P0.min(0), P0.max(0); o = (lo + hi) / 2; r = np.linalg.norm(hi - lo) / 2
    q = V[vista] if vista in V else tuple(float(x) for x in vista.split(':')); d = r / np.sin(.262) * .98 / (q[2] if len(q) > 2 else 1); o = np.array(q[3:6]) if len(q) > 5 else o; y, p = q[0], q[1]
    e = o + d * np.array([np.sin(y) * np.cos(p), np.sin(p), np.cos(y) * np.cos(p)]); f = uni(o - e); s = uni(np.cross(f, (0, 1, 0))); u = np.cross(s, f); k = h / 2 / np.tan(.262); sol = uni(np.array([-1.6, 3.2, 2.2])); media = None
    for P, N, A, T, col, bri, cala in mallas:
        v = P - e; x, yy, z = v @ s, v @ u, v @ f; X, Y = w / 2 + k * x / z, h / 2 - k * yy / z; L = np.clip(N @ sol, 0, 1)[:, None] * 1.15 * np.array([1, .95, .87]) * (.55 + .45 * np.minimum(1, A * 1.6))[:, None] + (.42 + .28 * N[:, 1:2]) * np.array([.92, .97, 1.05]) * (A * A * .35 + A * .65)[:, None]
        hv = uni(sol + uni(-v)); E = np.clip(np.sum(N * hv, 1), 0, 1)
        for i, (a, b, c) in enumerate(T):
            if min(z[a], z[b], z[c]) < .02: continue
            x0, x1 = int(max(0, np.floor(min(X[a], X[b], X[c])))), int(min(w - 1, np.ceil(max(X[a], X[b], X[c])))); y0, y1 = int(max(0, np.floor(min(Y[a], Y[b], Y[c])))), int(min(h - 1, np.ceil(max(Y[a], Y[b], Y[c]))))
            if x0 > x1 or y0 > y1: continue
            D = (Y[b] - Y[c]) * (X[a] - X[c]) + (X[c] - X[b]) * (Y[a] - Y[c])
            if abs(D) < 1e-9 or (D > 0 and not cala[i]): continue   # de espaldas
            gx = np.arange(x0, x1 + 1) + .5; gy = np.arange(y0, y1 + 1)[:, None] + .5; l0 = ((Y[b] - Y[c]) * (gx - X[c]) + (X[c] - X[b]) * (gy - Y[c])) / D; l1 = ((Y[c] - Y[a]) * (gx - X[c]) + (X[a] - X[c]) * (gy - Y[c])) / D; l2 = 1 - l0 - l1; m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
            if not m.any(): continue
            zz = 1 / (l0 / z[a] + l1 / z[b] + l2 / z[c]); R = Z[y0:y1 + 1, x0:x1 + 1]; m &= zz < R
            if cala[i] == 1: yy_, xx_ = np.mgrid[y0:y1 + 1, x0:x1 + 1]; m &= (xx_ + yy_) % 2 == 0
            if not m.any(): continue
            R[m] = zz[m]; pl = l0[m][:, None] * L[a] + l1[m][:, None] * L[b] + l2[m][:, None] * L[c]; es = np.clip(l0[m] * E[a] + l1[m] * E[b] + l2[m] * E[c], 0, 1) ** bri[i][0] * bri[i][1]; C[y0:y1 + 1, x0:x1 + 1][m] = col[i] * pl + es[:, None]
    C = C.reshape(H, SS, W, SS, 3).mean((1, 3)); return Image.fromarray((np.clip(C * 1.05, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
def preparar(idm, q=0):
    M = MUEBLES[idm]; m = Taller(q); M['f'](m); P, N, U, Z = juntar(m.partes); S = exportar.sombra(P, N, Z, M['apoyo'], 14, follaje=M.get('follaje', False)); g = lambda A: np.stack([A[:, 0], A[:, 2], -A[:, 1]], 1); T, col, bri, cala = [], [], [], []; z = {**DE_SIEMPRE, **M['z']}
    for k, t in Z.items():
        a = z.get(k, 'mel-blanca'); a = z.get(a[1:], 'mel-blanca') if a[0] == '=' else a; c = lin(a.split(':')[1] if ':' in a else '#54833f' if a == 'hoja' else COL.get(a, '#4f7f3f' if a == 'hoja' else '#eeeeee' if a in ('estampa', 'libro', 'cuadro', 'visor') else '#cc33cc')); T += [tuple(x) for x in t]; col += [c] * len(t); b = (60, .5) if 'crom' in a or 'inox' in a or 'loza' in a else (20, .03) if 'tela' in a or a == 'hoja' else (30, .12); bri += [b] * len(t); cala += [2 if k == 'hoja' else 1 if 'malla' in k or 'vidrio' in k else 0] * len(t)
    return g(P), g(N), S, T, col, bri, cala
if __name__ == '__main__':
    for f in sorted((AQUI / 'modelos').glob('*.py')): importlib.import_module('modelos.' + f.stem)
    ids, sal, vis = sys.argv[1].split(','), sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 't,frente,ta,lado').split(','); q = int(sys.argv[4]) if len(sys.argv) > 4 else 0; n = len(vis) * len(ids); c = 1 if n == 1 else 2 if n <= 4 else 3 if n <= 9 else 4; W, H = {1: (1100, 900), 2: (700, 600), 3: (500, 440), 4: (380, 340)}[c]; im = Image.new('RGB', (W * c, H * -(-n // c))); i = 0
    for k in ids:
        A = preparar(k, q)
        for v in vis: im.paste(dibujar([A], v, W, H), (i % c * W, i // c * H)); i += 1
    im.save(sal); print(sal, im.size)
