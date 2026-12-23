# Baño: artefactos, muebles y accesorios.
from taller import *
from catalogo import mueble, est
from modelos.cocina import canilla
B = 'Baño'
def loft(m, L, zona, tapa=False, base=False, voltea=True):   # contornos de n puntos (x, y) a distintas alturas, de abajo hacia arriba
    A = np.array([np.column_stack([P, np.full(len(P), z)]) for P, z in L]); m.rejilla(A, zona, cv=True, voltea=voltea)
    if tapa: m.tapar(A[-1], zona)
    if base: m.tapar(A[0], zona, arriba=False)
def taza_(w, d, n, cy=0, p=2.35):   # planta de inodoro: redonda adelante y más recta atrás
    a = np.arange(n) * 2 * pi / n; c, s = np.cos(a), np.sin(a); e = np.where(s > 0, 3.4, 2.05); return np.stack([w / 2 * np.sign(c) * abs(c) ** (2 / e), cy + d / 2 * np.sign(s) * abs(s) ** (2 / e)], 1)
@mueble('inodoro', 'Inodoro', B, dict(loza='loza', asiento='plastico-blanco', cromo='cromo'), 'water sanitario mochila', dict(), contra=1, u=dict(asientos=[[0, .43, .10, 0]], respaldo=.2))
def inodoro(m, w=.37, d=.66):
    n = 40 if m.fino else 20 if m.medio else 10; y0 = -d / 2 + .23; q = lambda a, b, y=0: taza_(a, b, n, y0 + y)
    loft(m, [(q(.21, .40, .10), 0), (q(.215, .41, .10), .02), (q(.20, .39, .10), .10), (q(.21, .40, .09), .19), (q(.29, .44, .05), .29), (q(.355, .455, .012), .365), (q(.365, .46, .005), .392), (q(.360, .455, .005), .402)] if m.medio else [(q(.21, .40, .10), 0), (q(.21, .40, .09), .19), (q(.365, .46, .005), .40)], 'loza', tapa=True)
    m.caja(-.10, y0 + .13, 0, .10, d / 2 - .02, .30, 'loza', r=.03, n=3 if m.fino else 1); m.caja(-.175, d / 2 - .235, .30, .175, d / 2, .405, 'loza', r=.02, n=3 if m.fino else 1)
    loft(m, [(q(.358, .448, .004), .4035), (q(.366, .456, .004), .408), (q(.366, .456, .004), .416), (q(.360, .450, .004), .420)], 'asiento', tapa=True)
    loft(m, [(q(.362, .452, .004), .4215), (q(.367, .457, .004), .425), (q(.366, .456, .004), .434), (q(.345, .435, .004), .441), (q(.22, .30, .004), .4445)] if m.medio else [(q(.366, .456, .004), .4215), (q(.36, .45, .004), .44)], 'asiento', tapa=True); [m.cil(x, y0 + .232, .405, .438, .012, 'asiento', 12) for x in (-.075, .075)]
    m.placa(rr(w, .17, .035, 5 if m.fino else 2, 0, d / 2 - .086), .402, .745, 'loza', r=.006, n=2); m.placa(rr(w + .012, .182, .04, 5 if m.fino else 2, 0, d / 2 - .088), .745, .775, 'loza', r=.010, n=2); m.torno([(.024, .775), (.024, .779), (.020, .7815), (0, .7815)], 'cromo', 24, cx=0, cy=d / 2 - .088)
