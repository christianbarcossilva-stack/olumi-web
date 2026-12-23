# Pantallas, teclados, teléfonos e impresoras. Las pantallas llevan la zona «pantalla»: el motor les pone una imagen.
from taller import *
from catalogo import mueble, est
T = 'Tecnología'
de_frente = dict(rx=pi / 2)   # lo que se dibuja en el plano x-y queda parado: x a lo ancho, y hacia arriba, z hacia el que mira

def panel(m, w, h, chin=.012, b=.0065, g=.0085, zona='plastico'):   # pantalla fina: marco, vidrio con la imagen y la panza de atrás. Centro del panel en el origen, mirando a -y
    with m.en(**de_frente):
        m.placa(rr(w, h, .006, 3 if m.fino else 1), -g, 0, zona, r=.0012); m.cara(w - 2 * b, h - b - chin, 'pantalla', 0, (chin - b) / 2, .0004)
    if m.medio:
        with m.en(y=g - .0005, rx=-pi / 2): m.almohadon(lambda q: rr(w * .62 - 2 * q, h * .66 - 2 * q, max(.004, .03 - q * .5), 4 if m.fino else 1), [(-.05, -.0015), (-.02, .006), (0, .016), (.004, .023), (.014, .027), (.04, .028)] if m.fino else [(-.05, -.001), (0, .018), (.02, .027)], zona, fondo=False)
def pie(m, h, zona='plastico', w=.24, d=.19):   # pie de monitor: base chata y cuello; h: altura del centro de la pantalla
    m.placa(rr(w, d, .022, 5 if m.fino else 1, 0, .035), 0, .0075, zona, r=.002)
    m.barrido(camino([(0, .085, .006), (0, .078, h * .55), (0, .052, h + .02)], .1, 3 if m.fino else 1), rr(.062, .013, .005, 2 if m.fino else 1) if m.medio else rr(.062, .013, 0), zona, arriba=(0, -1, 0), punta=(0, .003))
    if m.medio:
        with m.en(y=.032, z=h, rx=-pi / 2): m.placa(rr(.105, .105, .012, 3 if m.fino else 1), -.002, .016, zona, r=.003)
def monitor(m, pul):
    w = pul * .0254 * .8716 + .013; h = w * .5625 + .012; zc = h / 2 + .115
    with m.en(z=zc, rx=-.05): panel(m, w, h)
    pie(m, zc)
    if m.fino: [m.tubo(curva([(x, .038, zc - .06), (x * 1.6, .06, zc - .14), (x, .092, .09), (x * .4 + .01, .125, .012), (x + .01, .15, .004)], 14), .0028, 'goma', 6) for x in (-.03, .035)]
PZ = dict(plastico='plastico-negro', pantalla='pantalla')
mueble('monitor-24', 'Monitor de 24"', T, PZ, 'pantalla computadora', dict(x=[-.16, .16], y=[.2, .34]), ap='mesa')(lambda m: monitor(m, 24))
mueble('monitor-27', 'Monitor de 27"', T, PZ, 'pantalla computadora', dict(x=[-.19, .19], y=[.21, .38]), ap='mesa')(lambda m: monitor(m, 27))

@mueble('monitor-doble', 'Dos monitores en brazo', T, {**PZ, 'metal': 'metal-grafito'}, 'pantalla doble soporte articulado', ap='mesa')
def doble(m, z=.375):
    m.placa(rr(.10, .085, .008, 2 if m.fino else 1, 0, .12), 0, .010, 'metal', r=.002); m.cil(0, .12, .010, .40, .0165, 'metal', 18, .003)
    if m.fino: m.caja(-.04, .13, -.055, .04, .165, 0, 'metal', r=.003); m.cil(0, .115, -.05, -.028, .016, 'metal', 14)
    m.cil(0, .12, .325, .385, .026, 'metal', 18, .003)
    for s in (-1, 1):
        A = V(0, .12, .352 + .0 * s); B = V(s * .20, .155, .352); D = V(s * .285, .060, z)
        m.barrido([A, B], rr(.03, .034, .01, 2 if m.fino else 1) if m.medio else rr(.03, .034, 0), 'metal', punta=.008); m.cil(B[0], B[1], .33, .39, .019, 'metal', 16, .003); m.barrido([B + V(0, 0, .012), D + V(0, .008, 0)], rr(.026, .03, .009, 2 if m.fino else 1) if m.medio else rr(.026, .03, 0), 'metal', punta=.008)
        with m.en(D[0], .043, z, rz=-s * .20, rx=-.03):
            panel(m, .539, .315); m.medio and m.tabla(0, .037, 0, .1, .012, .1, 'metal', r=.003)
    if m.fino: [m.tubo(curva([(s * .24, .085, .33), (s * .17, .165, .30), (s * .03, .155, .24), (s * .02, .150, .02)], 12), .003, 'goma', 6) for s in (-1, 1)]

