# Taller de afuera · lo que al banco de los muebles (../muebles/taller.py) le faltaba para camiones, máquinas y galpones: pieles curvas recortadas, ruedas y chapas.
# Ejes: x hacia adelante (el frente de todo vehículo mira a +x), y a la izquierda, z arriba. Al exportar quedan los del motor: +x adelante, y arriba.
import sys, math, numpy as np
from pathlib import Path
AQUI = Path(__file__).resolve().parent; sys.path.insert(0, str(AQUI.parent / 'muebles'))
from taller import *   # Taller, uni, rr, elipse, redondear, camino, curva, suave, mat, pi, sen, cos, V
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector

def ccw(P): P = np.array(P, float); return P if np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) > 0 else P[::-1]
def simple(P, tol):   # el mismo contorno con menos puntos (Douglas-Peucker, cerrado)
    P = np.array(P, float); i = int(np.argmax(np.linalg.norm(P - P[0], axis=1)))
    def rec(a, b, Q):
        if b - a < 2: return []
        d = Q[b] - Q[a]; L = max(np.linalg.norm(d), 1e-9); q = Q[a + 1:b] - Q[a]; h = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / L; k = int(np.argmax(h)); return rec(a, a + 1 + k, Q) + [a + 1 + k] + rec(a + 1 + k, b, Q) if h[k] > tol else []
    R = np.vstack([P, P[:1]]); K = [0] + rec(0, i, R) + [i] + rec(i, len(P), R); K = K if len(K) > 2 else [0, i // 2, i]; return P[K]
def afuera(P):   # hacia dónde se corre cada punto del contorno para que la franja salga pareja (contorno en contra de las agujas)
    e = uni(np.roll(P, -1, 0) - P); nd = np.stack([e[:, 1], -e[:, 0]], 1); m = uni(nd + np.roll(nd, 1, 0)); return m / np.maximum(.35, np.sum(m * nd, 1))[:, None]
def adentro(Q, P):   # qué puntos caen adentro del contorno
    Q = np.atleast_2d(Q); x, y = Q[:, :1], Q[:, 1:2]; a, b = P, np.roll(P, -1, 0); c = (a[:, 1] > y) != (b[:, 1] > y)
    with np.errstate(divide='ignore', invalid='ignore'): h = x < (b[:, 0] - a[:, 0]) * (y - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0]
    return np.sum(c & h, 1) % 2 == 1
def lejos_de(Q, P, d):   # cuáles están a más de d del contorno
    a, b = P, np.roll(P, -1, 0); ab = b - a; L = np.maximum(np.sum(ab * ab, 1), 1e-12); t = np.clip(((Q[:, None] - a) * ab).sum(2) / L, 0, 1); return np.linalg.norm(Q[:, None] - a - t[..., None] * ab, axis=2).min(1) > d

class Banco(Taller):
    redondo = False
    def _corre(s): return V(0, 0)
    # ---------- piel: un pedazo de una superficie curva, recortado con cualquier forma y con agujeros ----------
    def piel(s, f, cont, zona, huecos=(), r=.007, hondo=.018, luz=.008, zb=None, des=0, da=False, canto_h=None, tol=None, ang=None, uv=None, junta=False, malla=0, guias=(), sigue=None):
        """f(u, v): puntos de la superficie (vectorizada). cont y huecos: contornos en (u, v), en metros. Donde la superficie dobla se agregan puntos; donde es plana, no.
        De cerca el borde se redondea (r), se mete para adentro (hondo) y deja media junta (luz): así dos chapas vecinas se leen como dos chapas. des: corrida hacia afuera. da: dar vuelta la cara. canto_h: igual, para los agujeros (r, hondo). junta: a media distancia, su línea pintada. malla: en un paño grande, un punto cada tantos metros, así el reflejo corre parejo. guias: líneas en (u, v) por donde tienen que pasar los triángulos (un filo, el arranque de un canto redondo). sigue: qué puntos del borde continúan en otra piel (ahí no hay canto ni junta)."""
        if s.q: r = hondo = luz = 0; canto_h = (0, 0)
        rh, hh = canto_h or (r, hondo); e = 1e-3; sg = -1 if da else 1; tol = tol or (.004, .012, .05)[s.q]; ca = cos(math.radians(ang or (24, 38, 60)[s.q]))
        def sup(Q, d=0): Q = np.asarray(Q, float); u, v = Q[:, 0], Q[:, 1]; n = uni(np.cross(f(u + e, v) - f(u - e, v), f(u, v + e) - f(u, v - e))) * sg; return f(u, v) + n * (des + d), n
        def dobla(a, b):   # qué lados se despegan de la superficie
            pa, na = sup(a); pb, nb = sup(b); pm, _ = sup((a + b) / 2); return np.linalg.norm(pm - (pa + pb) / 2, axis=1) / tol + np.maximum(0, (1 - np.sum(na * nb, 1)) / (1 - ca)) * (np.linalg.norm(pa - pb, axis=1) > .02)
        def denso(P):
            P = ccw(P) if not s.q else simple(ccw(P), (0, .006, .05)[s.q])
            if malla and s.q < 2: g = malla * (1.1, 2.4)[s.q]; P = np.array([p + (n - p) * k / t for p, n in zip(P, np.roll(P, -1, 0)) for t in [max(1, int(np.linalg.norm(n - p) / g + .5))] for k in range(t)])
            for _ in range(6):
                w = dobla(P, np.roll(P, -1, 0)) > 1
                if not w.any(): break
                P = np.array([q for p, n, x in zip(P, np.roll(P, -1, 0), w) for q in ((p, (p + n) / 2) if x else (p,))])
            return P
        C = denso(cont); q_ = np.ones((len(C), 1)) if sigue is None else 1. - np.asarray(sigue(*C.T), float)[:, None]; C = C - afuera(C) * luz / 2 * q_; A = C - afuera(C) * r * q_; bor = [(A, C, afuera(C), r, hondo)]; P = [A]; H = []
        for h in huecos: q = denso(h); b = q + afuera(q) * rh; bor.append((b, q, -afuera(q), rh, hh)); P.append(b); H.append(b)
        E, i = [], 0
        for q in P: E += [(i + k, i + (k + 1) % len(q)) for k in range(len(q))]; i += len(q)
        X = np.concatenate(P); fijo = {tuple(sorted(x)) for x in E}
        if malla and s.q < 2:
            g = malla * (1, 2.2)[s.q]; lo, hi = A.min(0), A.max(0); M = np.array([(lo[0] + g * (i + .5 * (j % 2)), lo[1] + g * .87 * j) for j in range(1, int((hi[1] - lo[1]) / g / .87) + 1) for i in range(int((hi[0] - lo[0]) / g) + 2)]).reshape(-1, 2); M = M[adentro(M, A)] if len(M) else M
            for h in H: M = M[~adentro(M, h)] if len(M) else M
            for q in P: M = M[lejos_de(M, q, g * .42)] if len(M) else M
            for q in guias: M = M[lejos_de(M, np.array(q, float), g * .4)] if len(M) else M   # la malla deja lugar a la guía
            X = np.concatenate([X, M])
        for q in guias if s.q < 2 else ():
            q = np.array(q, float); k = adentro(q, A)
            for h in H: k &= ~adentro(q, h)
            for o in P: k &= lejos_de(q, o, .006)
            n_ = len(X); X = np.concatenate([X, q[k]]); w = np.where(k)[0]; E += [(n_ + a, n_ + a + 1) for a in range(len(w) - 1) if w[a + 1] == w[a] + 1]
        for vuelta in range(9):
            vs, _, fs, *_ = delaunay_2d_cdt([Vector(p) for p in X], E, [], 0, 1e-7); vs = np.array(vs, float)[:, :2]; fs = np.array(fs, int); c = vs[fs].mean(1); k = adentro(c, A)
            for h in H: k &= ~adentro(c, h)
            fs = fs[k]; L = np.array(sorted({tuple(sorted((int(t[i]), int(t[i - 1])))) for t in fs for i in range(3)} - fijo)).reshape(-1, 2)
            if not len(L) or vuelta == 8: break
            w = dobla(vs[L[:, 0]], vs[L[:, 1]]); L = L[np.argsort(-w)]; w = -np.sort(-w); nue = []; mk = (vs[L[:, 0]] + vs[L[:, 1]]) / 2; la = np.linalg.norm(vs[L[:, 0]] - vs[L[:, 1]], axis=1)
            for p, l, x in zip(mk, la, w):
                if x <= 1: break
                if all(math.hypot(*(p - q)) > .38 * l for q in nue): nue.append(p)
            nue = np.array(nue).reshape(-1, 2)
            for q in P: nue = nue[lejos_de(nue, q, .012)] if len(nue) else nue
            if not len(nue): break
            X = np.concatenate([X, nue])
        p, n = sup(vs); s._cose(p, n, fs, zona, vs if uv else None)
        if s.q == 1 and junta:   # a media distancia la junta va pintada: una línea oscura fina
            m = afuera(C) * .008; (pa, na), (pb, nb) = sup(C, .002), sup(C - m, .002); N = len(C); s._cose(np.vstack([pa, pb]), np.vstack([na, nb]), [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)], 'junta')
        if not s.q:
            for a, b, m, rr_, ho in bor:
                if rr_ + ho <= 0: continue
                p0, n0 = sup(a); p1, n1 = sup(b, -rr_); d = f(*(b + m * 2e-3).T) - f(*(b - m * 2e-3).T); d = uni(d - n1 * np.sum(d * n1, 1)[:, None]); R = [(p0, n0), (p1 - n1 * ho, d)] if rr_ and ho and not zb and ho < .03 else ([(p0, n0)] if rr_ else []) + [(p1, d)] + ([(p1 - n1 * ho, d)] if ho else []); N = len(a)   # junta: una sola franja que va del canto al fondo
                for (pa, na), (pb, nb), z in zip(R, R[1:], (zona, zb or zona) if rr_ else (zb or zona,)): s._cose(np.vstack([pa, pb]), np.vstack([na, nb]), [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N) if a is not A or q_[i, 0] + q_[(i + 1) % N, 0] > 0], z)
        return s
    def tira(s, f, G, zona, des=0, da=False):   # la misma superficie, por una grilla de (u, v): para los cantos muy cerrados
        G = np.array(G, float); a, b = G.shape[:2]; u, v = G.reshape(-1, 2).T; e = 1e-3; n = uni(np.cross(f(u + e, v) - f(u - e, v), f(u, v + e) - f(u, v - e))) * (-1 if da else 1); return s._cose(f(u, v) + n * des, n, [(i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1) for i in range(a - 1) for j in range(b - 1)], zona)
    def _cose(s, p, n, F, zona, uv=None):   # suma caras cuidando que cada una mire para donde miran sus normales
        F = [tuple(int(i) for i in t) for t in F]; F = [t if sum(np.cross(p[t[i]] - p[t[0]], p[t[i + 1]] - p[t[0]]) @ (n[t[0]] + n[t[i]] + n[t[i + 1]]) for i in range(1, len(t) - 1)) > 0 else t[::-1] for t in F]
        return s.pon(p, n, np.zeros((len(p), 2)) if uv is None else uv, F, zona)
    def franja(s, f, eje, ancho, zona, des=.002, cerrada=False, da=False):   # una línea pintada o pegada sobre una piel (molduras finas, burletes): eje en (u, v)
        E = np.array(eje, float); d = np.gradient(E, axis=0) if not cerrada else np.roll(E, -1, 0) - np.roll(E, 1, 0); m = uni(np.stack([d[:, 1], -d[:, 0]], 1)) * ancho / 2; a, b = E + m, E - m; e = 1e-3
        g = lambda Q: (lambda n: (f(*Q.T) + n * des, n))((-1 if da else 1) * uni(np.cross(f(Q[:, 0] + e, Q[:, 1]) - f(Q[:, 0] - e, Q[:, 1]), f(Q[:, 0], Q[:, 1] + e) - f(Q[:, 0], Q[:, 1] - e)))); (pa, na), (pb, nb) = g(a), g(b); N = len(E)
        return s._cose(np.vstack([pa, pb]), np.vstack([na, nb]), [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N if cerrada else N - 1)], zona)
    def plano_y(s, y): return lambda x, z: np.stack([x, np.full_like(x, y), z], 1)   # una chapa plana de costado, para «piel» (mira a +y con da=True)
    def plano_x(s, x): return lambda y, z: np.stack([np.full_like(y, x), y, z], 1)   # y una de frente
    # ---------- rueda de camión: cubierta con su dibujo, llanta, disco con ventanas, tuercas y maza. y: medio de la cubierta; mira hacia +y ----------
    def rueda(s, x, y, z=.52, R=.52, an=.30, tipo='trasera', doble=0, rl=.29, zona='llanta', tuercas=10):
        """tipo: trasera (disco hundido), libre (disco hacia afuera, la de adelante) o arrastre (la de un semirremolque). doble: si va otra al lado, de adentro, a cuántos metros. rl: radio de la llanta"""
        k = rl / .29; H_ = R - rl
        h, L = an / 2, (28, 14, 8)[s.q]
        with s.en(x, y, z, rx=-pi / 2):   # el eje del torno queda mirando a +y
            if s.q == 0: pf = [(rl, h - .035), (rl + H_ * .2, h - .008), (rl + H_ * .57, h + .004), (R - .024, h - .010), (R, h - .05), (R, -h + .05), (rl + H_ * .57, -h)]
            elif s.q == 1: pf = [(rl, h - .03), (rl + H_ * .5, h + .003), (R - .01, h - .02), (R, h - .05), (R, -h + .05), (rl + H_ * .57, -h)]
            else: pf = [(rl, h - .02), (R - .02, h), (R, h - .05), (R, -h)]
            s._goma(pf[::-1], L, R, h)
            if doble and s.medio: s._goma([(q[0], q[1] - doble) for q in ((rl + H_ * .57, -h), (R, -h + .05), (R, h - .05), (rl + H_ * .5, h))], (14, 8)[s.q], R, h)
            if s.q == 2: s.torno([(rl, h - .02), (0, h + (.03 if tipo == 'libre' else -.05))], zona, L); return s
            f = {'trasera': [(.299, h - .006), (.283, h - .014), (.268, h - .10), (.258, h - .155), (.13, h - .15)], 'libre': [(.299, h - .006), (.283, h - .014), (.262, h - .054), (.215, h + .012), (.13, h + .018)], 'arrastre': [(.299, h - .006), (.283, h - .014), (.262, h - .10), (.215, h - .066), (.13, h - .06)]}[tipo]; kk = min(1, k); f = [(r * k, h - (h - y_) * kk) for r, y_ in f]
            s.torno(f if s.fino else [f[0], f[2], f[-1]], zona, (20, 12)[s.q], ang=50); zb, rm = f[-1][1], .165 * k
            maza = {'trasera': [(.128, zb), (.120, zb + .105), (.10, zb + .122), (0, zb + .124)], 'libre': [(.128, zb), (.118, zb + .045), (.09, zb + .062), (0, zb + .066)], 'arrastre': [(.118, zb), (.110, zb + .078), (.09, zb + .09), (0, zb + .092)]}[tipo]; maza = [(r * k, zb + (y_ - zb) * kk) for r, y_ in maza]; s.torno(maza if s.fino else [maza[0], maza[-2], maza[-1]], 'acero' if tipo == 'trasera' else 'galva', (12, 10)[s.q], ang=40)
            if s.fino:
                for i in range(tuercas):   # ventanas del disco y tuercas
                    a = 2 * pi * (i + .5) / tuercas; c, q = cos(a), sen(a); r0 = {'trasera': .238, 'libre': .236, 'arrastre': .237}[tipo] * k; z0 = np.interp(r0, [p[0] for p in f[::-1]], [p[1] for p in f[::-1]]); r1 = r0 + .01; z1 = np.interp(r1, [p[0] for p in f[::-1]], [p[1] for p in f[::-1]]); pe = (z1 - z0) / (r1 - r0); w = [(math.cos(t) * .017 * k, math.sin(t) * .026 * k) for t in np.arange(6) * pi / 3]
                    s.pon([((r0 + u) * c - v * q, (r0 + u) * q + v * c, z0 + pe * u + .0025) for u, v in w], np.tile(uni(V(-pe * c, -pe * q, 1)), (6, 1)), np.zeros((6, 2)), [tuple(range(6))], 'hueco')
                    a = 2 * pi * i / tuercas; s.torno([(.017 * kk, zb - .002), (.016 * kk, zb + .025 * kk), (0, zb + .027 * kk)], 'cromo', 5, ang=60, cx=rm * cos(a), cy=rm * sen(a))
        return s
    def _goma(s, pf, L, R, h):   # uv: metros recorridos desde el medio de la banda (de ahí salen los surcos, los tacos y los anillos) y paso par o impar
        K = len(pf); d = [uni(V(pf[i + 1][1] - pf[i][1], -(pf[i + 1][0] - pf[i][0]))) for i in range(K - 1)]; nr = [uni((d[i - 1] if i else d[0]) + (d[i] if i < K - 1 else d[-1])) for i in range(K)]; lp = largo(np.array(pf, float)); j0 = max(range(K - 1), key=lambda i: min(pf[i][0], pf[i + 1][0]) + abs(pf[i + 1][1] - pf[i][1])); u = lp - (lp[j0] + lp[j0 + 1]) / 2; P, N, U, F = [], [], [], []
        for i, ((r, y), n) in enumerate(zip(pf, nr)):
            for j in range(L + 1): t = 2 * pi * j / L; P.append((r * cos(t), r * sen(t), y)); N.append((n[0] * cos(t), n[0] * sen(t), n[1])); U.append((u[i] * .1425 / h, j % 2))
        for i in range(K - 1): F += [(i * (L + 1) + j, i * (L + 1) + j + 1, (i + 1) * (L + 1) + j + 1, (i + 1) * (L + 1) + j) for j in range(L)]
        return s._cose(np.array(P), np.array(N), F, 'goma', np.array(U, float))
    def calco(s, eje, alto, zona, uv):   # un calco sobre una pared: eje = del borde izquierdo al derecho (por abajo), visto de frente; uv = pedazo de su lugar en la lámina
        a, b = V(*eje[0]), V(*eje[1]); u = V(0, 0, alto); n = uni(np.cross(b - a, u)); return s.pon([a, b, b + u, a + u], np.tile(n, (4, 1)), [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])], [(0, 1, 2, 3)], zona)
    def costado(s, P, y0, y1, zona, r=0, n=1, **k):   # un contorno visto de costado (x, alto), con espesor de y0 a y1
        with s.en(rx=pi / 2): s.placa(np.array(P, float), -max(y0, y1), -min(y0, y1), zona, r=r, n=n, **k)
        return s
    def cilindro(s, a, b, r, zona='negro', vastago='cromo', f=.56, ojo=None):   # cilindro hidráulico: camisa, vástago y los ojos con su perno
        a, b = np.array(a, float), np.array(b, float); m = a + (b - a) * f; s.cilen(a, m, r, zona, 12, .01); s.cilen(m - (b - a) * .02, b, r * .55, vastago, 10, 0)
        if s.fino: s.cilen(m - uni(b - a) * .16, m + uni(b - a) * .02, r * 1.14, zona, 12, .01)
        if ojo and s.medio:
            for q in (a, b): s.cilen(q - V(0, ojo, 0), q + V(0, ojo, 0), r * .8, 'acero', 10, .006)
        return s
    # ---------- perfiles de acero: doble T, U, tubo, a lo largo de un camino ----------
    def perfil_i(s, C, h, b, zona, alma=.014, ala=.018, **k): w, a = b / 2, alma / 2; H = h / 2; return s.barrido(C, [(-w, -H), (w, -H), (w, -H + ala), (a, -H + ala), (a, H - ala), (w, H - ala), (w, H), (-w, H), (-w, H - ala), (-a, H - ala), (-a, -H + ala), (-w, -H + ala)] if s.medio else [(-w, -H), (w, -H), (w, H), (-w, H)], zona, **k)
    def perfil_u(s, C, h, b, zona, e=.01, lado=1, **k): H = h / 2; P = [(0, -H), (b, -H), (b, -H + e), (e, -H + e), (e, H - e), (b, H - e), (b, H), (0, H)] if s.medio else [(0, -H), (b, -H), (b, H), (0, H)]; return s.barrido(C, [(x * lado, y) for x, y in P], zona, **k)
