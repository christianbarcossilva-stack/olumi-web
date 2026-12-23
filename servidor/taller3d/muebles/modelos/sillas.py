# Sillas de oficina, de visita y de comedor.
from taller import *
from catalogo import mueble

# ---------- piezas que comparten las sillas con ruedas ----------
def rueda(m, giro):   # rueda doble de 60 mm: dos discos y el guardabarros en el medio, corrida del eje como las de verdad
    with m.en(rz=giro):
        if not m.fino:
            with m.en(x=-.027, y=.022, z=.0325, ry=pi / 2): m.cil(0, 0, 0, .054, .0325, 'goma', 14, 0)
            return
        m.torno([(.0065, .066), (.0065, .093)], 'cromo', 9); m.torno([(.0125, .060), (.0125, .0695), (.0105, .072), (.0065, .072)], 'plastico', 11)
        with m.en(y=.022, z=.0325):
            with m.espejo():
                with m.en(x=.0085, ry=pi / 2): m.torno([(.0325, 0), (.0325, .0135), (.0295, .0182), (.0215, .0186)], 'goma', 16, ang=50); m.torno([(.0215, .0186), (.0206, .0158), (.0075, .0158), (.0065, .0178), (0, .0178)], 'plastico', 10, ang=40)
            with m.en(rz=pi / 2, rx=pi / 2): m.placa(np.array([(.0365 * cos(a), .0365 * sen(a)) for a in np.linspace(-.15, pi + .75, 10)]), -.0085, .0085, 'plastico', r=.002)
def base(m, R=.305, alto=.128, zona='base'):   # estrella de cinco rayos, arqueada y que se afina hacia la punta
    n = 5 if m.fino else 4 if m.medio else 3; r = np.linspace(.03, R, n); z = suave(r, [0, .08, .2, R], [alto, alto - .001, alto - .010, .098])
    for k in range(5):
        with m.en(rz=pi / 2 + k * 2 * pi / 5):
            m.barrido(np.column_stack([r, 0 * r, z]), rr(.05, .036, .012, 2 if m.fino else 1) if m.medio else rr(.05, .036, 0), zona, ang=60, escala=np.column_stack([np.linspace(1, .62, n), np.linspace(1.08, .6, n)]), punta=(0, .006), tapas=(False, True))
            with m.en(x=R - .013): rueda(m, [2.1, .4, -1.3, 2.9, -.5][k])
    m.torno([(.0, .06), (.03, .06), (.034, .066), (.043, alto - .02), (.043, alto + .012), (.039, alto + .018), (.028, alto + .019)] if m.fino else [(.032, .06), (.043, alto), (.028, alto + .019)], zona, 24)
def piston(m, z0, z1, medio=None):   # columna a gas: tubo negro y vástago cromado
    c = medio or z0 + (z1 - z0) * .62; m.torno([(.0265, z0), (.0265, c - .012), (.0245, c - .006), (.0235, c), (.015, c)] if m.fino else [(.026, z0), (.025, c), (.014, c)], 'plastico', 20); m.torno([(.0142, c - .002), (.0142, z1)], 'cromo', 14)
def palanca(m, x, y, z, largo, sube=0):   # palanca con la punta chata
    s = 1 if x > 0 else -1; P = camino([(x, y, z), (x + s * largo * .7, y - .012, z), (x + s * largo, y - .016, z + sube)], .03, 3); m.tubo(P, .0042, 'cromo', 8)
    with m.en(P[-1][0] - s * .008, P[-1][1], P[-1][2], ry=-s * math.atan2(sube, largo * .3)): m.almohadon(lambda d: rr(.052 - 2 * d, .021 - 2 * d, max(.001, .0095 - d), 3 if m.fino else 1, cx=s * .012), [(.004, -.005), (0, -.002), (0, .001), (.004, .0042)], 'plastico')

def contorno_en(P, h):   # medio ancho del contorno simétrico P (s, h) a la altura h
    q = P[P[:, 0] >= -1e-9]; q = q[np.argsort(q[:, 1])]; return np.interp(h, q[:, 1], q[:, 0])

