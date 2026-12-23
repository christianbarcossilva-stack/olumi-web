# Máquinas de patio, propias y genéricas: la reach stacker, la apiladora de vacíos y el autoelevador. x hacia adelante (la carga), y a la izquierda, z arriba.
from banco import *
from acabados import modelo

def cabina(m, x0, x1, z0, z1, w, piso=.0, ant=.0):   # cabina vidriada: zócalo de chapa, parantes, vidrios que la rodean, techo con faros, butaca, volante y consola. ant: cuánto se adelanta el vidrio de adelante arriba
    b, zv, r = w / 2, z0 + .52, .02 if m.fino else 0; m.costado([(x0, z0), (x1 - .05, z0), (x1, z0 + .1), (x1, zv), (x0, zv)], -b, b, 'maq', r=r); m.caja(x0 + .04, -b + .04, z0 + .04, x1 - .06, b - .04, z0 + .07, 'tablero', r=0)
    P = [(x0, -b), (x1, -b), (x1, b), (x0, b)]
    for i, (px, py) in enumerate(P):   # parantes
        d = ant if px == x1 else 0; m.cano([(px - math.copysign(.035, px - (x0 + x1) / 2), py - math.copysign(.035, py), zv - .02), (px - math.copysign(.035, px - (x0 + x1) / 2) + d, py - math.copysign(.035, py), z1)], .07, .07, 'negro', .012 if m.fino else 0)
    if m.medio:
        for s in (-1, 1): m.cano([((x0 + x1) / 2 - .05, s * (b - .03), zv), ((x0 + x1) / 2 - .05, s * (b - .03), z1)], .05, .05, 'negro', 0)
        for s in (-1, 1): m.caja(x0, s * b, zv - .01, x1, s * (b - .05), zv + .04, 'negro', r=0)
    g = lambda p, n: m._cose(np.array(p, float), np.tile(V(*n), (4, 1)), [(0, 1, 2, 3)], 'vidrio'); y = b - .02; k = .06
    for s in (-1, 1): g([(x0 + k, s * y, zv), (x1 - k, s * y, zv), (x1 - k + ant, s * y, z1), (x0 + k, s * y, z1)], (0, s, 0))
    g([(x1 - .02, -b + k, zv), (x1 - .02, b - k, zv), (x1 - .02 + ant, b - k, z1), (x1 - .02 + ant, -b + k, z1)], (1, 0, .1)); g([(x0 + .02, -b + k, zv), (x0 + .02, b - k, zv), (x0 + .02, b - k, z1), (x0 + .02, -b + k, z1)], (-1, 0, 0))
    m.costado(redondear([(x0 - .08, z1), (x1 + ant + .16, z1), (x1 + ant + .16, z1 + .06), (x1 + ant, z1 + .15), (x0, z1 + .15), (x0 - .08, z1 + .08)], .03, 2 if m.fino else 1), -b - .05, b + .05, 'maq', r=r)
    if not m.medio: return
    with m.en((x0 + x1) / 2 - .22, 0, z0 + .07):   # butaca y mandos
        m.caja(-.2, -.2, 0, .2, .2, .38, 'tablero', r=0); m.caja(-.26, -.26, .38, .27, .26, .52, 'interior', r=.04)
        with m.en(-.22, 0, .5, ry=-.14): m.caja(-.06, -.25, 0, .07, .25, .62, 'interior', r=.04); m.caja(-.05, -.15, .66, .05, .15, .86, 'interior', r=.03)
        for s in (-1, 1): m.caja(-.2, s * .30, .58, .24, s * .40, .66, 'tablero', r=.015)
        m.caja(.62, -.3, .1, .78, .3, .72, 'tablero', r=.03)
        with m.en(.60, 0, .84, ry=-.6): m.barrido([(.19 * cos(a), .19 * sen(a), 0) for a in np.arange(12) * pi / 6], elipse(.03, .03, 4), 'negro', cerrado=True); m.caja(-.015, -.18, -.01, .015, .18, .005, 'negro', r=0)
    for s in (-1, 1):   # faros de trabajo y espejos
        m.caja(x1 + ant + .02, s * (b - .30), z1 + .15, x1 + ant + .16, s * (b - .08), z1 + .27, 'negro', r=.012 if m.fino else 0); m.caja(x1 + ant + .16, s * (b - .285), z1 + .165, x1 + ant + .166, s * (b - .095), z1 + .255, 'faro', r=0)
        m.cano([(x1 + ant + .05, s * b, z1 - .02), (x1 + ant + .22, s * (b + .24), z1 - .05)], .03, .03, 'negro', 0); m.caja(x1 + ant + .19, s * (b + .15), z1 - .46, x1 + ant + .25, s * (b + .36), z1 - .06, 'negro', r=.02 if m.fino else 0)
    m.cil(x0 + .25, b * .55, z1 + .15, z1 + .20, .075, 'negro', 12, 0); m.torno([(.062, z1 + .20), (.062, z1 + .29), (.04, z1 + .32), (0, z1 + .325)], 'baliza', 12, cx=x0 + .25, cy=b * .55)
