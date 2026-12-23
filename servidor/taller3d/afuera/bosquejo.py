#!/usr/bin/env python3
"""Taller de afuera · bosquejo rápido, sin navegador: python bosquejo.py <modelo[,modelo]> salida.png "vistas" [detalle] [ancho] [alto]
vistas: t, frente, lado, atras, ta, arriba, bajo · o  giro:inclinación:acerca:x:y:z  (en los ejes del motor: +x adelante, y arriba; giro 1,571 mira desde adelante)"""
import sys, importlib.util, importlib, time, numpy as np
from pathlib import Path
from PIL import Image
AQUI = Path(__file__).resolve().parent; sys.path[:0] = [str(AQUI), str(AQUI.parent / 'muebles')]
from banco import Banco; from taller import juntar; import exportar; from acabados import MODELOS, ACAB
sp = importlib.util.spec_from_file_location('bosq', AQUI.parent / 'muebles/bosquejo.py')
def cargar(): [importlib.import_module('piezas.' + f.stem) for f in sorted((AQUI / 'piezas').glob('*.py')) if f.stem != '__init__']
def preparar(k, q=0, tin=('#eef0f1', '#c2415b'), rayos=10):
    m = Banco(q); MODELOS[k]['f'](m); P, N, U, Z = juntar(m.partes); g = lambda A: np.stack([A[:, 0], A[:, 2], -A[:, 1]], 1); S = exportar.sombra(P, N, {z: t for z, t in Z.items() if len(ACAB[z]) < 6}, 'piso', rayos) if rayos else np.ones(len(P)); T, col, bri, cala = [], [], [], []
    lin = lambda h: (np.array([int(h[k:k + 2], 16) / 255 for k in (1, 3, 5)])) ** 2.2
    for z, t in Z.items(): a = ACAB[z]; c = lin(a[0]) * (lin(tin['ab'.index(a[4])]) if a[4] in ('a', 'b') else 1); T += [tuple(x) for x in t]; col += [c] * len(t); bri += [(60, .5) if a[1] < .2 else (24, .16 if a[2] < .5 else .4)] * len(t); cala += [1 if a[4] == 'v' else 0] * len(t)
    return g(P), g(N), S, T, col, bri, cala
if __name__ == '__main__':
    cargar(); bo = importlib.util.module_from_spec(sp); a0 = sys.argv; sys.argv = ['x']; sp.loader.exec_module(bo); sys.argv = a0
    ids, sal, vis = a0[1].split(','), a0[2], a0[3].split(','); q = int(a0[4]) if len(a0) > 4 else 0; W, H = (int(a0[5]), int(a0[6])) if len(a0) > 6 else (900, 620); t0 = time.time(); A = [preparar(k, q) for k in ids]; print('triángulos', {k: len(a[3]) for k, a in zip(ids, A)}, round(time.time() - t0, 1), 's'); c = 1 if len(vis) == 1 else 2; im = Image.new('RGB', (W * c, H * -(-len(vis) // c)))
    for i, v in enumerate(vis): im.paste(bo.dibujar(A, v, W, H, 2), (i % c * W, i // c * H))
    im.save(sal); print(sal, im.size, round(time.time() - t0, 1), 's')
