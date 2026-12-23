# Taller de muebles · el banco de carpintería. Geometría por guion, en metros. Ejes de Blender: x a la derecha, y al fondo (el frente mira a -y), z arriba.
# Cada forma sale con sus normales exactas (un canto de 2 mm redondeado cuesta 44 triángulos y agarra la luz como uno de verdad) y con la textura en metros.
# El mismo guion arma tres detalles: q = 0 de cerca, 1 a media distancia, 2 de lejos (sin cantos ni tornillos).
import math, bpy, numpy as np   # mathutils llega con bpy
from contextlib import contextmanager
from mathutils.geometry import tessellate_polygon
from mathutils import Vector
pi, sen, cos = math.pi, math.sin, math.cos
V = lambda *a: np.array(a, float)
uni = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

# ---------- contornos planos (listas de puntos en contra de las agujas) ----------
def rr(w, d, r=.02, n=4, cx=0, cy=0):   # rectángulo de esquinas redondas; r puede ser uno o cuatro (abajo-der, arriba-der, arriba-izq, abajo-izq)
    R = [r] * 4 if np.isscalar(r) else list(r); P = []; C = [(1, -1, -pi / 2), (1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi)]
    for (sx, sy, a0), q in zip(C, R):
        if q <= 1e-6: P.append((cx + sx * w / 2, cy + sy * d / 2)); continue
        for i in range(n + 1): a = a0 + pi / 2 * i / n; P.append((cx + sx * (w / 2 - q) + q * cos(a), cy + sy * (d / 2 - q) + q * sen(a)))
    return np.array(P)
def elipse(w, d, n=32, e=2, cx=0, cy=0):   # e = 2 elipse; más alto, más cuadrada (superelipse)
    a = np.arange(n) * 2 * pi / n; c, s = np.cos(a), np.sin(a); return np.stack([cx + w / 2 * np.sign(c) * abs(c) ** (2 / e), cy + d / 2 * np.sign(s) * abs(s) ** (2 / e)], 1)
def redondear(P, r, n=4):   # redondea las esquinas de un polígono cualquiera (r uno solo o uno por esquina)
    P = np.array(P, float); N = len(P); R = [r] * N if np.isscalar(r) else r; out = []
    for i in range(N):
        a, b, c = P[i - 1], P[i], P[(i + 1) % N]; u, v = uni(a - b), uni(c - b); co = float(np.clip(u @ v, -1, 1)); t = math.acos(co)
        if R[i] < 1e-6 or t > pi - .02: out.append(b); continue
        L = min(R[i] / math.tan(t / 2), .49 * np.linalg.norm(a - b), .49 * np.linalg.norm(c - b)); q = L * math.tan(t / 2); o = b + uni(u + v) * q / sen(t / 2)
        p0, p1 = b + u * L - o, b + v * L - o; A = math.atan2(p0[1], p0[0]); B = math.atan2(p1[1], p1[0]); D = (B - A + pi) % (2 * pi) - pi
        for k in range(n + 1): w = A + D * k / n; out.append(o + q * V(cos(w), sen(w)))
    return np.array(out)
def camino(P, r=0, n=4, cerrado=False):   # línea en el espacio con las esquinas en curva
    P = [np.array(p, float) for p in P]; N = len(P); out = []
    for i in range(N):
        if (not cerrado and i in (0, N - 1)) or r <= 1e-6: out.append(P[i]); continue
        a, b, c = P[i - 1], P[i], P[(i + 1) % N]; u, v = uni(a - b), uni(c - b); t = math.acos(float(np.clip(u @ v, -1, 1)))
        if t > pi - .02: out.append(b); continue
        L = min(r / math.tan(t / 2), .49 * np.linalg.norm(a - b), .49 * np.linalg.norm(c - b)); q = L * math.tan(t / 2); o = b + uni(u + v) * q / sen(t / 2); e1 = uni(b + u * L - o); e2 = uni((b + v * L - o) - e1 * ((b + v * L - o) @ e1)); D = pi - t
        for k in range(n + 1): w = D * k / n; out.append(o + q * (e1 * cos(w) + e2 * sen(w)))
    return np.array(out)
def curva(P, n=16, cerrado=False):   # curva suave que pasa por los puntos (Catmull-Rom)
    P = np.array(P, float); N = len(P); T = N if cerrado else N - 1; out = []
    g = (lambda i: P[i % N]) if cerrado else (lambda i: P[min(N - 1, max(0, i))])
    M = max(2, n); per = M / T
    for k in range(M + (0 if cerrado else 1)):
        x = k / per; i = min(T - 1, int(x)); t = x - i; a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def curva_en(P, ts): Q = curva(P, 240); x = np.linspace(0, 1, len(Q)); return np.stack([np.interp(ts, x, Q[:, k]) for k in range(3)], 1)   # la misma curva, en los lugares que se piden
