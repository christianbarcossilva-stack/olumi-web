"""Planos inventados para probar el lector (motor/beta/lector) · el modelo: paredes por su eje, con sus huecos, ambientes, muebles y equipos.
De acá salen dos cosas: el dibujo (cada archivo a su manera, ver generar.py) y lo que el lector tiene que encontrar (esperado).
Todo en metros, con la Y hacia arriba como en el CAD. En una pared, «lado» 1 es la izquierda de a→b."""
import math
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import unary_union, polygonize

R = lambda v, n=4: round(v, n)
def arco(a, b, f):
    """Arco de a hasta b con flecha f (+ hacia la izquierda de a→b): centro, radio y ángulos en grados, siempre antihorario."""
    dx, dy = b[0] - a[0], b[1] - a[1]; c = math.hypot(dx, dy); h = abs(f); r = (c * c / 4 + h * h) / (2 * h); s = 1 if f > 0 else -1
    nx, ny = -dy / c * s, dx / c * s; cx, cy = (a[0] + b[0]) / 2 - nx * (r - h), (a[1] + b[1]) / 2 - ny * (r - h)
    A, B = math.degrees(math.atan2(a[1] - cy, a[0] - cx)), math.degrees(math.atan2(b[1] - cy, b[0] - cx))
    return (cx, cy), r, *((B, A) if s > 0 else (A, B))
