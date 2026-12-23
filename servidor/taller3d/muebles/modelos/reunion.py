# Mesas de reunión, mesas bajas y mostradores.
from taller import *
from catalogo import mueble, est
from modelos.escritorios import portico, larguero, bandeja, nivelador, cable
R = 'Reunión y recepción'
MESA = dict(tapa='nogal', canto='=tapa', pata='metal-negro', metal='aluminio')

def caja_conexion(m, x, y, z, w=.27, d=.125):   # caja de conexión embutida: marco, tapa y el cepillo por donde salen los cables
    if not m.medio: return
    m.placa(rr(w, d, .006, 3 if m.fino else 1, x, y), z - .004, z + .0014, 'metal', r=.0009)
    if m.fino: m.placa(rr(w - .012, d - .040, .004, 2, x, y + .013), z, z + .0022, 'metal', r=.0007); m.caja(x - w / 2 + .010, y - d / 2 + .007, z, x + w / 2 - .010, y - d / 2 + .024, z + .0020, 'goma', r=.0004)
@mueble('mesa-reunion', 'Mesa de reunión', R, MESA, 'sala directorio rectangular 180 240', dict(x=[-.45, .45], y=[.1, .6], z=[-.22, .22]), mesa=1, u=dict(tapa=.74))
def reunion(m, w=2.4, d=1.1, h=.74):
    m.placa(rr(w, d, .045, 6 if m.fino else 2) if m.medio else rr(w, d, .045, 1), h - .028, h, 'tapa', r=.0016, canto='canto', chaflan=(.016, .013) if m.fino else None); x = w / 2 - .36
    for s in (-1, 1): portico(m, s * x, d - .22, h - .0285, .06, .03, .07)
    for y in (-.20, .20): larguero(m, -x, x, y, h - .029, .05, .025)
    bandeja(m, -.36, .36, 0, h - .03, .16, .09); caja_conexion(m, 0, 0, h)
    if m.fino: cable(m, [(-.2, 0, h - .1), (-.5, .05, h - .13), (-x + .03, .06, h - .05), (-x + .02, .42, h - .06), (-x + .02, .515, .35), (-x + .02, .55, .01)])
def barco(w, d, e, r=.05, n=9):   # planta de barco: más ancha en el medio
    x = np.linspace(-w / 2, w / 2, n); y = d / 2 - (d - e) / 2 * (2 * x / w) ** 2; P = [(a, -b) for a, b in zip(x, y)] + [(a, b) for a, b in zip(x[::-1], y[::-1])]; R_ = [0] * len(P); [R_.__setitem__(i, r) for i in (0, n - 1, n, 2 * n - 1)]; return redondear(P, R_, 5)
@mueble('mesa-barco', 'Mesa de directorio', R, {**MESA, 'cuerpo': '=tapa', 'zocalo': 'metal-negro'}, 'reunión grande barco 320 conexión', dict(x=[-.4, .4], y=[.15, .6]), mesa=1, u=dict(tapa=.75))
def directorio(m, w=3.2, d=1.2, h=.75):
    m.placa(barco(w, d, .92, .06, 13 if m.fino else 7 if m.medio else 3), h - .036, h, 'tapa', r=.0018, canto='canto', chaflan=(.024, .02) if m.fino else None)
    for s in (-1, 1):   # dos cuerpos: placa afuera, buña metálica y zócalo hundido
        with m.en(x=s * (w / 2 - .78)):
            m.caja(-.21, -.31, .05, .21, .31, h - .05, 'cuerpo', r=.002, veta='z'); m.caja(-.19, -.29, 0, .19, .29, .05, 'zocalo', r=.001); m.caja(-.20, -.30, h - .05, .20, .30, h - .0365, 'zocalo', r=0)
            if m.medio: m.caja(-.2115, -.004, .052, .2115, .004, h - .052, 'metal', r=0)
    if m.medio: m.caja(-w / 2 + .98, -.02, h - .40, w / 2 - .98, .02, h - .06, 'cuerpo', r=.002)
    for s in (-1, 1): caja_conexion(m, s * .62, 0, h, .30)
@mueble('mesa-redonda', 'Mesa redonda', R, {**MESA, 'tapa': 'mel-blanca', 'pata': 'metal-blanco'}, 'reunión comedor cuatro personas', mesa=1, u=dict(tapa=.74))
def redonda(m, D=1.2, h=.74):
    m.placa(elipse(D, D, 56 if m.fino else 26 if m.medio else 12), h - .026, h, 'tapa', r=.0016, canto='canto', chaflan=(.016, .012) if m.fino else None)
    m.torno([(0, 0), (.31, 0), (.315, .004), (.312, .010), (.20, .019), (.075, .026), (.052, .040), (.043, .075), (.0405, .30), (.043, h - .10), (.056, h - .055), (.10, h - .035), (.17, h - .0265)], 'pata', 44, ang=30)
@mueble('mesa-ratona', 'Mesa ratona', R, dict(tapa='mel-roble', canto='=tapa', estante='=tapa', pata='metal-negro'), 'living espera baja centro', dict(x=[-.35, .35], z=[-.15, .15], y=[.2, .32]), mesa=1, u=dict(tapa=.40))
def ratona(m, w=1.1, d=.6, h=.40):
    m.placa(rr(w, d, .03, 5 if m.fino else 1), h - .025, h, 'tapa', r=.0018, canto='canto'); m.placa(rr(w - .13, d - .13, .012, 3 if m.fino else 1), .13, .146, 'estante', r=.0012)
    for x in (-1, 1):
        for y in (-1, 1): m.tubo(camino([(x * (w / 2 - .05), y * (d / 2 - .05), .008), (x * (w / 2 - .05), y * (d / 2 - .05), h - .034)]), .010, 'pata', 12); m.cil(x * (w / 2 - .05), y * (d / 2 - .05), 0, .008, .012, 'goma', 12)
    q = [(w / 2 - .05, d / 2 - .05), (-w / 2 + .05, d / 2 - .05), (-w / 2 + .05, -d / 2 + .05), (w / 2 - .05, -d / 2 + .05)]
    for z in (h - .034, .121):
        for i in range(4): a, b = q[i], q[(i + 1) % 4]; m.cano([(*a, z), (*b, z)], .010, .018, 'pata', .002, arriba=(0, 0, 1), tapas=False)
@mueble('mesa-auxiliar', 'Mesa auxiliar', R, dict(tapa='mel-roble', canto='=tapa', pata='metal-negro'), 'redonda sofá velador lateral', mesa=1, u=dict(tapa=.52))
def auxiliar(m, D=.45, h=.52):
    m.placa(elipse(D, D, 44 if m.fino else 20 if m.medio else 10), h - .018, h, 'tapa', r=.0016, canto='canto')
    n = 40 if m.fino else 20 if m.medio else 10; a = np.arange(n) * 2 * pi / n; m.barrido(np.column_stack([np.cos(a) * .155, np.sin(a) * .155, np.full(n, .009)]), elipse(.016, .016, m.lados(8)), 'pata', cerrado=True, ang=95)
    for k in range(3): t = k * 2 * pi / 3 + .4; m.tubo([(cos(t) * .155, sen(t) * .155, .010), (cos(t) * .155, sen(t) * .155, h - .018)], .008, 'pata', 10, tapas=False)