# ---------- operativa de malla: la estrella ----------
def operativa(m, cabezal=False):
    base(m); piston(m, .138, .338)
    # mecanismo: caja fundida con su perilla y dos palancas
    m.placa(rr(.15, .235, .035, 4 if m.fino else 1, cy=.012), .335, .384, 'plastico', r=.011, n=2); m.fino and m.torno([(.038, .312), (.044, .319), (.05, .336)], 'plastico', 20)
    if m.fino:
        with m.en(0, -.118, .357, rx=pi / 2): m.torno([(.0, .032), (.017, .032), (.0195, .029), (.0195, .006), (.015, 0)], 'plastico', 14)
        palanca(m, .07, -.045, .362, .155, .004); palanca(m, -.07, .03, .362, .14, .004)
    # asiento: bandeja de plástico y espuma tapizada, con su costura, hundido en el medio y con caída adelante
    w, d = .505, .485
    def cont(q, n=42 if m.fino else 18 if m.medio else 10):
        E = elipse(w - 2 * q, d - 2 * q, n, 3.3); E[:, 0] *= 1 - .055 * np.clip(E[:, 1] / (d / 2), 0, 1) ** 1.5; E[:, 1] -= .012 * (1 - (E[:, 0] / (w / 2)) ** 2) * (E[:, 1] < 0) * (np.abs(E[:, 1]) / (d / 2)); E[:, 1] -= .012; return E
    alto = lambda x, y, z: z + (z - .39) / .08 * (-.013 * max(0, 1 - (x / .19) ** 2) * max(0, 1 - ((y - .03) / .2) ** 2) + .006 * (x / .25) ** 2) - .034 * max(0, (-y - .1) / .16) ** 2 + .006 * max(0, (y - .1) / .13) ** 2
    m.almohadon(cont, [(.036, .386), (.012, .392), (.0035, .403), (.0035, .413)] if m.fino else [(.03, .386), (.004, .413)], 'plastico', alto)
    cost = [(.0004, .4312), (.0026, .4330), (.0026, .4344), (.0004, .4362)] if m.fino else []
    m.almohadon(cont, [(.003, .4125), (.0002, .418), *cost, (.0012, .447), (.006, .4595), (.0145, .4672), (.028, .4712), (.07, .4732)] if m.fino else [(.003, .412), (.001, .447), (.024, .4705), (.1, .4735)], 'tela', alto, fondo=False)
    # respaldo: marco que sigue la espalda (lumbar hacia adelante, bordes que abrazan) con la malla tensada
    z0, H = .548, .505; prof = lambda s, h: suave(h, [0, .06, .145, .3, H], [.214, .2, .194, .224, .287]) - suave(h, [0, .15, H], [.045, .056, .034]) * (s / .22) ** 2
    C = redondear([(-.150, 0), (.150, 0), (.212, .13), (.226, .33), (.198, H), (-.198, H), (-.226, .33), (-.212, .13)], [.075, .075, .3, .3, .085, .085, .3, .3], 14); N = 42 if m.fino else 20 if m.medio else 10; Q = reparte(C, N)
    P3 = np.array([(s, prof(s, h), z0 + h) for s, h in Q]); esc = [(1 + .28 * max(0, 1 - h / .2), 1 + .15 * max(0, 1 - h / .2)) for _, h in Q]
    m.barrido(P3, elipse(.022, .0165, 8, 2.8) if m.fino else elipse(.022, .0165, 6, 2.6) if m.medio else rr(.021, .015, 0), 'marco', cerrado=True, arriba=(0, -1, 0), escala=esc, ang=75)
    nf, nc = (18, 10) if m.fino else (7, 5) if m.medio else (4, 3); hs = np.linspace(.002, H - .002, nf)
    G = np.array([[(u * contorno_en(C, h), prof(u * contorno_en(C, h), h) + .0015, z0 + h) for u in np.linspace(-1, 1, nc)] for h in hs]); m.rejilla(G, 'malla', uv=np.stack([G[:, :, 0], G[:, :, 2]], 2) * 1.0)
    # columna: sale del mecanismo, sube por atrás y se abre en dos brazos que toman el marco; el apoyo lumbar va entre los brazos y la malla
    P = camino([(0, .07, .358), (0, .222, .358), (0, .262, .56), (0, .262, .7)], .075, 4 if m.fino else 2); n = len(P)
    m.barrido(P, rr(.078, .021, .009, 2 if m.fino else 1) if m.medio else rr(.078, .021, 0), 'plastico', arriba=(0, 0, 1), escala=np.column_stack([np.linspace(1, .72, n), np.linspace(1.1, .85, n)]), punta=(0, .006), tapas=(False, True), ang=60)
    for z, a, gr in ((.655, .2, .03),):
        X = np.linspace(-1, 1, 9 if m.fino else 7); hh = z - z0; ws = contorno_en(C, hh); B_ = np.array([(x * ws, prof(x * ws, hh) + .012 + .040 * (1 - abs(x) ** 2.2), z + .02 * (abs(x) ** 2)) for x in X])
        m.barrido(B_, rr(.013, gr, .005, 1) if m.fino else rr(.013, gr, 0), 'plastico', arriba=(0, 0, 1), escala=np.column_stack([np.ones(len(X)), 1.25 - .45 * np.abs(X)]), ang=60, tapas=False)
    if m.medio:   # apoyo lumbar regulable
        X = np.linspace(-1, 1, 7 if m.fino else 6); hh = .152; B_ = np.array([(x * .15, prof(x * .15, hh) + .013, z0 + hh) for x in X]); m.barrido(B_, rr(.012, .085, .0055, 2 if m.fino else 1), 'plastico', arriba=(0, 0, 1), escala=np.column_stack([np.ones(len(X)), 1 - .25 * np.abs(X) ** 3]), punta=.004)
        if m.fino:
            with m.espejo():
                with m.en(.075, .262, .7): m.placa(rr(.016, .03, .004, 2), -.012, .012, 'plastico', r=.002)
    # apoyabrazos 3D: escuadra desde abajo del asiento, camisa con botón, poste y almohadilla
    with m.espejo():
        P = camino([(.13, .02, .374), (.281, .02, .374), (.281, .02, .5)], .04, 4 if m.fino else 2); m.barrido(P, rr(.056, .015, .004, 2) if m.fino else rr(.056, .015, 0), 'plastico', arriba=(0, 0, 1))
        with m.en(.281, .02, 0):
            m.placa(rr(.027, .066, .009, 3 if m.fino else 1), .455, .6, 'plastico', r=.003); m.placa(rr(.018, .05, .006, 2 if m.fino else 1), .598, .658, 'plastico', r=.001)
            if m.fino: m.placa(rr(.006, .02, .0025, 2, cx=.0145), .565, .588, 'marco', r=.0012)
            with m.en(z=.655, y=-.03, rz=-.05):
                if m.medio: m.placa(rr(.05, .11, .012, 3 if m.fino else 1, cy=.02), 0, .009, 'plastico', r=.002)
                pad = lambda q, k=4 if m.fino else 2: rr(.094 - 2 * q, .262 - 2 * q, max(.004, .036 - q), k)
                m.almohadon(pad, [(.012, .008), (.003, .0105), (0, .017), (.0012, .0245), (.0052, .0297), (.0115, .0326), (.02, .0335), (.034, .0335)] if m.fino else [(.006, .008), (0, .02), (.014, .033)], 'apoya', lambda x, y, z: z - (.0022 * math.exp(-(x / .024) ** 2) * math.exp(-(y / .09) ** 4) + .007 * (max(0, -y - .02) / .11) ** 2) * max(0, (z - .008) / .0255))
    if cabezal:
        zc = z0 + H; m.barrido(camino([(0, prof(0, H - .06) + .016, zc - .09), (0, prof(0, H) + .03, zc + .02), (0, prof(0, H) + .012, zc + .1)], .06, 4 if m.fino else 2), rr(.034, .012, .004, 2) if m.fino else rr(.034, .012, 0), 'plastico', arriba=(0, -1, 0))
        Y = lambda s, h: prof(0, H) + .001 - .05 * (s / .15) ** 2 + .012 * ((h - .06) / .06) ** 2 * (-1); CC = redondear([(-.128, 0), (.128, 0), (.138, .125), (-.138, .125)], .045, 12); Q2 = reparte(CC, 34 if m.fino else 20 if m.medio else 12)
        m.barrido(np.array([(s, Y(s, h), zc + .04 + h) for s, h in Q2]), rr(.017, .013, .005, 2 if m.fino else 1) if m.medio else rr(.017, .013, 0), 'marco', cerrado=True, arriba=(0, -1, 0))
        G = np.array([[(u * contorno_en(CC, h), Y(u * contorno_en(CC, h), h) + .001, zc + .04 + h) for u in np.linspace(-1, 1, nc)] for h in np.linspace(.002, .123, 6 if m.fino else 3)]); m.rejilla(G, 'malla', uv=np.stack([G[:, :, 0], G[:, :, 2]], 2))