def suave(x, X, Y):   # valor entre puntos dados, con la curva redonda (Hermite monótona: no se pasa de largo)
    X, Y = np.array(X, float), np.array(Y, float); h = np.diff(X); m = np.diff(Y) / h; d = np.zeros(len(X)); d[0], d[-1] = m[0], m[-1]
    for i in range(1, len(X) - 1): d[i] = 0 if m[i - 1] * m[i] <= 0 else 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / m[i - 1] + (h[i] + 2 * h[i - 1]) / m[i])
    x = np.clip(x, X[0], X[-1]); i = np.clip(np.searchsorted(X, x, 'right') - 1, 0, len(X) - 2); t = (x - X[i]) / h[i]
    return (2 * t ** 3 - 3 * t ** 2 + 1) * Y[i] + (t ** 3 - 2 * t ** 2 + t) * h[i] * d[i] + (-2 * t ** 3 + 3 * t ** 2) * Y[i + 1] + (t ** 3 - t ** 2) * h[i] * d[i + 1]
def reparte(P, n, vivo=.5):   # el mismo contorno cerrado con n puntos: parte según el largo y parte (vivo) según cuánto dobla, así las curvas salen redondas
    P = np.array(P, float); d = np.roll(P, -1, 0) - P; L = np.linalg.norm(d, axis=1); t = d / L[:, None]; g = np.arccos(np.clip(np.sum(t * np.roll(t, 1, 0), 1), -1, 1)); g = (g + np.roll(g, -1)) / 2; w = np.concatenate([[0], np.cumsum((1 - vivo) * L / L.sum() + vivo * g / g.sum())]); x = np.arange(n) / n * w[-1]; Q = np.vstack([P, P[:1]]); return np.stack([np.interp(x, w, Q[:, k]) for k in range(P.shape[1])], 1)
def largo(P, cerrado=False): d = np.linalg.norm(np.diff(np.vstack([P, P[:1]]) if cerrado else P, axis=0), axis=1); return np.concatenate([[0], np.cumsum(d)])

def mat(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):   # primero escala, después gira (x, y, z) y al final corre
    cx, sx, cy, sy, cz, sz = cos(rx), sen(rx), cos(ry), sen(ry), cos(rz), sen(rz); M = np.eye(4); S = np.diag([s] * 3 if np.isscalar(s) else s)
    M[:3, :3] = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ S; M[:3, 3] = (x, y, z); return M

