# Sofás, butacas y muebles de estar y de casa.
from taller import *
from catalogo import mueble, est
S = 'Sillas y sofás'
def cojin(m, w, d, h, zona='tela', r=.045, bomba=.018, ribete=True):   # almohadón: esquinas redondas, panza y su vivo en el medio. Apoyado en z = 0, centrado
    k = 5 if m.fino else 2; f = lambda x, y, z: z + (bomba * max(0, 1 - (2 * x / w) ** 2) * max(0, 1 - (2 * y / d) ** 2) * (1 if z > h / 2 else -.35 if z > 0 else 0))
    b = lambda q: .010 * (1 - ((q - h / 2) / (h / 2)) ** 2); med = [(.0, h * .5)] if not (ribete and m.fino) else [(0, h * .5 - .006), (-.0035, h * .5 - .002), (-.0035, h * .5 + .002), (0, h * .5 + .006)]
    A = [(.040, 0), (.018, .006), (.005, .022), (.001, h * .32), *med, (.001, h * .68), (.005, h - .022), (.016, h - .007), (.034, h - .001), (.075, h), *[(min(w, d) * q, h) for q in (.22, .32, .42) if min(w, d) * q > .085]] if m.fino else [(.03, 0), (0, h * .3), (0, h * .7), (.03, h), (min(w, d) * .22, h), (min(w, d) * .38, h)]
    m.almohadon(lambda q: rr(w - 2 * q, d - 2 * q, max(.008, r - q), k), A, zona, f)
def patitas(m, w, d, h, zona='pata', r=.013, abre=.0):
    for sx in (-1, 1):
        for sy in (-1, 1): m.barrido([(sx * (w / 2), sy * (d / 2), h), (sx * (w / 2 + abre), sy * (d / 2 + abre), .003)], elipse(2 * r, 2 * r, m.lados(14)), zona, escala=[(1.35, 1.35), (.8, .8)], ang=95); m.cil(sx * (w / 2 + abre), sy * (d / 2 + abre), 0, .004, r * .8, 'goma', 10, 0)
def bloque(m, x0, y0, z0, x1, y1, z1, zona='tela', r=.025, sin=''): m.caja(x0, y0, z0, x1, y1, z1, zona, r=r, n=4 if m.fino else 1, sin=sin)
SOF = dict(tela='tela-gris', tela2='tela-petroleo', pata='metal-negro', goma='goma')
def sofa(m, n, W, D=.86, br=.13, chaise=0):
    z0 = .13; patitas(m, W - .16, D - .16, z0); bloque(m, -W / 2 + .01, -D / 2 + .03, z0, W / 2 - .01, D / 2 - .01, z0 + .15, r=.018)   # bastidor
    for s in (-1, 1): bloque(m, s * W / 2, -D / 2 + .01, z0 + .02, s * (W / 2 - br), D / 2 - .03, .60, r=.032)   # brazos
    with m.en(0, D / 2 - .085, .46, rx=-.10): bloque(m, -W / 2 + .02, -.075, -.28, W / 2 - .02, .06, .33, r=.035)   # respaldo
    a = (W - 2 * br - .012) / n
    for i in range(n):
        x = -W / 2 + br + .006 + (i + .5) * a
        with m.en(x, -.075, z0 + .148): cojin(m, a - .004, D - .235, .165)
        with m.en(x, .205, .435, rx=pi / 2 - .24): 
            with m.en(0, .19, -.085): cojin(m, a - .012, .39, .165, r=.06, bomba=.03)
    if m.medio and n > 1:
        for s, z in ((-1, 'tela2'), (1, 'tela2')):
            with m.en(s * (W / 2 - br - .20), .045, .47, rz=-s * .22, rx=pi / 2 - .42):
                with m.en(0, .19, -.05): cojin(m, .42, .42, .10, z, r=.05, bomba=.045, ribete=False)