def baranda(m, C, z, h=.95, zona='amarillo', cada=1.1):   # caños de baranda sobre un camino en planta
    C = [np.array((*p, z), float) for p in C]
    for k in (h, h * .52): m.barrido(camino([p + V(0, 0, k) for p in C], .06, 2), elipse(.034, .034, 6 if m.fino else 4), zona, ang=95)
    for a, b in zip(C, C[1:]):
        n = max(1, int(round(np.linalg.norm(b - a) / cada)))
        for i in range(n + 1): p = a + (b - a) * i / n; m.cilen(p, p + V(0, 0, h), .017, zona, 6 if m.fino else 4, 0)
def escalera(m, x, y, z0, z1, w=.5, lado=1):   # peldaños antideslizantes con sus pasamanos, contra el costado
    n = max(2, int(round((z1 - z0) / .33)))
    for i in range(n): z = z0 + i * (z1 - z0) / n; m.caja(x - w / 2, y, z, x + w / 2, y + lado * .22, z + .03, 'alu', r=0)
    for s in (-1, 1): m.caja(x + s * w / 2 - .012, y, z0 - .04, x + s * w / 2 + .012, y + lado * .22, z1 + .02, 'negro', r=0)
def rejillas(m, x0, x1, z0, z1, y, n, lado):
    m.caja(x0, y - lado * .002, z0, x1, y + lado * .004, z1, 'hueco', r=0)
    if m.fino: [m.caja(x0 + .02, y, z0 + (i + .3) * (z1 - z0) / n, x1 - .02, y + lado * .018, z0 + (i + .75) * (z1 - z0) / n, 'negro', r=0) for i in range(n)]
def ochava(w, h, c): return [(-w / 2 + c, -h / 2), (w / 2 - c, -h / 2), (w / 2, -h / 2 + c), (w / 2, h / 2 - c), (w / 2 - c, h / 2), (-w / 2 + c, h / 2), (-w / 2, h / 2 - c), (-w / 2, -h / 2 + c)]