USO_OP = dict(asientos=[[0, .462, .012, 0]], respaldo=.2, brazos=.688)
OPER = dict(malla='malla-negra', tela='tela-grafito', marco='plastico-negro', plastico='plastico-negro', apoya='plastico-negro', base='plastico-negro', cromo='cromo', goma='goma')
mueble('silla-operativa', 'Silla operativa de malla', 'Sillas y sofás', OPER, 'oficina escritorio ergonómica ruedas apoyabrazos', dict(y=[.20, .31]), bajo=1, u=USO_OP)(operativa)
mueble('silla-operativa-cabezal', 'Silla operativa con cabezal', 'Sillas y sofás', {**OPER, 'base': 'aluminio'}, 'oficina escritorio ergonómica ruedas apoyacabeza', dict(y=[.20, .31]), bajo=1, u=USO_OP)(lambda m: operativa(m, True))

# ---------- de reunión: cáscara tapizada con canales sobre base de cuatro rayos ----------
@mueble('silla-reunion', 'Silla de reunión', 'Sillas y sofás', dict(tela='tela-grafito', metal='aluminio', goma='goma'), 'sala directorio giratoria tapizada', dict(x=[-.08, .08], z=[-.05, .05]), bajo=1, u=dict(asientos=[[0, .466, .03, 0]], respaldo=.235, brazos=.66))
def silla_reunion(m, w=.47):
    n = 10; ts = np.unique(np.concatenate([[0]] + [[(j + q) / n for q in (0, .4, .5, .6)] for j in range(n)] + [[1]])) if m.fino else np.linspace(0, 1, 20 if m.medio else 9)   # las costuras caen justo en una fila
    P = curva_en([(0, -.232, .428), (0, -.205, .452), (0, -.12, .459), (0, .04, .450), (0, .145, .456), (0, .200, .500), (0, .224, .580), (0, .248, .70), (0, .272, .80), (0, .285, .85)], ts); canal = (lambda u, t: -.0045 * (abs((t * n) % 1 - .5) < .02) * (.04 < t < .97)) if m.fino else None
    m.cascara(P, lambda t: suave(t, [0, .1, .45, .75, 1], [w - .05, w - .012, w, w - .02, w - .085]), lambda t: suave(t, [0, .4, .55, 1], [.040, .046, .038, .028]), 'tela', lambda t: suave(t, [0, .3, .5, .7, 1], [.0, .012, .034, .042, .030]), k=24 if m.fino else 14 if m.medio else 8, cuad=3.6, asoma=canal, esquinas=(.05, .055), ts=ts)
    with m.espejo():   # brazos en lazo
        C = curva([(.150, .02, .428), (.228, .015, .432), (.268, -.005, .480), (.275, -.020, .600), (.273, .010, .652), (.268, .100, .660), (.250, .190, .655), (.222, .232, .640)], 24 if m.fino else 12 if m.medio else 6); m.barrido(C, rr(.030, .011, .004, 2) if m.fino else rr(.030, .011, 0), 'metal', arriba=(0, 0, 1), ang=60)
    m.torno([(.0, .408), (.085, .408), (.088, .414), (.088, .426), (.05, .432)], 'metal', 24); m.torno([(.030, .10), (.030, .36), (.045, .408)], 'metal', 20); n = 6 if m.fino else 3; r = np.linspace(.02, .30, n)
    for k in range(4):
        with m.en(rz=pi / 4 + k * pi / 2): m.barrido(np.column_stack([r, 0 * r, suave(r, [0, .12, .30], [.098, .078, .024])]), rr(.046, .032, .011, 2 if m.fino else 1) if m.medio else rr(.046, .032, 0), 'metal', ang=60, escala=np.column_stack([np.linspace(1, .6, n), np.linspace(1.15, .45, n)]), punta=(0, .006), tapas=(False, True)); m.cil(.288, 0, 0, .018, .013, 'goma', 12)
    m.torno([(0, .062), (.032, .062), (.036, .07), (.036, .118), (.030, .124)], 'metal', 22)