U = lambda n, W, br=.13: dict(asientos=[[-W / 2 + br + (i + .5) * (W - 2 * br) / n, .43, .06, 0] for i in range(n)], respaldo=.24, brazos=.60)
mueble('sofa-1', 'Sillón de un cuerpo', S, SOF, 'living espera recepción', dict(x=[-.2, .2], z=[-.1, .1]), contra=1, u=U(1, .92))(lambda m: sofa(m, 1, .92))
mueble('sofa-2', 'Sofá de dos cuerpos', S, SOF, 'living espera recepción', dict(x=[-.05, .05], z=[-.1, .1]), contra=1, u=U(2, 1.56))(lambda m: sofa(m, 2, 1.56))
mueble('sofa-3', 'Sofá de tres cuerpos', S, SOF, 'living espera recepción', dict(z=[-.1, .1]), contra=1, u=U(3, 2.16))(lambda m: sofa(m, 3, 2.16))
@mueble('sofa-l', 'Sofá con chaise longue', S, SOF, 'living esquinero rinconero', contra=1, u=dict(asientos=[[-.72, .43, -.32, 0], [0, .43, -.32, 0], [.72, .43, -.2, 0]], respaldo=.24))
def sofa_l(m, W=2.3, D=1.6, d=.86):   # el asiento largo va a la derecha y avanza
    br = .13; z0 = .13; yb = D / 2; a = (W - 2 * br - .012) / 3
    for x, y in ((-W / 2 + .1, yb - .1), (W / 2 - .1, yb - .1), (-W / 2 + .1, yb - d + .1), (W / 2 - .1, -D / 2 + .1), (W / 2 - br - a + .06, -D / 2 + .1)): m.cil(x, y, 0, z0, .014, 'pata', 12)
    bloque(m, -W / 2 + .01, yb - d + .03, z0, W / 2 - .01, yb - .01, z0 + .15, r=.018); bloque(m, W / 2 - br - a, -D / 2 + .02, z0, W / 2 - .01, yb - d + .06, z0 + .15, r=.018); bloque(m, -W / 2, yb - d + .01, z0 + .02, -W / 2 + br, yb - .03, .60, r=.032); bloque(m, W / 2 - br, -D / 2 + .5, z0 + .02, W / 2, yb - .03, .60, r=.032)
    with m.en(0, yb - .085, .46, rx=-.10): bloque(m, -W / 2 + .02, -.075, -.28, W / 2 - .02, .06, .33, r=.035)
    for i in range(3):
        x = -W / 2 + br + .006 + (i + .5) * a; L = d - .235 if i < 2 else D - .235
        with m.en(x, yb - .195 - L / 2 + .035, z0 + .148): cojin(m, a - .004, L, .165)
        with m.en(x, yb - d / 2 + .205, .435, rx=pi / 2 - .24):
            with m.en(0, .19, -.085): cojin(m, a - .012, .39, .165, r=.06, bomba=.03)
    if m.medio:
        with m.en(-W / 2 + br + .2, yb - d / 2 + .045, .47, rz=.22, rx=pi / 2 - .42):
            with m.en(0, .19, -.05): cojin(m, .42, .42, .10, 'tela2', r=.05, bomba=.045, ribete=False)
@mueble('butaca', 'Butaca', S, dict(tela='tela-verde', pata='mel-roble', goma='goma'), 'sillón individual espera living moderna', u=dict(asientos=[[0, .43, .06, 0]], respaldo=.24, brazos=.60))
def butaca(m):
    n = 30 if m.fino else 14 if m.medio else 8; a = np.linspace(-1, 1, n); R = .30; C, E_ = [], []
    for t in a:   # el respaldo abraza: arranca en un brazo, da la vuelta por atrás y termina en el otro
        s = abs(t); if_ = s > .56; g = (s - .56) / .44; y = .055 - g * .33 if if_ else .055 + R * cos(s / .56 * pi / 2) * .86; x = np.sign(t) * (R + .012 if if_ else R * sen(s / .56 * pi / 2) + .012 * (s / .56)); h = suave(s, [0, .35, .62, 1], [.44, .40, .235, .205]); C.append((x, y, .335 + h / 2)); E_.append((suave(s, [0, .6, 1], [1, .92, .8]), h / .4))
    m.barrido(C, rr(.082, .4, .038, 4 if m.fino else 2), 'tela', arriba=(0, 0, 1), escala=E_, punta=.03, ang=60)
    m.almohadon(lambda q: elipse(.62 - 2 * q, .60 - 2 * q, 36 if m.fino else 16 if m.medio else 9, 3.2, 0, -.02), [(.05, .225), (.012, .235), (0, .26), (0, .33), (.012, .345)] if m.fino else [(.03, .225), (0, .28), (.01, .345)], 'tela')
    with m.en(0, -.045, .315): cojin(m, .535, .545, .135, r=.12, bomba=.02)
    patitas(m, .40, .40, .235, r=.013, abre=.045)
