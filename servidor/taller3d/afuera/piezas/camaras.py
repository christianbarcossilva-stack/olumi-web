# Cámaras, Wi-Fi y sensores, en su medida real. Diseño propio y genérico, sin marca. El frente mira a +x; el motor los pone donde van y los agranda de lejos.
# Cada equipo es un cuerpo y, aparte, su soporte: así la inclinación se ve y con pocos modelos salen todas las combinaciones.
# La luz de estado (zona «estado») es de cerca un led de cuatro milímetros; a media distancia crece y de lejos es un aro o una banda, para que se reconozca desde la vista general.
# Origen de cada familia: las que apuntan (bullet, matrículas, térmica), en la rótula · las que cuelgan (domo, torreta, PTZ), en el medio de su cara de arriba · Wi-Fi de techo, contra el techo · sensores, en el medio de su espalda.
from banco import *
from acabados import modelo
EQ = dict(equipo=True, apoyo='nada', alcance=.05)
def eq(id, **o): return modelo(id, **EQ, **o)
def eje_x(m, x=0, y=0, z=0, rz=0): return m.en(x, y, z, ry=pi / 2, rz=rz)   # adentro, lo que se tornea queda a lo largo de +x
def arco(R, a0, a1, n): t = np.radians(np.linspace(a0, a1, n)); return [(R * sen(a), R * cos(a)) for a in t]
def bola(m, r, zona, a0=0, a1=180, lados=28, n=12): t = np.radians(np.linspace(a1, a0, m.n(n, 4))); m.torno([(max(0, r * sen(a)), r * cos(a)) for a in t], zona, lados, ang=50)   # esfera (o un pedazo) en el origen, por ángulo desde arriba
def lente(m, z, r, zona='lenteC'):   # aro, cono y vidrio de un lente, mirando a +z
    if not m.medio: return m.torno([(r, z + r * .15), (0, z + r * .3)], zona, 8)
    m.torno([(r * 1.32, z - .001), (r * 1.32, z + r * .16), (r * 1.2, z + r * .22), (r * 1.02, z + r * .05)], 'aroL', 28, ang=30); m.torno([(r * 1.02, z + r * .05), (r * .92, z + r * .17), (r * .6, z + r * .32), (0, z + r * .4)], zona, 26, ang=60)
def infrarrojos(m, z, R, n, r=.0031, a0=0, zona='ir', salta=()):   # los leds infrarrojos en ronda: una lentecita oscura con su borde
    if not m.fino: return
    for i in range(n):
        if i not in salta: a = 2 * pi * i / n + a0; m.torno([(r, z), (r * .92, z + r * .3), (r * .5, z + r * .62), (0, z + r * .72)], zona, 10, ang=60, cx=R * cos(a), cy=R * sen(a))
def led(m, x, y, z, r=.0021):   # el led de estado, mirando a +z
    k = (1, 3.8)[m.q]; m.torno([(r * k, z), (r * k * .8, z + r * .5), (0, z + r * .7)], 'estado', 12, ang=60, cx=x, cy=y)
def tornillo(m, x, y, z, r=.0035, zona='acero'):
    if m.fino: m.torno([(r, z), (r, z + r * .35), (r * .75, z + r * .6), (0, z + r * .6)], zona, 10, ang=40, cx=x, cy=y)

# ---------- cuerpos que apuntan ----------
def tubular(m, L, R, zona='plast', vis=True, ventana=.86, lr=.0105, n=12):   # cuerpo de metal con visera y frente de vidrio. Adentro de eje_x: z es hacia adelante, −x es arriba
    with eje_x(m):
        if m.medio: bola(m, .0185, zona, lados=20, n=9); m.torno([(.0125, .012), (.0125, .03)], zona, 16)
        Rv = R * ventana
        m.torno([(0, .024), (R * .5, .025), (R * .8, .030), (R * .95, .040), (R, .054), (R, L - .004), (R - .003, L - .0005), (Rv + .0012, L - .0005), (Rv, L - .004)] if m.fino else [(0, .024), (R * .85, .03), (R, .05), (R, L), (Rv, L - .003)] if m.medio else [(0, .02), (R, .04), (R, L), (0, L)], zona, 36, ang=32)
        if m.fino: m.torno([(R + .0004, L - .030), (R + .0004, L - .0288)], 'junta', 36)
        if not m.medio: m.torno([(R + (.0095 if vis else .003), L - .040), (R + (.0095 if vis else .003), L + .001), (R * .72, L + .001)], 'estado', 32, ang=40); m.torno([(R * .74, L + .002), (0, L + .002)], 'cristal', 24); return
        m.torno([(Rv, L - .004), (0, L - .004)], 'cristal', 32); lente(m, L - .004, lr); infrarrojos(m, L - .0042, Rv * .76, n, a0=pi / max(n, 1)); led(m, Rv * .62 if n == 0 else Rv * .50, 0, L - .0042)
    if vis:   # visera: chapa curva que asoma adelante, con su tornillo
        P = arco(R + .0062, -62, 62, m.n(13, 5)) + arco(R + .0044, 62, -62, m.n(13, 5)); m.barrido([(.040, 0, 0), (L + .026, 0, 0)], P, zona, arriba=(0, 0, 1), ang=30)
        if m.fino: tornillo(m, .075, 0, R + .0060, .0052); m.caja(.074, -.0035, R - .001, .100, .0035, R + .0046, zona, r=0)
    if m.fino: m.caja(.070, -.0125, -R - .0035, .112, .0125, -R + .006, zona, r=.0025); tornillo_abajo(m, .078, 0, -R - .0035); m.tubo(curva([(.030, 0, -.016), (.012, 0, -.034), (-.022, .004, -.040), (-.052, .010, -.030), (-.070, .012, -.022)], 14), .0031, 'cable', 8)   # tapa de ajustes y el cable que entra a la caja
