# Autos: chico (hatch), sedán, SUV y camioneta doble cabina. Diseño propio y genérico, sin marca. El medio del auto está en x = 0 y el frente mira a +x.
# Dos cascos (carrocería y vidrios, casco.py) y encima, recortadas, las chapas con sus juntas, las ópticas con su fondo y su tapa, las parrillas y los vidrios con el interior a la vista.
from casco import *
from acabados import modelo
SV = dict(r=0, hondo=0, luz=0)   # pegado: sin canto ni junta
CH = dict(r=.0045, hondo=.013, luz=.006, junta=True, malla=.14)   # una chapa: junta fina de 5 mm y malla pareja
KS = lambda m: (0, .25, .5, .75, 1) if m.fino else (0, .5, 1)

def fino(P, paso=.12): P = np.array(P, float); return np.array([p + (n - p) * k / m for p, n in zip(P, np.roll(P, -1, 0)) for m in [max(1, int(np.linalg.norm(n - p) / paso))] for k in range(m)])
def den(P, paso=.035): P = np.array(P, float); return [tuple(p + (n - p) * k / t) for p, n in zip(P, P[1:]) for t in [max(1, int(np.linalg.norm(n - p) / paso + .5))] for k in range(t)] + [tuple(P[-1])]   # una línea abierta con más puntos: así dos chapas vecinas comparten la misma junta
def rec(x0, z0, x1, z1, r=.02, n=3): return redondear([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], r, n)
def arco(xc, zc, R, a0, a1, n=12): t = np.radians(np.linspace(a0, a1, n)); return [(xc + R * cos(a), zc + R * sen(a)) for a in t]
def ot(C, f=0): C = np.array(C) * (-1, 1); return ccw(C + (f, 0))

# ---------- rueda: cubierta, aro, cinco rayos dobles, maza con sus tuercas, disco de freno y mordaza. y: la cara de afuera de la cubierta; mira a +y ----------
def rueda(m, x, y, R, an, rl, zona='aro', rayos=5, vuelta=.3):
    h, L = an / 2, (28, 14, 8)[m.q]; H = R - rl
    with m.en(x, y - h, R, rx=-pi / 2, ry=0):
        pf = ([(rl + .004, h - .022), (rl + H * .16, h - .006), (rl + H * .5, h), (R - .022, h - .010), (R - .004, h - .028), (R, h - .05), (R, -h + .05), (rl + H * .5, -h)], [(rl, h - .02), (rl + H * .5, h), (R - .01, h - .014), (R, h - .045), (R, -h + .05), (rl + H * .5, -h)], [(rl, h - .012), (R, h - .01), (R, -h)])[m.q]; m._goma(pf[::-1], L, R, h)
        if m.q == 2: m.torno([(rl, h - .015), (0, h - .02)], zona, L); return
        m.torno([(rl + .006, h - .021), (rl + .002, h - .008), (rl - .010, h - .010), (rl - .016, h - .034), (rl - .022, -h + .05)] if m.fino else [(rl + .006, h - .02), (rl - .012, h - .01), (rl - .02, -h + .05)], zona, (26, 14)[m.q], ang=50)
        m.torno([(rl - .02, h - .115), (0, h - .115)], 'hueco', (14, 10)[m.q]); m.torno([(rl * .72, h - .098), (.05, h - .098)], 'acero', (18, 10)[m.q]) if m.medio else None
        if m.fino:
            with m.en(rl * .52, .02, h - .10): m.caja(-.05, -.07, 0, .05, .07, .035, 'chasis', r=.01)
        for i in range(rayos):
            for d in (-1, 1):
                a = 2 * pi * i / rayos + vuelta + d * .175; b = 2 * pi * i / rayos + vuelta + d * .085; p0, p1 = V(.052 * cos(b), .052 * sen(b)), V((rl - .012) * cos(a), (rl - .012) * sen(a)); t = np.linspace(0, 1, (4, 2)[m.q])
                C = [(*(p0 + (p1 - p0) * k), h - .030 - .018 * sen(pi * k * .9) + .012 * k) for k in t]; w0, w1, e = .024, .017, .026
                m.barrido(C, [(-w0 / 2, -e), (w0 / 2, -e), (w0 / 2, -.004), (w0 / 2 - .004, 0), (-w0 / 2 + .004, 0), (-w0 / 2, -.004)] if m.fino else [(-w0 / 2, -e), (w0 / 2, -e), (w0 / 2, 0), (-w0 / 2, 0)], zona, arriba=(0, 0, 1), tapas=False, ang=50)
        m.torno([(.068, h - .058), (.066, h - .032), (.040, h - .026), (.030, h - .018), (0, h - .017)] if m.fino else [(.068, h - .05), (.06, h - .028), (0, h - .02)], zona, (14, 8)[m.q], ang=40)
        if m.fino: [m.torno([(.0085, h - .034), (.008, h - .024), (0, h - .023)], 'acero', 5, ang=60, cx=.052 * cos(a), cy=.052 * sen(a)) for a in np.arange(5) * 2 * pi / 5 + vuelta + pi / 5]
def pasarruedas(m, x, zc, R, y0, y1, a0=-12, a1=192):   # el hueco de la rueda: chapa oscura en arco y su fondo
    t = np.radians(np.linspace(a0, a1, (12, 8, 5)[m.q])); C = [(x + R * cos(a), (y0 + y1) / 2, zc + R * sen(a)) for a in t]; w = (y1 - y0) / 2; m.barrido(C, [(w, 0), (-w, 0), (-w, .01), (w, .01)], 'hueco', arriba=(cos(t[0]), 0, sen(t[0])), ang=60, tapas=False)
    P = np.array([(x + R * cos(a), zc + R * sen(a)) for a in t]); m._cose(np.stack([P[:, 0], np.full(len(P), y0), P[:, 1]], 1), np.tile(V(0, 1., 0), (len(P), 1)), [tuple(range(len(P)))], 'hueco')
PIN = 'auto'

class Auto:
    """Las medidas y las líneas de un auto. c: casco de la carrocería; g: el de los vidrios; el resto, contornos en (x, alto) o (y, alto) y lugares."""
    def __init__(q, **k): q.__dict__.update(k)

def chapas(m, A):
    c, g = A.c, A.g; L, F, T, S = c.lat, c.fre, c.tra, c; K = dict(da=True); (xa, xt), Rr = A.ejes, A.arco; tp = c.tope
    capo = lambda x: tp(x) + suave(x, *tabla(A.capo)); s1 = c.deX([(A.capo_f, tp(A.capo_f) - .01)])[0, 0]   # v de la junta del capó
    zs, xd, xb = A.zocalo, A.puerta, A.parante; zr = A.R; A.junta_f, A.junta_t, A.cola_p, A.linea_p, A.porton_d = (den(P) for P in (A.junta_f, A.junta_t, A.cola_p, A.linea_p, A.porton_l))
    filo = lambda xs: [(x, A.filo - c.sube * (x - c.xm)) for x in xs]; tup = getattr(A, 'borde', 0); lx_ = lambda a, b, n: np.unique(np.r_[np.linspace(a, b, n), a + tup * np.sign(b - a), b - tup * np.sign(b - a)]) if tup else np.linspace(a, b, n); gx = lambda a, b, n=9: [*c.hombro(lx_(a, b, n), KS(m)), filo(lx_(a, b, n))]; ga = lambda x, a, b: [arco(x, zr, Rr + d, a, b, 13) for d in ((.03, .062, .10) if m.fino else (.06,))]; gs = lambda a, b, n: [np.stack([np.linspace(a, b, n), q[:, 1]], 1) for q in c.hombro([c(V(s), V(.6))[0, 0] for s in np.linspace(a, b, n)], KS(m))]
    # el frente: una sola pieza que da la vuelta hasta los pasarruedas, con las bocas y el lugar de las ópticas
    a1 = A.corte; xj = xa + Rr * cos(math.radians(a1)); zj = zr + Rr * sen(math.radians(a1)); fa = A.faro(c); arr = [(s, tp(c(V(s), V(.6))[0, 0]) + .026) for s in np.linspace(-s1, s1, 15)]; lado = c.deX([(xj, zj), *arco(xa, zr, Rr, a1 - 8, -6, 5), (xa + Rr + .012, A.labio)])
    piso = [(float(s), A.labio) for s in np.linspace(lado[-1, 0], -lado[-1, 0], 9)[1:-1]]; sube = [tuple(p) for p in c.deX(A.junta_f)]
    cont = [*[tuple(p) for p in lado], *piso, *[(-a, b) for a, b in lado[::-1]], *[(-a, b) for a, b in sube], *arr, *sube[::-1]]
    boca = A.boca; m.piel(S, cont, PIN, [fa, ot(fa), *[c.deY(b) for b in boca], *([c.deY(b) for b in A.toma] if m.medio else [])], canto_h=(.006, .05), zb='negro', guias=gs(-s1, s1, 25), **CH)
    faros(m, A, fa); frente(m, A)
    with m.espejo(1):
        # guardabarros de adelante: de la junta del frente a la puerta, por arriba hasta el capó
        xs = np.linspace(A.capo_f, A.capo_a, 7); P = [*A.junta_f, *[(x, capo(x)) for x in xs], *[(x + .004, v) for x, v in A.linea_p[::-1]], (xd + .0, zs), (xa + Rr * cos(math.radians(188)), zs), *arco(xa, zr, Rr, 184, a1, 13)]; m.piel(L, P, PIN, guias=[*gx(xa + Rr + .05, xd), *ga(xa, 176, a1 + 4)], **K, **CH)
        # puertas
        pb = den([(xb[0], zs), (xb[1], .9), (xb[1], tp(xb[1]) - .01)], .05) if tup else [(xb[0], zs), (xb[1], .9)]   # borde tupido: la junta sigue la curva de la chapa en vez de cortarla derecho
        m.piel(L, [(xd, zs), *A.linea_p, *[(x, tp(x) + .012) for x in np.linspace(A.linea_p[-1][0], xb[1], 5)[1:]], *pb[::-1]], PIN, guias=gx(A.linea_p[-1][0] + .05, xb[1], 8), **K, **CH)
        if A.cola_p: m.piel(L, [*[(x - .001, z) for x, z in pb], *[(x, tp(x) + .012) for x in np.linspace(xb[1] - .001, A.cola_p[-1][0], 5)], *A.cola_p[::-1]], PIN, guias=gx(xb[1], A.cola_p[-1][0], 8), **K, **CH)
        # costado de atrás, da la vuelta hasta la óptica y el portón
        getattr(A, 'cola', cola)(m, A, filo)
        if m.medio:   # detrás de cada junta, un fondo oscuro
            for P in ([(xj, zj), *A.junta_f], [(xd, zs), *A.linea_p], [(xb[0], zs), (xb[1], .9), (xb[1], tp(xb[1]) - .02)], A.cola_p): P = np.array(den(P, .10)); w = np.array([.022, 0]); u = np.vstack([P - w, P + w]); n_ = len(P); p_ = L(*u.T) - V(0, .016, 0); m._cose(p_, np.tile(V(0, 1., 0), (len(u), 1)), [(i, i + 1, n_ + i + 1, n_ + i) for i in range(n_ - 1)], 'junta')
        # zócalo y pasarruedas
        m.piel(L, rec(xt + Rr - .02, A.bajo, xa - Rr + .02, zs - .004, .012, 1), 'negro', **K)
        for x in (xa, xt): pasarruedas(m, x, A.R, Rr - .006, A.media - .36, A.media - .03)
        ru = getattr(A, 'rueda', rueda); ru(m, xa, A.via, A.R, A.an, A.rl, rayos=A.rayos); ru(m, xt, A.via, A.R, A.an, A.rl, rayos=A.rayos, vuelta=.75)
        manijas(m, A); espejo(m, A); getattr(A, 'cabina', cabina)(m, A)
    capot(m, A, capo); arriba(m, A); atras(m, A); adentro_(m, A)
    m.caja(xt + Rr, -A.media + .12, A.bajo - .01, xa - Rr, A.media - .12, A.bajo + .02, 'negro', r=0); m.caja(xa - Rr, -A.media + .33, A.bajo, xa + Rr + .1, A.media - .33, A.bajo + .1, 'hueco', r=0); m.caja(xt - Rr - .1, -A.media + .33, A.bajo + .02, xt + Rr, A.media - .33, A.bajo + .12, 'hueco', r=0)

