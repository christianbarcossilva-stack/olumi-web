# Contenedores de 20 y 40 pies (seco y reefer). Apoyados en z = 0, el largo sobre x, las puertas (o el equipo de frío) en +x.
# De cerca la chapa es relieve de verdad; a media distancia es lisa y la onda la dibuja el material (afuera.js), que la apaga sola cuando ya no se distingue.
from banco import *
from acabados import modelo
H, W, FR = 2.59, 2.44, .0025   # alto, ancho y cuánto queda la chapa por detrás de los largueros

def cara(m, q, zona, uv=None): q = np.array(q, float); m.pon(q, np.tile(uni(np.cross(q[1] - q[0], q[2] - q[0])), (4, 1)), np.zeros((4, 2)) if uv is None else uv, [(0, 1, 2, 3)], zona)
def onda(m, a, b, z0, z1, n, prof, zona, f, cresta=.26, sube=.24):   # chapa trapezoidal entre a y b: n ondas; f(t, h, z) la pone en su pared (h: 0 en la cresta, negativo hacia adentro)
    p = (b - a) / n; T, D = [], []
    for i in range(n): t = a + i * p; T += [t, t + p * cresta, t + p * (cresta + sube), t + p * (1 - sube)]; D += [0, 0, -prof, -prof]
    T.append(b); D.append(0)
    for i in range(len(T) - 1): cara(m, [f(T[i], D[i], z0), f(T[i + 1], D[i + 1], z0), f(T[i + 1], D[i + 1], z1), f(T[i], D[i], z1)], zona + ('1' if D[i] == D[i + 1] == 0 else '3' if D[i] == D[i + 1] else '2'))   # cada cara por separado: las aristas quedan vivas
def lisa(m, q, zona, t0, t1, paso): cara(m, q, zona, [(t0 / 10, paso)] * 4)   # la misma pared, lisa: la textura lleva dónde empieza la primera onda y el ancho de cada una (en negativo, si la pared corre a lo ancho)