def tornillo_abajo(m, x, y, z):
    with m.en(x, y, z, rx=pi): tornillo(m, 0, 0, 0, .003)
@eq('cam-bullet')
def _(m): tubular(m, .205, .0425)
@eq('cam-lpr')
def _(m):   # matrículas: más larga, con su panel de infrarrojos aparte
    tubular(m, .300, .050, lr=.0155, n=0); m.caja(.085, -.052, -.112, .150, .052, -.060, 'plast', r=.006, n=2); m.caja(.105, -.010, -.062, .130, .010, -.044, 'plast', r=.002)
    if m.medio: m.caja(.1495, -.046, -.106, .1515, .046, -.066, 'cristal', r=.002)
    if m.fino:
        for y in np.arange(-3, 4) * .0125:
            for z in (-.0965, -.086, -.0755):
                with m.en(.1515, y, z, ry=pi / 2): m.torno([(.0042, 0), (.0036, .0014), (0, .0024)], 'ir', 10, ang=60)
@eq('cam-termica')
def _(m):   # térmica: cuerpo gris y lente grande de germanio, que refleja como un metal oscuro
    tubular(m, .215, .0475, zona='plastG', n=0, lr=.004)
    with eje_x(m, .205, 0, .004): m.torno([(.0335, 0), (.0335, .017), (.031, .019), (.0285, .012)] if m.medio else [(.033, 0), (.033, .018)], 'aroL', 32, ang=30); m.torno([(.0285, .012), (.024, .0155), (.013, .0185), (0, .0195)] if m.medio else [(.033, .018), (0, .02)], 'germanio', 28, ang=60)

# ---------- cuerpos que cuelgan ----------
def aro(m, R, z0, z1, v=.016):   # el estado, de lejos: da la vuelta por el canto y dobla sobre la tapa, así se ve también desde arriba
    m.torno([(R + .003, z0 - .001), (R + .003, z1 - .006), (R - .003, z1 + .003), (R - v, z1 + .003)], 'estado', 40, ang=30)
def base(m, R, h, zona='plast', tornillos=3, estado=True):   # la base redonda: tapa contra el soporte, borde y su aro
    m.torno([(R * .55, 0), (R - .004, 0), (R - .0006, -.0028), (R, -.007), (R - .0012, -h + .007), (R - .0060, -h + .0012), (R - .011, -h), (R * .30, -h)][::-1] if m.fino else [(R * .3, -h), (R - .006, -h), (R, -h + .010), (R, 0), (R * .5, 0)] if m.medio else [(0, -h), (R, -h), (R, 0), (0, 0)], zona, 40, ang=34)
    for i in range(tornillos if m.fino else 0):
        a = 2 * pi * i / tornillos + .5
        with m.en((R - .0085) * cos(a), (R - .0085) * sen(a), -h + .0006, rx=pi): tornillo(m, 0, 0, 0, .0032)
    if not m.medio: aro(m, R, -h, 0)
    elif estado:
        with m.en(R - .0008, 0, -h * .45, ry=pi / 2): led(m, 0, 0, 0)
@eq('cam-domo')
def _(m):   # base de metal y burbuja ahumada; adentro se ve el soporte del lente (el ojo es otro modelo, que se inclina)
    base(m, .0635, .034); r = .0485; z = -.035
    if m.fino: m.torno([(.0560, -.0335), (.0545, -.0375), (.0505, -.0385)], 'plast', 40, ang=30); m.torno([(.0500, -.034), (0, -.034)], 'plastN', 24)
    with m.en(0, 0, z): bola(m, r, 'humo' if m.fino else 'cristal', 90, 180, lados=40, n=13)
@eq('cam-domo-ojo', solo=True)
def _(m):   # origen en el centro de la burbuja: gira para apuntar
    if not m.medio: return m.caja(-.01, -.01, -.01, .01, .01, .01, 'plastN', r=0)
    bola(m, .0290, 'plastN', lados=28, n=11)
    with eje_x(m): m.torno([(.0170, .020), (.0170, .0330), (.0150, .0345)], 'plastN', 26); lente(m, .0335, .0105); infrarrojos(m, .0275, .0215, 8, r=.0024)
@eq('cam-torreta')
def _(m):
    base(m, .0630, .030); m.torno([(.0520, -.0295), (.0505, -.0400), (.0470, -.0430), (.0400, -.0430)] if m.fino else [(.052, -.03), (.047, -.043)], 'plast', 36, ang=34) if m.medio else None
@eq('cam-torreta-ojo')
def _(m):   # la bola, con el frente chato: lente al medio e infrarrojos alrededor. Origen en su centro
    r = .0445; f = .0315; k = math.sqrt(r * r - f * f)
    if not m.medio:
        bola(m, r, 'plast', lados=8, n=5)
        with eje_x(m): m.torno([(r * .8, r * .66), (0, r * .78)], 'cristal', 24)
        return
    with eje_x(m):
        t = np.linspace(math.radians(180), math.asin(k / r) + .06, m.n(13, 5)); m.torno([(max(0, r * sen(a)), r * cos(a)) for a in t] + [(k - .0004, f + .0006), (k - .003, f - .0012)], 'plast', 36, ang=34)
        m.torno([(k - .003, f - .0012), (0, f - .0012)], 'cristal', 32); lente(m, f - .0012, .0098); infrarrojos(m, f - .0014, .0215, 9, a0=pi / 9, salta=(4,)); led(m, .0215, 0, f - .0014)

