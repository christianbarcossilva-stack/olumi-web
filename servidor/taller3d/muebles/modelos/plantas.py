# Plantas de interior: cada hoja es una superficie con su forma, su pliegue y su caída; el dibujo sale de la lámina «hojas».
from taller import *
from catalogo import mueble
P = 'Plantas y decoración'
FORMA = dict(lira=([0, .08, .3, .5, .72, .9, 1], [.05, .30, .62, .70, 1, .72, .06]), corazon=([0, .06, .22, .5, .8, 1], [.10, .72, 1, .82, .38, .02]), cinta=([0, .1, .6, .85, 1], [.75, .9, 1, .7, .03]), palma=([0, .12, .4, .8, 1], [.30, .85, 1, .55, .02]), oval=([0, .15, .45, .8, 1], [.12, .72, 1, .62, .03]), gota=([0, .3, .7, .9, 1], [.45, .8, 1, .7, .05]))
CEL = dict(lira=0, corazon=1, cinta=2, palma=3, oval=4, dracena=5, gota=7)
def hoja(m, base, rumbo, sube, L, W, forma, cel=None, cae=1.0, pliegue=.18, nu=2, nv=5, tuerce=0, ondea=0):
    """rumbo: hacia dónde apunta (giro en el piso); sube: ángulo de arranque; cae: cuánto se dobla hacia abajo en todo el largo (radianes)"""
    nu, nv = (nu, nv) if m.fino else (max(1, nu // 2) * (1 if nu == 1 else 1), max(2, nv // 2)) if m.medio else (1, 2); X, Y = FORMA[forma]; c = CEL[cel or forma]; t = np.linspace(0, 1, nv + 1); p = np.array(base, float); f = V(cos(rumbo), sen(rumbo), 0); lado0 = V(-sen(rumbo), cos(rumbo), 0); G, U = [], []; a = sube; dl = L / nv
    if nu == 1 and m.fino: nu = 2
    for i, v in enumerate(t):
        if i: am = a - cae * (v - .5 / nv) ** 1.0; p = p + (f * cos(am) + V(0, 0, 1) * sen(am)) * dl
        an = a - cae * v; d = f * cos(an) + V(0, 0, 1) * sen(an); tw = tuerce * v; n0 = np.cross(d, lado0) * -1; n0 = n0 if n0[2] >= 0 or abs(sen(an)) > .9 else -n0; lado = lado0 * cos(tw) + n0 * sen(tw); n = np.cross(lado, d); n = n / np.linalg.norm(n); w = W / 2 * np.interp(v, X, Y); fila = []; fu = []
        for j in range(nu + 1): u = 2 * j / nu - 1; fila.append(p + lado * u * w * cos(pliegue * abs(u)) + n * abs(u) * w * sen(pliegue) * -1 * -1 + n * ondea * w * sen(v * 19 + u * 2) * abs(u)); fu.append(((c + .5 + .485 * u) / 8, .004 + .992 * v))
        G.append(fila); U.append(fu)
    m.rejilla(np.array(G), 'hoja', uv=np.array(U))
def tallo(m, C, r, zona='tallo', lados=7): m.tubo(np.array(C), 1, zona, lados, escala=np.linspace(r[0], r[1], len(C)).reshape(-1, 1), tapas=False) if m.medio or r[0] > .008 else None
def corteza(m, C, r0, r1, lados=9):   # tronco con el dibujo de la corteza
    n0 = len(m.partes); m.barrido(np.array(C), elipse(2, 2, m.lados(lados)), 'corteza', escala=np.linspace(r0, r1, len(C)).reshape(-1, 1), tapas=False, ang=95); v, n, uv, f, z = m.partes[n0]; m.partes[n0] = (v, n, np.column_stack([(6 + .06 + .88 * ((uv[:, 1] - uv[:, 1].min()) / max(1e-6, np.ptp(uv[:, 1])))) / 8, ((uv[:, 0] - uv[:, 0].min()) / .5) % .98 + .01]), f, z)
def maceta(m, r, h, forma='cono', zona='maceta', pie=0):   # con espesor, borde y tierra adentro
    e = .012; z = pie
    pf = {'cono': [(0, z), (r * .72 - .006, z), (r * .72, z + .006), (r - .002, z + h - .004), (r, z + h), (r - e, z + h), (r - e - .004, z + h - .03)], 'recta': [(0, z), (r - .012, z), (r, z + .012), (r, z + h - .004), (r - .004, z + h), (r - e, z + h), (r - e, z + h - .03)], 'panza': [(0, z), (r * .62, z), (r * .80, z + h * .16), (r * .98, z + h * .45), (r, z + h * .62), (r * .94, z + h * .85), (r * .86, z + h), (r * .86 - e, z + h), (r * .84, z + h - .04)]}[forma]
    m.torno(pf, zona, 40, ang=40); rt = {'cono': r - e - .003, 'recta': r - e, 'panza': r * .84}[forma]; m.torno([(rt + .002, z + h - .032), (rt * .5, z + h - .024), (0, z + h - .020)], 'tierra', 20)
    if pie:   # soporte de madera de cuatro patas
        for k in range(4): a = pi / 4 + k * pi / 2; R_ = r * (.78 if forma != 'cono' else .80); m.barrido([(cos(a) * (R_ + .02), sen(a) * (R_ + .02), z + h * .42), (cos(a) * (R_ + .035), sen(a) * (R_ + .035), .002)], elipse(.024, .024, m.lados(10)), 'madera', ang=95)
        for k in range(2): a = pi / 4 + k * pi / 2; m.barrido([(-cos(a) * (r * .8), -sen(a) * (r * .8), z - .012), (cos(a) * (r * .8), sen(a) * (r * .8), z - .012)], rr(.022, .022, .003, 1), 'madera')
    return z + h - .022
Z = dict(maceta='plastico-blanco', tierra='tierra', tallo='plastico:#5d7a3f', corteza='hoja')
@mueble('planta-ficus', 'Ficus lira', P, {**Z, 'madera': 'mel-roble'}, 'árbol interior maceta grande living', follaje=True)
def ficus(m):
    z = maceta(m, .19, .30, 'recta', pie=.13); R = np.random.default_rng(4); C = curva([(0, 0, z), (.02, .01, z + .35), (-.015, .02, z + .75), (.03, -.01, z + 1.15), (.02, .0, z + 1.35)], 14 if m.fino else 6); corteza(m, C, .014, .008)
    H = lambda t: np.array([np.interp(t, np.linspace(0, 1, len(C)), C[:, k]) for k in range(3)]); N = 38 if m.medio else 24
    for i in range(N):
        t = .30 + .70 * i / (N - 1); a = i * 2.39996 + R.uniform(-.25, .25); g = 1 - .35 * max(0, (t - .75) / .25); L = R.uniform(.27, .36) * g; p = H(t); q = p + V(cos(a), sen(a), .8) * .045; m.fino and tallo(m, [p, q], (.004, .003), lados=5); hoja(m, q, a, .80 + .60 * (t - .3) + R.uniform(-.18, .18), L, L * .64, 'lira', cae=1.35 - .55 * t + R.uniform(-.2, .2), pliegue=.34, nu=4, nv=6, tuerce=R.uniform(-.3, .3), ondea=.05)
@mueble('planta-sansevieria', 'Lengua de suegra', P, {**Z, 'maceta': 'metal-grafito'}, 'sansevieria planta interior oficina', follaje=True)
def sansevieria(m, n=17, r=.15, alto=.30, esc=1.0, semilla=2, x0=0):
    z = maceta(m, r, alto, 'recta'); R = np.random.default_rng(semilla)
    for i in range(n if m.medio else int(n * .7)): a = i * 2.39996; q = .72 * r * math.sqrt((i + .5) / n); L = R.uniform(.55, .98) * esc * (1 - .35 * q / r); hoja(m, (cos(a) * q, sen(a) * q, z - .01), a + R.uniform(-.5, .5), 1.49 - .22 * q / r, L, R.uniform(.058, .074) * esc ** .5, 'cinta', cae=R.uniform(.0, .16), pliegue=.42, nu=2, nv=8, tuerce=R.uniform(-1.1, 1.1))
@mueble('planta-palma', 'Palma areca', P, {**Z, 'maceta': 'loza:#6f7a70'}, 'palmera kentia planta interior grande', follaje=True)
def palma(m):
    z = maceta(m, .20, .34, 'panza'); R = np.random.default_rng(9); N = 11 if m.medio else 8
    for i in range(N):
        a = i * 2.39996 + .3; L = R.uniform(.95, 1.40) * (1 - .18 * (i % 3 == 0)); inc = .06 + .26 * (i / N) + R.uniform(-.03, .05); k = 9; C = []; p = V(cos(a) * .05, sen(a) * .05, z); an = pi / 2 - inc
        for j in range(k + 1): C.append(p.copy()); an -= (.030 + .115 * (j / k) ** 1.6) * (1.2 - .3 * (i % 2)); p = p + V(cos(a) * cos(an), sen(a) * cos(an), sen(an)) * L / k
        C = np.array(C); tallo(m, C if m.fino else C[::3], (.0065, .002), lados=6); nl = 17 if m.fino else 8 if m.medio else 5; D = np.gradient(C, axis=0)
        for j in range(nl):
            t = .30 + .69 * j / (nl - 1); p = np.array([np.interp(t, np.linspace(0, 1, k + 1), C[:, q]) for q in range(3)]); d = uni(np.array([np.interp(t, np.linspace(0, 1, k + 1), D[:, q]) for q in range(3)])); el = math.asin(np.clip(d[2], -1, 1)); s_ = sen(pi * (.12 + .86 * j / (nl - 1))) ** .7; ab = .95 - .55 * j / nl
            for s in (-1, 1): hoja(m, p, a + s * ab, el * .55 + .28, .30 * s_ + .05, (.030 if m.fino else .055), 'palma', cae=.95, pliegue=.5, nu=2 if m.fino else 1, nv=3)
@mueble('planta-zamioculca', 'Zamioculca', P, {**Z, 'maceta': 'plastico-blanco'}, 'zz planta interior oficina recepción', follaje=True)
def zamioculca(m, n=13, r=.155, alto=.27, semilla=6):
    z = maceta(m, r, alto, 'cono'); R = np.random.default_rng(semilla)
    for i in range(n if m.medio else int(n * .7)):
        a = i * 2.39996; L = R.uniform(.42, .66); inc = R.uniform(.05, .42); k = 7; C = []; p = V(cos(a) * r * .45 * (i / n), sen(a) * r * .45 * (i / n), z - .01); an = pi / 2 - inc
        for j in range(k + 1): C.append(p.copy()); an -= .02 + .085 * (j / k); p = p + V(cos(a) * cos(an), sen(a) * cos(an), sen(an)) * L / k
        C = np.array(C); tallo(m, C if m.fino else C[::3], (.0085, .003), lados=6); nl = 9 if m.fino else 5 if m.medio else 3
        for j in range(nl):
            t = .28 + .70 * j / (nl - 1); p = np.array([np.interp(t, np.linspace(0, 1, k + 1), C[:, q]) for q in range(3)])
            for s in (-1, 1): hoja(m, p, a + s * (1.15 - .7 * j / nl) + R.uniform(-.12, .12), .75 - .25 * j / nl, (.095 - .025 * j / nl) * (1 if m.fino else 1.5), .044 * (1 if m.fino else 1.6), 'oval', cae=.45, pliegue=.32, nu=2, nv=3)
@mueble('planta-dracena', 'Drácena', P, {**Z, 'maceta': 'loza:#c9c4b8'}, 'planta alta interior marginata maceta', follaje=True)
def dracena(m):
    z = maceta(m, .20, .33, 'cono'); R = np.random.default_rng(12)
    for (x, y, h, n, dx, dy) in ((-.03, .02, .82, 40, -.05, .03), (.045, -.02, .52, 32, .07, -.04), (.0, .06, .30, 22, .02, .07)):
        C = curva([(x, y, z), (x + dx * .3, y + dy * .3, z + h * .45), (x + dx, y + dy, z + h)], 8 if m.fino else 4); corteza(m, C, .013, .010, 8)
        for i in range(n if m.fino else n // 2): a = i * 2.39996 + x * 9; t = i / n; hoja(m, C[-1] + V(0, 0, -.05 + .09 * t), a, .35 + 1.05 * t ** 1.3, R.uniform(.24, .33) * (1 - .2 * t), .019 if m.fino else .03, 'cinta', 'dracena', cae=1.35 - .9 * t, pliegue=.35, nu=2 if m.fino else 1, nv=5)
@mueble('planta-potus', 'Potus colgante', P, {**Z, 'maceta': 'loza:#b9674a'}, 'enredadera planta repisa estante', follaje=True, ap='mesa')
def potus(m):
    z = maceta(m, .075, .125, 'cono'); R = np.random.default_rng(3)
    for i in range(16 if m.medio else 10): a = i * 2.39996; hoja(m, (cos(a) * .03, sen(a) * .03, z), a, R.uniform(.35, 1.15), R.uniform(.09, .13), .078, 'corazon', cae=1.5, pliegue=.28, nu=2, nv=5)
    for a, L in ((.4, .15), (2.3, .12), (4.4, .18)):   # guías que cuelgan por el costado
        C = curva([(cos(a) * .04, sen(a) * .04, z), (cos(a) * .085, sen(a) * .085, z + .03), (cos(a) * .115, sen(a) * .115, z - .02), (cos(a) * .125, sen(a) * .125, max(.012, z - L * .5)), (cos(a) * (.15 + max(0, L - z)), sen(a) * (.15 + max(0, L - z)), .012)], 12 if m.fino else 5); tallo(m, C, (.0022, .0014), lados=5)
        for j in range(2, len(C), 2 if m.fino else 1): hoja(m, C[j], a + (1.1 if j % 4 else -1.1), .3, .085, .066, 'corazon', cae=1.2, pliegue=.25, nu=2, nv=4)
@mueble('suculenta', 'Suculenta', P, {**Z, 'maceta': 'laminado:#a7a59f'}, 'planta chica escritorio cactus', follaje=True, ap='mesa')
def suculenta(m):
    z = maceta(m, .048, .062, 'recta'); n = 30 if m.fino else 16
    for i in range(n): t = i / n; a = i * 2.39996; hoja(m, (cos(a) * .010 * (1 - t), sen(a) * .010 * (1 - t), z + .004 + .018 * t), a, .15 + 1.15 * t, .052 * (1 - .62 * t), .024 * (1 - .5 * t), 'gota', cae=-.5, pliegue=.45, nu=2, nv=3)
@mueble('jardinera', 'Jardinera divisoria', P, {**Z, 'maceta': 'mel-blanca', 'pata': 'metal-negro'}, 'separador plantas oficina cantero', dict(), follaje=True)
def jardinera(m, w=1.2, d=.34, h=.62):
    m.caja(-w / 2 + .03, -d / 2 + .03, 0, w / 2 - .03, d / 2 - .03, .05, 'pata', r=0); m.caja(-w / 2, -d / 2, .05, w / 2, -d / 2 + .018, h, 'maceta', r=.0012); m.caja(-w / 2, d / 2 - .018, .05, w / 2, d / 2, h, 'maceta', r=.0012); m.caja(-w / 2, -d / 2 + .018, .05, -w / 2 + .018, d / 2 - .018, h, 'maceta', r=.0012, veta='y'); m.caja(w / 2 - .018, -d / 2 + .018, .05, w / 2, d / 2 - .018, h, 'maceta', r=.0012, veta='y'); m.caja(-w / 2 + .018, -d / 2 + .018, h - .06, w / 2 - .018, d / 2 - .018, h - .035, 'tierra', r=0); R = np.random.default_rng(31)
    for i in range(54 if m.fino else 36 if m.medio else 24): x = -w / 2 + .07 + (w - .14) * ((i * .618034) % 1); y = R.uniform(-.10, .10); hoja(m, (x, y, h - .04), R.uniform(0, 6.28), 1.42, R.uniform(.38, .68), R.uniform(.052, .066), 'cinta', cae=R.uniform(0, .2), pliegue=.42, nu=2, nv=6, tuerce=R.uniform(-1, 1))
