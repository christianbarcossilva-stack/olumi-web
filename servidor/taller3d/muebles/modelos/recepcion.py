# Mostradores, puestos de atención, capacitación, consultorio y comercio.
from taller import *
from catalogo import mueble, est
from modelos.escritorios import portico, nivelador, pasacables, bandeja, tapa
R, A = 'Reunión y recepción', 'Comercio y atención'
MO = dict(frente='mel-roble', cuerpo='mel-blanca', mesada='cuarzo', zocalo='metal-negro', luz='luz', metal='aluminio')
def mostrador_(m, w, x0=0, costado=(1, 1)):   # de frente al público (-y): listones, tira de luz, tapa alta de piedra; atrás, la mesa de trabajo
    h, hb, d = 1.10, .74, .72; m.caja(x0 - w / 2 + .03, -d / 2 + .05, 0, x0 + w / 2 - .03, -d / 2 + .10, .09, 'zocalo', r=0); m.caja(x0 - w / 2, -d / 2 + .03, .09, x0 + w / 2, -d / 2 + .055, h - .04, 'cuerpo', r=.001)
    if m.medio:
        n = int(w / .045); [m.caja(x0 - w / 2 + (i + .5) * w / n - .014, -d / 2 + .010, .095, x0 - w / 2 + (i + .5) * w / n + .014, -d / 2 + .031, h - .075, 'frente', r=.002, veta='z', sin='+y') for i in range(n if m.fino else n)]
    else: m.caja(x0 - w / 2, -d / 2 + .012, .095, x0 + w / 2, -d / 2 + .031, h - .075, 'frente', r=0, veta='z')
    m.caja(x0 - w / 2 + .01, -d / 2 + .018, h - .066, x0 + w / 2 - .01, -d / 2 + .030, h - .058, 'luz', r=0); m.caja(x0 - w / 2 - .01, -d / 2 - .02, h - .04, x0 + w / 2 + .01, -d / 2 + .30, h, 'mesada', r=.002)
    m.caja(x0 - w / 2 + .018, -d / 2 + .055, hb - .025, x0 + w / 2 - .018, d / 2, hb, 'cuerpo', r=.0015)
    for s, hay in zip((-1, 1), costado):
        if hay: m.caja(x0 + s * w / 2, -d / 2 + .055, 0, x0 + s * (w / 2 - .018), d / 2 - .04, hb - .025, 'cuerpo', r=.001, veta='z'); m.caja(x0 + s * w / 2, -d / 2 + .055, hb - .025, x0 + s * (w / 2 - .018), -d / 2 + .27, h - .04, 'cuerpo', r=.001, veta='z')
    m.caja(x0 + w / 2 - .46, -.02, .10, x0 + w / 2 - .04, d / 2 - .06, hb - .025, 'cuerpo', r=.001, veta='z') if costado[1] else 0
@mueble('mostrador', 'Mostrador de recepción', R, MO, 'recepción entrada atención público', mesa=1, u=dict(tapa=.74))
def mostrador(m): mostrador_(m, 1.8)
@mueble('mostrador-l', 'Mostrador en L', R, MO, 'recepción entrada atención público esquina', mesa=1, u=dict(tapa=.74))
def mostrador_l(m):   # el ala vuelve hacia atrás por la izquierda
    with m.en(0, -.54): mostrador_(m, 2.4, costado=(0, 1))
    with m.en(-1.2 + .36, .27, 0, rz=-pi / 2): mostrador_(m, 1.62 - .72 + .36, -.18, costado=(1, 0))
PAN = dict(tapa='mel-blanca', canto='=tapa', panel='tela-gris', pata='metal-blanco', plastico='plastico-negro')
@mueble('puesto-cabina', 'Puesto de atención telefónica', 'Escritorios', PAN, 'call center box cubículo separador', dict(x=[-.35, .35]), mesa=1, contra=1, u=dict(tapa=.74))
def cabina_puesto(m, w=1.2, d=.7, h=.74, hp=1.22):   # mesa con tres paneles altos: varios seguidos hacen la fila
    tapa(m, w - .03, d - .02, h, 0, -.01); pasacables(m, 0, d / 2 - .08, h); e = .028
    with m.en(0, d / 2 - e / 2, .06, rx=pi / 2): m.placa(rr(w, hp, .012, 3 if m.fino else 1, 0, hp / 2), -e / 2, e / 2, 'panel', r=.005, n=2)
    for s in (-1, 1):
        with m.en(s * (w / 2 - e / 2), 0, .06, rx=pi / 2, rz=pi / 2): m.placa(rr(d, hp, [.012, .012, .12, .012] if s else .01, 6 if m.fino else 2, 0, hp / 2), -e / 2, e / 2, 'panel', r=.005, n=2)
        m.caja(s * (w / 2 - e) , -d / 2 + .02, 0, s * w / 2, d / 2, .062, 'pata', r=.003)
    bandeja(m, -.40, .40, .22, h - .03)
