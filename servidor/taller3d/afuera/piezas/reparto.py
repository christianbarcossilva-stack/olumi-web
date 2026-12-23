# Furgón de reparto o de técnico: trompa corta, vidrios solo en la cabina, puerta corrediza al costado con su riel y dos hojas atrás. Diseño propio y genérico, sin marca.
# Se arma con la misma base de los autos (autos.py): dos cascos, uno hasta la línea de cintura y otro de ahí al techo. El chico es el mismo, más chico (piezas.js).
from piezas.autos import *
from piezas.autos import _un, _linea, _cinta
PB = dict(r=.0045, hondo=.013, luz=.006, junta=True, malla=.16, tol=.006, ang=34)

def fondo(m, K_, P, ad, da=False):   # detrás de una junta, una tira oscura
    if not m.medio: return
    P = np.array(den(P, .10)); d = np.gradient(P, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None]; u = np.vstack([P - n * .02, P + n * .02]); k = len(P); m._cose(K_(*u.T) - np.array(ad) * .016, np.tile(np.array(ad, float), (2 * k, 1)), [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)], 'junta')
def hundido(m, K_, C, da, h=.009):   # el estampado de la chapa donde iría un vidrio
    m.piel(K_, C, PIN, des=-h, da=da, tol=.006, ang=34, malla=.16, **SV)

def rueda_tapa(m, x, y, R, an, rl, rayos=0, vuelta=0, **_):   # llanta de chapa con su tapa de plástico
    rueda(m, x, y, R, an, rl, rayos=0); h = an / 2
    if not m.medio: return
    with m.en(x, y - h, R, rx=-pi / 2, ry=0):
        m.torno([(rl - .010, h - .034), (rl - .016, h - .016), (rl * .90, h - .010), (rl * .72, h - .016), (rl * .52, h - .022), (rl * .34, h - .010), (.045, h - .004), (0, h - .003)] if m.fino else [(rl - .012, h - .02), (rl * .6, h - .02), (.05, h - .004), (0, h - .003)], 'aro', (30, 14)[m.q], ang=44)
        for i in range(10 if m.fino else 0):
            with m.en(0, 0, 0, rz=2 * pi * i / 10 + .3): m.caja(rl * .615, -.0135, h - .04, rl * .875, .0135, h - .0085, 'hueco', r=.006)

def cola_furgon(m, A, filo):   # el costado de atrás, debajo de la cintura: de la corrediza a la óptica
    c = A.c; xt = A.ejes[1]; Rr, zr = A.arco, A.R; tp = c.tope; X = lambda P: [tuple(p) for p in c.deX(P)]; Y = lambda P: [tuple(p) for p in c.deY(P, -1)]; x0, xf = A.cola_p[0][0], A.hombro_a; st = A.stop(c); y0 = A.porton_l[0][0]
    cont = [*X(den([(x0, A.zocalo), (x0, tp(x0) + .02)], .1)), *X([(x, tp(x) + .02) for x in np.linspace(x0, xf, 9)[1:]]), *Y([(y0 + .055, tp(xf) + .02), *A.porton_d]), *X(A.junta_t), *X(arco(xt, zr, Rr, 180 - A.corte_t, -4, 13)), *X([(xt + Rr * cos(math.radians(-4)) + .01, A.zocalo)])]
    g_ = [[(c.deX([(x, v)])[0, 0], v) for x, v in l] for l in (*c.hombro(np.r_[x0 - .012, np.linspace(x0 - .06, xf + .02, 11)], KS(m)), filo(np.r_[x0 - .012, np.linspace(x0 - .06, xf + .02, 11)]), *[arco(xt, zr, Rr + d, 176, 4, 13) for d in ((.03, .062, .10) if m.fino else (.06,))])]
    m.piel(c, cont, PIN, [st], canto_h=(.005, .02), zb='negro', guias=g_, **CH); m.piel(c, st, 'stopM' if not m.fino else 'stopF', des=-.004 if not m.fino else -.022, tol=.003, ang=20, **SV)
    if m.fino: [m.piel(c, C, z, des=-.010, tol=.002, ang=16, **SV) for C, z in A.stop_d(c)]; m.piel(c, st, 'opticaR', des=-.0012, tol=.002, ang=16, **SV)

