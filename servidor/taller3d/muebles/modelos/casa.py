# Lo que falta en una cocina de casa y otras cosas sueltas.
from taller import *
from catalogo import mueble, est
C, G = 'Cocina y comedor', 'Guardado'
@mueble('campana', 'Campana de cocina', C, dict(metal='inox', plastico='plastico-negro', luz='luz'), 'extractor cocina', dict(y=[.25, .6]), apoyo='pared', contra=1)
def campana(m, w=.60, d=.48, h=.75):   # visera de acero con su caño a la vista
    m.caja(-w / 2, -d / 2, 0, w / 2, d / 2, .055, 'metal', r=.002, sin='-z'); m.caja(-w / 2 + .012, -d / 2 + .012, .012, w / 2 - .012, d / 2 - .012, .020, 'plastico', r=0); m.malla([(-w / 2 + .01, -d / 2 + .01, .055), (w / 2 - .01, -d / 2 + .01, .055), (w / 2 - .01, d / 2, .055), (-w / 2 + .01, d / 2, .055), (-.15, -.02, .22), (.15, -.02, .22), (.15, d / 2, .22), (-.15, d / 2, .22)], [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (3, 0, 4), (3, 4, 7)], 'metal', ang=20); m.caja(-.15, -.02, .22, .15, d / 2, h, 'metal', r=.002, sin='-z'); [m.caja(s * .17 - .03, -d / 2 + .05, .006, s * .17 + .03, -d / 2 + .11, .0125, 'luz', r=0) for s in (-1, 1)]; m.medio and [m.cilen((-.04 + k * .04, -d / 2 - .003, .03), (-.04 + k * .04, -d / 2 + .002, .03), .008, 'plastico', 12) for k in range(3)]
@mueble('tostadora', 'Tostadora', C, dict(metal='inox', plastico='plastico-negro'), 'pan desayuno', ap='mesa')
def tostadora(m, w=.29, d=.17, h=.195):
    k = 6 if m.fino else 2; m.placa(rr(w - .03, d, .045, k), .008, h, 'metal', r=.022, n=4 if m.fino else 1); [m.caja(s * (w / 2 - .016) - .016, -d / 2 + .003, .004, s * (w / 2 - .016) + .016, d / 2 - .003, h - .010, 'plastico', r=.010, n=3 if m.fino else 1) for s in (-1, 1)]; m.placa(rr(w - .06, d - .02, .03, k), 0, .010, 'plastico', r=0)
    for y in (-.032, .032): m.caja(-w / 2 + .055, y - .014, h - .001, w / 2 - .055, y + .014, h + .0012, 'plastico', r=.001)
    m.caja(w / 2 - .004, -.02, h * .55, w / 2 + .022, .02, h * .55 + .014, 'plastico', r=.004); m.cilen((w / 2, 0, .05), (w / 2 + .012, 0, .05), .016, 'metal', 20, .002)
@mueble('licuadora', 'Licuadora', C, dict(metal='inox', plastico='plastico-negro', vidrio='vidrio'), 'jugo batido', ap='mesa')
def licuadora(m, h=.40): m.torno([(0, 0), (.080, 0), (.084, .006), (.080, .06), (.062, .115), (.058, .13)], 'metal', 34, ang=40); m.torno([(.058, .128), (.060, .132), (.060, .150), (0, .150)], 'plastico', 30); m.cilen((0, -.086, .045), (0, -.070, .048), .018, 'plastico', 20, .002); m.torno([(.050, .150), (.056, .16), (.078, h - .035), (.079, h - .03), (.075, h - .032), (.052, .165), (0, .158)], 'vidrio', 34, ang=40); m.torno([(0, h - .034), (.079, h - .034), (.080, h - .018), (.03, h - .014), (.028, h), (0, h)], 'plastico', 30); m.barrido(camino([(.072, 0, h - .07), (.118, 0, h - .07), (.108, 0, .20), (.062, 0, .195)], .018, 4 if m.fino else 1), rr(.022, .010, .004, 2 if m.fino else 1), 'vidrio', arriba=(0, 1, 0))
@mueble('caja-abierta', 'Caja abierta', G, dict(carton='papel:#b58c60', papel='papel'), 'mudanza cartón archivo', dict())
def caja_abierta(m, w=.44, d=.34, h=.29):   # las cuatro solapas caídas hacia afuera y papeles adentro
    e = .005; m.caja(-w / 2, -d / 2, 0, w / 2, d / 2, .005, 'carton', r=0)
    for (x0, y0, x1, y1) in ((-w / 2, -d / 2, w / 2, -d / 2 + e), (-w / 2, d / 2 - e, w / 2, d / 2), (-w / 2, -d / 2 + e, -w / 2 + e, d / 2 - e), (w / 2 - e, -d / 2 + e, w / 2, d / 2 - e)): m.caja(x0, y0, .005, x1, y1, h, 'carton', r=0)
    for s in (-1, 1):
        with m.en(0, s * (d / 2 - .002), h, rx=-s * .62): m.caja(-w / 2 + .003, 0 if s > 0 else -.15, -e / 2, w / 2 - .003, .15 if s > 0 else 0, e / 2, 'carton', r=0)
        with m.en(s * (w / 2 - .002), 0, h, ry=s * .85): m.caja(0 if s > 0 else -.16, -d / 2 + .003, -e / 2, .16 if s > 0 else 0, d / 2 - .003, e / 2, 'carton', r=0)
    R = np.random.default_rng(5); x = -w / 2 + .02
    while x < w / 2 - .05: g = R.uniform(.012, .035); m.caja(x, -d / 2 + .02, .006, x + g - .002, d / 2 - .03, h - R.uniform(.01, .06), 'papel', r=0); x += g
