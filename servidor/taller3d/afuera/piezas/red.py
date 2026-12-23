# Equipos de red: switches, router, equipos del proveedor, UPS y grabador. Diseño propio y genérico, sin marca ni copia de un modelo puntual.
# Un switch se arma de partes, que piezas.js junta en una sola malla: su caja con un hueco largo adelante, una boca por cada toma del dato, las jaulas de fibra y chapa lisa en lo que sobra.
# Detalle: 0 con las bocas huecas, sus contactos, tornillos y ranuras · 1 la caja y sus bocas pintadas · 2 la caja y una raya con el color del estado, que también se ve desde arriba.
from banco import *; from acabados import modelo, ACAB; from mathutils.geometry import tessellate_polygon; from mathutils import Vector; import exportar
ACAB.update(dict(gomaN=('#17181a', .88, 0, 0, ''), chapaN=('#2b3036', .62, .15, 0, ''), chapaO=('#16181b', .62, .2, 0, ''), chapaG=('#a6adb2', .45, .3, 0, ''), blinda=('#b3b9bd', .3, .75, 0, ''), rj=('#0f1113', .6, 0, 0, ''), oro=('#d2a24a', .3, .9, 0, ''), rjAzul=('#2b63ba', .45, 0, .2, ''), rjAma=('#e0b01f', .45, 0, .2, ''),
    verdeSC=('#2f9a56', .45, 0, .2, ''), serig=('#cfd4d7', .6, 0, 0, ''), lcd=('#0f2f42', .1, 0, 1, ''), telaG=('#c9cdcf', .9, 0, 0, ''), policarb=('#59656c', .06, 0, 0, 'v', .2))); exportar.PASAN.add('policarb')
E = dict(equipo=True); PASO, FILA, HONDO = .014, .013, .0105   # una boca: cada cuánto va, el alto de su fila y cuánto se hunde

# ---------- chapas planas que miran al frente, con agujeros ----------
def R(x0, z0, x1, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def plana(P, y, huecos=()):   # un contorno (x, alto) y sus agujeros, en triángulos
    Q = [list(map(tuple, P)), *[list(map(tuple, h)) for h in huecos]]; L = [p for q in Q for p in q]; out = []
    if len(Q) == 1 and len(L) == 4: return [(x, y, z) for x, z in L], [(0, 1, 2, 3)]
    for t in tessellate_polygon([[Vector((x, z, 0)) for x, z in q] for q in Q]): a, b, c = (L[i] for i in t); out.append(tuple(t) if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 else tuple(t[::-1]))
    return [(x, y, z) for x, z in L], out
def cuad(m, x0, z0, x1, z1, y, zona): m.malla([(x, y, z) for x, z in R(x0, z0, x1, z1)], [(0, 1, 2, 3)], zona)
def pozo(m, h, y, hondo, zh, zf='hueco'):   # las paredes de un agujero y su fondo
    n = len(h); m.malla([(x, y, z) for x, z in h] + [(x, y + hondo, z) for x, z in h], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], zh, ang=30)
    if zf: v, f = plana(h, y + hondo); m.malla(v, f, zf)
def frente(m, P, y, zona, huecos=(), hondo=.006, zh=None, zf='hueco'):
    v, f = plana(P, y, huecos); m.malla(v, f, zona); [pozo(m, h, y, hondo, zh or zona, zf) for h in huecos]
def tornillo(m, x, z, y, r=.0028, zona='aro'):   # cabeza redonda con su cruz
    if not m.fino: return
    with m.en(x, y, z, rx=pi / 2): m.torno([(r, 0), (r, .0008), (r * .8, .0013), (0, .0013)], zona, 9, ang=50)
    a, b = r * .62, r * .17; cuad(m, x - a, z - b, x + a, z + b, y - .00145, 'junta'); cuad(m, x - b, z - a, x + b, z + a, y - .00145, 'junta')
def ranuras(m, x0, x1, z0, z1, n, y, zona='junta', f=.45):   # n ranuras verticales, pintadas
    p = (x1 - x0) / n; [cuad(m, x0 + p * (i + .5 - f / 2), z0, x0 + p * (i + .5 + f / 2), z1, y, zona) for i in range(n)]
ARRIBA = dict(rx=-pi / 2); DER = dict(rz=pi / 2); IZQ = dict(rz=-pi / 2); ATRAS = dict(rz=pi)   # para poner chapas planas en las otras caras

# ---------- las bocas ----------
def boca(m, s=1, luz=(1, 1), marco='blinda', num=True):   # RJ45: hueca, con sus ocho contactos y sus dos leds. s: 1, la traba arriba; -1, abajo
    w, a, b, c, t = .0059, -.0044, .0017, .0042, .0031; g = lambda P: [(x, z * s) for x, z in P][::s]; A, H = PASO / 2, FILA / 2
    T = g([(-w, a), (w, a), (w, b), (t, b), (t, c), (-t, c), (-t, b), (-w, b)])
    if m.q == 2: cuad(m, -w, -.0045, w, .0035, .003, 'hueco'); return
    if m.q == 1:
        z = sorted((a * s, b * s)); cuad(m, -A, -H, A, H, -.0008, marco); cuad(m, -w, z[0], w, z[1], -.0016, 'hueco')
        if any(luz): z = sorted((.0024 * s, .0056 * s)); cuad(m, -.0058, z[0], .0058, z[1], -.0016, 'estado')
        return
    frente(m, R(-A, -H, A, H), 0, marco, [T], HONDO, 'rj'); z = (a + .0003) * s
    for i in range(8): x = (i - 3.5) * .00102; v = [(x - .0002, .0014, z), (x + .0002, .0014, z), (x + .0002, .0088, z + .0011 * s), (x - .0002, .0088, z + .0011 * s)]; m.malla(v[::s], [(0, 1, 2, 3)], 'oro')
    for k, on in zip((-1, 1), luz): z = sorted((.0023 * s, .0040 * s)); cuad(m, k * .0046 - .0012, z[0], k * .0046 + .0012, z[1], -.0002, 'estado' if on else 'rj')
    if num: z = sorted((.0076 * s, .0084 * s)); cuad(m, -.0012, z[0], .0012, z[1], -.0002, 'serig')
def jaula(m):   # la jaula de un módulo de fibra (SFP), con su traba y su led
    w, a, b = .0069, -.0046, .0040; A, H = .0076, FILA / 2
    if m.q == 2: cuad(m, -w, a, w, b, .003, 'hueco'); return
    if m.q == 1: cuad(m, -A, -H, A, H, -.0008, 'blinda'); cuad(m, -w, a, w, b, -.0016, 'hueco'); return
    frente(m, R(-A, -H, A, H), 0, 'blinda', [R(-w, a, w, b)], .013, 'chapaG'); cuad(m, -.0018, a - .0013, .0018, a - .0004, -.0002, 'rj'); cuad(m, -.0012, b + .0007, .0012, b + .0017, -.0002, 'estado')
for k, (s, luz) in enumerate(((1, (1, 1)), (-1, (1, 1)), (1, (1, 0)), (-1, (0, 1)), (1, (0, 0)), (-1, (0, 0)))): modelo(f'rj-{k + 1}', apoyo='nada', alcance=.03, **E)(lambda m, s=s, luz=luz: boca(m, s, luz))
modelo('rj-sfp', apoyo='nada', alcance=.03, **E)(jaula)
@modelo('rj-liso', apoyo='nada', alcance=.03, **E)
def liso(m): cuad(m, -PASO / 2, -FILA / 2, PASO / 2, FILA / 2, 0 if m.fino else .003, 'chapaN')

# ---------- las cajas ----------
def raya(m, x0, x1, y, z, a=.045, b=.024):   # de lejos, el estado: una raya en el canto de adelante, que se ve de frente y desde arriba. A media distancia, un filo
    if m.q: a, b = (a, b) if m.q == 2 else (.006, .005); m.caja(x0, y - .0015, z - b, x1, y + a, z + .0015, 'estado', r=0)
def puntos(m, x, z, n, y, paso=.0062, on=(1, 1, 0, 0)):   # los leds del equipo, con una marquita al lado
    if m.fino: [(cuad(m, x - .0011, z - i * paso - .0011, x + .0011, z - i * paso + .0011, y - .0002, 'estado' if on[i % len(on)] else 'rj'), cuad(m, x + .0030, z - i * paso - .0004, x + .0085, z - i * paso + .0004, y - .0002, 'serig')) for i in range(n)]
def hembraC14(m, x, z, y):   # la entrada de corriente, atrás
    P = redondear([(x - .0135, z - .010), (x + .0135, z - .010), (x + .0135, z + .005), (x + .009, z + .010), (x - .009, z + .010), (x - .0135, z + .005)], .001, 1); v = R(x - .025, z - .0135, x + .025, z + .0135); frente(m, v, y - .0012, 'rj', [P], .012, 'rj'); [m.caja(x + dx - .001, y + .003, z - .002 + dz, x + dx + .001, y + .011, z + .003 + dz, 'aro', r=0) for dx, dz in ((-.007, 0), (.007, 0), (0, .002))]
def turbina(m, x, z, y, r):   # un ventilador, atrás o al costado: el hueco redondo y su reja de alambre
    n = 16; v, f = plana(elipse(2 * r, 2 * r, n, 2, x, z), y - .0003); m.malla(v, f, 'junta'); A = np.arange(n) * 2 * pi / n
    for k in (.97, .64, .31): m.malla([(x + q * cos(a), y - .0010, z + q * sen(a)) for q in (r * k - .0010, r * k + .0010) for a in A], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], 'acero')
    for a in (pi / 4, 3 * pi / 4): d, e = V(cos(a), sen(a)) * r, V(-sen(a), cos(a)) * .0010; m.malla([(x + p[0], y - .0012, z + p[1]) for p in (-d - e, d - e, d + e, -d + e)], [(0, 1, 2, 3)], 'acero')