def faros(m, A, fa):   # la óptica: caja oscura, un proyector o dos con su aro, la línea de luz diurna y la tapa transparente
    c = A.c
    for C, s in ((fa, 1), (ot(fa), -1)):
        m.piel(c, C, 'hueco' if m.medio else 'faro', des=-.045 if m.medio else -.003, tol=.006, ang=30, **SV)
        if not m.medio: continue
        d = A.diurna(c); m.piel(c, d if s > 0 else ot(d), 'diurna', des=-.010, tol=.002, ang=16, **SV)
        if m.fino:
            m.piel(c, C, 'optica', des=-.0012, tol=.002, ang=16, **SV); b = A.brillo_f(c); m.piel(c, b if s > 0 else ot(b), 'cromo', des=-.034, tol=.005, ang=26, **SV)
            for y, z, r in A.proyector: p = c.fre(V(y * s), V(z))[0]; n = uni(V(1, .42 * s, 0)); m.hacia and _proy(m, p - n * .052, p - n * .014, r)
def _proy(m, a, b, r):
    with m.hacia(a, b) as l: m.torno([(r * 1.12, 0), (r * 1.12, l * .8), (r * .96, l), (r * .86, l * .62)], 'cromo', 12, ang=60); m.torno([(r * .88, l * .5), (r * .52, l * .84), (0, l * .96)], 'lente', 12, ang=80)

def frente(m, A):   # bocas de aire con sus lamas, patente, labio de abajo y detalles del paragolpes
    c = A.c; F = c.fre
    for i, b in enumerate(A.boca):
        m.piel(c, c.deY(b), 'hueco', des=-.055 if m.medio else -.004, tol=.02, ang=50, **SV); z0, z1 = b[:, 1].min(), b[:, 1].max(); n = A.lamas[i] if m.fino else (A.lamas[i] + 1) // 2 if m.medio else 0
        for k in range(n):
            z = z0 + (z1 - z0) * (k + .5) / n; Q = np.roll(b, -1, 0); xs = [p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) for p, q in zip(b, Q) if (p[1] > z) != (q[1] > z)]; w = max(xs); ys = np.linspace(-w, w, (9, 5)[m.q]); C = F(ys, np.full(len(ys), z)) - V(.022, 0, 0); h = (z1 - z0) / n * .42
            m.barrido(C, [(-.012, -h / 2), (.004, -h / 2), (.008, 0), (.004, h / 2), (-.012, h / 2)] if m.fino else rr(.014, h, 0), 'negro' if A.lamas[i] > 1 else 'brillo', ang=50, tapas=False)
        if m.fino: e = np.array(b) - afuera(ccw(b)) * .003 if False else b; m.franja(c, c.deY(e), .007, A.marco_b, des=.001, cerrada=True)
    for t in (A.toma if m.medio else ()): m.piel(c, c.deY(t), 'hueco', des=-.04, tol=.02, ang=50, **SV)
    y, z = A.patente; p = F(V(0.), V(z))[0]; m.caja(p[0] - .012, -.20, z - .055, p[0] + .010, .20, z + .055, 'patente', r=0)
    if m.medio: m.caja(p[0] - .03, -.212, z - .066, p[0] + .004, .212, z + .066, 'negro', r=.004)
    # labio negro de abajo
    e = c.deX([(A.ejes[0] + A.arco + .012, A.labio - .004)])[0, 0]; ss = np.linspace(-e, e, (19, 9, 5)[m.q]); m.tira(c, [[(s, v) for s in ss] for v in (A.bajo - .015, (A.bajo + A.labio) / 2, A.labio - .003)], 'negro')

def capot(m, A, capo):
    c, g = A.c, A.g; tp = c.tope; xw = lambda y: g.fre(y, np.full(len(np.atleast_1d(y)), A.torpedo))[:, 0]; s1 = c.deX([(A.capo_f, tp(A.capo_f) - .01)])[0, 0]
    ss = np.linspace(-s1, s1, 17); fr = c(ss, np.array([tp(c(V(s), V(.6))[0, 0]) + .031 for s in ss]))[:, :2]; lx = np.linspace(A.capo_f, A.capo_a, 7)[1:]; ld = [(x, c.lat(V(x), V(capo(x) + .004))[0, 1]) for x in lx]; ya = ld[-1][1]; ys = np.linspace(ya, -ya, 11); at = np.stack([xw(ys) + .065, ys], 1)
    m.piel(c.sobre, [*map(tuple, fr), *ld, *map(tuple, at), *[(x, -y) for x, y in ld[::-1]]], PIN, tol=(.004, .012, .04)[m.q], **CH)
    q = np.stack([xw(ys) - .06, ys], 1); m.piel(c.sobre, [*map(tuple, at + (.03, 0)), *map(tuple, q[::-1])], 'negro', des=-.022, tol=.02, ang=60, **SV)   # torpedo: donde descansan las escobillas
    if m.fino:
        for y0, y1, lg in A.escobillas:
            a = c.sobre(xw(V(y0)) + .03, V(y0))[0]; t = np.linspace(-.5, .5, 5) * lg; zc = A.torpedo + .055; b = g.fre(V((y0 + y1) / 2), V(zc))[0]; m.tubo([a + V(0, 0, .0), (a + b) / 2 + V(.02, 0, .022), b + V(.016, 0, .016)], .006, 'negro', 4); C = g.fre(y1 + t * .98 + .02, zc + .02 + t * .16) + V(.008, 0, .008); m.barrido(C, rr(.009, .009, 0), 'negro')

def ceja(A, x, xs): k = np.clip(min(xs[0] - x, x - xs[-1]) / .16, 0, 1); return A.canto * k * k * (3 - 2 * k)   # la canaleta del techo nace en las esquinas y entra hasta su lugar
def cabina(m, A):   # parantes, contorno de los vidrios del costado y los vidrios (lado izquierdo)
    g = A.g; G = g.lat; K = dict(da=True); tp = g.tope; Fr, Tr = g.gajo(1), g.gajo(-1); z0, v = A.base, A.vidrio
    bo = lambda K_, k, n=9: [(p[0], u) for u in np.linspace(z0, tp(K_(V(k), V(A.techo))[0, 0]) - .012, n) for p in K_(V(k), V(u))]; f, t = bo(Fr, A.py), bo(Tr, A.pyr); xs = np.linspace(f[-1][0] - .01, t[-1][0] + .01, 15)
    cont = [*f, *[(x, tp(x) + ceja(A, x, xs)) for x in xs], *t[::-1]]; m.piel(G, cont, PIN, [v], canto_h=(.004, .008), zb='negro', r=.004, hondo=.012, malla=.16, tol=(.005, .012, .05)[m.q], ang=(30, 45, 60)[m.q], guias=g.hombro(np.linspace(xs[0] - .03, xs[-1] + .03, 14), KS(m)), **K)
    m.piel(G, v, 'brillo', [p for p in A.panos], des=-.004, **SV, **K)
    for i, p in enumerate(A.panos): m.piel(G, p, 'vidrio' if not i else 'vidrioO', des=-.006, **SV, **K)
    if m.medio:   # moldura de abajo y el forro de adentro
        b = [p for p in v if p[1] < A.moldura]; b = np.array(sorted(b, key=lambda p: p[0])); m.franja(G, b[::-1], .016, A.marco_v, des=.003, da=True)
        if m.fino: m.piel(G, [*[q for q in f if q[1] < A.techo + .02], *[(x, tp(x) - .05) for x in xs[1:-1]], *[q for q in t[::-1] if q[1] < A.techo + .02]], 'interior', [v], des=.03, tol=.03, ang=60, **SV)