# ---------- reach stacker ----------
PER, ANG, BRA = V(-4.6, 0, 3.95), .331, 12.4   # perno de la pluma, inclinación y largo; la punta cae donde estuvo siempre (x 7,1 · alto 7,9)
EN = lambda d, n=0, y=0: V(PER[0] + cos(ANG) * d - sen(ANG) * n, y, PER[2] + sen(ANG) * d + cos(ANG) * n)
@modelo('reach')
def reach(m):
    f, r = m.fino, .03 if m.fino else 0; P = 'maq'
    # chasis, capó y contrapeso
    m.costado(redondear([(-6.0, .62), (2.0, .62), (2.35, .95), (2.35, 1.42), (1.9, 1.62), (-6.0, 1.62)], .06, 1), -.98, .98, P, r=r); m.caja(-5.3, -1.12, .52, 2.1, 1.12, .66, 'chasis', r=0)
    m.costado(redondear([(-5.35, 1.6), (-2.62, 1.6), (-2.62, 2.42), (-2.95, 2.72), (-5.35, 2.72)], .08, 2), -1.02, 1.02, P, r=.04 if f else 0, n=2)
    C = redondear([(-5.30, .50), (-5.30, 2.62), (-5.60, 2.92), (-6.45, 2.92), (-6.86, 2.52), (-6.96, 1.30), (-6.74, .50)], [.02, .05, .12, .18, .30, .4, .1], 3 if f else 1); m.costado(C, -1.48, 1.48, P, r=.07 if f else 0, n=3)
    for s in (-1, 1):
        rejillas(m, -4.95, -3.05, 1.82, 2.52, s * 1.02, 9, s)
        if m.medio:
            m.caja(-6.92, s * 1.05, 2.0, -6.80, s * 1.38, 2.34, 'negro', r=.01 if f else 0); m.caja(-6.935, s * 1.09, 2.18, -6.915, s * 1.34, 2.31, 'stop', r=0); m.caja(-6.935, s * 1.09, 2.04, -6.915, s * 1.34, 2.14, 'giro', r=0)
        if f:
            for x in (-6.4, -5.65):
                for z in (.85, 2.35): m.cilen((x, s * 1.475, z), (x, s * 1.505, z), .045, 'negro', 6, 0)   # bulones del contrapeso
    if m.medio: m.caja(-7.0, -.5, .62, -6.72, .5, 1.02, 'chasis', r=.03); m.cil(-6.90, 0, .98, 1.18, .05, 'acero', 10, 0)
    # ejes, ruedas y guardabarros
    m.cilen((1.3, -1.9, .86), (1.3, 1.9, .86), .26, 'chasis', 14, .04); m.cilen((-4.55, -1.2, .74), (-4.55, 1.2, .74), .13, 'chasis', 10, 0)
    with m.espejo(1):
        m.rueda(1.3, 1.97, z=.86, R=.86, an=.56, tipo='trasera', doble=.64, rl=.36, zona=P); m.rueda(-4.55, 1.30, z=.74, R=.74, an=.50, tipo='libre', rl=.32, zona=P)
        t = np.radians(np.linspace(8, 172, (13, 8, 4)[m.q])); m.barrido([(1.3 + 1.02 * cos(a), 1.66, .86 + 1.02 * sen(a)) for a in t], [(-.66, 0), (.66, 0), (.66, .03), (-.66, .03)], P, arriba=(1, 0, 0), ang=30)
        t = np.radians(np.linspace(20, 160, (11, 7, 4)[m.q])); m.barrido([(-4.55 + .86 * cos(a), 1.32, .74 + .86 * sen(a)) for a in t], [(-.30, 0), (.30, 0), (.30, .025), (-.30, .025)], P, arriba=(1, 0, 0), ang=30)
        if m.medio: m.caja(-3.5, .98, 1.56, .28, 1.62, 1.62, 'chapaR', r=0)   # pasarelas a los lados de la cabina
    if m.medio:
        escalera(m, -2.95, 1.62, .55, 1.6, .6, 1); escalera(m, -2.95, -1.62, .55, 1.6, .6, -1); baranda(m, [(-3.45, 1.58), (-3.45, 1.08)], 1.62); baranda(m, [(-2.55, 1.58), (.2, 1.58)], 1.62); baranda(m, [(-2.55, -1.58), (.2, -1.58)], 1.62); m.caja(-1.9, -1.58, .66, -.2, -1.0, 1.45, 'negro', r=.03); m.caja(-1.9, 1.0, .66, -.2, 1.58, 1.45, 'negro', r=.03)
        m.cilen((-3.1, -.72, 2.7), (-3.1, -.72, 3.55), .085, 'galva', 12, 0); m.cilen((-3.1, -.72, 3.5), (-3.24, -.72, 3.72), .07, 'galva', 10, 0)
    cabina(m, -2.35, -.35, 1.72, 3.72, 1.62, ant=-.12)
    # torre: las dos chapas que sostienen el perno, pluma de dos tramos con su bandeja de mangueras
    for s in (-1, 1): m.costado(redondear([(-5.25, 1.6), (-3.55, 1.6), (-4.10, 3.95), (-4.25, 4.28), (-4.95, 4.28), (-5.15, 3.95)], .12, 2 if f else 1), s * .50, s * .62, P, r=.012 if f else 0)
    m.cilen(PER - V(0, .72, 0), PER + V(0, .72, 0), .17, 'acero', 16, .02)
    m.barrido([EN(-.65), EN(8.3)], ochava(.86, 1.04, .13) if m.medio else rr(.86, 1.04, 0), P, arriba=(0, 0, 1), ang=30); m.barrido([EN(8.0), EN(BRA + .2)], ochava(.66, .80, .10) if m.medio else rr(.66, .8, 0), 'maqO', ang=30)
    if m.medio:
        m.barrido([EN(7.86), EN(8.36)], ochava(.94, 1.12, .14), P, ang=30); m.barrido([EN(3.9), EN(4.7)], ochava(.90, 1.08, .135), P, ang=30)
        m.barrido([EN(.6, .56), EN(8.2, .56)], rr(.42, .06, 0), 'negro')
        for y in (-.15, -.05, .05, .15): m.barrido([EN(.6, .61, y), EN(8.2, .61, y)], elipse(.05, .05, 6 if f else 4), 'junta', ang=95)
        for d in (2.6, 6.2): m.caja(*(EN(d, .52) - V(.05, .32, 0)), *(EN(d, .52) + V(.09, -.12, .16)), 'faro', r=0)
        for y in (-.24, .24): m.tubo(curva([EN(8.2, .6, y * .6), EN(10.0, .95, y), EN(11.8, .62, y * 1.4), EN(12.6, -.35, y * 1.6), V(7.3, y * 1.2, 6.3)], (14, 7)[m.q]), .032, 'junta', 5)
    for s in (-1, 1): m.cilindro((-.05, s * .80, 1.72), EN(5.2, -.42, s * .80), .15, 'negro', ojo=.14)
    B = EN(5.2, -.42); m.cilen(B - V(0, .96, 0), B + V(0, .96, 0), .085, 'acero', 12, .01); [m.costado([(B[0] - .26, B[2] + .22), (B[0] + .22, B[2] + .36), (B[0] + .12, B[2] - .16), (B[0] - .12, B[2] - .18)], s * .44, s * .52, P, r=0) for s in (-1, 1)]   # el eje que une los dos cilindros con la pluma
    # cabezal: rotador colgado de la punta y el spreader atravesado que toma el contenedor de arriba
    T = EN(BRA); X, Zt = 7.12, 5.24; m.costado(redondear([(T[0] - .55, T[2] - .55), (T[0] + .45, T[2] - .55), (T[0] + .5, T[2] + .3), (T[0] - .3, T[2] + .5), (T[0] - .65, T[2] + .1)], .1, 2 if f else 1), -.42, .42, 'maqO', r=.02 if f else 0); m.cilen(T - V(0, .56, 0), T + V(0, .56, 0), .12, 'acero', 12, .01)
    m.costado([(X - .30, 6.35), (X + .30, 6.35), (X + .22, T[2] - .3), (X - .22, T[2] - .3)], -.30, .30, P, r=.02 if f else 0); m.cil(X, 0, 6.02, 6.36, .56, 'chasis', 24, .02); m.cil(X, 0, 5.90, 6.04, .66, 'acero', 24, .01)
    spreader(m, X, Zt, 'z')
    if m.medio: [m.cilindro((X, s * .40, 6.18), (X, s * 1.30, 5.80), .05, 'negro') for s in (-1, 1)]