# ---------- soportes de los que apuntan (origen en la rótula) ----------
PARED, POSTE, TECHO = -.104, -.104, .120   # a cuántos metros de la rótula quedan la pared, el eje del poste y el techo
def rotula(m, x, r0):   # del soporte a la rótula: cuello y la copa que la abraza, con su perilla
    with eje_x(m): m.torno([(r0, x), (.0165, x + (-.030 - x) * .5), (.0135, -.030), (.0205, -.0185), (.0215, -.008), (.0195, -.003), (.0168, -.004)] if m.fino else [(r0, x), (.0135, -.028), (.021, -.012), (.019, -.003)] if m.medio else [(r0, x), (.017, -.004)], 'plast', 24, ang=40)
    if m.fino: m.cilen((-.0125, .018, 0), (-.0125, .031, 0), .0062, 'plast', 14, .001)
def prensa(m, x, y, z, largo=.022):   # prensacable: la tuerca y el cable que baja
    m.cil(x, y, z - .006, z, .0100, 'plastN', 14); m.torno([(.0085, z - .006), (.0070, z - .014), (.0042, z - .0165)], 'plastN', 6, cx=x, cy=y)
@eq('sop-pared')
def _(m):   # caja de conexiones redonda contra la pared
    x = PARED; R = .0535
    with eje_x(m): m.torno([(R, x), (R + .001, x + .003), (R + .001, x + .032), (R - .003, x + .038), (.024, x + .0385), (0, x + .0385)] if m.medio else [(R, x), (R, x + .038), (0, x + .038)], 'plast', 40, ang=34); m.torno([(R + .0014, x + .0250), (R + .0014, x + .0262)], 'junta', 40) if m.fino else None
    rotula(m, x + .038, .024)
    if m.fino:
        for i in range(4):
            a = pi / 4 + i * pi / 2
            with m.en(x + .0384, .040 * cos(a), .040 * sen(a), ry=pi / 2): tornillo(m, 0, 0, 0)
        prensa(m, x + .018, 0, -R + .001); m.tubo(curva([(x + .018, 0, -R - .012), (x + .018, 0, -R - .030), (x + .012, 0, -R - .042), (x - .004, 0, -R - .046)], 12), .0034, 'cable', 8)
@eq('sop-poste')
def _(m):   # abrazadera de dos flejes en un poste de 90 mm, placa curva y caja chica; el cable baja por el poste
    xp, r = POSTE, .0455; x = xp + r
    for z in (-.036, .036):
        m.torno([(r, z - .006), (r + .0016, z - .006), (r + .0016, z + .006), (r, z + .006)] if m.medio else [(r + .0016, z - .006), (r + .0016, z + .006)], 'alu', 28, cx=xp)
        if m.fino: m.caja(xp - r - .012, -.006, z - .007, xp - r - .001, .006, z + .007, 'alu', r=.001); m.cilen((xp - r - .007, -.012, z), (xp - r - .007, .012, z), .0028, 'acero', 8)
    m.caja(x - .004, -.030, -.052, x + .006, .030, .052, 'plast', r=.003 if m.medio else 0)
    with eje_x(m): m.torno([(.043, x + .005), (.043, x + .020), (.040, x + .0235), (0, x + .0235)] if m.medio else [(.043, x + .005), (.043, x + .024), (0, x + .024)], 'plast', 36, ang=34)
    rotula(m, x + .0235, .020)
    if m.fino: prensa(m, x + .012, 0, -.0425); m.tubo(curva([(x + .012, 0, -.056), (x + .011, 0, -.080), (x + .0035, 0, -.105), (x + .0035, 0, -.190), (x + .002, 0, -.235), (x - .008, 0, -.243)], 18), .0034, 'cable', 8); [m.torno([(r + .0055, z - .003), (r + .0062, z), (r + .0055, z + .003)], 'plastN', 28, cx=xp) for z in (-.125, -.185)]
@eq('sop-techo')
def _(m):   # roseta, caño y la copa de la rótula
    z = TECHO; m.torno([(.0125, z - .016), (.030, z - .014), (.0455, z - .008), (.0470, z - .002), (.0470, z)] if m.medio else [(.0125, z - .014), (.047, z - .004), (.047, z)], 'plast', 36, ang=34); m.torno([(.0125, .018), (.0125, z - .015)], 'plast', 18)
    if m.medio: m.torno([(.0168, .002), (.0205, .008), (.0205, .018), (.0130, .024)], 'plast', 22, ang=40)
    if m.fino: [tornillo_en(m, .036 * cos(a), .036 * sen(a), z - .0118) for a in (0, 2.1, 4.2)]; m.torno([(.0138, .060), (.0138, .064)], 'junta', 18)
def tornillo_en(m, x, y, z):
    with m.en(x, y, z, rx=pi): tornillo(m, 0, 0, 0)

# ---------- soportes de los que cuelgan (origen en el medio de su cara de arriba) ----------
CUE_P, CUE_C = -.144, -.168   # la pared y el eje del poste
def cuello(m, x):   # brazo que sale de la placa, dobla y termina en la campana de donde cuelga
    m.tubo(camino([(x, 0, .052), (0, 0, .066), (0, 0, .022)], .042 if m.medio else .03, m.n(9, 2)), .0170, 'plast', 24)
    m.torno([(.0540, -.0005), (.0550, .003), (.0535, .008), (.0360, .019), (.0235, .027), (.0205, .036), (.0172, .037)] if m.fino else [(.054, 0), (.054, .007), (.022, .028), (.017, .034)] if m.medio else [(.054, 0), (.054, .008), (.017, .03)], 'plast', 36, ang=34)
    if m.fino: m.torno([(.0540, .0003), (.0540, -.0009)], 'junta', 36)