def arriba(m, A):   # parabrisas, luneta, techo
    g = A.g; z1 = A.techo; tp = g.tope; Fr, Tr = g.gajo(1), g.gajo(-1); b = .045
    def vidrio(K_, k, lo, hi, z, da=False):
        an = lambda v: suave(v, *g.B); marco = lambda d: ccw(redondear([(-k + (d + .006) / an(lo), lo + d), (k - (d + .006) / an(lo), lo + d), (k - (d + .006) / an(hi), hi - d), (-k + (d + .006) / an(hi), hi - d)], .035, 3)); m.piel(K_, marco(0), 'brillo', [marco(b)], des=-.002, da=da, **SV); m.piel(K_, marco(b), z, des=-.003, da=da, **SV)
    vidrio(Fr, A.py, A.torpedo - .02, z1 - .004, 'vidrio')
    if A.luneta: vidrio(Tr, A.pyr, *A.luneta, 'vidrioO', True)
    # techo: la chapa entre las dos canaletas; adelante y atrás baja hasta el vidrio
    N = (13, 7, 3)[m.q]; kf, kt = np.linspace(-A.py, A.py, N), np.linspace(-A.pyr, A.pyr, N); bo = lambda K_, ks: np.array([tp(K_(V(k), V(z1))[0, 0]) for k in ks]) + .014; F_, T_ = Fr(kf, bo(Fr, kf)), Tr(kt, bo(Tr, kt)); f1, t1 = Fr(V(A.py), V(tp(Fr(V(A.py), V(z1))[0, 0]) - .012))[0, 0] - .01, Tr(V(A.pyr), V(tp(Tr(V(A.pyr), V(z1))[0, 0]) - .012))[0, 0] + .01; xs = np.linspace(f1, t1, 15)
    lado = [(x, g.lat(V(x), V(tp(x) + ceja(A, x, xs) + .012))[0, 1]) for x in xs[1:-1]]; m.piel(g.sobre, [*[tuple(p) for p in F_[:, :2]], *lado, *[tuple(p) for p in T_[::-1, :2]], *[(x, -y) for x, y in lado[::-1]]], A.color_t, tol=(.003, .01, .04)[m.q], malla=.16, **SV)
    for K_, ks, da, z in ((Fr, kf, False, A.color_t), (Tr, kt, True, PIN)):
        H = np.array([q[:, 1] for q in g.hombro([K_(V(k), V(z1))[0, 0] for k in ks], KS(m))]); R = np.vstack([[z1 - .004 if K_ is Fr else A.luneta[1] - .002 if A.luneta else getattr(A, 'techo_t', z1) - .002] * len(ks), H, H[-1:] + .015]); m.tira(K_, [[(k, v) for k, v in zip(ks, r)] for r in R], z, da=da)
    if m.medio:
        for K_, k, lo, da in ((Fr, A.py, A.torpedo, False), (Tr, A.pyr, A.base, True)):
            for sg in (-1, 1): e = tp(K_(V(k), V(z1))[0, 0]) - .02; m.tira(K_, [[(sg * (k - .05), v), (sg * (k + .045), v)] for v in np.linspace(lo, e, 6)], 'junta', des=-.014, da=da)
        with m.espejo(1): X = np.linspace(xs[1], xs[-2], 15); m.franja(g.lat, [(x, tp(x) + ceja(A, x, xs) + .006) for x in X], .022, 'junta', des=-.004, da=True)
        p = g.sobre(V(A.antena), V(0.))[0]; za = getattr(A, 'z_antena', A.color_t)   # antena de aleta
        with m.en(*p): m.costado(redondear([(.075, -.006), (-.075, -.006), (-.092, .050), (-.070, .056)], [0, 0, .008, .02], 3), -.010, .010, za, r=.006, n=1)

def espejo(m, A):   # retrovisor: carcasa del color del auto, base y borde negros, el espejo y el giro
    x, z = A.retro; y = A.c.lat(V(x), V(z - .1))[0, 1]; k = A.k_retro
    with m.en(x, y - .005, z, 0, 0, 0, k):
        m.caja(-.052, .035, -.062, .058, .215, .068, getattr(A, 'z_retro', PIN), r=.038, n=2); m.caja(-.057, .050, -.050, -.040, .202, .056, 'negro', r=.02, n=2); m.tabla(-.0575, .126, .003, .003, .138, .088, 'cromo', r=0)
        if m.medio: m.caja(-.034, -.05, -.082, .040, .10, -.040, 'negro', r=.014); m.caja(.03, .09, -.006, .0592, .20, .006, 'giro', r=.004)
def manijas(m, A):
    if not m.medio: return
    zm = getattr(A, 'z_manija', PIN)
    for x, z in A.manija:
        y = A.c.lat(V(x), V(z))[0, 1]; m.piel(A.c.lat, elipse(.13, .056, 14, 2.4, x + .01, z), 'hueco', des=.001, da=True, tol=.01, ang=60, **SV); m.caja(x - .105, y + .012, z - .013, x + .105, y + .030, z + .013, zm, r=.009, n=2)
        for d in (-.085, .085): m.caja(x + d - .02, y - .01, z - .011, x + d + .02, y + .02, z + .011, zm, r=.005)

def adentro_(m, A):   # butacas, tablero, volante, piso y el revés de las puertas y del techo: por los vidrios se ve un auto, no el pasto (a media distancia los vidrios son oscuros)
    if not m.fino: return
    c, g = A.c, A.g; x0, x1 = A.dentro; zb = A.base; w = A.media - .1
    m.caja(x0, -w, A.bajo + .04, x1, w, A.bajo + .08, 'tablero', r=0); m.piel(g.sobre, rec(A.forro[0], -.46, A.forro[1], .46, .05, 1), 'interior', des=.03, da=True, tol=.03, ang=60, **SV)
    with m.espejo(1): m.piel(c.lat, [(x0, A.bajo + .06), (x1, A.bajo + .06), *[(x, c.tope(x) - .01) for x in np.linspace(x1, x0, 5)]], 'interior', des=.05, tol=.03, ang=60, **SV)
    ys = np.linspace(-1, 1, 7) * (w - .06); xw = g.fre(ys, np.full(7, A.torpedo + .02))[:, 0]; m.placa(np.vstack([[(A.butaca + .72, w - .06), (A.butaca + .72, -w + .06)], np.stack([xw - .04, ys], 1)]), A.torpedo - .32, A.torpedo - .005, 'tablero', r=.03, n=2)
    s = A.asiento
    for y in (.36, -.36): butaca(m, A.butaca, y, s)
    if A.fila2 is not None:
        with m.en(A.fila2, 0, 0): m.caja(-.02, -w + .1, s - .10, .50, w - .1, s + .06, 'interior', r=.05)
        with m.en(A.fila2 - .02, 0, s, ry=-.35): m.caja(-.07, -w + .1, 0, .07, w - .1, .56, 'interior', r=.05); [m.caja(-.045, y - .11, .56, .045, y + .11, .70, 'interior', r=.035) for y in (-.38, 0, .38)]
    m.caja(A.butaca - .3, -.09, A.bajo, A.butaca + .72, .09, s + .10, 'tablero', r=.03)
    with m.en(A.butaca + .60, .36, A.torpedo - .10, ry=-1.15): m.barrido([(.182 * cos(a), .182 * sen(a), 0) for a in np.arange(m.n(16, 8)) * 2 * pi / m.n(16, 8)], elipse(.030, .030, 5), 'negro', cerrado=True); m.caja(-.055, -.17, -.02, .035, .17, .006, 'negro', r=.008); m.cil(0, 0, -.16, -.01, .035, 'negro', 8)
    p = g.fre(V(0.), V(A.techo - .03))[0]; m.caja(p[0] - .13, -.12, p[2] - .075, p[0] - .10, .12, p[2] - .012, 'negro', r=.012)
def butaca(m, x, y, s):
    with m.en(x, y, 0): m.caja(-.24, -.25, s - .22, .27, .25, s + .05, 'interior', r=.05)
    with m.en(x - .22, y, s + .02, ry=-.32): m.caja(-.065, -.245, 0, .065, .245, .62, 'interior', r=.05); m.caja(-.045, -.13, .655, .045, .13, .84, 'interior', r=.04); [m.cilen((0, d, .60), (0, d, .68), .008, 'acero', 5, 0) for d in (-.06, .06)] if m.fino else None

