"""Planos inventados · los archivos: los trazos de dibujo.py pasan a DXF, a PDF (escrito a mano, para poder imitar lo que sacan los programas de CAD) y a imagen."""
import math, random, zlib, subprocess, tempfile, re
from pathlib import Path
import ezdxf
from ezdxf.enums import TextEntityAlignment as AL
from PIL import ImageFont
from shapely.geometry import LineString, box
from dibujo import bloques, explota, anillos, simple, gira
from modelo import puntos_arco

FUENTE = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', 1000)
ancho = lambda t, h: FUENTE.getlength(t) / 1000 * h / 0.716   # h es el alto de la mayúscula, como en el CAD
num = lambda v, dec=2, sep=',': f'{v:.{dec}f}'.replace('.', sep)
def rayas(P, ang, paso):
    x0, y0, x1, y1 = P.bounds; c = ((x0 + x1) / 2, (y0 + y1) / 2); d = math.hypot(x1 - x0, y1 - y0) / 2 + paso; out = []; k = -d
    while k <= d:
        L = P.intersection(LineString([gira((-d, k), ang, c), gira((d, k), ang, c)])); k += paso
        for g in (L.geoms if hasattr(L, 'geoms') else [L]):
            if g.geom_type == 'LineString' and g.length > 0.01: out.append((g.coords[0], g.coords[-1]))
    return out
def cota(a, b, d, cl, fmt, h=0.13, marca='tilde'):
    """Una cota deshecha en trazos: línea, dos líneas de referencia, las tildes (o flechas) y el número."""
    L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (-u[1], u[0]); p = lambda q, k, t=0: (q[0] + n[0] * k + u[0] * t, q[1] + n[1] * k + u[1] * t); s = 1 if d > 0 else -1; g = math.degrees(math.atan2(u[1], u[0])); g = g - 180 if g > 91 else g + 180 if g <= -89 else g; k = 0.09 if abs(g - math.degrees(math.atan2(u[1], u[0]))) < 1 else -0.09
    T = [('L', p(a, d), p(b, d), cl), ('L', p(a, s * 0.12), p(a, d + s * 0.1), cl), ('L', p(b, s * 0.12), p(b, d + s * 0.1), cl), ('T', fmt(L), p(a, d + k * (h / 0.13), L / 2), h, g, cl, 'b')]
    for q, z in ((a, 1), (b, -1)):
        if marca == 'tilde': T.append(('L', p(q, d - 0.06, -0.06), p(q, d + 0.06, 0.06), cl))
        else: T += [('L', p(q, d), p(q, d + 0.04, z * 0.12), cl), ('L', p(q, d), p(q, d - 0.04, z * 0.12), cl)]
    return T

