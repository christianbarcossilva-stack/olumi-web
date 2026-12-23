# Cocina y comedor.
from taller import *
from catalogo import mueble, est
from modelos.guardado import tirador
K = 'Cocina y comedor'
BM = dict(cuerpo='mel-blanca', frente='mel-blanca', mesada='granito', manija='metal-negro', zocalo='metal-grafito')
E_BM = dict(x=[-.02, .02], z=[-.12, .12])
def barra_h(m, x0, x1, z, y): m.caja(x0, y - .028, z - .005, x1, y - .020, z + .005, 'manija', r=.0015); m.medio and [m.caja(x - .004, y - .022, z - .004, x + .004, y, z + .004, 'manija', r=.001) for x in (x0 + .02, x1 - .02)]
def bajo(m, w, frente, d=.6, h=.9, hueco=None):   # módulo bajo mesada; frente: puertas, cajones; hueco: bacha (ancho, fondo)
    t = .018; e = .03; m.caja(-w / 2, -d / 2 + .06, 0, w / 2, d / 2 - .02, .10, 'zocalo', r=0); m.caja(-w / 2 + .0005, -d / 2 + .042, .10, w / 2 - .0005, d / 2, h - e, 'cuerpo', r=.001, veta='z', sin='+z' if hueco else '')
    y = -d / 2 + .024
    if frente == 'puertas':
        n = 2 if w > .55 else 1; a = w / n
        for i in range(n): x = -w / 2 + i * a; m.caja(x + .0015, y, .102, x + a - .0015, y + .018, h - e - .012, 'frente', r=.0012, veta='z'); mx = x + (a - .035 if i == 0 and n > 1 else .035); tirador(m, mx, h - .24, h - .08, y)
    else:
        q = [.102, .39, .63, h - e - .012]
        for i in range(3): m.caja(-w / 2 + .0015, y, q[i] + .0015, w / 2 - .0015, y + .018, q[i + 1] - .0015, 'frente', r=.0012); barra_h(m, -.08, .08, q[i + 1] - .035, y)
    if not hueco: m.caja(-w / 2, -d / 2, h - e, w / 2, d / 2, h, 'mesada', r=.002)
    else:
        a, b, yc = hueco[0] / 2, hueco[1] / 2, -.015; m.caja(-w / 2, -d / 2, h - e, w / 2, yc - b, h, 'mesada', r=.002); m.caja(-w / 2, yc + b, h - e, w / 2, d / 2, h, 'mesada', r=.002); m.caja(-w / 2, yc - b, h - e, -a, yc + b, h, 'mesada', r=0, sin='-y +y'); m.caja(a, yc - b, h - e, w / 2, yc + b, h, 'mesada', r=0, sin='-y +y')
    m.caja(-w / 2, d / 2 - .014, h, w / 2, d / 2, h + .055, 'mesada', r=.0015)
for id_, n_, f_, p_ in (('bajo-mesada', 'Bajo mesada con puertas', 'puertas', 'mueble cocina'), ('bajo-cajones', 'Bajo mesada con cajones', 'cajones', 'mueble cocina cajonera')): mueble(id_, n_, K, BM, p_, E_BM, contra=1, u=dict(tapa=.9))(lambda m, f_=f_: bajo(m, .8, f_))
def canilla(m, x, y, z, h=.30, sale=.19, zona='cromo'):   # grifería monocomando de cuello alto
    m.cil(x, y, z, z + .008, .026, zona, 22, .002); m.cil(x, y, z + .006, z + .075, .019, zona, 20, .003); P = camino([(x, y, z + .06), (x, y, z + h), (x, y - sale, z + h), (x, y - sale, z + h - .085)], sale * .48, 9 if m.fino else 4); m.tubo(P, .0105, zona, 14); m.cil(x, y - sale, z + h - .098, z + h - .080, .0125, zona, 14, .002)
    m.cilen((x + .017, y, z + .050), (x + .040, y, z + .055), .010, zona, 14); m.tubo([(x + .036, y, z + .055), (x + .062, y - .004, z + .118)], .0045, zona, 10, punta=.003)