def cola(m, A, filo):   # el costado de atrás (lado izquierdo): de la puerta al paragolpes, con el lugar de la óptica
    c, g = A.c, A.g; xt = A.ejes[1]; Rr, zr = A.arco, A.R; tp = c.tope; X = lambda P: [tuple(p) for p in c.deX(P)]; Y = lambda P: [tuple(p) for p in c.deY(P, -1)]
    top = X([(x, tp(x) + .02) for x in np.linspace(A.cola_p[-1][0], A.hombro_a, 6)]); cont = [*X([(x, z) for x, z in A.cola_p[::1]]), *top, *Y(A.porton_d), *X(A.junta_t), *X(arco(xt, zr, Rr, 180 - A.corte_t, -4, 13))]
    g_ = [[(c.deX([(x, v)])[0, 0], v) for x, v in l] for l in (*c.hombro(np.linspace(A.cola_p[-1][0], A.hombro_a, 9), KS(m)), filo(np.linspace(A.cola_p[2][0], A.hombro_a + .02, 9)))]
    m.piel(c, cont, PIN, [A.stop(c)], canto_h=(.005, .02), zb='negro', guias=g_, **CH)
    st = A.stop(c); m.piel(c, st, 'stopM' if not m.fino else 'stopF', des=-.004 if not m.fino else -.022, tol=.003, ang=20, **SV)
    if m.fino:
        for C, z in A.stop_d(c): m.piel(c, C, z, des=-.010, tol=.002, ang=16, **SV)
        m.piel(c, st, 'opticaR', des=-.0012, tol=.002, ang=16, **SV)

def atras(m, A):   # portón o baúl, paragolpes, patente, luces de abajo
    c, g = A.c, A.g; xt = A.ejes[1]; Rr, zr = A.arco, A.R; f = c.fin; tp = c.tope
    P = [tuple(p) for p in c.deX([*arco(xt, zr, Rr, 180 - A.corte_t, 186, 6), (xt - Rr - .012, A.labio)])]; sube = [tuple(p) for p in c.deX(A.junta_t[::-1])]; me = lambda L: [(2 * f - s, v) for s, v in L]; yj = A.porton_l[-1]; j = c.deY([yj], -1)[0]
    arr = [(s, yj[1]) for s in np.linspace(2 * f - j[0], j[0], 7)]; piso = [(s, A.labio) for s in np.linspace(P[-1][0], 2 * f - P[-1][0], 7)[1:-1]]
    cont = [*P, *piso, *me(P[::-1]), *me(sube), *arr, *sube[::-1]]; m.piel(c, cont, getattr(A, 'z_tras', PIN), [c.deY(h, -1) for h in A.boca_t], canto_h=(.005, .03), zb='negro', **CH)
    for h in A.boca_t: m.piel(c, c.deY(h, -1), 'negro', des=-.018, tol=.02, ang=50, **SV)
    e = c.deX([(xt - Rr - .012, A.labio - .004)])[0, 0]; ss = np.linspace(e, 2 * f - e, (15, 9, 5)[m.q]); m.tira(c, [[(s, v) for s in ss] for v in (A.bajo - .015, (A.bajo + A.labio) / 2, A.labio - .003)], 'negro')
    for y in (-1, 1):
        if m.medio: q = rec(-.10, -.014, .10, .014, .008, 2) + (y * A.reflec[0], A.reflec[1]); m.piel(c, c.deY(q, -1), 'stop', des=.002, **SV)
    A.trasero(m, A)

def porton(m, A, bo=None):   # el portón de un auto chico o una SUV: chapa, manija con la patente, escobilla y alerón (bo: hasta dónde sube la cara de atrás de un baúl)
    c, g = A.c, A.g; T = c.tra; (y0, zt), (y1, z1), (y2, z2) = A.porton_l; ys = np.linspace(-1, 1, 7)
    l = [(y - .002, v + .006 * (i == len(A.porton_d) - 1)) for i, (y, v) in enumerate(A.porton_d)]; P = [*[(y * (y0 - .002), bo(y * (y0 - .002)) if bo else zt + A.solapa) for y in ys], *(l[1:] if bo else l), *[(y * (y2 - .002), z2 + .006) for y in ys[::-1][1:-1]], *[(-y, v) for y, v in (l[1:] if bo else l)[::-1]]]
    yy = np.linspace(-y0 + .01, y0 - .01, 9); m.piel(T, P, PIN, [*([A.nicho] if m.medio else []), *([A.stop_i, ot(A.stop_i)] if A.stop_i is not None else [])], canto_h=(.005, .02), zb='negro', da=True, guias=[*c.hombro([T(V(y), V(.7))[0, 0] for y in yy], KS(m), yy), [(y, A.filo - c.sube * (T(V(0.), V(.9))[0, 0] - c.xm)) for y in yy]], sigue=(lambda y, v: v > np.array([bo(u) for u in y]) - .002) if bo else None, **CH)
    if m.medio:
        m.piel(T, A.nicho, 'negro', des=-.022, tol=.02, ang=50, da=True, **SV); z = A.nicho[:, 1].mean() - .008; p = T(V(0.), V(z))[0]; m.caja(p[0] + .004, -.20, z - .052, p[0] + .03, .20, z + .052, 'patente', r=0); m.caja(p[0] - .012, -.23, A.nicho[:, 1].max() - .012, p[0] + .02, .23, A.nicho[:, 1].max() + .012, A.marco_b, r=.005)
    if A.stop_i is not None:   # la mitad de la óptica que va en el portón
        for sg in (1, -1):
            C = A.stop_i if sg > 0 else ot(A.stop_i); m.piel(T, C, 'stopM' if not m.fino else 'stopF', des=-.004 if not m.fino else -.022, da=True, tol=.003, ang=20, **SV)
            if m.fino: [m.piel(T, q if sg > 0 else ot(q), z, des=-.010, da=True, tol=.002, ang=16, **SV) for q, z in A.stop_id]; m.piel(T, C, 'opticaR', des=-.0012, da=True, tol=.002, ang=16, **SV)
    if A.aleron:   # alerón: sigue el borde del techo
        n = (9, 5, 3)[m.q]; ys = np.linspace(-A.aleron[0], A.aleron[0], n); C = g.tra(ys, np.array([g.tope(g.tra(V(y), V(A.techo))[0, 0]) + .004 for y in ys])); m.barrido(C + V(-.0, 0, -.004), [(-.030, -.028), (.10, -.010), (.115, .004), (.10, .012), (-.030, .012)] if m.fino else [(-.03, -.025), (.11, 0), (-.03, .012)], PIN, arriba=(0, 0, 1), ang=40)
    if m.fino and A.aleron: a = g.tra(V(0.), V(A.luneta[0] + .02))[0]; m.cilen(a + V(.01, 0, 0), a - V(.03, 0, 0), .022, 'negro', 10, .004); ts = np.linspace(0, .30, 5); m.barrido(g.tra(-ts, A.luneta[0] + .035 + ts * .22) - V(.012, 0, 0), rr(.012, .014, 0), 'negro')

def baul(m, A):   # sedán: la tapa del baúl, que da la vuelta y baja hasta el paragolpes
    c = A.c; tp = c.tope; T = c.tra; bo = lambda y: tp(T(V(y), V(.7))[0, 0]) + .05; porton(m, A, bo); g = A.g; y1 = A.porton_d[0][0] - .003; ys = np.linspace(-y1, y1, 9); at = T(ys, np.array([bo(y) for y in ys])); xs = np.linspace(at[-1, 0] + .06, A.hombro_a, 5); ld = [(x, c.lat(V(x), V(tp(x) + .036))[0, 1]) for x in xs]; yw = np.linspace(ld[-1][1], -ld[-1][1], 9); lu = np.stack([g.tra(yw, np.full(9, A.luneta[0]))[:, 0] - .055, yw], 1)
    cont = [*[tuple(p) for p in at[:, :2]], *ld, *[tuple(p) for p in lu], *[(x, -y) for x, y in ld[::-1]]]; xo = at[:, 0].max() + .004; m.piel(c.sobre, cont, PIN, sigue=lambda x, y: (x < np.interp(np.abs(y), at[4:, 1], at[4:, 0]) + .004) & (np.abs(y) <= y1 + .001), tol=(.004, .012, .04)[m.q], **CH)
    m.piel(c.sobre, [*[tuple(p) for p in lu + (-.03, 0)], *[tuple(p) for p in (lu + (.10, 0))[::-1]]], 'negro', des=-.018, tol=.02, ang=60, **SV)
def rieles(m, A):   # SUV: barras del techo y molduras negras en los pasarruedas
    porton(m, A); g = A.g; c = A.c
    with m.espejo(1):
        xs = np.linspace(A.riel[0], A.riel[1], (9, 5)[m.q]); P = np.array([g.lat(V(x), V(g.tope(x) - .012))[0] for x in xs]); k = np.minimum(1, np.minimum(xs[0] - xs, xs - xs[-1]) / .16); m.barrido(P + np.stack([0 * k, 0 * k - .012, .012 + .032 * k], 1), rr(.030, .020, .008, 1) if m.fino else rr(.03, .02, 0), 'alu', ang=60)
        for x in A.ejes: m.franja(c.lat, arco(x, A.R, A.arco + .024, -9, 189, (19, 9)[m.q]), .052, 'negro', des=.004, da=True)
        m.franja(c.lat, [(x, .382) for x in np.linspace(A.ejes[1] + A.arco + .05, A.ejes[0] - A.arco - .05, 9)], .085, 'negro', des=.007, da=True)
