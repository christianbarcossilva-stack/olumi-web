# Taller de muebles · de la malla al archivo que baja el motor.
# Cada mueble va en un archivo .bin comprimido (zlib): cabecera JSON y, por detalle, posiciones y textura en décimas de milímetro, normales en dos bytes,
# sombra de contacto horneada con rayos (un byte por vértice) y triángulos por zona. Todo va en diferencias y por planos de bytes, que es como mejor comprime.
import json, struct, zlib, hashlib, bpy, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from taller import Taller, juntar, uni

PASAN = {'vidrio', 'malla', 'pantallaLuz', 'hoja'}   # lo que deja pasar la luz no hace sombra de contacto
def hemisferio(n):   # n rayos repartidos parejo, más hacia arriba que hacia los costados
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * 2.399963; return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / n)], 1)

def medidor(P, Z, apoyo='piso', rayos=36, alcance=.45, follaje=False):   # devuelve mide(punto, normal, normal de la cara): 0 tapado del todo, 1 al aire · follaje: las hojas también tapan, a medias
    op = [t for z, t in Z.items() if z not in PASAN or (follaje and z == 'hoja')]; op = np.concatenate(op) if op else np.zeros((0, 3), int); v = [Vector(p) for p in P]; t = [tuple(int(i) for i in q) for q in op]
    a, b = P.min(0) - 2, P.max(0) + 2; k = len(v)   # el piso (o la pared, para lo que va colgado)
    if apoyo == 'pared': y = P[:, 1].max() + .0005; v += [Vector((a[0], y, a[2])), Vector((b[0], y, a[2])), Vector((b[0], y, b[2])), Vector((a[0], y, b[2]))]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    elif apoyo != 'nada': z = P[:, 2].max() + .0005 if apoyo == 'techo' else P[:, 2].min() - .0005; v += [Vector((a[0], a[1], z)), Vector((b[0], a[1], z)), Vector((b[0], b[1], z)), Vector((a[0], b[1], z))]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    bvh = BVHTree.FromPolygons(v, t, all_triangles=True); H = hemisferio(rayos); hecho = {}
    def mide(p, n, fn):
        key = (*np.round(p, 4), *np.round(n, 2))
        if key not in hecho:
            x = uni(np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))); y = np.cross(n, x); D = H[:, :1] * x + H[:, 1:2] * y + H[:, 2:] * n; o = Vector(p + (n + fn) * .0006); s = 0
            for e in D:
                h = bvh.ray_cast(o, Vector(e), alcance)
                s += 1 if h[0] is None else (h[3] / alcance) ** .8
            hecho[key] = s / rayos
        return hecho[key]
    return mide

def sombra(P, N, Z, apoyo='piso', rayos=36, alcance=.45, follaje=False, mide=None):   # en cada vértice. Se mide un poco adentro de cada cara, no en la punta enterrada en otra pieza
    mide = mide or medidor(P, Z, apoyo, rayos, alcance, follaje); S = np.zeros(len(P)); W = np.zeros(len(P))
    for q in np.concatenate(list(Z.values())):
        c = P[q].mean(0); fn = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]]); ar = np.linalg.norm(fn); fn = fn / max(ar, 1e-15)
        for i in q: d = c - P[i]; w = ar + 1e-7; S[i] += mide(P[i] + d * min(.3, .035 / max(np.linalg.norm(d), 1e-9)), N[i], fn) * w; W[i] += w
    S = np.clip(S / np.maximum(W, 1e-12), 0, 1)
    if follaje: i = np.unique(Z['hoja']); S[i] = .3 + .7 * S[i]
    return S