@eq('cue-pared')
def _(m):
    x = CUE_P; P = rr(.092, .128, .012, 4) if m.fino else rr(.092, .128, 0)
    with m.en(x, 0, .040, rx=pi / 2, rz=pi / 2): m.placa(P, 0, .012, 'plast', r=.003 if m.fino else 0)
    with eje_x(m, x, 0, .052): m.torno([(.030, .011), (.024, .017), (.0172, .026)], 'plast', 28, ang=40) if m.medio else None
    cuello(m, x + .012)
    if m.fino:
        for y, z in ((-.034, -.012), (.034, -.012), (-.034, .092), (.034, .092)):
            with m.en(x + .012, y, z, ry=pi / 2): tornillo(m, 0, 0, 0, .004)
        prensa(m, x + .0075, .022, -.0245 + .001); m.tubo(curva([(x + .0075, .022, -.038), (x + .0075, .022, -.052), (x + .004, .022, -.062), (x - .008, .022, -.066)], 12), .0034, 'cable', 8)
@eq('cue-poste')
def _(m):
    xp, r = CUE_C, .0455; x = xp + r
    for z in (-.004, .086):
        m.torno([(r, z - .006), (r + .0016, z - .006), (r + .0016, z + .006), (r, z + .006)] if m.medio else [(r + .0016, z - .006), (r + .0016, z + .006)], 'alu', 28, cx=xp)
        if m.fino: m.caja(xp - r - .012, -.006, z - .007, xp - r - .001, .006, z + .007, 'alu', r=.001); m.cilen((xp - r - .007, -.012, z), (xp - r - .007, .012, z), .0028, 'acero', 8)
    m.caja(x - .004, -.034, -.020, x + .010, .034, .102, 'plast', r=.004 if m.medio else 0)
    with eje_x(m, x, 0, .052): m.torno([(.028, .009), (.023, .015), (.0172, .024)], 'plast', 28, ang=40) if m.medio else None
    cuello(m, x + .010)
    if m.fino: prensa(m, x + .003, .018, -.0195); m.tubo(curva([(x + .003, .018, -.034), (x + .004, .016, -.060), (x + .0035, .008, -.090), (x + .0035, 0, -.170), (x + .002, 0, -.215), (x - .008, 0, -.223)], 18), .0034, 'cable', 8); [m.torno([(r + .0055, z - .003), (r + .0062, z), (r + .0055, z + .003)], 'plastN', 28, cx=xp) for z in (-.105, -.165)]

# ---------- Wi-Fi ----------
@eq('sop-disco')
def _(m):   # para un disco en un poste: flejes y placa. Origen en la espalda del disco
    r = .0455; xp = -.0165 - r; x = xp + r
    for z in (-.026, .026):
        m.torno([(r, z - .005), (r + .0016, z - .005), (r + .0016, z + .005), (r, z + .005)] if m.medio else [(r + .0016, z - .005), (r + .0016, z + .005)], 'alu', 28, cx=xp)
        if m.fino: m.caja(xp - r - .012, -.006, z - .006, xp - r - .001, .006, z + .006, 'alu', r=.001); m.cilen((xp - r - .007, -.012, z), (xp - r - .007, .012, z), .0028, 'acero', 8)
    m.caja(x - .004, -.030, -.040, x + .012, .030, .040, 'plast', r=.003 if m.medio else 0)
    with eje_x(m, x + .012): m.torno([(.062, 0), (.066, .0022), (.066, .0045)], 'plast', 32 if m.medio else 10, ang=30)
    if m.fino: prensa(m, x + .004, 0, -.0395); m.tubo(curva([(x + .004, 0, -.054), (x + .004, 0, -.080), (x + .0035, 0, -.150), (x + .002, 0, -.195), (x - .008, 0, -.203)], 16), .0032, 'cable', 8)
@eq('ap-techo')
def _(m):   # disco fino, apenas abombado, con su aro de luz. El techo está en z = 0 y mira hacia abajo
    R = .099; h = .030; an = (.0011, .0030, .011)[m.q]; ra = .0560
    ab = lambda r: -h + .0058 * (r / R) ** 2 * .9   # la cara de abajo
    pf = [(0, ab(0)), (ra - an, ab(ra)), (ra - an, ab(ra) + .0006), (ra + an, ab(ra) + .0006), (ra + an, ab(ra)), (R * .80, ab(R * .80)), (R * .93, -.0205), (R * .985, -.0155), (R, -.0100), (R - .0012, -.0055), (R * .90, -.0045), (R * .90, 0)] if m.medio else [(0, -h), (R * .85, -.024), (R, -.010), (R, 0)]
    m.torno(pf, 'plast', 56 if m.fino else 32, ang=30); m.torno([(ra - an, ab(ra) + .0003), (ra + an, ab(ra) + .0003)] if m.medio else [(R * .48, -h - .0005), (R * .74, -.0268)], 'estado', 56 if m.fino else 32)
    if m.fino: m.torno([(.0018, ab(0) - .0002), (0, ab(0) - .0002)], 'hueco', 8, cx=.078, cy=0); m.torno([(R - .0010, -.0080), (R - .0010, -.0072)], 'junta', 56)

