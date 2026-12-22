"""Planos inventados · el dibujo: pasa un Plano (modelo.py) a trazos sueltos, cada uno con su clase (muro, puerta, ventana, texto…).
Trazos: ('L', a, b, clase) línea · ('A', centro, r, a0, a1, clase) arco antihorario · ('P', puntos, cerrada, clase) · ('C', centro, r, clase) · ('E', centro, rx, ry, giro, clase) elipse
('T', texto, (x, y), alto, giro, clase, alineación) · ('F', polígono, clase) relleno · ('H', polígono, clase, ángulo, paso) rayado · ('B', bloque, (x, y), giro, sx, sy, clase, atributos)
('D', a, b, separación, clase) cota · ('S', puntos, clase) a mano alzada."""
import math
from shapely.geometry import Polygon, LineString, box
from shapely.affinity import rotate, translate
from modelo import arco, puntos_arco

rad = math.radians
def gira(p, g, o=(0, 0)): c, s = math.cos(rad(g)), math.sin(rad(g)); return (o[0] + p[0] * c - p[1] * s, o[1] + p[0] * s + p[1] * c)
def anillos(P): return [list(r.coords) for g in (P.geoms if hasattr(P, 'geoms') else [P]) if not g.is_empty for r in [g.exterior, *g.interiors]]
def simple(P): # saca los puntos que quedaron en el medio de un lado recto
    P = [p for i, p in enumerate(P) if math.dist(p, P[i - 1]) > 1e-6]; n = len(P); out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        if abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-6 * max(1e-3, math.dist(a, b) + math.dist(b, c)): out.append(b)
    return out
rect = lambda x0, y0, x1, y1, c: ('P', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], True, c)

# ---------- bloques: dibujos sueltos en metros, con el origen donde los pone un dibujante ----------
def bloques(hoja='linea'):
    m = 'mueble'; B = {
      'PUERTA': [('L', (0, 0), (0, 1), 'puerta') if hoja == 'linea' else rect(0, 0, 0.05, 1, 'puerta'), ('A', (0, 0), 1, 0, 90, 'puerta')],
      'ESCRITORIO': [rect(-0.7, -0.35, 0.7, 0.35, m), rect(-0.25, 0.1, 0.25, 0.2, m)],
      'SILLA': [rect(-0.23, -0.2, 0.23, 0.22, m), ('A', (0, 0.0), 0.29, 50, 130, m)],
      'MESA_REUNION': [rect(-1.2, -0.55, 1.2, 0.55, m)] + [rect(x - 0.22, y - 0.2, x + 0.22, y + 0.2, m) for x in (-0.8, 0, 0.8) for y in (-0.85, 0.85)],
      'SOFA': [rect(-0.95, -0.4, 0.95, 0.4, m), ('L', (-0.95, 0.18), (0.95, 0.18), m), ('L', (-0.75, -0.4), (-0.75, 0.18), m), ('L', (0.75, -0.4), (0.75, 0.18), m), ('L', (0, -0.4), (0, 0.18), m)],
      'INODORO': [rect(-0.2, 0.15, 0.2, 0.33, 'sanitario'), ('E', (0, -0.08), 0.18, 0.25, 0, 'sanitario')],
      'LAVATORIO': [rect(-0.28, -0.22, 0.28, 0.22, 'sanitario'), ('E', (0, -0.02), 0.2, 0.14, 0, 'sanitario'), ('C', (0, 0.15), 0.02, 'sanitario')],
      'MESADA': [rect(-0.9, -0.3, 0.9, 0.3, m), rect(-0.5, -0.18, 0.0, 0.18, m), rect(0.03, -0.18, 0.4, 0.18, m)],
      'HELADERA': [rect(-0.33, -0.33, 0.33, 0.33, m), ('L', (-0.33, -0.27), (0.33, -0.27), m)],
      'ESTANTERIA': [rect(-0.9, -0.2, 0.9, 0.2, m), ('L', (-0.9, -0.2), (0.9, 0.2), m), ('L', (-0.9, 0.2), (0.9, -0.2), m)],
      'ARCHIVO': [rect(-0.23, -0.3, 0.23, 0.3, m), ('L', (-0.23, -0.25), (0.23, -0.25), m)],
      'CAMA': [rect(-0.7, -0.95, 0.7, 0.95, m), rect(-0.6, 0.55, -0.05, 0.9, m), rect(0.05, 0.55, 0.6, 0.9, m), ('L', (-0.7, 0.4), (0.7, 0.4), m)],
      'AUTO': [rect(-0.9, -2.2, 0.9, 2.2, m), rect(-0.7, -0.9, 0.7, 0.9, m)],
      'CAMARA': [('C', (0, 0), 0.12, 'equipo'), ('P', [(0.1, 0.06), (0.34, 0.16), (0.34, -0.16), (0.1, -0.06)], False, 'equipo')],
      'AP': [('C', (0, 0), 0.16, 'equipo'), ('C', (0, 0), 0.09, 'equipo'), ('C', (0, 0), 0.02, 'equipo')],
      'RACK': [rect(-0.3, -0.4, 0.3, 0.4, 'equipo'), ('L', (-0.3, -0.4), (0.3, 0.4), 'equipo'), ('L', (-0.3, 0.4), (0.3, -0.4), 'equipo')],
      'TOMA': [('P', [(-0.09, 0), (0.09, 0), (0, 0.15)], True, 'equipo')],
      'NORTE': [('C', (0, 0), 0.5, 'simbolo'), ('L', (0, -0.6), (0, 0.6), 'simbolo'), ('L', (0, 0.6), (-0.15, 0.2), 'simbolo'), ('L', (0, 0.6), (0.15, 0.2), 'simbolo'), ('T', 'N', (0, 0.75), 0.3, 0, 'simbolo', 'c')] }
    return B