# Una cara plana de cuatro lados se corta con líneas derechas, de lado a lado, justo donde cambia la sombra (donde apoya un estante, donde llega una mesada): partiéndola en triángulos sueltos, una
# sombra derecha salía con dientes (23/12). Las líneas se eligen de a una: la que más mejora. El borde que comparten dos caras se corta igual en las dos y no queda rendija.
def cuadricular(P, N, U, Z, mide, paso, error, lineas=6):
    P, N, U = list(P), list(N), list(U); lugar = lambda i: tuple(np.round(P[i], 4)); base = lambda c, x: np.maximum(0, 1 - np.where(x[:, None] < c, (c - x[:, None]) / np.diff(c, prepend=-1e9), (x[:, None] - c) / np.diff(c, append=1e9))); ED = {}, {}; sale = {}; FI = set()
    for z, T in Z.items():
        T = [tuple(int(i) for i in t) for t in T]; lado = {}; sale[z] = L = []; usado = set()
        for k, t in enumerate(T):
            for i in range(3): lado[t[i], t[(i + 1) % 3]] = k
        for k, t in enumerate(T):
            if k in usado: continue
            for i in range(3):
                a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; o = lado.get((c, b), -1)   # b–c, la diagonal
                if o <= k or o in usado: continue
                d = next(v for v in T[o] if v not in (b, c)); e, g = P[b] - P[a], P[c] - P[a]; w, h = np.linalg.norm(e), np.linalg.norm(g); fn = np.cross(e, g) / max(w * h, 1e-12)
                if min(w, h) < .03 or w * h < .006 or np.abs(P[a] + P[d] - P[b] - P[c]).max() > 2e-4 or np.abs(U[a] + U[d] - U[b] - U[c]).max() > 2e-3 or abs(e @ g) > .01 * w * h or min(N[v] @ fn for v in (a, b, c, d)) < .999: continue
                nx, ny = (int(np.clip(np.ceil(q / paso * 1.6), 4, 40)) for q in (w, h)); X, Y = (np.arange(nx) + .5) / nx, (np.arange(ny) + .5) / ny; F = np.array([[mide(P[a] + e * x + g * y, fn, fn) for x in X] for y in Y]); ve = F > .03
                if not ve.any() or (F[ve].mean() < .12): break
                while not ve.all():   # lo enterrado en otra pieza no se ve: toma el valor de al lado y no arrastra al resto
                    q = np.pad(np.where(ve, F, 0), 1); m = np.pad(ve.astype(float), 1); n = m[:-2, 1:-1] + m[2:, 1:-1] + m[1:-1, :-2] + m[1:-1, 2:]; q = q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]; hoy = ~ve & (n > 0); F[hoy] = q[hoy] / n[hoy]; ve = ve | hoy
                CX, CY = np.array([0., 1.]), np.array([0., 1.]); ay = lambda cx, cy: (lambda A, B: (lambda C: (C, np.sqrt(((A @ C @ B.T - F) ** 2).mean())))(np.linalg.pinv(A, 1e-6) @ F @ np.linalg.pinv(B, 1e-6).T))(base(cy, Y), base(cx, X)); C, er = ay(CX, CY)
                while er > error * .55:
                    O = [(ay(np.sort(np.append(CX, i / nx)), CY)[1], 0, i / nx) for i in range(1, nx) if np.abs(CX - i / nx).min() * w > .02] * (len(CX) < lineas + 2) + [(ay(CX, np.sort(np.append(CY, j / ny)))[1], 1, j / ny) for j in range(1, ny) if np.abs(CY - j / ny).min() * h > .02] * (len(CY) < lineas + 2)
                    if not O or min(O)[0] > er * .97: break
                    _, eje, v = min(O); CX, CY = (np.sort(np.append(CX, v)), CY) if not eje else (CX, np.sort(np.append(CY, v))); C, er = ay(CX, CY)
                if len(CX) + len(CY) == 4: break
                usado |= {k, o}; M = np.zeros((len(CY), len(CX)), int)
                for j, y in enumerate(CY):
                    for i_, x in enumerate(CX):
                        q = (a, b, c, d)[(x == 1) + 2 * (y == 1)] if x in (0, 1) and y in (0, 1) else -1
                        if q < 0: q = len(P); P.append(P[a] + e * x + g * y); N.append(fn); U.append(U[a] + (U[b] - U[a]) * x + (U[c] - U[a]) * y)
                        M[j, i_] = q
                for (p, q), R in (((a, b), M[0]), ((c, d), M[-1]), ((a, c), M[:, 0]), ((b, d), M[:, -1])):
                    kE = tuple(sorted((lugar(p), lugar(q)))); D = np.array(kE[1]) - kE[0]
                    for v in R[1:-1]: r = round(float((P[v] - kE[0]) @ D / (D @ D)), 5); ED[0].setdefault(kE, {}).setdefault(r, None); ED[1].setdefault(int(v), {})[kE] = r
                for j in range(len(CY) - 1):
                    for i_ in range(len(CX) - 1): p, q, r, u = M[j, i_], M[j, i_ + 1], M[j + 1, i_], M[j + 1, i_ + 1]; cj, ci = C[j:j + 2, i_:i_ + 2]; dos = [(p, q, u), (p, u, r)] if abs(cj[0] - ci[1]) <= abs(cj[1] - ci[0]) else [(p, q, r), (q, u, r)]; L += dos; FI.update(dos)
                break
        L += [t for k, t in enumerate(T) if k not in usado]
    # las caras vecinas, cortadas en los mismos puntos
    PU = {};  [PU.setdefault(q, {}).__setitem__(kE, float(n)) for kE in ED[0] for n, q in enumerate(kE)]; dato = lambda v: ED[1].get(v) or PU.get(lugar(v), {}) if v in ED[1] or lugar(v) in PU else {}
    for z in sale:
        cola, L = sale[z], []
        while cola:
            t = cola.pop(); hay = False
            for i in range(3):
                a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; A, B = dato(a), dato(b); kE = next((k for k in A if k in B and k in ED[0]), None)
                if kE is None: continue
                lo, hi = sorted((A[kE], B[kE])); M = sorted(r for r in ED[0][kE] if lo + 1e-4 < r < hi - 1e-4)
                if not M: continue
                r = M[len(M) // 2]; x = (r - A[kE]) / (B[kE] - A[kE]); v = len(P); P.append(P[a] + (P[b] - P[a]) * x); N.append(uni(N[a] + (N[b] - N[a]) * x)); U.append(U[a] + (U[b] - U[a]) * x); ED[1][v] = {kE: r}; dos = [(a, v, c), (v, b, c)]; cola += dos; FI.update(dos if t in FI else ()); hay = True; break
            if not hay: L.append(t)
        sale[z] = np.array(L, int).reshape(-1, 3)
    return np.array(P), np.array(N), np.array(U), sale, FI

# Una cara grande con cuatro vértices solo sabe de sus esquinas, y las esquinas suelen estar metidas en un marco: la pizarra blanca salía gris (23/12). Acá se mide por toda la superficie, se
# elige para cada vértice el valor que mejor la reproduce (mínimos cuadrados) y, donde igual no alcanza, se parte la cara. Lo que queda enterrado en otra pieza no cuenta: no se ve.
def sombrear(P, N, U, Z, apoyo='piso', rayos=36, alcance=.45, follaje=False, paso=.05, error=.07, lado=.06, vueltas=5, tope=1.6):
    mide = medidor(P, Z, apoyo, rayos, alcance, follaje); n0 = sum(map(len, Z.values())); P, N, U, Z, FI = cuadricular(P, N, U, Z, mide, paso, error) if error < 1 else (P, N, U, Z, ()); S0 = sombra(P, N, Z, mide=mide); P, N, U, S0 = list(P), list(N), list(U), list(S0); Z = {z: [tuple(int(i) for i in t) for t in T] for z, T in Z.items()}; n0 = max(n0, sum(map(len, Z.values())))
    GR = {k: np.array([((a + 1 / 3) / k, (b + 1 / 3) / k) for a in range(k) for b in range(k - a)] + [((a + 2 / 3) / k, (b + 2 / 3) / k) for a in range(k) for b in range(k - a - 1)]) for k in range(1, 13)}; prob = {}   # puntos parejos adentro de un triángulo
    def prueba(t):
        if t not in prob:
            A, B, C = (P[i] for i in t); fn = np.cross(B - A, C - A); ar = np.linalg.norm(fn) / 2; fn = fn / max(2 * ar, 1e-15); g = GR[int(np.clip(np.ceil(np.sqrt(ar) / paso), 1, 12))]; w = np.column_stack([1 - g.sum(1), g])
            prob[t] = (w, np.array([mide(q @ np.array([A, B, C]), uni(q @ np.array([N[i] for i in t])), fn) for q in w]), ar, fn[2])
        return prob[t]
    for v in range(vueltas + 1):
        T = [t for L in Z.values() for t in L]; R = [prueba(t) for t in T]; q = np.repeat(np.array(T), [len(a[1]) for a in R], 0); w = np.concatenate([a[0] for a in R]); b = np.concatenate([a[1] for a in R]); p = np.concatenate([np.full(len(a[1]), a[2] / len(a[1])) for a in R]) * (b > .03)
        n = len(P); s0 = np.array(S0); e = np.concatenate([np.array(T)[:, [0, 1]], np.array(T)[:, [1, 2]], np.array(T)[:, [2, 0]]]); pe = np.tile([a[2] for a in R], 3) * .02 + 1e-9; sum_ = lambda i, x: np.bincount(i.ravel(), x.ravel(), n)
        mat = lambda x: sum_(q, w * (p * (w * x[q]).sum(1))[:, None]) + sum_(e[:, 0], pe * (x[e[:, 0]] - x[e[:, 1]])) + sum_(e[:, 1], pe * (x[e[:, 1]] - x[e[:, 0]])) + 1e-7 * x
        x = s0.copy(); r = sum_(q, w * (p * b)[:, None]) + 1e-7 * s0 - mat(x); d = r.copy(); rr = r @ r   # gradientes conjugados
        for _ in range(200):
            if rr < 1e-16: break
            m = mat(d); a = rr / max(d @ m, 1e-30); x += a * d; r -= a * m; r2 = r @ r; d = r + d * r2 / rr; rr = r2
        x = np.clip(x, 0, 1); mal = (((w * x[q]).sum(1) - b) ** 2) * (p > 0); k = np.repeat(np.arange(len(T)), [len(a[1]) for a in R]); mal = np.sqrt(np.bincount(k, mal, len(T)) / np.maximum(np.bincount(k, p > 0, len(T)), 1))
        if v == vueltas or len(T) > tope * n0 + 200: break
        pos = lambda i: tuple(np.round(P[i], 4)); corta = set()
        for t, m, a in zip(T, mal, R):   # ni lo que ya se cortó derecho, ni las tiras finas, ni el fondo oscuro de un mueble cerrado, ni lo que mira al piso valen un triángulo más. Se marcan lados por su lugar, no por su vértice: la cara de al lado se parte igual y no queda rendija
            L = [np.linalg.norm(P[t[i]] - P[t[(i + 1) % 3]]) for i in range(3)]
            if m > error and max(L) > lado and 2 * a[2] > max(L) * lado * .7 and a[1].mean() > .3 and a[3] > -.5 and t not in FI: corta |= {frozenset((pos(t[i]), pos(t[(i + 1) % 3]))) for i in range(3) if L[i] > max(lado, max(L) * .62)}
        if not corta: break
        medio = {}
        def mitad(i, j):
            c = (min(i, j), max(i, j))
            if c not in medio: medio[c] = len(P); P.append((P[i] + P[j]) / 2); N.append(uni(N[i] + N[j])); U.append((U[i] + U[j]) / 2); S0.append((x[i] + x[j]) / 2)
            return medio[c]
        S0 = list(x)
        for z in Z:
            sale = []
            for t in Z[z]:
                s = [frozenset((pos(t[i]), pos(t[(i + 1) % 3]))) in corta for i in range(3)]; c = sum(s)
                if not c: sale.append(t); continue
                i = s.index(True) if c == 1 else (s.index(False) + 1) % 3 if c == 2 else 0; a, b_, c_ = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; m = mitad(a, b_)
                if c == 1: sale += [(a, m, c_), (m, b_, c_)]; continue
                n2 = mitad(b_, c_)
                if c == 3: o = mitad(c_, a); sale += [(a, m, o), (m, b_, n2), (o, n2, c_), (m, n2, o)]
                else: sale += [(m, b_, n2)] + ([(a, m, n2), (a, n2, c_)] if np.linalg.norm(P[a] - P[n2]) <= np.linalg.norm(P[m] - P[c_]) else [(a, m, c_), (m, n2, c_)])
            Z[z] = sale
    S = np.array(x)
    if follaje: i = np.unique(Z['hoja']); S[i] = .3 + .7 * S[i]
    return np.array(P), np.array(N), np.array(U), {z: np.array(t, int) for z, t in Z.items()}, S

def oct_(N):   # normal en dos bytes (octaedro), probando las cuatro esquinas para quedarse con la más fiel
    n = N / np.sum(np.abs(N), 1, keepdims=True); u = n[:, :2].copy(); q = n[:, 2] < 0; s = np.where(n[:, :2] >= 0, 1, -1); u[q] = ((1 - np.abs(n[:, 1::-1])) * s)[q]; base = np.floor(u * 127); mejor = None; err = np.full(len(N), -2.)
    for dx in (0, 1):
        for dy in (0, 1):
            c = np.clip(base + (dx, dy), -127, 127); e = np.sum(uni(des(c)) * N, 1); m = e > err; mejor = c.copy() if mejor is None else mejor; mejor[m] = c[m]; err[m] = e[m]
    return mejor.astype(int)
def des(c): u = c / 127.; z = 1 - np.abs(u).sum(1); t = np.maximum(-z, 0)[:, None]; return np.column_stack([u - np.where(u >= 0, 1, -1) * t, z])

def plano(x, bits=16):   # diferencias, sin signo y por planos de bytes
    d = np.diff(np.concatenate([[0], np.asarray(x, np.int64)]))
    if bits == 8: return (d & 255).astype(np.uint8).tobytes()
    d = (d + 32768) % 65536 - 32768; d = ((d << 1) ^ (d >> 63)) & 65535   # da la vuelta en 16 bits: el que lee hace la misma cuenta
    return (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes()

def orden(Z, n):   # los vértices se numeran en el orden en que se usan: comprime mejor y la placa los lee de corrido
    m = np.full(n, -1); k = 0
    for t in Z.values():
        for i in t.ravel():
            if m[i] < 0: m[i] = k; k += 1
    return m, k

def armar(hacer, meta):
    lods, cuerpo, info = [], b'', []
    for q in range(3):
        m = Taller(q); hacer(m); P, N, U, Z = juntar(m.partes); m_, k = orden(Z, len(P)); inv = np.empty(k, int); inv[m_[m_ >= 0]] = np.where(m_ >= 0)[0]; P, N, U = P[inv], N[inv], U[inv]; Z = {z: m_[t] for z, t in Z.items()}
        P, N, U, Z, S = sombrear(P, N, U, Z, meta.get('apoyo', 'piso'), (36, 24, 16)[q], follaje=meta.get('follaje', False), paso=(.05, .09, .15)[q], error=(.07, .12, 1)[q], lado=(.06, .16, 1)[q]); E = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); NE = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)   # a los ejes del motor: y arriba, el frente a +z
        assert np.abs(E).max() < 3.27 and len(P) < 65536, 'muy grande'; assert np.abs(U).max() < 3.27, ('la textura se pasa', np.abs(U).max())
        O = oct_(NE); p, u = np.round(E * 1e4).astype(int), np.round(U * 1e4).astype(int); b = b''.join([*(plano(p[:, i]) for i in range(3)), *(plano(O[:, i], 8) for i in range(2)), *(plano(u[:, i]) for i in range(2)), plano(np.round(S * 255), 8)]) + b''.join(plano(t.ravel()) for t in Z.values())
        lods.append({'v': len(P), 'z': [[z, len(t)] for z, t in Z.items()]}); cuerpo += b; info.append((len(P), sum(len(t) for t in Z.values())))
        if q == 0: lo, hi = E.min(0), E.max(0)
    cab = {'v': 1, 'l': lods}; c = json.dumps(cab, separators=(',', ':')).encode(); c += b' ' * (-(len(c) + 4) % 4); crudo = struct.pack('<I', len(c)) + c + cuerpo; z = zlib.compress(crudo, 9)
    return z, {'b': [round(float(x), 3) for x in (hi - lo)], 'c': [round(float(x), 3) for x in ((hi[0] + lo[0]) / 2, lo[1], (hi[2] + lo[2]) / 2)], 't': [t for _, t in info], 'v': [v for v, _ in info], 'h': hashlib.md5(z).hexdigest()[:6], 'zonas': list(dict.fromkeys(z for l in lods for z, _ in l['z']))}

def revisar(hacer, q=0):   # control: caras al revés, normales rotas
    m = Taller(q); hacer(m); mal = {}
    for v, n, uv, f, z in m.partes:
        for t in f:
            c = sum(np.cross(v[t[i]] - v[t[0]], v[t[i + 1]] - v[t[0]]) for i in range(1, len(t) - 1)); L = np.linalg.norm(c)
            if L > 1e-9 and c @ n[list(t)].sum(0) < 0: mal[z] = mal.get(z, 0) + 1
            if not np.isfinite(n[list(t)]).all(): mal[z + ' (nan)'] = mal.get(z + ' (nan)', 0) + 1
    return mal
