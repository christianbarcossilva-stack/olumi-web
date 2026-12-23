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
    k = (1, 2.6)[m.q]; m.torno([(r * k, z), (r * k * .8, z + r * .5), (0, z + r * .7)], 'estado', 12, ang=60, cx=x, cy=y)
def tornillo(m, x, y, z, r=.0035, zona='acero'):
    if m.fino: m.torno([(r, z), (r, z + r * .35), (r * .75, z + r * .6), (0, z + r * .6)], zona, 10, ang=40, cx=x, cy=y)

# ---------- cuerpos que apuntan ----------
def tubular(m, L, R, zona='plast', vis=True, ventana=.86, lr=.0105, n=12):   # cuerpo de metal con visera y frente de vidrio. Adentro de eje_x: z es hacia adelante, −x es arriba
    with eje_x(m):
        if m.medio: bola(m, .0185, zona, lados=20, n=9); m.torno([(.0125, .012), (.0125, .03)], zona, 16)
        Rv = R * ventana
        m.torno([(0, .024), (R * .5, .025), (R * .8, .030), (R * .95, .040), (R, .054), (R, L - .004), (R - .003, L - .0005), (Rv + .0012, L - .0005), (Rv, L - .004)] if m.fino else [(0, .024), (R * .85, .03), (R, .05), (R, L), (Rv, L - .003)] if m.medio else [(0, .02), (R, .04), (R, L), (0, L)], zona, 36, ang=32)
        if m.fino: m.torno([(R + .0004, L - .030), (R + .0004, L - .0288)], 'junta', 36)
        if not m.medio: m.torno([(R + .003, L - .045), (R + .003, L + .001), (R * .72, L + .001)], 'estado', 10, ang=40); m.torno([(R * .74, L + .002), (0, L + .002)], 'cristal', 8); return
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
def base(m, R, h, zona='plast', tornillos=3, estado=True):   # la base redonda: tapa contra el soporte, borde y su aro
    m.torno([(R * .55, 0), (R - .004, 0), (R - .0006, -.0028), (R, -.007), (R - .0012, -h + .007), (R - .0060, -h + .0012), (R - .011, -h), (R * .30, -h)][::-1] if m.fino else [(R * .3, -h), (R - .006, -h), (R, -h + .010), (R, 0), (R * .5, 0)] if m.medio else [(0, -h), (R, -h), (R, 0), (0, 0)], zona, 40, ang=34)
    for i in range(tornillos if m.fino else 0):
        a = 2 * pi * i / tornillos + .5
        with m.en((R - .0085) * cos(a), (R - .0085) * sen(a), -h + .0006, rx=pi): tornillo(m, 0, 0, 0, .0032)
    if not m.medio: m.torno([(R + .002, -h - .002), (R + .002, -h + .020)], 'estado', 12)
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
        with eje_x(m): m.torno([(r * .8, r * .62), (0, r * .75)], 'cristal', 8)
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
    m.torno(pf, 'plast', 56 if m.fino else 32, ang=30); m.torno([(ra - an, ab(ra) + .0003), (ra + an, ab(ra) + .0003)] if m.medio else [(R * .40, -h - .0005), (R * .74, -.0268)], 'estado', 56 if m.fino else 32 if m.medio else 14)
    if m.fino: m.torno([(.0018, ab(0) - .0002), (0, ab(0) - .0002)], 'hueco', 8, cx=.078, cy=0); m.torno([(R - .0010, -.0080), (R - .0010, -.0072)], 'junta', 56)