# ---------- teclado y mouse ----------
FILAS = [[1, .5, 1, 1, 1, 1, .25, 1, 1, 1, 1, .25, 1, 1, 1, 1], [1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [2.75], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]   # anchos en teclas; .5 y .25 son huecos
def teclas(m, w, d, z, reg, num=True, alto=.0052, zona='estampa'):   # todas las teclas; la letra viene en la estampa, que cubre el teclado entero
    X0, Y0 = -w / 2, d / 2; tot = 15 + (.25 + 3 + .25 + 4 if num else 0); u = w / tot; v = d / 6.25
    r0 = est(reg, 0)
    if not m.fino: m.cara(w, d, zona, 0, 0, z + alto * .7, r0); return
    P, NN, UV, F = [], [], [], []
    def tecla(x, y, a, b):
        g = .0011; q = .0019; k = len(P); x0, x1, y0, y1 = x + g, x + a - g, y - b + g, y - g
        for (sx, sy, zz, e) in [(a_, b_, z, 0) for a_, b_ in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))] + [(a_, b_, z + alto, 1) for a_, b_ in ((x0 + q, y0 + q), (x1 - q, y0 + q), (x1 - q, y1 - q * .6), (x0 + q, y1 - q * .6))]: P.append((sx, sy, zz)); c = V(sx - (x0 + x1) / 2, sy - (y0 + y1) / 2, 0); NN.append(uni(uni(c) * (.75 if not e else .35) + V(0, 0, .3 if not e else 1))); UV.append(((sx - X0) / w, 1 - (Y0 - sy) / d))
        F.append((k + 4, k + 5, k + 6, k + 7)); [F.append((k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i)) for i in range(4)]
    for r, fila in enumerate(FILAS):
        x = X0; y = Y0 - (r * v + (.25 * v if r else 0))
        for a in fila:
            if a in (.5, .25): x += a * u; continue
            tecla(x, y, a * u, v); x += a * u
        if num:
            x = X0 + 15.25 * u
            for a in ((1, 1, 1), (1, 1, 1), (1, 1, 1), (), (0, 1, 0), (1, 1, 1))[r]: a and tecla(x, y, u, v); x += u
            x = X0 + 18.5 * u
            for j, a in enumerate(((), (1, 1, 1, 1), (1, 1, 1, 2), (1, 1, 1, 0), (1, 1, 1, 2), (2, 0, 1, 0))[r]):
                if a: tecla(x, y, u * (2 if r == 5 and j == 0 else 1), v * (2 if a == 2 and j == 3 else 1))
                x += u
    U = np.array(UV); m.pon(P, NN, np.column_stack([r0[0] + (r0[2] - r0[0]) * U[:, 0], r0[1] + (r0[3] - r0[1]) * U[:, 1]]), F, zona)
@mueble('teclado', 'Teclado', T, dict(plastico='plastico-negro'), 'computadora', ap='mesa')
def teclado(m, w=.436, d=.132):
    with m.en(rx=.045, z=.0085):
        m.placa(rr(w, d, .008, 4 if m.fino else 1), -.0055, .0045, 'plastico', r=.0015); teclas(m, w - .014, d - .014, .0045, 'teclado')
    m.caja(-w / 2 + .01, d / 2 - .026, 0, w / 2 - .01, d / 2 - .012, .008, 'plastico', r=.001); m.caja(-w / 2 + .012, -d / 2 + .01, 0, w / 2 - .012, -d / 2 + .02, .003, 'goma', r=0)