def cabina_furgon(m, A):   # de la cintura para arriba (lado izquierdo): marco del techo y el parante, puerta de adelante con su vidrio, corrediza y panel de atrás
    g = A.g; G = g.lat; K = dict(da=True); tp = g.tope; Fr, Tr = g.gajo(1), g.gajo(-1); z0, v = A.base, A.vidrio; xb, xc = A.parante[1], A.cola_p[0][0]; zp = A.alto_p; e = .004
    bo = lambda K_, k, z1, n=9: [(p[0], u) for u in np.linspace(z0, tp(K_(V(k), V(z1))[0, 0]) - .012, n) for p in K_(V(k), V(u))]; f, t = bo(Fr, A.py, A.techo), bo(Tr, A.pyr, A.techo_t); xs = np.linspace(f[-1][0] - .01, t[-1][0] + .01, 17); zt = lambda x: tp(x) + ceja(A, x, xs)
    # la puerta de adelante sigue al parante y al techo, siete centímetros más adentro
    fd = [(x - .052, z) for x, z in f if z < zp - .10]; x1 = fd[-1][0]; sup = [(x, zp - .05 * max(0, (x - .1) / (x1 - .1)) ** 2) for x in np.linspace(x1 - .05, xb + e, 7)]; pu = [*fd, *sup, (xb + e, z0)]
    marco = [*f, *[(x, zt(x)) for x in xs], *t[::-1], (xc - e, z0), (xc - e, zp + e), (xb - e, zp + e), *[(x, z + 2 * e) for x, z in sup[::-1]], *[(x + 2 * e, z) for x, z in fd[::-1]]]
    m.piel(G, marco, PIN, [A.ciego[1]], canto_h=(.012, .007), zb=PIN, guias=g.hombro(np.linspace(xs[0] - .03, xs[-1] + .03, 14), KS(m)), **K, **{**PB, 'r': .004})
    m.piel(G, pu, PIN, [v], canto_h=(.004, .008), zb='negro', **K, **PB); m.piel(G, [(xb - e, z0), (xb - e, zp - e), (xc + e, zp - e), (xc + e, z0)], PIN, [A.ciego[0]], canto_h=(.012, .007), zb=PIN, **K, **PB)
    for C in A.ciego: hundido(m, G, C, True)
    for P in ([(xc, z0), (xc, zp), (xb, zp), (xb, z0)], [(xb, z0), (xb, zp)], [*fd, *sup]): [fondo(m, G, q, (0, 1, 0)) for q in ([P[i:i + 2] for i in range(len(P) - 1)] if len(P) < 5 else [P])]
    m.piel(G, v, 'brillo', [p for p in A.panos], des=-.004, **SV, **K)
    for p in A.panos: m.piel(G, p, 'vidrio', des=-.006, **SV, **K)
    if m.medio:
        b = np.array(sorted([p for p in v if p[1] < A.moldura], key=lambda p: p[0])); m.franja(G, b[::-1], .016, 'negro', des=.003, da=True)
        # riel de la corrediza, topes de la puerta y molduras que protegen el costado
        zr = A.riel_z; m.franja(G, [(x, zr) for x in np.linspace(xc - .012, t[0][0] + .24, 9)], .024, 'hueco', des=.0015, da=True); m.franja(G, [(x, zr + .017) for x in np.linspace(xc - .012, t[0][0] + .24, 9)], .009, 'alu', des=.004, da=True)
        for a, b_ in A.baguetas: m.franja(A.c.lat, [(x, A.bagueta_z) for x in np.linspace(a, b_, max(3, int(abs(a - b_) / .12)))], .075, 'negro', des=.007, da=True)
        if m.fino: m.piel(G, [*[q for q in f if q[1] < A.techo + .02], *[(x, tp(x) - .05) for x in np.linspace(xs[1], xb, 6)], (xb, z0)], 'interior', [v], des=.03, da=False, tol=.03, ang=60, **SV)

