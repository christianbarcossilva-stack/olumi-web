# Camión: tractor de cabina frontal, propio y genérico (no copia a ninguno). Se modela en el lugar que ocupa en la maqueta: el semirremolque va de x = -6,2 a 6,2 y el perno está en x = 4,9.
from banco import *
from acabados import modelo
PERNO, XR, RR = 4.9, 6.66, .52   # perno, espalda de la cabina, radio de las ruedas
EJE_D, EJE_T = 7.93, 4.35        # eje de adelante y de atrás

class Contorno:   # la planta de la cabina a cada altura: superelipse adelante, costado derecho, canto redondo y espalda. s: metros recorridos desde el medio del frente
    def __init__(q, v, z, xf, b, a=.9, n=4.2, xr=XR, rc=.06): q.v, q.z, q.xf, q.b, q.a, q.n, q.xr, q.rc = v, z, xf, b, a, n, xr, rc
    def en(q, v): v = np.asarray(v, float); xf, b = suave(v, q.v, q.xf), suave(v, q.v, q.b); a = np.minimum(q.a, xf - q.xr - q.rc - .001); return suave(v, q.v, q.z), xf - a, a, b
    def tabla(q, v):   # por altura: y del frente hasta los 45 grados, x del costado, arco y espalda, con el largo recorrido
        z, xc, a, b = q.en(np.atleast_1d(v)); k = .5 ** (1 / q.n); f = np.linspace(0, 1, 48); y1 = f[None] * k * b[:, None]; x1 = xc[:, None] + a[:, None] * (1 - (y1 / b[:, None]) ** q.n) ** (1 / q.n)
        g = np.linspace(0, 1, 48) ** 1.3; x2 = xc[:, None] + a[:, None] * k * (1 - g[None]); y2 = b[:, None] * (1 - np.clip((x2 - xc[:, None]) / a[:, None], 0, 1) ** q.n) ** (1 / q.n)
        t = np.linspace(0, pi / 2, 9); x3 = q.xr + q.rc * (1 - np.sin(t))[None] + 0 * xc[:, None]; y3 = b[:, None] - q.rc * (1 - np.cos(t))[None]; x4 = np.full((len(z), 1), q.xr); y4 = np.zeros((len(z), 1))
        X = np.concatenate([x1, x2, x3, x4], 1); Y = np.concatenate([y1, y2, y3, y4], 1); S = np.concatenate([np.zeros((len(z), 1)), np.cumsum(np.hypot(np.diff(X, axis=1), np.diff(Y, axis=1)), 1)], 1); return z, xc, a, b, X, Y, S
    def __call__(q, s, v):
        s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float)); z, xc, a, b, X, Y, S = q.tabla(v); m = np.abs(s); i = np.clip(np.sum(S <= m[:, None], 1) - 1, 0, S.shape[1] - 2); r = np.arange(len(m)); t = np.clip((m - S[r, i]) / np.maximum(S[r, i + 1] - S[r, i], 1e-9), 0, 1); x = X[r, i] + (X[r, i + 1] - X[r, i]) * t; y = Y[r, i] + (Y[r, i + 1] - Y[r, i]) * t
        A = i < 47; y = np.where(A, y, y); x = np.where(A, xc + a * (1 - np.clip(y / b, 0, 1) ** q.n) ** (1 / q.n), x); B = (i >= 48) & (i < 95); y = np.where(B, b * (1 - np.clip((x - xc) / a, 0, 1) ** q.n) ** (1 / q.n), y)
        C = (i >= 96) & (i < 104); w = (i - 96 + t) * pi / 16; x = np.where(C, q.xr + q.rc * (1 - np.sin(w)), x); y = np.where(C, b - q.rc * (1 - np.cos(w)), y); return np.stack([x, np.where(s < 0, -y, y), z], 1)
    def lat(q, x, v): z, xc, a, b = q.en(v); return np.stack([x, b * (1 - np.clip((x - xc) / a, 0, 1) ** q.n) ** (1 / q.n), z], 1)      # el costado, por (x, alto)
    def fre(q, y, v): z, xc, a, b = q.en(v); return np.stack([xc + a * (1 - np.clip(np.abs(y) / b, 0, 1) ** q.n) ** (1 / q.n), y, z], 1)   # el frente, por (y, alto)
    def deX(q, P):   # contorno dado en (x, alto) sobre el costado → (s, v)
        P = np.array(P, float); z, xc, a, b, X, Y, S = q.tabla(P[:, 1]); return np.array([[np.interp(-p[0], -X[i, 47:105], S[i, 47:105]), p[1]] for i, p in enumerate(P)])
    def deY(q, P):   # contorno dado en (y, alto) sobre el frente → (s, v)
        P = np.array(P, float); z, xc, a, b, X, Y, S = q.tabla(P[:, 1]); return np.array([[np.sign(p[0]) * np.interp(abs(p[0]), Y[i, :96], S[i, :96]), p[1]] for i, p in enumerate(P)])
    def fin(q, v): return q.tabla(v)[6][0, -1]