def caja(m, A):   # camioneta: el portón con su manija, los bordes de la caja y el piso acanalado
    c = A.c; T = c.tra; tp = c.tope; y0 = A.porton_d[0][0] - .003; z0, z1 = A.porton_d[-1][1] + .006, tp(-2.4) + .03; m.piel(T, [(-y0, z0), (y0, z0), *[(y, z1) for y in np.linspace(y0, -y0, 7)]], PIN, [A.nicho], canto_h=(.006, .02), da=True, guias=c.hombro([-2.4] * 9, KS(m), np.linspace(-y0 + .02, y0 - .02, 9)), **CH)
    p = T(V(0.), V(A.nicho[:, 1].mean()))[0]; m.piel(T, A.nicho, 'negro', des=-.02, tol=.02, ang=50, da=True, **SV); m.caja(p[0] - .004, -.13, p[2] - .012, p[0] + .015, .13, p[2] + .022, 'negro', r=.008); z = A.patente_t; q = T(V(0.), V(z))[0]; m.caja(q[0] - .012, -.20, z - .055, q[0] + .02, .20, z + .055, 'patente', r=0)
    xa, xb, y, zf, zt = -.985, -2.415, A.caja_y, A.caja_z, tp(-1.6) - .004; m.caja(xa, -y, zf - .03, xb, y, zf, 'tapiz', r=0); m.caja(xa + .015, -y, zf, xa - .015, y, zt + .01, 'tapiz', r=0); m.caja(xb + .012, -y, zf, xb - .012, y, zt, 'tapiz', r=0)
    if m.medio: [m.caja(xa - .03, u - .022, zf, xb + .03, u + .022, zf + .014, 'tapiz', r=0) for u in np.arange(-5, 6) * .115]
    with m.espejo(1):
        m.caja(xa, y - .012, zf, xb, y + .02, zt, 'tapiz', r=0); m.caja(A.ejes[1] - .40, y - .16, zf, A.ejes[1] + .40, y, zf + .20, 'tapiz', r=.05 if m.fino else 0); xs = np.linspace(xa, xb, 9); e = [c.lat(V(x), V(tp(x) + .012))[0] for x in xs]; m._cose(np.array([*e, *[V(p[0], y - .014, zt + .012) for p in e]]), np.tile(V(0, 0, 1.), (18, 1)), [(i, i + 1, i + 10, i + 9) for i in range(8)], 'negro')
    if m.medio:   # barra antivuelco, separada de la cabina
        for w, z, r in ((.62, 1.44, .028),): m.barrido(camino([(-1.12, -w - .06, zt), (-1.10, -w, z), (-1.10, w, z), (-1.12, w + .06, zt)], .12, 4), elipse(r * 2, r * 2, (10, 6)[m.q]), 'negro', ang=40); [m.barrido(camino([(-1.11, y_, z - .05), (-1.75, y_ + .06 * (1 if y_ > 0 else -1), zt)], 0), elipse(r * 1.7, r * 1.7, (8, 5)[m.q]), 'negro', ang=50) for y_ in (-w - .02, w + .02)]
def lejos(m, A):   # de lejos: las mismas formas en pocas caras, con los vidrios y las luces pintados
    c, g = A.c, A.g; tp = lambda s: c.tope(c(V(s), V(.6))[0, 0]); (xa, xt), Rr = A.ejes, A.arco; X = lambda x, v=.6: c.deX([(x, v)])[0, 0]; f = c.fin; y0 = c.deY([(.40, .7)])[0, 0]
    ss = [0, y0, X(xa + Rr + .10), X(xa + Rr), X(xa - Rr), X(A.parante[0]), X(xt + Rr), X(xt - Rr), c.deY([(A.media * .84, .8)], -1)[0, 0], c.deY([(A.media * .5, .8)], -1)[0, 0], f]; k_ = lambda s: s / f
    filas = lambda s: (A.bajo, A.fz[0] + (A.sz[0] - A.fz[0]) * k_(s), A.fz[1] + (A.sz[1] - A.fz[1]) * k_(s) + .02, tp(s))   # las alturas de las ópticas son las de la grilla: van pintadas en su lugar
    with m.espejo(1):
        for i in range(len(ss) - 1):
            a, b = ss[i], ss[i + 1]; ra, rb = filas(a), filas(b)
            for k in range(3): m.tira(c, [[(a, ra[k]), (b, rb[k])], [(a, ra[k + 1]), (b, rb[k + 1])]], 'hueco' if k == 0 and i in (3, 6) else 'negro' if k == 0 and i == 0 else 'faro' if k == 1 and i == 1 else 'stopM' if k == 1 and i == 8 else PIN)
        # vidrios
        xs = [p[0] for p in A.vidrio]; x0, x1 = max(xs), min(xs); z1 = A.techo; F = lambda y, v: g.deY([(y, v)])[0, 0]; B = lambda y, v: g.deY([(y, v)], -1)[0, 0]; yb = suave(A.base, *g.B)
        G = [[(q, v) for q in (F(0., v), F(suave(v, *g.B) * A.py, v), g.deX([(x0 - .10 * (v > 1.2) * 0, v)])[0, 0] if v < 1.2 else g.deX([(xs and min(x0, g.xm + (suave(v, *g.F) - g.xm) * .80), v)])[0, 0], g.deX([(max(x1, g.xm - (g.xm - suave(v, *g.R)) * .80), v)])[0, 0], B(suave(v, *g.B) * A.pyr, v), g.fin)] for v in (A.base, z1)]
        for i in range(5): m.tira(g, [G[0][i:i + 2], G[1][i:i + 2]], PIN if i in (1, 3) or (i == 4 and not A.luneta) else 'brillo')
        for x in (xa, xt): rueda(m, x, A.via, A.R, A.an, A.rl)
    # capó, techo y cola
    Q = lambda K, S, v: np.vstack([K(np.array(S), np.array([v(s) for s in S])), K(-np.array(S[::-1][1:-1]) if S[-1] >= K.fin - 1e-6 else -np.array(S[::-1]), np.array([v(s) for s in (S[::-1][1:-1] if S[-1] >= K.fin - 1e-6 else S[::-1])]))])
    t = [0, y0, ss[2], X(xa), ss[4], X(.0), ss[6], ss[7], ss[9], f]; P = c(np.array(t), np.array([tp(s) for s in t])); R = P * (1, -1, 1); n = len(t)
    for i in range(n - 1): m.pon([P[i], P[i + 1], R[i + 1], R[i]], np.tile(V(0, 0, 1.), (4, 1)), np.zeros((4, 2)), [(0, 1, 2, 3)], 'tapiz' if A.trasero is caja and i > 5 else PIN)
    u = [G[1][i][0] for i in range(6)]; P = g(np.array(u), np.full(6, z1)); R = P * (1, -1, 1); T = [(g.xm + .5 * k, .32) for k in (1, 0, -1)]; M = g.sobre(np.array([P[1][0] - .22, g.xm, P[4][0] + .22]), np.array([.36] * 3))
    N = lambda q: uni(q - V(g.xm, 0, .4))
    with m.espejo(1):
        L = [P[0], P[1], P[2], P[3], P[4], P[5]]; m._cose(np.array([*L, *M]), np.array([N(p) for p in (*L, *M)]), [(0, 1, 6), (1, 2, 6), (2, 3, 7), (2, 7, 6), (3, 8, 7), (3, 4, 8), (4, 5, 8)], PIN)
    C = M * (1, -1, 1); m._cose(np.vstack([M, C, P[:1], P[5:]]), np.vstack([np.tile(V(0, 0, 1.), (6, 1)), [N(P[0])], [N(P[5])]]), [(0, 1, 4, 3), (1, 2, 5, 4), (6, 0, 3), (7, 5, 2)], PIN)

def coche(m, A): (lejos if m.q == 2 else chapas)(m, A)