def cuerpo(m, L, reefer=False):
    X, Y = L / 2, W / 2; n = int(round((L - .34) / .278)); a, b = -X + .17, X - .17; y = Y - FR; c, o = 'carga', 'carga' if reefer else 'cargaO'; nr = int(round((L - .34) / .152)) if reefer else n; paso = (b - a) / nr; k = 1 if reefer else int(round((L - .34) / .42))
    if m.q == 2:   # de lejos: cinco caras
        lisa(m, [(-X, -Y, 0), (X, -Y, 0), (X, -Y, H), (-X, -Y, H)], 'cargaV', -X, X, paso); lisa(m, [(X, Y, 0), (-X, Y, 0), (-X, Y, H), (X, Y, H)], 'cargaV', -X, X, paso)
        cara(m, [(-X, Y, 0), (-X, -Y, 0), (-X, -Y, H), (-X, Y, H)], c); cara(m, [(-X, -Y, H), (X, -Y, H), (X, Y, H), (-X, Y, H)], c); cara(m, [(X, -Y, 0), (X, Y, 0), (X, Y, H), (X, -Y, H)], 'frio' if reefer else o); return
    if m.fino and not reefer:
        onda(m, a, b, .15, H - .06, n, .036, c, lambda t, h, z: V(t, -y - h, z)); onda(m, a, b, .15, H - .06, n, .036, c, lambda t, h, z: V(-t, y + h, z)); onda(m, -Y + .16, Y - .16, .2, H - .1, 8, .045, c, lambda t, h, z: V(-X + .006 - h, -t, z))
    else:
        lisa(m, [(a, -y, .15), (b, -y, .15), (b, -y, H - .06), (a, -y, H - .06)], 'cargaV', a, b, paso); lisa(m, [(b, y, .15), (a, y, .15), (a, y, H - .06), (b, y, H - .06)], 'cargaV', a, b, paso); lisa(m, [(-X + .004, Y - .16, .2), (-X + .004, -Y + .16, .2), (-X + .004, -Y + .16, H - .1), (-X + .004, Y - .16, H - .1)], 'cargaV', -1.06, 1.06, -.265)
    lisa(m, [(-X + .05, -Y + .05, H - .01), (X - .05, -Y + .05, H - .01), (X - .05, Y - .05, H - .01), (-X + .05, Y - .05, H - .01)], c if reefer else 'cargaT', a, b, (b - a) / k)
    # esqueleto: largueros, cabezales, postes y esquineros con sus encastres
    r = .006 if m.fino else 0
    with m.espejo(1):
        m.caja(-X + .175, Y - .06, .02, X - .175, Y, .16, o, r=r); m.caja(-X + .175, Y - .06, H - .066, X - .175, Y, H - .006, o, r=r)
        for x in (-1, 1): m.caja(x * X, Y, .1, x * (X - .178), Y - .178, H - .1, o, r=r)   # tapan la punta de cada chapa: sin rendija
        for x in (-1, 1):
            for z in (0, H - .118):
                m.caja(x * (X + .004), Y + .004, z, x * (X - .174), Y - .158, z + .118, o, r=0)
                if m.fino:   # el agujero del encastre: de costado, de frente y de arriba
                    e, zc, cx, cy, N = elipse(.078, .05, 8), z + .06, x * (X - .085), Y - .078, [tuple(range(8))]; O = np.zeros((8, 2))
                    m._cose(np.array([(cx + u, Y + .0052, zc + v) for u, v in e]), np.tile(V(0, 1, 0), (8, 1)), N, 'hueco'); m._cose(np.array([(x * (X + .0052), cy + u, zc + v) for u, v in e]), np.tile(V(x, 0, 0), (8, 1)), N, 'hueco')
                    if z: m._cose(np.array([(cx + u * 1.4, cy + v * 1.1, H + .0012) for u, v in e]), np.tile(V(0, 0, 1), (8, 1)), N, 'hueco')
    for x in (-1, 1): m.caja(x * X, -Y + .159, .02, x * (X - .06), Y - .159, .2 if x < 0 else .15, o, r=r); m.caja(x * X, -Y + .159, H - .11, x * (X - .06), Y - .159, H - .004, o, r=r)
    cara(m, [(X - .1, -Y + .06, .13), (-X + .1, -Y + .06, .13), (-X + .1, Y - .06, .13), (X - .1, Y - .06, .13)], 'fondo')   # el piso de tablas y sus travesaños, vistos de abajo
    if m.fino:
        for i in range(int(L / .75)): x = a + (i + .5) * (b - a) / int(L / .75); m.caja(x - .025, -Y + .06, .02, x + .025, Y - .06, .13, 'fondoT', r=0, sin='+z -y +y')
    (frio if reefer else puertas)(m, X, Y)
    if m.fino: rotulos(m, X, Y, reefer)

def puertas(m, X, Y):   # dos hojas con chapa estampada, burlete, cuatro barras de cierre con sus levas y manijas, y las bisagras
    z0, z1, x = .15, H - .11, X - .035; m.caja(X - .10, -Y + .15, z0, x - .03, Y - .15, z1, 'junta', r=0); h = z1 - z0
    for s in (-1, 1):
        a, b = (.008, Y - .165) if s > 0 else (-Y + .165, -.008)
        if m.fino:
            p = (h - .06) / 5; [paño(m, x, a + .06, b - .06, z0 + .03 + k * p, z0 + .03 + (k + 1) * p) for k in range(5)]
            for u, v in ((a, a + .06), (b - .06, b)): m.caja(x - .03, u, z0 + .006, x + .001, v, z1 - .006, 'carga', r=.004)
            for u, v in ((z0 + .006, z0 + .03), (z1 - .03, z1 - .006)): m.caja(x - .03, a, u, x + .001, b, v, 'carga', r=0)
            for z in (.32, .82, 1.32, 1.82, 2.28): m.caja(X - .03, s * (Y - .20), z - .06, X + .008, s * (Y - .10), z + .06, 'carga', r=0)   # bisagras
        else: cara(m, [(x, a, z0), (x, b, z0), (x, b, z1), (x, a, z1)], 'carga2')
        for y, dz, f in ((s * .33, .98, 1), (s * .84, 1.10, -1)):   # barras de cierre
            m.cilen((x + .034, y, .06), (x + .034, y, H - .05), .017, 'barra', 6 if m.fino else 4, 0)
            if m.fino:
                for z in (.09, H - .085): m.caja(x + .005, y - .05, z - .035, x + .055, y + .05, z + .035, 'galva', r=0)
                for z in (.52, 1.35, 2.05): m.caja(x, y - .045, z - .025, x + .05, y + .045, z + .025, 'carga', r=0)
                m.caja(x + .035, y, dz, x + .05, y + s * f * .42, dz + .032, 'galva', r=0)