# ---------- DXF ----------
def dxf(T, f, capas, u=1, ins=6, ver='R2010', hoja='linea', mtext=False, sucio=None, cotas='dim', fmt=num, laminas=None, basura=0, apagadas=(), anida=0, splines=True):
    """capas: clase → (capa, color, grosor en centésimas, tipo de línea). u: unidades del dibujo por metro. sucio: azar para líneas repetidas y corridas."""
    cl_nombre = capas.get('_bloques'); capas = {k: v for k, v in capas.items() if k != '_bloques'}; d = ezdxf.new(ver, setup=True); m = d.modelspace(); d.header['$INSUNITS'] = ins; B = bloques(hoja); hechos = {}; Q = random.Random(7)
    P = lambda p: (p[0] * u, p[1] * u)
    for k, (n, c, w, *lt) in capas.items():
        if n not in d.layers: d.layers.add(n, color=c, **({'lineweight': w} if ver not in ('R12',) else {}), **({'linetype': lt[0]} if lt else {}))
    for n, como in apagadas: (d.layers.get(n) if n in d.layers else d.layers.add(n)).__getattribute__(como)()
    at = lambda cl: {'layer': capas.get(cl, ('0', 7, 0))[0]}
    def pone(M, k, r, cl0=None):
        cl = cl0 or r[-1]
        if k == 'L': M.add_line(P(r[0]), P(r[1]), dxfattribs=at(r[2]))
        elif k == 'A': M.add_arc(P(r[0]), r[1] * u, r[2], r[3], dxfattribs=at(r[4]))
        elif k == 'C': M.add_circle(P(r[0]), r[1] * u, dxfattribs=at(r[2]))
        elif k == 'E': M.add_ellipse(P(r[0]), (max(r[1], r[2]) * u * math.cos(math.radians(r[3] + (90 if r[2] > r[1] else 0))), max(r[1], r[2]) * u * math.sin(math.radians(r[3] + (90 if r[2] > r[1] else 0)))), min(r[1], r[2]) / max(r[1], r[2]), dxfattribs=at(r[4])) if ver != 'R12' else M.add_circle(P(r[0]), r[1] * u, dxfattribs=at(r[4]))
        elif k == 'P': (M.add_lwpolyline if ver != 'R12' else M.add_polyline2d)([P(q) for q in r[0]], close=r[1], dxfattribs=at(r[2]))
        elif k == 'W': M.add_lwpolyline([P(q) for q in r[0]], dxfattribs={**at(r[2]), 'const_width': r[1] * u})
        elif k == 'S':
            if splines: M.add_spline([P(q) + (0,) for q in r[0]], dxfattribs=at(r[1]))
            else: M.add_polyline2d([P(q) for q in r[0]], dxfattribs=at(r[1]))
        elif k == 'T':
            if mtext and r[4] == 'texto': M.add_mtext(r[0], dxfattribs={**at(r[4]), 'char_height': r[2] * u, 'insert': P(r[1]), 'attachment_point': 5, 'rotation': r[3]})
            else: M.add_text(r[0], height=r[2] * u, rotation=r[3], dxfattribs=at(r[4])).set_placement(P(r[1]), align={'c': AL.MIDDLE_CENTER, 'i': AL.LEFT, 'b': AL.BOTTOM_CENTER}[r[5]])
        elif k in ('F', 'H'):
            h = M.add_hatch(color=capas.get(r[1], ('0', 7))[1], dxfattribs=at(r[1]))
            if k == 'H': h.set_pattern_fill('ANSI31', scale=r[3] * u / 3.175, angle=r[2] - 45)
            for g in (r[0].geoms if hasattr(r[0], 'geoms') else [r[0]]):
                h.paths.add_polyline_path([P(q) for q in simple(list(g.exterior.coords))], is_closed=True, flags=1)
                for i in g.interiors: h.paths.add_polyline_path([P(q) for q in simple(list(i.coords))], is_closed=True, flags=16)
        elif k == 'D':
            if cotas == 'dim':
                D = m.add_aligned_dim(p1=P(r[0]), p2=P(r[1]), distance=r[2] * u, override={'dimtxt': 0.13 * u, 'dimasz': 0.1 * u, 'dimexe': 0.08 * u, 'dimexo': 0.1 * u, 'dimgap': 0.04 * u, 'dimdec': 2 if u < 10 else 0, 'dimtad': 1, 'dimblk': 'ARCHTICK', 'dimlfac': 1}, dxfattribs=at(r[3])); D.render()
            else:
                for kk, *rr in cota(r[0], r[1], r[2], r[3], fmt): pone(M, kk, rr)
        elif k == 'B':
            n, p, g, sx, sy, cl, atr = r; nom = (cl_nombre or {}).get(n, n)
            if nom not in hechos:
                b = d.blocks.new(nom); hechos[nom] = 1
                for kk, *rr in B[n]: pone(b, kk, rr)
                if anida and n not in ('PUERTA',):   # un bloque adentro de otro, girado y a otra escala
                    e = d.blocks.new(nom + '$0'); e.add_blockref(nom, (0, 0), dxfattribs={'rotation': -90, 'xscale': 0.5, 'yscale': 0.5}); hechos[nom + '$0'] = 1
            if anida and n not in ('PUERTA',): i = M.add_blockref(nom + '$0', P(p), dxfattribs={**at(cl or B[n][0][-1]), 'rotation': g + 90, 'xscale': sx * 2, 'yscale': sy * 2})
            else: i = M.add_blockref(nom, P(p), dxfattribs={**at(cl or B[n][0][-1]), 'rotation': g, 'xscale': sx, 'yscale': sy})
            for t, v in atr.items(): i.add_attrib(t, v, (p[0] * u + 0.2 * u, p[1] * u + 0.2 * u), dxfattribs={'height': 0.1 * u, **at('etiqueta_eq')})
    for k, *r in T:
        pone(m, k, r)
        if sucio and k == 'L':   # líneas repetidas, encimadas a medias y otras partidas en dos
            z = Q.random()
            if z < sucio: m.add_line(P(r[0]), P(r[1]), dxfattribs=at(r[2]))
            elif z < sucio * 1.6: a, b = r[0], r[1]; i, j = Q.uniform(0, 0.4), Q.uniform(0.6, 1); q = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); m.add_line(P(q(i)), P(q(j)), dxfattribs=at(r[2]))
    for _ in range(basura): x, y = Q.uniform(-2, 12) * u, Q.uniform(-2, 9) * u; m.add_point((x, y)); m.add_line((x, y), (x + Q.uniform(-.02, .02) * u, y + Q.uniform(-.02, .02) * u))
    if laminas: laminas(d, u)
    d.saveas(f)