@mueble('mesa-plegable', 'Mesa rebatible con ruedas', R, dict(tapa='mel-blanca', canto='mel-roble', pata='metal-grafito', goma='goma', plastico='plastico-negro'), 'capacitación aula curso', dict(x=[-.4, .4]), mesa=1, u=dict(tapa=.74))
def rebatible(m, w=1.4, d=.5, h=.74):
    m.placa(rr(w, d, .03, 5 if m.fino else 1), h - .025, h, 'tapa', r=.0016, canto='canto')
    for s in (-1, 1):
        x = s * (w / 2 - .16); m.cano([(x, .06, .10), (x, .02, h - .05)], .05, .03, 'pata', .006, arriba=(1, 0, 0)); m.barrido([(x, -.24, .085), (x, .24, .085)], rr(.045, .032, .010, 2 if m.fino else 1), 'pata', punta=.008); m.caja(x - .03, -.18, h - .055, x + .03, .18, h - .0255, 'pata', r=.003)
        for y in (-.22, .22): m.caja(x - .010, y - .010, .055, x + .010, y + .02, .072, 'plastico', r=.003); [m.cilen((x + q * .012 - .005, y + .006, .029), (x + q * .012 + .005, y + .006, .029), .029, 'goma', 14, .002) for q in (-1, 1)]
    m.cano([(-w / 2 + .16, .035, h - .16), (w / 2 - .16, .035, h - .16)], .05, .025, 'pata', .004, tapas=False); m.caja(-w / 2 + .22, .20, h - .32, w / 2 - .22, .204, h - .03, 'pata', r=0)
@mueble('atril', 'Atril', R, dict(frente='mel-roble', pata='metal-negro'), 'orador conferencia presentación')
def atril(m, w=.56, h=1.12):
    m.placa(rr(w, .42, .02, 3 if m.fino else 1), 0, .018, 'pata', r=.003); m.caja(-.16, .02, .018, .16, .045, h - .10, 'frente', r=.002, veta='z')
    with m.en(0, .01, h - .06, rx=.30): m.caja(-w / 2, -.21, -.010, w / 2, .21, .010, 'frente', r=.002); m.caja(-w / 2, -.222, -.010, w / 2, -.208, .034, 'frente', r=.002)
@mueble('camilla', 'Camilla de revisación', A, dict(cuero='cuero-hueso', cuerpo='mel-blanca', frente='mel-blanca', metal='cromo', papel='papel', manija='metal-gris'), 'consultorio médico enfermería', contra=1)
def camilla(m, w=1.85, d=.62, h=.74):   # la cabecera va a la izquierda
    m.caja(-w / 2 + .12, -d / 2 + .06, .08, w / 2 - .12, d / 2 - .04, .60, 'cuerpo', r=.002); m.caja(-w / 2 + .15, -d / 2 + .10, 0, w / 2 - .15, d / 2 - .08, .08, 'manija', r=0); m.caja(-w / 2, -d / 2 + .01, .60, w / 2, d / 2 - .01, .635, 'metal', r=.003); a = (w - .24) / 3
    for i in range(3): x = -w / 2 + .12 + i * a; m.caja(x + .002, -d / 2 + .042, .085, x + a - .002, -d / 2 + .061, .595, 'frente', r=.0012, veta='z'); m.medio and m.caja(x + a / 2 - .05, -d / 2 + .030, .54, x + a / 2 + .05, -d / 2 + .043, .548, 'manija', r=.0015)
    from modelos.living import cojin
    with m.en(.23, 0, .636): cojin(m, w - .47, d, .085, 'cuero', r=.03, bomba=.004)
    with m.en(-w / 2 + .235, 0, .636, ry=.36):
        with m.en(-.0, 0, .02): cojin(m, .47, d, .085, 'cuero', r=.03, bomba=.004)
    m.caja(-.22, -d / 2 + .10, .7235, w / 2 - .03, d / 2 - .10, .7245, 'papel', r=0)
