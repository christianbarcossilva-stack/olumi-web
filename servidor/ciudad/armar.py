#!/usr/bin/env python3
# Ciudad de base del motor · paso 2: arma la ciudad con los datos públicos y la corta en baldosas.
#   python3 servidor/ciudad/armar.py datos <carpeta de datos> <carpeta de salida> <zona> [zona…]   · desde lo que dejó bajar.py (rama ciudad-datos)
#   python3 servidor/ciudad/armar.py puertas <carpeta de datos> <carpeta de salida>                 · las direcciones oficiales de toda la ciudad
#   python3 servidor/ciudad/armar.py <ciudad.json> <carpeta de salida>                              · corta una ciudad ya armada (un solo archivo)
# Entra una ciudad en el formato de la pieza «ciudad» (decímetros enteros, x al este y z al sur desde el origen de la ciudad):
#   manz (manzanas), verde y plaza: polígonos [x0, z0, x1, z1, …] · edif: [alto, color, techo, x0, z0, …] · muros: [alto, x0, z0, …] · vias y ejes: líneas · arb: [x, z, x, z, …]
# Salen baldosas de LADO metros (cada cosa va a la baldosa donde cae su centro, con las medidas contadas desde la esquina de la baldosa) y un índice.
# Cada baldosa lleva además «lej»: lo mismo visto de lejos (cada manzana un bloque y, aparte, lo que sobresale), para dibujarla con mucho menos.
# No lleva nada de ningún cliente: son datos públicos (la fuente va en el índice y se muestra en la maqueta).
import json, math, os, sys, collections, zlib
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
    for capa, i0 in (('verde', 0), ('plaza', 0), ('vias', 0), ('ejes', 0)):
        for a in ciudad.get(capa) or []:
            P = pares(a, i0)
            if len(P) >= (3 if capa in ('verde', 'plaza') else 2): k = donde(centro(P)); B[k][capa].append(rel(P, k))
    for a in ciudad.get('calles') or []:   # el eje de cada calle, con su ancho de asfalto adelante
        P = pares(a, 1)
        if len(P) >= 2: k = donde(centro(P)); B[k]['calles'].append(a[:1] + rel(P, k))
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
    # cada manzana va a «manz» (construida: piso de patio) o a «camp» (abierta: pasto), según cuánto de ella ocupan sus edificios
    for m, (Q, _) in enumerate(M):
        if len(Q) >= 3: k = donde(centro(Q)); B[k]['manz' if sum(s for _, _, s in G.get(m, [])) / (area(Q) or 1) >= 0.4 else 'camp'].append(rel(Q, k))
    for m, L in G.items():
        Q = M[m][0]; L.sort(key=lambda t: t[0][0]); st = sum(s for _, _, s in L); ac = 0; base = L[0][0][0]
        for a, _, s in L:   # la altura por debajo de la cual está el 35 % de lo construido
            ac += s
            if ac >= st * 0.35: base = a[0]; break
        lleno = st / (area(Q) or 1)
        if lleno < 0.4:   # una manzana abierta (un terreno con galpones, el puerto, un parque) no lleva bloque: sus edificios van sueltos, los que se notan
            for a, P, s in L:
                if s >= 150 or a[0] >= 120: lejos(a, P)
            continue
        base = max(30, round(base))
        col = collections.Counter(); te = collections.Counter(); [(col.update({a[1]: s}), te.update({a[2]: s})) for a, _, s in L]
        lejos([base, col.most_common(1)[0][0], te.most_common(1)[0][0]], Q)
        for a, P, s in L:
            if a[0] >= base + 60 and s >= 60: lejos(a, P)
    return B

