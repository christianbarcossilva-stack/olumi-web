# Las cosas que le dan vida a un lugar: tazas, papeles, lapiceros, lámparas.
from taller import *
from catalogo import mueble, est
D = 'Plantas y decoración'

@mueble('taza', 'Taza de café', D, dict(loza='loza:#33506b', cafe='plastico:#2a1710'), 'café mate escritorio', ap='mesa')
def taza(m):
    m.torno([(0, .0015), (.026, .0015), (.0275, 0), (.030, .0005), *([(.0345, .003), (.0385, .010)] if not m.fino else [(.0325, .0014), (.0354, .0036), (.0378, .0068), (.0394, .0110), (.0402, .0160)]), (.0405, .022), (.041, .090), (.0402, .0922), (.0386, .0915), (.0375, .020), (.034, .008)], 'loza', 30, ang=50); m.torno([(.0374, .076), (0, .076)], 'cafe', 20)
    if m.medio: m.barrido(curva([(.0385, 0, .078), (.062, 0, .080), (.071, 0, .056), (.064, 0, .030), (.0385, 0, .024)], 26 if m.fino else 8), elipse(.013, .0075, 16 if m.fino else 6, 2.4), 'loza', arriba=(0, 1, 0), ang=95)
@mueble('papeles', 'Papeles', D, dict(papel='papel'), 'hojas documentos escritorio', ap='mesa')
def papeles(m):
    m.caja(-.105, -.1485, 0, .105, .1485, .006, 'papel', r=0)
    with m.en(z=.0064): m.cara(.21, .297, 'estampa', uv=est('presupuesto'))
    with m.en(.095, -.035, .0072, rz=-.24): m.cara(.21, .297, 'estampa', uv=est('grafico'), n=(4, 4), curva_=lambda u, v: .004 * max(0, u) ** 3 * max(0, v)) ; m.cara(.21, .297, 'papel', z=-.0004)
@mueble('cuaderno', 'Agenda con lapicera', D, dict(papel='papel', tinta='plastico:#1f3a5f', metal='cromo'), 'cuaderno libreta escritorio', ap='mesa')
def cuaderno(m):
    with m.en(rz=.12):
        m.placa(rr(.146, .208, .004, 2 if m.fino else 1), .0012, .0135, 'papel', r=0); [m.placa(rr(.15, .212, .006, 3 if m.fino else 1), a, a + .0014, 'tinta', r=.0005) for a in (0, .0134)]; m.cara(.146, .208, 'estampa', z=.0150, uv=est('agenda'))
    with m.en(.030, -.012, .0188, rz=.7):
        m.cilen((0, -.060, 0), (0, .052, 0), .0042, 'tinta', 12); m.cilen((0, .052, 0), (0, .070, 0), .0040, 'metal', 12)
        with m.hacia((0, -.060, 0), (0, -.074, 0)): m.torno([(.0042, 0), (.0010, .013), (0, .014)], 'metal', 12)
        if m.fino: m.caja(-.0010, .020, .0042, .0010, .064, .0052, 'metal', r=.0003)
@mueble('lapicero', 'Lapicero con lápices', D, dict(pata='metal-negro', madera='plastico-amarillo', rojo='plastico-rojo', azul='plastico-azul'), 'organizador lapiceras escritorio', ap='mesa')
def lapicero(m):
    m.torno([(0, .002), (.036, .002), (.038, 0), (.0395, .002), (.0395, .100), (.0385, .102), (.0372, .100), (.0368, .006), (0, .006)], 'pata', 26, ang=50); z = ['madera', 'azul', 'rojo', 'pata', 'madera']
    for i in range(5 if m.medio else 3):
        a = i * 1.32 + .4; p = V(cos(a) * .012, sen(a) * .012, .006); q = V(cos(a) * .033, sen(a) * .033, .150 + .022 * sen(i * 2.1)); m.cilen(p, q, .0037, z[i], 6 if i in (0, 4) else 10, .0008); d = uni(q - p)
        if m.fino and i in (0, 4):
            with m.hacia(q, q + d * .013): m.torno([(.0037, 0), (.0008, .0125), (0, .013)], 'papel', 8)