# ---------- comercio ----------
@mueble('gondola', 'Góndola', A, dict(pata='metal-blanco', estante='metal-blanco', panel='metal-gris', caja1='plastico:#c8573d', caja2='plastico:#3f6f93', caja3='plastico:#d8a93b', caja4='plastico:#5f8a63', papel='papel'), 'supermercado ferretería estante exhibidor local', dict(x=[-.02, .02]), contra=1)
def gondola(m, w=1.0, d=.47, h=1.6):
    m.caja(-w / 2, d / 2 - .03, .0, w / 2, d / 2, h, 'panel', r=.001); [m.caja(x - .018, d / 2 - .05, 0, x + .018, d / 2, h, 'pata', r=.002, veta='z') for x in (-w / 2 + .018, w / 2 - .018)]; m.caja(-w / 2, -d / 2, 0, w / 2, d / 2 - .03, .14, 'estante', r=.003); R_ = np.random.default_rng(7); zs = [.14, .50, .86, 1.22]
    for i, z in enumerate(zs):
        y0 = -d / 2 if i == 0 else -d / 2 + .07
        if i: m.caja(-w / 2 + .004, y0, z - .025, w / 2 - .004, d / 2 - .03, z, 'estante', r=.002)
        m.caja(-w / 2 + .004, y0 - .006, z - .034, w / 2 - .004, y0, z + .004, 'papel', r=.001); x = -w / 2 + .03
        while x < w / 2 - .08:
            q = f'caja{int(R_.integers(1, 5))}'; ww = float(R_.uniform(.07, .13)); hh = float(R_.uniform(.14, .26)); n = int(min(R_.integers(1, 4), (w / 2 - .02 - x) // ww))
            for k in range(max(0, n)):
                if m.fino or k == 0:
                    a = x + k * ww
                    if (i + k) % 3 == 1: m.torno([(0, z), (ww * .42, z), (ww * .42, z + hh * .8), (ww * .2, z + hh * .9), (ww * .2, z + hh), (0, z + hh)], q, 14, cx=a + ww / 2, cy=y0 + .06 + ww * .42)
                    else: m.caja(a + .002, y0 + .03, z, a + (ww if m.fino else ww * n) - .003, y0 + .03 + .16, z + hh, q, r=.002)
            x += max(1, n) * ww + .012
@mueble('exhibidor', 'Exhibidor con vidrio', A, dict(cuerpo='mel-blanca', vidrio='vidrio', metal='aluminio', luz='luz', estante='vidrio'), 'vitrina mostrador comercio joyería celulares', dict(x=[-.3, .3]), mesa=0, contra=0, u=dict(tapa=1.0))
def exhibidor(m, w=1.2, d=.5, h=1.0):
    m.caja(-w / 2, -d / 2, .06, w / 2, d / 2, .50, 'cuerpo', r=.002); m.caja(-w / 2 + .03, -d / 2 + .03, 0, w / 2 - .03, d / 2 - .03, .06, 'metal', r=0); m.caja(-w / 2, -d / 2, h - .012, w / 2, d / 2, h, 'vidrio', r=0); m.caja(-w / 2 + .006, -d / 2 + .003, .50, w / 2 - .006, -d / 2 + .010, h - .012, 'vidrio', r=0); [m.caja(s * w / 2, -d / 2 + .004, .50, s * (w / 2 - .007), d / 2 - .004, h - .012, 'vidrio', r=0) for s in (-1, 1)]
    for x in (-w / 2, w / 2 - .016):
        for y in (-d / 2, d / 2 - .016): m.caja(x, y, .50, x + .016, y + .016, h - .012, 'metal', r=.001, veta='z')
    for y in (-d / 2, d / 2 - .016): m.caja(-w / 2, y, h - .026, w / 2, y + .016, h - .012, 'metal', r=.001)
    m.caja(-w / 2 + .02, d / 2 - .012, .50, w / 2 - .02, d / 2 - .004, h - .02, 'cuerpo', r=0); m.caja(-w / 2 + .03, -d / 2 + .03, .74, w / 2 - .03, d / 2 - .02, .748, 'vidrio', r=0); m.caja(-w / 2 + .03, -d / 2 + .020, h - .032, w / 2 - .03, -d / 2 + .030, h - .024, 'luz', r=0)
@mueble('punto-venta', 'Caja registradora', A, dict(plastico='plastico-negro', pantalla='pantalla-tablero', metal='metal-grafito', papel='papel', visor='visor'), 'pos comercio cobrar ticket', ap='mesa')
def pos(m):
    m.caja(-.20, -.19, 0, .20, .20, .09, 'metal', r=.005); m.caja(-.185, -.194, .012, .185, -.185, .080, 'plastico', r=.003); m.cil(-.06, .03, .09, .16, .035, 'plastico', 18)
    with m.en(-.06, .02, .255, rx=-.28):
        with m.en(rx=pi / 2): m.placa(rr(.34, .23, .010, 3 if m.fino else 1), -.02, .010, 'plastico', r=.004); m.cara(.31, .195, 'pantalla', z=.0104)
    m.caja(.09, -.06, .09, .19, .10, .20, 'plastico', r=.010, n=2); m.caja(.105, -.02, .198, .175, -.017, .25, 'papel', r=0)