class Taller:
    redondo = True   # lo redondo se ve de muy cerca: más lados (lo de afuera, que se mira desde más lejos, lo apaga)
    def __init__(s, q=0, semilla=7): s.q = q; s.partes = []; s.T = np.eye(4); s.az = np.random.default_rng(semilla)
    # ---------- detalle ----------
    def n(s, k, m=1): return max(m, int(round(k * (1, .5, .3)[s.q])))                    # cuántos tramos lleva una curva
    def lados(s, k): return max((6, 5, 4)[s.q], int(round(k * (1, .6, .4)[s.q])))         # cuántos lados lleva un caño
    @property
    def fino(s): return s.q == 0                                                         # tornillos, costuras, cables: solo de cerca
    @property
    def medio(s): return s.q < 2
    def canto(s, r): return 0 if r * 1000 < (0, 6, 25)[s.q] else r                        # de lejos, un canto de 2 mm no se ve
    # ---------- lugar ----------
    @contextmanager
    def en(s, *a, **k): T = s.T; s.T = T @ mat(*a, **k); yield s; s.T = T
    @contextmanager
    def espejo(s, eje=0):   # lo que se arma adentro sale también del otro lado
        n = len(s.partes); T = s.T; yield s; M = np.eye(4); M[eje, eje] = -1; W = T @ M @ np.linalg.inv(T)
        for v, nr, uv, f, z in s.partes[n:]: s.partes.append((v @ W[:3, :3].T + W[:3, 3], nr @ W[:3, :3].T, uv, [t[::-1] for t in f], z))
    def pon(s, v, nr, uv, f, zona):   # suma una parte ya armada: vértices, normales, textura (m), caras y zona
        T = s.T; N = uni(np.asarray(nr, float) @ np.linalg.inv(T[:3, :3])); f = [tuple(int(i) for i in t) for t in f]
        if np.linalg.det(T[:3, :3]) < 0: f = [t[::-1] for t in f]
        s.partes.append((np.asarray(v, float) @ T[:3, :3].T + T[:3, 3], N, np.asarray(uv, float), f, zona)); return s
    def azar(s, a=0, b=1): return float(s.az.uniform(a, b))
    def _corre(s): return V(s.azar(-.8, .8), s.azar(-.8, .8))                              # cada tabla con su propio pedazo de veta
    # ---------- caja con cantos redondeados ----------
    def caja(s, x0, y0, z0, x1, y1, z1, zona, r=.0015, n=1, veta='x', sin=''):   # veta: eje de la fibra; sin: caras que no se ven ('-z +y')
        a = V(min(x0, x1), min(y0, y1), min(z0, z1)); b = V(max(x0, x1), max(y0, y1), max(z0, z1)); h = (b - a) / 2; c = (a + b) / 2; r = min(s.canto(r), h.min() * .98); n = s.n(n) if n > 1 else 1; ve = 'xyz'.index(veta); co = s._corre()
        fuera = {(1 if q[0] == '+' else -1, 'xyz'.index(q[1])) for q in sin.split()}; VV, NN, UV, F = [], [], [], []
        def uvde(p, ax): o = [k for k in range(3) if k != ax]; u = ve if ve != ax else o[0]; w = [k for k in o if k != u][0]; return (p[u] + co[0], p[w] + co[1])
        def pt(p, d): VV.append(p); NN.append(d); UV.append(uvde(p, int(np.argmax(np.abs(d) + V(2e-6, 1e-6, 0))))); return len(VV) - 1
        if r <= 0:
            for ax in range(3):
                for sg in (-1, 1):
                    if (sg, ax) in fuera: continue
                    o = [(ax + 1) % 3, (ax + 2) % 3]; d = np.zeros(3); d[ax] = sg; k = []
                    for (i, j) in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p = c.copy(); p[ax] += sg * h[ax]; p[o[0]] += i * h[o[0]]; p[o[1]] += j * h[o[1]]; k.append(pt(p, d))
                    F.append(k if sg > 0 else k[::-1])
            return s.pon(VV, NN, UV, F, zona)
        S = lambda i: sen(pi / 2 * i / n); I = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    sg = V(sx, sy, sz)
                    for i in range(n + 1):
                        for j in range(n + 1 - i): k = n - i - j; d = uni(V(S(i), S(j), S(k))) * sg; I[sx, sy, sz, i, j, k] = pt(c + sg * (h - r) + d * r, d)
                    par = sx * sy * sz > 0
                    for i in range(n):
                        for j in range(n - i):
                            k = n - i - j; t = [I[sx, sy, sz, i, j, k], I[sx, sy, sz, i + 1, j, k - 1], I[sx, sy, sz, i, j + 1, k - 1]]; F.append(t if par else t[::-1])
                            if k > 1: t = [I[sx, sy, sz, i + 1, j, k - 1], I[sx, sy, sz, i + 1, j + 1, k - 2], I[sx, sy, sz, i, j + 1, k - 1]]; F.append(t if par else t[::-1])
        for ax in range(3):
            o = [(ax + 1) % 3, (ax + 2) % 3]
            for sa in (-1, 1):
                for sb in (-1, 1):
                    def g(e, m): q = [0, 0, 0]; sg = [0, 0, 0]; q[o[0]] = n - m; q[o[1]] = m; sg[ax] = e; sg[o[0]] = sa; sg[o[1]] = sb; return I[(*sg, *q)]
                    for t in range(n): k = [g(-1, t), g(1, t), g(1, t + 1), g(-1, t + 1)]; F.append(k if sa * sb < 0 else k[::-1])
            for sg in (-1, 1):
                if (sg, ax) in fuera: continue
                k = []
                for (i, j) in ((-1, -1), (1, -1), (1, 1), (-1, 1)): q = [0, 0, 0]; e = [0, 0, 0]; q[ax] = n; e[ax] = sg; e[o[0]] = i; e[o[1]] = j; k.append(I[(*e, *q)])
                F.append(k if sg > 0 else k[::-1])
        return s.pon(VV, NN, UV, F, zona)
    def tabla(s, cx, cy, cz, w, d, h, zona, **k): return s.caja(cx - w / 2, cy - d / 2, cz - h / 2, cx + w / 2, cy + d / 2, cz + h / 2, zona, **k)   # igual, por el centro
    # ---------- placa: un contorno con espesor (tapas de mesa, frentes, bases) ----------
    def placa(s, P, z0, z1, zona, r=.0015, n=1, canto=None, veta='x', sin='', chaflan=None):   # canto: zona del borde, si es otra que la de las caras; chaflan: (cuánto se mete, cuánto sube) el borde de abajo, para que la tapa se vea fina
        P = np.array(P, float); A = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) / 2; P = P if A > 0 else P[::-1]; r = min(s.canto(r), (z1 - z0) * .49); n = s.n(n) if n > 1 else 1; N = len(P); co = s._corre(); cz = canto or zona
        e = uni(np.roll(P, -1, 0) - P); nd = np.stack([e[:, 1], -e[:, 0]], 1); na = np.roll(nd, 1, 0); m = uni(nd + na); k = np.maximum(.35, np.sum(m * nd, 1)); duro = np.sum(nd * na, 1) < cos(math.radians(50)); L = largo(P, True)
        uvt = lambda Q: np.stack([Q[:, 0], Q[:, 1]] if veta == 'x' else [Q[:, 1], Q[:, 0]], 1) + co; C = P - m * (r / k)[:, None]; C0 = P - m * (chaflan[0] / k)[:, None] if chaflan else C
        tri = [tuple(t) for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in C]])]; tri = [t if (C[t[1]] - C[t[0]])[0] * (C[t[2]] - C[t[0]])[1] - (C[t[1]] - C[t[0]])[1] * (C[t[2]] - C[t[0]])[0] > 0 else t[::-1] for t in tri]
        if '+z' not in sin: s.pon(np.column_stack([C, np.full(N, z1)]), np.tile([0, 0, 1.], (N, 1)), uvt(C), tri, zona)
        if '-z' not in sin: s.pon(np.column_stack([C0, np.full(N, z0)]), np.tile([0, 0, -1.], (N, 1)), uvt(C0), [t[::-1] for t in tri], zona)
        ring = [(r * (1 - sen(pi / 2 * i / n)), z0 + r * (1 - cos(pi / 2 * i / n)), sen(pi / 2 * i / n), -cos(pi / 2 * i / n)) for i in range(n + 1)] if r > 0 else [(0, z0, 1, 0)]
        arriba_ = [(d, z0 + z1 - z, a, -b) for d, z, a, b in ring[::-1]]
        if chaflan: q = math.hypot(*chaflan); ring = [(chaflan[0], z0, chaflan[1] / q, -chaflan[0] / q), (0, z0 + chaflan[1], chaflan[1] / q, -chaflan[0] / q), (0, z0 + chaflan[1], 1, 0)]
        ring = ring + arriba_; VV, NN, UV, F = [], [], [], []   # el borde: de la cara de abajo a la de arriba, con las dos puntas redondeadas
        for i in range(N):
            j = (i + 1) % N; b = len(VV)
            for (d, z, a, bz) in ring:
                for q, nq in ((i, nd[i] if duro[i] else m[i]), (j, nd[i] if duro[j] else m[j])): p = P[q] - m[q] * (d / k[q]); VV.append((p[0], p[1], z)); NN.append((nq[0] * a, nq[1] * a, bz)); UV.append((L[i + (q != i)] + co[0], z + d + co[1]))
            for t in range(len(ring) - 1): F.append((b + 2 * t, b + 2 * t + 1, b + 2 * t + 3, b + 2 * t + 2))
        return s.pon(VV, NN, UV, F, cz)
    # ---------- barrido: un perfil que recorre un camino (patas, marcos, apoyabrazos) ----------
    def barrido(s, C, perfil, zona, cerrado=False, arriba=(0, 0, 1), escala=None, giro=None, tapas=True, ang=40, punta=0):   # escala: (ancho, alto) por punto; punta: redondea las puntas (m), una medida o (arranque, final); tapas: igual, qué puntas se cierran
        C = np.array(C, float); M = len(C); pf = np.array(perfil, float); A = np.sum(pf[:, 0] * np.roll(pf[:, 1], -1) - np.roll(pf[:, 0], -1) * pf[:, 1]); pf = pf if A > 0 else pf[::-1]; K = len(pf)
        if cerrado: d = uni(np.roll(C, -1, 0) - C); tg = uni(d + np.roll(d, 1, 0))
        else: d = uni(np.diff(C, axis=0)); tg = np.vstack([d[:1], uni(d[1:] + d[:-1]), d[-1:]]) if M > 2 else np.vstack([d, d])
        up = np.array(arriba, float); U = np.zeros_like(C); u = up - tg[0] * (up @ tg[0]); u = uni(u if np.linalg.norm(u) > 1e-4 else np.cross(tg[0], V(1, 0, 0) if abs(tg[0][0]) < .9 else V(0, 1, 0)))
        for i in range(M): u = uni(u - tg[i] * (u @ tg[i])); U[i] = u
        if cerrado:   # el giro que sobra al cerrar la vuelta se reparte
            u = uni(U[-1] - tg[0] * (U[-1] @ tg[0])); w = math.atan2(np.cross(u, U[0]) @ tg[0], u @ U[0])
            for i in range(M): a = w * i / M; U[i] = U[i] * cos(a) + np.cross(tg[i], U[i]) * sen(a)
        if giro is not None:
            for i in range(M): a = giro(i / (M - 1)) if callable(giro) else giro[i]; U[i] = U[i] * cos(a) + np.cross(tg[i], U[i]) * sen(a)
        X = np.cross(U, tg); E = np.ones((M, 2)) if escala is None else np.array([escala(i / (M - 1)) if callable(escala) else escala[i] for i in range(M)], float).reshape(M, -1) * np.ones((1, 2))
        e = uni(np.roll(pf, -1, 0) - pf); nd = np.stack([e[:, 1], -e[:, 0]], 1); na = np.roll(nd, 1, 0); m = uni(nd + na); duro = np.sum(nd * na, 1) < cos(math.radians(ang)); lp = largo(pf, True); lc = largo(C, cerrado); co = s._corre()
        j0 = int(np.argmax(duro)) if duro.any() else 0; col = []   # columnas: punto del perfil, normal y v; en una esquina viva van dos
        for t in range(K + 1):
            j = (j0 + t) % K; v = (lp[j] - lp[j0]) % lp[K] if t < K else lp[K]
            if not duro[j]: col.append((j, m[j], v))
            else: col += ([(j, na[j], v)] if t else []) + ([(j, nd[j], v)] if t < K else [])
        W = len(col); filas = [(i, 1, lc[i], 0, 0) for i in range(M)] + ([(0, 1, lc[M], 0, 0)] if cerrado else []); pu = [0, 0] if cerrado or s.q == 2 else [punta, punta] if np.isscalar(punta) else list(punta); ta = [tapas, tapas] if isinstance(tapas, bool) else list(tapas)
        k_ = s.n(3); P0 = lambda r: [(cos(pi / 2 * k / k_), r * sen(pi / 2 * k / k_), sen(pi / 2 * k / k_)) for k in range(1, k_ + 1)]
        if pu[0]: filas = [(0, f, -u, -w, -u) for f, u, w in P0(pu[0])[::-1]] + filas
        if pu[1]: filas = filas + [(M - 1, f, lc[-1] + u, w, u) for f, u, w in P0(pu[1])]
        VV, NN, UV, F = [], [], [], []
        for (i, f, u, w, cor) in filas:
            f = max(f, .02)
            for (j, q, v) in col: VV.append(C[i] + tg[i] * cor + X[i] * pf[j, 0] * E[i, 0] * f + U[i] * pf[j, 1] * E[i, 1] * f); NN.append(uni(X[i] * q[0] * E[i, 1] + U[i] * q[1] * E[i, 0]) * math.sqrt(max(0, 1 - w * w)) + tg[i] * w); UV.append((u + co[0], v + co[1]))
        for i in range(len(filas) - 1):
            for j in range(W - 1):
                if col[j][0] != col[j + 1][0]: a = i * W + j; F.append((a, a + 1, a + W + 1, a + W))
        s.pon(VV, NN, UV, F, zona)
        if any(ta) and not cerrado:
            tri = [tuple(t) for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in pf]])]; tri = [t if (pf[t[1]] - pf[t[0]])[0] * (pf[t[2]] - pf[t[0]])[1] - (pf[t[1]] - pf[t[0]])[1] * (pf[t[2]] - pf[t[0]])[0] > 0 else t[::-1] for t in tri]
            for i, sg in ((0, -1), (M - 1, 1)):
                e_ = sg > 0; f = .02 if pu[e_] else 1
                if not ta[e_]: continue
                Q = C[i] + tg[i] * sg * pu[e_] + np.outer(pf[:, 0] * E[i, 0] * f, X[i]) + np.outer(pf[:, 1] * E[i, 1] * f, U[i]); s.pon(Q, np.tile(tg[i] * sg, (K, 1)), pf + co, tri if sg > 0 else [t[::-1] for t in tri], zona)
        return s
    def tubo(s, C, r, zona, lados=12, **k): return s.barrido(C, elipse(2 * r, 2 * r, s.lados(lados)), zona, ang=95, **k)            # caño redondo
    def cano(s, C, w, h, zona, r=.003, **k): return s.barrido(C, rr(w, h, r, s.n(2)) if s.canto(r) else rr(w, h, 0), zona, **k)      # caño rectangular (w de costado, h hacia «arriba»)
    # ---------- torno: un perfil (radio, z) que gira ----------
    def torno(s, perfil, zona, lados=24, ang=35, cx=0, cy=0, vuelta=2 * pi, desde=0):   # de cerca, lo redondo de más de 7 cm no muestra las caras
        pf = [np.array(p, float) for p in perfil]; Rm = max(p[0] for p in pf); N = max(s.lados(lados), min(72, int(36 + 90 * Rm)) if s.redondo and s.fino and Rm >= .036 and vuelta > 6 else 0); K = len(pf); e = [uni(pf[i + 1] - pf[i]) for i in range(K - 1)]; nd = [V(q[1], -q[0]) for q in e]; fil = []; L = largo(np.array(pf))
        for i in range(K):
            a, b = nd[i - 1] if i else None, nd[i] if i < K - 1 else None
            if a is None or b is None: fil.append((i, b if a is None else a))
            elif a @ b < cos(math.radians(ang)): fil += [(i, a), (i, b)]
            else: fil.append((i, uni(a + b)))
        VV, NN, UV, F = [], [], [], []; W = N + 1; R0 = max(p[0] for p in pf); co = s._corre()
        for (i, q) in fil:
            for j in range(W): t = desde + vuelta * j / N; r, z = pf[i]; VV.append((cx + r * cos(t), cy + r * sen(t), z)); NN.append((q[0] * cos(t), q[0] * sen(t), q[1])); UV.append((R0 * vuelta * j / N + co[0], L[i] + co[1]))
        for i in range(len(fil) - 1):
            if fil[i][0] == fil[i + 1][0]: continue
            r0, r1 = pf[fil[i][0]][0], pf[fil[i + 1][0]][0]
            for j in range(N): a = i * W + j; F.append((a, a + W + 1, a + W) if r0 < 1e-6 else (a, a + 1, a + W) if r1 < 1e-6 else (a, a + 1, a + W + 1, a + W))
        return s.pon(VV, NN, UV, F, zona)
    def cil(s, cx, cy, z0, z1, r, zona, lados=20, b=.0015): b = min(s.canto(b), r * .5, abs(z1 - z0) * .4); return s.torno([(0, z0), (r - b, z0), (r, z0 + b), (r, z1 - b), (r - b, z1), (0, z1)] if b else [(0, z0), (r, z0), (r, z1), (0, z1)], zona, lados, cx=cx, cy=cy, ang=46 if b else 35)
    @contextmanager
    def hacia(s, a, b):   # adentro, z va del punto a al b (devuelve el largo)
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(np.linalg.norm(d)); d = d / L; T = np.eye(4); x = uni(np.cross(V(0, 0, 1), d)) if abs(d[2]) < .999 else V(1, 0, 0); T[:3, 0] = x; T[:3, 1] = np.cross(d, x); T[:3, 2] = d; T[:3, 3] = a; T0 = s.T; s.T = T0 @ T; yield L; s.T = T0
    def cilen(s, a, b, r, zona, lados=16, bisel=.001):   # cilindro entre dos puntos cualesquiera
        with s.hacia(a, b) as L: s.cil(0, 0, 0, L, r, zona, lados, bisel)
        return s
    # ---------- mallas sueltas con las normales promediadas ----------
    def malla(s, v, f, zona, uv=None, ang=40):   # uv: por vértice (m); si falta, se proyecta por la cara que mira
        v = np.asarray(v, float); f = [tuple(t) for t in f]; fn = []
        for t in f: p = v[list(t)]; fn.append(uni(sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(t) - 1))))
        inc = [[] for _ in v]; [inc[i].append((q, k)) for q, t in enumerate(f) for k, i in enumerate(t)]; co = s._corre() if uv is None else V(0, 0); cs = cos(math.radians(ang)); VV, NN, UV, I = [], [], [], {}; F = [list(t) for t in f]
        def peso(q, k): t = f[q]; p, a, b = v[t[k]], v[t[k - 1]], v[t[(k + 1) % len(t)]]; return math.acos(float(np.clip(uni(a - p) @ uni(b - p), -1, 1)))
        for i, L in enumerate(inc):
            W = [peso(q, k) for q, k in L]
            for (q, k) in L:
                n = uni(sum(w * fn[q2] for (q2, _), w in zip(L, W) if fn[q] @ fn[q2] >= cs) + 1e-12 * fn[q]); ax = int(np.argmax(np.abs(fn[q]) + V(2e-6, 0, 1e-6))); t = tuple(uv[i]) if uv is not None else (v[i][1 if ax == 0 else 0] + co[0], v[i][2 if ax != 2 else 1] + co[1]); key = (i, *np.round(n, 3), *(np.round(t, 5)))
                if key not in I: I[key] = len(VV); VV.append(v[i]); NN.append(n); UV.append(t)
                F[q][k] = I[key]
        return s.pon(VV, NN, UV, F, zona)
    def rejilla(s, G, zona, cu=False, cv=False, uv=None, voltea=False):   # superficie suave por una grilla de puntos G[i][j]; cu, cv: se cierra en esa dirección
        G = np.asarray(G, float); a, b = G.shape[:2]; f = []
        if uv is None:
            du = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).max(1))]); dv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2).max(0))]); uv = np.stack(np.meshgrid(du, dv, indexing='ij'), -1)
        uv = np.asarray(uv, float)
        if cu: G = np.concatenate([G, G[:1]]); uv = np.concatenate([uv, 2 * uv[-1:] - uv[-2:-1]]) if len(uv) == a else uv; a += 1
        if cv: G = np.concatenate([G, G[:, :1]], 1); uv = np.concatenate([uv, 2 * uv[:, -1:] - uv[:, -2:-1]], 1) if uv.shape[1] == b else uv; b += 1
        D = lambda A, c: np.concatenate([A[1:2] - (A[-2:-1] if c else A[:1]), A[2:] - A[:-2], (A[1:2] if c else A[-1:]) - A[-2:-1]])   # normales por diferencias, cerrando la vuelta: así la costura no se ve
        N = np.cross(D(G, cu), np.swapaxes(D(np.swapaxes(G, 0, 1), cv), 0, 1)); L = np.linalg.norm(N, axis=2)
        for i, j in zip(*np.where(L < 1e-12)): N[i, j] = N[1 if i == 0 else a - 2].sum(0) if i in (0, a - 1) else N[:, 1 if j == 0 else b - 2].sum(0)   # punta donde se juntan los puntos: la normal de los vecinos
        N = uni(N) * (-1 if voltea else 1); P = G.reshape(-1, 3)
        for i in range(a - 1):
            for j in range(b - 1):
                k = [i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1]; k = [t for t, w in zip(k, k[-1:] + k[:-1]) if np.linalg.norm(P[t] - P[w]) > 1e-7]
                if len(k) > 2: f.append(tuple(k[::-1] if voltea else k))
        return s.pon(P, N.reshape(-1, 3), uv.reshape(-1, 2), f, zona)
    def tapar(s, P, zona, arriba=True):   # cierra un anillo plano (o casi) con triángulos
        P = np.asarray(P, float); tri = [tuple(t) for t in tessellate_polygon([[Vector(p) for p in P]])]; n = np.zeros(3)
        for t in tri: q = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]); n += q if q[2] >= 0 else -q
        n = uni(n) * (1 if arriba else -1); tri = [t if np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]) @ n > 0 else t[::-1] for t in tri]; return s.pon(P, np.tile(n, (len(P), 1)), P[:, :2] + s._corre(), tri, zona)
    # ---------- almohadón: contornos encogidos, uno arriba del otro, con el alto que manda una función ----------
    def almohadon(s, cont, anillos, zona, alto=None, abajo=None, fondo=True):
        """cont(d) da el contorno encogido d metros (N puntos). anillos = [(d, z)…] de abajo hacia arriba; el último se cierra en el centro.
        alto(x, y, z) corrige la altura (hundido, caída adelante). abajo: zona de la cara de abajo. La tela va plana arriba y baja por el borde sin estirarse."""
        co = s._corre(); f = alto or (lambda x, y, z: z); A = []; P0 = cont(anillos[len(anillos) // 3][0]); lado = np.linalg.norm(np.roll(P0, -1, 0) - P0, axis=1); mete = [(3 if s.fino else 1) if l > .24 else (1 if l > .10 and s.fino else 0) for l in lado]   # puntos de más en los costados rectos: si no, la panza queda como un techo a cuatro aguas
        def anillo(d): P = np.asarray(cont(d), float); Q = np.roll(P, -1, 0); return np.array([P[i] + (Q[i] - P[i]) * k / (n + 1) for i, n in enumerate(mete) for k in range(n + 1)])
        for (d, z) in anillos: P = anillo(d); A.append(np.column_stack([P, [f(x, y, z) for x, y in P]]))
        A = np.array(A); N = A.shape[1]; c = A[-1].mean(0); c[2] = f(c[0], c[1], anillos[-1][1]); lz = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=2).mean(1))])
        G = np.concatenate([A, np.tile(c, (1, N, 1))]); U = G[:, :, :2] + co; kp = next((i for i in range(1, len(anillos)) if anillos[i][0] > anillos[i - 1][0] and abs(anillos[i][1] - anillos[i - 1][1]) < .45 * (anillos[i][0] - anillos[i - 1][0])), len(anillos) - 1); n0 = uni(A[0][:, :2] - A[kp][:, :2] + 1e-9 * A[0][:, :2])   # kp: donde empieza lo plano
        for i in range(kp): U[i] = U[kp] + n0 * (lz[kp] - lz[i])
        s.rejilla(G, zona, cv=True, uv=np.concatenate([U, U[:, :1]], 1), voltea=True)
        if fondo: s.tapar(A[0], abajo or zona, arriba=False)
        return s

    # ---------- cáscara: una lonja que recorre un perfil, con su grosor y los bordes redondos (asientos envolventes, respaldos, almohadones largos) ----------
    def cascara(s, C, ancho, grosor, zona, abraza=None, k=20, cuad=3.2, puntas=(1, 1), arriba=(0, 0, 1), asoma=None, esquinas=(0, 0), ts=None):
        """C: perfil (M puntos en el espacio, en un plano sin x). ancho, grosor, abraza: por punto (número, lista o función de 0 a 1). abraza: cuánto suben los bordes.
        asoma(u, t): relieve de la cara de arriba en metros (costuras, canales); u de -1 a 1 a lo ancho, t de 0 a 1 a lo largo. esquinas: radio de las esquinas al arrancar y al terminar. ts: a qué t corresponde cada punto de C, si no van parejos."""
        C = np.array(C, float); M = len(C); t = np.linspace(0, 1, M) if ts is None else np.array(ts, float); saca = np.zeros(M)
        if any(esquinas) and s.q < 2:   # más puntos cerca de las puntas, con el ancho que se achica en arco
            L_ = largo(C); ns = s.n(5, 2); r0, r1 = esquinas; a_ = np.arange(ns + 1) / ns * pi / 2; q0 = [(r0 * (1 - cos(x)), 2 * r0 * (1 - sen(x))) for x in a_] if r0 else [(0, 0)]; q1 = [(L_[-1] - r1 * (1 - cos(x)), 2 * r1 * (1 - sen(x))) for x in a_[::-1]] if r1 else [(L_[-1], 0)]
            med = [(l, 0) for l in L_ if q0[-1][0] + .004 < l < q1[0][0] - .004]; Q = np.array(q0 + med + q1); t = np.interp(Q[:, 0], L_, t); C = np.stack([np.interp(Q[:, 0], L_, C[:, k_]) for k_ in range(3)], 1); saca = Q[:, 1]; M = len(C)
        f = lambda q, d=0: np.full(M, d if q is None else q, float) if q is None or np.isscalar(q) else np.array([q(x) for x in t]) if callable(q) else np.array(q, float); w, g, a = f(ancho) - saca, f(grosor), f(abraza) * (1 - saca / np.maximum(f(ancho), 1e-6)) ** 2
        d = uni(np.diff(C, axis=0)); tg = np.vstack([d[:1], uni(d[1:] + d[:-1]), d[-1:]]) if M > 2 else np.vstack([d, d]); X = V(1, 0, 0); N = np.cross(X, tg); N = N * (1 if N[0] @ np.array(arriba, float) >= 0 else -1); lc = largo(C); e = elipse(2, 2, k, cuad); co = s._corre(); filas = []
        pt = s.n(3); fin = lambda i, sg, r: [(i, cos(pi / 2 * q / pt), sg * r * sen(pi / 2 * q / pt), 0) for q in range(1, pt + 1)]; red = saca.any()   # con esquinas redondas el espesor se cierra adentro del contorno; sin ellas, se suma una punta redonda
        afina = lambda i: math.sqrt(max(0, 1 - max(0, 1 - min(lc[i] if esquinas[0] else 9, lc[-1] - lc[i] if esquinas[1] else 9) / (g[i] / 2)) ** 2))
        L = (fin(0, -1, g[0] / 2)[::-1] if puntas[0] and not (red and esquinas[0]) else []) + [(i, afina(i) if red else 1, 0, 1) for i in range(M)] + (fin(M - 1, 1, g[-1] / 2) if puntas[1] and not (red and esquinas[1]) else []); G, U = [], []; lp = largo(e * (w.mean() / 2, g.mean() / 2), True)
        for (i, fz, cor, ent) in L:
            fx = 1 if ent else 1 - (1 - fz) * g[i] / w[i]; fila = []
            for q in e: x, z = q[0] * w[i] / 2 * fx, q[1] * g[i] / 2 * max(fz, .02); z += asoma(q[0], t[i]) * max(0, q[1]) ** .5 * fz if asoma and q[1] > 0 else 0; fila.append(C[i] + tg[i] * cor + X * x + N[i] * (z + a[i] * (x / (w[i] / 2)) ** 2))
            G.append(fila); U.append([(co[0] + v, co[1] + lc[i] + cor * 1.3) for v in lp])
        s.rejilla(np.array(G), zona, cv=True, uv=np.array(U), voltea=(np.cross(X, N[0]) @ tg[0]) > 0)
        for i, sg in ((0, -1), (-1, 1)): R = np.array(G[i]); n = tg[i] * sg; c = R.mean(0); K = len(R); tri = [(K, j, (j + 1) % K) for j in range(K)]; Q = np.vstack([R, c]); tri = [q if np.cross(Q[q[1]] - Q[q[0]], Q[q[2]] - Q[q[0]]) @ n > 0 else q[::-1] for q in tri]; s.pon(Q, np.tile(n, (K + 1, 1)), Q[:, :2] + co, tri, zona)
        return s
    def cara(s, w, h, zona, cx=0, cy=0, z=0, uv=(0, 0, 1, 1), n=(1, 1), curva_=None):   # rectángulo con estampa (pantalla, papel, cuadro) que mira a +z; uv: qué pedazo de la lámina muestra
        nx, ny = n; V_ = [(cx - w / 2 + w * i / nx, cy - h / 2 + h * j / ny, z + (curva_(2 * i / nx - 1, 2 * j / ny - 1) if curva_ else 0)) for j in range(ny + 1) for i in range(nx + 1)]; U = [(uv[0] + (uv[2] - uv[0]) * i / nx, uv[1] + (uv[3] - uv[1]) * j / ny) for j in range(ny + 1) for i in range(nx + 1)]
        F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]; return s.pon(V_, np.tile([0, 0, 1.], (len(V_), 1)), U, F, zona) if not curva_ else s.malla(V_, F, zona, uv=U)