CAB = Contorno([1.05, 1.40, 1.80, 2.15, 2.30, 2.80, 3.30, 3.45, 3.60, 3.80, 4.00, 4.20], [1.05, 1.40, 1.80, 2.15, 2.30, 2.80, 3.30, 3.45, 3.60, 3.80, 3.97, 4.06],
    [9.20, 9.25, 9.275, 9.262, 9.225, 9.085, 8.935, 8.885, 8.80, 8.60, 8.22, 7.72], [1.235, 1.235, 1.235, 1.235, 1.235, 1.226, 1.206, 1.198, 1.186, 1.15, 1.08, .98])
DEN = Contorno(CAB.v, CAB.z, [x - .022 for x in CAB.xf], [b - .022 for b in CAB.b], xr=XR + .022)   # lo mismo, dos centímetros más adentro: el fondo oscuro de las juntas
PAR = Contorno([.30, .38, .60, .90, 1.04], [.30, .38, .60, .90, 1.04], [9.25, 9.315, 9.345, 9.33, 9.29], [1.225, 1.245, 1.248, 1.246, 1.238], n=4.6, xr=7.2)

def cont_puerta(): return redondear([(7.66, 1.17), (8.88, 1.17), (8.925, 1.75), (8.90, 2.28), (8.615, 3.335), (7.66, 3.335)], [.05, .05, .5, .3, .07, .05], 5)
def cont_ventana(d=0): return redondear([(7.755, 2.37), (8.28, 2.355), (8.44, 2.245), (8.80, 2.235), (8.54, 3.245), (7.755, 3.25)], [.05, .12, .12, .06, .06, .05], 5)
def cont_parabrisas(d=0): return redondear([(-1.075 + d, 2.27 + d), (1.075 - d, 2.27 + d), (.985 - d, 3.315 - d), (-.985 + d, 3.315 - d)], .07, 5)

def fino(P, paso=.12):   # más puntos en los lados largos
    P = np.array(P, float); return np.array([p + (n - p) * k / m for p, n in zip(P, np.roll(P, -1, 0)) for m in [max(1, int(np.linalg.norm(n - p) / paso))] for k in range(m)])
def rec(x0, z0, x1, z1, r=.04, n=3): return redondear([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], r, n)
SV = dict(r=0, hondo=0, luz=0)   # lo que va pegado: sin canto ni junta