# ---------- auto chico ----------
def _faro_h(c): return redondear(np.vstack([c.deY([(.44, .652), (.60, .642), (.70, .660)]), c.deX([(1.62, .706), (1.475, .768), (1.488, .800), (1.64, .798)]), c.deY([(.70, .752), (.44, .700)])]), .008, 2)
def _linea(c, a, b, e): Q = np.vstack([c.deY(a), c.deX(b)]); return np.vstack([Q, (Q + (0, e))[::-1]])
def _raya(c, z, e): Q = np.vstack([c.deY([(.690, z)], -1), c.deX([(-1.77, z - .004), (-1.70, z - .016), (-1.65, z - .030)])]); return np.vstack([Q, (Q + (0, e))[::-1]])
HATCH = Auto(c=Casco(0, [(.14, 1.80), (.20, 1.89), (.30, 1.965), (.42, 1.995), (.54, 2.01), (.62, 2.0), (.70, 1.975), (.78, 1.925), (.86, 1.86)], [(.14, -1.86), (.24, -1.94), (.36, -1.99), (.52, -2.01), (.62, -2.005), (.72, -1.985), (.86, -1.965), (1.0, -1.95), (1.1, -1.93)],
        [(.14, .81), (.20, .838), (.26, .850), (.31, .849), (.37, .840), (.44, .837), (.55, .843), (.65, .855), (.735, .8695), (.752, .870), (.768, .866), (.82, .852), (.90, .836), (.98, .822), (1.05, .81)], [(-2.0, 1.03), (-1.4, 1.03), (-.6, 1.005), (.2, .975), (.8, .952), (1.2, .915), (1.6, .855), (1.85, .80), (2.0, .77)], [(-2, .055), (0, .055), (1.0, .075), (1.6, .10), (2.0, .07)],
        [(-2, .012), (.3, .012), (.9, .040), (1.5, .055), (2.0, .03)], nf=4.4, nr=5.2, sube=.028, arcos=[(1.21, .312, .36, .010), (-1.34, .312, .36, .012)]),
    g=Casco(-.30, [(.88, 1.20), (.97, 1.055), (1.20, .705), (1.36, .435), (1.46, .25)], [(.88, -1.93), (1.02, -1.885), (1.15, -1.815), (1.30, -1.705), (1.42, -1.585), (1.47, -1.52)], [(.88, .80), (.97, .772), (1.10, .735), (1.25, .685), (1.38, .632), (1.46, .592)], [(-1.7, 1.395), (-1.2, 1.437), (-.5, 1.462), (0, 1.455), (.35, 1.425), (.7, 1.385)], [(-2, .065), (1, .065)], [(-2, .025), (1, .03)], nf=5, nr=5.5, zr=1.1),
    ejes=(1.21, -1.34), arco=.362, R=.312, an=.20, rl=.218, via=.853, media=.87, rayos=5, zocalo=.262, bajo=.18, labio=.262, corte=40, corte_t=42, puerta=.735, linea_p=[(.735, .45), (.738, .62), (.755, .76), (.80, .88), (.835, .955)], parante=(-.205, -.225),
    cola_p=[(-.895, .262), (-.93, .42), (-.995, .60), (-1.09, .76), (-1.16, .90), (-1.175, 1.0)], capo=[(.9, .085), (1.43, .031), (2.0, .031)], capo_f=1.43, capo_a=.93, junta_f=[(1.485, .56), (1.445, .66), (1.42, .76), (1.425, .87)],
    faro=_faro_h, diurna=lambda c: _linea(c, [(.46, .660), (.60, .650), (.69, .667)], [(1.635, .712), (1.505, .768)], .0095), brillo_f=lambda c: np.vstack([c.deY([(.47, .680), (.60, .674), (.69, .692)]), c.deX([(1.66, .728), (1.58, .772)]), c.deY([(.69, .738), (.47, .694)])]), proyector=[(.555, .690, .027), (.665, .703, .027)],
    boca=[rec(-.41, .655, .41, .692, .015, 2), redondear([(-.47, .325), (.47, .325), (.575, .515), (-.575, .515)], [.05, .05, .04, .04], 4)], lamas=[1, 4], marco_b='cromo', toma=[redondear([(.635, .36), (.72, .372), (.745, .53), (.70, .535)], .015, 3), ot(redondear([(.635, .36), (.72, .372), (.745, .53), (.70, .535)], .015, 3))], patente=(0, .425),
    torpedo=.955, escobillas=[(.52, -.02, .56), (-.06, -.44, .44)], py=.86, pyr=.80, base=.95, techo=1.315, canto=.032, vidrio=redondear([(.832, .967), (.335, 1.322), (-.30, 1.345), (-.98, 1.325), (-1.40, 1.135), (-1.33, 1.045), (-1.0, 1.025), (-.2, .995)], [.02, .06, .5, .12, .05, .04, .1, .3], 5),
    panos=[redondear([(.60, 1.012), (.312, 1.300), (-.165, 1.322), (-.165, 1.012)], .02, 2), redondear([(-.245, 1.014), (-.245, 1.322), (-.945, 1.305), (-1.02, 1.275), (-1.02, 1.048), (-.95, 1.038)], .02, 2), redondear([(-1.065, 1.055), (-1.065, 1.262), (-1.335, 1.140), (-1.285, 1.075)], .015, 2)], moldura=1.05, marco_v='negro',
    luneta=(1.045, 1.345), color_t='pintura', antena=-1.15, retro=(.70, 1.005), k_retro=.92, manija=[(-.07, .80), (-1.0, .825)], filo=.752, forro=(-1.15, .16), dentro=(-1.55, .95), butaca=-.12, asiento=.52, fila2=-1.02,
    hombro_a=-1.80, porton_l=[(.64, 1.055), (.655, .90), (.655, .63)], junta_t=[(-1.80, .600), (-1.66, .575)], stop=lambda c: redondear(np.vstack([c.deY([(.680, .802)], -1), c.deX([(-1.76, .810), (-1.63, .862), (-1.605, .895), (-1.635, .925), (-1.76, .948)]), c.deY([(.680, .960)], -1)]), .008, 2),
    stop_d=lambda c: [(_raya(c, .938, .015), 'stop'), (_raya(c, .900, .010), 'stop'), (np.vstack([c.deY([(.690, .826)], -1), c.deX([(-1.76, .832), (-1.70, .850), (-1.705, .872), (-1.76, .868)]), c.deY([(.690, .868)], -1)]), 'giro')],
    stop_i=redondear([(.44, .822), (.632, .803), (.632, .960), (.44, .948)], [.02, .006, .006, .02], 3), stop_id=[(ccw([(.462, .937), (.622, .941), (.622, .956), (.462, .950)]), 'stop'), (ccw([(.462, .899), (.622, .902), (.622, .912), (.462, .908)]), 'stop'), (ccw([(.470, .838), (.622, .824), (.622, .872), (.466, .872)]), 'faro')],
    boca_t=[redondear([(-.50, .275), (.50, .275), (.56, .40), (-.56, .40)], .03, 3)], reflec=(.60, .345), trasero=lambda m, A: porton(m, A), solapa=.02, nicho=redondear([(-.27, .735), (.27, .735), (.30, .865), (-.30, .865)], .02, 3), aleron=(.50,), fz=(.65, .74), sz=(.77, .93))

# ---------- sedán ----------
Y_ = lambda *P: (lambda c: c.deY(P)); _un = lambda c, *T: redondear(np.vstack([c.deY(q) if k == 'f' else c.deY(q, -1) if k == 't' else c.deX(q) for k, q in T]), .008, 2)
def _cinta(c, z, e, *T): Q = np.vstack([c.deY([(a, z + d) for a, d in q], 1 if k == 'f' else -1) if k in 'ft' else c.deX([(a, z + d) for a, d in q]) for k, q in T]); return np.vstack([Q, (Q + (0, e))[::-1]])
SEDAN = Auto(c=Casco(0, [(.14, 2.06), (.20, 2.15), (.30, 2.23), (.42, 2.265), (.54, 2.28), (.62, 2.268), (.70, 2.235), (.78, 2.175), (.86, 2.10)], [(.14, -2.10), (.24, -2.20), (.36, -2.255), (.52, -2.28), (.62, -2.275), (.72, -2.262), (.86, -2.248), (1.0, -2.235), (1.1, -2.21)],
        [(.14, .832), (.20, .862), (.26, .874), (.31, .873), (.37, .863), (.44, .860), (.55, .866), (.65, .879), (.735, .8945), (.752, .895), (.768, .891), (.82, .876), (.90, .858), (.98, .843), (1.05, .83)], [(-2.3, 1.02), (-1.9, 1.04), (-1.4, 1.03), (-.6, 1.0), (.2, .967), (.9, .942), (1.3, .903), (1.75, .840), (2.05, .785), (2.28, .748)], [(-2.3, .055), (-1.6, .055), (0, .055), (1.1, .075), (1.8, .10), (2.3, .07)],
        [(-2.3, .012), (-1.8, .030), (-1.2, .014), (.3, .012), (1.0, .040), (1.7, .055), (2.3, .03)], nf=4.4, nr=5.2, sube=.026, arcos=[(1.42, .325, .376, .010), (-1.27, .325, .376, .012)]),
    g=Casco(-.30, [(.88, 1.34), (.97, 1.19), (1.20, .80), (1.34, .50), (1.43, .28)], [(.92, -1.82), (1.03, -1.64), (1.15, -1.43), (1.30, -1.10), (1.40, -.84), (1.46, -.64)], [(.88, .815), (.97, .790), (1.10, .750), (1.25, .695), (1.36, .640), (1.43, .600)], [(-1.5, 1.33), (-.9, 1.402), (-.4, 1.432), (.05, 1.430), (.4, 1.395), (.9, 1.33)], [(-2, .065), (1, .065)], [(-2, .02), (0, .03), (1, .03)], nf=5, nr=5, zr=1.1),
    ejes=(1.42, -1.27), arco=.378, R=.325, an=.205, rl=.228, via=.880, media=.895, rayos=7, zocalo=.262, bajo=.18, labio=.262, corte=40, corte_t=42, puerta=.93, linea_p=[(.93, .45), (.932, .62), (.95, .76), (.995, .88), (1.03, .945)], parante=(-.075, -.095),
    cola_p=[(-.825, .262), (-.862, .42), (-.93, .61), (-1.03, .77), (-1.10, .90), (-1.115, 1.0)], capo=[(1.08, .085), (1.68, .031), (2.3, .031)], capo_f=1.68, capo_a=1.10, junta_f=[(1.712, .575), (1.68, .66), (1.66, .76), (1.672, .855)],
    faro=lambda c: _un(c, ('f', [(.46, .650), (.64, .641), (.74, .655)]), ('x', [(1.87, .692), (1.71, .752), (1.725, .782), (1.89, .772)]), ('f', [(.74, .724), (.46, .686)])), diurna=lambda c: _linea(c, [(.48, .657), (.64, .649), (.73, .662)], [(1.885, .698), (1.745, .752)], .009), brillo_f=lambda c: np.vstack([c.deY([(.49, .673), (.64, .668), (.73, .682)]), c.deX([(1.90, .716), (1.80, .756)]), c.deY([(.73, .712), (.49, .680)])]), proyector=[(.575, .679, .022), (.665, .683, .022), (.735, .694, .020)],
    boca=[redondear([(-.36, .455), (.36, .455), (.45, .655), (-.45, .655)], [.05, .05, .04, .04], 4), rec(-.60, .290, .60, .372, .03, 3)], lamas=[5, 1], marco_b='cromo', toma=[redondear([(.66, .31), (.755, .335), (.775, .50), (.735, .50)], .015, 3), ot(redondear([(.66, .31), (.755, .335), (.775, .50), (.735, .50)], .015, 3))], patente=(0, .415),
    torpedo=.955, escobillas=[(.54, -.02, .58), (-.06, -.46, .45)], py=.86, pyr=.80, base=.95, techo=1.285, canto=.032, vidrio=redondear([(.95, .967), (.435, 1.293), (-.12, 1.322), (-.64, 1.295), (-1.06, 1.145), (-1.245, 1.058), (-1.14, 1.036), (-.6, 1.012), (0, .99)], [.02, .06, .4, .3, .3, .03, .1, .3, .3], 5),
    panos=[redondear([(.715, 1.008), (.405, 1.272), (-.035, 1.298), (-.035, 1.008)], .02, 2), redondear([(-.115, 1.010), (-.115, 1.298), (-.61, 1.274), (-.915, 1.155), (-.915, 1.036)], .02, 2), redondear([(-.96, 1.042), (-.96, 1.133), (-1.135, 1.060)], .012, 2)], moldura=1.06, marco_v='cromo',
    luneta=(1.048, 1.355), color_t=PIN, antena=-1.0, retro=(.90, 1.005), k_retro=.95, manija=[(.05, .80), (-.93, .825)], filo=.752, forro=(-.75, .22), dentro=(-1.35, 1.12), butaca=.02, asiento=.50, fila2=-.88,
    hombro_a=-1.56, porton_l=[(.655, 1.09), (.655, .95), (.655, .66)], junta_t=[(-2.05, .630), (-1.585, .578)], stop=lambda c: _un(c, ('t', [(.680, .842)]), ('x', [(-2.03, .846), (-1.87, .878), (-1.845, .905), (-1.875, .930), (-2.03, .945)]), ('t', [(.680, .950)])),
    stop_d=lambda c: [(_cinta(c, .928, .013, ('t', [(.690, 0)]), ('x', [(-2.03, -.004), (-1.95, -.012), (-1.89, -.022)])), 'stop'), (_cinta(c, .860, .010, ('t', [(.690, 0)]), ('x', [(-2.03, .004), (-1.95, .016), (-1.89, .028)])), 'stop'), (_cinta(c, .882, .030, ('t', [(.690, 0)]), ('x', [(-2.03, .002), (-1.97, .006)])), 'giro')],
    stop_i=redondear([(.38, .866), (.632, .843), (.632, .950), (.38, .940)], [.02, .006, .006, .02], 3), stop_id=[(ccw([(.40, .926), (.622, .930), (.622, .943), (.40, .937)]), 'stop'), (ccw([(.41, .875), (.622, .858), (.622, .868), (.41, .885)]), 'stop'), (ccw([(.45, .896), (.622, .882), (.622, .914), (.45, .914)]), 'faro')],
    boca_t=[redondear([(-.52, .275), (.52, .275), (.58, .365), (-.58, .365)], .025, 3)], reflec=(.66, .445), trasero=lambda m, A: baul(m, A), solapa=0, nicho=redondear([(-.27, .705), (.27, .705), (.30, .825), (-.30, .825)], .02, 3), aleron=None, fz=(.65, .72), sz=(.845, .94))