@mueble('puf', 'Puf', S, dict(tela='tela-mostaza', goma='goma'), 'banquito apoyapiés living', dict(x=[-.03, .03], z=[-.03, .03]), bajo=1, u=dict(asientos=[[0, .40, 0, 0]]))
def puf(m, D=.46, h=.42): m.cil(0, 0, 0, .02, D / 2 - .04, 'goma', 24, 0); m.almohadon(lambda q: elipse(D - 2 * q, D - 2 * q, 72 if m.fino else 28 if m.medio else 12), [(.02, .018), (.004, .024), (0, .045), (0, h * .5), *([(0, h - .062), (-.003, h - .057), (-.003, h - .053), (0, h - .048)] if m.fino else []), (.004, h - .03), (.018, h - .010), (.05, h - .001), (.11, h + .003)] if m.medio else [(.01, .018), (0, .06), (0, h - .05), (.04, h)], 'tela')
@mueble('banco', 'Banco tapizado', S, dict(tela='tela-gris', pata='metal-negro', goma='goma'), 'pie de cama vestuario espera', dict(x=[-.35, .35], z=[-.08, .08]), contra=1, u=dict(asientos=[[-.3, .45, 0, 0], [.3, .45, 0, 0]]))
def banco(m, w=1.2, d=.4, h=.46):
    with m.en(z=h - .105): cojin(m, w, d, .10, r=.03, bomba=.012)
    m.caja(-w / 2 + .03, -d / 2 + .03, h - .118, w / 2 - .03, d / 2 - .03, h - .10, 'pata', r=.002)
    for s in (-1, 1): m.cano(camino([(s * (w / 2 - .10), -d / 2 + .05, .010), (s * (w / 2 - .10), -d / 2 + .05, h - .115), (s * (w / 2 - .10), d / 2 - .05, h - .115), (s * (w / 2 - .10), d / 2 - .05, .010)], .02, 3 if m.fino else 1), .03, .015, 'pata', .003, arriba=(0, 1, 0)); [m.cil(s * (w / 2 - .10), y, 0, .011, .010, 'goma', 10) for y in (-d / 2 + .05, d / 2 - .05)]
# ---------- casa ----------
C = 'Casa'
@mueble('mueble-tv', 'Mueble para TV', C, dict(cuerpo='mel-roble', frente='mel-blanca', tapa='=cuerpo', manija='metal-negro', pata='metal-negro'), 'rack living televisor bajo', dict(x=[-.02, .02], z=[-.1, .1]), contra=1, u=dict(tapa=.50))
def mueble_tv(m, w=1.8, d=.42, h=.5):
    z0 = .14; patitas(m, w - .24, d - .16, z0, r=.011, abre=.02); t = .018; m.caja(-w / 2, -d / 2, z0, w / 2, d / 2, z0 + t, 'cuerpo', r=.0015); m.caja(-w / 2, -d / 2, h - t, w / 2, d / 2, h, 'tapa', r=.0015); [m.caja(x - t / 2, -d / 2 + .001, z0 + t, x + t / 2, d / 2, h - t, 'cuerpo', r=.001, veta='z') for x in (-w / 2 + t / 2, -w / 6, w / 6, w / 2 - t / 2)]; m.caja(-w / 2 + t, d / 2 - .008, z0 + t, w / 2 - t, d / 2, h - t, 'cuerpo', r=0)
    for s in (-1, 1): x0, x1 = (-w / 2 + t + .002, -w / 6 - t / 2 - .002) if s < 0 else (w / 6 + t / 2 + .002, w / 2 - t - .002); m.caja(x0, -d / 2 + .002, z0 + t + .002, x1, -d / 2 + .020, h - t - .002, 'frente', r=.0012); m.medio and m.caja((x0 + x1) / 2 - .07, -d / 2 - .012, h - t - .045, (x0 + x1) / 2 + .07, -d / 2 + .003, h - t - .039, 'manija', r=.0015)
    m.caja(-w / 6 + t / 2, -d / 2 + .03, .31, w / 6 - t / 2, d / 2 - .01, .322, 'cuerpo', r=.001); m.medio and m.caja(-.16, -d / 2 + .06, .323, .16, d / 2 - .06, .365, 'manija', r=.003)
