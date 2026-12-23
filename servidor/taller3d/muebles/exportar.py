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

def sombra(P, N, Z, apoyo='piso', rayos=36, alcance=.45, follaje=False):   # follaje: las hojas también tapan, a medias   # 0 tapado del todo, 1 al aire. Se mide un poco adentro de cada cara, no en la punta enterrada en otra pieza
    T = np.concatenate(list(Z.values())); op = [t for z, t in Z.items() if z not in PASAN or (follaje and z == 'hoja')]; op = np.concatenate(op) if op else np.zeros((0, 3), int); v = [Vector(p) for p in P]; t = [tuple(int(i) for i in q) for q in op]
    a, b = P.min(0) - 2, P.max(0) + 2; k = len(v)   # el piso (o la pared, para lo que va colgado)
    if apoyo == 'pared': y = P[:, 1].max() + .0005; v += [Vector((a[0], y, a[2])), Vector((b[0], y, a[2])), Vector((b[0], y, b[2])), Vector((a[0], y, b[2]))]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    elif apoyo != 'nada': z = P[:, 2].max() + .0005 if apoyo == 'techo' else P[:, 2].min() - .0005; v += [Vector((a[0], a[1], z)), Vector((b[0], a[1], z)), Vector((b[0], b[1], z)), Vector((a[0], b[1], z))]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    bvh = BVHTree.FromPolygons(v, t, all_triangles=True); H = hemisferio(rayos); S = np.zeros(len(P)); W = np.zeros(len(P)); hecho = {}
    for q in T:
        c = P[q].mean(0); fn = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]]); ar = np.linalg.norm(fn); fn = fn / max(ar, 1e-15)
        for i in q:
            d = c - P[i]; L = np.linalg.norm(d); p = P[i] + d * min(.3, .035 / max(L, 1e-9)); n = N[i]; key = (*np.round(p, 4), *np.round(n, 2)); w = ar + 1e-7
            if key not in hecho:
                x = uni(np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))); y = np.cross(n, x); D = H[:, :1] * x + H[:, 1:2] * y + H[:, 2:] * n; o = Vector(p + (n + fn) * .0006); s = 0
                for e in D:
                    h = bvh.ray_cast(o, Vector(e), alcance)
                    s += 1 if h[0] is None else (h[3] / alcance) ** .8
                hecho[key] = s / rayos
            S[i] += hecho[key] * w; W[i] += w
    S = np.clip(S / np.maximum(W, 1e-12), 0, 1)
    if follaje: i = np.unique(Z['hoja']); S[i] = .3 + .7 * S[i]
    return S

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
        S = sombra(P, N, Z, meta.get('apoyo', 'piso'), (36, 20, 12)[q], follaje=meta.get('follaje', False)); E = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); NE = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)   # a los ejes del motor: y arriba, el frente a +z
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