# ---------- SUV ----------
SUV = Auto(c=Casco(0, [(.20, 2.08), (.28, 2.19), (.40, 2.28), (.55, 2.322), (.70, 2.33), (.80, 2.308), (.90, 2.255), (.98, 2.18)], [(.20, -2.14), (.30, -2.24), (.44, -2.305), (.60, -2.33), (.72, -2.322), (.85, -2.30), (1.0, -2.28), (1.15, -2.262), (1.25, -2.24)],
        [(.20, .885), (.28, .918), (.34, .928), (.40, .926), (.47, .915), (.55, .912), (.68, .920), (.80, .935), (.885, .9495), (.902, .950), (.918, .946), (.97, .931), (1.05, .914), (1.14, .90), (1.2, .89)], [(-2.33, 1.165), (-1.6, 1.16), (-.7, 1.135), (.2, 1.105), (.9, 1.085), (1.35, 1.055), (1.8, 1.0), (2.1, .95), (2.33, .91)], [(-2.3, .055), (0, .055), (1.1, .08), (1.8, .11), (2.3, .08)],
        [(-2.3, .012), (.4, .012), (1.0, .040), (1.7, .050), (2.3, .03)], nf=4.8, nr=5.6, sube=.022, arcos=[(1.42, .36, .415, .012), (-1.30, .36, .415, .014)]),
    g=Casco(-.35, [(1.0, 1.32), (1.10, 1.16), (1.30, .83), (1.48, .50), (1.60, .27)], [(1.0, -2.25), (1.16, -2.20), (1.30, -2.12), (1.45, -2.0), (1.57, -1.88), (1.62, -1.81)], [(1.0, .885), (1.10, .855), (1.23, .82), (1.38, .768), (1.52, .712), (1.60, .675)], [(-2.0, 1.555), (-1.4, 1.60), (-.6, 1.628), (0, 1.622), (.4, 1.59), (.8, 1.54)], [(-2, .065), (1, .065)], [(-2, .025), (1, .03)], nf=5, nr=5.8, zr=1.25),
    ejes=(1.42, -1.30), arco=.415, R=.36, an=.225, rl=.250, via=.938, media=.95, rayos=5, zocalo=.335, bajo=.235, labio=.345, corte=40, corte_t=42, puerta=.91, linea_p=[(.91, .55), (.912, .72), (.93, .88), (.975, 1.01), (1.005, 1.085)], parante=(-.175, -.195),
    cola_p=[(-.825, .335), (-.862, .50), (-.93, .70), (-1.04, .88), (-1.14, 1.03), (-1.155, 1.13)], capo=[(1.05, .085), (1.62, .031), (2.33, .031)], capo_f=1.62, capo_a=1.06, junta_f=[(1.735, .635), (1.69, .75), (1.65, .86), (1.622, .985)],
    faro=lambda c: _un(c, ('f', [(.54, .838), (.68, .828), (.76, .838)]), ('x', [(1.99, .872), (1.78, .925), (1.795, .955), (1.99, .948)]), ('f', [(.76, .912), (.54, .882)])), diurna=lambda c: _linea(c, [(.56, .846), (.68, .836), (.755, .846)], [(2.0, .879), (1.815, .926)], .010), brillo_f=lambda c: np.vstack([c.deY([(.57, .864), (.68, .858), (.755, .868)]), c.deX([(2.01, .900), (1.88, .932)]), c.deY([(.755, .900), (.57, .876)])]), proyector=[(.635, .872, .027), (.735, .877, .027)],
    boca=[redondear([(-.42, .625), (.42, .625), (.50, .845), (-.50, .845)], [.06, .06, .05, .05], 4), redondear([(-.62, .395), (.62, .395), (.66, .500), (-.66, .500)], .03, 3)], lamas=[5, 2], marco_b='alu', toma=[redondear([(.73, .43), (.82, .45), (.84, .64), (.79, .64)], .018, 3), ot(redondear([(.73, .43), (.82, .45), (.84, .64), (.79, .64)], .018, 3))], patente=(0, .560),
    torpedo=1.092, escobillas=[(.58, -.02, .62), (-.06, -.50, .48)], py=.86, pyr=.80, base=1.085, techo=1.462, canto=.034, vidrio=redondear([(.905, 1.102), (.350, 1.470), (-.30, 1.498), (-1.2, 1.482), (-1.79, 1.395), (-1.90, 1.245), (-1.79, 1.186), (-1.1, 1.150), (0, 1.127)], [.02, .06, .5, .4, .08, .06, .05, .2, .3], 5),
    panos=[redondear([(.665, 1.146), (.318, 1.450), (-.135, 1.474), (-.135, 1.146)], .02, 2), redondear([(-.22, 1.148), (-.22, 1.476), (-1.03, 1.460), (-1.115, 1.430), (-1.115, 1.175)], .02, 2), redondear([(-1.175, 1.180), (-1.175, 1.430), (-1.735, 1.350), (-1.815, 1.248), (-1.735, 1.206)], .02, 2)], moldura=1.205, marco_v='alu',
    luneta=(1.195, 1.495), color_t=PIN, antena=-1.45, retro=(.87, 1.155), k_retro=1.05, manija=[(-.04, .955), (-.98, .978)], filo=.902, forro=(-1.6, .14), dentro=(-1.95, 1.12), butaca=-.06, asiento=.68, fila2=-1.0,
    hombro_a=-2.10, porton_l=[(.70, 1.185), (.715, 1.03), (.715, .72)], junta_t=[(-2.11, .695), (-1.625, .655)], stop=lambda c: _un(c, ('t', [(.740, .952)]), ('x', [(-2.05, .960), (-1.88, 1.010), (-1.850, 1.045), (-1.885, 1.072), (-2.05, 1.090)]), ('t', [(.740, 1.098)])),
    stop_d=lambda c: [(_cinta(c, 1.070, .015, ('t', [(.750, 0)]), ('x', [(-2.05, -.005), (-1.97, -.014), (-1.905, -.028)])), 'stop'), (_cinta(c, 1.032, .011, ('t', [(.750, 0)]), ('x', [(-2.05, -.004), (-1.97, -.010), (-1.905, -.018)])), 'stop'), (_cinta(c, .974, .040, ('t', [(.750, 0)]), ('x', [(-2.05, .004), (-1.985, .018)])), 'giro')],
    stop_i=redondear([(.46, .972), (.692, .953), (.692, 1.098), (.46, 1.086)], [.02, .006, .006, .02], 3), stop_id=[(ccw([(.48, 1.066), (.682, 1.072), (.682, 1.087), (.48, 1.080)]), 'stop'), (ccw([(.48, 1.028), (.682, 1.033), (.682, 1.044), (.48, 1.038)]), 'stop'), (ccw([(.49, .990), (.682, .974), (.682, 1.014), (.49, 1.008)]), 'faro')],
    boca_t=[redondear([(-.56, .360), (.56, .360), (.64, .500), (-.64, .500)], .03, 3)], reflec=(.70, .575), trasero=lambda m, A: rieles(m, A), solapa=.02, nicho=redondear([(-.27, .845), (.27, .845), (.30, .965), (-.30, .965)], .02, 3), aleron=(.56,), riel=(.02, -1.62), fz=(.83, .91), sz=(.96, 1.08))
