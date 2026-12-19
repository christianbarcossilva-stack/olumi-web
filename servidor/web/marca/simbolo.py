# Símbolo de Unity Tech: un icosaedro de verdad (12 vértices, 20 caras), no un dibujo a mano.
# Orientación: la que mejor calza con el logo del Instagram (ajuste por mínimos cuadrados, q.npy), con el vértice de arriba bien vertical.
# Cada cara visible se pinta plana según su normal: luz principal arriba a la izquierda + un relleno suave desde abajo. Se ordenan de atrás para adelante.
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from ico import V, F
from scipy.spatial.transform import Rotation as Rot
Q = np.load(os.path.join(os.path.dirname(__file__), 'q.npy'))
def escena():
  P = V @ Rot.from_quat(Q).as_matrix().T
  top = P[np.argmax(P[:, 1])]; a = np.arctan2(top[0], top[1]); c, s = np.cos(a), np.sin(a)
  P = P @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
  cs = []
  for f in F:
    A, B, C = P[list(f)]; n = np.cross(B - A, C - A); n /= np.linalg.norm(n)
    if n @ (A + B + C) < 0: n = -n
    if n[2] > 1e-6: cs.append(dict(i=f, n=n, z=(A + B + C)[2] / 3))
  cs.sort(key=lambda d: d['z']); return P, cs
LUZ = dict(L1=(-1, .6, .25), L2=(.2, -1, .3), k2=.2)
def brillo(cs, L1, L2, k2):
  L1 = np.array(L1, float) / np.linalg.norm(L1); L2 = np.array(L2, float) / np.linalg.norm(L2)
  v = np.array([max(0, c['n'] @ L1) + k2 * max(0, c['n'] @ L2) for c in cs]); return (v - v.min()) / (v.max() - v.min())
def gris(t, lo, hi): g = int(round((lo + (hi - lo) * t) * 255)); return f'#{g:02x}{g:02x}{g:02x}'
def f2(x): return f'{x:.2f}'.rstrip('0').rstrip('.')
def armar(size=64, pad=2, lo=.12, hi=.8, acento=None, acol='#E8813A', linea=None, lop=.25, lw=.45, alambre=False, wlw=2.4, wcol='currentColor', ids=False):
  P, cs = escena(); R = np.abs(P[:, :2]).max(); k = (size / 2 - pad - (wlw / 2 if alambre else 0)) / R
  T = lambda p: (f2(size / 2 + p[0] * k), f2(size / 2 - p[1] * k))
  aris = set()
  for c in cs:
    a, b, d = c['i']; aris |= {tuple(sorted(e)) for e in ((a, b), (b, d), (a, d))}
  dA = ''.join(f'M{T(P[a])[0]} {T(P[a])[1]}L{T(P[b])[0]} {T(P[b])[1]}' for a, b in sorted(aris))
  if alambre: return f'<path d="{dA}" fill="none" stroke="{wcol}" stroke-width="{wlw}" stroke-linejoin="round" stroke-linecap="round"/>', cs, P, T
  t = brillo(cs, **LUZ); s = []
  for j, (c, v) in enumerate(zip(cs, t)):
    if acento is not None and j == acento:
      col = acol
    else: col = gris(v, lo, hi)
    d = 'M' + 'L'.join(f'{x} {y}' for x, y in (T(P[i]) for i in c['i'])) + 'Z'
    s.append(f'<path d="{d}" fill="{col}" stroke="{col}" stroke-width=".35" stroke-linejoin="round"/>')
  if linea: s.append(f'<path d="{dA}" fill="none" stroke="{linea}" stroke-opacity="{lop}" stroke-width="{lw}" stroke-linejoin="round" stroke-linecap="round"/>')
  return ''.join(s), cs, P, T
def doc(inner, size=64, extra=''): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}"{extra}>{inner}</svg>'
# ---- para la web: los grises salen de dos colores (--ut-a claro, --ut-b oscuro) mezclados según la luz de cada cara,
# así el mismo dibujo sirve sobre fondo oscuro y claro; el atributo fill es el respaldo si el navegador no sabe color-mix
PAL = {'cla': ('#cccccc', '#1a1a1a', 'rgba(255,255,255,.35)'), 'osc': ('#e6e6e6', '#333333', 'rgba(255,255,255,.2)')}
def web(size=64, pad=2, acento=3, pal='cla', luz_aristas=True):
  P, cs = escena(); R = np.abs(P[:, :2]).max(); k = (size / 2 - pad) / R
  T = lambda p: (f2(size / 2 + p[0] * k), f2(size / 2 - p[1] * k))
  t = brillo(cs, **LUZ); a, b, l = PAL[pal]; s = []
  aris = set()
  for j, (c, v) in enumerate(zip(cs, t)):
    d = 'M' + 'L'.join(f'{x} {y}' for x, y in (T(P[i]) for i in c['i'])) + 'Z'
    A, B, C = c['i']; aris |= {tuple(sorted(e)) for e in ((A, B), (B, C), (A, C))}
    if j == acento: s.append(f'<path d="{d}" fill="#E8813A"/>'); continue
    hx = gris(v, .1 if pal == 'cla' else .2, .8 if pal == 'cla' else .9); pc = round(float(v) * 100)
    s.append(f'<path d="{d}" fill="{hx}" style="fill:color-mix(in srgb,var(--ut-a,{a}) {pc}%,var(--ut-b,{b}))"/>')
  dA = ''.join(f'M{T(P[x])[0]} {T(P[x])[1]}L{T(P[y])[0]} {T(P[y])[1]}' for x, y in sorted(aris))
  s.append(f'<path d="{dA}" fill="none" stroke="{l}" style="stroke:var(--ut-l,{l})" stroke-width=".45" stroke-linejoin="round" stroke-linecap="round"/>')
  return ''.join(s), cs, P, T