def caja1u(m, D, zona='chapaN'):   # caja de 1U sin orejas: el frente queda en y = -.16 y lleva un hueco de .386 para las bocas
    W, H, y0 = .22, .0218, -.16; y1 = y0 + D; X0, X1, h = -.172, .214, FILA
    if not m.fino: m.caja(-W, y0, -H, W, y1, H, zona, r=0); raya(m, -W * .8, W * .8, y0, H); m.q == 1 and cuad(m, -.213, .006, -.206, .013, y0 - .001, 'estado'); return
    m.caja(-W, y0, -H, W, y1, H, zona, r=.001, sin='-y'); con = R(-.206, -.0118, -.206 + PASO, -.0118 + FILA); usb = R(-.187, -.0112, -.1815, .0022)
    frente(m, R(-W + .001, -H + .001, W - .001, H - .001), y0, zona, [R(X0, -h, X1, h)], .0145, zona); m.caja(-.206, y0 - .0006, -.0118, -.206 + PASO, y0, -.0118 + FILA, 'rjAzul', r=0, sin='+y')
    with m.en(-.206 + PASO / 2, y0 - .0007, -.0118 + FILA / 2): boca(m, 1, (0, 0), 'rjAzul', num=False)
    cuad(m, *usb[0], *usb[2], y0 - .0003, 'blinda'); cuad(m, usb[0][0] + .0009, usb[0][1] + .0009, usb[2][0] - .0009, usb[2][1] - .0009, y0 - .0005, 'rj'); cuad(m, usb[0][0] + .0014, usb[0][1] + .0014, usb[0][0] + .0024, usb[2][1] - .0014, y0 - .0007, 'serig')
    puntos(m, -.214, .0165, 1, y0); [cuad(m, -.2065 + i * .0075 - .0011, .0142, -.2065 + i * .0075 + .0011, .0164, y0 - .0002, 'estado' if i in (0, 2) else 'rj') for i in range(4)]; [cuad(m, -.2065 + i * .0075 - .0015, .0118, -.2065 + i * .0075 + .0015, .0124, y0 - .0002, 'serig') for i in range(4)]
    cuad(m, X0 + .002, .0193, X1 - .002, .0197, y0 - .0002, 'serig')
    # tapa: su pestaña con tornillos a los costados, ranuras de aire y, atrás, la corriente y los ventiladores
    for lado, sx in ((DER, 1), (IZQ, -1)):
        with m.en(sx * W, 0, 0, **lado):   # acá x corre hacia el fondo (o al revés, del otro lado)
            f = lambda a, b: sorted((sx * a, sx * b)); a, b = f(y0 + .045, y0 + .135); ranuras(m, a, b, -.011, .011, 16, -.0003); a, b = f(y1 - .075, y1 - .02); ranuras(m, a, b, -.011, .011, 10, -.0003); [tornillo(m, sx * y, z, 0, .0024) for y, z in ((y0 + .030, .013), (y1 - .012, .013), ((y0 + y1) / 2 + .02, .013))]; a, b = f(y0 + .002, y1 - .002); cuad(m, a, .0171, b, .0176, -.0002, 'junta')
    with m.en(0, y1, 0, **ATRAS): hembraC14(m, -.17, 0, 0); [turbina(m, x, 0, 0, .0175) for x in (.05, .10)]; [tornillo(m, x, .0165, 0, .0024) for x in (-.21, -.12, 0, .14, .21)]; cuad(m, -.085, -.012, -.03, .010, -.0002, 'serig')
    [tornillo_arriba(m, x, y, H) for x in (-.205, .205) for y in (y0 + .012, y1 - .012)]
def tornillo_arriba(m, x, y, z, r=.0026):
    with m.en(x, y, z, **ARRIBA): tornillo(m, 0, 0, 0, r)
modelo('sw-24', apoyo='nada', alcance=.10, **E)(lambda m: caja1u(m, .25)); modelo('sw-48', apoyo='nada', alcance=.10, **E)(lambda m: caja1u(m, .32))

@modelo('sw-orejas', apoyo='nada', alcance=.05, **E)
def orejas(m):   # las dos escuadras de rack, con sus tornillos
    H, y0 = .0218, -.16
    for s in (-1, 1):
        x0, x1 = sorted((s * .2195, s * .2413))
        if m.q: m.caja(x0, y0, -H, x1, y0 + .003, H, 'chapaN', r=0); continue
        o = [redondear(R(s * .2318 - .0055, z - .0034, s * .2318 + .0055, z + .0034), .0033, 3) for z in (-.0145, .0145)]; frente(m, redondear(R(x0, -H, x1, H), .002, 2), y0, 'chapaN', o, .002, 'chapaN', None); m.caja(x0, y0 + .0001, -H, x1, y0 + .002, H, 'chapaN', r=0, sin='-y'); [cuad(m, s * .2318 - .0054, z - .0033, s * .2318 + .0054, z + .0033, y0 + .0015, 'hueco') for z in (-.0145, .0145)]
        [tornillo(m, s * .2318, z, y0 - .0002, .0045) for z in (-.0145, .0145)]; a, b = sorted((s * .2202, s * .2222)); m.caja(a, y0 + .002, -H + .002, b, y0 + .034, H - .002, 'chapaN', r=.0006)
        with m.en(s * .2222, 0, 0, **(DER if s > 0 else IZQ)): [tornillo(m, s * (y0 + y), z, 0, .0024) for y in (.012, .026) for z in (-.011, .011)]

def mesa(m, W, D, H, X0, X1, patas=True):   # caja de escritorio: chata, de esquinas redondas, con el hueco de una fila de bocas
    x, y, z = W / 2, D / 2, H / 2; h = FILA / 2
    if not m.fino: m.placa(rr(W, D, .006, 1), -z, z, 'chapaN', r=0); raya(m, -x * .8, x * .8, -y, z, .040, .016); m.q == 1 and cuad(m, -x + .007, .001, -x + .013, .006, -y - .001, 'estado'); return
    m.placa(rr(W, D, .006, 4), -z + .0018, z, 'chapaN', r=.0018, n=2); m.caja(X0 - .0035, -y - .0012, -h - .0025, X1 + .0035, -y + .012, h + .0025, 'chapaO', r=.0008, sin='+y -y'); frente(m, R(X0 - .0027, -h - .0017, X1 + .0027, h + .0017), -y - .0012, 'chapaO', [R(X0, -h, X1, h)], .012, 'chapaO')
    puntos(m, -x + .0085, .0042, 2, -y, .0062, (1, 1)); cuad(m, -x + .012, z - .0040, -x + .030, z - .0034, -y - .0002, 'serig')
    with m.en(0, 0, z, **ARRIBA): v, f = plana(rr(W - .024, D - .024, .004, 3), -.0003); m.malla(v, f, 'chapaN'); ranuras(m, -W * .28, W * .28, D * .20, D * .34, int(W * .56 / .0062), -.0004, f=.35)
    for lado, s in ((DER, 1), (IZQ, -1)):
        with m.en(s * x, 0, 0, **lado): ranuras(m, -D * .28, D * .28, -z * .45, z * .45, int(D * .56 / .0055), -.0003, f=.4)
    with m.en(0, y, 0, **ATRAS): m.cilen((x * .6, -.0005, 0), (x * .6, -.0045, 0), .0052, 'rj', 14); m.cilen((x * .6, -.0040, 0), (x * .6, -.0300, 0), .0042, 'cable', 12, bisel=.001); m.tubo(curva([(x * .6, -.028, 0), (x * .6, -.045, -.002), (x * .6 - .012, -.058, -z + .003), (x * .6 - .045, -.062, -z + .002)], 14), .0018, 'cable', 8)
    [m.cil(a * (x - .014), b * (y - .014), -z, -z + .003, .006, 'gomaN', 12, .0006) for a in (-1, 1) for b in (-1, 1)] if patas else None
modelo('sw-5', alcance=.08, **E)(lambda m: mesa(m, .104, .098, .026, -.023, .047)); modelo('sw-8', alcance=.08, **E)(lambda m: mesa(m, .160, .102, .027, -.045, .067)); modelo('sw-16', alcance=.08, **E)(lambda m: mesa(m, .284, .128, .034, -.096, .128))

