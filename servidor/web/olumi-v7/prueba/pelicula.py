#!/usr/bin/env python3
"""Arma la película de la web de Olumi (olumi/img/viaje/) con los cuadros crudos de pelicula.js: funde una hora con otra y los guarda livianos.
uso: python3 pelicula.py CARPETA"""
import json, os, sys
from PIL import Image
C = sys.argv[1]; J = json.load(open(C + '/horas.json')); H, P = J['H'], J['PPT']; N = len(H)
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', 'olumi', 'img', 'viaje'); os.makedirs(S, exist_ok=True)
def crudo(h, t, q): return Image.open(f'{C}/{h}_{t}-{q}.webp').convert('RGB')
def cuadro(t, q, d=0):
    a, b, v = H[t][d], H[t + 1][0], q / P
    if a == b or q == 0: return crudo(a, t, q)
    return crudo(b, t, q) if q == P else Image.blend(crudo(a, t, q), crudo(b, t, q), v * v * (3 - 2 * v))
n = peso = 0
for t in range(N - 1):
    for q in range(P):
        for d in ((0, 1) if t == 0 else (0,)):
            f = f"{S}/{('d' if d else 'n') if t == 0 else ''}{t}-{q}.webp"; i = cuadro(t, q, d); (i.resize((1280, 800), Image.LANCZOS) if q else i).save(f, quality=62 if q else 82, method=6); n += 1; peso += os.path.getsize(f)   # las escenas, a tamaño entero; las del viaje, que pasan rápido, más chicas
f = f'{S}/{N - 1}-0.webp'; cuadro(N - 2, P).save(f, quality=82, method=6); n += 1; peso += os.path.getsize(f)
# y la foto de la entrada en la compu es la primera escena: al llegar la película (o la maqueta) no salta
for d, x in ((0, 'noche'), (1, 'dia')): cuadro(0, 0, d).save(f'{S}/../oficina-{x}.webp', quality=82, method=6)
print(n, 'cuadros ·', round(peso / 1e6, 1), 'MB')