def cabina_lejos(m):   # de lejos: la misma forma en una grilla de pocas caras, con los vidrios y la parrilla pintados
    P, Q = CAB, PAR; vs = [1.17, 2.27, 3.32, 3.75, 4.02, 4.2]; T = P.tabla(np.array(vs)); s = lambda i, v: [0, np.interp(.97, T[5][i, :48], T[6][i, :48]), T[6][i, 47], P.deX([(8.56, v)])[0, 0], P.deX([(7.74, v)])[0, 0], T[6][i, 96], T[6][i, 104], T[6][i, 105]]; G = np.array([[(x, v) for x in s(i, v)] for i, v in enumerate(vs)])
    with m.espejo(1):
        for i in range(len(vs) - 1):
            for j in range(7): m.tira(P, G[i:i + 2, j:j + 2], 'vidrio' if i == 1 and j in (0, 3) else 'pintura')
        vb = [.33, .64, 1.03]; TB = Q.tabla(np.array(vb)); B = np.array([[(x, v) for x in (0, np.interp(.7, TB[5][i, :48], TB[6][i, :48]), TB[6][i, 47], Q.deX([(8.605, v)])[0, 0])] for i, v in enumerate(vb)])
        for i in range(2):
            for j in range(3): m.tira(Q, B[i:i + 2, j:j + 2], 'negro' if i == 0 else 'faro' if j == 1 else 'pintura')
        m.caja(8.98, 1.30, 2.42, 9.09, 1.535, 3.2, 'negro', r=0)
    q = P(G[-1][:, 0], G[-1][:, 1]); m.tapar(np.vstack([q, q[::-1][1:-1] * (1, -1, 1)]), 'pintura')
    with m.espejo(1): m._cose(P.fre(V(0, .74, .905, .87, 0), V(1.09, 1.09, 1.42, 1.80, 1.80)) + V(.012, 0, 0), np.tile(V(1., 0, 0), (5, 1)), [tuple(range(5))], 'negro')

def cabina(m):
    if m.q == 2: return cabina_lejos(m)
    P = CAB; X, Y, L, F = P.deX, P.deY, P.lat, P.fre; XE = XR + P.rc; ven, puerta, chica = cont_ventana(), cont_puerta(), cont_ventana_chica(); K = dict(da=True)
    with m.espejo(1):
        m.piel(L, puerta, 'pintura', [ven], junta=True, **K); m.piel(L, ven, 'brillo', [chica], des=-.004, **SV, **K); m.piel(L, chica, 'vidrio', des=-.004, **SV, **K)   # el borde negro del vidrio y el vidrio
        lit, baul = rec(6.98, 2.52, 7.44, 3.16, .06), rec(6.80, 1.32, 7.52, 1.88, .04, 2); m.piel(L, rec(XE, 1.17, 7.66, 3.335, 0), 'pintura', [lit, baul], **K); m.piel(L, baul, 'pintura', junta=True, **K); m.piel(L, lit, 'brillo', des=-.003, **SV, **K)   # la litera y la baulera
        e0 = np.array([p for p in puerta if p[0] > 8.5]); e0 = np.vstack([a + (b - a) * k / 5 for a, b in zip(e0, e0[1:]) for k in range(5) if k == 0 or np.linalg.norm(b - a) > .25] + [e0[-1:]]); m.piel(P, np.vstack([X(e0), Y([(.985, 3.335), (1.075, 2.27), (1.03, 2.235), (1.03, 1.17)])]), 'pintura')   # la esquina, con el parante
        vs = [1.17, 2.3, 2.8, 3.335, 3.6, 3.8, 4.0, 4.2]; T = P.tabla(np.array(vs)); m.tira(P, [[(T[6][i, j], v) for j in ((96, 99, 102, 104, 105) if m.fino else (96, 100, 104, 105))] for i, v in enumerate(vs)], 'pintura')   # el canto de atrás y la espalda
        if m.medio: y = L(V(7.9), V(2.05))[0, 1]; m.caja(7.80, y - .004, 2.02, 7.99, y + .024, 2.055, 'negro', r=.008)   # manija
        espejos(m)
    # el frente: marco del color de la cabina, la boca de la parrilla y, arriba, el tablero negro donde descansan las escobillas
    m.piel(F, rec(-1.024, 1.035, 1.024, 2.06, .02, 2), 'pintura', [BOCA, RANURA], canto_h=(.008, .05), zb='negro'); m.piel(F, RANURA, 'hueco', des=-.04, tol=.03, ang=60, **SV); m.piel(F, rec(-1.024, 2.066, 1.024, 2.235, 0, 1), 'brillo', r=0, hondo=.02, luz=.003)
    m.piel(F, cont_parabrisas(), 'brillo', [cont_parabrisas(.055)], des=-.002, **SV); m.piel(F, cont_parabrisas(.055), 'vidrio', des=-.002, **SV)
    # techo: una sola chapa del parabrisas para atrás, y la tapa de arriba
    vb = np.linspace(3.335, 4.2, (9, 6, 3)[m.q]); s = X([(XE, v) for v in vb])[:, 0]; m.piel(P, [(-s[0], 3.335), (0, 3.335), *zip(s, vb), (0, 4.2), *zip(-s[::-1], vb[::-1])], 'pintura', luz=.008, tol=(.012, .025, .08)[m.q], junta=True, ang=(36, 48, 70)[m.q])
    T = P.tabla(np.array([4.2])); q = np.stack([T[4][0], T[5][0], np.full(106, T[0][0])], 1)[::(6, 10, 24)[m.q]]; m.tapar(np.vstack([q, q[::-1][1:-1] * (1, -1, 1)]), 'pintura')
    # detrás de las juntas del techo y de la espalda, un fondo oscuro: si no, por la rendija se ve lo que hay atrás
    if m.medio:
        T = DEN.tabla(np.array([3.28, 3.40])); m.tira(DEN, [[(T[6][i, j], v) for j in (0, 24, 47, 70, 90, 96, 100, 105)] for i, v in enumerate((3.28, 3.40))], 'hueco'); m.tira(DEN, [[(-T[6][i, j], v) for j in (105, 100, 96, 90, 70, 47, 24, 0)] for i, v in enumerate((3.28, 3.40))], 'hueco')
        vs = [1.17, 2.3, 2.8, 3.335, 3.6, 3.8, 4.0, 4.17]; T = DEN.tabla(np.array(vs)); G = [[(DEN.deX([(6.84, v)])[0, 0], v), *[(T[6][i, j], v) for j in (96, 100, 105)]] for i, v in enumerate(vs)]; m.tira(DEN, G, 'hueco'); m.tira(DEN, [[(-s, v) for s, v in f[::-1]] for f in G], 'hueco')
        T = CAB.tabla(np.array([4.18, 4.2])); q = np.stack([T[4][0], T[5][0], np.full(106, T[0][1] - .028)], 1)[::(6, 10)[m.q]]; m.tapar(np.vstack([q, q[::-1][1:-1] * (1, -1, 1)]), 'hueco')
    frente(m); adentro_(m)