@mueble('lampara-escritorio', 'Lámpara de escritorio', 'Luces', dict(pata='metal-negro', luz='luz'), 'velador led brazo articulado', ap='mesa', u=dict(luz=[0, .43, .26]))
def lampara(m):
    m.torno([(0, 0), (.082, 0), (.085, .003), (.085, .012), (.080, .016), (.018, .018), (.014, .024), (.012, .034)], 'pata', 34); A = V(0, .055, .335); B = V(0, -.165, .445)
    m.tubo([(0, 0, .02), (0, 0, .045)], .011, 'pata', 14); m.tubo([(0, 0, .04), A], .0058, 'pata', 12); m.tubo([A, B], .0058, 'pata', 12)
    for p in (V(0, 0, .044), A, B): m.cilen(p - V(.013, 0, 0), p + V(.013, 0, 0), .0115, 'pata', 16)
    with m.en(0, -.175, .438, rx=.10): m.placa(rr(.034, .24, .014, 5 if m.fino else 1, 0, -.09), -.004, .009, 'pata', r=.003, n=2); m.cara(.022, .20, 'luz', 0, .09, .0045) if False else None; m.placa(rr(.022, .205, .009, 4 if m.fino else 1, 0, -.095), -.0052, -.0035, 'luz', r=0)
    if m.fino: m.tubo(curva([(0, .012, .05), (.012, .06, .2), (.008, .068, .33), (.010, -.05, .395), (.004, -.15, .447)], 16), .0022, 'goma', 5); m.tubo(curva([(0, .080, .008), (.02, .14, .004), (-.01, .20, .004)], 8), .0026, 'goma', 6)

# ---------- lámparas ----------
LU = 'Luces'
@mueble('lampara-pie', 'Lámpara de pie', LU, dict(pata='metal-negro', pantallaLuz='pantalla-lampara', madera='mel-roble'), 'velador living esquina', dict(y=[.4, 1.0]), u=dict(luz=[0, 1.44, 0]))
def lampara_pie(m, h=1.62):
    zt = 1.26
    for k in range(3): a = k * 2 * pi / 3 + .5; m.barrido([(cos(a) * .018, sen(a) * .018, zt), (cos(a) * .235, sen(a) * .235, .004)], elipse(.026, .026, m.lados(12)), 'madera', escala=[(1, 1), (.72, .72)], ang=95); m.cil(cos(a) * .234, sen(a) * .234, 0, .006, .010, 'goma', 10, 0)
    m.cil(0, 0, zt - .03, zt + .02, .034, 'pata', 22, .003); m.cil(0, 0, zt + .02, zt + .10, .008, 'pata', 10); m.torno([(.215, zt + .03), (.175, h)], 'pantallaLuz', 40); m.torno([(.173, h), (.213, zt + .03)], 'pantallaLuz', 40); m.medio and m.torno([(.05, zt + .10), (.052, zt + .14), (.03, zt + .19), (0, zt + .195)], 'luz', 16)
@mueble('lampara-mesa', 'Velador', LU, dict(loza='loza:#d9d4c8', pata='metal-negro', pantallaLuz='pantalla-lampara'), 'lámpara mesa de luz dormitorio', ap='mesa', u=dict(luz=[0, 0.31, 0]))
def velador(m): m.torno([(0, 0), (.052, 0), (.062, .010), (.072, .06), (.062, .13), (.030, .185), (.016, .20), (.014, .215)], 'loza', 34, ang=50); m.cil(0, 0, .21, .27, .006, 'pata', 10); m.torno([(.125, .225), (.095, .40)], 'pantallaLuz', 36); m.torno([(.093, .40), (.123, .225)], 'pantallaLuz', 36)
@mueble('lampara-colgante', 'Lámpara colgante', LU, dict(metal='metal-negro', dentro='laton', luz='luz', goma='goma'), 'techo comedor barra campana', dict(y=[.4, .8]), apoyo='techo', ap='techo', u=dict(luz=[0, 0.06, 0]))
def colgante(m, h=.95): m.torno([(.17, 0), (.172, .002), (.165, .04), (.13, .10), (.07, .145), (.035, .16), (.030, .20), (.012, .205), (0, .205)], 'metal', 40, ang=40); m.torno([(.032, .156), (.066, .142), (.126, .098), (.161, .04), (.169, .001)], 'dentro', 40); m.torno([(0, .035), (.022, .04), (.030, .07), (.020, .11), (0, .115)], 'luz', 18); m.cil(0, 0, .20, h - .02, .0028, 'goma', 6, 0); m.torno([(.0, h - .025), (.045, h - .025), (.05, h - .02), (.05, h)], 'metal', 26)
@mueble('lampara-lineal', 'Luz colgante lineal', LU, dict(metal='metal-negro', luz='luz', goma='metal-gris'), 'led perfil oficina sala reunión escritorio', dict(x=[-.4, .4], y=[.2, .6]), apoyo='techo', ap='techo', u=dict(luz=[0, 0, 0]))
def lineal(m, w=1.5, h=.75): m.caja(-w / 2, -.03, 0, w / 2, .03, .065, 'metal', r=.003, sin='-z'); m.caja(-w / 2 + .003, -.026, .0015, w / 2 - .003, .026, .006, 'luz', r=0); [(m.cil(x, 0, .062, h - .01, .0012, 'goma', 4, 0), m.cil(x, 0, h - .018, h, .022, 'metal', 20)) for x in (-w * .36, w * .36)]
@mueble('aplique-pared', 'Aplique de pared', LU, dict(metal='metal-negro', luz='luz'), 'luz pasillo pared', apoyo='pared', u=dict(luz=[0, 0.08, 0.02]))
def aplique(m, w=.11, d=.10, h=.16): m.caja(-w / 2, -d / 2 + .01, 0, w / 2, d / 2 - .012, h, 'metal', r=.003, sin='-z +z'); m.caja(-w / 2 + .01, d / 2 - .012, .03, w / 2 - .01, d / 2, h - .03, 'metal', r=.001); [m.caja(-w / 2 + .006, -d / 2 + .016, z, w / 2 - .006, d / 2 - .018, z + .004, 'luz', r=0) for z in (.006, h - .010)]
# ---------- tachos ----------
@mueble('papelera', 'Papelera', D, dict(plastico='plastico-grafito', bolsa='plastico-negro', papel='papel'), 'tacho basura oficina', dict(), bajo=1)
def papelera(m, r=.135, h=.30):
    m.torno([(0, 0), (r * .78, 0), (r * .80, .004), (r - .002, h - .010), (r + .004, h - .008), (r + .004, h), (r - .004, h), (r - .008, h - .02), (r * .76, .012), (0, .012)], 'plastico', 34, ang=50)
    if m.medio: R = np.random.default_rng(3); [m.malla(*bollo(R, V(R.uniform(-.05, .05), R.uniform(-.05, .05), .10 + .05 * i), .040), 'papel', ang=20) for i in range(4 if m.fino else 2)]
