# Armarios, bibliotecas, ficheros, lockers y cajas.
from taller import *
from catalogo import mueble, est
G = 'Guardado'
# ---------- libros y carpetas: cada uno con su lomo de la lámina «lomos» ----------
def libro(m, x, y, z, w, d, h, u0, u1, v0, v1):   # frente (lomo), costados y arriba; y es el frente
    e = .0006; P = [(x, y, z), (x + w - e, y, z), (x + w - e, y, z + h), (x, y, z + h)]; cx, cy = (u0 + u1) / 2, v1 - .006; m.pon(P, np.tile([0, -1., 0], (4, 1)), [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], [(0, 1, 2, 3)], 'libro')
    hoja = (1018 / 1024, .25); Q = [(x, y, z + h), (x + w - e, y, z + h), (x + w - e, y + d, z + h), (x, y + d, z + h)]; m.pon(Q, np.tile([0, 0, 1.], (4, 1)), [hoja] * 4, [(0, 1, 2, 3)], 'libro')
    for sx, xx in ((-1, x), (1, x + w - e)): Q = [(xx, y, z), (xx, y + d, z), (xx, y + d, z + h), (xx, y, z + h)]; m.pon(Q, np.tile([sx, 0., 0], (4, 1)), [(cx, cy)] * 4, [(0, 3, 2, 1) if sx < 0 else (0, 1, 2, 3)][:1], 'libro')
def fila(m, x0, x1, y, z, hmax, d=.2, que='libros', semilla=1, lleno=1.0):   # llena un estante de x0 a x1; que: libros o carpetas
    R = np.random.default_rng(semilla); x = x0; fin = x0 + (x1 - x0) * lleno; i = int(R.integers(0, 20))
    if not m.fino:   # de lejos, una tira con todos los lomos
        n = max(1, round((fin - x0) / .75)); h = hmax * .86; r = (0, .5, 1, 1) if que == 'libros' else (0, .02, .98, .5); libro(m, x0, y, z, fin - x0, d, h, r[0], min(r[2], r[0] + (fin - x0) / .75), r[1] + .02, r[3] - .02); return
    while True:
        if que == 'libros': w = R.uniform(.018, .042); h = min(hmax - .01, R.uniform(.19, .29)); k = i % 20; i += int(R.integers(1, 6)); u = (k * 51 + 1.5) / 1024, (k * 51 + 49.5) / 1024; v = .503, .998
        else: w = .078; h = min(hmax - .01, .32); k = i % 11; i += int(R.integers(1, 4)); u = (k * 92 + 1.5) / 1024, (k * 92 + 90.5) / 1024; v = .004, .497
        if x + w > fin: return
        libro(m, x, y + (R.uniform(0, .012) if que == 'libros' else 0), z, w, d * (R.uniform(.8, 1) if que == 'libros' else 1), h, *u, *v); x += w + (.0005 if que == 'libros' else .002)
def caja_carton(m, cx, cy, z, w, d, h, etiqueta=True, zona='carton'):   # caja cerrada con su cinta
    m.caja(cx - w / 2, cy - d / 2, z, cx + w / 2, cy + d / 2, z + h, zona, r=.003)
    if m.medio: t = .0012; m.caja(cx - w / 2 - .0005, cy - .024, z + h - .05, cx + w / 2 + .0005, cy + .024, z + h + t, 'cinta', r=0)

    if etiqueta and m.medio:
        with m.en(cx - w * .16, cy - d / 2 - .0006, z + h * .52, rx=pi / 2): m.cara(min(.13, w * .4), min(.13, w * .4) * .95, 'estampa', uv=est('carpeta'))

# ---------- armarios ----------
ARM = dict(cuerpo='mel-blanca', frente='mel-blanca', tapa='=cuerpo', manija='metal-negro', pata='metal-negro')
def tirador(m, x, z0, z1, y, zona='manija'):   # barra vertical con sus dos apoyos
    m.caja(x - .005, y - .030, z0, x + .005, y - .022, z1, zona, r=.0015, veta='z')
    if m.medio: [m.caja(x - .004, y - .023, z - .005, x + .004, y, z + .005, zona, r=.001) for z in (z0 + .025, z1 - .025)]