@mueble('bajo-pileta', 'Bajo mesada con pileta', K, {**BM, 'bacha': 'inox'}, 'cocina bacha grifería canilla agua', E_BM, contra=1, u=dict(tapa=.9))
def pileta(m, w=.8):
    a, b = .52, .40; bajo(m, w, 'puertas', hueco=(a, b)); h = .9; k = 5 if m.fino else 2; yc = -.015
    A = [np.column_stack([rr(a + 2 * s, b + 2 * s, max(.006, .06 + s), k, 0, yc), np.full(4 * (k + 1), z)]) for s, z in ((.012, h + .0016), (.002, h + .0022), (-.003, h - .002), (-.008, h - .08), (-.012, h - .165), (-.030, h - .185), (-.07, h - .19))]
    m.rejilla(np.array(A), 'bacha', cv=True, voltea=False); m.tapar(A[-1], 'bacha'); m.torno([(.045, h - .1888), (.040, h - .1865), (.030, h - .189), (0, h - .190)], 'bacha', 24, cx=0, cy=yc)
    q = rr(a + .024, b + .024, .066, k, 0, yc); canilla(m, 0, .225, h)
    if m.medio: m.torno([(.030, h), (.031, h + .10), (.026, h + .125), (.010, h + .135), (.008, h + .165), (0, h + .165)], 'jabon', 20, cx=w / 2 - .09, cy=.215); m.caja(w / 2 - .096, .165, h + .160, w / 2 - .084, .22, h + .168, 'manija', r=.002)
@mueble('alacena', 'Alacena', K, BM, 'cocina colgar arriba', dict(x=[-.02, .02], y=[.2, .5], z=[-.05, .05]), apoyo='pared', contra=1)
def alacena(m, w=.8, d=.34, h=.7):
    m.caja(-w / 2 + .0005, -d / 2 + .02, 0, w / 2 - .0005, d / 2, h, 'cuerpo', r=.001, veta='z')
    for i in range(2): x = -w / 2 + i * w / 2; m.caja(x + .0015, -d / 2, .0015, x + w / 2 - .0015, -d / 2 + .018, h - .0015, 'frente', r=.0012, veta='z'); tirador(m, x + (w / 2 - .035 if i == 0 else .035), .05, .21, -d / 2)
@mueble('heladera', 'Heladera', K, dict(electro='inox', manija='aluminio', plastico='plastico-negro'), 'refrigerador freezer frío', dict(x=[-.05, .05], y=[.9, 1.4], z=[-.1, .1]), contra=1)
def heladera(m, w=.68, d=.68, h=1.85):
    m.caja(-w / 2 + .004, -d / 2 + .07, .03, w / 2 - .004, d / 2, h - .012, 'costado', r=.004, veta='z'); m.caja(-w / 2 + .02, -d / 2 + .09, 0, w / 2 - .02, d / 2 - .03, .03, 'plastico', r=0)
    for a, b in ((.045, .60), (.606, h)): m.caja(-w / 2, -d / 2, a, w / 2, -d / 2 + .062, b, 'electro', r=.007, n=2, veta='z')
    m.caja(-w / 2 + .006, -d / 2 + .060, .05, w / 2 - .006, -d / 2 + .072, h - .006, 'plastico', r=0)
    for a, b in ((.38, .565), (.66, 1.28)): m.barrido(camino([(w / 2 - .055, -d / 2 + .004, a), (w / 2 - .055, -d / 2 - .035, a + .012), (w / 2 - .055, -d / 2 - .035, b - .012), (w / 2 - .055, -d / 2 + .004, b)], .015, 3 if m.fino else 1), rr(.020, .014, .004, 2 if m.fino else 1), 'manija', arriba=(1, 0, 0), ang=60)
    if m.medio:
        with m.en(-.02, -d / 2 - .0004, 1.50, rx=pi / 2): m.cara(.16, .022, 'visor', uv=est('heladera'))