@mueble('mouse', 'Mouse', T, dict(plastico='plastico-negro', goma='goma'), 'ratón computadora', ap='mesa')
def mouse(m):
    n = 44 if m.fino else 16 if m.medio else 8; f = lambda x, y, z: z * (.44 + .56 * math.exp(-((y - .010) / .052) ** 2)) * (1 - .10 * (x / .03) ** 2)
    cont = lambda q: (lambda E: np.column_stack([E[:, 0] * (1 - .10 * np.exp(-(E[:, 1] / .025) ** 2)), E[:, 1]]))(elipse(.063 - 2 * q, .108 - 2 * q, n, 2.5)); m.almohadon(cont, [(.004, .001), (.0005, .006), (0, .014), (.0022, .024), (.007, .0315), (.013, .0352), (.021, .037)] if m.medio else [(0, 0), (.004, .026), (.016, .036)], 'plastico', f)
    if m.fino:
        with m.en(x=-.0038, y=-.027, z=.0200, ry=pi / 2): m.cil(0, 0, 0, .0076, .0098, 'goma', 18, .0015)
        

# ---------- notebook ----------
@mueble('notebook', 'Notebook', T, dict(metal='aluminio', plastico='plastico-negro', pantalla='pantalla'), 'laptop computadora portátil', ap='mesa')
def notebook(m, w=.325, d=.225, abre=1.9):
    m.placa(rr(w, d, .012, 5 if m.fino else 1), .0025, .0135, 'metal', r=.0025, n=2); [m.cil(x * (w / 2 - .03), y * (d / 2 - .025), 0, .003, .006, 'goma', 10, 0) for x in (-1, 1) for y in (-1, 1)] if m.fino else 0
    with m.en(y=.028): m.placa(rr(w - .036, .108, .004, 2 if m.fino else 1), .0132, .0138, 'plastico', r=0) ; teclas(m, w - .04, .104, .0137, 'tecladoNb', num=False, alto=.0012)
    if m.medio: m.placa(rr(.115, .072, .005, 3 if m.fino else 1, 0, -.066), .0133, .0137, 'metal', r=.0002)
    a = abre - pi / 2   # inclinación de la tapa hacia atrás
    with m.en(y=d / 2 - .004, z=.014, rx=-a):
        with m.en(z=d / 2, **de_frente): m.placa(rr(w, d, .010, 5 if m.fino else 1), -.0055, 0, 'metal', r=.0015); m.placa(rr(w - .006, d - .006, .008, 4 if m.fino else 1), 0, .0005, 'plastico', r=0, sin='-z'); m.cara(w - .014, d - .026, 'pantalla', 0, .004, .0008)
    if m.medio:
        with m.en(x=-w * .36, y=d / 2 - .004, z=.0135, ry=pi / 2): m.cil(0, 0, 0, w * .72, .0052, 'plastico', 12, .0005)

# ---------- teléfono IP ----------
@mueble('telefono-ip', 'Teléfono IP', T, dict(plastico='plastico-negro', tubo='plastico-negro', botones='plastico-gris'), 'interno central escritorio', ap='mesa')
def telefono(m, w=.205, d=.19):
    with m.en(rz=pi / 2, rx=pi / 2): m.placa(redondear([(-.095, .004), (.092, .004), (.092, .020), (.080, .026), (-.075, .088), (-.095, .084)], [.003, .003, .006, .02, .012, .012], 3 if m.fino else 1) * V(-1, 1), -w / 2, w / 2, 'plastico', r=.004, n=2)
    inc = math.atan2(.062, .155)
    with m.en(0, -.080, .0262, rx=inc):   # sobre el plano: y sube por la cuña
        with m.en(.045, 0, 0):
            m.placa(rr(.098, .058, .005, 3 if m.fino else 1, 0, .128), -.004, .0055, 'plastico', r=.0015); m.cara(.082, .044, 'visor', 0, .128, .0058, est('telefono'))
            if m.fino:
                for i in range(3):
                    for j in range(4): m.placa(rr(.0165, .0095, .0022, 2, -.030 + i * .0205, .014 + j * .0142), .0, .0034, 'botones', r=.0008)
                for j in range(4): m.placa(rr(.011, .0075, .002, 2, .0415, .015 + j * .0142), 0, .003, 'botones', r=.0008)
                for i in range(4): m.placa(rr(.017, .0065, .002, 2, -.031 + i * .0207, .088), 0, .003, 'botones', r=.0008)
                m.cara(.004, .0025, 'led', .0415, .078, .0008)
        # tubo: a la izquierda, curvo, con sus dos cabezales
        q = lambda t: .0165 + .013 * math.sin(pi * t); n = 9 if m.fino else 5; X = np.linspace(0, 1, n); C = np.array([(-.066, .004 + t * .150, q(t) + .004) for t in X]); m.barrido(C, rr(.036, .017, .007, 3 if m.fino else 1) if m.medio else rr(.036, .017, 0), 'tubo', escala=np.column_stack([1 + .28 * abs(2 * X - 1) ** 6, 1 + .55 * abs(2 * X - 1) ** 6]), punta=.005)
        if m.medio: [m.cil(-.066, y, .0, .018, .021, 'tubo', 18 if m.fino else 10, .004) for y in (.018, .140)]
    if m.fino:   # cable enrulado: un caño grueso con anillos, apoyado al costado
        A = curva([(-.066, -.090, .024), (-.078, -.106, .010), (-.108, -.092, .0052), (-.126, -.040, .0050), (-.128, .02, .0050), (-.108, .050, .009), (-.099, .056, .018)], 76); m.barrido(A, elipse(.0092, .0092, 6), 'goma', escala=[1 if i % 2 else .66 for i in range(len(A))], ang=95)