def hojas(m, A):   # atrás: dos hojas con bisagras, manija, patente y su chapa estampada
    c, g = A.c, A.g; T, U = c.tra, g.tra; tp = c.tope; z0, z1, zt = A.porton_l[-1][1] + .006, tp(-2.15) + .012, A.techo_t - .006; yc = lambda v: A.pyr * suave(v, *g.B) - .003; y0 = A.porton_d[0][0] - .003; K = dict(da=True); b0 = A.base
    for sg in (1, -1):
        f = (lambda C: C) if sg > 0 else ot; nic = [f(A.nicho)] if sg > 0 and m.medio else []
        m.piel(T, f([(.0035, z0), (y0, z0), *[(y0, z) for z in np.linspace(z0, z1, 5)[1:]], *[(y, z1) for y in np.linspace(y0, .0035, 5)[1:]]]), PIN, nic, canto_h=(.005, .02), zb='negro', guias=[*c.hombro([-2.15] * 7, KS(m), np.linspace(.02, y0 - .02, 7) * sg), [(y * sg, A.filo) for y in np.linspace(.01, y0 - .01, 7)]], **K, **CH)
        up = f([(.0035, b0), (yc(b0), b0), *[(yc(z), z) for z in np.linspace(b0, zt - .03, 6)[1:]], (yc(zt) - .03, zt), (.0035, zt)]); m.piel(U, up, PIN, [f(A.ciego_t)], canto_h=(.012, .007), zb=PIN, **K, **PB); hundido(m, U, f(A.ciego_t), True)
        for z, K_, y in ((.78, T, y0), (1.24, U, yc(1.24)), (1.54, U, yc(1.54))):
            p = K_(V(sg * (y + .001)), V(z))[0]; m.caja(p[0] - .016, p[1] - .030, z - .035, p[0] + .02, p[1] + .030, z + .035, 'negro' if m.q else PIN, r=.006); m.fino and m.cil(p[0] - .014, p[1], z - .045, z + .045, .009, 'negro', 8)
    if not m.medio: return
    fondo(m, T, [(0, z0), (0, z1 - .02)], (-1, 0, 0)); fondo(m, U, [(0, b0), (0, zt)], (-1, 0, 0)); [fondo(m, U, [(s * (yc(z) + .004), z) for z in np.linspace(b0, zt, 6)], (-1, 0, 0)) for s in (1, -1)]; fondo(m, U, [(y, zt + .003) for y in np.linspace(-.7, .7, 7)], (-1, 0, 0)); [fondo(m, T, [(s * (y0 + .003), z0), (s * (y0 + .003), z1 - .02)], (-1, 0, 0)) for s in (1, -1)]
    # manija en la hoja que abre primero, patente con su luz
    z = 1.0; p = T(V(-.085), V(z))[0]; m.piel(T, elipse(.17, .075, 16, 3, -.095, z), 'hueco', des=.001, da=True, tol=.01, ang=60, **SV); m.caja(p[0] - .034, -.165, z - .015, p[0] - .012, -.025, z + .015, 'negro', r=.009, n=2); m.caja(p[0] - .02, -.045, z - .012, p[0] + .01, -.028, z + .012, 'negro', r=.004)
    m.piel(T, A.nicho, 'negro', des=-.018, tol=.02, ang=50, da=True, **SV); n = np.array(A.nicho); yn, zn = n[:, 0].mean(), n[:, 1].mean() - .008; q = T(V(yn), V(zn))[0]; m.caja(q[0] - .004, yn - .20, zn - .052, q[0] + .03, yn + .20, zn + .052, 'patente', r=0); m.caja(q[0] - .014, yn - .11, n[:, 1].max() - .010, q[0] + .02, yn + .11, n[:, 1].max() + .014, 'negro', r=.005)
    a = U(V(0.), V(g.tope(U(V(0.), V(zt))[0, 0]) - .035))[0]; m.caja(a[0] - .012, -.15, a[2] - .014, a[0] + .02, .15, a[2] + .014, 'stop', r=.005)   # tercera luz de freno
    p = c.tra(V(.62), V(.46))[0]; m.caja(p[0] - .004, -.62, .592, p[0] + .10, .62, .602, 'negro', r=.003)   # escalón

