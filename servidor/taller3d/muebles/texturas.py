#!/usr/bin/env python3
"""Taller de muebles · texturas propias, dibujadas por cuenta (sin fotos de nadie). Se repiten sin junta y cada una cubre una medida real que divide 2,4 m.
Las de color son neutras (promedio parejo): el tono lo pone el acabado que elige la persona. Uso: python texturas.py <carpeta> [nombres…] · las láminas de estampas: python texturas.py <carpeta> --estampas <carpeta con los png>"""
import sys, math, numpy as np
from pathlib import Path
from PIL import Image
pi = math.pi
def azar(s): return np.random.default_rng(s)
def ruido(h, w, sy, sx, s=0):   # ruido suave que cierra en los cuatro lados; sy, sx: tamaño de la mancha en puntos
    n = np.fft.fft2(azar(s).standard_normal((h, w))); fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None]; r = np.fft.ifft2(n * np.exp(-2 * pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2))).real; return (r - r.mean()) / (r.std() + 1e-9)
def guardar(d, nom, a, q=80, sin=False): im = Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8)); p = Path(d) / (nom + '.webp'); im.save(p, 'WEBP', quality=q, method=6, lossless=sin, exact=sin); print(f'{nom:14s} {im.size} {p.stat().st_size / 1024:6.1f} KB')
def relieve(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; n = np.stack([-gx, -gy, np.ones_like(h)], 2); return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5
def fino(h, s):   # saca las manchas más grandes que s puntos: son las que delatan que la textura se repite
    fy, fx = np.fft.fftfreq(h.shape[0])[:, None], np.fft.fftfreq(h.shape[1])[None]; return np.fft.ifft2(np.fft.fft2(h) * (1 - np.exp(-2 * pi ** 2 * ((fy * s) ** 2 + (fx * s) ** 2)))).real + h.mean()
def neutra(m, a=.8): return m / m.mean((0, 1), keepdims=True) * a   # promedio parejo: el color del acabado manda

# chapa de madera: hojas de 15 cm. La fase de los anillos avanza un número entero a lo largo, así los arcos quedan abiertos para un lado, como en una tabla de verdad, y cierra sin junta.
# Lo que manda no es el anillo sino la fibra y los poros: rayitas cortas que se juntan en la madera temprana.
def madera(sem, anillo, hojas, ani, poros, fibra, onda, veteado, ramp, W=1024, H=1024, Ly=.6):   # anillo: separación en cm
    R = azar(sem); x = np.arange(W)[None] / W; y = np.arange(H)[:, None] / H; fase = np.zeros((H, W)); tono = np.zeros((H, W)); wy = ruido(H, W, 60, 200, sem + 1) * onda + ruido(H, W, 16, 90, sem + 7) * onda * .16; wr = ruido(H, W, 5, 130, sem + 2)
    for k in range(hojas):
        a, b = k * H // hojas, (k + 1) * H // hojas; yy = (y[a:b] - (k + .5) / hojas) * Ly * 100; arco = k % 2 == 0; c = R.uniform(-1.6, 1.6) if arco else R.choice([-1, 1]) * R.uniform(9, 16); d = R.uniform(1.2, 2.6) if arco else 3; v = R.choice([-1, 1]) * (R.integers(7, 11) if arco else R.integers(2, 4)); f = R.uniform(0, 1)
        fase[a:b] = np.sqrt(d ** 2 + (yy - c + wy[a:b]) ** 2) / anillo - v * x + f + .14 * wr[a:b] + .5 * np.sin(2 * pi * x + f * 9) * .4; tono[a:b] = R.normal(0, 1)
    fase = fase + .55 * np.sin(fase * .83) * 0 + .18 * ruido(H, W, 26, 300, sem + 8); q = fase % 1; t1 = np.exp(-(np.minimum(q, 1 - q) / .2) ** 2); t2 = np.clip((q - .5) / .4, 0, 1) * np.clip((1 - q) / .08, 0, 1); amp = np.clip(.62 + .3 * ruido(H, W, 9, 60, sem + 9), .1, 1.3)
    fi = .55 * ruido(H, W, .45, 34, sem + 3) + .5 * ruido(H, W, 1.1, 85, sem + 4) + .35 * ruido(H, W, 3, 160, sem + 10); po = ruido(H, W, .42, 3.6, sem + 5); po = np.clip(po - (1.75 - .95 * t1 * amp), 0, 1.2); la = ruido(H, W, 34, 240, sem + 6)
    m = 1 - ani * (.75 * t1 + .55 * t2) * amp - poros * po - fibra * fi - veteado * la - .016 * tono; m = np.clip(m, .2, 1.5); k = np.clip((1.06 - m) * 1.6, 0, 1)[..., None]; return neutra(m[..., None] * (1 - k * (1 - np.array(ramp)[None, None])), .82)

def tela(H=256, n=32, sem=5):   # 32 hilos en 256 puntos: al achicarse de lejos promedia justo y no hace cuadriculado
    R = azar(sem); p = H / n; y, x = np.mgrid[0:H, 0:H] + .5; ix, iy = (x // p).astype(int) % n, (y // p).astype(int) % n; fx, fy = x / p % 1 - .5, y / p % 1 - .5; arriba = (ix + iy) % 2 == 0; gu = 1 + R.uniform(-.13, .13, (2, n)); luz = R.normal(0, 1, (2, n)); pel = ruido(H, H, 2.2, .7, 8), ruido(H, H, .7, 2.2, 9)
    hv = np.sqrt(np.clip(1 - (fx * 2 / (1.02 * gu[0][ix])) ** 2, 0, 1)) * (.62 + .38 * np.cos(fy * pi) * np.where(arriba, 1, -.8)); hh = np.sqrt(np.clip(1 - (fy * 2 / (1.02 * gu[1][iy])) ** 2, 0, 1)) * (.62 + .38 * np.cos(fx * pi) * np.where(arriba, -.8, 1)); v = hv > hh; h = np.maximum(hv, hh) + .05 * np.where(v, *pel)
    lum = .74 + .26 * h + .035 * np.where(v, luz[0][ix], luz[1][iy]) + .03 * np.where(v, *pel); return h, neutra(np.repeat(fino(lum, 7)[..., None], 3, 2), .82)

def cuero(H=512, celdas=2600, sem=3):   # grano de cuero: celdas irregulares con su pliegue
    R = azar(sem); P = R.random((celdas, 2)) * H; Q = np.concatenate([P + (i * H, j * H) for i in (-1, 0, 1) for j in (-1, 0, 1)]); Q = Q[(Q > -40).all(1) & (Q < H + 40).all(1)]; y, x = np.mgrid[0:H, 0:H]; wx, wy = ruido(H, H, 7, 7, 1) * 1.6, ruido(H, H, 7, 7, 2) * 1.6; X = np.stack([(y + wy).ravel(), (x + wx).ravel()], 1); g = {}; c = 16
    for i, q in enumerate(Q): g.setdefault((int(q[0] // c), int(q[1] // c)), []).append(i)
    d1 = np.full(len(X), 1e9); d2 = d1.copy(); B = (X // c).astype(int); ord_ = {}
    for i, b in enumerate(map(tuple, B)): ord_.setdefault(b, []).append(i)
    for b, L in ord_.items():
        k = [t for i in (-1, 0, 1) for j in (-1, 0, 1) for t in g.get((b[0] + i, b[1] + j), [])]; D = np.linalg.norm(X[L][:, None] - Q[k][None], axis=2); D.sort(1); d1[L], d2[L] = D[:, 0], D[:, 1]
    h = np.clip((d2 - d1) / 5.5, 0, 1).reshape(H, H) ** .6; return h * .9 + .1 * ruido(H, H, 40, 40, 6) * .4

def malla(H=128, nx=8, ny=8):   # tejido de malla: agujeros alargados en tresbolillo, con el hilo redondo, y una franja más cerrada cada 24 mm
    y, x = np.mgrid[0:H, 0:H] + .5; u, v = x / H * nx, y / H * ny; d = np.full((H, H), 9.)
    for o in (0, .5):
        a, b = (u + o) % 1 - .5, (v + o) % 1 - .5; d = np.minimum(d, np.sqrt((a / .40) ** 2 + (b / .43) ** 2))   # < 1: adentro del agujero
    fr = .05 * np.cos(y / H * 2 * pi); a = np.clip((d - .62 + fr) / .2, 0, 1); luz = .42 + .58 * np.clip((d - .62 + fr) / .6, 0, 1) + .05 * ruido(H, H, .8, .8, 4); return np.concatenate([np.repeat(luz[..., None], 3, 2), a[..., None]], 2)

def piedra(H=512, sem=11):   # cuarzo de grano fino, con partículas claras y oscuras
    b = ruido(H, H, 1.1, 1.1, sem); c = ruido(H, H, 2.4, 2.4, sem + 1); g = ruido(H, H, 60, 60, sem + 2); m = 1 + .018 * g + .02 * ruido(H, H, .6, .6, sem + 3) - .2 * np.clip(b - 1.75, 0, 1) + .12 * np.clip(-b - 1.9, 0, 1) - .13 * np.clip(c - 2.1, 0, 1); return neutra(np.stack([m, m, m * 1.004], 2), .86)
def uso(H=256): m = .5 + .035 * ruido(H, H, 22, 22, 1) + .025 * ruido(H, H, 7, 30, 2) + .02 * ruido(H, H, 1.6, 1.6, 3); return np.clip(m, 0, 1)   # apenas manoseado: rompe el brillo parejo de lo liso
def cepillado(H=256): return np.clip(.5 + .03 * fino(ruido(H, H, .5, 60, 5), 4) + .008 * ruido(H, H, 1.2, 120, 6), 0, 1)   # rayas de un milímetro y sin franjas: con franjas, la heladera parecía de chapa acanalada
def alfombra(H=256): h = fino(ruido(H, H, 1.1, 1.1, 21) * .6 + ruido(H, H, 2.6, 2.6, 22) * .5, 7); m = .85 + .08 * h; return h, neutra(np.repeat(m[..., None], 3, 2), .8)

# hojas: lámina de 8 columnas (128 × 512 cada una): u va de borde a borde y v de la base a la punta. Lugares: 0 lira, 1 corazón, 2 lengua de suegra, 3 palma, 4 zamioculca, 5 drácena, 6 corteza, 7 suculenta
def hojas(W=128, H=512):
    v, u = np.mgrid[0:H, 0:W]; u = (u + .5) / W * 2 - 1; v = 1 - (v + .5) / H; au = np.abs(u); C = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])[None, None]; mz = lambda a, b, t: a * (1 - np.clip(t, 0, 1)[..., None]) + b * np.clip(t, 0, 1)[..., None]
    n = lambda sy, sx, s: ruido(H, W, sy, sx, s); nerv = lambda paso, inc, an: np.exp(-(((v * paso - au * inc) % 1 - .5) / an) ** 2); medio = lambda an: np.exp(-(u / an) ** 2); L = []
    a = mz(C('#3f6b34'), C('#5c8a45'), .5 + .22 * n(40, 20, 1) + .3 * (1 - au) * .5); a = mz(a, C('#a9c088'), .55 * nerv(11, 2.1, .055) * (1 - au ** 3) + .85 * medio(.035)); a = mz(a, C('#2f5227'), .35 * np.exp(-(((v * 11 - au * 2.1) % 1 - .32) / .12) ** 2)); L.append(a)
    a = mz(C('#3b7336'), C('#6d9d4a'), .45 + .2 * n(30, 16, 2)); a = mz(a, C('#d3d994'), .75 * np.clip(n(16, 9, 3) - 1.0, 0, 1)); a = mz(a, C('#9dbb79'), .5 * nerv(7, 2.6, .05) * (1 - au ** 2) + .7 * medio(.04)); L.append(a)
    b = np.sin(v * 46 + 2.4 * n(18, 26, 4) + 1.2 * n(5, 9, 5)); a = mz(C('#2e4a33'), C('#8ea489'), np.clip(b * .8 + .1, 0, 1) * .8); a = mz(a, C('#c9c27a'), np.clip((au - .82 + .03 * n(20, 3, 6)) / .05, 0, 1)); L.append(a)
    a = mz(C('#4d7f38'), C('#7ba853'), .5 + .15 * n(90, 2, 7) + .12 * n(60, 14, 8)); a = mz(a, C('#a8c277'), .6 * medio(.07)); a = mz(a, C('#a98f4e'), np.clip((v - .93) / .07, 0, 1) * .7); L.append(a)
    a = mz(C('#2f5a2c'), C('#4e8040'), .45 + .2 * n(40, 20, 9)); a = mz(a, C('#83aa67'), .7 * medio(.05) + .18 * nerv(8, 1.8, .06)); L.append(a)
    a = mz(C('#466f3a'), C('#6f9a50'), .4 + .15 * n(90, 2, 10)); a = mz(a, C('#7c3440'), np.clip((au - .72) / .12, 0, 1) * .85); a = mz(a, C('#c4c786'), .4 * medio(.10)); L.append(a)
    a = mz(C('#6d5a45'), C('#9b886c'), .5 + .3 * n(4, 14, 11) + .2 * n(1.2, 3, 12)); a = mz(a, C('#4a3b2c'), np.clip(np.sin(v * 210 + 2 * n(6, 30, 13)) * 1.2 - .5, 0, 1) * .6); L.append(a)
    a = mz(C('#6f9a80'), C('#a9c6a6'), .5 + .2 * n(40, 20, 14) + .4 * (v - .5)); a = mz(a, C('#b5677a'), np.clip((v - .84) / .16, 0, 1) * .8); L.append(a)
    return np.concatenate(L, 1) * (1 + .03 * np.tile(ruido(H, W, .8, .8, 15), (1, 8)))[..., None]
def hacer(d, cuales):
    si = lambda k: not cuales or k in cuales
    if si('roble'): guardar(d, 'roble', madera(3, .34, 4, .085, .17, .03, 1.1, .018, (.86, .77, .66)), 74)
    if si('nogal'): guardar(d, 'nogal', madera(29, .55, 4, .17, .2, .045, 2.0, .06, (.84, .74, .66)), 72)
    if si('tela'): h, c = tela(); guardar(d, 'tela', c, 78); guardar(d, 'tela-n', relieve(h, 1.5), 84)
    if si('cuero'): h = cuero(); guardar(d, 'cuero-n', relieve(h, .75), 82)
    if si('malla'): guardar(d, 'malla', malla(), sin=True)
    if si('piedra'): guardar(d, 'piedra', piedra(), 78)
    if si('uso'): guardar(d, 'uso', np.repeat(uso()[..., None], 3, 2), 80)
    if si('cepillado'): guardar(d, 'cepillado', np.repeat(cepillado()[..., None], 3, 2), 80)
    if si('hojas'): guardar(d, 'hojas', hojas(), 82)
    if si('alfombra'): h, c = alfombra(); guardar(d, 'alfombra', c, 78); guardar(d, 'alfombra-n', relieve(h, .8), 80)
CAL = {'pantallas': 82, 'estampas': 84, 'cuadros': 80, 'lomos': 80}
def estampas(d, de):   # las láminas que saca estampas/estampas.cjs
    for f in sorted(Path(de).glob('*.png')):
        if f.stem in CAL: im = Image.open(f).convert('RGB'); p = Path(d) / (f.stem + '.webp'); im.save(p, 'WEBP', quality=CAL[f.stem], method=6); print(f'{f.stem:14s} {im.size} {p.stat().st_size / 1024:6.1f} KB')
if __name__ == '__main__':
    Path(sys.argv[1]).mkdir(parents=True, exist_ok=True)
    if '--estampas' in sys.argv: estampas(sys.argv[1], sys.argv[3])
    else: hacer(sys.argv[1], sys.argv[2:])