# ---------- impresoras ----------
@mueble('impresora', 'Impresora de escritorio', T, dict(plastico='plastico-blanco', oscuro='plastico-negro', papel='papel'), 'láser imprimir oficina', ap='mesa')
def impresora(m, w=.40, d=.37, h=.245):
    m.caja(-w / 2, -d / 2 + .03, .008, w / 2, d / 2, h - .03, 'plastico', r=.014, n=3); m.caja(-w / 2, -d / 2, .012, w / 2, -d / 2 + .06, .085, 'oscuro', r=.010, n=2); m.caja(-w / 2 + .006, -d / 2 + .05, h - .06, w / 2 - .006, d / 2 - .01, h, 'plastico', r=.016, n=3); m.caja(-.115, -d / 2 + .07, h - .002, .115, d / 2 - .09, h + .0012, 'oscuro', r=.0005)
    with m.en(0, .02, h + .001, rx=.10): m.placa(rr(.21, .22, .004, 2 if m.fino else 1), 0, .004, 'papel', r=0)
    if m.medio: m.caja(-w / 2 + .03, -d / 2 - .0012, .025, w / 2 - .03, -d / 2 + .002, .030, 'plastico', r=0); m.caja(w / 2 - .115, -d / 2 + .031, h - .056, w / 2 - .02, -d / 2 + .052, h - .012, 'oscuro', r=.004)
    with m.en(w / 2 - .0675, -d / 2 + .0305, h - .034, rx=pi / 2): m.cara(.055, .030, 'visor', uv=est('impresora'))
@mueble('multifuncion', 'Multifunción de piso', T, dict(plastico='plastico-blanco', oscuro='plastico-grafito', papel='papel', goma='goma'), 'fotocopiadora escáner impresora grande oficina', contra=1)
def multifuncion(m, w=.62, d=.66, h=1.12):
    m.caja(-w / 2, -d / 2 + .02, .05, w / 2, d / 2, .60, 'plastico', r=.010, n=2); m.caja(-w / 2 + .03, -d / 2 + .05, 0, w / 2 - .03, d / 2 - .04, .05, 'oscuro', r=0); [m.cil(x, y, 0, .05, .024, 'goma', 14) for x in (-.26, .26) for y in (-.26, .27)]
    for i in range(3): z = .062 + i * .175; m.caja(-w / 2 + .012, -d / 2, z, w / 2 - .012, -d / 2 + .03, z + .168, 'plastico', r=.006, n=2); m.caja(-.11, -d / 2 - .001, z + .118, .11, -d / 2 + .010, z + .142, 'oscuro', r=.005)
    m.caja(-w / 2, -d / 2 + .02, .60, -w / 2 + .11, d / 2, .93, 'plastico', r=.010, n=2); m.caja(-w / 2 + .10, d / 2 - .22, .60, w / 2, d / 2, .93, 'plastico', r=.010, n=2); m.caja(-w / 2 + .10, -d / 2 + .04, .60, w / 2 - .01, d / 2 - .21, .655, 'oscuro', r=.008); m.caja(-w / 2, -d / 2 + .02, .88, w / 2, d / 2, .955, 'plastico', r=.012, n=2)
    with m.en(-.02, -.05, .656, rx=.05): m.placa(rr(.30, .215, .004, 1), 0, .006, 'papel', r=0)
    m.caja(-w / 2 + .01, -d / 2 + .04, .957, w / 2 - .07, d / 2 - .01, 1.00, 'plastico', r=.012, n=2); m.caja(-w / 2 + .03, -d / 2 + .10, .998, .02, d / 2 - .05, h - .02, 'plastico', r=.02, n=3)
    with m.en(-w / 2 + .19, .05, h - .012, ry=-.30): m.caja(-.02, -.15, 0, .25, .15, .010, 'oscuro', r=.004)
    with m.en(w / 2 - .12, -d / 2 + .02, .985, rx=.62): m.placa(rr(.23, .155, .010, 3 if m.fino else 1, 0, 0), -.012, .010, 'oscuro', r=.004); m.cara(.19, .125, 'visor', z=.0104, uv=est('impresora'))