def spreader(m, X, Zt, eje):   # viga del medio, brazos telescópicos hasta 40 pies, cabezales con sus guías y las trabas en las cuatro esquinas. Zt: arriba del contenedor
    c, f = 'amarillo', m.fino; z0, z1 = Zt + .16, Zt + .56
    m.caja(X - .62, -1.35, z0, X + .62, 1.35, z1 + .06, c, r=.02 if f else 0)
    for s in (-1, 1):
        m.caja(X + s * .20, -3.1, z0 + .04, X + s * .52, 3.1, z1, c, r=.012 if f else 0); m.caja(X + s * .25, -5.86, z0 + .09, X + s * .47, 5.86, z1 - .05, 'chasis', r=0)
        for y in (-1, 1):
            m.caja(X + s * 1.13 - .11, y * 5.99 - .10, Zt + .02, X + s * 1.13 + .11, y * 5.99 + .10, Zt + .20, 'chasis', r=0)
            if f: m.cil(X + s * 1.13, y * 5.99, Zt - .05, Zt + .03, .045, 'acero', 8, 0); m.costado([(X + s * 1.22, Zt + .3), (X + s * 1.30, Zt + .3), (X + s * 1.44, Zt - .02), (X + s * 1.40, Zt - .04)], y * 5.6 - .14, y * 5.6 + .14, c, r=0)
    for y in (-1, 1): m.caja(X - 1.22, y * 5.99 - .13, Zt + .14, X + 1.22, y * 5.99 + .13, z1 + .02, c, r=.015 if f else 0)
    if m.medio:
        for y in (-1, 1): m.cilindro((X, y * .4, z1 + .16), (X, y * 5.2, z1 + .10), .05, 'negro', f=.5)
        for s in (-1, 1): m.caja(X + s * .56, -.24, z0 + .1, X + s * .66, .24, z1 - .06, 'faro', r=0)