@modelo('sw-din', apoyo='nada', alcance=.08, **E)
def din(m):   # industrial: caja angosta con aletas, sobre un tramo de riel; el hueco de las bocas es de dos columnas por ocho filas
    x, yf, z = .031, -.100, .078; X0, X1, Z0, Z1 = -.009, .019, -.0715, .0325
    riel = lambda: m.barrido([(-.09, 0, 0), (.09, 0, 0)], [(-.0002, -.0175), (.001, -.0175), (.001, -.0125), (.0075, -.0125), (.0075, .0125), (.001, .0125), (.001, .0175), (-.0002, .0175), (-.0002, .0115), (.0062, .0115), (.0062, -.0115), (-.0002, -.0115)] if m.fino else [(0, -.0175), (.0075, -.0125), (.0075, .0125), (0, .0175)], 'galva')
    with m.en(0, .020, 0): riel()
    if not m.fino: m.caja(-x, yf, -z, x, .0125, z, 'chapaN', r=0); m.caja(-x * .8, yf + .015, z, x * .8, yf + .040, z + .013, 'verdeSC', r=0); m.q == 2 and m.caja(-x, yf - .0015, z - .040, x, yf + .050, z + .0015, 'estado', r=0); m.q == 1 and cuad(m, -.026, .044, -.006, .050, yf - .001, 'estado'); return
    m.caja(-x, yf, -z, x, .0125, z, 'chapaN', r=.0016, n=2, sin='-y'); frente(m, R(-x + .0016, -z + .0016, x - .0016, z - .0016), yf, 'chapaN', [R(X0, Z0, X1, Z1)], .0145, 'chapaN')
    for s, lado in ((1, DER), (-1, IZQ)):   # aletas de aluminio
        for i in range(9): y = yf + .018 + i * .0095; a, b = sorted((s * x, s * (x + .0035))); m.caja(a, y, -z + .008, b, y + .0028, z - .008, 'chapaN', r=.0005)
    puntos(m, -.024, .062, 4, yf, .0068, (1, 1, 0, 1)); cuad(m, -.004, .040, .022, .066, yf - .0002, 'serig'); cuad(m, -.0015, .0595, .0195, .0605, yf - .0004, 'chapaG'); cuad(m, -.0015, .0535, .0125, .0542, yf - .0004, 'chapaG'); cuad(m, -.0015, .0475, .0165, .0482, yf - .0004, 'chapaG')
    m.caja(-.025, yf + .014, z, .025, yf + .031, z + .013, 'verdeSC', r=.0008)   # bornera de alimentación, con sus tornillos
    for i in range(6):
        with m.en(-.0208 + i * .0083, yf + .0235, z + .013, **ARRIBA): tornillo(m, 0, 0, 0, .0027)
        cuad(m, -.0208 + i * .0083 - .0027, z + .0025, -.0208 + i * .0083 + .0027, z + .0085, yf + .0138, 'hueco')
    for sx in (-1, 1): tornillo(m, sx * .0265, -.0735, yf, .0022)

@modelo('sw-caja', apoyo='pared', alcance=.30, **E)
def estanca(m):   # caja de exterior: tapa con ventana, traba, bisagras y cuatro prensacables con sus cables. Adentro va el industrial (lo suma piezas.js)
    x, z, yb, yf = .20, .24, .020, -.150
    if m.q == 2: m.caja(-x, yf, -z, x, yb, z, 'plast', r=0); m.caja(-.14, yf - .002, -.17, .14, yf, .16, 'plastG', r=0, sin='+y'); m.caja(-x, yf - .003, z - .055, x, yf + .060, z + .002, 'estado', r=0); return
    pr = rr(2 * x, 2 * z, .018, m.n(5)); P = [(a, b) for a, b in pr]; e = .004
    with m.en(0, 0, 0, rx=pi / 2):   # lo acostado mira al frente: z de acá es −y
        if m.fino:
            m.placa(pr, -yb, .118, 'plast', r=.004, n=2, sin='+z')
        else: m.placa(pr, -yb, .122, 'plast', r=0)
    ven = rr(.30, .36, .012, m.n(4), 0, -.004)
    if m.fino: v, f = plana(rr(2 * x - .006, 2 * z - .006, .016, 5), -.1215, [rr(.32, .38, .012, 4, 0, -.004)]); m.malla(v, f, 'junta')
    if m.fino:
        a, b = yf + .028, yf + .003; m.malla([(px, a, pz) for px, pz in P] + [(px, b, pz) for px, pz in P], [(i, (i + 1) % len(P), len(P) + (i + 1) % len(P), len(P) + i)[::-1] for i in range(len(P))], 'plast', ang=30)
        P2 = [(px * .985, pz * .9875) for px, pz in P]; m.malla([(px, yf + .003, pz) for px, pz in P] + [(px, yf, pz) for px, pz in P2], [(i, (i + 1) % len(P), len(P) + (i + 1) % len(P), len(P) + i)[::-1] for i in range(len(P))], 'plast', ang=50)
        frente(m, P2, yf, 'plast', [ven], .006, 'plast', None); v, f = plana(ven, yf + .003); m.malla(v, f, 'policarb'); v, f = plana(rr(2 * x - .03, 2 * z - .03, .01, 2), yb - .006); m.malla(v, f, 'galva'); pozo(m, rr(2 * x - .02, 2 * z - .02, .012, 3), yf + .006, .155, 'telaG', None)
        for zz in (-.13, .13): m.caja(x - .004, yf + .006, zz - .018, x + .007, yf + .034, zz + .018, 'plastG', r=.003, n=2); m.cilen((-x + .024, yf + .001, zz), (-x + .024, yf - .0035, zz), .0095, 'plastN', 18); cuad(m, -x + .0165, zz - .0016, -x + .0315, zz + .0016, yf - .0037, 'aro')
        m.cilen((.150, yf + .001, .208), (.150, yf - .003, .208), .0055, 'aro', 16); m.cilen((.150, yf - .002, .208), (.150, yf - .0045, .208), .0038, 'estado', 14, bisel=.0012)
        m.caja(-.175, .008, -.0275, .175, .0135, .0075, 'aro', r=.0005)
        for i in range(3):   # la llave térmica del equipo, sobre el mismo riel
            m.caja(-.112 + i * .018, -.052, -.036 + .02, -.0945 + i * .018, .010, .044 + .02, 'plast', r=.001); m.caja(-.1065 + i * .018, -.060, .014, -.100 + i * .018, -.050, .030, 'plastN' if i < 2 else 'rjAzul', r=.001)
    else: v, f = plana(ven, yf - .001); m.caja(-x, yf, -z, x, yf + .029, z, 'plast', r=0); m.malla(v, f, 'plastG'); cuad(m, .135, .196, .165, .220, yf - .001, 'estado')
    for i in range(4):   # prensacables
        px, py = -.12 + i * .08, -.062
        if m.fino: m.torno([(0, -z - .026), (.0085, -z - .026), (.0105, -z - .022), (.0125, -z - .012), (.0125, -z - .010), (.015, -z - .010), (.015, -z + .001)], 'plastN', 18, cx=px, cy=py); m.cil(px, py, -z - .010, -z - .004, .0165, 'plastN', 6, .0006); m.tubo(curva([(px, py, -z - .02), (px, py, -z - .06), (px + (.012 if i % 2 else -.006), py + .022, -z - .12), (px * .5 - .02, .012, -z - .20), (px * .28 - .02, .013, -z - .30)], 16), .0032, 'cable', 8)
        else: m.cil(px, py, -z - .026, -z, .0135, 'plastN', 6, 0)

# ---------- router o firewall ----------
@modelo('router', alcance=.12, **E)
def router(m):   # cuerpo blanco de esquinas redondas y frente negro: leds, consola, dos entradas de internet, ocho bocas y dos jaulas de fibra
    W, D, H = .36, .22, .046; x, y, z = W / 2, D / 2, H / 2; yf = -y
    if not m.fino:
        m.placa(rr(W, D, .012, 2), -z, z, 'plast', r=0); m.caja(-x + .014, yf - .001, -z + .006, x - .014, yf + .01, z - .008, 'cristal', r=0, sin='+y'); raya(m, -x * .8, x * .8, yf, z)
        if m.q == 1: cuad(m, -x + .022, -.004, -x + .060, .002, yf - .002, 'estado'); cuad(m, -.052, -.0075, .128, .0030, yf - .002, 'blinda')
        return
    m.placa(rr(W, D, .012, 6), -z + .003, z, 'plast', r=.004, n=3); m.placa(rr(W - .012, D - .012, .008, 4), -z + .001, -z + .004, 'chapaO', r=0)
    P = rr(W - .034, H - .013, .004, 3, 0, -.001); q = [R(-.108, -FILA / 2 - .001, -.108 + PASO, FILA / 2 - .001), R(-.083, -FILA / 2 - .001, -.083 + 2 * PASO, FILA / 2 - .001), R(-.046, -FILA / 2 - .001, -.046 + 8 * PASO, FILA / 2 - .001), R(.078, -FILA / 2 - .001, .078 + 2 * .0152, FILA / 2 - .001)]
    frente(m, P, yf - .0012, 'cristal', q, .012, 'rj'); n = len(P); m.malla([(a, yf + .004, b) for a, b in P] + [(a, yf - .0012, b) for a, b in P], [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n)], 'cristal', ang=30)
    def pone(x0, k, f, paso=PASO):
        for i in range(k):
            with m.en(x0 + paso * (i + .5), yf - .0013, -.001): f(i)
    pone(-.108, 1, lambda i: boca(m, 1, (0, 0), 'rjAzul')); pone(-.083, 2, lambda i: boca(m, 1, (1, i == 0), 'rjAma')); pone(-.046, 8, lambda i: boca(m, 1, ((1, 1), (1, 1), (0, 0), (1, 0), (1, 1), (0, 0), (1, 1), (0, 0))[i])); pone(.078, 2, lambda i: jaula(m), .0152)
    [(cuad(m, -.158 + i * .0095 - .0014, -.0002, -.158 + i * .0095 + .0014, .0026, yf - .0015, 'estado' if i != 3 else 'rj'), cuad(m, -.158 + i * .0095 - .002, -.0052, -.158 + i * .0095 + .002, -.0045, yf - .0015, 'serig')) for i in range(4)]; cuad(m, .122, -.0075, .1355, -.0020, yf - .0015, 'blinda'); cuad(m, .1231, -.0067, .1344, -.0028, yf - .0017, 'rj'); m.cilen((.150, yf - .001, -.001), (.150, yf - .0022, -.001), .0045, 'aro', 16, bisel=.0004)
    with m.en(0, 0, z, **ARRIBA): [ranuras(m, -.115, .115, -.040 + i * .022, -.040 + i * .022 + .015, 30, -.0003, 'telaG', .4) for i in range(5)]; [ranuras(m, -.115, .115, -.0395 + i * .022, -.040 + i * .022 + .0145, 30, -.0004, 'junta', .22) for i in range(5)]
    [m.cil(a * (x - .03), b * (y - .03), -z - .001, -z + .003, .008, 'gomaN', 14, .0006) for a in (-1, 1) for b in (-1, 1)]
    with m.en(0, y, 0, **ATRAS): m.caja(-.03, -.0008, -.012, .11, .002, .012, 'chapaO', r=.0005); hembraC14(m, .08, 0, -.0008); ranuras(m, -.02, .045, -.008, .008, 12, -.0011)