# ---------- de visita: trineo de caño ----------
@mueble('silla-visita', 'Silla de visita', 'Sillas y sofás', dict(tela='tela-grafito', pata='cromo', apoya='plastico-negro', goma='goma'), 'trineo cliente espera consultorio', dict(x=[-.12, .12], z=[-.06, .06]), bajo=1, u=dict(asientos=[[0, .475, .012, 0]], respaldo=.2, brazos=.69))
def visita(m, w=.54):
    x = w / 2 - .012; k = 6 if m.fino else 2; r = .0110
    with m.espejo():
        m.tubo(camino([(x, .262, .012), (x, -.225, .012), (x, -.215, .655), (x, .205, .668)], .055, k), r, 'pata', 12, punta=.003); m.tubo(camino([(x, .205, .668), (x - .008, .222, .60), (x - .028, .205, .435), (x - .030, -.10, .428)], .05, k), r, 'pata', 12, tapas=False)
        m.barrido([(x, -.150, .672), (x, .13, .680)], rr(.048, .018, .007, 3 if m.fino else 1) if m.medio else rr(.048, .018, 0), 'apoya', arriba=(0, 0, 1), punta=.012)
        if m.medio: [m.cil(x, y, 0, .006, .0125, 'goma', 12) for y in (-.16, .20)]; m.tubo(curva([(x - .030, .19, .43), (x - .034, .232, .56), (x - .045, .262, .72)], 6), .009, 'pata', 10, punta=.003)
    for y in (-.13, .13): m.tubo([(-x + .03, y, .424), (x - .03, y, .424)], .009, 'pata', 10, tapas=False)
    m.tubo([(-x, .262, .012), (x, .262, .012)], r, 'pata', 12)
    cont = lambda q: rr(.47 - 2 * q, .475 - 2 * q, max(.01, .06 - q), 6 if m.fino else 2, 0, -.012); al = lambda px, y, z: z - .022 * max(0, (-y - .12) / .13) ** 2 * min(1, max(0, (z - .434) / .032)) - .006 * max(0, 1 - (px / .2) ** 2) * max(0, 1 - (y / .2) ** 2) * (z > .47)
    m.almohadon(cont, [(.012, .434), (.002, .438), (0, .452), *([(.0004, .4605), (.0024, .462), (.0004, .4635)] if m.fino else []), (.003, .474), (.012, .483), (.03, .4875), (.08, .489)] if m.medio else [(.004, .436), (0, .465), (.03, .488)], 'tela', al)
    P = curva([(0, .212, .555), (0, .222, .64), (0, .246, .76), (0, .276, .875)], 14 if m.fino else 6); m.cascara(P, lambda t: suave(t, [0, .5, 1], [.43, .455, .42]), lambda t: suave(t, [0, .4, 1], [.036, .042, .030]), 'tela', .028, k=24 if m.fino else 12 if m.medio else 8, cuad=3.6, arriba=(0, -1, 0), esquinas=(.045, .05))