@mueble('cama', 'Cama de dos plazas', C, dict(madera='mel-roble', tela='tela-perla', tela2='tela-petroleo', sabana='tela-perla'), 'dormitorio matrimonial colchón', contra=1, u=dict(asientos=[[0, .5, .9, 0]]))
def cama(m, w=1.5, L=2.0):
    m.caja(-w / 2 - .03, -L / 2, .10, w / 2 + .03, L / 2, .27, 'madera', r=.004); [m.caja(x - .03, y - .03, 0, x + .03, y + .03, .10, 'madera', r=.003, veta='z') for x in (-w / 2 + .05, w / 2 - .05) for y in (-L / 2 + .08, L / 2 - .08)]
    with m.en(0, L / 2 + .045, .56, rx=-.05): bloque(m, -w / 2 - .05, -.035, -.5, w / 2 + .05, .045, .52, 'tela', r=.03)
    m.almohadon(lambda q: rr(w - .02 - 2 * q, L - .02 - 2 * q, max(.01, .06 - q), 6 if m.fino else 2), [(.02, .27), (0, .29), (0, .45), (.012, .485), (.04, .5), (.12, .505)], 'sabana')
    k = 26 if m.fino else 10; G = []   # acolchado que cae por los costados
    for v in np.linspace(0, 1, 16 if m.fino else 6):
        y = -L / 2 - .012 + v * (L * .66); fila = []
        for u in np.linspace(-1, 1, k): x = u * (w / 2 + .24); c = max(0, abs(x) - w / 2 + .015); z = .528 - max(0, c - .01) * .98 + .006 * sen(x * 21 + y * 5) * (1 - v * .3) + .004 * sen(y * 17 + x * 3); xx = np.sign(x) * (min(abs(x), w / 2 + .012 + .02 * min(1, c * 8)) if c > 0 else abs(x)); fila.append((xx, y, z))
        G.append(fila)
    m.rejilla(np.array(G), 'tela2', voltea=True); B = np.array(G[0]); m.rejilla(np.array([np.column_stack([B[:, 0], B[:, 1] - .004, np.maximum(.30, B[:, 2] - .20)]), B]), 'tela2', voltea=True)
    for s in (-1, 1):
        with m.en(s * .36, L / 2 - .30, .50, rx=.22): cojin(m, .66, .42, .15, 'sabana', r=.09, bomba=.05, ribete=False)
@mueble('mesa-luz', 'Mesa de luz', C, dict(cuerpo='mel-roble', frente='mel-blanca', tapa='=cuerpo', manija='metal-negro', pata='metal-negro'), 'dormitorio velador cajón', dict(x=[-.05, .05], z=[-.05, .05]), contra=1, u=dict(tapa=.52))
def mesa_luz(m, w=.45, d=.4, h=.52):
    z0 = .16; patitas(m, w - .12, d - .12, z0, r=.010, abre=.02); m.caja(-w / 2, -d / 2 + .0195, z0, w / 2, d / 2, h - .018, 'cuerpo', r=.0015, veta='z'); m.caja(-w / 2, -d / 2, h - .018, w / 2, d / 2, h, 'tapa', r=.0015); H = (h - .018 - z0) / 2
    for i in range(2): m.caja(-w / 2 + .002, -d / 2, z0 + i * H + .0015, w / 2 - .002, -d / 2 + .018, z0 + (i + 1) * H - .0015, 'frente', r=.0012); m.medio and m.caja(-.06, -d / 2 - .012, z0 + (i + 1) * H - .035, .06, -d / 2 + .001, z0 + (i + 1) * H - .029, 'manija', r=.0015)
@mueble('placard', 'Placard', C, dict(cuerpo='mel-blanca', frente='mel-roble', tapa='=cuerpo', manija='metal-negro', pata='metal-negro'), 'ropero dormitorio armario', dict(x=[-.02, .02], z=[-.1, .1]), contra=1)
def placard(m, w=1.8, d=.6, h=2.3):
    from modelos.guardado import cuerpo, puertas; cuerpo(m, w, d, h, .08); puertas(m, w, d, .082, h - .024, 4)
@mueble('lavarropas', 'Lavarropas', C, dict(electro='metal-blanco', metal='cromo', vidrio='vidrio-gris', plastico='plastico-negro'), 'lavadero ropa', contra=1, u=dict(tapa=.85))
def lavarropas(m, w=.6, d=.58, h=.85):
    m.caja(-w / 2, -d / 2 + .012, .02, w / 2, d / 2, h - .022, 'electro', r=.006, n=2); m.caja(-w / 2, -d / 2 + .004, h - .022, w / 2, d / 2, h, 'electro', r=.005, n=2); [m.cil(x, y, 0, .022, .02, 'goma', 12) for x in (-.25, .25) for y in (-.22, .22)]; m.caja(-w / 2 + .002, -d / 2 + .004, h - .145, w / 2 - .002, -d / 2 + .03, h - .024, 'electro', r=.004)
    with m.en(0, -d / 2 + .010, .40, rx=pi / 2): m.torno([(.215, 0), (.212, .012), (.195, .022), (.172, .024), (.165, .012)], 'metal', 40, ang=40); m.torno([(.165, .012), (.150, .006), (.10, -.03), (0, -.05)], 'vidrio', 30); m.torno([(.16, -.002), (0, -.12)], 'plastico', 24); m.caja(.185, -.03, .015, .20, .03, .034, 'metal', r=.004)
    if m.medio:
        with m.en(0, -d / 2 + .004, h - .084, rx=pi / 2): m.torno([(.030, 0), (.030, .012), (.026, .016), (0, .016)], 'metal', 24, cx=.02); m.cara(.10, .034, 'visor', .15, 0, .0006, est('heladera')); m.placa(rr(.16, .07, .006, 2, -.20, 0), 0, .002, 'electro', r=.001)