# ---------- camioneta doble cabina ----------
def cola_caja(m, A, filo):   # el costado de la caja, separado de la cabina
    c = A.c; xt = A.ejes[1]; Rr, zr = A.arco, A.R; tp = c.tope; X = lambda P: [tuple(p) for p in c.deX(P)]; Y = lambda P: [tuple(p) for p in c.deY(P, -1)]; x0 = -.985; st = A.stop(c)
    cont = [*X(den([(x0, A.zocalo), (x0, tp(x0) + .02)], .1)), *X([(x, tp(x) + .02) for x in np.linspace(x0, -2.36, 9)[1:]]), *Y([(.80, tp(-2.4) + .02), *A.porton_d]), *X(A.junta_t), *X(arco(xt, zr, Rr, 180 - A.corte_t, -4, 13)), *X([(xt + Rr * cos(math.radians(-4)) + .01, A.zocalo)])]
    g_ = [[(c.deX([(x, v)])[0, 0], v) for x, v in l] for l in (*c.hombro(np.linspace(x0 - .03, -2.34, 11), KS(m)), filo(np.linspace(x0 - .03, -2.34, 11)), *[arco(xt, zr, Rr + d, 176, 4, 13) for d in ((.03, .062, .10) if m.fino else (.06,))])]
    m.piel(c, cont, PIN, [st], canto_h=(.005, .02), zb='negro', guias=g_, **CH); m.piel(c, st, 'stopM' if not m.fino else 'stopF', des=-.004 if not m.fino else -.022, tol=.003, ang=20, **SV)
    if m.fino: [m.piel(c, C, z, des=-.010, tol=.002, ang=16, **SV) for C, z in A.stop_d(c)]; m.piel(c, st, 'opticaR', des=-.0012, tol=.002, ang=16, **SV)
    m.caja(-.955, .60, A.bajo + .05, -.985, A.media - .035, tp(-1.) - .04, 'hueco', r=0)
PICKUP = Auto(c=Casco(0, [(.24, 2.28), (.32, 2.40), (.45, 2.48), (.60, 2.518), (.75, 2.53), (.88, 2.508), (.98, 2.45), (1.06, 2.38)], [(.24, -2.36), (.34, -2.46), (.50, -2.50), (.70, -2.505), (.90, -2.505), (1.10, -2.50), (1.20, -2.495)],
        [(.24, .862), (.32, .895), (.38, .907), (.44, .906), (.52, .895), (.62, .892), (.75, .900), (.87, .915), (.945, .9295), (.962, .930), (.978, .927), (1.03, .915), (1.10, .900), (1.18, .885)], [(-2.53, 1.145), (-1.0, 1.14), (-.2, 1.128), (.6, 1.112), (1.1, 1.095), (1.6, 1.060), (2.0, 1.010), (2.3, .965), (2.53, .930)], [(-2.5, .040), (-1.0, .045), (0, .055), (1.2, .085), (1.9, .12), (2.5, .09)],
        [(-2.5, .0), (-1.0, .0), (.3, .012), (1.2, .045), (1.9, .055), (2.5, .03)], nf=5, nr=11, sube=.012, arcos=[(1.60, .372, .43, .014), (-1.45, .372, .43, .016)]),
    g=Casco(.05, [(1.05, 1.46), (1.15, 1.30), (1.35, .96), (1.55, .60), (1.68, .36)], [(1.05, -.955), (1.20, -.930), (1.40, -.885), (1.58, -.835), (1.70, -.790)], [(1.05, .862), (1.15, .838), (1.30, .797), (1.45, .745), (1.60, .690), (1.70, .650)], [(-.95, 1.655), (-.4, 1.700), (.1, 1.718), (.5, 1.690), (.95, 1.635)], [(-1, .065), (1, .065)], [(-1, .03), (1, .035)], nf=5, nr=9, zr=1.25),
    ejes=(1.60, -1.45), arco=.43, R=.372, an=.245, rl=.232, via=.918, media=.93, rayos=5, zocalo=.375, bajo=.275, labio=.375, corte=40, corte_t=44, puerta=1.075, linea_p=[(1.075, .60), (1.077, .78), (1.09, .93), (1.125, 1.05), (1.15, 1.10)], parante=(.055, .035),
    cola_p=[(-.935, .375), (-.937, .70), (-.937, 1.0), (-.937, 1.12)], capo=[(1.18, .085), (1.80, .031), (2.53, .031)], capo_f=1.80, capo_a=1.19, junta_f=[(1.927, .655), (1.875, .77), (1.83, .90), (1.80, 1.025)],
    faro=lambda c: _un(c, ('f', [(.56, .812), (.70, .806), (.77, .815)]), ('x', [(2.16, .835), (1.95, .885), (1.955, .965), (2.15, .968)]), ('f', [(.77, .952), (.56, .930)])), diurna=lambda c: np.vstack([_linea(c, [(.58, .822), (.70, .816), (.765, .825)], [(2.17, .843), (1.985, .888)], .011)]), brillo_f=lambda c: np.vstack([c.deY([(.59, .848), (.70, .845), (.765, .852)]), c.deX([(2.18, .872), (2.06, .912)]), c.deY([(.765, .928), (.59, .914)])]), proyector=[(.650, .888, .034), (.745, .890, .030)],
    boca=[redondear([(-.46, .640), (.46, .640), (.52, .930), (-.52, .930)], [.05, .05, .04, .04], 4), redondear([(-.60, .430), (.60, .430), (.64, .540), (-.64, .540)], .03, 3)], lamas=[4, 2], marco_b='cromo', toma=[redondear([(.71, .47), (.81, .49), (.82, .62), (.74, .62)], .025, 3), ot(redondear([(.71, .47), (.81, .49), (.82, .62), (.74, .62)], .025, 3))], patente=(0, .590),
    torpedo=1.142, escobillas=[(.56, -.02, .60), (-.06, -.50, .48)], py=.86, pyr=.86, base=1.135, techo=1.565, canto=.034, vidrio=redondear([(1.055, 1.142), (.465, 1.570), (0, 1.597), (-.62, 1.578), (-.795, 1.46), (-.835, 1.20), (-.80, 1.168), (0, 1.150)], [.02, .06, .4, .08, .10, .05, .03, .4], 5),
    panos=[redondear([(.80, 1.186), (.430, 1.548), (.095, 1.572), (.095, 1.186)], .02, 2), redondear([(.01, 1.187), (.01, 1.572), (-.60, 1.556), (-.735, 1.445), (-.765, 1.195)], .025, 2)], moldura=1.18, marco_v='negro',
    luneta=(1.185, 1.545), color_t=PIN, antena=-.55, retro=(1.03, 1.205), k_retro=1.12, manija=[(.20, 1.005), (-.76, 1.015)], filo=.962, forro=(-.62, .22), dentro=(-.90, 1.28), butaca=.18, asiento=.76, fila2=-.60,
    hombro_a=-2.36, porton_l=[(.745, 1.16), (.745, 1.0), (.745, .70)], junta_t=[(-2.35, .655), (-1.775, .672)], stop=lambda c: _un(c, ('t', [(.765, .800)]), ('x', [(-2.40, .800), (-2.36, .800), (-2.36, 1.075), (-2.40, 1.075)]), ('t', [(.765, 1.075)])),
    stop_d=lambda c: [(_cinta(c, 1.035, .028, ('t', [(.775, 0)]), ('x', [(-2.41, 0), (-2.375, 0)])), 'stop'), (_cinta(c, .985, .028, ('t', [(.775, 0)]), ('x', [(-2.41, 0), (-2.375, 0)])), 'stop'), (_cinta(c, .935, .028, ('t', [(.775, 0)]), ('x', [(-2.41, 0), (-2.375, 0)])), 'giro'), (_cinta(c, .835, .070, ('t', [(.775, 0)]), ('x', [(-2.41, 0), (-2.375, 0)])), 'faro')],
    stop_i=None, stop_id=[], boca_t=[rec(-.30, .52, .30, .64, .02, 2)], reflec=(.68, .480), trasero=caja, solapa=0, nicho=rec(-.17, 1.010, .17, 1.085, .015, 2), aleron=None, patente_t=.580, caja_y=.725, caja_z=.70, fz=(.82, .94), sz=(.82, 1.06), cola=cola_caja)
for k_, A_ in dict(hatch=HATCH, sedan=SEDAN, suv=SUV, pickup=PICKUP).items(): modelo(k_)(lambda m, A=A_: coche(m, A))