# ---------- gerencial: cuero acolchado sobre base de aluminio ----------
@mueble('silla-gerencial', 'Sillón gerencial de cuero', 'Sillas y sofás', dict(cuero='cuero-negro', base='aluminio', metal='aluminio', plastico='plastico-negro', cromo='cromo', goma='goma'), 'jefe dirección ejecutiva capitoneada', dict(y=[.20, .31]), bajo=1, u=dict(asientos=[[0, .475, .02, 0]], respaldo=.215, brazos=.69))
def gerencial(m):
    base(m, .315); piston(m, .138, .345); m.placa(rr(.17, .24, .03, 4 if m.fino else 1, cy=.01), .342, .388, 'plastico', r=.01, n=2)
    if m.fino: palanca(m, .08, -.05, .366, .155, .004)
    # una sola cáscara acolchada, partida en franjas por costuras hundidas
    n = 13; ts = np.unique(np.clip(np.concatenate([[(j + q) / n for q in (0, .07, .26, .5, .74, .93)] for j in range(n)] + [[1]]), 0, 1)) if m.fino else np.linspace(0, 1, 26 if m.medio else 11)
    P = curva_en([(0, -.262, .405), (0, -.232, .450), (0, -.12, .468), (0, .05, .456), (0, .165, .462), (0, .218, .52), (0, .232, .62), (0, .250, .76), (0, .285, .93), (0, .312, 1.05), (0, .322, 1.12)], ts)
    canal = lambda u, t: (.013 * (1 - abs(2 * ((t * n + 1e-6) % 1) - 1) ** 2.4) - .010) * (1 - abs(u) ** 8) if m.fino else 0
    m.cascara(P, lambda t: suave(t, [0, .08, .35, .5, .75, .93, 1], [.44, .485, .505, .50, .485, .45, .40]), lambda t: suave(t, [0, .35, .55, 1], [.052, .066, .058, .044]), 'cuero', lambda t: suave(t, [0, .3, .45, .6, 1], [0, .014, .042, .046, .030]), k=20 if m.fino else 12 if m.medio else 8, cuad=3.8, asoma=canal, esquinas=(.04, .07), ts=ts)
    # lomo de metal que abraza la cáscara y brazos en lazo con almohadilla
    Q = curva([(0, .06, .378), (0, .20, .392), (0, .272, .50), (0, .290, .66), (0, .305, .78)], 12 if m.fino else 6 if m.medio else 4); m.barrido(Q, rr(.10, .014, .005, 2 if m.fino else 1) if m.medio else rr(.1, .014, 0), 'metal', arriba=(0, 0, 1), escala=np.column_stack([np.linspace(1, .8, len(Q)), np.ones(len(Q))]), punta=(0, .004), ang=60)
    with m.espejo():
        C = curva([(.10, .02, .384), (.235, .02, .388), (.288, .005, .44), (.292, -.075, .585), (.288, -.085, .655), (.286, -.03, .674), (.284, .12, .672), (.272, .232, .640)], 26 if m.fino else 12 if m.medio else 7); m.barrido(C, rr(.042, .012, .004, 2 if m.fino else 1) if m.medio else rr(.042, .012, 0), 'metal', arriba=(0, 0, 1), ang=60)
        with m.en(.286, .035, .672): m.almohadon(lambda q: rr(.062 - 2 * q, .235 - 2 * q, max(.004, .024 - q), 4 if m.fino else 1), [(.005, .002), (.0005, .006), (0, .014), (.003, .022), (.010, .0275), (.022, .029)] if m.fino else [(.004, .002), (0, .014), (.012, .028)], 'cuero')