@mueble('mingitorio', 'Mingitorio', B, dict(loza='loza', cromo='cromo', panel='mel-gris'), 'urinario baño', apoyo='pared', contra=1)
def mingitorio(m, w=.36, d=.33, h=.62):   # se cuelga: la base va a 45 cm del piso. Cuerpo de frente, con la boca hundida y el labio de abajo que sale
    k = 7 if m.fino else 3; out = lambda s, r: rr(w - 2 * s, h - 2 * s, r, k, 0, h / 2); N = 4 * (k + 1); sale = lambda y: .155 + .165 * math.exp(-((y - .17) / .15) ** 2) - .03 * max(0, (y - .42) / .2)
    boca = lambda f: np.stack([out(0, .10)[:, 0] * .74 * f, h * .50 + (out(0, .10)[:, 1] - h * .50) * .76 * f + .012], 1); A = [np.column_stack([out(.03, .11), np.zeros(N)])]
    for s, r, q in ((.012, .115, .45), (0, .12, .80), (.006, .115, .94), (.018, .105, 1.0)): P = out(s, r); A.append(np.column_stack([P, [sale(y) * q for y in P[:, 1]]]))
    for f, q, hun in ((1.0, 1.0, .003), (.965, .95, .010), (.90, .55, .0), (.74, .22, .0), (.45, .15, .0)): P = boca(f); A.append(np.column_stack([P, [max(.035, sale(y) * q - hun) for y in P[:, 1]]]))
    with m.en(0, d / 2, 0, rx=pi / 2): m.rejilla(np.array(A), 'loza', cv=True, voltea=True); m.tapar(A[-1], 'loza')
    m.medio and m.cil(0, -.02, .118, .124, .028, 'cromo', 20, .002); m.cilen((0, d / 2 - .04, h - .01), (0, d / 2 - .04, h + .12), .011, 'cromo', 14); m.cil(0, d / 2 - .04, h + .10, h + .185, .026, 'cromo', 20, .004); m.cil(0, d / 2 - .04, h + .183, h + .20, .020, 'cromo', 18, .003); m.cilen((0, d / 2 - .04, h + .06), (0, d / 2, h + .06), .012, 'cromo', 14)
@mueble('lavamanos', 'Lavamanos con mueble', B, dict(cuerpo='mel-roble', frente='=cuerpo', loza='loza', manija='metal-negro', cromo='cromo'), 'vanitory pileta canilla baño', dict(), contra=1, u=dict(tapa=.86))
def lavamanos(m, w=.8, d=.46, h=.86, patas=True):
    t = .02; m.caja(-w / 2 + .005, -d / 2 + .03, .30, w / 2 - .005, d / 2, h - .06, 'cuerpo', r=.0015, sin='+z'); H = (h - .06 - .30) / 2
    for i in range(2): m.caja(-w / 2 + .005, -d / 2 + .010, .30 + i * H + .0015, w / 2 - .005, -d / 2 + .029, .30 + (i + 1) * H - .0015, 'frente', r=.0012); m.medio and m.caja(-.10, -d / 2 - .010, .30 + (i + 1) * H - .035, .10, -d / 2 + .011, .30 + (i + 1) * H - .027, 'manija', r=.0015)
    a, b = w * .33, d * .33; k = 6 if m.fino else 3; yc = -.035; z = h; P = lambda s, r: rr(2 * a + 2 * s, 2 * b + 2 * s, max(.01, r), k, 0, yc); E_ = rr(w, d, .012, k)   # mesada de loza con la bacha integrada
    m.placa(E_, h - .06, h - .001, 'loza', r=.005, n=2, sin='+z'); K_ = len(E_); borde = rr(w - .010, d - .010, .010, k); Q = [np.column_stack([borde, np.full(K_, z)]), np.column_stack([P(.004, .064), np.full(K_, z)]), np.column_stack([P(-.004, .056), np.full(K_, z - .006)]), np.column_stack([P(-.018, .05), np.full(K_, z - .07)]), np.column_stack([P(-.05, .04), np.full(K_, z - .105)]), np.column_stack([P(-.09, .02), np.full(K_, z - .112)])]
    m.malla(np.vstack(Q[:2]), [(i, (i + 1) % K_, K_ + (i + 1) % K_, K_ + i) for i in range(K_)], 'loza'); m.rejilla(np.array(Q[1:]), 'loza', cv=True, voltea=True); m.tapar(Q[-1], 'loza'); m.torno([(.022, z - .1118), (.020, z - .1095), (0, z - .1095)], 'cromo', 20, cx=0, cy=yc); canilla(m, 0, d / 2 - .055, h, .11, .13)
    if patas: [m.caja(x - .012, y - .012, 0, x + .012, y + .012, .30, 'manija', r=.002, veta='z') for x in (-w / 2 + .03, w / 2 - .03) for y in (-d / 2 + .05, d / 2 - .03)]