# ---------- equipos del proveedor ----------
def cable_corto(m, x, y, z, zona='cable', r=.0018, dx=.01): m.tubo(curva([(x, y, z), (x, y, z - .02), (x + dx, y + .010, z - .060), (x + dx * 1.7, -.003, z - .130), (x + dx * 2, -.0022, z - .24)], 12 if m.fino else 5), r, zona, 7)
@modelo('ont', apoyo='pared', alcance=.14, **E)
def ont(m):   # router de fibra: placa blanca parada, dos antenas articuladas atrás, leds en columna; abajo, las bocas amarillas, el teléfono, la fibra verde y la corriente
    W, H, y0, y1 = .215, .165, -.048, -.012; z0, z1 = -.085, .080; x = W / 2
    ant = lambda s, k: (m.cilen((s * .083, -.012, .058), (s * .083, .004, .058), .0085, 'plast', k), m.barrido([(s * .083, -.003, .058), (s * .083, -.003, .100), (s * .083, -.003, .262)], rr(.020, .010, .004, 2) if m.fino else rr(.020, .010, 0), 'plast', escala=[(.62, 1), (1, 1), (.86, .8)], punta=.003 if m.fino else 0, arriba=(0, 1, 0)))
    if not m.fino:
        with m.en(0, 0, (z0 + z1) / 2, rx=pi / 2): m.placa(rr(W, H, .022, 2 if m.medio else 1), -y1, -y0, 'plast', r=0)
        ant(1, 8); ant(-1, 8); cuad(m, -.05, .050, .05, .056, y0 - .001, 'estado') if m.q == 1 else m.caja(-.085, y0 - .0015, z1 - .030, .085, y1 + .0015, z1 + .0015, 'estado', r=0); return
    with m.en(0, 0, (z0 + z1) / 2, rx=pi / 2): m.placa(rr(W, H, .022, 8), -y1, -y0, 'plast', r=.007, n=4); m.placa(rr(W - .010, H - .010, .018, 6), -y1 - .003, -y1, 'plastG', r=.001)
    ant(1, 18); ant(-1, 18)
    v, f = plana(rr(.112, .0125, .0062, 5, 0, .052), y0 - .0003); m.malla(v, f, 'cristal')
    for i in range(6): cuad(m, -.0420 + i * .0168 - .0022, .0511, -.0420 + i * .0168 + .0022, .0531, y0 - .0005, 'estado' if i != 4 else 'plastG')
    for s in (-1, 1): [cuad(m, s * .030 - .017 + i * .006, -.066, s * .030 - .0145 + i * .006, -.045, y0 - .0002, 'telaG') for i in range(7)]
    with m.en(0, -.030, z0 - .0002, rx=pi / 2): m.caja(-.090, 0, -.0095, .090, .0004, .0095, 'plastG', r=0); [boca_en(m, -.030 + i * .0155, 0, 'rjAma') for i in range(4)]; boca_en(m, .040, 0, 'chapaG')
    m.caja(-.030, -.013, -.040, .030, .004, .050, 'plastG', r=.002)
@modelo('ont-cables', apoyo='pared', alcance=.06, **E)
def ont_cables(m):   # colgada en la pared: la fibra con su conector verde, dos cables de red y la corriente, que bajan
    z = -.085; r = 1 if m.fino else 0
    if m.q == 2: m.caja(-.003, -.032, z - .06, .003, -.028, z, 'cable', r=0); return
    m.caja(-.068, -.0355, z - .013, -.059, -.0245, z + .002, 'verdeSC', r=.001 * r); m.cilen((-.0635, -.030, z - .012), (-.0635, -.030, z - .030), .0028, 'verdeSC', 10); cable_corto(m, -.0635, -.030, z - .027, 'rjAma', .0013, .014)
    for x, zo in ((-.030, 'azul'), (.001, 'telaG')): m.caja(x - .0058, -.0345, z - .010, x + .0058, -.0262, z + .004, 'telaG', r=.0008 * r); m.cilen((x, -.030, z - .009), (x, -.030, z - .022), .0036, zo, 10); cable_corto(m, x, -.030, z - .019, zo, .0026, .006 if x < 0 else 0)
    m.cilen((.072, -.030, z + .001), (.072, -.030, z - .022), .0046, 'cable', 12); cable_corto(m, .072, -.030, z - .018, 'cable', .0018, -.014)
@modelo('ont-pie', alcance=.08, **E)
def ont_pie(m):   # parada en una mesa: el pie, de 2,5 cm
    m.placa(rr(.13, .078, .02, m.n(6), 0, -.030), -.110, -.104, 'plastG', r=.002 if m.fino else 0); m.caja(-.050, -.044, -.105, .050, -.018, -.084, 'plastG', r=.003 if m.fino else 0)
def boca_en(m, x, z, marco):
    with m.en(x, 0, z): boca(m, 1, (0, 0), marco, num=False)

@modelo('mesh', alcance=.12, **E)
def mesh(m):   # repetidor de Wi-Fi: torre blanca de base cuadrada muy redonda, con una costura, tela abajo y un aro de luz arriba
    W, z0, z1 = .112, -.11, .092; P = lambda w, n: elipse(w, w, m.lados(n), 4.2)
    if not m.fino: m.placa(P(W, 14 if m.medio else 8), z0, z1, 'plast', r=0); m.placa(P(W * .72, 12), z1, z1 + (.0015 if m.q == 1 else .006), 'estado', r=0); m.q == 2 and m.caja(-.045, -W / 2 - .0015, z1 - .030, .045, -W / 2 + .01, z1 - .002, 'estado', r=0); return
    m.placa(P(W - .006, 36), z0 + .002, z0 + .006, 'gomaN', r=0); m.placa(P(W, 40), z0 + .006, -.028, 'telaG', r=.002); m.placa(P(W - .003, 40), -.029, -.0265, 'plastG', r=0); m.placa(P(W, 40), -.0265, z1, 'plast', r=.009, n=5)
    for i in range(11): z = -.098 + i * .006; Q = P(W + .0006, 40); m.malla([(a, b, z) for a, b in Q] + [(a, b, z + .002) for a, b in Q], [(j, (j + 1) % len(Q), len(Q) + (j + 1) % len(Q), len(Q) + j) for j in range(len(Q))], 'plastG', ang=60)
    m.placa(P(W * .70, 40), z1 - .001, z1 + .0006, 'estado', r=.0005); m.placa(P(W * .655, 40), z1 - .001, z1 + .0012, 'plast', r=.0005); cuad(m, -.0016, -.0205, .0016, -.0173, -W / 2 - .0002, 'estado')
    with m.en(0, W / 2, 0, **ATRAS): m.caja(-.024, -.0006, -.096, .024, .002, -.040, 'plastG', r=.0005); boca_en2(m, -.009, -.060); boca_en2(m, .009, -.060); m.cilen((0, -.0005, -.084), (0, -.024, -.084), .0045, 'cable', 12); m.tubo(curva([(0, -.022, -.084), (0, -.040, -.090), (.012, -.050, z0 + .002), (.05, -.055, z0 + .002)], 12), .0018, 'cable', 7)
def boca_en2(m, x, z):
    with m.en(x, -.0008, z): boca(m, 1, (0, 0), 'plast', num=False)

@modelo('lte', alcance=.12, **E)
def lte(m):   # router 4G/5G: torre blanca angosta con el frente negro y las barras de señal
    W, D, z0, z1 = .098, .098, -.11, .108; y = D / 2; P = rr(W, D, .026, m.n(9))
    if not m.fino: m.placa(P, z0, z1, 'plast', r=0); m.caja(-.024, -y - .001, z0 + .03, .024, -y + .01, z1 - .012, 'cristal', r=0, sin='+y'); cuad(m, -.014, .040, .014, .056, -y - .002, 'estado') if m.q == 1 else m.caja(-.040, -y - .0025, z1 - .030, .040, -y + .06, z1 + .0015, 'estado', r=0); return
    m.placa(rr(W - .008, D - .008, .022, 7), z0, z0 + .005, 'gomaN', r=0); m.placa(P, z0 + .004, z1, 'plast', r=.006, n=4); q = rr(.050, .176, .010, 5, 0, .004); n = len(q); v, f = plana(q, -y - .0006); m.malla(v, f, 'cristal'); m.malla([(a, -y + .004, b) for a, b in q] + [(a, -y - .0006, b) for a, b in q], [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n)], 'cristal', ang=30)
    for i in range(5): cuad(m, -.0135 + i * .006, .044, -.0095 + i * .006, .0475 + i * .0032, -y - .0008, 'estado' if i < 4 else 'plastG')
    for i in range(3): cuad(m, -.0015, .022 - i * .012, .0015, .025 - i * .012, -y - .0008, 'estado' if i < 2 else 'plastG'); cuad(m, -.005, .0185 - i * .012, .005, .0191 - i * .012, -y - .0008, 'plastG')
    with m.en(0, 0, z1, **ARRIBA): [ranuras(m, -.026, .026, -.024 + i * .013, -.016 + i * .013, 9, -.0003, 'plastG', .4) for i in range(4)]
    with m.en(0, y, 0, **ATRAS): m.caja(-.018, -.0006, -.098, .018, .002, -.030, 'plastG', r=.0005); boca_en2(m, 0, -.045); boca_en2(m, 0, -.063); m.cilen((0, -.0005, -.086), (0, -.024, -.086), .0045, 'cable', 12); m.tubo(curva([(0, -.022, -.086), (0, -.040, -.092), (-.012, -.050, z0 + .002), (-.05, -.055, z0 + .002)], 12), .0018, 'cable', 7)