def cuerpo(m, w, d, h, z0=.06, tapa=.022, zona='cuerpo', fondo=True):   # laterales, tapa, piso y zócalo hundido
    t = .018; m.caja(-w / 2 + .02, -d / 2 + .045, 0, w / 2 - .02, d / 2 - .01, z0, 'pata', r=0); m.caja(-w / 2, -d / 2 + .0195, z0, -w / 2 + t, d / 2, h - tapa, zona, r=.001, veta='z'); m.caja(w / 2 - t, -d / 2 + .0195, z0, w / 2, d / 2, h - tapa, zona, r=.001, veta='z')
    m.caja(-w / 2 + t, -d / 2 + .0195, z0, w / 2 - t, d / 2, z0 + t, zona, r=0); m.caja(-w / 2, -d / 2, h - tapa, w / 2, d / 2, h, 'tapa', r=.0015)
    if fondo: m.caja(-w / 2 + t, d / 2 - .008, z0 + t, w / 2 - t, d / 2, h - tapa, zona, r=0, veta='z')
def puertas(m, w, d, z0, z1, n=2, manijas='centro', veta='z', xs=0):   # n puertas parejas con luz de 3 mm
    a = w / n; k = .0015
    for i in range(n):
        x = xs - w / 2 + i * a; m.caja(x + k, -d / 2, z0 + k, x + a - k, -d / 2 + .018, z1 - k, 'frente', r=.0012, veta=veta); mx = x + (a - .032 if i % 2 == 0 else .032) if n > 1 else x + a - .032; L = min(.32, (z1 - z0) * .42); zc = (z0 + z1) / 2 if z1 - z0 > 1.2 else z1 - .05 - L / 2; tirador(m, mx, zc - L / 2, zc + L / 2, -d / 2)
    if m.fino: m.cilen((xs + .03, -d / 2, (z0 + z1) / 2 + (.24 if z1 - z0 > 1.2 else -.12)), (xs + .03, -d / 2 - .003, (z0 + z1) / 2 + (.24 if z1 - z0 > 1.2 else -.12)), .008, 'cromo', 14)
@mueble('armario-bajo', 'Armario bajo', G, ARM, 'mueble puertas guardar archivo', dict(x=[-.02, .02], y=[.3, .4], z=[-.1, .1]), contra=1, u=dict(tapa=.75))
def bajo(m, w=.8, d=.45, h=.75): cuerpo(m, w, d, h); m.caja(-w / 2 + .018, -d / 2 + .021, .08, w / 2 - .018, d / 2 - .01, h - .024, 'frente', r=0) if not m.medio else 0; puertas(m, w, d, .062, h - .024)
@mueble('armario-alto', 'Armario alto', G, ARM, 'mueble puertas guardar ropero archivo', dict(x=[-.02, .02], y=[1.3, 1.5], z=[-.1, .1]), contra=1)
def alto(m, w=.8, d=.45, h=1.9): cuerpo(m, w, d, h); puertas(m, w, d, .062, h - .024)
@mueble('biblioteca', 'Biblioteca con puertas', G, {**ARM, 'estante': '=cuerpo', 'libro': 'libro', 'carton': 'papel:#b58c60'}, 'archivo ancho estantes carpetas libros', dict(x=[-.02, .02], y=[.2, .3], z=[-.1, .1]), contra=1)
def biblioteca(m, w=1.6, d=.45, h=1.6):
    cuerpo(m, w, d, h); t = .018; hb = .68; puertas(m, w, d, .062, hb, 4); m.caja(-w / 2 + t, -d / 2 + .02, hb, w / 2 - t, d / 2 - .008, hb + t, 'estante', r=.001); zs = [hb + t]
    for z in (hb + .46,): m.caja(-w / 2 + t, -d / 2 + .035, z, w / 2 - t, d / 2 - .008, z + t, 'estante', r=.001); zs.append(z + t)
    for x in (-.27, .27): m.caja(x - t / 2, -d / 2 + .035, hb + t, x + t / 2, d / 2 - .008, h - .022, 'cuerpo', r=.001, veta='z')
    y = -d / 2 + .07; C = [(-w / 2 + t + .004, -.283), (-.257, .257), (.283, w / 2 - t - .004)]
    for i, (a, b) in enumerate(C):
        for j, z in enumerate(zs): hm = (hb + .46 if j == 0 else h - .022) - z - .012; q = (i + 2 * j) % 5; fila(m, a, b, y, z, hm, .28 if q in (0, 3) else .2, 'carpetas' if q in (0, 3) else 'libros', 11 + i * 7 + j, (1, .62, .8, .75, .9)[q])