@mueble('pc', 'Computadora de torre', T, dict(plastico='plastico-negro', metal='metal-grafito', led='luz-led', goma='goma'), 'gabinete cpu', bajo=1)
def pc(m, w=.18, d=.40, h=.37):
    m.caja(-w / 2, -d / 2 + .02, .012, w / 2, d / 2, h, 'metal', r=.004, veta='z'); m.caja(-w / 2, -d / 2, .012, w / 2, -d / 2 + .03, h, 'plastico', r=.008, n=2); [m.cil(x, y, 0, .013, .013, 'goma', 12) for x in (-.06, .06) for y in (-.14, .15)]
    if m.medio: [m.caja(-w / 2 + .02, -d / 2 - .0008, .05 + k * .014, w / 2 - .02, -d / 2 + .002, .055 + k * .014, 'metal', r=0) for k in range(11 if m.fino else 3)]
    if m.fino:
        with m.en(.045, -d / 2 - .0004, h - .045, rx=pi / 2): m.torno([(.011, 0), (.011, .0016), (.009, .002), (0, .002)], 'metal', 20); m.cara(.004, .004, 'led', 0, 0, .0024); [m.placa(rr(.013, .006, .0015, 1, -.035 - k * .020, 0), 0, .0008, 'goma', r=0) for k in range(3)]
@mueble('auricular', 'Auricular con micrófono', T, dict(plastico='plastico-negro', cuero='cuero-negro', goma='goma'), 'vincha call center llamada', ap='mesa')
def auricular(m):
    with m.en(z=.0345, rx=.05):   # apoyado en la mesa
        a = np.linspace(-.25, pi + .25, 22 if m.fino else 9); m.barrido(np.column_stack([np.cos(a) * .078, np.sin(a) * .085 + .04, 0 * a]), rr(.022, .006, .0025, 2 if m.fino else 1), 'plastico', arriba=(0, 0, 1), ang=60)
        for s in (-1, 1):
            with m.en(s * .080, .010, 0, ry=s * pi / 2): m.torno([(0, -.024), (.028, -.024), (.034, -.018), (.034, -.006)], 'cuero', 24, ang=50) if s else 0; m.torno([(.034, -.006), (.033, .002), (.022, .008), (0, .009)], 'plastico', 24, ang=50)
        m.fino and m.tubo(curva([(-.088, 0, 0), (-.092, -.045, .010), (-.060, -.085, .024), (-.020, -.098, .030)], 10), .0024, 'goma', 6, punta=.003)
# ---------- televisores y proyección ----------
def televisor(m, w, h): 
    with m.en(rx=pi / 2): m.placa(rr(w, h, .008, 3 if m.fino else 1), -.022, 0, 'plastico', r=.0015); m.cara(w - .014, h - .020, 'pantalla', 0, .003, .0004)
    m.caja(-w * .36, .021, -h * .42, w * .36, .052, h * .18, 'plastico', r=.010)