@modelo('radio', apoyo='nada', alcance=.16, **E)
def radio(m):   # antena de radio del proveedor: panel blanco abombado que apunta al frente; atrás, la caja del equipo, su soporte y el cable que baja
    W, yf, yb = .30, -.112, -.070
    with m.en(0, 0, 0, rx=pi / 2):
        if m.fino: m.placa(rr(W, W, .040, 8), -yb, -yf - .008, 'plast', r=.006, n=3); m.placa(rr(W - .010, W - .010, .036, 8), -yf - .009, -yf, 'plast', r=.007, n=4)
        else: m.placa(rr(W, W, .040, 2 if m.medio else 1), -yb, -yf, 'plast', r=0)
    if m.q == 2: m.caja(-.13, yf - .0015, .115, .13, yb + .0015, .1515, 'estado', r=0); m.caja(-.05, yb, -.08, .05, -.02, .08, 'plastG', r=0); return
    m.caja(-.055, yb - .001, -.095, .055, -.040, .075, 'plastG', r=.006 if m.fino else 0, n=2); cuad(m, -.02, -.126, .02, -.118, yf - .001, 'estado') if m.q == 1 else [cuad(m, -.0135 + i * .0065, -.1245, -.0095 + i * .0065, -.1225, yf - .0002, 'estado' if i < 4 else 'telaG') for i in range(5)]
    m.caja(-.020, -.041, -.030, .020, -.022, .030, 'galva', r=.002 if m.fino else 0); m.tubo([(0, 0, -.12), (0, 0, .105)], .024, 'galva', 18)   # el caño donde va tomada
    if m.fino:
        for z in (-.021, .021): m.tubo([(-.030, -.026, z), (-.030, .006, z), *[(.030 * cos(a), .006 + .030 * sen(a), z) for a in np.linspace(pi, 0, 11)[1:-1]], (.030, .006, z), (.030, -.026, z)], .0028, 'aro', 8); [m.cilen((s * .030, -.040, z), (s * .030, -.034, z), .0065, 'aro', 6) for s in (-1, 1)]
        m.caja(-.036, -.034, -.030, .036, -.029, .030, 'galva', r=.001); m.cil(0, 0, .105, .110, .025, 'plastN', 18); m.cil(.02, -.055, -.118, -.094, .009, 'plastN', 14); m.tubo(curva([(.02, -.055, -.115), (.02, -.055, -.15), (.022, -.036, -.19), (.0275, -.008, -.24)], 14), .0033, 'cable', 8)

@modelo('satelital', apoyo='nada', alcance=.20, **E)
def satelital(m):   # antena plana satelital: panel rectangular de bordes redondos, inclinado al cielo, con su nervio atrás y el caño
    W, D, h = .50, .32, .030
    with m.en(0, -.02, .055, rx=.42):   # inclinada hacia el frente
        if m.fino: m.placa(rr(W, D, .030, 8), 0, h, 'plast', r=.009, n=4); m.placa(rr(W - .05, D - .05, .02, 5), -.010, .001, 'plastG', r=.003); [m.caja(-.18 + i * .09 - .0015, -D / 2 + .035, -.014, -.18 + i * .09 + .0015, D / 2 - .035, -.009, 'plastG', r=0) for i in range(5)]; m.caja(-.05, -.05, -.030, .05, .05, -.009, 'plastG', r=.004); cuad_arriba(m, -.012, -D / 2 + .014, .012, -D / 2 + .018, h + .0002, 'estado')
        else: m.placa(rr(W, D, .030, 2 if m.medio else 1), 0, h, 'plast', r=0); cuad_arriba(m, -.05, -D / 2 + .010, .05, -D / 2 + .022, h + .001, 'estado') if m.q == 1 else m.caja(-W * .42, -D / 2 - .002, h - .020, W * .42, -D / 2 + .060, h + .002, 'estado', r=0)
    m.tubo([(0, 0, -.25), (0, 0, .020)], .021, 'plastG', 18)
    if m.fino: m.cilen((-.030, -.005, .026), (.030, -.005, .026), .017, 'plastG', 18, bisel=.002); m.cilen((-.034, -.005, .026), (.034, -.005, .026), .007, 'aro', 6); m.tubo(curva([(.02, -.035, .034), (.03, -.01, 0), (.0235, .004, -.05), (.0235, .004, -.24)], 14), .0032, 'cable', 8)
def cuad_arriba(m, x0, y0, x1, y1, z, zona): m.malla([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], zona)

# ---------- UPS y grabador ----------
@modelo('ups', alcance=.22, **E)
def ups(m):   # torre negra: frente de plástico curvo con pantalla, botones y rejilla; ranuras a los costados y, atrás, las tomas
    W, H, D = .19, .36, .42; x, y = W / 2, D / 2; yf = -y; yc = -y + .034
    if m.q == 2: m.caja(-x, yf, .008, x, y, H, 'chapaO', r=0); m.caja(-x * .9, yf - .002, H - .060, x * .9, yf + .080, H + .002, 'estado', r=0); return
    m.caja(-x, yc, .012, x, y, H, 'chapaO', r=.003 if m.fino else 0, n=2)
    c = lambda z: -.012 * (1 - ((z - .19) / .19) ** 2)   # el frente, apenas panzón
    n = 12 if m.fino else 4; Z = np.linspace(.010, H - .001, n + 1)
    S = [(yc + .002, .010), *[(yf + .010 + c(z), z) for z in Z], (yc + .002, H - .001)]
    with m.en(0, 0, 0, rz=pi / 2): m.costado([(a, b) for a, b in S][::-1], -x - .001, x + .001, 'plastN', r=.005 if m.fino else 0, n=2)   # x de acá es y
    f = lambda z: yf + .010 + c(z)
    if not m.fino: cuad(m, -.055, .262, .055, .322, f(.29) - .003, 'cristal'); cuad(m, -.030, .280, .030, .300, f(.29) - .0045, 'estado'); [cuad(m, -.070, .030 + i * .022, .070, .040 + i * .022, f(.03 + i * .022) - .003, 'junta') for i in range(9)]; return
    ze = .292; inc = math.atan2(c(ze + .02) - c(ze - .02), .04)
    with m.en(0, f(ze) - .0004, ze, rx=-inc):   # la pantalla: carga y consumo en barras del color del estado
        P = rr(.128, .070, .008, 5); q = rr(.074, .046, .003, 3, -.018, 0); frente(m, P, -.0012, 'cristal', [q], .0012, 'cristal', 'lcd'); n_ = len(P); m.malla([(a, .004, b) for a, b in P] + [(a, -.0012, b) for a, b in P], [(i, (i + 1) % n_, n_ + (i + 1) % n_, n_ + i)[::-1] for i in range(n_)], 'cristal', ang=30)
        for i in range(5): cuad(m, -.0495, -.0175 + i * .0072, -.0395, -.0125 + i * .0072, -.0002, 'estado' if i < 4 else 'telaG'); cuad(m, .0035, -.0175 + i * .0072, .0135, -.0125 + i * .0072, -.0002, 'estado' if i < 2 else 'plastG')
        [cuad(m, -.034, a, -.003, a + .0022, -.0002, 'serig') for a in (.008, -.012)]; cuad(m, -.030, -.004, -.007, .003, -.0002, 'serig')
        for i, zb in enumerate((.017, 0, -.017)): m.cilen((.042, -.001, zb), (.042, -.0030, zb), .0058, 'plastG' if i else 'aro', 18, bisel=.0008)
        cuad(m, .0405, .0145, .0435, .0195, -.0032, 'estado')
    for i in range(11): z = .034 + i * .0185; m.caja(-.072, f(z) - .0012, z, .072, f(z) + .004, z + .0085, 'junta', r=0, sin='+y'); m.caja(-.074, f(z + .010) - .0028, z + .0085, .074, f(z + .010) + .004, z + .0125, 'plastN', r=.0008)
    for lado, s in ((DER, 1), (IZQ, -1)):
        with m.en(s * x, 0, 0, **lado): [ranuras(m, *sorted((s * -.10, s * .12)), z, z + .012, 26, -.0003, 'junta', .42) for z in (.10, .118, .136, .250, .268, .286)]
    with m.en(0, y, 0, **ATRAS):
        turbina(m, 0, .295, 0, .036); hembraC14(m, -.052, .055, 0)
        for j in range(2):
            for i in range(3): hembra(m, -.052 + i * .052, .125 + j * .052)
        m.caja(.028, -.004, .045, .046, .001, .067, 'plastN', r=.001); m.cilen((.075, .001, .057), (.075, -.006, .057), .008, 'plastN', 16)
    [m.cil(a * (x - .025), b * (y - .04), 0, .013, .013, 'gomaN', 14, .001) for a in (-1, 1) for b in (-1, 1)]