# ---------- apiladora de vacíos ----------
@modelo('apiladora')
def apiladora(m):
    f, P, r = m.fino, 'maq', .03 if m.fino else 0
    m.costado(redondear([(-2.9, .58), (1.75, .58), (1.95, .8), (1.95, 1.45), (.6, 1.45), (.45, 1.30), (-2.9, 1.30)], .05, 1), -.82, .82, P, r=r)
    C = redondear([(-2.30, .46), (-2.30, 1.95), (-2.55, 2.12), (-2.98, 2.12), (-3.22, 1.80), (-3.24, .80), (-3.08, .46)], [.02, .04, .1, .16, .25, .3, .08], 3 if f else 1); m.costado(C, -1.38, 1.38, P, r=.07 if f else 0, n=3)
    m.costado(redondear([(-2.32, 1.28), (-.95, 1.28), (-.95, 1.95), (-1.15, 2.08), (-2.32, 2.08)], .06, 2), -.92, .92, P, r=.035 if f else 0, n=2)
    for s in (-1, 1):
        rejillas(m, -2.15, -1.15, 1.42, 1.92, s * .92, 7, s)
        if m.medio: m.caja(-3.245, s * .92, 1.42, -3.19, s * 1.26, 1.62, 'stop', r=0); m.caja(-3.25, s * .70, 1.42, -3.195, s * .90, 1.62, 'giro', r=0)
    if m.medio: m.caja(-3.30, -.3, .56, -3.05, .3, .86, 'chasis', r=.02); m.cilen((-1.9, .55, 2.05), (-1.9, .55, 3.0), .07, 'galva', 12, 0); m.cilen((-1.9, .55, 2.96), (-2.02, .55, 3.14), .06, 'galva', 10, 0)
    m.cilen((1.5, -1.2, .76), (1.5, 1.2, .76), .2, 'chasis', 14, .03); m.cilen((-2.4, -1.0, .62), (-2.4, 1.0, .62), .11, 'chasis', 10, 0)
    with m.espejo(1):
        m.rueda(1.5, 1.62, z=.76, R=.76, an=.42, tipo='trasera', doble=.48, rl=.34, zona=P); m.rueda(-2.4, 1.12, z=.62, R=.62, an=.40, tipo='libre', rl=.28, zona=P)
        t = np.radians(np.linspace(35, 172, (11, 7, 4)[m.q])); m.barrido([(1.5 + .90 * cos(a), 1.38, .76 + .90 * sen(a)) for a in t], [(-.48, 0), (.48, 0), (.48, .025), (-.48, .025)], P, arriba=(1, 0, 0), ang=30)
        if m.medio: m.caja(-1.9, .82, 1.26, .62, 1.36, 1.31, 'chapaR', r=0); m.caja(-1.1, .84, .62, .40, 1.34, 1.18, 'negro', r=.03)
    if m.medio: escalera(m, -1.45, 1.36, .5, 1.28, .5, 1); baranda(m, [(-1.15, 1.32), (.58, 1.32)], 1.31); escalera(m, -.62, .92, 1.34, 2.1, .5, 1); baranda(m, [(-1.15, -1.32), (.58, -1.32)], 1.31)
    m.caja(-.95, -.78, 1.30, .72, .78, 2.12, P, r=r); cabina(m, -1.0, .80, 2.12, 4.10, 1.62, ant=.10)
    # mástil de dos tramos: columnas doble U, travesaños, cilindros, cadenas y mangueras
    X0, X1 = 2.10, 2.34; arr = 16.0
    for s in (-1, 1):
        m.perfil_u([(X0, s * .74, .42), (X0, s * .74, 9.4)], .30, .13, 'chasis', e=.03, lado=s, arriba=(1, 0, 0)); m.perfil_u([(X0 + .02, s * .60, 6.9), (X0 + .02, s * .60, arr)], .24, .11, 'negro', e=.026, lado=s, arriba=(1, 0, 0))
        m.cilen((X0 - .06, s * .40, .6), (X0 - .06, s * .40, 8.9), .085, 'negro', 12, 0); m.cilen((X0 - .06, s * .40, 8.8), (X0 - .06, s * .40, arr - .35), .05, 'cromo', 10, 0)
        if m.medio: m.barrido([(X0 + .06, s * .22, 1.0), (X0 + .06, s * .22, arr - .3)], rr(.05, .02, 0), 'acero'); m.cilindro((.72, s * .52, 1.62), (X0 - .08, s * .60, 2.75), .075, 'negro', ojo=.09)
    for z in ((.55, 2.2, 4.4, 6.6, 9.3) if m.medio else (.55, 9.3)): m.caja(X0 - .14, -.80, z - .09, X0 - .02, .80, z + .09, 'chasis', r=0)
    for z in ((7.3, 10.4, 13.2, arr - .1) if m.medio else (arr - .1,)): m.caja(X0 - .12, -.62, z - .07, X0, .62, z + .07, 'negro', r=0)
    if f: m.tubo(curva([(X0 - .02, .05, 9.2), (X0 - .2, .05, 11.5), (X0 - .04, .05, arr - .4)], 8), .03, 'junta', 5)
    # carro y cabezal lateral que toma el contenedor de arriba, por el lado de la máquina
    Zt, XC = 12.45, 4.36; m.caja(X1 - .02, -.70, Zt - 1.5, X1 + .16, .70, Zt + .25, 'chasis', r=.02 if f else 0); m.caja(X1 + .14, -1.5, Zt - .16, X1 + .50, 1.5, Zt + .30, 'amarillo', r=.02 if f else 0)
    m.caja(X1 + .18, -3.4, Zt - .08, X1 + .46, 3.4, Zt + .22, 'amarillo', r=.012 if f else 0); m.caja(X1 + .23, -5.95, Zt - .03, X1 + .41, 5.95, Zt + .17, 'chasis', r=0)
    for y in (-1, 1):
        m.caja(X1 + .16, y * 5.99 - .12, Zt - .30, X1 + .55, y * 5.99 + .12, Zt + .26, 'amarillo', r=.012 if f else 0); m.caja(X1 + .5, y * 5.99 - .09, Zt + .01, XC - 1.0, y * 5.99 + .09, Zt + .14, 'chasis', r=0)
        if m.medio: m.caja(X1 + .16, y * 1.1 - .06, Zt - 2.5, X1 + .60, y * 1.1 + .06, Zt - .1, 'amarillo', r=0); m.cilindro((X1 + .32, y * .3, Zt + .34), (X1 + .32, y * 5.4, Zt + .24), .045, 'negro', f=.5)