# ---------- las que faltaban ----------
@eq('cam-ptz')
def _(m):   # el cuerpo del domo motorizado: campana, falda contra el sol y la ranura donde gira la bola
    m.torno([(0, .0010), (.0530, .0010), (.0548, -.0010), (.0560, -.0060), (.0600, -.0130), (.0820, -.0270), (.0935, -.0375), (.1015, -.0440), (.1045, -.0490), (.1045, -.0745), (.1030, -.0760), (.0985, -.0760), (.0980, -.0960), (.0965, -.1010), (.0915, -.1030), (.0850, -.1030)][::-1] if m.fino else [(.085, -.103), (.098, -.098), (.098, -.076), (.1045, -.076), (.1045, -.049), (.082, -.027), (.056, -.008), (.053, .001), (0, .001)] if m.medio else [(.085, -.103), (.098, -.098), (.1045, -.05), (.054, 0)], 'plast', 48, ang=30)
    if m.medio: m.torno([(.0850, -.1030), (.0835, -.0900), (0, -.0880)], 'hueco', 36)
    if m.fino: m.torno([(.0564, -.0072), (.0564, -.0082)], 'junta', 40)
    if m.medio:
        with m.en(.0977, 0, -.0885, ry=pi / 2): led(m, 0, 0, 0)
    else: m.torno([(.1080, -.077), (.1080, -.047), (.0850, -.0245)], 'estado', 48, ang=30)
@eq('cam-ptz-ojo')
def _(m):   # la bola que gira y sube: frente negro con el lente grande y dos racimos de infrarrojos. Origen en su centro
    r = .0800; f = .0560; k = math.sqrt(r * r - f * f)
    if not m.medio:
        bola(m, r, 'plast', 60, 180, lados=10, n=5)
        with eje_x(m): m.torno([(k, f + .006), (0, f + .010)], 'cristal', 26)
        return
    with eje_x(m):
        t = np.linspace(math.radians(165), math.asin(k / r) + .05, m.n(14, 6)); m.torno([(r * sen(a), r * cos(a)) for a in t] + [(k, f + .0008), (k - .0035, f - .0016)], 'plast', 48, ang=34); m.torno([(k - .0035, f - .0016), (0, f - .0016)], 'cristal', 40); lente(m, f - .0016, .0205)
        if m.fino:
            for s in (-1, 1):
                for a, R in [(d, .0425) for d in (-34, -17, 0, 17, 34)] + [(d, .0335) for d in (-24, 0, 24)]: b = math.radians(a) + (0 if s > 0 else pi) + pi / 2; _ir(m, R * cos(b), R * sen(b), f - .0018)
def _ir(m, x, y, z, r=.0040):
    with m.en(x, y, z): m.torno([(r, 0), (r * .9, r * .32), (r * .5, r * .64), (0, r * .74)], 'ir', 10, ang=60)
@eq('cam-ojo')
def _(m):   # ojo de pez: disco chato con la cúpula de vidrio al medio. Origen contra el techo
    R = .0730; h = .0335
    m.torno([(.0360, -h - .0005), (.0480, -h), (.0600, -.0300), (.0690, -.0225), (.0726, -.0130), (R, -.0060), (.0722, -.0014), (.0690, 0)] if m.fino else [(.036, -h), (.06, -.030), (.0726, -.013), (.0722, 0)] if m.medio else [(.03, -h), (.0726, -.014), (.0722, 0)], 'plast', 48, ang=34); m.torno([(0, -h + .0008), (.0360, -h + .0008), (.0360, -h - .0005)], 'cristal', 40, ang=30)
    if m.medio:
        with m.en(0, 0, -h + .001, rx=pi): m.torno([(.0245, 0), (.0245, .0035), (.0225, .0055), (.0205, .0045)], 'aroL', 32, ang=30); t = np.linspace(math.radians(88), 0, m.n(9, 4)); m.torno([(.0205 * sen(a), .0045 + .0135 * cos(a)) for a in t], 'lenteC', 32, ang=70); led(m, .0300, 0, 0)
        if m.fino: [_agujero(m, .0560 * cos(a), .0560 * sen(a), -.0312) for a in (2.0, 2.12)]
    else: m.torno([(.0380, -h - .001), (.0600, -.0315)], 'estado', 34)
def _agujero(m, x, y, z): m.torno([(0, z), (.0011, z)], 'hueco', 8, cx=x, cy=y)
@eq('cam-multi')
def _(m):   # panorámica: un aro de donde asoman cuatro ojos (cam-multi-ojo), cada uno mirando a su sector
    m.torno([(.0500, -.0300), (.0540, -.0430), (.0660, -.0475), (.0900, -.0465), (.1010, -.0390), (.1035, -.0270), (.1010, -.0130), (.0900, -.0035), (.0700, -.0008), (.0540, 0)] if m.fino else [(.05, -.03), (.066, -.0475), (.1, -.040), (.1035, -.026), (.09, -.0035), (.054, 0)] if m.medio else [(.05, -.045), (.1, -.042), (.1, -.004), (.05, 0)], 'plast', 52, ang=40)
    m.torno([(0, -.0290), (.0500, -.0300)], 'plastN', 32); m.torno([(.0320, -.0300), (.0300, -.0380), (0, -.0390)], 'plast', 28) if m.medio else None
    if m.medio:
        with m.en(-.1030, 0, -.0255, ry=-pi / 2): led(m, 0, 0, 0)
        with m.en(.1030, 0, -.0255, ry=pi / 2): led(m, 0, 0, 0)
    else: aro(m, .1000, -.038, -.004, .022)