def explota(B, p, g, sx, sy, cl=None):
    """Un bloque puesto, deshecho en trazos (como cuando el dibujante lo «explota»)."""
    t = lambda q: gira((q[0] * sx, q[1] * sy), g, p); out = []
    for k, *r in B:
        if k == 'L': out.append(('L', t(r[0]), t(r[1]), cl or r[2]))
        elif k == 'P': out.append(('P', [t(q) for q in r[0]], r[1], cl or r[2]))
        elif k == 'C': out.append(('C', t(r[0]), r[1] * abs(sx), cl or r[2]))
        elif k == 'E': out.append(('E', t(r[0]), r[1] * abs(sx), r[2] * abs(sy), r[3] + g, cl or r[4]))
        elif k == 'T': out.append(('T', r[0], t(r[1]), r[2] * abs(sy), g, cl or r[4], r[5]))
        elif k == 'A':
            a0, a1 = r[2], r[3]
            if sx * sy < 0: a0, a1 = (180 - a1, 180 - a0) if sx < 0 else (-a1, -a0)
            elif sx < 0: a0, a1 = a0 + 180, a1 + 180
            out.append(('A', t(r[0]), r[1] * abs(sx), (a0 + g) % 360, (a1 + g) % 360, cl or r[4]))
    return out

def dibujar(p, **o):
    """El plano entero en trazos. Opciones: muro doble|simple|lleno|rayado|sucio|ancho, hoja linea|rect, vent [corrimientos de −1 a 1], caras (las líneas de la pared siguen en la ventana),
    bloques (puertas y muebles como bloques), nombres (función sobre el texto), alto (de letra), m2, niveles, etiquetas, revoque (separación de la línea de adentro), camara (corrimientos de las líneas del medio en los muros gruesos)."""
    O = dict(muro='doble', hoja='linea', vent=[-0.18, 0.18], caras=True, bloques=False, nombres=str.upper, alto=0.18, m2=None, niveles=False, etiquetas=False, umbral=False, eje_puerta=False, pbloque='PUERTA', muebles=True, equipos=True, rotulos=True, trama=45, paso=0.06, revoque=0, camara=()); O.update(o); T = []; B = bloques(O['hoja'])
    def pone(n, q, g, sx, sy, cl, at=None): T.append(('B', n, q, g, sx, sy, cl, at or {})) if O['bloques'] else T.extend(explota(B[n], q, g, sx, sy, cl))
    rectas = [m for m in p.muros if not m['f']]; curvas = [m for m in p.muros if m['f']]; cl = lambda m: 'vidrio' if m['tipo'] == 'vidrio' else 'muro'; M = O['muro']
    grupos = [[m for m in rectas if cl(m) == k] for k in ('muro', 'vidrio')]
    if M == 'simple':
        for m in rectas:
            t = 0
            for g in sorted(m['h'], key=lambda g: g['s']): T.append(('L', p.en(m, t), p.en(m, g['s']), cl(m))); t = g['s'] + g['w']
            T.append(('L', p.en(m, t), m['b'], cl(m)))
        for m in curvas: T.append(('A', *arco(m['a'], m['b'], m['f']), cl(m)))
    elif M == 'sucio':   # cada pared con su rectángulo propio, sin limpiar los encuentros
        for m in rectas:
            for r in anillos(p.cuerpo(m)): T += [('L', a, b, cl(m)) for a, b in zip(simple(r), simple(r)[1:] + simple(r)[:1])]
    elif M == 'ancho':
        for m in rectas:
            t = 0
            for g in [*sorted(m['h'], key=lambda g: g['s']), None]:
                a, b = p.en(m, t), p.en(m, g['s']) if g else m['b']; T.append(('W', [a, b], m['e'], cl(m))); t = g['s'] + g['w'] if g else 0
    else:
        for G, k in zip(grupos, ('muro', 'vidrio')):
            if not G: continue
            P = p.lleno(G)
            if k == 'vidrio' and grupos[0]: P = P.difference(p.lleno(grupos[0]))
            for r in anillos(P): q = simple(r); T += [('L', a, b, k) for a, b in zip(q, q[1:] + q[:1])] if M != 'lleno' or k == 'vidrio' else []
            if k == 'muro' and M == 'lleno': T.append(('F', P, 'muro'))
            if k == 'muro' and M == 'rayado': T.append(('H', P, 'rayado', O['trama'], O['paso']))
            if k == 'muro' and O['revoque']: T += [('L', a, b, 'revoque') for r in anillos(P.buffer(-O['revoque'], join_style=2)) for q in [simple(r)] for a, b in zip(q, q[1:] + q[:1])]
            if k == 'muro' and O['camara']:   # muro doble: las dos hojas y el aire del medio, cortado en los huecos
                for m in G:
                    if m['e'] < 0.25: continue
                    L = p.largo(m); C = [(g['s'], g['s'] + g['w']) for g in sorted(m['h'], key=lambda g: g['s'])]; t = 0
                    for a, b in C + [(L, L)]:
                        if a - t > 0.1: T += [('L', p.en(m, t, x), p.en(m, a, x), 'revoque') for x in O['camara']]
                        t = b
    if M != 'simple':
        for m in curvas:
            c, r, a0, a1 = arco(m['a'], m['b'], m['f']); otros = p.lleno([q for q in p.muros if q is not m])
            for d in (-m['e'] / 2, m['e'] / 2):
                L = LineString(puntos_arco(c, r + d, a0, a1, 0.25)).difference(otros); L = max(L.geoms, key=lambda q: q.length) if hasattr(L, 'geoms') else L; A = [math.degrees(math.atan2(y - c[1], x - c[0])) for x, y in (L.coords[0], L.coords[-1])]; T.append(('A', c, r + d, A[0], A[1], cl(m)))
    # puertas y ventanas
    np = nv = 0
    for m in p.muros:
        if m['f']: continue
        L, u, n = p.marco(m); ang = math.degrees(math.atan2(u[1], u[0])); e = m['e'] / 2
        for g in m['h']:
            s, w, k = g['s'], g['w'], g['k']; en = lambda t, d: p.en(m, t, d)
            if k in ('puerta', 'vidrio', 'doble'):
                hs = [(s, 1, w)] if g['bis'] == 'a' else [(s + w, -1, w)]
                if k == 'doble': hs = [(s, 1, w / 2), (s + w, -1, w / 2)]
                var = g.get('v')   # puertas sin arco: solo la hoja abierta, la hoja a 45° o la hoja cerrada dentro de la pared
                if var:
                    h, d, r = hs[0]; z = g['lado'] * e
                    if var == 'cerrada': T.append(('P', [en(s, -0.02), en(s + w, -0.02), en(s + w, 0.02), en(s, 0.02)], True, 'puerta'))
                    else: a = 1 if var == 'hoja' else 0.7071; T.append(('L', en(h, z), en(h + (0 if var == 'hoja' else d * r * a), z + g['lado'] * r * a), 'puerta'))
                for h, d, r in [] if var else hs: pone('PUERTA', en(h, 0 if O['eje_puerta'] or M == 'simple' else g['lado'] * e), ang, d * r, g['lado'] * r, 'puerta')
                if O['umbral']: T += [('L', en(s, x), en(s + w, x), 'umbral') for x in ((-e, e) if O['umbral'] == 2 else (e,))]
                np += 1; tag = f"P{(np - 1) % 4 + 1}"
            elif k in ('corred', 'placard'):
                for a, d in ((s, 0.03), (s + w / 2 - 0.05, -0.03)): T.append(('P', [en(a, d - 0.02), en(a + w / 2 + 0.05, d - 0.02), en(a + w / 2 + 0.05, d + 0.02), en(a, d + 0.02)], True, 'puerta'))
                tag = 'PC'
            elif k == 'ventana':
                of = [x * e for x in O['vent']] + ([-e, e] if O['caras'] and M != 'simple' else [])
                for x in of: T.append(('L', en(s, x), en(s + w, x), 'ventana'))
                if M == 'simple':
                    for t in (s, s + w): T.append(('L', en(t, -0.08), en(t, 0.08), 'ventana'))
                nv += 1; tag = f"V{(nv - 1) % 3 + 1}"
            else: tag = ''
            if O['etiquetas'] and tag: T.append(('T', tag, en(s + w / 2, -g['lado'] * (e + 0.25)), 0.12, 0, 'etiqueta', 'c'))
    for q in p.col:
        x, y = q['p']; P = box(x - q['w'] / 2, y - q['d'] / 2, x + q['w'] / 2, y + q['d'] / 2); T.append(('P', simple(anillos(P)[0]), True, 'columna'))
        if M in ('lleno', 'rayado'): T.append(('F', P, 'columna'))
    for q in p.esc:
        g, (x, y), w, l, n = q['giro'], q['p'], q['w'], q['l'], q['n']; t = lambda a, b: gira((a, b), g, (x, y))
        T += [('L', t(0, l * i / n), t(w, l * i / n), 'escalera') for i in range(n + 1)] + [('L', t(0, 0), t(0, l), 'escalera'), ('L', t(w, 0), t(w, l), 'escalera')]
        T += [('L', t(w / 2, 0.15), t(w / 2, l - 0.2), 'escalera'), ('L', t(w / 2, l - 0.2), t(w / 2 - 0.1, l - 0.4), 'escalera'), ('L', t(w / 2, l - 0.2), t(w / 2 + 0.1, l - 0.4), 'escalera'), ('T', 'SUBE', t(w / 2, -0.3), 0.12, 0, 'texto', 'c')]
    if O['muebles']:
        for q in p.mue:
            if q['k'] == 'CUADROS':   # piso de cerámicas: la grilla recortada al ambiente
                P = q['pol']; x0, y0, x1, y1 = P.bounds; a = q.get('paso', 0.3); i = 0
                while x0 + i * a < x1: L = P.intersection(LineString([(x0 + i * a, y0), (x0 + i * a, y1)])); T += [('L', *g.coords[:2], 'piso') for g in (L.geoms if hasattr(L, 'geoms') else [L]) if g.length > 0.01]; i += 1
                i = 0
                while y0 + i * a < y1: L = P.intersection(LineString([(x0, y0 + i * a), (x1, y0 + i * a)])); T += [('L', *g.coords[:2], 'piso') for g in (L.geoms if hasattr(L, 'geoms') else [L]) if g.length > 0.01]; i += 1
            else: pone(q['k'], q['p'], q['giro'], q.get('sx', 1), q.get('sy', 1), None)
    if O['equipos']:
        for q in p.eq:
            if q['k'] in B: pone(q['k'], q['p'], q['giro'], 1, 1, None, {'NOMBRE': q['n']} if q['n'] and O['bloques'] else None)
            if q['n'] and not O['bloques']: T.append(('T', q['n'], (q['p'][0] + 0.2, q['p'][1] + 0.22), 0.1, 0, 'etiqueta_eq', 'i'))
    if O['rotulos']:
        m2 = [a['m2'] for a in p.esperado()['ambientes']] if O['m2'] else []
        for i0, a in enumerate(p.amb):
            if a.get('mudo'): continue
            x, y = a['p']; tx = a.get('txt') or O['nombres'](a['n']); L = tx.split('\n'); h = a.get('h', O['alto'])
            for i, q in enumerate(L): T.append(('T', q, (x, y - i * h * 1.6), h, a.get('giro', 0), 'texto', 'c'))
            y -= len(L) * h * 1.6
            if O['m2']: T.append(('T', O['m2'](m2[i0]), (x, y), h * 0.7, 0, 'texto', 'c')); y -= h * 1.3
            if O['niveles']: T.append(('T', '+0.15', (x, y), h * 0.6, 0, 'texto', 'c'))
    T += [(q[0], *q[1:]) for q in p.extra]
    return T