def paño(m, x, a, b, z0, z1, d=.026):   # un paño estampado: plano, escalón hacia adentro, fondo y escalón hacia afuera
    p = z1 - z0; Z = [z0, z0 + p * .16, z0 + p * .30, z0 + p * .86, z1]; D = [0, 0, -d, -d, 0]; [cara(m, [(x + D[i], a, Z[i]), (x + D[i], b, Z[i]), (x + D[i + 1], b, Z[i + 1]), (x + D[i + 1], a, Z[i + 1])], 'carga' + '1232'[i]) for i in range(4)]
def frio(m, X, Y):   # equipo de frío: marco hundido, tapas de arriba, ventilador del condensador, compresor detrás de su reja y tablero
    x = X - .05; a, b = -Y + .15, Y - .15; q = .008 if m.fino else 0; m.caja(x - .02, a, .15, x, b, H - .11, 'equipo', r=0); m.caja(x, a + .02, 1.62, x + .02, -.015, H - .14, 'equipo', r=q); m.caja(x, .015, 1.62, x + .02, b - .02, H - .14, 'equipo', r=q)
    m.caja(x, a + .02, .86, x + .012, b - .02, 1.60, 'negro', r=0); m.caja(x, a + .02, .17, x + .012, b - .02, .84, 'hueco', r=0)
    with m.en(x + .012, -.42, 1.23, ry=pi / 2): m.torno([(.335, 0), (.335, .03), (.30, .034), (.29, .006)], 'equipo', (24, 20)[m.q]); m.torno([(.29, .004), (0, .004)], 'hueco', (20, 18)[m.q])
    if m.fino:   # aspas y reja
        for k in range(5):
            with m.en(x + .018, -.42, 1.23, ry=pi / 2), m.en(rz=k * 2 * pi / 5): m.placa([(.05, -.04), (.27, -.10), (.28, .03), (.06, .05)], 0, .004, 'galva', r=0)
        with m.en(x + .04, -.42, 1.23, ry=pi / 2): [m.barrido([(r * cos(t), r * sen(t), 0) for t in np.arange(16) * pi / 8], rr(.008, .008, 0), 'galva', cerrado=True) for r in (.10, .19, .28)]
    m.caja(x, .14, .98, x + .05, .60, 1.52, 'blanco', r=q * 1.5); m.caja(x + .05, .20, 1.30, x + .054, .46, 1.46, 'brillo', r=0); m.caja(x, .66, 1.0, x + .045, b - .06, 1.5, 'equipo', r=q * 1.5)
    m.cilen((x + .10, -.35, .24), (x + .10, -.35, .58), .115, 'negro', 12, .02); m.cilen((x + .09, .20, .26), (x + .09, .72, .26), .075, 'galva', 10, .01)
    for z in (.30, .45, .60, .75): m.caja(x + .01, a + .06, z, x + .022, b - .06, z + .02, 'galva', r=0)
    for y in (a + .16, b - .16): m.caja(x + .02, y - .05, 1.70, x + .035, y + .05, 1.76, 'galva', r=0)
def rotulos(m, X, Y, reefer):   # código inventado y tabla de pesos: calcos de la lámina; el motor elige cuál le toca a cada contenedor y si van en blanco o en negro
    y = Y + .0012; m.calco([(X - 1.34, -y, 2.31), (X - .30, -y, 2.31)], .114, 'rotulo', (0, 0, 1, .5)); m.calco([(-X + 1.34, y, 2.31), (-X + .30, y, 2.31)], .114, 'rotulo', (0, 0, 1, .5))
    if not reefer: x = X - .0335; m.calco([(x, .12, 2.10), (x, .74, 2.10)], .07, 'rotulo', (0, 0, 1, .5)); m.calco([(x, .14, 1.60), (x, .70, 1.60)], .32, 'rotuloP', (0, 0, 1, 1))

for pies, L in ((40, 12.19), (20, 6.06)):
    modelo(f'cont-{pies}')(lambda m, L=L: cuerpo(m, L)); modelo(f'frio-{pies}')(lambda m, L=L: cuerpo(m, L, True))