TV = dict(plastico='plastico-negro', pantalla='pantalla-presentacion', metal='metal-grafito', goma='goma')
@mueble('tv-pared', 'Televisor de pared', T, TV, 'pantalla sala reunión smart 55', dict(x=[-.3, .3], y=[.2, .5]), apoyo='pared', contra=1)
def tv_pared(m, w=1.232, h=.708):
    with m.en(0, -.040, h / 2): televisor(m, w, h)
    m.caja(-.20, .010, h / 2 - .22, .20, .046, h / 2 + .10, 'metal', r=.002)
@mueble('tv-apoyo', 'Televisor con patas', T, TV, 'pantalla smart living mueble 60', dict(x=[-.3, .3], y=[.3, .6]), ap='mesa', contra=1)
def tv_apoyo(m, w=1.36, h=.78):
    with m.en(0, 0, h / 2 + .075): televisor(m, w, h)
    for s in (-1, 1): m.barrido(camino([(s * w * .33, .012, .10), (s * w * .33, .012, .03), (s * w * .33 + s * .02, -.115, .004)], .02, 2), rr(.030, .008, .002, 1), 'metal', arriba=(0, -1, 0)); m.barrido(camino([(s * w * .33, .012, .10), (s * w * .33, .012, .03), (s * w * .33 + s * .02, .115, .004)], .02, 2), rr(.030, .008, .002, 1), 'metal', arriba=(0, -1, 0))
@mueble('tv-pie', 'Pantalla con pie rodante', T, TV, 'televisor carro ruedas sala reunión móvil', dict(x=[-.3, .3]))
def tv_pie(m, w=1.45, h=.83):
    z = 1.36
    with m.en(0, -.075, z): televisor(m, w, h)
    m.caja(-.22, -.024, z - .20, .22, -.010, z + .16, 'metal', r=.002); [m.cano([(s * .16, .012, .10), (s * .16, .012, z + .12)], .045, .032, 'metal', .005, arriba=(0, 1, 0)) for s in (-1, 1)]; m.caja(-.30, -.16, .86, .30, .12, .878, 'metal', r=.004); m.caja(-.18, -.002, .10, .18, .026, .16, 'metal', r=.003)
    for s in (-1, 1):
        m.barrido([(s * .40, -.34, .085), (s * .40, .34, .085)], rr(.05, .035, .010, 2 if m.fino else 1), 'metal', punta=.008); m.cano([(-.40, .0, .092), (.40, .0, .092)], .05, .035, 'metal', .008) if s > 0 else 0
        for y in (-.30, .30):
            with m.en(s * .40, y, 0): m.caja(-.012, -.012, .055, .012, .022, .070, 'plastico', r=.003); [m.cilen((q * .013 - .005, .008, .031), (q * .013 + .005, .008, .031), .031, 'goma', 16, .002) for q in (-1, 1)]
    m.medio and m.tubo(curva([(.05, -.02, z - .3), (.10, .02, .7), (.12, .03, .2), (.2, .2, .012), (.35, .45, .006)], 12), .004, 'goma', 6)
@mueble('proyector', 'Proyector de techo', T, dict(plastico='plastico-blanco', metal='metal-blanco', vidrio='vidrio-gris', oscuro='plastico-negro', led='luz-led'), 'cañón sala capacitación', apoyo='techo', ap='techo')
def proyector(m, w=.33, d=.27, h=.11, cae=.32):   # el origen queda abajo: se cuelga con su soporte hasta el techo
    m.placa(rr(w, d, .035, 5 if m.fino else 1), 0, h, 'plastico', r=.012, n=3)
    with m.en(.075, -d / 2 + .002, h * .52, rx=pi / 2): m.torno([(.040, 0), (.040, .012), (.034, .014), (.031, .006)], 'oscuro', 28); m.torno([(.031, .006), (.02, .011), (0, .013)], 'vidrio', 22)
    if m.fino: [m.caja(-w / 2 + .03 + k * .014, -d / 2 - .0008, .03, -w / 2 + .037 + k * .014, -d / 2 + .003, h - .03, 'oscuro', r=0) for k in range(8)]; m.cara(.006, .003, 'led', -.02, 0, h + .0004)
    [m.caja(-.09, y - .010, h, .09, y + .010, h + .010, 'metal', r=.002) for y in (-.06, .06)]; m.cil(0, 0, h + .004, h + cae, .018, 'metal', 16, 0); m.torno([(.018, h + cae - .02), (.06, h + cae - .006), (.06, h + cae)], 'metal', 26); [m.caja(-.012, -.06, h + .008, .012, .06, h + .016, 'metal', r=.002)]
