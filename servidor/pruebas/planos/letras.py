#!/usr/bin/env python3
"""Arma motor/beta/lector/letras.js: el dibujo chico (10 × 14, cuatro grises) de cada letra y número en varias tipografías comunes, para leer los nombres y las cotas de un plano que llegó como imagen.
    python3 letras.py      (hace falta: pip install pillow numpy; usa las tipografías libres instaladas y la letra de trazo de los CAD)
Cada molde: letra, ancho por cien de alto, alto con respecto a una mayúscula (por cien), arranque sobre el renglón (por cien) y la grilla en base 64."""
import base64, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from escribir import LETRAS as TRAZO
CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÑ0123456789abcdefghijklmnopqrstuvwxyzñ/:=+²'; GW, GH = 10, 14
def busca(f): return subprocess.run(['fc-match', '-f', '%{file}', f], capture_output=True, text=True).stdout
FU = ['Liberation Sans', 'Liberation Sans:bold', 'Carlito', 'DejaVu Sans', 'Open Sans', 'Liberation Serif', 'Liberation Sans Narrow', 'Montserrat', 'Roboto', 'Liberation Mono']
def grilla(a):
    y, x = np.where(a > 60)
    if not len(y): return None
    b = a[y.min():y.max() + 1, x.min():x.max() + 1]; im = Image.fromarray(b).resize((GW, GH), Image.BOX if b.shape[0] > GH * 2 else Image.BILINEAR); return np.asarray(im, float) / 255, (x.min(), y.min(), x.max() + 1, y.max() + 1)
def moldes():
    out = []
    for f in dict.fromkeys(busca(f) for f in FU):
        F = ImageFont.truetype(f, 120); m = Image.new('L', (300, 300)); ImageDraw.Draw(m).text((60, 200), 'H', 255, F, anchor='ls'); _, B = grilla(np.asarray(m)); al = B[3] - B[1]
        for c in CH:
            m = Image.new('L', (300, 300)); ImageDraw.Draw(m).text((60, 200), c, 255, F, anchor='ls'); g = grilla(np.asarray(m))
            if g: G, b = g; out.append((c, (b[2] - b[0]) / (b[3] - b[1]), (b[3] - b[1]) / al, (200 - b[3]) / al, G))
    for w in (9, 16):   # la letra de un solo trazo de los CAD
        for c, T in TRAZO.items():
            if c not in CH: continue
            m = Image.new('L', (200, 200)); d = ImageDraw.Draw(m)
            for t in T: d.line([(50 + x * 16, 150 - y * 16) for x, y in t], 255, w, 'curve')
            g = grilla(np.asarray(m))
            if g: G, b = g; out.append((c, (b[2] - b[0]) / (b[3] - b[1]), (b[3] - b[1]) / 96, (150 - b[3]) / 96, G))
    return out
def igual(a, b): x, y = a - a.mean(), b - b.mean(); return (x * y).sum() / (np.sqrt((x * x).sum() * (y * y).sum()) or 1)
L = []
for c, r, h, y, G in moldes():
    if any(q[0] == c and abs(q[1] - r) < 0.08 and igual(q[4], G) > 0.955 for q in L): continue
    L.append((c, r, h, y, G))
def b64(G): v = np.clip(np.round(G * 3), 0, 3).astype(int).ravel(); return base64.b64encode(bytes(v[i] | v[i + 1] << 2 | v[i + 2] << 4 | v[i + 3] << 6 for i in range(0, len(v), 4))).decode().rstrip('=')
S = '|'.join(f'{c}{round(r * 100)},{round(h * 100)},{round(y * 100)},{b64(G)}' for c, r, h, y, G in L)
(Path(__file__).resolve().parents[3] / 'motor/beta/lector/letras.js').write_text("// Moldes de letras para leer un plano que llegó como imagen. Lo arma servidor/pruebas/planos/letras.py: no se edita a mano.\nexport const GW = 10, GH = 14, MOLDES = '" + S + "';\n"); print(len(L), 'moldes', len(S) // 1024, 'KB')