@mueble('frigobar', 'Frigobar', K, dict(electro='metal-negro', manija='aluminio', plastico='plastico-negro'), 'heladera chica bebidas oficina', dict(x=[-.05, .05], z=[-.05, .05]), contra=1, u=dict(tapa=.84))
def frigobar(m, w=.48, d=.5, h=.84): m.caja(-w / 2, -d / 2 + .055, .02, w / 2, d / 2, h - .02, 'electro', r=.005, veta='z'); m.caja(-w / 2, -d / 2 + .02, h - .02, w / 2, d / 2, h, 'electro', r=.005, n=2); m.caja(-w / 2, -d / 2, .03, w / 2, -d / 2 + .05, h - .024, 'electro', r=.008, n=2, veta='z'); m.caja(w / 2 - .030, -d / 2 - .012, h - .32, w / 2 - .018, -d / 2 + .004, h - .12, 'manija', r=.004); [m.cil(x, y, 0, .022, .018, 'plastico', 12) for x in (-.19, .19) for y in (-.17, .2)]
@mueble('microondas', 'Microondas', K, dict(electro='plastico-negro', metal='inox', manija='aluminio', vidrio='vidrio-gris', plastico='plastico-negro'), 'cocina calentar', ap='mesa')
def microondas(m, w=.49, d=.37, h=.285):
    m.caja(-w / 2, -d / 2 + .022, .012, w / 2, d / 2, h, 'electro', r=.006, n=2); m.caja(-w / 2, -d / 2, .014, w / 2 - .115, -d / 2 + .026, h - .002, 'metal', r=.004, n=2); m.caja(w / 2 - .113, -d / 2, .014, w / 2, -d / 2 + .026, h - .002, 'metal', r=.004, n=2); [m.cil(x, y, 0, .013, .013, 'plastico', 10) for x in (-.2, .2) for y in (-.13, .14)]
    with m.en(0, -d / 2 - .0006, h / 2 + .006, rx=pi / 2): m.placa(rr(w - .115 - .07, h - .085, .012, 4 if m.fino else 1, -.0575 - .008, 0), 0, .0012, 'plastico', r=.0005); m.cara(.088, .14, 'visor', w / 2 - .0565, .032, .0008, est('microondas'))
    if m.medio: m.barrido(camino([(w / 2 - .133, -d / 2 + .002, .05), (w / 2 - .133, -d / 2 - .030, .06), (w / 2 - .133, -d / 2 - .030, h - .045), (w / 2 - .133, -d / 2 + .002, h - .035)], .014, 3 if m.fino else 1), rr(.014, .012, .004, 2 if m.fino else 1), 'manija', arriba=(1, 0, 0), ang=60); m.caja(w / 2 - .095, -d / 2 - .003, .032, w / 2 - .018, -d / 2 + .001, .062, 'manija', r=.0015)