def bollo(R, c, r):   # papel hecho un bollo
    t = (1 + 5 ** .5) / 2; v = uni(V([-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1])) * r * R.uniform(.75, 1.15, (12, 1)) + c
    return v, [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
@mueble('papelera-pedal', 'Tacho con pedal', D, dict(metal='inox', plastico='plastico-negro'), 'basura cocina baño tapa', dict(y=[.15, .5]))
def pedal(m, r=.145, h=.62): m.torno([(r - .01, 0), (r + .002, .002), (r + .002, .035), (r, .04)], 'plastico', 34); m.torno([(r, .04), (r, h - .055), (r + .002, h - .050)], 'metal', 40); m.torno([(r + .003, h - .050), (r + .004, h - .028), (r - .02, h - .008), (r * .5, h), (0, h + .002)], 'metal', 40, ang=40); m.caja(-.045, -r - .035, .008, .045, -r + .01, .022, 'plastico', r=.005, n=2); m.caja(-.05, r - .012, h - .07, .05, r + .018, h - .03, 'plastico', r=.006)
@mueble('reciclaje', 'Estación de reciclaje', D, dict(cuerpo='mel-blanca', tapa='mel-roble', pata='metal-negro', hueco='plastico-negro'), 'tachos basura papel plástico residuos', contra=1)
def reciclaje(m, w=1.05, d=.36, h=.95):
    m.caja(-w / 2 + .02, -d / 2 + .03, 0, w / 2 - .02, d / 2 - .02, .05, 'pata', r=0); m.caja(-w / 2, -d / 2 + .0195, .05, w / 2, d / 2, h - .022, 'cuerpo', r=.0015, veta='z'); m.caja(-w / 2, -d / 2, h - .022, w / 2, d / 2, h, 'tapa', r=.0015); a = w / 3
    for i, k in enumerate(('papel', 'plastico', 'resto')):
        x = -w / 2 + (i + .5) * a; m.caja(x - a / 2 + .0015, -d / 2, .055, x + a / 2 - .0015, -d / 2 + .018, h - .024, 'cuerpo', r=.0012, veta='z')
        with m.en(x, -d / 2 - .0005, 0, rx=pi / 2): m.placa(rr(.20, .075, .036, 6 if m.fino else 2, 0, h - .13), 0, .0012, 'hueco', r=0); m.cara(.17, .0835, 'estampa', 0, h - .27, .0012, est(k)); m.medio and m.caja(-.05, .10, 0, .05, .112, .018, 'pata', r=.002)
@mueble('extintor', 'Extintor', D, dict(rojo='plastico-rojo', plastico='plastico-negro', metal='cromo', cartel='plastico-rojo'), 'matafuego incendio seguridad pared', apoyo='pared')
def extintor(m, h=.52):
    m.torno([(0, 0), (.060, 0), (.075, .012), (.077, .03), (.077, .34), (.068, .385), (.040, .42), (.022, .43), (.020, .45)], 'rojo', 34, ang=40, cy=-.01); m.cil(0, -.01, .445, .475, .022, 'metal', 18); m.caja(-.012, -.085, .475, .012, .035, .485, 'plastico', r=.002); m.caja(-.010, -.095, .497, .010, .02, .507, 'plastico', r=.002); m.cilen((.022, -.01, .46), (.040, -.01, .46), .013, 'metal', 16)
    m.tubo(curva([(-.02, -.01, .462), (-.075, -.02, .455), (-.098, -.03, .36), (-.092, -.035, .20), (-.086, -.035, .12)], 14 if m.fino else 6), .0085, 'plastico', 8); m.barrido([(-.086, -.035, .13), (-.083, -.038, .05)], elipse(.02, .02, 8), 'plastico', escala=[(1, 1), (1.6, 1.6)], ang=95); ne = 14 if m.fino else 7; a = np.linspace(-.95, .95, ne); G = np.array([[(.0784 * sen(t), -.01 - .0784 * cos(t), z) for t in a] for z in (.12, .30)]); r = est('extintor'); m.rejilla(G, 'estampa', uv=np.array([[(r[0] + (r[2] - r[0]) * i / (ne - 1), v) for i in range(ne)] for v in (r[1], r[3])]), voltea=True); m.caja(-.02, .06, .28, .02, .085, .40, 'metal', r=.002)
# ---------- pared ----------
@mueble('reloj', 'Reloj de pared', D, dict(marco='metal-negro', aguja='plastico-negro', vidrio='vidrio'), 'hora pared oficina', apoyo='pared')
def reloj(m, r=.15):
    with m.en(0, .0175, r, rx=pi / 2):
        m.torno([(r - .004, 0), (r, .004), (r, .030), (r - .004, .034), (r - .010, .034), (r - .012, .024)], 'marco', 44, ang=50); k = 44 if m.fino else 20; P = elipse(2 * (r - .011), 2 * (r - .011), k); u = est('reloj'); s = .93; U = np.stack([(u[0] + u[2]) / 2 + (u[2] - u[0]) / 2 * P[:, 0] / (r - .011) * s, (u[1] + u[3]) / 2 + (u[3] - u[1]) / 2 * P[:, 1] / (r - .011) * s], 1); m.pon(np.vstack([np.column_stack([P, np.full(k, .022)]), [[0, 0, .022]]]), np.tile([0, 0, 1.], (k + 1, 1)), np.vstack([U, U.mean(0)]), [(k, i, (i + 1) % k) for i in range(k)], 'estampa')
        for a, L, w in ((-1.33, .062, .0062), (.795, .092, .0042)): 
            with m.en(z=.0245, rz=a): m.caja(-w / 2, -.014, 0, w / 2, L, .0016, 'aguja', r=0)
        m.cil(0, 0, .024, .029, .005, 'aguja', 14)
def cuadro(m, w, h, x=0, paspartu=.055, z0=0, zona='cuadro'):   # marco fino, paspartú y la obra
    e, g = .018, .024
    with m.en(x, .012, z0 + h / 2, rx=pi / 2):
        for (a, b, c, d_) in ((-w / 2, -h / 2, w / 2, -h / 2 + e), (-w / 2, h / 2 - e, w / 2, h / 2), (-w / 2, -h / 2 + e, -w / 2 + e, h / 2 - e), (w / 2 - e, -h / 2 + e, w / 2, h / 2 - e)): m.caja(a, b, 0, c, d_, g, 'marco', r=.0012, veta='x' if c - a > d_ - b else 'y')
        iw, ih = w - 2 * e - 2 * paspartu, h - 2 * e - 2 * paspartu; q = iw / ih; u = (.5 - min(1, q) / 2 + .005, .5 - min(1, 1 / q) / 2 + .005, .5 + min(1, q) / 2 - .005, .5 + min(1, 1 / q) / 2 - .005); m.cara(w - 2 * e, h - 2 * e, 'papel', z=.0125); m.cara(iw, ih, zona, z=.0132, uv=u)
CU = dict(marco='mel-roble', papel='papel', cuadro='cuadro')
mueble('cuadro-alto', 'Cuadro vertical', D, CU, 'lámina arte pared marco', apoyo='pared')(lambda m: cuadro(m, .6, .8))
mueble('cuadro-ancho', 'Cuadro apaisado', D, {**CU, 'marco': 'metal-negro'}, 'lámina arte pared marco', apoyo='pared')(lambda m: cuadro(m, 1.0, .7))
@mueble('cuadros-trio', 'Tres cuadros', D, {**CU, 'marco': 'metal-negro', 'cuadro2': 'obra-hojas', 'cuadro3': 'obra-sierras', 'cuadro': 'obra-formas'}, 'láminas arte pared marcos', apoyo='pared')
def trio(m): [cuadro(m, .42, .56, x, .035, zona=z) for x, z in ((-.50, 'cuadro'), (0, 'cuadro2'), (.50, 'cuadro3'))]
@mueble('panel-acustico', 'Paneles acústicos', D, dict(panel='tela-petroleo', panel2='tela-gris', panel3='tela-mostaza'), 'fieltro pared sonido hexágono', apoyo='pared')
def acustico(m, L=.30):   # hexágonos de fieltro con el canto biselado
    a = [(L * cos(k * pi / 3), L * sen(k * pi / 3)) for k in range(6)]; dx, dy = 1.5 * L + .006, 3 ** .5 * L + .006
    for i, j, z in ((-1, 0, 'panel'), (-1, 1, 'panel2'), (0, 0, 'panel2'), (0, 1, 'panel3'), (1, 0, 'panel'), (1, 1, 'panel'), (0, -1, 'panel'), (2, 0, 'panel2')):
        with m.en((i - .5) * dx, .015, 1.048 + (j - .5) * dy + (dy / 2 if i % 2 else 0), rx=pi / 2): m.placa(redondear(a, .012, 2 if m.fino else 1), 0, .030, z, r=.007)
@mueble('panel-listones', 'Panel de listones de madera', D, dict(madera='mel-roble', panel='tela-negra', listones='=madera'), 'revestimiento pared madera acústico recepción', dict(y=[.4, 2.0]), apoyo='pared', cerca=.8)
def listones(m, w=1.2, h=2.4, n=30):   # tiras de 26 mm con 14 de aire, sobre un fieltro oscuro: varios seguidos hacen la pared entera
    if not m.fino:   # a más de dos metros y medio es un plano que dibuja los listones ya filtrados (muebles3d.js): tiras tan finas de verdad harían dibujos que bailan
        m.caja(-w / 2, -.0165, 0, w / 2, .017, h, 'panel', r=0, sin='-y'); m.pon([(-w / 2, -.017, 0), (w / 2, -.017, 0), (w / 2, -.017, h), (-w / 2, -.017, h)], [(0, -1, 0)] * 4, [(0, 0), (0, w), (h, w), (h, 0)], [(0, 1, 2, 3)], 'listones'); return
    m.caja(-w / 2, .009, 0, w / 2, .017, h, 'panel', r=0); a = w / n
    for i in range(n): x = -w / 2 + (i + .5) * a; m.caja(x - .013, -.017, 0, x + .013, .009, h, 'madera', r=.0015, veta='z', sin='+y')
@mueble('cortina-roller', 'Cortina roller', D, dict(tela='tela-perla', metal='metal-blanco'), 'ventana enrollable persiana', dict(x=[-.5, .5], y=[.2, 1.2]), apoyo='pared')
def roller(m, w=1.6, h=1.6): m.cilen((-w / 2 + .02, 0, h - .035), (w / 2 - .02, 0, h - .035), .026, 'tela', 22); [m.caja(s * w / 2, -.035, h - .075, s * (w / 2 - .012), .04, h, 'metal', r=.004) for s in (-1, 1)]; m.caja(-w / 2 + .022, -.0275, .03, w / 2 - .022, -.0265, h - .035, 'tela', r=0); m.caja(-w / 2 + .022, -.034, .012, w / 2 - .022, -.020, .036, 'metal', r=.004); m.fino and m.tubo([(w / 2 - .005, -.028, h - .05), (w / 2 - .005, -.028, h * .35)], .0018, 'metal', 5)
@mueble('biombo', 'Panel divisorio', D, dict(panel='tela-salvia', pata='metal-negro'), 'separador biombo oficina acústico', dict(x=[-.5, .5], y=[.4, 1.2]))
def biombo(m, w=1.6, h=1.6):
    with m.en(z=.06, rx=pi / 2): m.placa(rr(w, h - .06, .09, 8 if m.fino else 2, 0, (h - .06) / 2), -.021, .021, 'panel', r=.009, n=2)
    for s in (-1, 1): m.placa(rr(.06, .42, .012, 2 if m.fino else 1, s * (w / 2 - .22), 0), 0, .010, 'pata', r=.002); [m.caja(s * (w / 2 - .22) - .02, y - .003, .010, s * (w / 2 - .22) + .02, y + .003, .22, 'pata', r=.001) for y in (-.025, .025)]
@mueble('cabina-telefonica', 'Cabina para llamadas', D, dict(cuerpo='mel-roble', panel='tela-gris', vidrio='vidrio', metal='metal-negro', tapa='mel-roble', asiento='tela-petroleo', luz='luz'), 'phone booth privada llamada acústica')
def cabina(m, w=1.0, d=1.0, h=2.2):
    e = .06; al = (h - .15) / 3
    for s in (-1, 1):   # cada costado: dos parantes redondeados y tres paños apenas hundidos, con su junta
        for y in (-d / 2, d / 2 - .05): m.caja(s * w / 2, y, .03, s * (w / 2 - e), y + .05, h, 'cuerpo', r=.008, n=2 if m.fino else 1, veta='z')
        for k in range(3): m.caja(s * (w / 2 - .006), -d / 2 + .05, .055 + k * al, s * (w / 2 - e), d / 2 - .05, .055 + (k + 1) * al - .006, 'cuerpo', r=.0015, veta='z')
        m.caja(s * (w / 2 - .016), -d / 2 + .05, .05, s * (w / 2 - e), d / 2 - .05, h - .09, 'metal', r=0)
    for k in range(3): m.caja(-w / 2 + e, d / 2 - .012, .055 + k * al, w / 2 - e, d / 2 - .006, .055 + (k + 1) * al - .006, 'cuerpo', r=.0015, veta='z')
    m.caja(-w / 2 + e, d / 2 - e, .03, w / 2 - e, d / 2 - .012, h - .01, 'metal', r=0); m.caja(-w / 2, -d / 2, h - .09, w / 2, d / 2, h, 'cuerpo', r=.008, n=2 if m.fino else 1, veta='x'); m.caja(-w / 2 + .02, -d / 2 + .02, 0, w / 2 - .02, d / 2 - .02, .05, 'metal', r=.003)
    if m.fino: m.torno([(.09, h), (.09, h + .004), (0, h + .004)], 'metal', 28)
    m.caja(-w / 2 + e, d / 2 - e - .02, .05, w / 2 - e, d / 2 - e, h - .09, 'panel', r=0); [m.caja(s * (w / 2 - e), -d / 2 + .08, .05, s * (w / 2 - e - .015), d / 2 - e - .02, h - .09, 'panel', r=0) for s in (-1, 1)]; m.caja(-.18, -.10, h - .096, .18, .16, h - .09, 'luz', r=0); m.caja(-w / 2 + e, d / 2 - e - .34, 1.0, w / 2 - e, d / 2 - e - .02, 1.025, 'tapa', r=.002); m.caja(-.17, -.17, .05, .17, .13, .50, 'cuerpo', r=.01); m.caja(-.19, -.19, .50, .19, .15, .58, 'asiento', r=.025, n=3)
    m.caja(-w / 2 + e + .004, -d / 2 + .012, .055, w / 2 - e - .004, -d / 2 + .022, h - .094, 'vidrio', r=0)
    for (x0, z0, x1, z1) in ((-w / 2 + e, .05, w / 2 - e, .09), (-w / 2 + e, h - .13, w / 2 - e, h - .09), (-w / 2 + e, .09, -w / 2 + e + .035, h - .13), (w / 2 - e - .035, .09, w / 2 - e, h - .13)): m.caja(x0, -d / 2 + .004, z0, x1, -d / 2 + .030, z1, 'metal', r=.002)
    m.barrido(camino([(w / 2 - e - .06, -d / 2 + .010, .92), (w / 2 - e - .06, -d / 2 - .035, .94), (w / 2 - e - .06, -d / 2 - .035, 1.22), (w / 2 - e - .06, -d / 2 + .010, 1.24)], .015, 3 if m.fino else 1), rr(.016, .012, .004, 1), 'metal', arriba=(1, 0, 0))
# ---------- piso ----------
@mueble('alfombra', 'Alfombra', D, dict(alfombra='alfombra-gris', borde='alfombra-grafito'), 'living piso tapete', dict(x=[-.9, .9], z=[-.5, .5]), chata=1)
def alfombra(m, w=2.4, d=1.6): m.placa(rr(w, d, .012, 2 if m.fino else 1), 0, .010, 'borde', r=.003); m.caja(-w / 2 + .06, -d / 2 + .06, .009, w / 2 - .06, d / 2 - .06, .0125, 'alfombra', r=.0015, sin='-z')
@mueble('alfombra-redonda', 'Alfombra redonda', D, dict(alfombra='alfombra-beige', borde='=alfombra'), 'living piso tapete', dict(), chata=1)
def redonda(m, r=1.0): m.torno([(r, 0), (r + .001, .006), (r - .005, .011), (r - .03, .012)], 'borde', 72); m.placa(elipse(2 * r - .06, 2 * r - .06, 72 if m.fino else 32), 0, .012, 'alfombra', r=0, sin='-z')
@mueble('felpudo', 'Felpudo', D, dict(alfombra='alfombra-grafito', borde='goma'), 'entrada puerta', dict(x=[-.2, .2]), chata=1)
def felpudo(m, w=.75, d=.45): m.placa(rr(w, d, .01, 2 if m.fino else 1), 0, .009, 'borde', r=.002); m.caja(-w / 2 + .025, -d / 2 + .025, .008, w / 2 - .025, d / 2 - .025, .014, 'alfombra', r=.002, sin='-z')
# ---------- lo que deja la gente ----------
@mueble('mochila', 'Mochila', D, dict(tela='tela-petroleo', tela2='tela-grafito', cuero='cuero-suela', metal='metal-negro'), 'bolso piso silla', bajo=1)
def mochila(m, w=.30, d=.17, h=.44):
    k = 8 if m.fino else 3; f = lambda s: rr(w - 2 * s, d - 2 * s, max(.012, .066 - s * .8), k)
    with m.en(rx=-.10, y=.01):   # apoyada, apenas echada hacia atrás
        m.almohadon(f, [(.018, 0), (.004, .010), (.0, .05), (-.006, .14), (-.005, .24), (.001, .31), (.009, .355), (.020, .388), (.033, .410), (.048, .426), (.064, .435), (.078, .438)] if m.fino else [(.01, 0), (0, .06), (-.004, .24), (.03, .41), (.07, .436)], 'tela')
        with m.en(0, -d / 2 - .012, .045): m.almohadon(lambda s: rr(.23 - 2 * s, .085 - 2 * s, max(.012, .034 - s), k), [(.010, 0), (0, .012), (-.002, .09), (.004, .16), (.018, .185), (.03, .188)] if m.fino else [(.006, 0), (0, .09), (.02, .186)], 'tela2')
        if m.medio: m.barrido(camino([(-.028, d / 2 - .045, .425), (-.028, d / 2 - .04, .475), (.028, d / 2 - .04, .475), (.028, d / 2 - .045, .425)], .018, 4 if m.fino else 2), rr(.018, .006, .002, 1), 'cuero', arriba=(0, 1, 0)); [m.barrido(curva([(s * .07, d / 2 - .03, .40), (s * .085, d / 2 + .035, .33), (s * .10, d / 2 + .045, .19), (s * .125, d / 2 + .005, .05)], 12 if m.fino else 5), rr(.045, .011, .004, 2 if m.fino else 1), 'tela2', arriba=(0, 1, 0), ang=60) for s in (-1, 1)]
        if m.fino: m.caja(-.10, -d / 2 - .0575, .165, .10, -d / 2 - .0545, .169, 'metal', r=.0005); m.caja(-.03, -d / 2 - .0585, .07, .03, -d / 2 - .055, .10, 'cuero', r=.001)
def abrigo(m, x, y, z, largo=.78, zona='abrigo', gira=0):   # saco colgado: cuerpo que cae en pliegues
    n = 30 if m.fino else 14; a = np.arange(n) * 2 * pi / n; G = []
    for t in np.linspace(0, 1, 9 if m.fino else 5):
        r1, r2 = suave(t, [0, .10, .22, 1], [.035, .15, .185, .205]), suave(t, [0, .10, .25, 1], [.03, .055, .07, .085]); pl = 1 + .085 * t ** .8 * np.sin(a * 7 + t * 1.2); G.append(np.column_stack([np.cos(a) * r1 * pl, np.sin(a) * r2 * pl, np.full(n, -t * largo)]))
    with m.en(x, y, z, rz=gira):
        m.rejilla(np.array(G), zona, cv=True, voltea=False)
        for s in (-1, 1): m.barrido(curva([(s * .13, 0, -.09), (s * .20, -.012, -.20), (s * .225, -.020, -.42), (s * .222, -.030, -.62)], 9 if m.fino else 4), elipse(.10, .075, m.lados(12)), zona, escala=[(.9, .9)] * 1 + [(1 - .035 * i, 1 - .03 * i) for i in range(9 if m.fino else 4)], ang=95, punta=(0, .01))
@mueble('perchero-pared', 'Perchero de pared con abrigos', D, dict(madera='mel-roble', metal='metal-negro', abrigo='tela-azul', abrigo2='tela-lino', bolso='cuero-suela'), 'percha ropa saco entrada', apoyo='pared')
def perchero_pared(m, w=1.0):   # la tabla va a 1,70: el origen queda a 95 cm del piso
    z = .75; m.caja(-w / 2, .125, z - .05, w / 2, .145, z + .05, 'madera', r=.003)
    for i in range(5): x = -w / 2 + .10 + i * (w - .2) / 4; m.barrido(camino([(x, .128, z), (x, .075, z - .010), (x, .060, z + .028)], .015, 3 if m.fino else 1), elipse(.013, .013, m.lados(10)), 'metal', punta=.004, ang=95)
    abrigo(m, -.30, .055, z + .01, .76, gira=.08); abrigo(m, .10, .055, z + .01, .66, 'abrigo2', -.10)
    if m.medio:   # un bolso
        with m.en(.40, .062, z - .56): m.almohadon(lambda s: rr(.27 - 2 * s, .085 - 2 * s, max(.012, .035 - s), 4 if m.fino else 2), [(.008, 0), (0, .012), (-.003, .10), (.004, .20), (.016, .222), (.028, .224)] if m.fino else [(.004, 0), (0, .10), (.02, .222)], 'bolso'); m.tubo(curva([(-.10, 0, .20), (-.05, .0, .44), (0, 0, .565), (.05, 0, .44), (.10, 0, .20)], 14 if m.fino else 6), .0055, 'bolso', 8)
@mueble('revistas', 'Revistas', D, dict(papel='papel', t1='papel:#c96a4a', t2='papel:#3f6577'), 'mesa ratona espera lectura', ap='mesa')
def revistas(m):
    for i, (z, r, k) in enumerate(((0, .10, 't1'), (.007, -.08, 't2'), (.014, .22, 't1'))):
        with m.en(.01 * i, -.008 * i, z, rz=r): m.caja(-.105, -.14, 0, .105, .14, .0062, 'papel', r=0); m.caja(-.1055, -.1405, .0055, .1055, .1405, .0068, k, r=0); m.fino and m.caja(-.085, .06, .0068, .055, .10, .0071, 'papel', r=0)
    with m.en(.02, -.02, .0212, rz=.22): m.cara(.19, .255, 'cuadro')
@mueble('libros', 'Pila de libros', D, dict(libro='libro', papel='papel'), 'mesa ratona estante lectura', ap='mesa')
def pila_libros(m):
    from modelos.guardado import libro; R = np.random.default_rng(2); z = 0
    for i, (w, d, h, r) in enumerate(((.24, .17, .034, .05), (.225, .16, .026, -.10), (.20, .145, .030, .12))):
        k = (3, 7, 11)[i]; u0, u1 = (k * 51 + 2) / 1024, (k * 51 + 49) / 1024
        with m.en(z=z, rz=r):   # acostado: el lomo al frente
            c = ((u0 + u1) / 2, .985); m.pon([(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, -d / 2, h), (-w / 2, -d / 2, h)], np.tile([0, -1., 0], (4, 1)), [(u0, .995), (u0, .51), (u1, .51), (u1, .995)], [(0, 1, 2, 3)], 'libro'); m.pon([(-w / 2, -d / 2, h), (w / 2, -d / 2, h), (w / 2, d / 2, h), (-w / 2, d / 2, h)], np.tile([0, 0, 1.], (4, 1)), [c] * 4, [(0, 1, 2, 3)], 'libro'); m.pon([(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0)], np.tile([0, 0, -1.], (4, 1)), [c] * 4, [(3, 2, 1, 0)], 'libro'); m.caja(-w / 2 + .003, -d / 2 + .003, .002, w / 2 - .003, d / 2 - .004, h - .002, 'papel', r=0)
        z += h
@mueble('lampara-columna', 'Lámpara de pie recta', LU, dict(pata='metal-negro', pantallaLuz='pantalla-lampara'), 'velador living esquina', dict(y=[.3, 1.2]), u=dict(luz=[0, 1.52, 0]))
def columna_luz(m, h=1.70, r=.13): m.torno([(0, 0), (.120, 0), (.120, .012), (.116, .016), (.02, .018), (.011, .024), (.011, h - .25), (0, h - .25)], 'pata', 36); m.torno([(r, h - .30), (r - .004, h)], 'pantallaLuz', 40); m.torno([(r - .006, h), (r - .002, h - .30)], 'pantallaLuz', 40); m.medio and m.torno([(.03, h - .24), (.034, h - .18), (.02, h - .13), (0, h - .125)], 'luz', 16)
@mueble('ventilador-techo', 'Ventilador de techo', LU, dict(metal='metal-blanco', madera='mel-roble', luz='luz'), 'aire aspas', dict(y=[.24, .30]), apoyo='techo', ap='techo', u=dict(luz=[0, 0, 0]))
def ventilador(m, h=.36, R=.62):
    m.torno([(0, .015), (.075, .02), (.085, .035), (.10, .06), (.11, .10), (.105, .155), (.06, .185), (.018, .20), (.013, .21)], 'metal', 34, ang=40); m.cil(0, 0, .20, h - .03, .011, 'metal', 14); m.torno([(.013, h - .055), (.06, h - .03), (.068, h)], 'metal', 30); m.torno([(0, 0), (.05, .004), (.072, .018)], 'luz', 26)
    for k in range(4):
        with m.en(z=.115, rz=k * pi / 2 + .3): m.caja(.09, -.018, -.003, .19, .018, .003, 'metal', r=.001)
        with m.en(z=.112, rz=k * pi / 2 + .3, rx=0):
            with m.en(.40, 0, 0, rx=.16): m.placa(redondear([(-.24, -.055), (.22, -.070), (.22, .070), (-.24, .055)], .03, 4 if m.fino else 1), -.004, .004, 'madera', r=.0015)