# ---------- autoelevador ----------
@modelo('autoelevador')
def autoelevador(m):
    f, P = m.fino, 'maq'; r = .02 if f else 0
    ar = np.radians(np.linspace(202, 8, 9 if f else 5)); C = np.vstack([redondear([(-.60, .36), (-.60, .86), (-.80, .98), (-1.14, .98), (-1.36, .74), (-1.40, .40), (-1.34, .20)], [0, .05, .1, .12, .2, .2, 0], 4 if f else 1), [(-.96 + .335 * cos(a), .27 + .335 * sen(a)) for a in ar]]); m.costado(C, -.56, .56, P, r=.045 if f else 0, n=2)
    m.costado(redondear([(-.66, .20), (.62, .20), (.92, .34), (.92, .62), (.70, .62), (.52, .34), (.10, .34), (-.04, .86), (-.66, .90)], .035, 2 if f else 1), -.50, .50, P, r=r); m.caja(-.02, -.48, .33, .56, .48, .355, 'negro', r=0)
    m.costado(redondear([(.62, .5), (.92, .5), (.86, 1.02), (.74, 1.06), (.60, .86)], .04, 2 if f else 1), -.46, .46, 'negro', r=.015 if f else 0)
    with m.espejo(1):
        m.rueda(.70, .50, z=.335, R=.335, an=.22, tipo='trasera', rl=.17, zona=P, tuercas=6); m.rueda(-.96, .47, z=.27, R=.27, an=.17, tipo='libre', rl=.13, zona=P, tuercas=5)
        t = np.radians(np.linspace(10, 175, (9, 6, 4)[m.q])); m.barrido([(.70 + .40 * cos(a), .52, .335 + .40 * sen(a)) for a in t], [(-.12, 0), (.12, 0), (.12, .016), (-.12, .016)], 'negro', arriba=(1, 0, 0), ang=30)
        # techo protector: parantes y barrotes
        m.cano(camino([(.80, .47, .98), (.42, .47, 2.12), (-.72, .47, 2.16), (-.98, .47, .95)], .12, 3 if f else 1), .06, .05, 'negro', .01 if f else 0)
        if m.medio: m.caja(.44, .36, 1.84, .54, .50, 1.98, 'negro', r=.01); m.caja(.54, .372, 1.852, .546, .488, 1.968, 'faro', r=0); m.caja(-1.37, .34, .80, -1.33, .50, .90, 'stop', r=0)
    for x in np.linspace(.32, -.66, (8, 5, 2)[m.q]): m.caja(x - .018, -.46, 2.12, x + .018, .46, 2.15, 'negro', r=0)
    if m.medio:
        m.caja(-.62, -.26, .90, -.10, .26, 1.02, 'interior', r=.03)
        with m.en(-.60, 0, 1.0, ry=-.16): m.caja(-.05, -.24, 0, .06, .24, .50, 'interior', r=.035)
        m.tubo([(.70, 0, .95), (.44, 0, 1.24)], .028, 'negro', 6)
        with m.en(.43, 0, 1.25, ry=-.72): m.barrido([(.16 * cos(a), .16 * sen(a), 0) for a in np.arange(12) * pi / 6], elipse(.026, .026, 4), 'negro', cerrado=True); m.caja(-.012, -.15, -.008, .012, .15, .004, 'negro', r=0)
        for y in (.10, .18, .26): m.cilen((.70, y, 1.0), (.62, y, 1.20), .009, 'acero', 5, 0); m.cilen((.63, y, 1.19), (.615, y, 1.23), .017, 'negro', 6, 0)
        m.cilen((-1.02, -.32, 1.12), (-1.02, .34, 1.12), .155, 'galva', 16, .04); m.caja(-1.14, -.2, .97, -.90, -.14, 1.0, 'negro', r=0); m.caja(-1.14, .16, .97, -.90, .22, 1.0, 'negro', r=0)   # la garrafa
        m.cil(-.70, .36, 2.16, 2.20, .05, 'negro', 10, 0); m.torno([(.042, 2.20), (.042, 2.27), (0, 2.295)], 'baliza', 10, cx=-.70, cy=.36)
    # mástil, carro con respaldo y uñas
    for s in (-1, 1):
        m.perfil_u([(1.02, s * .37, .10), (1.02, s * .37, 2.10)], .13, .055, 'chasis', e=.014, lado=s, arriba=(1, 0, 0)); m.perfil_u([(1.05, s * .30, .12), (1.05, s * .30, 2.16)], .10, .045, 'negro', e=.012, lado=s, arriba=(1, 0, 0))
        if m.medio: m.cilen((.96, s * .24, .2), (.96, s * .24, 1.75), .032, 'negro', 8, 0); m.cilen((.96, s * .24, 1.7), (.96, s * .24, 2.08), .02, 'cromo', 8, 0)
        m.costado([(1.16, .16), (1.205, .16), (1.205, .74), (1.16, .74)], s * .28 - .055, s * .28 + .055, 'chasis', r=0); m.costado([(1.16, .10), (2.30, .10), (2.30, .112), (1.205, .15), (1.16, .16)], s * .28 - .055, s * .28 + .055, 'chasis', r=0)
    for z in (.22, .66): m.caja(1.11, -.52, z - .045, 1.16, .52, z + .045, 'negro', r=0)
    for z in ((.6, 1.35, 2.06) if m.medio else (2.06,)): m.caja(.97, -.37, z - .03, 1.0, .37, z + .03, 'chasis', r=0)
    if m.medio:
        m.caja(1.12, -.52, 1.28, 1.15, .52, 1.32, 'negro', r=0)
        for y in np.linspace(-.50, .50, 6): m.caja(1.12, y - .012, .70, 1.145, y + .012, 1.30, 'negro', r=0)