# ---------- apilable, fija y de comedor ----------
def cascara_plastica(m, zona, esp=.005):   # asiento y respaldo de una pieza, inyectado
    P = curva([(0, -.226, .432), (0, -.200, .449), (0, -.10, .452), (0, .06, .440), (0, .155, .446), (0, .196, .482), (0, .214, .56), (0, .236, .68), (0, .262, .80)], 34 if m.fino else 16 if m.medio else 8)
    m.cascara(P, lambda t: suave(t, [0, .1, .4, .52, .8, .95, 1], [.44, .45, .455, .43, .45, .44, .435]), esp, zona, lambda t: suave(t, [0, .2, .45, .55, .8, 1], [-.004, .010, .020, .038, .034, .022]), k=22 if m.fino else 12 if m.medio else 8, cuad=5, esquinas=(.06, .085))
@mueble('silla-apilable', 'Silla apilable', 'Sillas y sofás', dict(asiento='plastico-blanco', pata='metal-negro', goma='goma'), 'plástica comedor capacitación evento', dict(x=[-.1, .1], z=[-.06, .06]), bajo=1, u=dict(asientos=[[0, .445, .02, 0]], respaldo=.2))
def apilable(m):
    cascara_plastica(m, 'asiento')
    with m.espejo():
        for y, y1 in ((-.13, -.215), (.12, .235)): m.tubo(camino([(0, y, .428), (.165, y, .428), (.222, y1, .010)], .045, 5 if m.fino else 2), .0085, 'pata', 10, tapas=False); m.cil(.2225, y1, 0, .014, .0115, 'goma', 12)
        m.tubo([(.14, -.13, .428), (.14, .12, .428)], .007, 'pata', 8, tapas=False)