BOCA = redondear([(-.74, 1.09), (.74, 1.09), (.905, 1.42), (.87, 1.80), (-.87, 1.80), (-.905, 1.42)], [.05, .05, .12, .05, .05, .12], 3); RANURA = rec(-.70, 1.905, .70, 1.955, .024, 2)

def frente(m):   # parrilla, paragolpes, faros, visera y limpiaparabrisas
    P, F, Q = CAB, CAB.fre, PAR; X, Y = Q.deX, Q.deY; ot = lambda C: ccw(np.array(C) * (-1, 1))
    m.piel(F, BOCA, 'hueco', des=-.085, tol=.03, ang=60, **SV)
    if m.fino: Bo = BOCA + afuera(BOCA) * .004; k = np.linspace(0, 1, 5)[:-1]; Bo = np.vstack([a + (b - a) * t for a, b in zip(Bo, np.roll(Bo, -1, 0)) for t in (k if abs(b[0] - a[0]) > .5 else (0,))]); m.barrido(F(Bo[:, 0], Bo[:, 1]) + V(.004, 0, 0), [(-.006, -.009), (.006, -.006), (.006, .006), (-.006, .009)], 'cromo', cerrado=True, arriba=(0, 1, 0), ang=20)   # aro cromado de la parrilla
    for z in ((1.17, 1.285, 1.40, 1.515, 1.63, 1.735) if m.fino else (1.2, 1.36, 1.52, 1.68) if m.medio else (1.44,)):   # las lamas siguen la curva del frente
        w = float(np.interp(z, [1.09, 1.42, 1.80], [.735, .90, .865])) + .02; ys = np.linspace(-w, w, (9, 5, 3)[m.q]); C = F(ys, np.full(len(ys), z)) - V(.034, 0, 0); h = (.058, .07, .5)[m.q]
        m.barrido(C, [(-.022, -h / 2), (.010, -h / 2), (.018, -h * .2), (.012, h / 2), (-.022, h / 2)] if m.fino else rr(.02, h, 0), 'negro', giro=lambda t: .24, ang=50, tapas=False)
    # paragolpes: arriba del color de la cabina, abajo plástico negro; da la vuelta hasta el pasarruedas
    e = lambda z: X([(8.90, z)])[0]; toma, an = rec(-.62, .345, .62, .43, .03, 2), rec(.80, .42, 1.06, .52, .03, 2)
    m.piel(Q, [(-e(1.03)[0], 1.03), (-e(.64)[0], .64), (0, .64), e(.64), e(1.03), (0, 1.03)], 'pintura', [FARO, ot(FARO)], canto_h=(.006, .012), r=.01)
    m.piel(Q, [(-e(.625)[0], .625), (-e(.33)[0], .33), (0, .315), e(.33), e(.625), (0, .625)], 'negro', ([toma, an, ot(an)] if m.medio else []), canto_h=(0, .02))
    if m.medio: m.piel(Q, toma, 'hueco', des=-.03, tol=.03, ang=60, **SV)
    m.caja(9.352, -.21, .462, 9.362, .21, .592, 'patente', r=0)
    with m.espejo(1):   # faro: caja oscura, dos proyectores con su aro, la luz diurna en ele y la tapa transparente
        m.piel(Q, FARO, 'hueco' if m.medio else 'faro', des=-.05 if m.medio else -.003, tol=.02, ang=50, **SV)
        if m.medio: m.piel(Q, DIURNA, 'diurna', des=-.014, tol=.008, ang=40, **SV)
        if m.fino:
            m.piel(Q, FARO, 'optica', des=-.001, **SV)
            for y, z, r in ((.775, .852, .054), (.93, .868, .054)):
                p = Q(V(y), V(z))[0]; n = uni(V(1, .2 + (y - .8) * .7, 0))
                with m.hacia(p - n * .05, p - n * .008) as l: m.torno([(r, 0), (r, l * .85), (r * .84, l), (r * .74, l * .6)], 'cromo', 12, ang=60); m.torno([(r * .76, l * .5), (r * .45, l * .84), (0, l * .95)], 'faro', 12, ang=80)
        if m.medio: m.piel(Q, an, 'hueco', des=-.03, tol=.03, ang=60, **SV); p = Q(V(.93), V(.47))[0]; m.cilen(p - V(.03, 0, 0), p - V(.008, 0, 0), .036, 'faro', 12, 0)
        # escalones: un módulo negro entre el paragolpes y el pasarruedas
        E1, E2 = (8.655, .42, 8.865, .63), (8.655, .74, 8.865, .98); m.piel(m.plano_y(1.24), rec(8.595, .345, 8.892, 1.155, .02, 1), 'negro', [rec(*E, .02, 1) for E in (E1, E2)] if m.medio else [], da=True, canto_h=(.004, .02))
        if m.medio:
            for x0, z0, x1, z1 in (E1, E2): m.caja(x0 - .01, 1.02, z0 - .01, x1 + .01, 1.03, z1 + .01, 'hueco', r=0, sin='-y'); m.caja(x0 - .01, 1.03, z0 - .016, x1 + .01, 1.222, z0 + .006, 'alu', r=0); [m._cose(np.array([(x, 1.03, z0), (x, 1.22, z0), (x, 1.22, z1), (x, 1.03, z1)]), np.tile(V(sg, 0, 0), (4, 1)), [(0, 1, 2, 3)], 'hueco') for x, sg in ((x0, 1), (x1, -1))]; m._cose(np.array([(x0, 1.03, z1), (x1, 1.03, z1), (x1, 1.22, z1), (x0, 1.22, z1)]), np.tile(V(0, 0, -1), (4, 1)), [(0, 1, 2, 3)], 'hueco')
    # visera ahumada y las luces de arriba
    ys = np.linspace(-1.09, 1.09, (11, 7, 3)[m.q]); C = F(ys, np.full(len(ys), 3.40)) + V(.085, 0, .012); m.barrido(C, [(-.10, -.006), (.09, -.004), (.10, .002), (.09, .008), (-.10, .010)] if m.fino else rr(.20, .016, 0), 'brillo', giro=lambda t: -.22, ang=50)
    if m.medio:
        for y in (-.92, -.46, 0, .46, .92): p = F(V(y), V(3.53))[0]; m.tabla(p[0] + .004, y, p[2], .03, .11, .026, 'giro' if abs(y) > .1 else 'faro', r=0)
    if m.fino:   # escobillas
        for y0, y1 in ((.66, .02), (-.06, -.70)): a, b = F(V(y0), V(2.16))[0], F(V((y0 + y1) / 2), V(2.355))[0]; m.tubo([a + V(.012, 0, 0), b + V(.036, 0, 0)], .009, 'negro', 4); ts = np.linspace(-.36, .36, 5); g = F((y0 + y1) / 2 - ts * .99, 2.355 + ts * .11) + V(.014, 0, 0); m.barrido(g, rr(.016, .016, 0), 'negro')
