# Taller de afuera · la forma de un auto: una superficie cerrada y suave (planta redondeada a cada altura, hombro redondo y tapa abombada) que se define con pocos perfiles.
# Con dos cascos, la carrocería y los vidrios, sale un auto entero; cada chapa, óptica o vidrio es un pedazo recortado de su casco (Banco.piel).
from banco import *

def tabla(P): P = sorted((float(a), float(b)) for a, b in P); return [p[0] for p in P], [p[1] for p in P]
class Casco:
    """F, R: perfil del frente y de atrás en el medio, [(alto, x)] · B: media manga según el alto · Z: alto del hombro según x · T: radio del hombro según x · C: cuánto se abomba la tapa según x.
    nf, nr: qué tan cuadrada es la planta adelante y atrás. xm: dónde es más ancho. arcos: [(x, z, radio, cuánto sobresale)] el labio de los pasarruedas. sube: cuánto sube la línea de cintura hacia atrás, por metro.
    Se recorre de tres maneras, y las tres dan la misma superficie: lat(x, v) el costado izquierdo, fre(y, v) y tra(y, v) el frente y la cola, y (s, v), los metros recorridos desde el medio del frente.
    v es la altura; pasado el borde del hombro (tope), son los metros que se avanza hacia adentro por la tapa. sobre(x, y): la tapa, vista de arriba."""
    def __init__(q, xm, F, R, B, Z, T, C, nf=4.5, nr=5, m=2.4, fe=1.42, zr=.6, arcos=(), sube=0, bulto=None):
        q.F, q.R, q.B, q.Z, q.T, q.C = map(tabla, (F, R, B, Z, T, C)); q.xm, q.nf, q.nr, q.m, q.fe, q.arcos, q.sube, q.bulto = xm, nf, nr, m, fe, arcos, sube, bulto
        q.Af, q.Ar, q.B0 = suave(zr, *q.F) - xm, xm - suave(zr, *q.R), suave(zr, *q.B); a = np.linspace(0, pi, 721); a = a + .0 * a; x1, y1 = q.uni_(a); x, y = xm + np.where(x1 >= 0, q.Af, q.Ar) * x1, q.B0 * y1; q.ta, q.ts = a, np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))]); q.fin = q.ts[-1]
    def uni_(q, a): c, s = np.cos(a), np.sin(a); n = np.where(c >= 0, q.nf, q.nr); r = (np.abs(c) ** n + np.abs(s) ** n) ** (1 / n); return c / r, s / r
    def y1(q, x1): n = np.where(x1 >= 0, q.nf, q.nr); return (1 - np.clip(np.abs(x1), 0, 1) ** n) ** (1 / n)
    def x1(q, y1, sg): n = q.nf if sg > 0 else q.nr; return sg * (1 - np.clip(np.abs(y1), 0, 1) ** n) ** (1 / n)
    def xref(q, x1): return q.xm + np.where(x1 >= 0, q.Af, q.Ar) * x1
    def perfil(q, xr, v):   # a qué altura cae v y cuánto se metió: derecho hasta el hombro, después en redondo
        zt, rt = suave(xr, *q.Z), suave(xr, *q.T); z1 = zt - rt * sen(q.fe); f = np.clip((v - z1) / rt, 0, q.fe); return np.where(v < z1, v, z1 + rt * np.sin(f)), rt * (1 - np.cos(f)), np.maximum(0, v - z1 - rt * q.fe)
    def tope(q, x): zt, rt = suave(x, *q.Z), suave(x, *q.T); return zt - rt * sen(q.fe) + rt * q.fe   # el v del borde del hombro
    def hombro(q, xs, ks=(0, .25, .5, .75, 1), u=None): xs = np.array(xs, float); zt, rt = suave(xs, *q.Z), suave(xs, *q.T); u = xs if u is None else np.array(u, float); return [np.stack([u, zt - rt * sen(q.fe) + rt * q.fe * k], 1) for k in ks]   # líneas guía a lo largo del canto redondo
    def ejes(q, x1, xr, z, of): A = np.where(x1 >= 0, suave(z, *q.F) - q.xm, q.xm - suave(z, *q.R)) - of; return A, suave(z - q.sube * (xr - q.xm) * -np.clip((z - .35) / .3, 0, 1), *q.B) - of
    def labio(q, x, y, z, y1):
        for cx, cz, r, h in q.arcos: d = np.hypot(x - cx, z - cz); k = np.clip(1 - (d - r) / .10, 0, 1); y = y + np.sign(y) * h * k * k * (3 - 2 * k) * np.abs(y1) ** 3
        return y
    def tapa(q, x1, y1, ro): xr = q.xref(x1 * ro); z = suave(xr, *q.Z) + suave(xr, *q.C) * (1 - ro ** q.m); return z
    def punto(q, a, v):
        x1, y1 = q.uni_(a); xr = q.xref(x1); z, of, mas = q.perfil(xr, v); A, B = q.ejes(x1, xr, z, of); D = np.hypot(A * x1, B * y1); ro = 1 - mas / D; x, y = q.xm + A * x1 * ro, B * y1 * ro
        z = np.where(mas > 0, q.tapa(x1, y1, ro), z); y = np.where(mas > 0, y, q.labio(x, y, z, y1)); return np.stack([x, y, z + q.lomo(x, y, mas)], 1)
    def lomo(q, x, y, mas): return 0 * x if q.bulto is None else np.where(mas > 0, q.bulto(x, y), 0)
    def sobre(q, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); A, B = np.where(x >= q.xm, q.Af, q.Ar), np.full_like(x, q.B0)
        for _ in range(5): u, w = (x - q.xm) / A, y / B; n = np.where(u >= 0, q.nf, q.nr); ro = np.maximum((np.abs(u) ** n + np.abs(w) ** n) ** (1 / n), 1e-6); xe = q.xref(u / ro); z, of, _m = q.perfil(xe, np.full_like(x, 9.)); A, B = q.ejes(u, xe, z, of)
        ro = np.minimum(ro, 1); z = q.tapa(u / ro, w, ro); return np.stack([x, y, z + (0 if q.bulto is None else q.bulto(x, y))], 1)
    def _lat(q, x, v):
        x1 = np.clip((x - q.xm) / np.where(x >= q.xm, q.Af, q.Ar), -.9999, .9999)
        for _ in range(6): xr = q.xref(x1); z, of, mas = q.perfil(xr, v); A, B = q.ejes(x - q.xm, xr, z, of); x1 = np.clip((x - q.xm) / A, -.9999, .9999)
        y1 = q.y1(x1); return x1, y1, B * y1, z, mas
    def lat(q, x, v): x, v = np.broadcast_arrays(np.asarray(x, float), np.asarray(v, float)); x1, y1, y, z, mas = q._lat(x, v); y = np.where(mas > 0, y - mas, q.labio(x, y, z, y1)); return np.where((mas > 0)[:, None], q.sobre(x, y), np.stack([x, y, z], 1))
    def _cab(q, y, v, sg):
        y1 = np.clip(y / q.B0, -.9999, .9999)
        for _ in range(6): x1 = q.x1(y1, sg); xr = q.xref(x1); z, of, mas = q.perfil(xr, v); A, B = q.ejes(np.full_like(y, sg), xr, z, of); y1 = np.clip(y / B, -.9999, .9999)
        return x1, y1, q.xm + A * x1, z, mas
    def _pun(q, y, v, sg): y, v = np.broadcast_arrays(np.asarray(y, float), np.asarray(v, float)); x1, y1, x, z, mas = q._cab(y, v, sg); x = x - sg * mas; return np.where((mas > 0)[:, None], q.sobre(x, y), np.stack([x, y, z], 1))
    def fre(q, y, v): return q._pun(y, v, 1)
    def gajo(q, sg): return lambda k, v: (lambda k, v: q.punto(np.arctan2(np.abs(k), q.x1(k, sg)), v) * np.stack([np.ones_like(k), np.where(k < 0, -1., 1.), np.ones_like(k)], 1))(*np.broadcast_arrays(np.asarray(k, float), np.asarray(v, float)))   # el frente (o la cola) por la fracción de manga k (−1 a 1) y v: los bordes de un parabrisas
    def tra(q, y, v): return q._pun(y, v, -1)
    def __call__(q, s, v): s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float)); m = np.abs(s); d = m > q.fin; m = np.where(d, 2 * q.fin - m, m); P = q.punto(np.interp(m, q.ts, q.ta), v); P[:, 1] *= np.where((s < 0) != d, -1, 1); return P
    def _s(q, x1, y1): return np.interp(np.arctan2(np.abs(y1), x1), q.ta, q.ts)
    def deX(q, P): P = np.array(P, float); x1, y1, *_ = q._lat(P[:, 0], P[:, 1]); return np.stack([q._s(x1, y1), P[:, 1]], 1)   # contorno dado en (x, alto) → (s, v)
    def deY(q, P, sg=1): P = np.array(P, float); x1, y1, *_ = q._cab(P[:, 0], P[:, 1], sg); s = q._s(x1, y1); return np.stack([np.where(P[:, 0] < 0, (-s if sg > 0 else 2 * q.fin - s), s), P[:, 1]], 1)