@mueble('mesada-bano', 'Mesada de baño con dos bachas', B, dict(piedra='cuarzo', loza='loza', cromo='cromo', pata='metal-grafito'), 'lavatorio público doble oficina', dict(x=[-.02, .02]), contra=1, u=dict(tapa=.86))
def mesada(m, w=1.6, d=.52, h=.86):
    m.caja(-w / 2, -d / 2, h - .03, w / 2, d / 2, h, 'piedra', r=.002); m.caja(-w / 2, -d / 2, h - .16, w / 2, -d / 2 + .02, h - .03, 'piedra', r=.0015); m.caja(-w / 2, d / 2 - .015, h, w / 2, d / 2, h + .10, 'piedra', r=.0015)
    for x in (-w / 2 + .06, w / 2 - .06): m.cano(camino([(x, -d / 2 + .06, .02), (x, -d / 2 + .06, h - .05), (x, d / 2 - .03, h - .05), (x, d / 2 - .03, .02)], 0, cerrado=True), .04, .03, 'pata', .003, cerrado=True, arriba=(1, 0, 0))
    m.caja(-w / 2 + .06, d / 2 - .05, .16, w / 2 - .06, d / 2 - .02, .19, 'pata', r=.002)
    n = 40 if m.fino else 18
    for x in (-w / 4, w / 4):   # bacha de apoyo
        with m.en(x, -.02, h): loft(m, [(elipse(.24, .22, n, 2.4), 0), (elipse(.34, .31, n, 2.4), .035), (elipse(.40, .36, n, 2.4), .105), (elipse(.402, .362, n, 2.4), .117), (elipse(.396, .356, n, 2.4), .121), (elipse(.386, .346, n, 2.4), .117), (elipse(.36, .32, n, 2.4), .075), (elipse(.27, .24, n, 2.4), .028), (elipse(.14, .13, n, 2.4), .018)], 'loza', tapa=True); m.torno([(.022, .0185), (.020, .021), (0, .021)], 'cromo', 18)
        canilla(m, x, .205, h, .25, .15)
@mueble('espejo-bano', 'Espejo', B, dict(espejo='espejo', marco='metal-negro'), 'baño pared', dict(x=[-.1, .1], y=[.2, .6]), apoyo='pared', contra=1)
def espejo(m, w=.7, h=.8):
    with m.en(0, .0125, h / 2, rx=pi / 2): m.placa(rr(w, h, .03, 6 if m.fino else 2), 0, .022, 'marco', r=.002); m.placa(rr(w - .012, h - .012, .024, 6 if m.fino else 2), .0218, .0232, 'espejo', r=.0005)
@mueble('secamanos', 'Secamanos', B, dict(metal='inox', plastico='plastico-negro', led='luz-led'), 'aire baño pared', apoyo='pared')
def secamanos(m, w=.27, d=.16, h=.30):
    with m.en(y=d / 2, rx=pi / 2): k = 6 if m.fino else 2; f = lambda s, r, dy=0: rr(w - 2 * s, h - 2 * s, r, k, 0, h / 2 + dy); A = [np.column_stack([f(s, r), np.full(4 * (k + 1), z)]) for s, r, z in ((0, .03, 0), (0, .03, d * .62), (.010, .035, d * .85), (.03, .04, d * .97), (.07, .04, d))]; G = np.array(A); m.rejilla(G, 'metal', cv=True, voltea=True, uv=np.stack([np.concatenate([q, q[:, :1]], 1) for q in (G[:, :, 0] + np.sign(G[:, :, 0]) * (d - G[:, :, 2]), G[:, :, 1])], -1)); m.tapar(A[-1], 'metal')   # el cepillado, siempre horizontal
    m.caja(-.055, -.045, -.004, .055, .02, .006, 'plastico', r=.003)
    if m.fino:
        with m.en(.0, -d / 2 - .0008, .055, rx=pi / 2): m.cara(.012, .004, 'led')