def extras(m, A):   # paragolpes negro de adelante, nervaduras del techo, tapa del combustible y tabique
    c, g = A.c, A.g; S = c; (xa, xt), Rr, zr = A.ejes, A.arco, A.R; zb = A.paragolpe
    if m.medio:
        lado = [tuple(p) for p in c.deX([(xa + Rr + .010, A.labio + .003), *arco(xa, zr, Rr + .010, 2, math.degrees(math.asin((zb - .035 - zr) / (Rr + .010))), 5), (xa + Rr * .90 + .055, zb)])]; s1 = lado[-1][0]
        cont = [*lado, *[(float(s), zb + .012 * (1 - (s / s1) ** 2)) for s in np.linspace(s1, -s1, 19)[1:-1]], *[(-a, b) for a, b in lado[::-1]], *[(float(s), A.labio + .003) for s in np.linspace(-lado[0][0], lado[0][0], 15)[1:-1]]]
        m.piel(S, cont, 'negro', [c.deY(A.boca[1]), *[c.deY(t) for t in A.toma]], des=.010, r=.009, hondo=.016, luz=0, malla=.16, canto_h=(.008, .03), tol=.005, ang=30)
        for t in A.toma: y, z = np.mean(t, 0); p = c.fre(V(y), V(z))[0]; s = 1 if y > 0 else -1; n = uni(V(1, .35 * s, 0)); m.hacia and faro_niebla(m, p - n * .035, p + n * .002)
    f = c.fin
    for a, b in ((c.deX([(xa + Rr + .012, A.labio - .004)])[0, 0], 0), (c.deX([(xt - Rr - .012, A.labio - .004)])[0, 0], f)): ss = np.linspace(a, 2 * b - a, (15, 9, 5)[m.q]); m.tira(c, [[(s, v) for s in ss] for v in (A.labio - .012, A.labio + .012)], 'negro', des=-.006)   # detrás del borde de cada paragolpes, para que no se vea la rendija
    xs = np.linspace(.18, -1.95, (13, 7, 2)[m.q])
    if m.medio:
        for y in (-.36, .36): k = np.clip(np.minimum(xs[0] - xs, xs - xs[-1]) / .12, 0, 1); C = g.sobre(xs, np.full(len(xs), y)); C[:, 2] += -.010 + .010 * k; m.barrido(C, [(-.034, 0), (.034, 0), (.022, .012), (-.022, .012)], PIN, arriba=(0, 0, 1), ang=50)
        w = .055; C = redondear([(A.nafta[0] - .085, A.nafta[1] - .085), (A.nafta[0] + .085, A.nafta[1] - .085), (A.nafta[0] + .085, A.nafta[1] + .085), (A.nafta[0] - .085, A.nafta[1] + .085)], .02, 3); m.franja(c.lat, C, .005, 'junta', des=.0012, cerrada=True, da=True)
        m.caja(A.dentro[0] - .02, -.78, A.bajo + .05, A.dentro[0], .78, 1.66, 'tablero', r=0)   # tabique: atrás está la carga
def faro_niebla(m, a, b):
    with m.hacia(a, b) as l: m.torno([(.036, 0), (.036, l), (.029, l), (.027, l * .5)], 'negro', 12, ang=60); m.torno([(.028, l * .45), (.018, l * .8), (0, l * .86)], 'lente', 12, ang=80)