@mueble('cafetera', 'Cafetera automática', K, dict(plastico='plastico-negro', metal='inox', cromo='cromo', vidrio='vidrio-gris', loza='loza', grano='plastico:#3a2114'), 'café espresso oficina máquina', ap='mesa')
def cafetera(m, w=.27, d=.42, h=.36):
    m.caja(-w / 2, -.02, 0, w / 2, d / 2, h, 'plastico', r=.014, n=3); m.caja(-w / 2, -d / 2 + .055, .175, w / 2, .02, h, 'plastico', r=.014, n=3); m.caja(-w / 2 + .004, -d / 2 + .05, .185, w / 2 - .004, -d / 2 + .062, h - .012, 'metal', r=.004); m.caja(-w / 2, -d / 2, 0, w / 2, .02, .05, 'plastico', r=.010, n=2); m.caja(-w / 2 + .012, -d / 2 + .010, .049, w / 2 - .012, -.03, .053, 'metal', r=.0015)
    if m.fino: [m.caja(-w / 2 + .02, -d / 2 + .022 + k * .016, .0528, w / 2 - .02, -d / 2 + .028 + k * .016, .0538, 'plastico', r=0) for k in range(9)]
    with m.en(0, -d / 2 + .0495, .29, rx=pi / 2): m.cara(.075, .070, 'visor', uv=est('cafetera'), z=.0008)
    m.caja(-.030, -d / 2 + .035, .120, .030, -d / 2 + .075, .20, 'plastico', r=.008, n=2); [m.cil(x, -d / 2 + .052, .108, .124, .0065, 'metal', 10) for x in (-.013, .013)]; m.torno([(.085, h), (.095, h + .055), (.088, h + .062), (.0, h + .064)], 'vidrio', 24, cy=.09) if m.medio else 0; m.torno([(.08, h + .002), (.088, h + .035), (0, h + .035)], 'grano', 18, cy=.09)
    if m.medio:
        with m.en(0, -d / 2 + .055, .0535): m.torno([(0, .002), (.020, .002), (.026, .012), (.030, .050), (.0315, .056), (.029, .055), (.024, .014), (0, .010)], 'loza', 22, ang=50)
@mueble('pava', 'Pava eléctrica', K, dict(metal='inox', plastico='plastico-negro'), 'agua mate té caliente', ap='mesa')
def pava(m):
    m.cil(0, 0, 0, .018, .085, 'plastico', 30, .003); m.torno([(.072, .018), (.078, .022), (.074, .12), (.062, .20), (.055, .222), (.050, .226)], 'metal', 34); m.torno([(.052, .224), (.045, .236), (.012, .240), (.010, .250), (.014, .258), (0, .260)], 'plastico', 24)
    m.barrido(camino([(-.055, 0, .21), (-.118, 0, .215), (-.122, 0, .07), (-.074, 0, .055)], .035, 5 if m.fino else 2), rr(.024, .018, .007, 2 if m.fino else 1), 'plastico', arriba=(0, 1, 0), ang=60); m.barrido([(.050, 0, .185), (.090, 0, .222)], elipse(.036, .030, m.lados(12)), 'metal', escala=[(1, 1), (.6, .5)], arriba=(0, 1, 0), ang=95)
@mueble('jarra-vasos', 'Jarra y vasos de agua', K, dict(vidrio='vidrio', agua='vidrio', metal='inox'), 'reunión agua bandeja', ap='mesa')
def jarra(m):
    m.placa(rr(.40, .27, .03, 5 if m.fino else 1), 0, .010, 'metal', r=.003)
    with m.en(-.11, .02, .010): m.torno([(0, .001), (.050, .001), (.055, .006), (.056, .12), (.046, .185), (.052, .215), (.049, .215), (.043, .186), (.052, .12), (.051, .010), (0, .008)], 'vidrio', 28, ang=50); m.torno([(.051, .011), (.0515, .12), (.047, .155), (0, .155)], 'agua', 20); m.barrido(camino([(-.052, 0, .19), (-.098, 0, .185), (-.098, 0, .07), (-.056, 0, .06)], .03, 4 if m.fino else 2), elipse(.013, .010, m.lados(10)), 'vidrio', arriba=(0, 1, 0), ang=95)
    for x, y in ((.03, .06), (.03, -.05), (.12, .06), (.12, -.05)):
        with m.en(x, y, .010): m.torno([(0, .001), (.027, .001), (.030, .005), (.034, .105), (.0318, .105), (.028, .010), (0, .009)], 'vidrio', 20, ang=50)