@eq('cam-multi-ojo')
def _(m):   # origen en el centro de la bolita
    if not m.medio: return m.caja(-.018, -.020, -.020, .026, .020, .020, 'cristal', r=0)
    bola(m, .0250, 'plastN', lados=24, n=10)
    with eje_x(m): m.torno([(.0165, .0170), (.0165, .0262), (.0150, .0272)], 'plastN', 24); lente(m, .0262, .0098)
@eq('cam-cubo')
def _(m):   # cubo de interior: canto bien redondo, frente negro con el lente, el sensor de movimiento y su luz. Origen en la rótula, atrás
    x0, x1 = .0160, .0560; w = .0330
    with eje_x(m):
        if m.medio: bola(m, .0105, 'plast', lados=18, n=8); m.torno([(.0070, .008), (.0070, x0 + .001)], 'plast', 14)
    P = rr(2 * w, 2 * w, .0135, m.n(6, 2)) if m.medio else rr(2 * w, 2 * w, 0)
    with m.en(0, 0, 0, rx=pi / 2, rz=pi / 2): m.placa(P, x0, x1, 'plast', r=.0050 if m.fino else 0, n=2)
    F = rr(2 * w - .0070, 2 * w - .0070, .0110, m.n(6, 2)) if m.medio else rr(2 * w - .012, 2 * w - .012, 0)
    with m.en(0, 0, 0, rx=pi / 2, rz=pi / 2): m.placa(F, x1 - .001, x1 + .0009, 'cristal', r=0)
    if not m.medio: return m.caja(x1, -.02, -.024, x1 + .003, .02, -.012, 'estado', r=0)
    with eje_x(m, x1 + .0009, 0, .0060): lente(m, 0, .0088)
    with eje_x(m, x1 + .0009, 0, 0): led(m, .0215, .0165, 0); m.torno([(.0052, 0), (.0046, .0018), (.0026, .0032), (0, .0036)], 'lenteP', 16, ang=60, cx=.0195, cy=0) if m.fino else None
@eq('sop-pie')
def _(m):   # el pie del cubo: base redonda con sus tornillos, caño curvo y la copa de la rótula. La base queda atrás, en x = −.064
    x = -.0640
    with eje_x(m, x): m.torno([(.0360, 0), (.0362, .0030), (.0335, .0066), (.0120, .0092), (.0068, .0120)] if m.fino else [(.036, 0), (.034, .006), (.0068, .011)], 'plast', 32, ang=34)
    with eje_x(m): m.torno([(.0060, x + .010), (.0060, -.0190), (.0110, -.0130), (.0126, -.0060), (.0112, -.0010)] if m.medio else [(.006, x + .010), (.006, -.004)], 'plast', 18, ang=40)
    if m.fino:
        for a in (.5, 2.6, 4.7):
            with m.en(x + .0072, .0245 * cos(a), .0245 * sen(a), ry=pi / 2): tornillo(m, 0, 0, 0, .0028)
        m.cilen((-.0075, .0105, 0), (-.0075, .0185, 0), .0045, 'plast', 12, .001); m.tubo(curva([(.0165, .012, -.018), (.002, .014, -.030), (-.030, .014, -.036), (-.0560, .012, -.040), (-.0655, .012, -.0405)], 14), .0021, 'plast', 7)

# ---------- Wi-Fi de exterior ----------
@eq('ap-exterior')
def _(m):   # cuerpo sellado con disipador atrás, dos antenas arriba, conectores y prensacable abajo. Origen en su espalda
    x0, x1, w, h = .0100, .0480, .0520, .0980; P = rr(2 * w, 2 * h, .0160, m.n(6, 2)) if m.medio else rr(2 * w, 2 * h, 0)
    with m.en(0, 0, 0, rx=pi / 2, rz=pi / 2): m.placa(P, x0, x1, 'plast', r=.0055 if m.fino else 0, n=2)
    m.caja(0, -.030, -.055, x0 + .002, .030, .055, 'plastG', r=.002 if m.fino else 0)
    if m.fino: [m.caja(.0030, y - .0010, -.085, x0 + .001, y + .0010, .085, 'plastG', r=0) for y in (-.045, -.040, -.035, .035, .040, .045)]; m.caja(x1 - .0006, -.030, -.0885, x1 + .0002, .030, -.0880, 'junta', r=0)
    for y in (-.0300, .0300):
        if m.medio: m.cil(.0290, y, h - .002, h + .0100, .0075, 'aroL', 12); m.torno([(.0060, h + .010), (.0082, h + .016), (.0084, h + .060), (.0074, h + .150), (.0060, h + .1535), (0, h + .1545)] if m.fino else [(.007, h + .010), (.0084, h + .02), (.007, h + .152), (0, h + .154)], 'plast', 16, ang=40, cx=.0290, cy=y)
        else: m.caja(.022, y - .008, h, .036, y + .008, h + .154, 'plast', r=0)
    if m.medio:
        with m.en(x1 - .0002, 0, -.0700, ry=pi / 2): led(m, 0, 0, 0, .0023)
        if m.fino: prensa(m, .0290, -.016, -h + .001); prensa(m, .0290, .018, -h + .001); m.tubo(curva([(.0290, -.016, -h - .0140), (.0290, -.016, -h - .034), (.0180, -.010, -h - .052), (.0030, -.004, -h - .060), (-.0060, 0, -h - .064)], 14), .0034, 'cable', 8)
    else: m.caja(x0 - .002, -w - .002, -.072, x1 + .002, w + .002, -.040, 'estado', r=0)