FARO = redondear([(.62, .705), (1.28, .770), (1.40, 1.0), (.68, .950)], [.03, .05, .03, .05], 3); DIURNA = redondear([(.655, .720), (1.270, .780), (1.374, .980), (1.326, .980), (1.240, .824), (.672, .764)], .006, 1)

def espejos(m):
    m.caja(8.985, 1.30, 2.70, 9.085, 1.535, 3.20, 'negro', r=.03, n=2); m.caja(8.99, 1.31, 2.41, 9.08, 1.525, 2.665, 'negro', r=.028, n=2)
    if m.medio: m.tabla(8.984, 1.418, 2.955, .004, .19, .43, 'cromo', r=0); m.tabla(8.989, 1.418, 2.537, .004, .175, .20, 'cromo', r=0)
    if m.medio:
        for z in (3.15, 2.46): m.cano([(8.86, 1.19, z), (9.03, 1.27, z), (9.035, 1.35, z)], .05, .03, 'negro', .008)

def adentro_(m):   # butacas, tablero, volante y cortina: lo que se ve por los vidrios
    if not m.medio: return
    m.caja(6.74, -1.13, 1.2, 9.0, 1.13, 1.46, 'tablero', r=0); m.caja(6.72, -1.14, 1.46, 6.76, 1.14, 3.3, 'cortina', r=0); m.caja(6.78, -1.1, 1.46, 7.42, 1.1, 1.95, 'interior', r=.04)
    with m.espejo(1): m.piel(CAB.lat, rec(6.73, 1.47, 8.93, 3.32, 0), 'interior', [cont_ventana()], des=.045, tol=.02, ang=60, **SV)   # el forro: por los vidrios se ve una cabina, no el cielo
    m.caja(6.72, -1.10, 3.30, 8.70, 1.10, 3.33, 'interior', r=0)
    C = CAB.fre(np.linspace(-1.05, 1.05, 9), np.full(9, 2.18)); m.placa(np.vstack([[(8.62, 1.05), (8.62, -1.05)], (C - V(.05, 0, 0))[:, :2]]), 1.75, 2.215, 'tablero', r=.03, n=2)
    for y in (.56, -.56):
        with m.en(7.86, y, 1.46): m.caja(-.22, -.2, 0, .22, .2, .32, 'tablero', r=0); m.caja(-.26, -.26, .32, .26, .26, .47, 'interior', r=.04)
        with m.en(7.62, y, 1.90, ry=-.17): m.caja(-.07, -.25, 0, .07, .25, .62, 'interior', r=.04); m.caja(-.05, -.15, .66, .05, .15, .86, 'interior', r=.03)
    with m.en(8.42, .56, 2.28, ry=-.75): m.barrido([(.21 * cos(a), .21 * sen(a), 0) for a in np.arange(m.n(14, 8)) * 2 * pi / m.n(14, 8)], elipse(.034, .034, 4), 'negro', cerrado=True); m.cil(0, 0, -.05, .01, .055, 'negro', 12); m.caja(-.02, -.2, -.012, .02, .2, .004, 'negro', r=0)
    m.tubo([(8.62, .56, 1.95), (8.42, .56, 2.26)], .035, 'negro', 8)