@mueble('dispensador-agua', 'Dispensador de agua', K, dict(electro='plastico-blanco', plastico='plastico-negro', bidon='vidrio-azul', metal='cromo', azul='plastico-azul', rojo='plastico-rojo'), 'bidón frío calor oficina', contra=1)
def dispensador(m, w=.31, d=.33, h=1.02):
    m.caja(-w / 2, -d / 2 + .03, .015, w / 2, d / 2, h, 'electro', r=.012, n=3, veta='z'); m.caja(-w / 2, -d / 2, .015, w / 2, -d / 2 + .05, .62, 'electro', r=.012, n=3, veta='z'); m.caja(-w / 2, -d / 2, .86, w / 2, -d / 2 + .06, h, 'electro', r=.012, n=3); m.caja(-w / 2 + .02, -d / 2 + .026, .63, w / 2 - .02, -d / 2 + .034, .855, 'plastico', r=.003); m.caja(-w / 2 + .03, -d / 2 + .004, .618, w / 2 - .03, -d / 2 + .03, .628, 'metal', r=.001)
    for x, z in ((-.055, 'azul'), (.055, 'rojo')): m.caja(x - .014, -d / 2 + .004, .80, x + .014, -d / 2 + .036, .845, 'electro', r=.004); m.caja(x - .012, -d / 2 - .006, .835, x + .012, -d / 2 + .010, .852, z, r=.003); m.cil(x, -d / 2 + .018, .785, .802, .007, 'metal', 10)
    m.torno([(.060, h - .004), (.075, h + .012), (.085, h + .014)], 'electro', 26, cy=.01); m.torno([(.030, h + .002), (.040, h + .03), (.128, h + .085), (.133, h + .10), (.133, h + .155), (.128, h + .163), (.133, h + .171), (.133, h + .25), (.128, h + .258), (.133, h + .266), (.133, h + .33), (.118, h + .352), (0, h + .356)], 'bidon', 34, cy=.01, ang=50)
@mueble('mesa-comedor', 'Mesa de comedor', K, dict(tapa='mel-roble', canto='=tapa', madera='=tapa'), 'cocina casa rectangular madera', dict(x=[-.4, .4], y=[.1, .6], z=[-.2, .2]), mesa=1, u=dict(tapa=.75))
def mesa_comedor(m, w=1.6, d=.9, h=.75):
    m.placa(rr(w, d, .02, 4 if m.fino else 1), h - .028, h, 'tapa', r=.003, n=2, canto='canto', chaflan=(.012, .012) if m.fino else None)
    for sx in (-1, 1):
        for sy in (-1, 1): m.barrido([(sx * (w / 2 - .075), sy * (d / 2 - .075), h - .03), (sx * (w / 2 - .055), sy * (d / 2 - .055), .002)], rr(.062, .062, .014, 3 if m.fino else 1), 'madera', escala=[(1, 1), (.62, .62)], arriba=(0, 1, 0))
    for y in (-1, 1): m.caja(-w / 2 + .10, y * (d / 2 - .085) - .010, h - .105, w / 2 - .10, y * (d / 2 - .085) + .010, h - .028, 'madera', r=.002)
    for x in (-1, 1): m.caja(x * (w / 2 - .085) - .010, -d / 2 + .10, h - .105, x * (w / 2 - .085) + .010, d / 2 - .10, h - .028, 'madera', r=.002, veta='y')
@mueble('barra', 'Barra alta', K, dict(tapa='roble', canto='=tapa', pata='metal-negro'), 'desayunador mesa alta cafetería', dict(x=[-.4, .4], y=[.3, .9], z=[-.1, .1]), mesa=1, u=dict(tapa=1.05))
def barra(m, w=1.8, d=.6, h=1.05):
    m.placa(rr(w, d, .008, 2 if m.fino else 1), h - .04, h, 'tapa', r=.003, n=2, canto='canto')
    for s in (-1, 1): P = camino([(s * (w / 2 - .12), -d / 2 + .06, .02), (s * (w / 2 - .12), -d / 2 + .06, h - .054), (s * (w / 2 - .12), d / 2 - .06, h - .054), (s * (w / 2 - .12), d / 2 - .06, .02)], 0, cerrado=True); m.cano(P, .05, .025, 'pata', .003, cerrado=True, arriba=(1, 0, 0))
    for y in (-d / 2 + .06, d / 2 - .06): m.cano([(-w / 2 + .12, y, .25), (w / 2 - .12, y, .25)], .025, .025, 'pata', .003, tapas=False)