@mueble('fichero', 'Fichero de cuatro cajones', G, dict(cuerpo='metal-gris', frente='=cuerpo', manija='cromo'), 'archivo metálico carpetas colgantes', dict(x=[-.05, .05], z=[-.1, .1]), contra=1)
def fichero(m, w=.46, d=.62, h=1.32, n=4):
    m.caja(-w / 2, -d / 2 + .02, .04, w / 2, d / 2, h, 'cuerpo', r=.004, veta='z'); m.caja(-w / 2 + .02, -d / 2 + .04, 0, w / 2 - .02, d / 2 - .02, .04, 'goma', r=0); a = (h - .075) / n
    for i in range(n):
        z = .055 + i * a; m.caja(-w / 2 + .012, -d / 2 + .001, z + .004, w / 2 - .012, -d / 2 + .024, z + a - .004, 'frente', r=.004)
        if m.medio: zt = z + a * .68; m.caja(-.055, -d / 2 - .022, zt - .006, .055, -d / 2 - .016, zt + .010, 'manija', r=.002); m.caja(-.055, -d / 2 - .018, zt + .004, .055, -d / 2 + .002, zt + .010, 'manija', r=.001)
        if m.fino:
            m.caja(-.042, -d / 2 - .0022, z + a * .80, .042, -d / 2 + .002, z + a * .92, 'manija', r=.0008)
            with m.en(0, -d / 2 - .0026, z + a * .86, rx=pi / 2): m.cara(.074, .024, 'papel')
    if m.fino: m.cilen((w / 2 - .045, -d / 2 + .02, h - .010 - .0), (w / 2 - .045, -d / 2 - .003, h - .010), .006, 'manija', 12)
@mueble('lockers', 'Lockers', G, dict(cuerpo='metal-gris', frente='metal-blanco', manija='cromo'), 'casilleros vestuario guardarropa', dict(z=[-.1, .1]), contra=1)
def lockers(m, w=.93, d=.5, h=1.85, nx=3, nz=3):
    m.caja(-w / 2, -d / 2 + .02, .10, w / 2, d / 2, h, 'cuerpo', r=.003, veta='z'); [m.caja(x - .02, y - .02, 0, x + .02, y + .02, .10, 'cuerpo', r=.002) for x in (-w / 2 + .03, w / 2 - .03) for y in (-d / 2 + .05, d / 2 - .03)]; a, b = (w - .012) / nx, (h - .112) / nz
    for i in range(nx):
        for j in range(nz):
            x, z = -w / 2 + .006 + i * a, .106 + j * b; m.caja(x + .003, -d / 2 + .002, z + .003, x + a - .003, -d / 2 + .024, z + b - .003, 'frente', r=.003, veta='z'); cx = x + a / 2
            if m.medio:
                for k in range(4 if m.fino else 1): m.caja(cx - .055, -d / 2 + .0012, z + b - .075 - k * .018, cx + .055, -d / 2 + .003, z + b - .068 - k * .018, 'goma', r=0)
                m.caja(x + a - .055, -d / 2 - .010, z + b * .46, x + a - .030, -d / 2 + .003, z + b * .46 + .055, 'manija', r=.003)
            if m.fino:
                with m.en(cx, -d / 2 + .0012, z + b - .165, rx=pi / 2): m.cara(.05, .022, 'papel')