def hembra(m, x, z, y=0):   # toma de corriente de atrás de la UPS
    frente(m, rr(.040, .040, .004, 3, x, z), y - .0015, 'plastN', [elipse(.034, .034, 18, 2, x, z)], .010, 'rj', 'rj'); [cuad(m, x + d - .0022, z - .0022, x + d + .0022, z + .0022, y + .0080, 'hueco') for d in (-.0095, .0095)]; cuad(m, x - .002, z - .014, x + .002, z - .010, y + .0080, 'aro')

@modelo('nvr', alcance=.14, **E)
def nvr(m):   # grabador: caja negra de metal con el frente brilloso, sus leds, dos USB y el botón; ranuras a los costados y las bocas atrás
    W, D, H = .38, .32, .066; x, y, z = W / 2, D / 2, H / 2; yf = -y
    if not m.fino:
        m.caja(-x, yf, -z, x, y, z, 'chapaO', r=0); raya(m, -x * .8, x * .8, yf, z)
        if m.q == 1: cuad(m, -x + .004, -z + .006, x - .004, z - .004, yf - .001, 'cristal'); cuad(m, -.165, -.003, -.120, .004, yf - .002, 'estado')
        return
    m.caja(-x, yf + .016, -z + .002, x, y, z, 'chapaO', r=.0012); S = [(yf + .018, -z + .002), (yf + .004, -z + .002), (yf, -z + .008), (yf, z - .010), (yf + .008, z), (yf + .018, z)]
    with m.en(0, 0, 0, rz=pi / 2): m.costado(S, -x - .0015, x + .0015, 'plastN', r=.0015, n=2) if (sum(S[i][0] * S[(i + 1) % 6][1] - S[(i + 1) % 6][0] * S[i][1] for i in range(6)) > 0) else m.costado(S[::-1], -x - .0015, x + .0015, 'plastN', r=.0015, n=2)
    P = rr(W - .016, .040, .003, 3, 0, -.0005); v, f = plana(P, yf - .0006); m.malla(v, f, 'cristal'); cuad(m, -x + .008, -.0225, x - .008, -.0212, yf - .0007, 'aro')
    for i in range(4): cuad(m, -.168 + i * .015, -.0010, -.1645 + i * .015, .0025, yf - .0008, 'estado' if i != 2 else 'plastG'); cuad(m, -.169 + i * .015, -.0070, -.1635 + i * .015, -.0063, yf - .0008, 'serig')
    m.cilen((.160, yf, 0), (.160, yf - .0028, 0), .0095, 'plastN', 26, bisel=.001);
    with m.en(.160, yf - .0006, 0, rx=pi / 2): m.torno([(.0100, 0), (.0100, .0018), (.0112, .0018), (.0112, 0)][::-1], 'aro', 28)
    cuad(m, .1585, .0015, .1615, .0055, yf - .0030, 'estado')
    for dx in (.108, .130): cuad(m, dx - .0072, -.0032, dx + .0072, .0032, yf - .0008, 'blinda'); cuad(m, dx - .0062, -.0023, dx + .0062, .0023, yf - .0010, 'rj'); cuad(m, dx - .0052, -.0002, dx + .0052, .0012, yf - .0012, 'serig')
    for lado, s in ((DER, 1), (IZQ, -1)):
        with m.en(s * x, 0, 0, **lado): ranuras(m, *sorted((s * -.06, s * .12)), -.016, .016, 24, -.0003); [tornillo(m, s * q, .024, 0, .0026) for q in (-.12, .02, .145)]
    with m.en(0, 0, z, **ARRIBA): [ranuras(m, -.13, .13, -.06 + i * .03, -.042 + i * .03, 30, -.0003, 'junta', .3) for i in range(3)]
    with m.en(0, y, 0, **ATRAS): turbina(m, .12, 0, 0, .025); hembraC14(m, -.155, 0, 0); [boca_en2(m, -.09 + i * .016, -.004) for i in range(8)]; cuad(m, .05, -.012, .074, -.002, -.0003, 'rjAzul'); cuad(m, .05, .004, .066, .010, -.0003, 'blinda')
    [m.cil(a * (x - .03), b * (y - .03), -z - .001, -z + .004, .011, 'gomaN', 14, .0008) for a in (-1, 1) for b in (-1, 1)]

# ---------- en qué se apoya ----------
@modelo('sop-estante', apoyo='pared', alcance=.20, **E)
def estante(m):   # ménsula de chapa para lo que va contra una pared: 0,36 de ancho por 0,24 de fondo; la cara de arriba queda en z = 0 y la pared en y = 0
    m.caja(-.18, -.24, -.002, .18, 0, 0, 'chapaG', r=.0004 if m.fino else 0)
    if m.q == 2: return
    m.caja(-.18, -.002, -.09, .18, 0, -.002, 'chapaG', r=.0004 if m.fino else 0); m.caja(-.18, -.24, -.014, .18, -.238, -.002, 'chapaG', r=.0004 if m.fino else 0)
    for s in (-1, 1): X = sorted((s * .165, s * .167)); v = [(X[0], -.002, -.002), (X[0], -.21, -.002), (X[0], -.002, -.085), (X[1], -.002, -.002), (X[1], -.21, -.002), (X[1], -.002, -.085)]; m.malla(v, [(0, 2, 1), (3, 4, 5), (2, 5, 4, 1)], 'chapaG')
    [tornillo(m, a, b, -.002, .0042) for a in (-.12, .12) for b in (-.03, -.07)]
@modelo('sop-bandeja', apoyo='nada', alcance=.14, **E)
def bandeja(m):   # la misma chapa arriba de un poste: la cara de arriba en z = 0 y un cuello que baja hasta el caño
    m.placa(rr(.30, .20, .012, m.n(3)), -.003, 0, 'chapaG', r=.0008 if m.fino else 0); m.cil(0, 0, -.060, -.003, .046, 'chapaG', 18, 0); m.fino and [tornillo_arriba(m, a, b, 0, .004) for a in (-.13, .13) for b in (-.08, .08)]

# ---------- racks sin documentar ----------
# La cáscara (se estira a la medida de la pieza) y, aparte, lo que lleva adentro, a su tamaño de verdad: cada equipo en sus U. El rack documentado se arma con su ficha (interior.js).
ACAB.update(dict(perf=('#0b0d0f', .5, 0, 0, 'perf', .5), ahumado=('#1a2126', .04, 0, 0, 'v', .34), chapaR=ACAB['chapaR'], rackN=('#202428', .58, .25, 0, ''))); exportar.PASAN |= {'perf', 'ahumado'}
U = .04445
def manija_rack(m, x, z, y):   # manija basculante con su cilindro
    m.caja(x - .016, y - .010, z - .085, x + .016, y + .002, z + .085, 'plastN', r=.005, n=2); m.caja(x - .010, y - .018, z - .060, x + .010, y - .009, z + .070, 'aro', r=.004, n=2); m.cilen((x, y - .008, z - .072), (x, y - .0125, z - .072), .0065, 'aro', 14, bisel=.0008); cuad(m, x - .0006, z - .0755, x + .0006, z - .0685, y - .0128, 'junta')
def marco(m, x0, z0, x1, z1, y0, y1, a, zona, r=.004):   # un marco de cuatro tiras
    k = r if m.fino else 0; m.caja(x0, y0, z0, x0 + a, y1, z1, zona, r=k); m.caja(x1 - a, y0, z0, x1, y1, z1, zona, r=k); m.caja(x0 + a - .001, y0 + .0005, z0, x1 - a + .001, y1, z0 + a, zona, r=k); m.caja(x0 + a - .001, y0 + .0005, z1 - a, x1 - a + .001, y1, z1, zona, r=k)
def rieles(m, y, z0, z1, x=.2413):   # los dos perfiles de 19 pulgadas, con sus agujeros
    for s in (-1, 1):
        a, b = sorted((s * (x - .012), s * (x + .010))); m.caja(a, y, z0, b, y + .0025, z1, 'galva', r=0)
        if m.fino: [cuad(m, s * (x - .0095) - .0045, z - .0045, s * (x - .0095) + .0045, z + .0045, y - .0003, 'hueco') for z in np.arange(z0 + U / 2, z1, U)]