# ---------- PDF ----------
# letra de un solo trazo, como las SHX del CAD: cada letra, sus líneas en una caja de 4 × 6
LETRAS = {k: [[(int(p[i]), int(p[i + 1])) for i in range(0, len(p), 2)] for p in v.split()] for k, v in zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,-/:+()= ', """002640 1232|00063645443303 3342413000|4536160501103041|00062644422000|40000646 0333|000646 0333|45361605011030414323|0006 4046 0343|2026|4641301001|0006 4602 1340|060040|0006234640
00064046|103041453616050110|00063645443303|103041453616050110 2240|00063645443303 2340|453616050413334241301001|2026 0646|060110304146|062046|0610233046|0046 0640|0623 4623 2320|06460040
103041453616050110|152620|05163645440040|0516364544334241301001|30360242|460603334241301001|4536160501103041423303|064610|13040516364544331302011030414233|43130405163645413010|2021|2110|1333|0046|2122 2425|2125 0343|30121436|10323416|0242 0444|""".replace('\n', '|').split('|'))}
SIN = str.maketrans('ÁÉÍÓÚÑÜáéíóúñü²', 'AEIOUNUAEIOUNU2')
def trazo(t, x, y, h, g, al):
    t = t.translate(SIN).upper(); w = len(t) * 6 - 2; k = h / 6; x0 = 0 if al == 'i' else -w * k / 2; y0 = -h / 2 if al == 'c' else 0
    return [[gira((x0 + (i * 6 + a) * k, y0 + b * k), g, (x, y)) for a, b in L] for i, c in enumerate(t) for L in LETRAS.get(c, []) if len(L) > 1]

class Pdf:
    def __init__(s): s.o = [None, None]; s.pag = []; s.ocg = {}   # objetos 1 (catálogo) y 2 (páginas), al final
    def pone(s, d, st=None):
        if st is not None: z = zlib.compress(st, 9); s.o.append(d.replace('>>', f'/Length {len(z)} /Filter /FlateDecode >>', 1).encode() + b'\nstream\n' + z + b'\nendstream') if d.count('>>') == 1 else s.o.append((d[:-2] + f'/Length {len(z)} /Filter /FlateDecode >>').encode() + b'\nstream\n' + z + b'\nendstream')
        else: s.o.append(d.encode('latin-1'))
        return len(s.o)
    def capa(s, n):
        if n not in s.ocg: s.ocg[n] = s.pone(f'<< /Type /OCG /Name ({n}) >>')
        return f'/C{list(s.ocg).index(n)}'
    def guarda(s, f, apagadas=()):
        s.o[1] = f"<< /Type /Pages /Kids [{' '.join(f'{i} 0 R' for i in s.pag)}] /Count {len(s.pag)} >>".encode()
        oc = f" /OCProperties << /OCGs [{' '.join(f'{i} 0 R' for i in s.ocg.values())}] /D << /ON [{' '.join(f'{i} 0 R' for n, i in s.ocg.items() if n not in apagadas)}] /OFF [{' '.join(f'{i} 0 R' for n, i in s.ocg.items() if n in apagadas)}] >> >>" if s.ocg else ''
        s.o[0] = f'<< /Type /Catalog /Pages 2 0 R{oc} >>'.encode(); out = b'%PDF-1.7\n%\xe2\xe3\xcf\xd3\n'; pos = []
        for i, x in enumerate(s.o): pos.append(len(out)); out += f'{i + 1} 0 obj\n'.encode() + x + b'\nendobj\n'
        x = len(out); out += f'xref\n0 {len(s.o) + 1}\n0000000000 65535 f \n'.encode() + b''.join(f'{p:010d} 00000 n \n'.encode() for p in pos) + f'trailer\n<< /Size {len(s.o) + 1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n'.encode(); Path(f).write_bytes(out)
    def hoja(s, T, mm, esc, o, estilo, giro=0, pedazos=0, guiones=False, arcos='bezier', capas=False, form=False, letra='texto', cm=1, papel=(), fmt=num, notas=True):
        """T: trazos en metros · mm: tamaño de la hoja · esc: 50 = 1:50 · o: dónde cae el (0, 0) del plano, en mm · estilo: clase → (color, grosor mm, guiones) · papel: trazos en milímetros de la hoja (marco, rótulo)."""
        W, H = mm; K = 72 / 25.4; Q = random.Random(11); C = []; notasL = []; k = K / cm; E = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.')
        def emite(T, t, esc1):
            for q, *r in T:
                cl = r[-1] if q not in ('T', 'H', 'D', 'B') else {'T': 4, 'H': 1, 'D': 3, 'B': 5}[q]; cl = r[cl] if isinstance(cl, int) else cl
                col, gr, *gu = estilo.get(cl, estilo.get('*', ((0, 0, 0), 0.13)))
                if col is None: continue
                if capas: C.append(f'/OC {s.capa(cl)} BDC')
                C.append(f"{' '.join(E(c) for c in col)} RG {' '.join(E(c) for c in col)} rg {E(gr * k)} w")
                def linea(a, b):
                    A, B = t(a), t(b); L = math.dist(A, B)
                    if gu and gu[0]:
                        dd = [z * k for z in gu[0]]; pos = 0; i = 0
                        if not guiones: C.append(f"[{' '.join(E(z) for z in dd)}] 0 d {E(A[0])} {E(A[1])} m {E(B[0])} {E(B[1])} l S [] 0 d"); return
                        while pos < L:
                            z = min(L, pos + dd[i % len(dd)]); p = lambda v: (A[0] + (B[0] - A[0]) * v / L, A[1] + (B[1] - A[1]) * v / L)
                            if i % 2 == 0: a1, b1 = p(pos), p(z); C.append(f'{E(a1[0])} {E(a1[1])} m {E(b1[0])} {E(b1[1])} l S')
                            pos = z; i += 1
                        return
                    if pedazos and L > pedazos * k:
                        n = max(1, round(L / (pedazos * k * Q.uniform(0.6, 1.6)))); C.append(f'{E(A[0])} {E(A[1])} m')
                        for i in range(1, n + 1): v = i / n; x, y = A[0] + (B[0] - A[0]) * v, A[1] + (B[1] - A[1]) * v; C.append(f'{E(x)} {E(y)} l'); C.append(f'S {E(x)} {E(y)} m' if i < n and Q.random() < 0.6 else '')
                        C.append('S'); return
                    C.append(f'{E(A[0])} {E(A[1])} m {E(B[0])} {E(B[1])} l S')
                def poli(P, cierra=False): P = [t(p) for p in P]; C.append(' '.join(f"{E(x)} {E(y)} {'l' if i else 'm'}" for i, (x, y) in enumerate(P)) + (' s' if cierra else ' S'))
                def bez(c, rx, ry, a0, a1, g=0):
                    if a1 <= a0: a1 += 360
                    n = max(1, math.ceil((a1 - a0) / 90 - 1e-9)); d = math.radians((a1 - a0) / n); f = 4 / 3 * math.tan(d / 4); z = []
                    for i in range(n):
                        u, v = math.radians(a0) + d * i, math.radians(a0) + d * (i + 1); pt = [(math.cos(u), math.sin(u)), (math.cos(u) - f * math.sin(u), math.sin(u) + f * math.cos(u)), (math.cos(v) + f * math.sin(v), math.sin(v) - f * math.cos(v)), (math.cos(v), math.sin(v))]; pt = [t(gira((x * rx, y * ry), g, c)) for x, y in pt]
                        z.append((f'{E(pt[0][0])} {E(pt[0][1])} m ' if not i else '') + ' '.join(f'{E(x)} {E(y)}' for x, y in pt[1:]) + ' c')
                    C.append(' '.join(z) + ' S')
                if q == 'L': linea(r[0], r[1])
                elif q == 'P':
                    if gu and gu[0]: [linea(a, b) for a, b in zip(r[0], r[0][1:] + (r[0][:1] if r[1] else []))]
                    else: poli(r[0], r[1])
                elif q == 'A': bez(r[0], r[1], r[1], r[2], r[3]) if arcos == 'bezier' else poli(puntos_arco(r[0], r[1], r[2], r[3] if r[3] > r[2] else r[3] + 360, 4))
                elif q == 'C': bez(r[0], r[1], r[1], 0, 360) if arcos == 'bezier' else poli(puntos_arco(r[0], r[1], 0, 360, 12))
                elif q == 'E': bez(r[0], r[1], r[2], 0, 360, r[3]) if arcos == 'bezier' else poli([gira((r[1] * math.cos(math.radians(i * 12)), r[2] * math.sin(math.radians(i * 12))), r[3], r[0]) for i in range(31)])
                elif q == 'S': poli(r[0])
                elif q == 'W': C.append(f'{E(r[1] * 1000 / esc1 * k)} w'); linea(*r[0])
                elif q == 'F':
                    for g in (r[0].geoms if hasattr(r[0], 'geoms') else [r[0]]):
                        C.append(' '.join(' '.join(f"{E(x)} {E(y)} {'l' if i else 'm'}" for i, (x, y) in enumerate(t(p) for p in simple(list(z.coords)))) + ' h' for z in [g.exterior, *g.interiors]) + ' f*')
                elif q == 'H': [linea(a, b) for a, b in rayas(r[0], r[2], r[3])]
                elif q == 'T':
                    tx, p, h, g, _, al = r; x, y = t(p); hp = h * 1000 / esc1 * k
                    if letra == 'trazo':
                        for L in trazo(tx, p[0], p[1], h, g, al): poli(L)
                        if notas: w = len(tx) * h; b = p[1] - (h * 0.6 if al == 'c' else h * 0.1); notasL.append((tx, [v * cm for v in (*t((p[0] - (0 if al == 'i' else w / 2), b)), *t((p[0] + (w if al == 'i' else w / 2), b + h * 1.2)))]))
                    else:
                        w = ancho(tx, hp); dx, dy = (0 if al == 'i' else -w / 2), (-hp / 2 if al == 'c' else 0); c, z = math.cos(math.radians(g)), math.sin(math.radians(g)); tt = tx.encode('cp1252', 'replace').decode('latin-1').replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
                        C.append(f'BT /F1 {E(hp / 0.716)} Tf {c:.5f} {z:.5f} {-z:.5f} {c:.5f} {E(x + dx * c - dy * z)} {E(y + dx * z + dy * c)} Tm ({tt}) Tj ET')
                elif q == 'D':
                    for z in cota(r[0], r[1], r[2], r[3], fmt): emite([z], t, esc1)
                elif q == 'B': emite(explota(bloques()[r[0]], r[1], r[2], r[3], r[4], r[5]), t, esc1)
                if capas: C.append('EMC')
        emite(papel, lambda p: (p[0] * k, p[1] * k), 1000); emite(T, lambda p: ((o[0] + p[0] * 1000 / esc) * k, (o[1] + p[1] * 1000 / esc) * k), esc)
        F = s.pone('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); oc = f" /Properties << {' '.join(f'/C{i} {n} 0 R' for i, n in enumerate(s.ocg.values()))} >>" if s.ocg else ''; res = f'<< /Font << /F1 {F} 0 R >>{oc} >>'; cu = '\n'.join(C).encode('latin-1')
        if form: X = s.pone(f'<< /Type /XObject /Subtype /Form /BBox [0 0 {W * k:.1f} {H * k:.1f}] /Resources {res} >>', cu); res = f'<< /XObject << /X0 {X} 0 R >> >>'; cu = f'q {cm} 0 0 {cm} 0 0 cm /X0 Do Q'.encode()
        elif cm != 1: cu = f'q {cm} 0 0 {cm} 0 0 cm\n'.encode() + cu + b'\nQ'
        c = s.pone('<< >>', cu); an = [s.pone(f"<< /Type /Annot /Subtype /Square /F 4 /T (AutoCAD SHX Text) /Contents ({tx.encode('cp1252', 'replace').decode('latin-1').replace('(', chr(92) + '(').replace(')', chr(92) + ')')}) /Rect [{' '.join(E(v) for v in re)}] /Border [0 0 0] /C [] >>") for tx, re in notasL]
        s.pag.append(s.pone(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {W * K:.2f} {H * K:.2f}]{f' /Rotate {giro}' if giro else ''} /Resources {res} /Contents {c} 0 R{f' /Annots [{chr(32).join(f'{i} 0 R' for i in an)}]' if an else ''} >>")); return s

def imagen(pdf, dpi=150, pagina=1):
    from PIL import Image
    with tempfile.TemporaryDirectory() as t: subprocess.run(['pdftoppm', '-r', str(dpi), '-f', str(pagina), '-l', str(pagina), '-png', str(pdf), t + '/p'], check=True); return Image.open(next(Path(t).glob('*.png'))).convert('RGB').copy()