# ---------------------------------------------------------------- desde los datos públicos
# Qué sale de dónde (y qué tan cierto es):
#   · manzanas, padrones, calles y espacios libres: Intendencia de Montevideo (catastro; exactos).
#   · contorno de cada edificio: el de OpenStreetMap si lo tiene; si no, el padrón entero cuando el vuelo de la IDE muestra que está construido (aproximado: es el lote, no la casa).
#   · altura: el vuelo de la IDE 2017-2018 (superficie menos terreno, a 1 m). Lo construido después no está.
#   · color: no sale de ningún dato todavía; va uno de la paleta, siempre el mismo para el mismo padrón.
PAL = ['#b7b2ae', '#ded8cf', '#cdc8c2', '#c5c0bb', '#d3cec6', '#c0bcb7', '#aba8a6', '#d2c8bd', '#b2ada9', '#c9c4be', '#d9d3cb', '#e3ded6', '#bdb7b1', '#a6a19f', '#88888f', '#d7d1c7', '#a6a1a2', '#384762', '#535767', '#6f6a6f',
       '#b9b5b0', '#959399', '#808189', '#9e9ea1', '#cac6c0', '#dedcd7', '#af9d92', '#626978', '#797b84', '#b0abac', '#877d82', '#978d8f', '#c0bbba', '#9c979a', '#a7a5a8', '#717581', '#8e8e94', '#6c6f7b', '#586071', '#7d736e']
PARED = [2, 4, 9, 3, 5, 12, 10, 0, 11, 1, 7, 8]; TECHO = [23, 20, 14, 36, 21, 33, 24, 22, 26, 15, 34, 29]
ANCHO = {'AVENIDA': 14, 'RAMBLA': 15, 'CALLE': 9, 'CALZADA DE SERVICIO': 6, 'CIRCULACION INTERNA VEHICULAR': 6, 'PASAJE VEHICULAR': 5}   # metros de asfalto por tipo de vía (estimado); las peatonales no llevan