FURGON = Auto(c=Casco(0, [(.18, 2.00), (.26, 2.09), (.38, 2.155), (.52, 2.19), (.64, 2.20), (.76, 2.190), (.86, 2.155), (.94, 2.095), (1.02, 2.01)], [(.18, -2.09), (.28, -2.155), (.42, -2.19), (.60, -2.20), (.80, -2.20), (1.0, -2.196), (1.16, -2.192)],
        [(.18, .865), (.26, .902), (.33, .918), (.41, .918), (.50, .909), (.62, .908), (.76, .922), (.88, .938), (.925, .9495), (.94, .950), (.955, .947), (1.02, .938), (1.10, .930), (1.18, .920)], [(-2.2, 1.10), (-1.0, 1.10), (.2, 1.10), (.8, 1.095), (1.2, 1.075), (1.6, 1.03), (1.9, .975), (2.2, .915)], [(-2.2, .034), (.5, .034), (1.0, .06), (1.6, .105), (2.0, .13), (2.2, .10)],
        [(-2.2, .0), (.6, .0), (1.2, .038), (1.7, .055), (2.2, .03)], nf=4.4, nr=11, sube=0, arcos=[(1.36, .325, .385, .013), (-1.37, .325, .385, .013)]),
    g=Casco(-.30, [(1.0, 1.44), (1.10, 1.32), (1.25, 1.13), (1.45, .87), (1.62, .64), (1.72, .49)], [(1.0, -2.178), (1.20, -2.170), (1.45, -2.155), (1.65, -2.138), (1.76, -2.125)], [(1.0, .912), (1.10, .903), (1.25, .886), (1.45, .860), (1.62, .833), (1.74, .812)], [(-2.2, 1.725), (-1.4, 1.750), (-.5, 1.762), (.1, 1.755), (.45, 1.728), (.8, 1.665)], [(-2.2, .07), (1, .07)], [(-2.2, .018), (-1, .034), (1, .03)], nf=4.8, nr=9, zr=1.35),
    ejes=(1.36, -1.37), arco=.385, R=.325, an=.205, rl=.205, via=.925, media=.945, rayos=0, zocalo=.300, bajo=.215, labio=.305, corte=40, corte_t=44, puerta=.875, linea_p=[(.875, .52), (.876, .72), (.89, .88), (.915, 1.0), (.935, 1.075)], parante=(-.06, -.06),
    cola_p=[(-.945, .300), (-.945, .60), (-.945, .90), (-.945, 1.09)], capo=[(1.15, .085), (1.72, .031), (2.2, .031)], capo_f=1.72, capo_a=1.17, junta_f=[(1.668, .575), (1.672, .70), (1.684, .82), (1.712, .955)],
    faro=lambda c: _un(c, ('f', [(.545, .706), (.65, .694), (.72, .699)]), ('x', [(1.905, .742), (1.762, .848), (1.772, .932), (1.885, .930)]), ('f', [(.72, .900), (.545, .836)])), diurna=lambda c: _linea(c, [(.565, .716), (.65, .705), (.715, .710)], [(1.915, .751), (1.795, .848)], .013), brillo_f=lambda c: np.vstack([c.deY([(.575, .745), (.65, .738), (.715, .744)]), c.deX([(1.915, .785), (1.845, .850), (1.875, .880)]), c.deY([(.715, .870), (.575, .814)])]), proyector=[(.628, .772, .035), (.732, .790, .033)],
    boca=[redondear([(-.47, .745), (.47, .745), (.485, .815), (-.485, .815)], .025, 3), redondear([(-.50, .345), (.50, .345), (.545, .475), (-.545, .475)], .035, 4)], lamas=[2, 3], marco_b='negro', toma=[redondear([(.655, .365), (.775, .385), (.785, .470), (.665, .470)], .02, 3), ot(redondear([(.655, .365), (.775, .385), (.785, .470), (.665, .470)], .02, 3))], patente=(0, .600),
    torpedo=1.118, escobillas=[(.58, -.02, .62), (-.06, -.50, .50)], py=.87, pyr=.875, base=1.084, techo=1.590, techo_t=1.672, alto_p=1.655, canto=.034, vidrio=redondear([(1.005, 1.135), (.535, 1.560), (.10, 1.600), (.02, 1.590), (.02, 1.140), (.40, 1.132)], [.02, .06, .12, .05, .04, .3], 5),
    panos=[redondear([(.770, 1.180), (.500, 1.530), (.095, 1.562), (.062, 1.555), (.062, 1.180)], [.02, .05, .1, .03, .02], 3)], moldura=1.16, marco_v='negro', ciego=[redondear([(-.165, 1.205), (-.165, 1.575), (-.845, 1.575), (-.845, 1.205)], .06, 5), redondear([(-1.055, 1.205), (-1.055, 1.575), (-1.93, 1.560), (-1.965, 1.205)], .06, 5)], ciego_t=redondear([(.095, 1.195), (.700, 1.195), (.675, 1.575), (.095, 1.575)], .05, 5),
    luneta=None, color_t=PIN, antena=-1.80, z_antena='negro', borde=.014, retro=(.935, 1.225), k_retro=1.22, z_retro='negro', manija=[(.07, 1.005), (-.175, 1.005)], z_manija='negro', filo=.940, forro=(-.20, .44), dentro=(-.30, 1.16), butaca=.20, asiento=.76, fila2=None, riel_z=1.150, baguetas=[(.845, -.035), (-.085, -.92), (-1.79, -2.02)], bagueta_z=.560, nafta=(-1.55, .86), paragolpe=.520, z_tras='negro',
    hombro_a=-2.055, porton_l=[(.798, 1.09), (.798, .92), (.798, .600)], junta_t=[(-2.05, .560), (-1.665, .590)], stop=lambda c: _un(c, ('t', [(.818, .680)]), ('x', [(-2.105, .680), (-2.065, .680), (-2.065, 1.045), (-2.105, 1.045)]), ('t', [(.818, 1.045)])),
    stop_d=lambda c: [(_cinta(c, .985, .045, ('t', [(.828, 0)]), ('x', [(-2.115, 0), (-2.08, 0)])), 'stop'), (_cinta(c, .925, .045, ('t', [(.828, 0)]), ('x', [(-2.115, 0), (-2.08, 0)])), 'stop'), (_cinta(c, .835, .070, ('t', [(.828, 0)]), ('x', [(-2.115, 0), (-2.08, 0)])), 'giro'), (_cinta(c, .715, .090, ('t', [(.828, 0)]), ('x', [(-2.115, 0), (-2.08, 0)])), 'faro')],
    stop_i=None, stop_id=[], boca_t=[], reflec=(.70, .435), trasero=lambda m, A: (hojas(m, A), extras(m, A)), solapa=0, nicho=redondear([(.135, .665), (.655, .665), (.665, .790), (.125, .790)], .02, 3), aleron=None, fz=(.69, .87), sz=(.70, 1.05), cola=cola_furgon, cabina=cabina_furgon, rueda=rueda_tapa)
modelo('reparto')(lambda m: coche(m, FURGON))