@mueble('dispenser-toallas', 'Dispensador de toallas', B, dict(plastico='plastico-blanco', visor2='plastico-gris', papel='papel'), 'papel manos baño pared', apoyo='pared')
def toallas(m, w=.27, d=.12, h=.36): m.caja(-w / 2, -d / 2, .02, w / 2, d / 2, h, 'plastico', r=.018, n=3); m.caja(-.02, -d / 2 - .001, .10, .02, -d / 2 + .004, h - .09, 'visor2', r=.0015); m.caja(-w / 2 + .03, -d / 2 + .03, .008, w / 2 - .03, d / 2 - .03, .022, 'visor2', r=0); m.caja(-.10, -.012, -.045, .10, -.010, .012, 'papel', r=0)
@mueble('dispenser-jabon', 'Dispensador de jabón', B, dict(plastico='plastico-blanco', visor2='plastico-gris'), 'baño pared alcohol', apoyo='pared')
def jabon(m, w=.10, d=.11, h=.24): m.caja(-w / 2, -d / 2 + .012, .02, w / 2, d / 2, h, 'plastico', r=.014, n=3); m.caja(-w / 2 + .012, -d / 2, .0, w / 2 - .012, -d / 2 + .022, .085, 'visor2', r=.006, n=2); m.caja(-.012, -d / 2 + .009, .12, .012, -d / 2 + .015, .20, 'visor2', r=.002)
@mueble('portarrollo', 'Portarrollo', B, dict(cromo='cromo', papel='papel'), 'papel higiénico baño pared', apoyo='pared')
def rollo(m):

    with m.en(-.07, .06, .06, rx=pi / 2): m.torno([(.024, 0), (.023, .006), (.008, .009), (.007, .07)], 'cromo', 20)
    m.cilen((-.077, -.010, .06), (.065, -.010, .06), .007, 'cromo', 12); m.cilen((-.052, -.010, .047), (.052, -.010, .047), .052, 'papel', 30, .002); m.caja(-.050, -.063, -.07, .050, -.0615, .045, 'papel', r=0)
@mueble('barra-apoyo', 'Barra de apoyo', B, dict(metal='inox'), 'accesible discapacidad agarre baño pared', dict(x=[-.2, .2]), apoyo='pared')
def apoyo(m, w=.7):
    y = .045; m.tubo(camino([(-w / 2 + .04, y, .04), (-w / 2 + .04, -.03, .04), (w / 2 - .04, -.03, .04), (w / 2 - .04, y, .04)], .04, 7 if m.fino else 3), .016, 'metal', 16, tapas=False)
    for s in (-1, 1):
        with m.en(s * (w / 2 - .04), y, .04, rx=pi / 2): m.torno([(.040, 0), (.040, .006), (.034, .010), (.016, .010)], 'metal', 24)