@eq('ap-enlace')
def _(m):   # enlace punto a punto: plato, bocina al foco y la radio atrás. Origen en la rótula del soporte
    R = .1650; v = .0520; f = lambda r: v + .0520 * (r / R) ** 2; n = m.n(9, 3)
    with eje_x(m):
        at = 0 if m.medio else .012; rs = np.linspace(0, R, max(n, 4)); m.torno([(r, f(r) - at) for r in rs[::-1]], 'plast', 56 if m.fino else 48 if m.medio else 14, ang=60)   # adentro
        m.torno([(r, f(r) - .0024 - at) for r in rs] + ([(R + .0030, f(R) - .0030), (R + .0042, f(R)), (R + .0030, f(R) + .0024), (R, f(R))] if m.medio else [(R, f(R) - at)]), 'plast', 56 if m.fino else 48 if m.medio else 14, ang=50)
        if not m.medio: m.torno([(R + .004, f(R) - .022), (R + .004, f(R) - .006), (R - .020, f(R) - .010)], 'estado', 56); m.torno([(.012, v), (.012, v + .075), (0, v + .08)], 'plastN', 6); return
        m.torno([(.0150, v), (.0150, v + .0060), (.0100, v + .0100), (.0095, v + .0640), (.0230, v + .0700), (.0245, v + .0800), (.0200, v + .0850), (0, v + .0860)] if m.fino else [(.012, v), (.01, v + .064), (.024, v + .072), (.022, v + .085), (0, v + .086)], 'plastN', 24, ang=34)
        bola(m, .0185, 'plastG', lados=18, n=8)
    m.caja(.0130, -.0420, -.0480, .0490, .0420, .0480, 'plast', r=.006, n=2); m.caja(.0060, -.018, -.018, .016, .018, .018, 'plastG', r=.002)
    with m.en(.0310, .0418, -.0300, rx=-pi / 2): led(m, 0, 0, 0)
    with m.en(.0310, -.0418, -.0300, rx=pi / 2): led(m, 0, 0, 0)
    if m.fino:
        prensa(m, .0310, 0, -.0470); m.tubo(curva([(.0310, 0, -.0620), (.0300, 0, -.0820), (.0050, .004, -.0990), (-.0300, .006, -.0960), (-.0560, .006, -.0880)], 16), .0034, 'cable', 8)
        for a in np.arange(4) * pi / 2 + pi / 4: m.cilen((.0480, .032 * cos(a), .032 * sen(a)), (f(.032) - .002, .032 * cos(a), .032 * sen(a)), .0040, 'acero', 8, 0)

# ---------- sensores (origen en el medio de la espalda; el de humo, contra el techo) ----------
def losa(m, w, h, e, r, zona, x=0, cb=.003, z=0):   # cuerpo chato de esquinas redondas contra la pared
    with m.en(x, 0, z, rx=pi / 2, rz=pi / 2): m.placa(rr(w, h, r, m.n(6, 2)) if m.medio else rr(w, h, 0), 0, e, zona, r=cb if m.fino else 0, n=2)
def luz(m, x, y, z, w=.02, h=.008, r=.0019):   # el led de estado mirando adelante; de lejos, una franja
    if m.medio:
        with m.en(x, y, z, ry=pi / 2): led(m, 0, 0, 0, r)
    else: m.caja(x - .001, y - w, z - h, x + .002, y + w, z + h, 'estado', r=0)
@eq('sen-mov')
def _(m):   # movimiento: el lente blanco curvo, partido en gajos
    losa(m, .0580, .1080, .0290, .0110, 'plast', cb=.005); N, F = (10, 3) if m.fino else (6, 1) if m.medio else (3, 1); R = .0300; zb, za = -.0400, .0170; cx = .0140
    for j in range(F):
        z0, z1 = zb + (za - zb) * j / F, zb + (za - zb) * (j + 1) / F; g = .0005 if m.fino else 0
        for i in range(N):
            a, b = [math.radians(-56 + 112 * k / N) for k in (i, i + 1)]; d = (b - a) * .035 if m.fino else 0; P = [(cx + R * cos(t), R * .78 * sen(t)) for t in (a + d, b - d)]; ab = lambda z: .0035 * (1 - ((z - (zb + za) / 2) / ((za - zb) / 2)) ** 2); q = [(P[0][0] + ab(z0), P[0][1], z0 + g), (P[1][0] + ab(z0), P[1][1], z0 + g), (P[1][0] + ab(z1), P[1][1], z1 - g), (P[0][0] + ab(z1), P[0][1], z1 - g)]; n = uni(np.cross(V(*q[1]) - V(*q[0]), V(*q[3]) - V(*q[0]))); m.pon(np.array(q), np.tile(n, (4, 1)), np.zeros((4, 2)), [(0, 1, 2, 3)], 'lenteP')
    if m.fino: m.caja(.0270, -.0205, zb - .0010, cx + R * .60, .0205, za + .0010, 'aroP', r=.001)
    luz(m, .0290, 0, .0350, .022, .010)
@eq('sen-humo')
def _(m):   # humo: base, cámara con ranuras alrededor y tapa; cuelga del techo
    R = .0510; m.torno([(.0440, -.0130), (R - .0010, -.0115), (R, -.0085), (R, -.0020), (R - .0015, 0)] if m.medio else [(.044, -.014), (R, -.012), (R, 0)], 'plast', 48, ang=34)
    if not m.medio: m.torno([(0, -.045), (.030, -.045), (.043, -.030), (.044, -.013)], 'plast', 12, ang=40); return m.torno([(.0455, -.030), (.0465, -.016)], 'estado', 12)
    m.torno([(.0372, -.0330), (.0372, -.0120)], 'hueco', 36); m.torno([(0, -.0455), (.0180, -.0450), (.0290, -.0425), (.0380, -.0365), (.0405, -.0325), (.0395, -.0310), (.0290, -.0310)] if m.fino else [(0, -.0455), (.029, -.0425), (.0405, -.0325), (.029, -.031)], 'plast', 44, ang=40)
    k = 22 if m.fino else 11
    for i in range(k):
        with m.en(0, 0, 0, rz=2 * pi * i / k): m.caja(.0300, -.0011 * (22 / k), -.0318, .0412, .0011 * (22 / k), -.0122, 'plast', r=0)
    with m.en(.0330, .0040, -.0408, ry=pi - .75): led(m, 0, 0, 0, .0019)
    if m.fino: m.torno([(0, -.0458), (.0060, -.0458), (.0066, -.0450)], 'plastG', 18, cx=0, cy=0); m.torno([(R + .0002, -.0052), (R + .0002, -.0044)], 'junta', 48)