def cont_ventana_chica(): P = ccw(cont_ventana()); return P - afuera(P) * .028

# ---------- de la cabina para abajo: largueros, ejes, guardabarros, tanque, baterías y enganche ----------
def bastidor(m):
    zr = .92
    for y in (-1, 1): m.perfil_u([(3.62, y * .40, zr), (8.9, y * .40, zr)], .27, .085, 'chasis', lado=-y)
    m.caja(3.60, -.40, .80, 3.64, .40, 1.05, 'chasis', r=0); m.caja(7.1, -.42, .46, 9.0, .42, 1.18, 'hueco', r=0)
    if m.medio:
        for x in (5.35, 6.3): m.caja(x - .04, -.39, .82, x + .04, .39, 1.0, 'chasis', r=0)
        m.caja(5.62, -.44, 1.055, 6.6, .44, 1.075, 'alu', r=0)   # la pasarela
        m.cilen((EJE_T, -.98, .52), (EJE_T, .98, .52), .085, 'chasis', 10); m.cilen((EJE_D, -1.0, .47), (EJE_D, 1.0, .47), .06, 'chasis', 8)
        with m.en(EJE_T, 0, .54): m.torno([(0, -.24), (.17, -.14), (.2, .06), (0, .24)], 'chasis', 10)
    # enganche (quinta rueda)
    m.medio and m.placa(redondear([(4.42, -.16), (4.62, -.44), (5.05, -.46), (5.30, -.30), (5.30, .30), (5.05, .46), (4.62, .44), (4.42, .16), (4.80, .05), (4.80, -.05)], .04, 2), 1.12, 1.17, 'fierro', r=.006); m.caja(4.7, -.42, 1.0, 5.05, .42, 1.12, 'chasis', r=0)
    with m.espejo(1):
        m.rueda(EJE_D, 1.075, an=.315, tipo='libre'); m.rueda(EJE_T, 1.07, an=.285, tipo='trasera', doble=.335)
        guardabarros(m, EJE_D, .52, .645, .60, 1.246, -14, 194, 'negro', labio=.035); m.medio and guardabarros(m, EJE_T, .52, .605, .60, 1.235, 4, 176, 'negro', labio=.03)
        if m.medio: m.caja(3.70, .62, .30, 3.716, 1.22, .62, 'negro', r=0)   # barrero
        # faldón entre el pasarruedas y el tanque
        t = np.radians(np.linspace(152, 182, 4)); m.piel(m.plano_y(1.236), [(6.70, .47), (7.265, .47), *[(EJE_D + .665 * cos(a), .52 + .665 * sen(a)) for a in t[::-1]], (7.34, 1.155), (6.70, 1.155)], 'negro', luz=.01, da=True)
        m.caja(3.585, .56, .80, 3.63, .93, .95, 'negro' if m.medio else 'stop', r=0)
        if m.medio: m.caja(3.575, .80, .815, 3.588, .92, .935, 'giro', r=0); m.caja(3.575, .57, .815, 3.588, .79, .935, 'stop', r=0)
        # aletas: siguen el costado de la cabina hasta el contenedor
        g = lambda x, v: CAB.lat(np.full_like(x, 6.75), v) + np.stack([x - 6.75, (x - 6.66) * .16 - .004, 0 * x], 1); m.piel(g, rec(6.30, 1.22, 6.655, 3.98, .03, 1), 'pintura', r=.006, hondo=.02, da=True)
        if m.medio: m.piel(g, rec(6.30, 1.22, 6.655, 3.98, .03, 1), 'negro', des=.022, **SV); m.caja(6.27, 1.13, 1.24, 6.30, 1.155, 3.96, 'junta', r=0); m.caja(6.60, 1.02, 1.24, 6.69, 1.135, 3.6, 'hueco', r=0); m.caja(6.60, .95, 3.6, 6.69, 1.07, 3.93, 'hueco', r=0)
    # derecha: tanque de gasoil con flejes; izquierda: baterías, tubos de aire y escape
    s_ = redondear([(-.30, -.31), (.30, -.31), (.30, .31), (-.30, .31)], .11, 3); s_ = s_ if m.fino else rr(.6, .62, .11 if m.medio else 0, 1)
    with m.en(0, -.925, .745): m.barrido([(5.30, 0, 0), (6.62, 0, 0)], s_, 'alu', punta=.0)
    if m.medio:
        for x in (5.52, 5.96, 6.40):
            with m.en(0, -.925, .745): m.barrido([(x - .03, 0, 0), (x + .03, 0, 0)], s_ * 1.018, 'acero')
        m.cil(5.74, -1.02, 1.05, 1.095, .055, 'negro', 14); m.caja(6.08, -1.236, .80, 6.34, -1.20, .83, 'alu', r=0)
    m.caja(5.32, .64, .47, 5.94, 1.225, 1.0, 'negro', r=.03 if m.medio else 0, n=2); m.caja(6.0, .62, .44, 6.62, 1.215, .74, 'galva', r=.05 if m.medio else 0, n=2)
    if m.medio:
        for x in (5.44, 5.56, 5.68, 5.80): m.caja(x - .012, 1.224, .53, x + .012, 1.234, .92, 'negro', r=0)
        for y in (1.06, .77): m.cilen((6.0, y, .90), (6.6, y, .90), .125, 'chasis', 12, .03)
    if m.fino: mangueras(m)