@mueble('barra-modulo', 'Módulo de barra o desayunador', K, dict(cuerpo='mel-blanca', frente='=cuerpo', mesada='granito', zocalo='metal-grafito'), 'isla cocina mostrador', dict(x=[-.1, .1], y=[.2, .6], z=[-.05, .05]), contra=1, mesa=1, u=dict(tapa=.9))
def barra_modulo(m, w=.86, d=.42, h=.9): m.caja(-w / 2, -d / 2 + .05, 0, w / 2, d / 2 - .02, .08, 'zocalo', r=0); m.caja(-w / 2 + .0005, -d / 2 + .03, .08, w / 2 - .0005, d / 2 - .012, h - .03, 'cuerpo', r=.001, veta='z'); m.caja(-w / 2 + .0005, -d / 2 + .014, .085, w / 2 - .0005, -d / 2 + .031, h - .036, 'frente', r=.0012, veta='z'); m.caja(-w / 2, -d / 2, h - .03, w / 2, d / 2, h, 'mesada', r=.002)
@mueble('cocina', 'Cocina con horno', K, dict(electro='inox', plastico='plastico-negro', vidrio='vidrio-gris', manija='aluminio'), 'anafe horno eléctrica vitrocerámica', contra=1, u=dict(tapa=.9))
def cocina(m, w=.6, d=.6, h=.9):
    m.caja(-w / 2, -d / 2 + .03, .08, w / 2, d / 2, h - .012, 'electro', r=.004, veta='z'); m.caja(-w / 2 + .01, -d / 2 + .06, 0, w / 2 - .01, d / 2 - .03, .08, 'plastico', r=0); m.caja(-w / 2, -d / 2, h - .012, w / 2, d / 2, h, 'plastico', r=.003); m.caja(-w / 2, -d / 2 + .004, .20, w / 2, -d / 2 + .034, .70, 'electro', r=.005); m.caja(-w / 2, -d / 2 + .004, .085, w / 2, -d / 2 + .034, .192, 'electro', r=.005); m.caja(-w / 2, -d / 2 + .004, .708, w / 2, -d / 2 + .034, h - .014, 'electro', r=.005)
    with m.en(0, -d / 2 + .0036, .43, rx=pi / 2): m.placa(rr(w - .12, .32, .02, 5 if m.fino else 1), 0, .0016, 'plastico', r=.0006)
    barra_h_ = camino([(-w / 2 + .06, -d / 2 + .006, .655), (-w / 2 + .06, -d / 2 - .035, .655), (w / 2 - .06, -d / 2 - .035, .655), (w / 2 - .06, -d / 2 + .006, .655)], .012, 3 if m.fino else 1); m.tubo(barra_h_, .009, 'manija', 12)
    if m.medio:
        for x in (-.22, -.13, .13, .22):
            with m.en(x, -d / 2 + .004, .795, rx=pi / 2): m.torno([(.022, 0), (.021, .018), (.018, .022), (0, .022)], 'manija', 20)
        with m.en(0, -d / 2 + .0036, .795, rx=pi / 2): m.cara(.09, .035, 'visor', z=.0006, uv=est('heladera'))
        for x, y, r in ((-.14, -.13, .09), (.14, -.13, .075), (-.14, .14, .075), (.14, .14, .09)): m.torno([(r, h + .0004), (r - .003, h + .0004)], 'manija', 36, cx=x, cy=y)