def puntos_arco(c, r, a0, a1, paso=2):
    if a1 < a0: a1 += 360
    n = max(2, math.ceil((a1 - a0) / paso)); return [(c[0] + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), c[1] + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

class Plano:
    def __init__(s, nombre, e=0.15): s.nombre = nombre; s.e = e; s.muros = []; s.amb = []; s.col = []; s.esc = []; s.mue = []; s.eq = []; s.extra = []
    def muro(s, a, b, e=None, tipo='maciza', f=0, **o): m = dict(a=a, b=b, e=e or s.e, tipo=tipo, f=f, h=[], **o); s.muros.append(m); return m
    def cadena(s, pts, e=None, cierra=False, **o): P = pts + [pts[0]] if cierra else pts; return [s.muro(P[i], P[i + 1], e, **o) for i in range(len(P) - 1)]
    @staticmethod
    def largo(m): return math.dist(m['a'], m['b'])
    def hueco(s, m, k, c, w, bis='a', lado=1, **o): m['h'].append(dict(k=k, s=c - w / 2, w=w, bis=bis, lado=lado, **o)); return m['h'][-1]
    def puerta(s, m, c, w=0.8, bis='a', lado=1, **o): return s.hueco(m, 'puerta', c, w, bis, lado, **o)
    def cruce(s, m, a, b):
        """Dónde corta la recta a-b al eje de la pared m."""
        p, q = m['a'], m['b']; x1, y1, x2, y2, x3, y3, x4, y4 = *a, *b, *p, *q; d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d; return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
    def ventana(s, m, c, w=1.5, **o): return s.hueco(m, 'ventana', c, w, **o)
    def ambiente(s, n, x, y, tipo=None, **o): s.amb.append(dict(n=n, p=(x, y), tipo=tipo, **o))
    def columna(s, x, y, w=0.3, d=None): s.col.append(dict(p=(x, y), w=w, d=d or w))
    def escalera(s, x, y, w, l, giro=0, n=14): s.esc.append(dict(p=(x, y), w=w, l=l, giro=giro, n=n))   # x, y: esquina de abajo; se sube hacia +Y del dibujo girado
    def mueble(s, k, x, y, giro=0, **o): s.mue.append(dict(k=k, p=(x, y), giro=giro, **o))
    def equipo(s, k, x, y, n='', giro=0, **o): s.eq.append(dict(k=k, p=(x, y), n=n, giro=giro, **o))
    def mover(s, dx, dy):
        m = lambda p: (p[0] + dx, p[1] + dy)
        for q in s.muros: q['a'], q['b'] = m(q['a']), m(q['b'])
        for L in (s.amb, s.col, s.esc, s.mue, s.eq):
            for q in L: q['p'] = m(q['p'])
        s.extra = [(k, m(p), *r) for k, p, *r in s.extra]; return s
    # ---------- geometría ----------
    def marco(s, m):
        L = s.largo(m); u = ((m['b'][0] - m['a'][0]) / L, (m['b'][1] - m['a'][1]) / L); return L, u, (-u[1], u[0])
    def en(s, m, t, d=0): L, u, n = s.marco(m); return (m['a'][0] + u[0] * t + n[0] * d, m['a'][1] + u[1] * t + n[1] * d)
    def eje(s, m): return LineString(puntos_arco(*arco(m['a'], m['b'], m['f']))) if m['f'] else LineString([m['a'], m['b']])
    def libre(s, m, p): return not any(q is not m and s.eje(q).distance(Point(p)) < q['e'] / 2 + 0.02 for q in s.muros)
    def cuerpo(s, m, huecos=True):
        """La pared en planta. Las puntas que se juntan con otra pared se estiran medio grosor, para que la esquina quede llena."""
        if m['f']: return s.eje(m).buffer(m['e'] / 2, cap_style='flat')
        L, h = s.largo(m), m['e'] / 2; t0 = 0 if s.libre(m, m['a']) else -h; t1 = L if s.libre(m, m['b']) else L + h
        q = lambda a, b, d=0: Polygon([s.en(m, a, -h - d), s.en(m, b, -h - d), s.en(m, b, h + d), s.en(m, a, h + d)]); P = q(t0, t1)
        if huecos and m['h']: P = P.difference(unary_union([q(g['s'], g['s'] + g['w'], 0.01) for g in m['h']]))
        return P
    def lleno(s, muros=None, huecos=True): return unary_union([s.cuerpo(m, huecos) for m in (s.muros if muros is None else muros)])
    # ---------- lo que el lector tiene que encontrar ----------
    def esperado(s):
        E = dict(paredes=[], aberturas=[], ambientes=[], columnas=[], escaleras=[], muebles=[], equipos=[])
        for m in s.muros:
            E['paredes'].append(dict(a=[R(v) for v in m['a']], b=[R(v) for v in m['b']], e=m['e'], tipo=m['tipo'], **({'f': m['f']} if m['f'] else {})))
            L, u, n = s.marco(m)
            for g in m['h']:
                c = s.en(m, g['s'] + g['w'] / 2); o = dict(k=g['k'], x=R(c[0]), y=R(c[1]), w=R(g['w']), u=[R(u[0]), R(u[1])])
                if g.get('v') == 'cerrada': pass   # dibujada cerrada: no se sabe para dónde abre
                elif g['k'] in ('puerta', 'vidrio', 'doble'): o['abre'] = [R(n[0] * g['lado']), R(n[1] * g['lado'])]
                if 'abre' in o and g['k'] != 'doble': h = s.en(m, g['s'] if g['bis'] == 'a' else g['s'] + g['w']); o['bis'] = [R(h[0]), R(h[1])]
                E['aberturas'].append(o)
        # los ambientes son las caras que cierran los ejes de las paredes (con «corte»: donde el dibujo no tiene pared y hay dos nombres)
        largo = lambda m: LineString([s.en(m, -0.02), s.en(m, s.largo(m) + 0.02)])   # un pelo más largas, para que se crucen
        def curva(m): c, r, a0, a1 = arco(m['a'], m['b'], m['f']); g = math.degrees(0.02 / r); return LineString(puntos_arco(c, r, a0 - g, a1 + g))
        L = [curva(m) if m['f'] else largo(m) for m in s.muros] + [LineString(c) for c in getattr(s, 'cortes', [])]; caras = list(polygonize(unary_union(L))); macizo = s.lleno(huecos=False)
        for a in s.amb:
            F = [c for c in caras if c.contains(Point(a['p']))]
            if not F: raise SystemExit(f"{s.nombre}: «{a['n']}» no cae en ningún ambiente cerrado")
            f = min(F, key=lambda c: c.area); E['ambientes'].append(dict(n=a.get('lee', a['n']), tipo=a['tipo'], m2=R(f.difference(macizo).area, 2), eje=[[R(x), R(y)] for x, y in list(f.exterior.coords)[:-1]], **({'p': [R(v) for v in a['p']]})))
        for k, L in (('columnas', s.col), ('muebles', s.mue), ('equipos', s.eq)):
            for q in L:
                if not q.get('mudo'): E[k].append({**{c: v for c, v in q.items() if c not in ('p',)}, 'x': R(q['p'][0]), 'y': R(q['p'][1])})
        for q in s.esc: g = math.radians(q['giro']); c = (q['w'] / 2, q['l'] / 2); E['escaleras'].append(dict(x=R(q['p'][0] + c[0] * math.cos(g) - c[1] * math.sin(g)), y=R(q['p'][1] + c[0] * math.sin(g) + c[1] * math.cos(g)), w=q['w'], l=q['l'], giro=q['giro']))
        return E