def digito(m, x, y, z, h, c):   # un número de siete rayas en la pantallita
    w = h * .5; e = h * .11; S = dict(a=(0, h, 1), b=(w / 2, h * .75, 0), c=(w / 2, h * .25, 0), d=(0, 0, 1), e=(-w / 2, h * .25, 0), f=(-w / 2, h * .75, 0), g=(0, h * .5, 1))
    for k in {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd'}[c]:
        u, v, hor = S[k]; a, b = (w * .40, e / 2) if hor else (e / 2, h * .21); m.caja(x, y + u - a, z + v - b, x + .0003, y + u + a, z + v + b, 'negro', r=0)
@eq('sen-temp')
def _(m):   # temperatura y humedad: cuerpo cuadrado con pantallita
    losa(m, .0760, .0760, .0210, .0120, 'plast', cb=.004); x = .0210
    if m.medio: losa(m, .0560, .0400, .0008, .0040, 'cristal', x=x - .0002, cb=0, z=.0070); losa(m, .0510, .0350, .0006, .0025, 'lcdT', x=x + .0004, cb=0, z=.0070)
    else: m.caja(x - .001, -.028, -.013, x + .001, .028, .027, 'lcdT', r=0)
    if m.fino:
        X = x + .0011
        for i, c in enumerate('23'): digito(m, X, -.0130 + i * .0125, .0060, .0145, c)
        m.caja(X, .0045, .0055, X + .0003, .0061, .0071, 'negro', r=0); digito(m, X, .0130, .0060, .0145, '4'); digito(m, X, .0100, -.0070, .0075, '5'); digito(m, X, .0165, -.0070, .0075, '8'); [m.caja(x - .0002, y - .009, -.0300, x + .0002, y + .009, -.0292, 'junta', r=0) for y in (-.013, .013)]
    luz(m, x, 0, -.0230, .024, .008)
@eq('sen-puerta')
def _(m):   # apertura: el sensor y, al lado, su imán
    for y, w, h, e in ((.0080, .0210, .0760, .0140), (-.0140, .0125, .0560, .0125)):
        with m.en(0, y, 0): losa(m, w, h, e, .0040, 'plast', cb=.003)
    luz(m, .0140, .0080, .0260, .010, .010, .0016)
    if m.fino: m.caja(.0138, .0030, -.0300, .0142, .0130, -.0296, 'junta', r=0)
@eq('sen-sirena')
def _(m):   # sirena de exterior: rejilla del parlante arriba y el estrobo abajo
    losa(m, .1250, .1900, .0520, .0180, 'rojo', cb=.008); x = .0520
    if m.fino: [m.caja(x - .0010, -.030, z - .0018, x + .0004, .030, z + .0018, 'hueco', r=0) for z in np.arange(6) * .0085 + .0270]
    elif m.medio: m.caja(x - .001, -.030, .025, x + .0005, .030, .072, 'hueco', r=0)
    with eje_x(m, x, 0, -.0370): m.torno([(.0400, -.002), (.0400, .0050), (.0375, .0070), (.0350, .0065)] if m.medio else [(.04, 0), (.036, .006)], 'plastN', 32, ang=34); m.torno([(.0350, .0060), (.0330, .0130), (.0250, .0200), (.0130, .0238), (0, .0248)] if m.medio else [(.036, .006), (.025, .02), (0, .024)], 'estrobo' if m.medio else 'estado', 30, ang=60)
    if m.medio: luz(m, x, 0, .0125)
    if m.fino:
        for a in (20, 110, 200, 290):
            with m.en(x - .0012, .0520 * (1 if a in (20, 290) else -1), .0830 * (1 if a < 180 else -1), ry=pi / 2): tornillo(m, 0, 0, 0, .0030)
@eq('sen-acceso')
def _(m):   # lector de proximidad: angosto, negro, con su barra de luz y las ondas donde se apoya la tarjeta
    losa(m, .0480, .1240, .0190, .0100, 'plastN', cb=.005); x = .0190
    if m.medio: losa(m, .0400, .1130, .0008, .0070, 'cristal', x=x - .0003, cb=0); m.caja(x + .0002, -.0105, .0405, x + .0012, .0105, .0432 if m.fino else .0450, 'estado', r=.0004 if m.fino else 0)
    else: m.caja(x - .001, -.022, .030, x + .002, .022, .052, 'estado', r=0)
    if m.fino:
        for R in (.0065, .0110, .0155): t = np.radians(np.linspace(-42, 42, 9)); m.barrido([(x + .0006, R * sen(a), -.0230 + R * cos(a)) for a in t], rr(.0014, .0005, 0), 'blanco', arriba=(1, 0, 0), ang=60)
        m.cilen((x + .0002, 0, -.0230), (x + .0010, 0, -.0230), .0022, 'blanco', 12, 0)