# ---------- juntar todo en una sola malla lista para exportar ----------
VUELTA = 2.4   # la textura se corre de a 2,4 m para no pasarse del rango: por eso la medida de cada textura tiene que dividir 2,4 m
def juntar(partes):   # devuelve posiciones, normales, textura y, por zona, sus triángulos; los vértices iguales se comparten
    P, N, U, I, Z = [], [], [], {}, {}
    for v, n, uv, f, z in partes:
        k = np.column_stack([np.round(v * 1e4), np.round(n * 120), np.round(uv * 1e4)]).astype(np.int64); T = Z.setdefault(z, [])
        for t in f:
            c = np.round(uv[list(t)].mean(0) / VUELTA).astype(int); q = []
            for i in t:
                e = (k[i].tobytes(), *c, z)
                if e not in I: I[e] = len(P); P.append(v[i]); N.append(n[i]); U.append(uv[i] - c * VUELTA)
                q.append(I[e])
            t = q
            if len(t) == 4:   # el cuadrado se parte por la diagonal más corta
                a, b, c, d = (P[i] for i in t); T += [(t[0], t[1], t[2]), (t[0], t[2], t[3])] if np.sum((a - c) ** 2) <= np.sum((b - d) ** 2) + 1e-9 else [(t[1], t[2], t[3]), (t[1], t[3], t[0])]
            else: T += [(t[0], t[i], t[i + 1]) for i in range(1, len(t) - 1)]
    for z in Z: Z[z] = [t for t in Z[z] if len(set(t)) == 3 and np.linalg.norm(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])) > 1e-10]
    return np.array(P), uni(np.array(N)), np.array(U), {z: np.array(t, int) for z, t in Z.items() if t}