@modelo('rack-piso', alcance=.5, **E)
def rack_piso(m):   # .60 × 2,00 × .80: cuatro parantes, costados con su traba, techo con ventiladores y puerta microperforada
    x, yf, yb, H = .30, -.40, .40, 2.0
    if m.q == 2: m.caja(-x, yf, 0, x, yb, H, 'rackN', r=0); m.caja(-x * .9, yf - .003, H - .10, x * .9, yf + .14, H + .003, 'estado', r=0); return
    e = .022; m.caja(-x, yf + .030, .06, -x + .002, yb, H - .02, 'rackN', r=0); m.caja(x - .002, yf + .030, .06, x, yb, H - .02, 'rackN', r=0); m.caja(-x, yb - .002, .06, x, yb, H - .02, 'rackN', r=0); m.caja(-x, yf + .024, H - .03, x, yb, H, 'rackN', r=.003 if m.fino else 0); m.caja(-x, yf + .024, .05, x, yb, .09, 'rackN', r=.003 if m.fino else 0)
    m.caja(-x + .002, yf + .30, .09, x - .002, yf + .302, H - .03, 'junta', r=0)   # el fondo que se ve entre los equipos
    for s in (-1, 1): a, b = sorted((s * (x - .002), s * .252)); m.caja(a, yf + .030, .09, b, yf + .100, H - .03, 'junta', r=0)
    rieles(m, yf + .085, .095, H - .035)
    marco(m, -x + .002, .075, x - .002, H - .008, yf, yf + .024, .036, 'rackN')
    if m.q == 1: cuad(m, -.262, H - .052, -.10, H - .030, yf - .002, 'estado'); m.caja(.262, yf - .012, .95, .284, yf, 1.12, 'aro', r=0); return
    v, f = plana(R(-x + .036, .110, x - .036, H - .043), yf + .010); m.malla(v, f, 'perf'); m.caja(-.004, yf + .004, .11, .004, yf + .010, H - .043, 'rackN', r=.001)
    manija_rack(m, .281, 1.04, yf); cuad(m, -.270, H - .0290, -.235, H - .0262, yf - .0004, 'estado'); cuad(m, -.228, H - .0285, -.190, H - .0267, yf - .0004, 'serig')
    for z in (.30, 1.0, 1.72): m.cil(-x + .004, yf + .027, z - .03, z + .03, .0055, 'aro', 10, .001)
    for s, lado in ((1, DER), (-1, IZQ)):   # costados: panel con su reborde, dos trabas y ranuras arriba
        with m.en(s * x, 0, 0, **lado):
            P = sorted((s * (yf + .055), s * (yb - .025))); marco(m, P[0], .10, P[1], H - .05, -.0022, .001, .012, 'rackN', r=.001); ranuras(m, P[0] + .08, P[1] - .08, H - .16, H - .09, 34, -.0004, 'junta', .4); [m.caja(q - .014, -.004, H - .20 - .001, q + .014, -.0005, H - .18, 'plastN', r=.002) for q in (P[0] + .12, P[1] - .12)]
    with m.en(0, 0, H, **ARRIBA):   # techo: cuatro ventiladores y la entrada de cables con cepillo
        for a in (-.12, .12):
            for b in (-.10, .10): turbina(m, a, b, 0, .055)
        m.caja(-.20, -.004, .27, .20, .001, .33, 'plastN', r=.001); cuad(m, -.19, .280, .19, .320, -.0045, 'junta')
    [(m.cil(a * .24, b * .33, 0, .012, .022, 'plastN', 14, .001), m.cil(a * .24, b * .33, .010, .055, .008, 'aro', 8, 0)) for a in (-1, 1) for b in (-1, 1)]
@modelo('rack-pared', apoyo='pared', alcance=.25, **E)
def rack_pared(m):   # .60 × .50 × .45 colgado: costados con ranuras y puerta de vidrio ahumado con marco
    x, yf, yb, H = .30, -.225, .225, .50
    if m.q == 2: m.caja(-x, yf, 0, x, yb, H, 'rackN', r=0); m.caja(-x * .9, yf - .003, H - .05, x * .9, yf + .09, H + .003, 'estado', r=0); return
    k = .002 if m.fino else 0; m.caja(-x, yf + .022, 0, -x + .002, yb, H, 'rackN', r=0); m.caja(x - .002, yf + .022, 0, x, yb, H, 'rackN', r=0); m.caja(-x, yf + .022, H - .012, x, yb, H, 'rackN', r=k); m.caja(-x, yf + .022, 0, x, yb, .012, 'rackN', r=k); m.caja(-x + .002, yf + .26, .012, x - .002, yf + .262, H - .012, 'junta', r=0)
    for s in (-1, 1): a, b = sorted((s * (x - .002), s * .252)); m.caja(a, yf + .024, .012, b, yf + .095, H - .012, 'junta', r=0)
    rieles(m, yf + .080, .02, H - .02); marco(m, -x, 0, x, H, yf, yf + .020, .030, 'rackN')
    if m.q == 1: cuad(m, -.275, H - .024, -.15, H - .008, yf - .002, 'estado'); return
    v, f = plana(R(-x + .029, .029, x - .029, H - .029), yf + .008); m.malla(v, f, 'ahumado'); m.cilen((.284, yf + .001, H / 2), (.284, yf - .006, H / 2), .009, 'aro', 18, bisel=.001); cuad(m, .2833, H / 2 - .004, .2847, H / 2 + .004, yf - .0063, 'junta'); cuad(m, -.272, H - .0170, -.240, H - .0145, yf - .0004, 'estado')
    for z in (.08, H - .08): m.cil(-x + .003, yf + .021, z - .022, z + .022, .005, 'aro', 10, .001)
    for s, lado in ((1, DER), (-1, IZQ)):
        with m.en(s * x, 0, 0, **lado): P = sorted((s * (yf + .06), s * (yb - .05))); ranuras(m, P[0], P[1], H - .12, H - .05, 24, -.0004, 'junta', .4); ranuras(m, P[0], P[1], .05, .12, 24, -.0004, 'junta', .4); m.cilen(((P[0] + P[1]) / 2, .001, H / 2), ((P[0] + P[1]) / 2, -.004, H / 2), .008, 'aro', 14)
    with m.en(0, 0, H, **ARRIBA): turbina(m, -.10, .02, 0, .055); turbina(m, .10, .02, 0, .055); m.caja(-.16, -.003, .13, .16, .001, .18, 'plastN', r=.001)
@modelo('rack-abierto', alcance=.35, **E)
def rack_abierto(m):   # .60 × 2,00 × .50: dos parantes de chapa perforada sobre una base, con sus escuadras y un travesaño arriba
    H, y0, y1 = 2.0, -.040, .040; k = .0015 if m.fino else 0
    if m.q == 2: [m.caja(s * .273 - .027, y0, 0, s * .273 + .027, y1, H, 'rackN', r=0) for s in (-1, 1)]; m.caja(-.30, -.25, 0, .30, .25, .03, 'rackN', r=0); m.caja(-.30, y0 - .003, H - .09, .30, y1 + .003, H + .003, 'estado', r=0); return
    for s in (-1, 1):
        a, b = sorted((s * .2285, s * .300)); m.caja(a, y0, .006, b, y0 + .003, H, 'rackN', r=0); a, b = sorted((s * .297, s * .300)); m.caja(a, y0, .006, b, y1, H, 'rackN', r=0); a, b = sorted((s * .262, s * .300)); m.caja(a, y1 - .003, .006, b, y1, H, 'rackN', r=0)
        if m.fino:
            [cuad(m, s * .2318 - .0045, z + dz - .0045, s * .2318 + .0045, z + dz + .0045, y0 - .0003, 'hueco') for z in np.arange(.10, H - .06, U) for dz in (0, .0159)]
            with m.en(s * .300, 0, 0, **(DER if s > 0 else IZQ)): [cuad(m, -.010, z, .010, z + .035, -.0003, 'hueco') for z in np.arange(.20, H - .15, .09)]
        P = sorted((s * .262, s * .30)); m.caja(P[0], -.25, 0, P[1], .25, .006, 'rackN', r=k)   # pie en ángulo
        for t in (-1, 1): v = [(P[0], t * .040, .006), (P[0], t * .21, .006), (P[0], t * .040, .15), (P[1], t * .040, .006), (P[1], t * .21, .006), (P[1], t * .040, .15)]; F = [(0, 1, 2), (3, 5, 4), (1, 4, 5, 2)]; m.malla(v, F if t > 0 else [f[::-1] for f in F], 'rackN')
        [m.cil(s * .281, b, .006, .012, .010, 'aro', 6, 0) for b in ((-.17, -.10, .10, .17) if m.fino else ())]
    m.caja(-.300, -.25, 0, .300, -.19, .005, 'rackN', r=k); m.caja(-.300, .19, 0, .300, .25, .005, 'rackN', r=k); m.caja(-.300, y0, H - .045, .300, y0 + .003, H, 'rackN', r=k); m.caja(-.300, y0, H - .003, .300, y1, H, 'rackN', r=k)
    cuad(m, -.13, H - .030, -.04, H - .012, y0 - .002, 'estado') if m.q == 1 else (cuad(m, -.215, H - .0240, -.180, H - .0212, y0 - .0004, 'estado'), cuad(m, -.172, H - .0235, -.135, H - .0217, y0 - .0004, 'serig'))

# lo que va adentro: solo el frente (atrás no se ve), centrado en su U y mirando al frente desde y = 0
def cara1u(m, n, zona, prof=.02):   # la chapa de n U con sus dos tornillos por lado
    h = n * U / 2 - .0006; m.caja(-.2413, 0, -h, .2413, .003, h, zona, r=.0006 if m.fino else 0, sin='+y'); m.caja(-.219, .003, -h, .219, prof, h, zona, r=0, sin='-y')
    if m.fino: [(cuad(m, s * .2318 - .0035, z - .0035, s * .2318 + .0035, z + .0035, -.0003, 'aro'), cuad(m, s * .2318 - .0024, z - .0006, s * .2318 + .0024, z + .0006, -.0005, 'junta')) for s in (-1, 1) for z in (-h + .0073, h - .0073)]
    return h
A_ = dict(apoyo='nada', alcance=.05, **E)
@modelo('ru-patch', **A_)
def ru_patch(m):   # patchera de 24 bocas, con su tira de etiquetas
    cara1u(m, 1, 'chapaN')
    if m.q == 2: return
    for g_ in range(4):
        x0 = -.198 + g_ * .101
        if m.q == 1: cuad(m, x0, -.010, x0 + .092, .004, -.0010, 'hueco'); cuad(m, x0, .0085, x0 + .092, .0145, -.0010, 'serig'); continue
        cuad(m, x0, .0085, x0 + .092, .0150, -.0004, 'serig'); [(cuad(m, x0 + i * .01533 + .0006, -.0115, x0 + i * .01533 + .0148, .0060, -.0004, 'rj'), cuad(m, x0 + i * .01533 + .0022, -.0080, x0 + i * .01533 + .0132, .0002, -.0007, 'hueco'), cuad(m, x0 + i * .01533 + .0048, .0002, x0 + i * .01533 + .0106, .0026, -.0007, 'hueco'), cuad(m, x0 + i * .01533 + .0045, .0105, x0 + i * .01533 + .0108, .0128, -.0006, 'rj')) for i in range(6)]