@mueble('estanteria', 'Estantería abierta', G, dict(estante='mel-roble', pata='metal-negro', libro='libro', maceta='plastico-blanco', hoja='hoja', carton='papel:#b58c60'), 'biblioteca libros repisa', dict(x=[-.02, .02], z=[-.06, .06]), contra=1)
def estanteria(m, w=.9, d=.35, h=1.85, n=5):
    x, y = w / 2 - .0125, d / 2 - .0125; zs = [.12 + i * (h - .16) / (n - 1) for i in range(n)]
    for sx in (-1, 1):
        for sy in (-1, 1): m.caja(sx * x - .0125, sy * y - .0125, 0, sx * x + .0125, sy * y + .0125, h, 'pata', r=.002, veta='z')
        for z in zs: m.caja(sx * x - .010, -y, z - .022, sx * x + .010, y, z - .002, 'pata', r=.001, veta='y')
        m.caja(sx * x - .010, -y, h - .022, sx * x + .010, y, h - .002, 'pata', r=.001, veta='y')
    m.fino and [m.cilen((-x, y, zs[a]), (x, y, zs[b]), .003, 'pata', 6, 0) for a, b in ((0, 2), (2, 0), (2, 4), (4, 2))]
    for z in zs: m.caja(-w / 2 + .026, -d / 2 + .004, z - .022, w / 2 - .026, d / 2 - .004, z, 'estante', r=.0012)
    gap = zs[1] - zs[0] - .03; y0 = -d / 2 + .045; a, b = -w / 2 + .035, w / 2 - .035
    fila(m, a, b, y0, zs[0], gap, .26, 'carpetas', 3, .8); fila(m, a, b, y0, zs[1], gap, .2, 'libros', 8, .72); caja_carton(m, b - .15, .0, zs[2], .28, .24, .20); fila(m, a, b - .32, y0, zs[2], gap, .2, 'libros', 21, .85); fila(m, a + .22, b, y0, zs[3], gap, .2, 'libros', 5, .8)
    if m.medio:   # un par de objetos: una caja baja y un florero
        m.caja(a, -.10, zs[3], a + .19, .10, zs[3] + .10, 'maceta', r=.006, n=2)
        with m.en(b - .16, 0, zs[4]): m.torno([(0, 0), (.042, 0), (.058, .030), (.061, .075), (.038, .135), (.027, .165), (.031, .178), (.024, .174), (0, .15)], 'maceta', 26, ang=50)
    fila(m, a, b, y0, zs[4], .3, .2, 'libros', 14, .42)
@mueble('estanteria-baja', 'Estantería baja', G, dict(cuerpo='mel-blanca', tapa='=cuerpo', estante='=cuerpo', pata='metal-negro', libro='libro', carton='papel:#b58c60'), 'biblioteca repisa cubo', dict(x=[-.02, .02], z=[-.06, .06]), contra=1, u=dict(tapa=.80))
def estbaja(m, w=.8, d=.36, h=.8):
    cuerpo(m, w, d, h); t = .018; m.caja(-t / 2, -d / 2 + .02, .078, t / 2, d / 2 - .008, h - .022, 'cuerpo', r=.001, veta='z'); zm = .435; m.caja(-w / 2 + t, -d / 2 + .02, zm, w / 2 - t, d / 2 - .008, zm + t, 'estante', r=.001); y = -d / 2 + .055
    fila(m, -w / 2 + .022, -.013, y, .078, .34, .26, 'carpetas', 4, .95); fila(m, .013, w / 2 - .022, y, .078, .34, .2, 'libros', 6, .7); fila(m, -w / 2 + .022, -.013, y, zm + t, .31, .2, 'libros', 17, .8); caja_carton(m, w / 4 - .004, 0, zm + t, .27, .24, .2)
@mueble('credenza', 'Cajonera ancha', G, {**ARM, 'tapa': 'mel-roble', 'frente': 'mel-blanca'}, 'aparador consola cajones guardar', dict(x=[-.02, .02], y=[.3, .4], z=[-.1, .1]), contra=1, u=dict(tapa=.75))
def credenza(m, w=1.2, d=.45, h=.75):
    z0 = .14; t = .018; [m.caja(sx * (w / 2 - .04) - .0125, sy * (d / 2 - .05) - .0125, 0, sx * (w / 2 - .04) + .0125, sy * (d / 2 - .05) + .0125, z0, 'pata', r=.002, veta='z') for sx in (-1, 1) for sy in (-1, 1)]; m.caja(-w / 2 + .03, -d / 2 + .04, z0 - .02, w / 2 - .03, d / 2 - .04, z0, 'pata', r=0)
    m.caja(-w / 2, -d / 2 + .0195, z0, w / 2, d / 2, h - .024, 'cuerpo', r=.001); m.caja(-w / 2, -d / 2, h - .024, w / 2, d / 2, h, 'tapa', r=.0015); H = h - .024 - z0
    for s in (-1, 1):
        for i in range(3): z = z0 + i * H / 3; x0, x1 = (-w / 2, 0) if s < 0 else (0, w / 2); m.caja(x0 + .0015, -d / 2, z + .0015, x1 - .0015, -d / 2 + .018, z + H / 3 - .0015, 'frente', r=.0012); m.medio and m.caja((x0 + x1) / 2 - .09, -d / 2 - .012, z + H / 3 - .030, (x0 + x1) / 2 + .09, -d / 2 + .001, z + H / 3 - .024, 'manija', r=.0015)
