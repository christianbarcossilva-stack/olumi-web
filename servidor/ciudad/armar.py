#!/usr/bin/env python3
# Ciudad de base del motor · paso 2: corta una ciudad en baldosas.
#   python3 servidor/ciudad/armar.py motor/beta/ciudades/montevideo.json motor/beta/ciudades/mvd
# Entra una ciudad en el formato de la pieza «ciudad» (decímetros enteros, x al este y z al sur desde el origen de la ciudad):
#   manz y verde: polígonos [x0, z0, x1, z1, …] · edif: [alto, color, techo, x0, z0, …] · muros: [alto, x0, z0, …] · vias y ejes: líneas · arb: [x, z, x, z, …]
# Salen baldosas de LADO metros (cada cosa va a la baldosa donde cae su centro, con las medidas contadas desde la esquina de la baldosa) y un índice.
# Cada baldosa lleva además «lej»: lo mismo visto de lejos (cada manzana un bloque y, aparte, lo que sobresale), para dibujarla con mucho menos.
# No lleva nada de ningún cliente: son datos públicos (la fuente va en el índice y se muestra en la maqueta).
import json, math, os, sys, collections
LADO = 500; ORIGEN = [-34.89660, -56.21118]   # el origen de la ciudad (latitud, longitud): x al este, z al sur, en metros

def pares(a, i0=0): return [(a[i] / 10, a[i + 1] / 10) for i in range(i0, len(a) - 1, 2)]
def area(P): return abs(sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))) / 2
def centro(P):
    n = len(P); return (sum(p[0] for p in P) / n, sum(p[1] for p in P) / n)
def adentro(x, z, P):
    d = False; j = len(P) - 1
    for i in range(len(P)):
        (xi, zi), (xj, zj) = P[i], P[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: d = not d
        j = i
    return d
def caja(P): return (min(p[0] for p in P), min(p[1] for p in P), max(p[0] for p in P), max(p[1] for p in P))

def cortar(ciudad, lado=LADO):
    B = collections.defaultdict(lambda: collections.defaultdict(list))
    def donde(c): return (math.floor(c[0] / lado), math.floor(c[1] / lado))
    def rel(P, k): return [v for x, z in P for v in (round((x - k[0] * lado) * 10), round((z - k[1] * lado) * 10))]
    for capa, i0 in (('manz', 0), ('verde', 0), ('vias', 0), ('ejes', 0)):
        for a in ciudad.get(capa) or []:
            P = pares(a, i0)
            if len(P) >= (3 if capa in ('manz', 'verde') else 2): k = donde(centro(P)); B[k][capa].append(rel(P, k))
    for a in ciudad.get('edif') or []:
        P = pares(a, 3)
        if len(P) >= 3: k = donde(centro(P)); B[k]['edif'].append(a[:3] + rel(P, k))
    for a in ciudad.get('muros') or []:
        P = pares(a, 1)
        if len(P) >= 2: k = donde(centro(P)); B[k]['muros'].append(a[:1] + rel(P, k))
    for x, z in pares(ciudad.get('arb') or []):
        k = donde((x, z)); B[k]['arb'] += rel([(x, z)], k)
    # de lejos (mismo formato que edif): cada manzana es un bloque a la altura de lo bajo que tiene adentro, y lo que sobresale de eso va aparte, con su forma.
    # Así se ve la silueta de verdad (las torres sobre el parejo de las casas) con la quinta parte de los edificios.
    M = [(pares(a), caja(pares(a))) for a in ciudad.get('manz') or []]; G = collections.defaultdict(list)
    def lejos(a, P): k = donde(centro(P)); B[k]['lej'].append([a[0], a[1], a[2]] + rel(P, k))
    for a in ciudad.get('edif') or []:
        P = pares(a, 3)
        if len(P) < 3: continue
        c = centro(P); s = area(P); m = next((i for i, (Q, b) in enumerate(M) if b[0] <= c[0] <= b[2] and b[1] <= c[1] <= b[3] and adentro(c[0], c[1], Q)), None)
        if m is not None: G[m].append((a, P, s))
        elif s >= 150 or a[0] >= 120: lejos(a, P)   # fuera de toda manzana (un depósito del puerto): va si se nota
    for m, L in G.items():
        Q = M[m][0]; L.sort(key=lambda t: t[0][0]); st = sum(s for _, _, s in L); ac = 0; base = L[0][0][0]
        for a, _, s in L:   # la altura por debajo de la cual está el 35 % de lo construido
            ac += s
            if ac >= st * 0.35: base = a[0]; break
        base = max(30, round(base * min(1, st / (area(Q) or 1) / 0.4)))   # una manzana casi vacía, más baja
        col = collections.Counter(); te = collections.Counter(); [(col.update({a[1]: s}), te.update({a[2]: s})) for a, _, s in L]
        lejos([base, col.most_common(1)[0][0], te.most_common(1)[0][0]], Q)
        for a, P, s in L:
            if a[0] >= base + 60 and s >= 60: lejos(a, P)
    return B

def main():
    if len(sys.argv) < 3: sys.exit(__doc__ or 'armar.py <ciudad.json> <carpeta de salida>')
    ciudad = json.load(open(sys.argv[1])); sal = sys.argv[2]; os.makedirs(sal, exist_ok=True)
    for f in os.listdir(sal):
        if f.endswith('.json'): os.remove(os.path.join(sal, f))
    B = cortar(ciudad); idx = {}; peso = 0
    for (ix, iz), d in sorted(B.items()):
        if not any(d.get(k) for k in ('edif', 'manz', 'verde', 'muros', 'arb', 'vias')): continue
        clave = '%04d-%04d' % (ix + 1000, iz + 1000); t = json.dumps({k: d[k] for k in ('manz', 'verde', 'edif', 'vias', 'ejes', 'muros', 'arb', 'lej') if d.get(k)}, separators=(',', ':'))
        open(os.path.join(sal, clave + '.json'), 'w').write(t); peso += len(t); idx[clave] = [len(d.get('edif') or []), len(d.get('manz') or [])]
    v = sum(len(json.dumps(B[k], sort_keys=True)) for k in B) % 100000   # cambia cuando cambian los datos: así nadie se queda con baldosas viejas
    json.dump({'v': v, 'nombre': 'Montevideo', 'origen': ORIGEN, 'lado': LADO, 'pal': ciudad.get('pal') or ['#d9d4c8'], 'fuente': ciudad.get('fuente') or '', 'credito': ciudad.get('credito') or '© OpenStreetMap', 'b': idx},
              open(os.path.join(sal, 'indice.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('%d baldosas · %d edificios · %d manzanas · %.0f KB en total, la más pesada %.0f KB' % (len(idx), sum(a for a, _ in idx.values()), sum(b for _, b in idx.values()), peso / 1024,
          max(os.path.getsize(os.path.join(sal, k + '.json')) for k in idx) / 1024))

if __name__ == '__main__': main()