@modelo('ru-switch', **A_)
def ru_switch(m):   # switch de 48 bocas, con sus leds y cuatro jaulas de fibra
    cara1u(m, 1, 'chapaN')
    if m.q == 2: return
    for g_ in range(4):
        x0 = -.172 + g_ * .087
        if m.q == 1: cuad(m, x0, -.0125, x0 + .084, .0125, -.0010, 'blinda'); [cuad(m, x0 + .001, z, x0 + .083, z + .0075, -.0016, 'hueco') for z in (-.0100, .0022)]; cuad(m, x0 + .001, -.0018, x0 + .083, .0015, -.0018, 'estado'); continue
        cuad(m, x0, -.0130, x0 + .084, .0130, -.0004, 'blinda')
        for i in range(6):
            for s in (-1, 1): x = x0 + .007 + i * .014; cuad(m, x - .0057, *sorted((s * .0020, s * .0088))[:1], x + .0057, sorted((s * .0020, s * .0088))[1], -.0007, 'hueco'); a = sorted((s * .0088, s * .0110)); cuad(m, x - .0029, a[0], x + .0029, a[1], -.0007, 'hueco'); a = sorted((s * .0098, s * .0116)); [cuad(m, x + d - .0010, a[0], x + d + .0010, a[1], -.0008, 'estado') for d in ((-.0045, .0045) if (i * 5 + g_ * 3 + s) % 7 > 1 else (-.0045,) if (i + g_) % 2 else ())]
    [(cuad(m, .1835 + a * .0152 - .0070, z - .0050, .1835 + a * .0152 + .0070, z + .0050, -.0004, 'blinda'), cuad(m, .1835 + a * .0152 - .0060, z - .0040, .1835 + a * .0152 + .0060, z + .0040, -.0007, 'hueco')) for a in (0, 1) for z in (-.0065, .0065)] if m.fino else None
    [cuad(m, -.212 + i * .007, .0080, -.2095 + i * .007, .0105, -.0006, 'estado' if i != 2 else 'rj') for i in range(4)] if m.fino else None
@modelo('ru-orden', **A_)
def ru_orden(m):   # organizador: ducto con sus dedos
    cara1u(m, 1, 'chapaO')
    if m.fino: cuad(m, -.212, -.013, .212, .013, -.0004, 'hueco'); [m.caja(-.2075 + i * .0218 - .0035, -.034, -.0165, -.2075 + i * .0218 + .0035, 0, .0165, 'chapaO', r=0, sin='+y') for i in range(20)]; m.caja(-.215, -.038, .0125, .215, -.034, .0190, 'chapaO', r=.0008); m.caja(-.215, -.038, -.0190, .215, -.034, -.0125, 'chapaO', r=.0008)
@modelo('ru-latigos', **A_)
def ru_latigos(m):   # patch cords de la patchera (arriba, z = 0) al switch, dos U más abajo
    if not m.fino:
        if m.q == 1: [cuad(m, x, -.092, x + .010, -.006, -.018, z) for x, z in ((-.17, 'azul'), (-.12, 'serig'), (-.05, 'azul'), (.02, 'amarillo'), (.09, 'azul'), (.15, 'serig'))]
        else: cuad(m, 0, 0, .001, .001, .01, 'azul')
        return
    Z = ('azul', 'azul', 'serig', 'azul', 'amarillo', 'azul', 'serig', 'azul', 'rojo', 'azul', 'serig', 'azul', 'azul', 'amarillo', 'serig', 'azul')
    for i, z in enumerate(Z):
        g_, k = divmod(i * 3 % 24, 6); x0 = -.198 + g_ * .101 + k * .01533 + .0077; x1 = -.172 + (g_ * 6 + k + (i % 3)) % 24 * .0145 + .007; b = .030 + .016 * ((i * 7) % 5) / 4; za = -.0035; zb = -2 * U + (.0055 if i % 2 else -.0055)
        m.caja(x0 - .0052, -.020, za - .0038, x0 + .0052, 0, za + .0034, z, r=0, sin='+y'); m.caja(x1 - .0052, -.020, zb - .0038, x1 + .0052, 0, zb + .0034, z, r=0, sin='+y'); m.barrido(curva([(x0, -.018, za), (x0, -b - .006, za - .008), ((x0 * 2 + x1) / 3, -b - .014, za - .034), ((x0 + x1 * 2) / 3, -b - .012, zb + .034), (x1, -b - .006, zb + .008), (x1, -.018, zb)], 8), elipse(.0056, .0056, 4), z, tapas=False, ang=95)
@modelo('ru-nvr', **A_)
def ru_nvr(m):   # grabador o servidor de 2U, con sus discos al frente
    h = cara1u(m, 2, 'chapaO', .03)
    if m.q == 2: return
    m.caja(-.216, -.012, -h + .002, .216, 0, h - .002, 'plastN', r=.002 if m.fino else 0, sin='+y'); [cuad(m, *((-.150 + i % 4 * .078, -h + .008 + i // 4 * .039, -.150 + i % 4 * .078 + .073, -h + .008 + i // 4 * .039 + .035)), -.0128, 'chapaG') for i in range(8)]
    if m.q == 1: cuad(m, -.200, -.006, -.170, .006, -.0136, 'estado'); return
    for i in range(8): x, z = -.150 + i % 4 * .078, -h + .008 + i // 4 * .039; cuad(m, x + .003, z + .003, x + .062, z + .032, -.0131, 'chapaO'); [cuad(m, x + .006 + k * .0055, z + .008, x + .008 + k * .0055, z + .027, -.0133, 'hueco') for k in range(10)]; cuad(m, x + .0655, z + .024, x + .0690, z + .0275, -.0132, 'estado'); cuad(m, x + .0650, z + .006, x + .0695, z + .018, -.0132, 'plastN')
    m.cilen((-.190, -.012, .014), (-.190, -.0145, .014), .0075, 'aro', 16, bisel=.0008); [cuad(m, -.196 + i * .007, -.010, -.193 + i * .007, -.007, -.0124, 'estado' if i < 2 else 'rj') for i in range(3)]
@modelo('ru-ups', **A_)
def ru_ups(m):   # UPS de 2U: pantalla y rejilla
    h = cara1u(m, 2, 'chapaO', .03)
    if m.q == 2: return
    m.caja(-.216, -.014, -h + .002, .216, 0, h - .002, 'plastN', r=.003 if m.fino else 0, sin='+y'); cuad(m, -.055, -.026, .055, .026, -.0146, 'cristal')
    if m.q == 1: cuad(m, -.030, -.010, .030, .008, -.0156, 'estado'); return
    cuad(m, -.040, -.018, .020, .018, -.0149, 'lcd'); [cuad(m, -.036 + i * .0075, -.013, -.0305 + i * .0075, -.004 + i * .0028, -.0152, 'estado' if i < 4 else 'plastG') for i in range(5)]; cuad(m, .006, -.012, .016, .012, -.0152, 'serig'); [m.cilen((.038, -.0142, z), (.038, -.0165, z), .0058, 'aro' if z > 0 else 'plastG', 14, bisel=.0006) for z in (.012, -.010)]
    for s in (-1, 1): a, b = sorted((s * .068, s * .208)); [m.caja(a, -.0165, z, b, -.013, z + .0036, 'plastN', r=0, sin='+y') or cuad(m, a, z + .0036, b, z + .0078, -.0144, 'junta') for z in np.arange(-h + .010, h - .012, .0085)]
@modelo('ru-bandeja', **A_)
def ru_bandeja(m):   # bandeja de 2U con el router del proveedor apoyado
    h = U; m.caja(-.2413, 0, -h + .001, .2413, .003, -h + .040, 'chapaN', r=0, sin='+y'); m.caja(-.219, .003, -h + .004, .219, .20, -h + .006, 'chapaN', r=0); y, z = .055, -h + .006
    if m.q == 2: return
    m.caja(-.13, y, z + .004, .05, y + .11, z + .034, 'plast', r=.004 if m.fino else 0, n=2); cuad(m, -.115, z + .016, -.055, z + .021, y - .001, 'estado') if m.q == 1 else [cuad(m, -.115 + i * .011, z + .0175, -.111 + i * .011, z + .0200, y - .0003, 'estado' if i != 4 else 'telaG') for i in range(6)]
    if m.fino: [m.cano([(x, y + .10, z + .02), (x, y + .102, z + .078)], .013, .007, 'plast', r=.002) for x in (-.12, .04)]; m.caja(.10, y + .01, z, .165, y + .10, z + .030, 'plastN', r=.003); cuad(m, .145, z + .020, .150, z + .023, y + .0097, 'estado')
@modelo('ru-pdu', **A_)
def ru_pdu(m):   # regleta de 1U con seis tomas y su llave
    cara1u(m, 1, 'chapaG')
    if m.q == 2: return
    for i in range(6): x = -.165 + i * .056; m.malla(*plana(elipse(.038, .038, 14 if m.fino else 6, 2, x, 0), -.0008), 'rj'); m.fino and [cuad(m, x + d - .0022, -.0022, x + d + .0022, .0022, -.0012, 'hueco') for d in (-.0095, .0095)]
    m.caja(.170, -.006, -.011, .192, 0, .011, 'rojo', r=.001 if m.fino else 0, sin='+y')
@modelo('ru-ciego', **A_)
def ru_ciego(m):   # tapa ciega con ranuras de aire
    cara1u(m, 1, 'chapaO'); m.fino and [ranuras(m, -.19, .19, z, z + .006, 38, -.0004, 'hueco', .6) for z in (-.013, -.003, .007)]