@mueble('perchero', 'Perchero de pie', G, dict(pata='metal-negro', madera='mel-roble'), 'ropa colgar abrigo entrada')
def perchero(m, h=1.72):
    m.torno([(0, 0), (.165, 0), (.17, .003), (.168, .009), (.05, .018), (.018, .024), (.0145, .05)], 'pata', 36); m.cil(0, 0, .02, h, .0135, 'pata', 16, .004)
    for k in range(6): a = k * pi / 3; z = h - .05 - (k % 2) * .16; P = [(cos(a) * .012, sen(a) * .012, z), (cos(a) * .135, sen(a) * .135, z + .075)]; m.tubo(P, .0075, 'pata', 10); m.barrido([P[1], tuple(V(*P[1]) + V(cos(a) * .012, sen(a) * .012, .008))], elipse(.030, .030, m.lados(14)), 'madera', punta=.008, ang=95)
@mueble('caja-carton', 'Caja de cartón', G, dict(carton='papel:#b58c60', cinta='plastico:#c9ab7c'), 'embalaje mudanza depósito', dict(x=[-.05, .05], z=[-.05, .05]))
def cajacarton(m): caja_carton(m, 0, 0, 0, .45, .35, .32)
@mueble('cajas-pila', 'Pila de cajas', G, dict(carton='papel:#b58c60', cinta='plastico:#c9ab7c'), 'embalaje mudanza depósito cartón')
def pila(m):
    for x, y, z, w, d, h, r in ((-.24, 0, 0, .45, .4, .32, .02), (.25, .02, 0, .48, .4, .36, -.03), (-.22, .01, .32, .42, .36, .28, -.06), (.24, 0, .36, .38, .33, .24, .09), (-.2, .0, .60, .34, .3, .22, .1)):
        with m.en(x, y, z, rz=r): caja_carton(m, 0, 0, 0, w, d, h)
@mueble('estanteria-cajas', 'Estantería metálica con cajas', G, dict(pata='metal-grafito', estante='metal-gris', carton='papel:#b58c60', cinta='plastico:#c9ab7c', caja='plastico-azul'), 'depósito rack ángulo ranurado stock', dict(x=[-.02, .02]), contra=1)
def metalica(m, w=1.2, d=.5, h=2.0, n=5):
    x, y = w / 2 - .02, d / 2 - .02; zs = [.10 + i * (h - .13) / (n - 1) for i in range(n)]
    for sx in (-1, 1):
        for sy in (-1, 1): X, Y = sx * w / 2, sy * d / 2; m.caja(X, Y, 0, X - sx * .038, Y - sy * .0025, h, 'pata', r=0, veta='z'); m.caja(X, Y, 0, X - sx * .0025, Y - sy * .038, h, 'pata', r=0, veta='z'); m.fino and [m.caja(X - sx * .024, Y + sy * .0004, z, X - sx * .014, Y, z + .018, 'goma', r=0) for z in np.arange(.06, h - .03, .075)]
    for z in zs: m.caja(-w / 2 + .003, -d / 2 + .003, z - .032, w / 2 - .003, d / 2 - .003, z, 'estante', r=.0015)
    R = np.random.default_rng(5)
    for i, z in enumerate(zs[:-1]):
        a = -w / 2 + .05; k = 0
        while a < w / 2 - .22:
            ww = float(R.uniform(.24, .40)); ww = min(ww, w / 2 - .04 - a); hh = float(R.uniform(.20, zs[1] - zs[0] - .09))
            if (i + k) % 4 == 2: m.caja(a, -.19, z, a + ww, .19, z + .17, 'caja', r=.008, n=2); m.medio and m.caja(a - .006, -.196, z + .15, a + ww + .006, .196, z + .172, 'caja', r=.004)
            elif R.random() < .9: caja_carton(m, a + ww / 2, float(R.uniform(-.03, .01)), z, ww - .012, .38, hh, etiqueta=k % 2 == 0)
            a += ww + .015; k += 1