@mueble('pantalla-proyeccion', 'Pantalla de proyección', T, dict(plastico='metal-blanco', tela='papel', marco='plastico-negro'), 'telón enrollable capacitación sala', dict(x=[-.8, .8], y=[.3, 1.2]), apoyo='pared')
def telon(m, w=2.1, h=1.55):   # caja arriba, tela con borde negro y pesa abajo
    m.caja(-w / 2, -.05, h - .09, w / 2, .05, h, 'plastico', r=.012, n=2); m.caja(-w / 2 + .05, -.006, .03, w / 2 - .05, -.003, h - .08, 'marco', r=0); m.caja(-w / 2 + .085, -.0068, .065, w / 2 - .085, -.0055, h - .20, 'tela', r=0); m.cilen((-w / 2 + .045, -.0045, .02), (w / 2 - .045, -.0045, .02), .012, 'plastico', 14)
def pizarra_(m, w, h, y=0):
    m.caja(-w / 2 + .008, y - .012, .008, w / 2 - .008, y + .006, h - .008, 'blanco', r=0); e = .020
    for (x0, z0, x1, z1) in ((-w / 2, 0, w / 2, e), (-w / 2, h - e, w / 2, h), (-w / 2, e, -w / 2 + e, h - e), (w / 2 - e, e, w / 2, h - e)): m.caja(x0, y - .018, z0, x1, y + .008, z1, 'metal', r=.003)
    m.caja(-.28, y - .075, -.004, .28, y - .012, .006, 'metal', r=.002); m.caja(-.28, y - .076, .004, .28, y - .070, .018, 'metal', r=.001)
    if m.medio:
        for k, z in enumerate(('negro', 'azul', 'rojo')): m.cilen((-.20 + k * .15, y - .045, .0135), (-.08 + k * .15, y - .045, .0135), .0072, z, 12)
        m.caja(.205, y - .065, .006, .265, y - .022, .034, 'azul', r=.004)
        with m.en(0, y - .0126, 0, rx=pi / 2):   # algo escrito: un esquema simple
            f = lambda *P: m.tubo([(a * w, b * h, 0) for a, b in P], .0022, 'azul', 4, tapas=False) if m.fino else None; q = lambda a, b, c, e_: [f((a, b), (c, b)), f((c, b), (c, e_)), f((c, e_), (a, e_)), f((a, e_), (a, b))]; q(-.38, .58, -.22, .76); q(-.08, .58, .10, .76); q(-.08, .26, .10, .44); f((-.22, .67), (-.08, .67)); f((.01, .58), (.01, .44)); f((.20, .74), (.40, .74)); f((.20, .66), (.36, .66)); f((.20, .58), (.38, .58))
PIZ = dict(blanco='laminado:#f4f5f4', metal='aluminio', negro='plastico-negro', azul='plastico-azul', rojo='plastico-rojo', goma='goma', pata='metal-blanco')
mueble('pizarra', 'Pizarra blanca', T, PIZ, 'pared marcador sala reunión', dict(x=[-.6, .6], y=[.2, .9]), apoyo='pared', contra=1)(lambda m: pizarra_(m, 1.8, 1.2, .010))
@mueble('pizarra-rodante', 'Pizarra con ruedas', T, PIZ, 'móvil marcador capacitación')
def rodante(m, w=1.5, h=1.0):
    with m.en(z=.85): pizarra_(m, w, h)
    for s in (-1, 1): x = s * (w / 2 + .022); m.cano([(x, 0, .08), (x, 0, 1.88)], .03, .03, 'pata', .004, arriba=(0, 1, 0)); m.cano([(x, -.28, .085), (x, .28, .085)], .03, .03, 'pata', .004); [(m.caja(x - .012, y - .012, .052, x + .012, y + .012, .072, 'goma', r=.002), m.cilen((x - .010, y, .028), (x + .010, y, .028), .028, 'goma', 16, .002)) for y in (-.26, .26)]
    m.cano([(-w / 2, 0, .35), (w / 2, 0, .35)], .03, .03, 'pata', .004, tapas=False)