@mueble('silla-fija', 'Silla tapizada de patas finas', 'Sillas y sofás', dict(tela='tela-gris', pata='metal-negro', goma='goma'), 'moderna reunión comedor visita', dict(x=[-.1, .1], z=[-.06, .06]), bajo=1, u=dict(asientos=[[0, .466, .02, 0]], respaldo=.2))
def fija(m):
    P = curva([(0, -.222, .418), (0, -.198, .446), (0, -.10, .455), (0, .05, .448), (0, .140, .454), (0, .190, .492), (0, .212, .57), (0, .232, .67), (0, .256, .78), (0, .264, .815)], 40 if m.fino else 18 if m.medio else 9)
    m.cascara(P, lambda t: suave(t, [0, .1, .45, .8, 1], [.445, .45, .455, .445, .43]), lambda t: suave(t, [0, .45, .55, 1], [.034, .040, .032, .024]), 'tela', lambda t: suave(t, [0, .3, .5, .8, 1], [0, .012, .046, .050, .030]), k=26 if m.fino else 12 if m.medio else 8, cuad=3.6, asoma=(lambda u, t: -.0035 * math.exp(-((t - .52) / .008) ** 2)) if m.fino else None, esquinas=(.05, .08))
    m.placa(rr(.24, .26, .02, 2 if m.fino else 1), .418, .428, 'pata', r=.002)
    for sx in (-1, 1):
        for sy in (-1, 1): m.barrido([(sx * .085, sy * .085, .420), (sx * .205, sy * .205, .012)], elipse(.020, .020, m.lados(12)), 'pata', escala=[(1.15, 1.15), (.62, .62)], ang=95, tapas=False); m.cil(sx * .205, sy * .205, 0, .013, .0075, 'goma', 10)
@mueble('silla-comedor', 'Silla de madera', 'Sillas y sofás', dict(madera='mel-roble', asiento='tela-lino', goma='goma'), 'comedor cocina casa', dict(x=[-.1, .1], z=[-.06, .06], y=[.5, .7]), bajo=1, u=dict(asientos=[[0, .458, .01, 0]], respaldo=.19))
def comedor(m, w=.44, d=.45, h=.82):
    x, y = w / 2 - .022, d / 2 - .022; k = 5 if m.fino else 3
    with m.espejo():   # patas torneadas; las de atrás suben y son el respaldo
        m.barrido(curva([(x, -y, .003), (x - .002, -y + .004, .22), (x - .006, -y + .010, .44)], k), elipse(.032, .032, m.lados(14), 2.6), 'madera', escala=np.linspace(.7, 1.05, k + 1).reshape(-1, 1), ang=95)
        m.barrido(curva([(x, y + .010, .003), (x - .003, y - .012, .24), (x - .006, y - .016, .46), (x - .008, y + .010, .66), (x - .012, y + .045, h)], 2 * k + 2), elipse(.034, .032, m.lados(14), 2.6), 'madera', escala=np.concatenate([np.linspace(.72, 1.08, k + 1), np.linspace(1.06, .74, k + 2)]).reshape(-1, 1), ang=95, punta=(0, .008)); m.caja(x - .017, -y + .012, .388, x - .001, y - .014, .430, 'madera', r=.003, veta='y')
    m.caja(-x + .01, -y - .002, .388, x - .01, -y + .016, .430, 'madera', r=.003); m.caja(-x + .01, y - .024, .388, x - .01, y - .006, .430, 'madera', r=.003)
    for z, g, yy in ((.765, .080, .030), (.635, .042, .004)): X = np.linspace(-1, 1, 11 if m.fino else 5); m.barrido(np.column_stack([X * (x - .012), y + yy + .024 * (1 - X ** 2) - .004, np.full(len(X), z)]), rr(.014, g, .006, 2 if m.fino else 1) if m.medio else rr(.014, g, 0), 'madera', arriba=(0, 0, 1), ang=60)
    m.almohadon(lambda q: rr(w - .018 - 2 * q, d - .020 - 2 * q, max(.006, .035 - q), 5 if m.fino else 2), [(.006, .431), (0, .436), (0, .446), (.004, .455), (.013, .461), (.035, .464), (.09, .466)] if m.fino else [(.004, .431), (0, .448), (.022, .464)], 'asiento')