@mueble('cubiculo', 'Cubículo de baño', B, dict(panel='mel-perla', frente='=panel', metal='inox', rojo='plastico-verde'), 'división tabique puerta inodoro público', dict(y=[.5, 1.6], z=[-.3, .3]))
def cubiculo(m, w=.95, d=1.45, h=2.0):   # un costado, el frente con su puerta y las patas; varios seguidos comparten costados
    e = .018; [m.caja(s * w / 2 - e / 2, -d / 2, .15, s * w / 2 + e / 2, d / 2, h, 'panel', r=.0012, veta='z') for s in (-1, 1)]; p = .62; x0 = -p / 2
    m.caja(-w / 2, -d / 2, .15, x0 - .002, -d / 2 + e, h, 'panel', r=.0012, veta='z'); m.caja(p / 2 + .002, -d / 2, .15, w / 2, -d / 2 + e, h, 'panel', r=.0012, veta='z')
    m.caja(-w / 2, -d / 2 - .004, h, w / 2, -d / 2 + e + .004, h + .035, 'metal', r=.002)
    for x in (-w / 2, x0 - .05, p / 2 + .05, w / 2): m.cil(x + (.02 if x < -w / 2 + .01 else -.02 if x > w / 2 - .01 else 0), -d / 2 + e / 2, 0, .155, .012, 'metal', 14); m.cil(x + (.02 if x < -w / 2 + .01 else -.02 if x > w / 2 - .01 else 0), -d / 2 + e / 2, 0, .006, .026, 'metal', 18)
    with m.en(x0, -d / 2 + e / 2, 0, rz=.55):   # la puerta queda entornada hacia adentro, como cuando está libre: así de arriba se ve el inodoro y no un cajón cerrado
        m.caja(.004, -e / 2, .17, p - .002, e / 2, h - .02, 'frente', r=.0012, veta='z')
        if m.medio:
            for s in (-1, 1):
                with m.en(p - .055, s * e / 2, 1.02, rx=-s * pi / 2): m.torno([(.026, 0), (.026, .008), (.022, .011), (.0, .011)], 'metal', 22); m.caja(-.012, -.003, .011, .012, .003, .014, 'rojo', r=.0008)
            for z in (.35, 1.75): m.cil(.0, 0, z - .045, z + .045, .009, 'metal', 14, .001)
@mueble('ducha', 'Ducha con mampara', B, dict(loza='loza', vidrio='vidrio', metal='cromo'), 'baño casa box', contra=1)
def ducha(m, w=.9, d=.9, h=2.0):
    m.placa(rr(w, d, .03, 4 if m.fino else 1), 0, .05, 'loza', r=.006, n=2, sin='+z'); k = 5; A = [np.column_stack([rr(w - 2 * s, d - 2 * s, max(.01, .03 - s), k), np.full(4 * (k + 1), z)]) for s, z in ((.006, .05), (.03, .05), (.045, .032), (.40, .026))]; m.rejilla(np.array(A), 'loza', cv=True, voltea=True); m.tapar(A[-1], 'loza'); m.torno([(.045, .0265), (.040, .029), (0, .029)], 'metal', 24)
    m.caja(-w / 2 + .012, -d / 2 + .012, .052, w / 2 - .012, -d / 2 + .020, h, 'vidrio', r=0); m.caja(w / 2 - .020, -d / 2 + .02, .052, w / 2 - .012, d / 2, h, 'vidrio', r=0); m.caja(-w / 2 + .005, -d / 2 + .006, h, w / 2 - .005, -d / 2 + .026, h + .025, 'metal', r=.002); m.caja(w / 2 - .026, -d / 2 + .006, h, w / 2 - .006, d / 2, h + .025, 'metal', r=.002, veta='y'); m.caja(-.02, -d / 2 - .012, .95, -.008, -d / 2 + .012, 1.15, 'metal', r=.003)
    m.tubo(camino([(-.12, d / 2 - .03, 1.0), (-.12, d / 2 - .03, 2.08), (-.12, d / 2 - .36, 2.08)], .05, 5 if m.fino else 2), .010, 'metal', 12); m.torno([(.10, 2.058), (.105, 2.063), (.10, 2.070), (.02, 2.082), (0, 2.082)], 'metal', 30, cx=-.12, cy=d / 2 - .36); m.caja(-.20, d / 2 - .045, 1.0, -.04, d / 2 - .005, 1.04, 'metal', r=.010, n=2); [m.cilen((-.12 + s * .08, d / 2 - .025, 1.02), (-.12 + s * .115, d / 2 - .025, 1.02), .018, 'metal', 16) for s in (-1, 1)]