def guardabarros(m, x, z, R, y0, y1, a0, a1, zona, labio=.03):   # chapa curva alrededor de la rueda, con el labio de afuera
    t = np.radians(np.linspace(a0, a1, (11, 7, 4)[m.q])); C = [(x + R * cos(a), (y0 + y1) / 2, z + R * sen(a)) for a in t]; w = (y1 - y0) / 2; e = .012
    m.barrido(C, [(-w, 0), (w - .006, 0), (w, -labio), (w + .002, e), (-w, e)] if m.medio else [(-w, 0), (w, 0), (w, e), (-w, e)], zona, arriba=(cos(t[0]), 0, sen(t[0])), ang=30)
def mangueras(m):   # las espirales de aire y el cable, de la cabina al semirremolque
    m.caja(6.60, -.42, 1.62, 6.66, .42, 1.78, 'negro', r=.006)
    for y, z in ((-.22, 'rojo'), (.02, 'amarillo')):
        n = 19; t = np.linspace(0, 1, n); eje = np.stack([6.60 - .38 * t, np.full(n, y), 1.66 - .22 * np.sin(t * pi) - .02 * t], 1); a = t * 2 * pi * 3.5; k = np.clip(np.minimum(t, 1 - t) * 9, 0, 1) * .055; m.barrido(eje + np.stack([0 * t, k * np.cos(a), k * np.sin(a)], 1), elipse(.02, .02, 3), z, ang=130, tapas=False)
    m.tubo(curva([(6.60, .28, 1.66), (6.5, .28, 1.40), (6.36, .27, 1.34), (6.22, .26, 1.5), (6.2, .26, 1.62)], 8), .013, 'negro', 4)

@modelo('tractor')
def tractor(m): cabina(m); bastidor(m)