@mueble('banqueta', 'Banqueta alta', 'Sillas y sofás', dict(cuero='cuero-negro', pata='cromo', goma='goma'), 'barra desayunador bar taburete giratoria', bajo=1, u=dict(asientos=[[0, .752, 0, 0]], respaldo=.16))
def banqueta(m):
    m.torno([(0, 0), (.205, 0), (.21, .004), (.205, .010), (.12, .019), (.05, .026), (.036, .036), (.029, .060), (.029, .40), (.0265, .402), (.0265, .66), (.05, .69), (.10, .70)], 'pata', 36, ang=32); n = 30 if m.fino else 14 if m.medio else 8; a = np.linspace(-2.0, 2.0, n) - pi / 2
    P = np.vstack([[(0, -.03, .33)], np.column_stack([np.cos(a) * .150, np.sin(a) * .150 - .0, np.full(n, .33)]), [(0, -.03, .33)]]); m.tubo(P[1:-1], .0095, 'pata', 10, punta=.004); [m.tubo([(cos(t) * .028, sen(t) * .028, .33), (cos(t) * .150, sen(t) * .150, .33)], .0065, 'pata', 8, tapas=False) for t in (-pi / 2, -pi / 2 - 1.75, -pi / 2 + 1.75)]
    m.almohadon(lambda q: elipse(.40 - 2 * q, .37 - 2 * q, 52 if m.fino else 20 if m.medio else 10, 2.5), [(.03, .698), (.006, .704), (0, .716), (.0, .732), (.004, .745), (.014, .753), (.03, .757), (.08, .755)] if m.fino else [(.02, .698), (0, .725), (.02, .756)], 'cuero', lambda x, y, z: z - .008 * max(0, 1 - (x * x + y * y) / .014) * (z > .74))
    P = curva([(0, .150, .735), (0, .172, .79), (0, .190, .875), (0, .198, .92)], 12 if m.fino else 6 if m.medio else 4); m.cascara(P, lambda t: suave(t, [0, .5, 1], [.345, .36, .35]), .026, 'cuero', .075, k=22 if m.fino else 12 if m.medio else 8, cuad=3.4, arriba=(0, -1, 0), esquinas=(.03, .06))
@mueble('tandem', 'Tándem de espera de 3 lugares', 'Sillas y sofás', dict(asiento='metal-gris', pata='cromo', goma='goma'), 'sala espera banco aeropuerto consultorio', contra=1, u=dict(asientos=[[-.56, .43, .02, 0], [0, .43, .02, 0], [.56, .43, .02, 0]], respaldo=.2))
def tandem(m):
    m.cano([(-.86, .03, .36), (.86, .03, .36)], .045, .06, 'pata', .006, arriba=(0, 0, 1))
    for x in (-.72, .72): m.barrido(camino([(x, -.27, .018), (x, -.05, .05), (x, .03, .335)], .08, 4 if m.fino else 2), rr(.05, .026, .008, 2 if m.fino else 1), 'pata', arriba=(0, 0, 1), punta=.006); m.barrido(camino([(x, .32, .018), (x, .11, .05), (x, .03, .335)], .08, 4 if m.fino else 2), rr(.05, .026, .008, 2 if m.fino else 1), 'pata', arriba=(0, 0, 1), punta=.006); [m.cil(x, y, 0, .012, .018, 'goma', 12) for y in (-.255, .305)]
    for x in (-.56, 0, .56):
        with m.en(x=x):
            P = curva([(0, -.235, .400), (0, -.205, .428), (0, -.08, .428), (0, .08, .415), (0, .165, .428), (0, .205, .50), (0, .235, .64), (0, .268, .79), (0, .285, .815)], 30 if m.fino else 14 if m.medio else 7); m.cascara(P, lambda t: suave(t, [0, .5, 1], [.50, .505, .49]), .0045, 'asiento', lambda t: suave(t, [0, .5, 1], [.0, .012, .012]), k=18 if m.fino else 10 if m.medio else 8, cuad=8, esquinas=(.02, .03)); m.caja(-.05, -.02, .388, .05, .08, .416, 'pata', r=.003)
    for x in (-.84, -.28, .28, .84): m.barrido(camino([(x, .10, .375), (x, .10, .62), (x, -.17, .62), (x, -.17, .60)], .035, 4 if m.fino else 2), rr(.040, .014, .005, 2 if m.fino else 1) if m.medio else rr(.04, .014, 0), 'pata', arriba=(0, 1, 0), ang=60)
