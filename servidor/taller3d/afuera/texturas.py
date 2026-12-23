#!/usr/bin/env python3
"""Taller de afuera · las dos láminas del material de afuera. Son datos, no colores: python texturas.py   (deja mugre.webp y rotulos.webp en motor/beta/3d/)
mugre: rojo = óxido (chorreaduras desde el larguero de arriba, bordes de abajo), verde = tierra pegada y manchas, azul = grano. Repite a lo largo; el alto va una sola vez.
rotulos: letras en blanco sobre negro. Abajo, ocho códigos inventados; arriba, la tabla de pesos."""
import math, sys, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
AQUI = Path(__file__).resolve().parent; SAL = AQUI.parents[2] / 'motor/beta/3d'
def azar(s): return np.random.default_rng(s)
def ruido(h, w, sy, sx, s): n = np.fft.fft2(azar(s).standard_normal((h, w))); fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None]; r = np.fft.ifft2(n * np.exp(-2 * math.pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2))).real; return (r - r.mean()) / r.std()
def mugre(N=512):
    R = azar(41); y = 1 - (np.arange(N) + .5) / N; Y = y[:, None]; X = np.arange(N); ox = np.zeros((N, N)); ti = np.zeros((N, N))   # y: de abajo (0) hacia arriba (1); el contenedor ocupa 0,02 a 0,98
    def chorro(x, y0, l, an, f):   # una chorreadura: nace fuerte y se afina
        d = (X - x + N / 2) % N - N / 2; t = (y0 - y) / l; q = np.where((t >= 0) & (t <= 1), np.clip(1 - t, 0, 1) ** 1.4 * np.minimum(1, t * 14), 0); an_ = an * (1 - .55 * np.clip(t, 0, 1)); return f * q[:, None] * np.exp(-(d[None] / an_[:, None]) ** 2)
    for _ in range(46): ox = np.maximum(ox, chorro(R.uniform(0, N), .955, R.uniform(.05, .30) * (1.8 if R.random() < .15 else 1), R.uniform(.8, 2.6), R.uniform(.12, .55)))
    for _ in range(26): x, y0 = R.uniform(0, N), R.uniform(.2, .85); ox = np.maximum(ox, chorro(x, y0, R.uniform(.03, .16), R.uniform(.8, 2.0), R.uniform(.15, .6))); d = np.hypot((X[None] - x + N / 2) % N - N / 2, (Y - y0) * N) / R.uniform(1.5, 4.5); ox = np.maximum(ox, np.exp(-d ** 2) * R.uniform(.4, .9))
    m = ruido(N, N, 3, 5, 5); ox = np.maximum(ox, np.clip(1 - (Y - .02) / .055, 0, 1) * np.clip(m * .5 + .25, 0, 1) * .9); ox = np.maximum(ox, np.clip((Y - .945) / .03, 0, 1) * np.clip(m * .5, 0, 1) * .5); ox *= np.clip(.78 + .3 * ruido(N, N, 1.2, .8, 6), 0, 1.2)
    ti = np.clip(1 - (Y - .02) / .42, 0, 1) ** 2.0 * (.62 + .2 * ruido(N, N, 26, 18, 7)) + np.clip(ruido(N, N, 16, 11, 8) - .8, 0, 1) * (.09 + .05 * ruido(N, N, 4, 3, 13)) + np.clip(ruido(N, N, 26, 1.4, 9) - 1.1, 0, 1) * .16
    for _ in range(16): x, y0, w, h = R.uniform(0, N), R.uniform(.12, .9), R.uniform(8, 60), R.uniform(.6, 1.6); d = (X - x + N / 2) % N - N / 2; ti = np.maximum(ti, R.uniform(.2, .5) * np.exp(-((Y - y0 - d[None] * R.uniform(-.0006, .0006)) * N / h) ** 2) * (abs(d[None]) < w))   # raspones
    g = np.clip(.5 + .16 * ruido(N, N, .8, .8, 10) + .13 * ruido(N, N, 5, 5, 11) + .08 * ruido(N, N, 22, 22, 12), 0, 1); a = np.stack([np.clip(ox, 0, 1), np.clip(ti, 0, 1), g], 2); Image.fromarray((a * 255).astype(np.uint8)).save(SAL / 'mugre.webp', 'WEBP', quality=82, method=6)
def rotulos(W=1024, H=512):   # mitad izquierda: ocho códigos de 512 × 56 · mitad derecha: la tabla de pesos, 512 × 292 desde arriba
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); F = lambda t: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', t); h = 56; R = azar(12)
    for k in range(8):
        n = f'{int(R.integers(100000, 999999))}'; y = H - (k + 1) * h + h / 2; t = f"ZQ{'ABCDEFGH'[k]}U {n[:3]} {n[3:]}"; f = F(50); d.text((4, y), t, 255, f, anchor='lm'); x = 4 + d.textlength(t, font=f) + 18; d.rectangle([x, y - 23, x + 40, y + 23], outline=255, width=4); d.text((x + 20.5, y), str(int(R.integers(0, 9))), 255, F(38), anchor='mm')
    f = F(62)
    for k in range(10): d.text((k * 51.2 + 25.6, 33), str(k), 255, f, anchor='mm')   # arriba a la izquierda, los diez números (los andenes de una nave, naves.js)
    f = F(27)
    for i, (a, b, c) in enumerate((('MAX. GROSS', '32.500 KGS', '71.650 LBS'), ('TARE', '3.750 KGS', '8.270 LBS'), ('NET', '28.750 KGS', '63.380 LBS'), ('CU. CAP.', '67,6 CU.M', '2.387 CU.FT'))): y = 8 + i * 72; d.text((522, y), a, 255, f); d.text((1014, y), b, 255, f, anchor='ra'); d.text((1014, y + 32), c, 255, f, anchor='ra')
    im.save(SAL / 'rotulos.webp', 'WEBP', quality=80, method=6)
if 'rotulos' not in sys.argv: mugre()
rotulos(); print([(f, (SAL / f).stat().st_size) for f in ('mugre.webp', 'rotulos.webp')])