@mueble('parlante-conferencia', 'Parlante de conferencia', T, dict(plastico='plastico-negro', led='luz-led', tela='tela-grafito'), 'araña audio reunión micrófono', ap='mesa')
def arana(m): m.torno([(0, 0), (.062, 0), (.070, .004), (.072, .016), (.066, .024)], 'plastico', 34); m.torno([(.066, .024), (.050, .029), (.024, .031)], 'tela', 34); m.torno([(.024, .031), (.022, .0325), (0, .0325)], 'plastico', 24); m.torno([(.0245, .0312), (.0265, .0309)], 'led', 24) if m.fino else 0
@mueble('barra-video', 'Cámara de sala', T, dict(plastico='plastico-negro', tela='tela-grafito', vidrio='vidrio-gris', led='luz-led'), 'barra videoconferencia webcam', apoyo='pared')
def barra_video(m, w=.62, d=.09, h=.085):
    m.caja(-w / 2, -d / 2 + .004, 0, w / 2, d / 2, h, 'tela', r=.022, n=4); m.caja(-.07, -d / 2, .010, .07, -d / 2 + .02, h - .010, 'plastico', r=.008, n=2)
    with m.en(0, -d / 2, h / 2, rx=pi / 2): m.torno([(.026, 0), (.026, .006), (.021, .008), (.019, .003)], 'plastico', 26); m.torno([(.019, .003), (.010, .0065), (0, .0075)], 'vidrio', 20); m.fino and m.cara(.004, .004, 'led', .046, 0, .0006)

@mueble('monitor-brazo', 'Monitor en brazo', T, {**PZ, 'metal': 'metal-grafito', 'goma': 'goma'}, 'pantalla soporte articulado escritorio', ap='mesa')
def en_brazo(m, z=.40):   # agarrado al borde de atrás de la mesa: columna corta, dos tramos y la pantalla flotando
    w = 27 * .0254 * .8716 + .013; h = w * .5625 + .012
    with m.en(0, -.02, z, rx=-.04): panel(m, w, h)
    m.placa(rr(.085, .075, .008, 2 if m.fino else 1, .12, .20), 0, .010, 'metal', r=.002); m.cil(.12, .20, .010, .20, .017, 'metal', 20, .003); m.cil(.12, .20, .185, .235, .026, 'metal', 22, .004)
    m.barrido([(.12, .20, .212), (-.10, .155, .222)], rr(.048, .026, .010, 3 if m.fino else 1), 'metal', arriba=(0, 0, 1), punta=.008); m.cil(-.10, .155, .200, .262, .024, 'metal', 22, .004); m.barrido([(-.10, .155, .248), (-.012, .055, z - .005)], rr(.052, .030, .012, 3 if m.fino else 1), 'metal', arriba=(0, 0, 1), punta=.008)
    m.cilen((-.03, .05, z), (.03, .05, z), .017, 'metal', 16)
    if m.medio:
        with m.en(y=.024, z=z, rx=-pi / 2): m.placa(rr(.105, .105, .012, 3 if m.fino else 1), -.002, .020, 'metal', r=.003)
    if m.fino: m.tubo(curva([(.03, .03, z - .06), (.02, .08, z - .12), (-.06, .15, .19), (.05, .19, .19), (.11, .225, .09), (.10, .235, .006)], 18), .003, 'goma', 6)
@mueble('parlante-torre', 'Parlante de pie', T, dict(cuerpo='roble', tela='tela-negra', metal='metal-negro', goma='goma'), 'música audio living', dict(y=[.3, .8]))
def torre(m, w=.21, d=.26, h=.98): m.caja(-w / 2, -d / 2 + .012, .02, w / 2, d / 2, h, 'cuerpo', r=.004, n=2, veta='z'); m.caja(-w / 2 + .006, -d / 2, .026, w / 2 - .006, -d / 2 + .012, h - .006, 'tela', r=.004); m.caja(-w / 2 - .02, -d / 2 - .01, .008, w / 2 + .02, d / 2 + .02, .020, 'metal', r=.004); [m.cil(x, y, 0, .008, .013, 'goma', 12, 0) for x in (-w / 2, w / 2) for y in (-d / 2 + .02, d / 2 - .01)]