def desde_datos(carpeta, zonas):
    import gzip, glob
    import numpy as np, shapely
    from shapely.geometry import Polygon, LineString
    from shapely.strtree import STRtree
    from pyproj import CRS, Transformer
    tm = CRS.from_proj4('+proj=tmerc +lat_0=%f +lon_0=%f +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m' % (ORIGEN[0], ORIGEN[1])); T = Transformer.from_crs(4326, tm, always_xy=True); TU = Transformer.from_crs(tm, 5382, always_xy=True); UT = Transformer.from_crs(5382, tm, always_xy=True)
    def xz(c):
        e, n = T.transform([p[0] for p in c], [p[1] for p in c]); return [(round(a, 2), round(-b, 2)) for a, b in zip(e, n)]
    def lee(z, n):
        f = os.path.join(carpeta, z, n + '.json.gz'); return json.load(gzip.open(f, 'rt', encoding='utf-8')) if os.path.exists(f) else None
    def poli(c, tol=0.15):
        try:
            g = Polygon(xz(c))
            if not g.is_valid: g = g.buffer(0)
            if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
            g = g.simplify(tol) if tol else g; return g if g.geom_type == 'Polygon' and g.area > 1 else None
        except Exception: return None
    dm = lambda g: [v for x, z in list(g.exterior.coords)[:-1] for v in (round(x * 10), round(z * 10))]
    ldm = lambda P: [v for x, z in P for v in (round(x * 10), round(z * 10))]
    C = {k: [] for k in ('manz', 'verde', 'plaza', 'edif', 'vias', 'ejes', 'calles', 'muros', 'arb')}; LOT = []; cuenta = collections.Counter(); vistos = set()
    for z in zonas:
        # --- las alturas de la IDE de la zona, en un solo mosaico a 1 m (coordenadas del vuelo, EPSG 5382)
        H = None; hz = (json.load(open(os.path.join(carpeta, 'ide-hojas.json'))).get('zonas') or {}).get(z) if os.path.exists(os.path.join(carpeta, 'ide-hojas.json')) else None
        hojas = sorted(f for f in glob.glob(os.path.join(carpeta, 'ide', '*.npz')) if hz is None or os.path.basename(f)[:-4] in hz)
        if hojas:
            G = [(np.load(f), f) for f in hojas]; x0 = min(float(d['geo'][0]) for d, _ in G); y1 = max(float(d['geo'][1]) for d, _ in G); x1 = max(float(d['geo'][0]) + d['s'].shape[1] for d, _ in G); y0 = min(float(d['geo'][1]) - d['s'].shape[0] for d, _ in G)
            W = int(math.ceil(x1 - x0)); Hh = int(math.ceil(y1 - y0)); S = np.full((Hh, W), -32768, 'int16'); Tt = np.full((Hh, W), -32768, 'int16')
            for d, _ in G:
                c0 = int(round(float(d['geo'][0]) - x0)); r0 = int(round(y1 - float(d['geo'][1]))); s_, t_ = d['s'], d['t']; h, w = s_.shape; a = S[r0:r0 + h, c0:c0 + w]; b = Tt[r0:r0 + h, c0:c0 + w]; a[...] = np.where(s_[:a.shape[0], :a.shape[1]] > -32768, s_[:a.shape[0], :a.shape[1]], a); b[...] = np.where(t_[:b.shape[0], :b.shape[1]] > -32768, t_[:b.shape[0], :b.shape[1]], b)
            H = (S, Tt, x0, y1)
        def altos(g, donde=False):   # lo que sobresale del terreno adentro de un polígono, en metros (una muestra por m²); vacío si la IDE no tiene dato ahí. donde: además, el centro de cada muestra (coordenadas del vuelo)
            if H is None: return (np.zeros(0), np.zeros(0), np.zeros(0)) if donde else np.zeros(0)
            S, Tt, x0, y1 = H; bx = g.bounds; ex, ny = TU.transform([bx[0], bx[2], bx[0], bx[2]], [-bx[1], -bx[1], -bx[3], -bx[3]]); c0, c1 = int(min(ex) - x0) - 1, int(max(ex) - x0) + 2; r0, r1 = int(y1 - max(ny)) - 1, int(y1 - min(ny)) + 2
            c0, r0 = max(c0, 0), max(r0, 0); c1, r1 = min(c1, S.shape[1]), min(r1, S.shape[0])
            if c1 <= c0 or r1 <= r0: return (np.zeros(0), np.zeros(0), np.zeros(0)) if donde else np.zeros(0)
            cx, cy = np.meshgrid(x0 + np.arange(c0, c1) + 0.5, y1 - np.arange(r0, r1) - 0.5); gu = shapely.transform(g, lambda P: np.column_stack(TU.transform(P[:, 0], -P[:, 1])))
            m = shapely.contains_xy(gu, cx, cy); s_ = S[r0:r1, c0:c1][m]; t_ = Tt[r0:r1, c0:c1][m]; ok = (s_ > -32768) & (t_ > -32768); v = (s_[ok].astype('float32') - t_[ok]) / 100
            return (v, cx[m][ok], cy[m][ok]) if donde else v
        # --- Intendencia
        d = lee(z, 'im-manzanas'); MZ = []
        for q, R in (d or {}).get('f', []):
            g = poli(R[0])
            if g is not None and ('m', q[0]) not in vistos: vistos.add(('m', q[0])); MZ.append(g); C['manz'].append(dm(g))
        d = lee(z, 'im-libres'); LIB = []
        for q, R in (d or {}).get('f', []):
            g = poli(R[0], 0.4)
            if g is None or ('l', q[0]) in vistos: continue
            vistos.add(('l', q[0])); LIB.append(g); C['plaza' if q[4] in ('PLAZA', 'PLAZOLETA', 'PLAZUELA', 'EXPLANADA') else 'verde'].append(dm(g))
        d = lee(z, 'im-vias')
        for q, R in (d or {}).get('f', []):
            if ('v', q[3]) in vistos: continue
            vistos.add(('v', q[3])); P = xz(R[0]); a = ANCHO.get(q[5])
            if a and len(P) >= 2: C['calles'].append([a * 10] + ldm(P))
            if q[5] in ('AVENIDA', 'RAMBLA') and len(P) >= 2: C['ejes'].append(ldm(P))
        # --- OpenStreetMap
        d = lee(z, 'osm'); OE = []
        for p, t, c in (d or {}).get('f', []):
            if p.get('building') and t in ('Polygon', 'MultiPolygon') and p.get('building') not in ('roof',):
                for anillo in ([c[0]] if t == 'Polygon' else [q[0] for q in c]):
                    g = poli(anillo, 0.2)
                    if g is not None and g.area >= 12: OE.append((g, p))
            elif p.get('natural') == 'tree' and t == 'Point': C['arb'] += ldm(xz([c]))
            elif p.get('barrier') == 'wall' and t == 'LineString': C['muros'].append([24] + ldm(xz(c)))
            elif p.get('railway') in ('rail', 'light_rail') and t == 'LineString' and not p.get('tunnel'): C['vias'].append(ldm(xz(c)))
            elif (p.get('leisure') in ('park', 'garden') or p.get('landuse') in ('grass', 'village_green') or p.get('natural') in ('grassland', 'scrub', 'wood')) and t == 'Polygon' and not LIB:
                g = poli(c[0], 0.4)
                if g is not None: C['verde'].append(dm(g))
        # --- los edificios: por padrón
        d = lee(z, 'im-parcelas'); PA = []
        for q, R in (d or {}).get('f', []):
            g = poli(R[0], 0.1)
            if g is not None and ('p', q[0]) not in vistos: vistos.add(('p', q[0])); PA.append((g, int(q[1] or 0)))
        arbol = STRtree([g for g, _ in PA]) if PA else None; en = collections.defaultdict(list); sueltos = []
        for g, p in OE:   # cada edificio de OSM, al padrón donde cae su centro
            c = g.representative_point(); k = next((int(i) for i in arbol.query(c) if PA[int(i)][0].contains(c)), None) if arbol is not None else None
            (en[k] if k is not None else sueltos).append((g, p))
        libres = STRtree(LIB) if LIB else None
        def alto_de(g, p, minimo):   # (alto en metros, de dónde salió)
            a = altos(g)
            if a.size >= 6:
                c = a[a > 2.0]
                if c.size >= max(4, a.size * minimo): return float(np.percentile(c, 75)), 'ide'
                if not p: return 0, 'vacio'   # un lote sin edificio dibujado y que el vuelo muestra sin construir
            n = 0
            if p:
                try: n = float(str(p.get('height') or '').replace('m', '').strip() or 0) or float(p.get('building:levels') or 0) * 3.1
                except ValueError: n = 0
            if n: return n, 'osm'
            return (6.0, 'despues') if a.size >= 6 else (7.5, 'supuesto')   # dibujado en OSM pero el vuelo no lo muestra: se hizo después de 2018 · sin dato del vuelo
        def a_ciudad(q): return shapely.transform(q, lambda P: np.column_stack([np.asarray(UT.transform(P[:, 0], P[:, 1])[0]), -np.asarray(UT.transform(P[:, 0], P[:, 1])[1])]))
        def manchas(cx, cy, m, g, minimo, cuantas, crece=0.0):   # las celdas marcadas, juntadas en polígonos (en metros de la ciudad, recortados al lote g): [(polígono, celdas suyas)]
            if m.sum() < minimo: return []
            u = shapely.union_all(shapely.box(cx[m] - 0.5, cy[m] - 0.5, cx[m] + 0.5, cy[m] + 0.5)); out = []
            for q in sorted(getattr(u, 'geoms', [u]), key=lambda q: -q.area)[:cuantas]:
                if q.geom_type != 'Polygon' or q.area < minimo: continue
                d = shapely.contains_xy(q, cx, cy) & m; q = Polygon(q.exterior); q = (q.buffer(crece, join_style='mitre') if crece else q).simplify(1.6); rr = q.minimum_rotated_rectangle
                if rr.area and q.area / rr.area > 0.78: q = rr   # casi un rectángulo: queda prolijo
                q = a_ciudad(q).intersection(g)
                if q.geom_type == 'MultiPolygon': q = max(q.geoms, key=lambda w: w.area)
                if q.geom_type == 'Polygon' and q.area >= minimo * 0.8 and d.sum() >= minimo * 0.6: out.append((q, d))
            return out
        def torres(g):   # lo que en un lote sobresale bien por encima del resto (una torre sobre su basamento): [(polígono, alto)] y el alto del resto. Sale del vuelo, celda por celda
            v, cx, cy = altos(g, True); c = v > 2.0
            if c.sum() < 250: return [], None
            base = float(np.percentile(v[c], 40)); tope = float(np.percentile(v[c], 97))
            if tope - base < 9: return [], None
            m = v > base + max(6.0, 0.45 * (tope - base))
            if m.sum() < 50 or m.sum() > 0.8 * c.sum(): return [], None
            out = [(q, float(np.percentile(v[d], 80))) for q, d in manchas(cx, cy, m, g, 50, 3)]; r_ = c & ~m; return out, (float(np.percentile(v[r_], 75)) if r_.sum() >= 20 else None)
        def sueltas(g):   # un lote a medio construir (un galpón en un terreno grande): cada construcción por separado, con su forma según el vuelo. Devuelve (cuánto del lote está construido, [(polígono, alto)])
            if H is None: return None, []
            S, Tt, x0, y1 = H; bx = g.bounds; ex, ny = TU.transform([bx[0], bx[2], bx[0], bx[2]], [-bx[1], -bx[1], -bx[3], -bx[3]]); c0, c1 = max(int(min(ex) - x0) - 2, 0), min(int(max(ex) - x0) + 3, S.shape[1]); r0, r1 = max(int(y1 - max(ny)) - 2, 0), min(int(y1 - min(ny)) + 3, S.shape[0])
            if c1 - c0 < 3 or r1 - r0 < 3: return None, []
            s_ = S[r0:r1, c0:c1]; t_ = Tt[r0:r1, c0:c1]; V = np.where((s_ > -32768) & (t_ > -32768), (s_.astype('float32') - t_) / 100, np.nan); cx, cy = np.meshgrid(x0 + np.arange(c0, c1) + 0.5, y1 - np.arange(r0, r1) - 0.5)
            gu = shapely.transform(g, lambda P: np.column_stack(TU.transform(P[:, 0], -P[:, 1]))); M = shapely.contains_xy(gu, cx, cy) & ~np.isnan(V)
            if M.sum() < 6: return None, []
            A = np.nan_to_num(V, nan=0.0); P = np.pad(A, 1, mode='edge'); viz = np.stack([P[1 + i:P.shape[0] - 1 + i, 1 + j:P.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); parejo = (viz.max(0) - viz.min(0)) < 1.6   # un techo es parejo; la copa de un árbol, no
            alto = M & (V > 2.5); B = alto & parejo; fr = float(alto.sum()) / float(M.sum())
            return fr, [(q, float(np.percentile(V[d.reshape(V.shape)], 75))) for q, d in manchas(cx.ravel(), cy.ravel(), B.ravel(), g, 25, 14, 1.0)]
        def pon(g, p, clave, minimo):
            h, de = alto_de(g, p, minimo); cuenta[de] += 1
            if h < 2.2: return
            k = zlib.crc32(repr(clave).encode()) & 0xffff; col = [PARED[k % len(PARED)], TECHO[(k >> 5) % len(TECHO)]]
            if de == 'ide' and g.area >= 300:
                tt, resto = torres(g)
                if tt:
                    cuenta['torres'] += len(tt); h = resto if resto else h
                    for q, ht in tt: C['edif'].append([round(min(ht, 200) * 10)] + col + dm(q))
            C['edif'].append([round(min(h, 180) * 10)] + col + dm(g))
        for i, (g, pad) in enumerate(PA):
            LOT.append([pad] + dm(g))
            if en.get(i):
                for j, (ge, p) in enumerate(en[i]): pon(ge, p, (pad, j), 0.1)
                try: resto = g.difference(shapely.union_all([ge.buffer(0.3) for ge, _ in en[i]]))   # lo del lote que OSM no dibujó: si el vuelo lo muestra construido, también va
                except Exception: resto = None
                for j, q in enumerate(sorted(getattr(resto, 'geoms', [resto]) if resto is not None and not resto.is_empty else [], key=lambda q: -q.area)[:4]):
                    if q.geom_type == 'Polygon' and q.area >= 40: pon(Polygon(q.exterior).simplify(0.3), None, (pad, 'r', j), 0.3)
            elif libres is not None and any(LIB[int(k)].contains(g.representative_point()) for k in libres.query(g)): cuenta['plaza'] += 1
            else:   # sin dibujo en OSM: el lote entero si el vuelo lo muestra lleno; si está a medio construir, cada construcción con su forma
                fr, L2 = sueltas(g)
                if fr is None or (fr >= 0.72 and g.area < 3000): pon(g, None, (pad, 0), 0.3)
                elif fr >= 0.03:
                    for j, (q, h) in enumerate(L2):
                        if h >= 2.5: k = zlib.crc32(repr((pad, 'c', j)).encode()) & 0xffff; C['edif'].append([round(min(h, 180) * 10), PARED[k % len(PARED)], TECHO[(k >> 5) % len(TECHO)]] + dm(q)); cuenta['sueltas'] += 1
                else: cuenta['vacio'] += 1
        for j, (g, p) in enumerate(sueltos): pon(g, p, ('s', round(g.centroid.x), round(g.centroid.y)), 0.1)   # fuera de todo padrón (el puerto, la rambla)
        print('   ', z, '· manzanas', len(MZ), '· padrones', len(PA), '· edificios de OSM', len(OE), '· hojas de altura', len(hojas), '· alturas:', dict(cuenta))
    C['pal'] = PAL; return C, LOT

def cortar_lotes(LOT, lado=LADO):   # los padrones, por baldosa (no se dibujan: sirven para ubicar el lugar de un cliente)
    B = collections.defaultdict(list)
    for a in LOT:
        P = pares(a, 1); c = centro(P); k = (math.floor(c[0] / lado), math.floor(c[1] / lado)); B[k].append([a[0]] + [v for x, z in P for v in (round((x - k[0] * lado) * 10), round((z - k[1] * lado) * 10))])
    return B

# ---------------------------------------------------------------- las direcciones oficiales (números de puerta), para ubicar un lugar por calle y número
# calles.json: [[código, nombre], …] por orden alfabético · d/NNN.json (NNN = código % 128): { código: [números, x, z, padrones] }, con los números ordenados.
# Para que pese poco, números, x y z van como «el primero y después cuánto cambia» (x y z en metros desde el origen de la ciudad). El padrón dice qué lote es.
def puertas(carpeta, sal):
    import gzip
    from pyproj import CRS, Transformer
    d = json.load(gzip.open(os.path.join(carpeta, 'ciudad', 'puertas.json.gz'), 'rt', encoding='utf-8')); c = d['c']; n = len(d['lon'])
    tm = CRS.from_proj4('+proj=tmerc +lat_0=%f +lon_0=%f +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m' % (ORIGEN[0], ORIGEN[1])); e, nn = Transformer.from_crs(4326, tm, always_xy=True).transform(d['lon'], d['lat'])
    C = collections.defaultdict(dict); nombres = {}
    for i in range(n):
        cod, num = c['COD_NOMBRE'][i], c['NUM_PUERTA'][i]
        if not cod or not num or num <= 0: continue
        nombres[cod] = c['NOM_CALLE'][i]; C[cod].setdefault(int(num), (round(e[i]), round(-nn[i]), int(c['PADRON'][i] or 0)))   # si un número está dos veces (con letra), queda el primero
    os.makedirs(os.path.join(sal, 'd'), exist_ok=True); B = collections.defaultdict(dict); delta = lambda L: [L[0]] + [L[i] - L[i - 1] for i in range(1, len(L))]
    for cod, D in C.items():
        N = sorted(D); B[cod % 128][str(cod)] = [delta(N), delta([D[k][0] for k in N]), delta([D[k][1] for k in N]), [D[k][2] for k in N]]
    peso = 0
    for k, o in B.items(): t = json.dumps(o, separators=(',', ':')); open(os.path.join(sal, 'd', '%03d.json' % k), 'w').write(t); peso += len(t)
    json.dump(sorted(([cod, nom] for cod, nom in nombres.items() if cod in C), key=lambda x: x[1]), open(os.path.join(sal, 'calles.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('%d calles · %d puertas · %.0f KB en %d archivos' % (len(C), sum(len(D) for D in C.values()), peso / 1024, len(B)))

def main():
    A = sys.argv[1:]; LOT = []
    if len(A) == 3 and A[0] == 'puertas': return puertas(A[1], A[2])
    if len(A) >= 4 and A[0] == 'datos':
        ciudad, LOT = desde_datos(A[1], A[3:]); sal = A[2]; ciudad['credito'] = '© OpenStreetMap · Intendencia de Montevideo · IDE Uruguay'
        ciudad['fuente'] = 'Manzanas, padrones, calles y espacios libres: Intendencia de Montevideo (datos abiertos). Contornos de edificios, vías, muros y árboles: © colaboradores de OpenStreetMap (ODbL). Alturas: IDE Uruguay, vuelo 2017-2018 (datos abiertos).'
    elif len(A) == 2: ciudad = json.load(open(A[0])); sal = A[1]
    else: sys.exit('armar.py datos <carpeta de datos> <salida> <zona> [zona…]   ·   armar.py <ciudad.json> <salida>')
    os.makedirs(os.path.join(sal, 'l'), exist_ok=True)
    for d in (sal, os.path.join(sal, 'l')):
        for f in os.listdir(d):
            if f.endswith('.json'): os.remove(os.path.join(d, f))
    nom = lambda k: '%04d-%04d' % (k[0] + 1000, k[1] + 1000); B = cortar(ciudad); idx = {}; peso = 0; CAPAS = ('manz', 'camp', 'verde', 'plaza', 'calles', 'edif', 'vias', 'ejes', 'muros', 'arb', 'lej')
    for k, d in sorted(B.items()):
        if not any(d.get(c) for c in ('edif', 'manz', 'camp', 'verde', 'plaza', 'muros', 'arb', 'vias', 'calles')): continue
        t = json.dumps({c: d[c] for c in CAPAS if d.get(c)}, separators=(',', ':')); open(os.path.join(sal, nom(k) + '.json'), 'w').write(t); peso += len(t); idx[nom(k)] = [len(d.get('edif') or []), len(d.get('manz') or []) + len(d.get('camp') or [])]
    nl = 0
    for k, L in sorted(cortar_lotes(LOT).items()): json.dump(L, open(os.path.join(sal, 'l', nom(k) + '.json'), 'w'), separators=(',', ':')); nl += len(L)
    if not nl: os.rmdir(os.path.join(sal, 'l'))
    v = zlib.crc32(json.dumps({nom(k): B[k] for k in B}, sort_keys=True).encode()) % 100000   # cambia cuando cambian los datos: así nadie se queda con baldosas viejas
    json.dump({'v': v, 'nombre': 'Montevideo', 'origen': ORIGEN, 'lado': LADO, 'pal': ciudad.get('pal') or ['#d9d4c8'], 'fuente': ciudad.get('fuente') or '', 'credito': ciudad.get('credito') or '© OpenStreetMap', 'lotes': nl > 0, 'b': idx},
              open(os.path.join(sal, 'indice.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('%d baldosas · %d edificios · %d manzanas · %d padrones · %.0f KB en total, la más pesada %.0f KB' % (len(idx), sum(a for a, _ in idx.values()), sum(b for _, b in idx.values()), nl, peso / 1024,
          max(os.path.getsize(os.path.join(sal, k + '.json')) for k in idx) / 1024))

if __name__ == '__main__': main()
