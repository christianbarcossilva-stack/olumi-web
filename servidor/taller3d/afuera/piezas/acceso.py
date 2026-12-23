# Control de acceso: lectores, placa con botón, electroimán y demás del kit de una puerta, panel, molinete y barrera. Diseño propio y genérico, sin marca.
# La luz de cada uno es la zona «estado» (toma el color de la app: en reposo, pasó, rechazo, alerta). Lo que se mueve (rotor y brazos del molinete, brazo de la barrera, contraplaca) va en su propio modelo.
# Lo de pared tiene la espalda en y = 0 y mira al frente (−y).
from piezas.red import *
ACAB.update(dict(inox=('#c2c7cb', .30, .85, 0, ''), verdeE=('#1f9d55', .42, 0, .3, ''), azulL=('#3d8bff', .35, 0, 0, 'cinta'), piedra=('#17191c', .16, 0, .8, ''), pcb=('#1f5b3c', .5, 0, .2, ''), brazoB=('#f3f4f2', .35, 0, .3, ''), brazoR=('#c3201a', .35, 0, .2, 'cinta')))
P_ = lambda a: dict(apoyo='pared', alcance=a, **E)

SEG = dict(zip('0123456789', ('abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg')))
def digito(m, d, x, z, h, y, zona='serig', g=.15):   # un número de siete trazos: centro x, base z, alto h
    w, t = h * .56, h * g; S = dict(a=(x - w / 2, z + h - t, x + w / 2, z + h), g=(x - w / 2, z + h / 2 - t / 2, x + w / 2, z + h / 2 + t / 2), d=(x - w / 2, z, x + w / 2, z + t), f=(x - w / 2, z + h / 2, x - w / 2 + t, z + h), b=(x + w / 2 - t, z + h / 2, x + w / 2, z + h), e=(x - w / 2, z, x - w / 2 + t, z + h / 2), c=(x + w / 2 - t, z, x + w / 2, z + h / 2))
    [cuad(m, *S[s], y, zona) for s in SEG[d]]
def anillo(m, cx, cz, r, g, y, zona, a0=0, a1=2 * pi, n=18):   # un arco plano que mira al frente
    A = np.linspace(a0, a1, n + 1); m.malla([(cx + q * cos(a), y, cz + q * sen(a)) for q in (r - g / 2, r + g / 2) for a in A], [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)], zona)
def ondas(m, cx, cz, y, k=1., zona='serig'):   # el símbolo de acercar la tarjeta
    [anillo(m, cx - .008 * k, cz, r * k, .0017 * k, y, zona, -.72, .72, 6) for r in (.007, .0125, .018)]
def disco(m, cx, cz, r, y, zona, n=18): v, f = plana(elipse(2 * r, 2 * r, n, 2, cx, cz), y); m.malla(v, f, zona)
def cuerpo(m, w, h, d, zona='plastN', r=.014, c=.006, cz=0):   # caja de pared de esquinas y cantos redondos
    with m.en(0, 0, cz, rx=pi / 2): m.placa(rr(w, h, r if m.fino else 0, 6), 0, d, zona, r=c if m.fino else 0, n=4)
def lejos(m, w, h, d, cz=0, a=.045):   # de lejos, la punta de arriba con el color del estado
    m.caja(-w / 2, -d, cz - h / 2, w / 2, 0, cz + h / 2, 'plastN', r=0); m.caja(-w / 2 - .001, -d - .0015, cz + h / 2 - a, w / 2 + .001, -.002, cz + h / 2 + .0015, 'estado', r=0)

# ---------- lectores ----------
@modelo('acc-lector', **P_(.06))
def lector(m):   # el del marco de una puerta: negro, con su barra de luz y el símbolo de acercar
    w, h, d = .078, .128, .024
    if m.q == 2: lejos(m, w, h, d); return
    cuerpo(m, w, h, d)
    if m.q: cuad(m, -.022, .034, .022, .046, -d - .001, 'estado'); return
    v, f = plana(rr(w - .016, h - .016, .009, 5), -d - .0002); m.malla(v, f, 'cristal'); v, f = plana(rr(.032, .0042, .0021, 3, 0, .042), -d - .0005); m.malla(v, f, 'estado'); ondas(m, 0, .002, -d - .0005, 1.25); cuad(m, -.010, -.041, .010, -.0395, -d - .0005, 'serig')
@modelo('acc-teclado', **P_(.08))
def teclado(m):   # lector de tarjeta con teclado
    w, h, d = .080, .186, .026
    if m.q == 2: lejos(m, w, h, d); return
    cuerpo(m, w, h, d)
    if m.q: cuad(m, -.024, .066, .024, .078, -d - .001, 'estado'); cuad(m, -.028, -.080, .028, .008, -d - .001, 'chapaN'); return
    v, f = plana(rr(w - .012, h - .012, .010, 5), -d - .0002); m.malla(v, f, 'cristal'); v, f = plana(rr(.040, .0045, .0022, 3, 0, .073), -d - .0005); m.malla(v, f, 'estado'); ondas(m, 0, .040, -d - .0005, 1.1)
    for i, t in enumerate('123456789x0k'):
        x, z = -.0205 + i % 3 * .0205, -.0035 - i // 3 * .0205; m.caja(x - .0082, -d - .0016, z - .0076, x + .0082, -d, z + .0076, 'chapaN', r=.0012, sin='+y')
        if t.isdigit(): digito(m, t, x, z - .0042, .0084, -d - .0018)
        elif t == 'k': cuad(m, x - .0034, z - .0008, x + .0034, z + .0008, -d - .0018, 'verdeE'); cuad(m, x - .0008, z - .0034, x + .0008, z + .0034, -d - .0018, 'verdeE')
        else: cuad(m, x - .0036, z - .0009, x + .0036, z + .0009, -d - .0018, 'rojo')
@modelo('acc-facial', **P_(.10))
def facial(m):   # terminal facial: vidrio entero con su pantalla (hora, contorno de la cara y barra de estado) y arriba las dos cámaras
    w, h, d = .110, .256, .024
    if m.q == 2: lejos(m, w, h, d, a=.06); return
    cuerpo(m, w, h, d - .004, 'aroL', .012, .003)
    if m.q: cuad(m, -.047, -.095, .047, .078, -d - .0005, 'lcd'); cuad(m, -.034, -.088, .034, -.066, -d - .0015, 'estado'); cuad(m, -.052, .082, .052, .124, -d - .0005, 'cristal'); return
    with m.en(0, 0, 0, rx=pi / 2): m.placa(rr(w - .003, h - .003, .011, 6), d - .005, d, 'cristal', r=.0015, n=2)
    y = -d - .0002; q = rr(.094, .176, .005, 3, 0, -.012); v, f = plana(q, y); m.malla(v, f, 'lcd'); y -= .0003
    [digito(m, c, x, .052, .0155, y) for c, x in zip('0830', (-.0215, -.0095, .0085, .0205))]; [cuad(m, -.0012, z, .0012, z + .0022, y, 'serig') for z in (.0560, .0620)]
    P = elipse(.050, .066, 26, 2.3, 0, .004); Q = elipse(.0528, .0688, 26, 2.3, 0, .004); n = len(P); m.malla([(a, y, b) for a, b in P] + [(a, y, b) for a, b in Q], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n) if i % 13 not in (3, 9)], 'estado'); anillo(m, 0, -.073, .034, .0016, y, 'plastG', .55, pi - .55, 12)
    v, f = plana(rr(.066, .013, .0065, 5, 0, -.084), y); m.malla(v, f, 'estado'); cuad(m, -.014, -.0852, .014, -.0828, y - .0002, 'serig')
    for x in (-.020, .020): anillo(m, x, .103, .0075, .0022, y, 'aroL'); disco(m, x, .103, .0062, y - .0001, 'lenteC'); disco(m, x + .0018, .1048, .0014, y - .0003, 'serig', 8)
    [disco(m, x, .103, .0022, y, 'ir', 8) for x in (-.040, -.034, .034, .040)]; disco(m, 0, .103, .0016, y, 'estado', 8)
def tapa_inox(m, w, h, d=.004, r=.006):
    with m.en(0, 0, 0, rx=pi / 2): m.placa(rr(w, h, r if m.fino else 0, 5), 0, d, 'inox', r=.0012 if m.fino else 0, n=2)
@modelo('acc-placa', **P_(.08))
def placa(m):   # placa de acero con lector, botón de salida sin contacto y llave de luz
    w, h = .32, .14; tapa_inox(m, w, h, .008)
    if m.q == 2: m.caja(-w / 2 - .001, -.012, .025, w / 2 + .001, -.001, h / 2 + .001, 'estado', r=0); return
    y = -.008; k = .004 if m.fino else 0; m.caja(-.146, y - .016, -.050, -.064, y, .050, 'plastN', r=k, n=3); m.caja(.060, y - .003, -.055, .150, y, .055, 'plast', r=k / 2)
    if m.q: cuad(m, -.125, .022, -.085, .034, y - .017, 'estado'); disco(m, -.002, 0, .016, y - .001, 'azulL', 8); return
    v, f = plana(rr(.030, .0042, .0021, 3, -.105, .032), y - .0163); m.malla(v, f, 'estado'); ondas(m, -.105, -.006, y - .0163, 1.15)
    m.cilen((-.002, y + .001, 0), (-.002, y - .004, 0), .0215, 'plastN', 26, bisel=.001); anillo(m, -.002, 0, .0185, .0032, y - .0043, 'azulL', n=26); [cuad(m, -.002 + (i - 1.5) * .0044 - .0014, -.0085, -.002 + (i - 1.5) * .0044 + .0014, (.0062, .0095, .0085, .0050)[i], y - .0043, 'serig') for i in range(4)]; cuad(m, -.0100, -.0085, .0060, -.0030, y - .0044, 'serig')
    m.caja(.078, y - .0055, -.038, .132, y - .002, .038, 'blanco', r=.002, n=2); cuad(m, .100, -.0010, .110, .0010, y - .0057, 'telaG'); [tornillo(m, a, b, y, .0030) for a in (-.154, .154) for b in (-.063, .063)]

# ---------- el kit de una puerta ----------
@modelo('acc-iman', **P_(.05))
def iman(m):   # electroimán de 280 kg con su escuadra: cuerpo de aluminio, caras de acero abajo, luz y cable
    m.caja(-.135, -.050, .0275, .135, 0, .0335, 'inox', r=.0008 if m.fino else 0); m.caja(-.125, -.044, -.0275, .125, -.004, .0275, 'alu', r=.002 if m.fino else 0)
    if m.q: cuad(m, .080, -.008, .110, .008, -.0455, 'estado'); return
    [m.caja(s * .1235 - .004, -.0448, -.0282, s * .1235 + .004, -.0032, .0282, 'plastN', r=.002) for s in (-1, 1)]
    with m.en(0, -.024, -.0275, rx=pi / 2): cuad(m, -.110, -.014, .110, .014, -.0003, 'acero'); [cuad(m, -.110, z - .001, .110, z + .001, -.0005, 'junta') for z in (-.006, .006)]
    cuad(m, -.060, -.012, -.010, .012, -.0443, 'serig'); [cuad(m, -.056, z, -.018, z + .0014, -.0445, 'chapaG') for z in (-.006, 0, .006)]; m.cilen((.095, -.043, 0), (.095, -.0458, 0), .0036, 'estado', 12, bisel=.0008); [tornillo(m, x, 0, -.044, .0042) for x in (-.095, .060)]; m.tubo(curva([(.112, -.022, .026), (.112, -.022, .050), (.120, -.010, .075), (.120, -.004, .110)], 8), .0028, 'plastG', 6)
@modelo('acc-contraplaca', apoyo='pared', alcance=.05, **E)
def contraplaca(m):   # va en la hoja, atornillada al medio
    m.caja(-.095, -.012, -.025, .095, 0, .025, 'acero', r=.0015 if m.fino else 0)
    if m.fino: m.cilen((0, -.011, 0), (0, -.0145, 0), .0095, 'aro', 6, bisel=.0008); [m.cilen((x, -.011, 0), (x, -.013, 0), .0045, 'aro', 10, bisel=.0005) for x in (-.070, .070)]
@modelo('acc-cerradura', apoyo='nada', alcance=.05, **E)
def cerradura(m):   # cerradura eléctrica en el canto de la hoja, de los dos lados
    m.caja(-.018, -.040, -.110, .018, .040, .110, 'chapaN', r=.003 if m.fino else 0)
    if m.fino:
        for k in (dict(), ATRAS):
            with m.en(0, 0, 0, **k): m.cilen((0, -.039, .030), (0, -.050, .030), .0085, 'aro', 18, bisel=.001); cuad(m, -.0008, .026, .0008, .034, -.0503, 'junta'); m.caja(-.007, -.0435, -.060, .007, -.040, -.030, 'aro', r=.002); m.cilen((0, -.039, .080), (0, -.0415, .080), .0028, 'estado', 10, bisel=.0006)
    else: [cuad(m, -.010, .060, .010, .090, -.041, 'estado')] if m.q == 1 else None
@modelo('acc-pestillo', apoyo='nada', alcance=.05, **E)
def pestillo(m):   # pestillo eléctrico embutido en la jamba
    m.caja(-.0125, -.025, -.110, .0125, .025, .110, 'inox', r=.0015 if m.fino else 0)
    if m.fino: m.caja(-.0140, -.012, -.022, -.0100, .012, .022, 'junta', r=0); m.caja(-.0150, -.010, -.018, -.0125, .004, .018, 'aro', r=.001)
@modelo('acc-boton', **P_(.05))
def boton(m):   # botón de salida: placa de acero de 86 × 86, pulsador verde con su aro
    tapa_inox(m, .086, .086)
    if not m.fino: disco(m, 0, 0, .017, -.0055, 'verdeE', 8); return
    m.cilen((0, -.003, 0), (0, -.0065, 0), .0185, 'aro', 28, bisel=.0012); m.cilen((0, -.006, 0), (0, -.0100, 0), .0145, 'verdeE', 28, bisel=.0025); [tornillo(m, 0, z, -.004, .0026) for z in (-.036, .036)]
    cuad(m, -.0230, .0245, -.0130, .0258, -.0042, 'junta'); [cuad(m, -.0090 + i * .0062, .0225, -.0052 + i * .0062, .0278, -.0042, 'junta') for i in range(5)]
@modelo('acc-emergencia', **P_(.06))
def emergencia(m):   # pulsador de emergencia: caja verde con su tapa transparente
    m.caja(-.045, -.040, -.045, .045, 0, .045, 'verdeE', r=.004 if m.fino else 0, n=3); cuad(m, -.031, -.031, .031, .031, -.0403, 'blanco'); disco(m, 0, 0, .012, -.0406, 'junta', 18 if m.fino else 8)
    if m.fino: [m.malla([(s * .027, -.0406, .006), (s * .027, -.0406, -.006), (s * .017, -.0406, 0)], [(0, 1, 2) if s < 0 else (0, 2, 1)], 'junta') for s in (-1, 1)]; m.caja(-.036, -.048, -.036, .036, -.0398, .036, 'optica', r=.002, sin='+y'); m.caja(-.036, -.048, .034, .036, -.039, .040, 'verdeE', r=.001)
@modelo('acc-contacto', **P_(.03))
def contacto(m):   # contacto magnético: la misma pieza va en el marco y en la hoja
    m.caja(-.032, -.013, -.0075, .032, 0, .0075, 'plast', r=.0025 if m.fino else 0, n=2); m.fino and [tornillo(m, x, 0, -.013, .0024) for x in (-.023, .023)]
@modelo('acc-luz', **P_(.05))
def luz(m):   # luz de paso de una esclusa
    m.caja(-.070, -.022, -.035, .070, 0, .035, 'plastN', r=.005 if m.fino else 0, n=2)
    if m.q == 2: m.caja(-.071, -.024, -.036, .071, -.004, .036, 'estado', r=0); return
    m.caja(-.056, -.0255, -.021, .056, -.021, .021, 'estado', r=.004 if m.fino else 0, n=2, sin='+y')
@modelo('acc-barral', apoyo='nada', alcance=.06, **E)
def barral(m):   # la manija: un barral de acero de cada lado de la hoja
    for k in (dict(), ATRAS):
        with m.en(0, 0, 0, **k):
            if m.q == 2: m.caja(-.012, -.075, -.16, .012, -.050, .16, 'inox', r=0); continue
            m.cil(0, -.062, -.16, .16, .0125, 'inox', 18, .002); [m.cilen((0, -.018, z), (0, -.060, z), .0085, 'inox', 14, 0) for z in (-.115, .115)]
@modelo('acc-panel', **P_(.20))
def panel(m):   # panel de control: gabinete de chapa con puerta de vidrio; adentro la placa con sus borneras, los relés, la fuente y la batería
    x, z, d = .20, .25, .11
    if m.q == 2: m.caja(-x, -d, -z, x, 0, z, 'plast', r=0); m.caja(-x, -d - .002, z - .06, x, -d + .05, z + .002, 'estado', r=0); return
    k = .002 if m.fino else 0; m.caja(-x, -d + .012, -z, -x + .002, 0, z, 'plast', r=0); m.caja(x - .002, -d + .012, -z, x, 0, z, 'plast', r=0); m.caja(-x, -d + .012, z - .002, x, 0, z, 'plast', r=0); m.caja(-x, -d + .012, -z, x, 0, -z + .002, 'plast', r=0); marco(m, -x, -z, x, z, -d, -d + .012, .034, 'plast', r=k)
    if m.q: cuad(m, -.166, -.216, .166, .216, -d + .010, 'plastG'); cuad(m, -.130, -.020, .130, .190, -d + .008, 'pcb'); cuad(m, .150, .226, .185, .240, -d - .001, 'estado'); return
    cuad(m, -x + .002, -z + .002, x - .002, z - .002, -.004, 'galva'); v, f = plana(R(-.167, -.217, .167, .217), -d + .006); m.malla(v, f, 'policarb'); m.cilen((.183, -d + .001, 0), (.183, -d - .005, 0), .0075, 'aro', 16, bisel=.0008); cuad(m, .1824, -.004, .1836, .004, -d - .0053, 'junta'); m.cilen((.183, -d, .233), (.183, -d - .003, .233), .0042, 'estado', 14, bisel=.0012); [m.cil(-x + .001, -d + .013, s * .17 - .022, s * .17 + .022, .0045, 'aro', 10, .001) for s in (-1, 1)]
    y = -.022; m.caja(-.135, y, -.030, .135, y + .003, .200, 'pcb', r=0)   # la placa
    for s in (-1, 1):
        for i in range(5): a, b = sorted((s * .112, s * .132)); z0 = -.016 + i * .042; m.caja(a, y - .015, z0, b, y, z0 + .034, 'verdeSC', r=.0008, sin='+y'); [cuad(m, (a + b) / 2 - .0032, z0 + .0035 + j * .0082, (a + b) / 2 + .0032, z0 + .0080 + j * .0082, y - .0152, 'aro') for j in range(4)]
        for i in range(4): a, b = sorted((s * .074, s * .098)); z0 = .002 + i * .044; m.caja(a, y - .017, z0, b, y, z0 + .020, 'rjAzul' if i % 2 else 'plastN', r=.0008, sin='+y')
    m.caja(-.026, y - .004, .080, .022, y, .128, 'junta', r=.0005, sin='+y'); m.caja(-.040, y - .003, .020, -.018, y, .040, 'junta', r=0, sin='+y'); m.caja(.010, y - .003, .020, .044, y, .034, 'junta', r=0, sin='+y'); m.caja(-.020, y - .012, .160, .020, y, .182, 'blinda', r=.0008, sin='+y'); [cuad(m, -.050 + i * .012, .056, -.046 + i * .012, .060, y - .0004, 'estado' if i % 3 else 'rj') for i in range(8)]
    m.caja(-.165, -.082, -.232, .000, -.006, -.140, 'chapaO', r=.003, n=2); m.caja(-.165, -.0830, -.160, .000, -.0810, -.150, 'serig', r=0); [m.caja(a - .006, -.060, -.140, a + .006, -.050, -.130, 'rojo' if a < -.08 else 'junta', r=0) for a in (-.140, -.030)]   # batería
    m.caja(.030, -.060, -.226, .160, -.006, -.140, 'galva', r=.002); [cuad(m, .040 + i * .0095, -.215, .0445 + i * .0095, -.150, -.0603, 'hueco') for i in range(12)]   # fuente
    for a, b, zo in (((-.140, -.055, -.128), (-.060, y - .004, -.012), 'rojo'), ((-.030, -.055, -.128), (-.040, y - .004, -.012), 'junta'), ((.090, -.040, -.138), (.030, y - .004, -.010), 'azul'), ((.120, -.040, -.138), (.050, y - .004, -.010), 'amarillo')): m.tubo(curva([a, (a[0], a[1], a[2] + .030), ((a[0] + b[0]) / 2, -.050, (a[2] + b[2]) / 2), (b[0], b[1] - .010, b[2] - .020), b], 10), .0022, zo, 5)
    for i in range(6): s = -1 if i < 3 else 1; z0 = .008 + i % 3 * .060; m.tubo(curva([(s * .131, y - .008, z0), (s * .150, y - .010, z0 - .004), (s * .160, -.018, z0 - .030), (s * .162, -.016, -.236)], 8), .0020, ('azul', 'telaG', 'amarillo')[i % 3], 5)

# ---------- molinete ----------
@modelo('mol-gabinete', alcance=.35, **E)
def mol_gabinete(m):   # de acero, con las puntas redondas y tapa de piedra negra; a cada punta su lector y, en el frente, la flecha de paso. El rotor sale hacia +x
    W, D, H = .30, .84, .98; x, y = W / 2, D / 2
    P = lambda e=0, k=10: rr(W - 2 * e, D - 2 * e, .11 - e, k)
    if m.q == 2: m.caja(-x, -y, 0, x, y, H, 'inox', r=0); [m.caja(-x - .002, s * y - .10 * (s > 0) - .002, H - .10, x + .002, s * y + .10 * (s < 0) + .002, H + .002, 'estado', r=0) for s in (-1, 1)]; return
    k = 10 if m.fino else 3; m.placa(P(.012, k), 0, .035, 'plastN', r=0); m.placa(P(0, k), .035, .928, 'inox', r=.002 if m.fino else 0); m.placa(P(-.004, k), .934, H, 'piedra', r=.010 if m.fino else 0, n=4); m.placa(P(.010, k), .926, .936, 'junta', r=0)
    for s in (-1, 1):   # arriba de cada punta, el lector con su luz; en el frente, la flecha
        with m.en(0, s * .245, H, rx=-pi / 2):
            if m.fino: v, f = plana(rr(.150, .200, .022, 5), -.0006); m.malla(v, f, 'cristal'); ondas(m, .002, 0, -.0010, 2.6); v, f = plana(rr(.105, .0085, .0042, 4, 0, s * -.078), -.0010); m.malla(v, f, 'estado')
            else: cuad(m, -.055, s * -.060 - .02, .055, s * -.060 + .02, -.002, 'estado')
        with m.en(0, s * y, 0, **(dict() if s < 0 else ATRAS)):
            if m.fino: m.cilen((0, .002, .80), (0, -.0022, .80), .046, 'plastN', 30, bisel=.001); anillo(m, 0, .80, .039, .0035, -.0025, 'estado', n=26); m.malla([(a, -.0025, .80 + b) for a, b in ((0, .024), (-.021, .001), (-.008, .001), (-.008, -.022), (.008, -.022), (.008, .001), (.021, .001))], [(0, 1, 2, 5, 6), (2, 3, 4, 5)], 'estado')
            else: cuad(m, -.028, .772, .028, .828, -.002, 'estado')
    if not m.fino: return
    for lado, s in ((DER, 1), (IZQ, -1)):   # tapa de servicio con su cerradura, de los dos lados
        with m.en(s * x, 0, 0, **lado): marco(m, -.27, .09, .27, .70 if s > 0 else .88, -.0012, .001, .0035, 'junta', r=0); m.cilen((s * -.235, .001, .60), (s * -.235, -.003, .60), .007, 'aro', 14); cuad(m, s * -.235 - .0006, .5965, s * -.235 + .0006, .6035, -.0033, 'junta')
    m.placa(rr(W + .05, D + .05, .13, 8), 0, .005, 'inox', r=.0015); [m.cil(a * .125, b * .30, .005, .012, .010, 'aro', 6, 0) for a in (-1.16, 1.16) for b in (-1, 1)]
    with m.en(x, 0, .86, ry=pi / 2): m.torno([(.086, -.004), (.086, .004), (.078, .010), (.050, .010)], 'plastN', 30)   # de donde sale el rotor
@modelo('mol-rotor', apoyo='nada', alcance=.08, **E)
def mol_rotor(m): m.torno([(0, -.050), (.058, -.050), (.066, -.040), (.066, .012), (.060, .024), (.040, .040), (.018, .046), (0, .047)] if m.fino else [(0, -.05), (.066, -.05), (.066, .012), (0, .046)], 'aro', 30, ang=40)
@modelo('mol-brazo', apoyo='nada', alcance=.05, **E)
def mol_brazo(m):   # un brazo: sube por z, 0,58 m
    m.cil(0, 0, .030, .575, .0175, 'aro', 18, 0); m.fino and (m.cil(0, 0, .036, .062, .0225, 'plastN', 20, .002), m.torno([(0, .582), (.010, .581), (.0165, .576), (.0185, .570), (.0185, .552), (0, .552)][::-1], 'plastN', 18, ang=50))
@modelo('mol-vidrio', alcance=.20, **E)
def mol_vidrio(m):   # el otro lado del paso: panel de vidrio entre dos parantes de acero, de z a z
    if m.q == 2: m.caja(-.010, -.40, .10, .010, .40, .96, 'plastG', r=0); return
    for s in (-1, 1): m.cil(0, s * .38, 0, 1.0, .021, 'inox', 20, .003); m.cil(0, s * .38, 0, .010, .048, 'inox', 22, .002); m.fino and [m.caja(-.012, s * .38 - (.052 if s > 0 else 0), z - .022, .012, s * .38 + (0 if s > 0 else .052), z + .022, 'inox', r=.002) for z in (.20, .86)]
    m.caja(-.005, -.350, .10, .005, .350, .96, 'vidrioM', r=0); m.cilen((0, -.38, .985), (0, .38, .985), .016, 'inox', 16, 0)
ACAB['vidrioM'] = ('#7f959c', .04, 0, 0, 'v', .22); exportar.PASAN.add('vidrioM')

# ---------- barrera ----------
@modelo('bar-gabinete', alcance=.35, **E)
def bar_gabinete(m):   # columna pintada del color de la pieza, tapa negra con su baliza, puerta de servicio atrás y base atornillada
    W, D, H = .36, .32, 1.0; k = 8 if m.fino else 2
    m.placa(rr(.44, .40, .03, 3 if m.fino else 1), 0, .010, 'galva', r=.002 if m.fino else 0); m.placa(rr(W, D, .055, k), .010, H + .010, 'maq', r=.003 if m.fino else 0)
    if m.q == 2: m.caja(-.19, -.17, H + .01, .19, .17, H + .07, 'plastN', r=0); return
    m.placa(rr(W + .024, D + .024, .066, k), H + .006, H + .062, 'plastN', r=.014 if m.fino else 0, n=4)
    m.torno([(.044, H + .060), (.044, H + .072), (.040, H + .092), (.026, H + .108), (0, H + .113)], 'baliza', 24 if m.fino else 8, cx=-.09, ang=40); m.fino and m.cil(-.09, 0, H + .058, H + .068, .050, 'plastN', 24, .002)
    if m.q: return
    [m.cil(a * .19, b * .17, .010, .024, .010, 'aro', 6, 0) for a in (-1, 1) for b in (-1, 1)]
    with m.en(0, D / 2, 0, **ATRAS): marco(m, -.125, .11, .125, .90, -.0010, .001, .0035, 'junta', r=0); m.cilen((.100, .001, .56), (.100, -.004, .56), .009, 'aro', 16); cuad(m, .0992, .555, .1008, .565, -.0043, 'junta'); [cuad(m, -.080, .74 + i * .020, .080, .750 + i * .020, -.0008, 'junta') for i in range(5)]
    with m.en(0, -D / 2, 0): v, f = plana(rr(.16, .05, .006, 3, -.04, .30), -.0006); m.malla(v, f, 'serig'); [cuad(m, -.108, z, -.108 + w, z + .005, -.0009, 'chapaN') for z, w in ((.310, .075), (.298, .110), (.286, .055))]
perfil_b = lambda m: rr(.040, .090, .012, 3) if m.fino else rr(.040, .090, 0)
@modelo('bar-cola', apoyo='nada', alcance=.12, **E)
def bar_cola(m):   # donde se toma el brazo: el plato del eje, la brida y un tramo corto hacia atrás. El eje está en el origen
    m.barrido([(-.16, 0, 0), (.17, 0, 0)], perfil_b(m), 'brazoB'); m.cilen((0, .035, 0), (0, -.012, 0), .095, 'plastN', 30 if m.fino else 10, .003)
    if m.fino: m.caja(-.085, -.032, -.055, .085, -.012, .055, 'plastN', r=.006, n=2); m.cilen((0, -.030, 0), (0, -.040, 0), .032, 'aro', 26, bisel=.002); [m.cilen((a * .062, -.031, b * .036), (a * .062, -.037, b * .036), .0085, 'aro', 6, bisel=.001) for a in (-1, 1) for b in (-1, 1)]; m.caja(-.170, -.024, -.050, -.158, .024, .050, 'plastN', r=.004)
@modelo('bar-tramo', apoyo='nada', alcance=.12, **E)
def bar_tramo(m):   # ochenta centímetros de brazo: blanco, con su banda roja reflectiva y la goma abajo
    pf = perfil_b(m); [m.barrido([(a, 0, 0), (b, 0, 0)], pf, z, tapas=False) for a, b, z in ((0, .20, 'brazoB'), (.20, .60, 'brazoR'), (.60, .80, 'brazoB'))]
    if m.medio: m.barrido([(0, 0, -.052), (.80, 0, -.052)], [(-.009, -.010), (.009, -.010), (.012, .008), (-.012, .008)], 'gomaN', tapas=False)
@modelo('bar-punta', apoyo='nada', alcance=.10, **E)
def bar_punta(m): m.caja(-.004, -.025, -.060, .016, .025, .050, 'plastN', r=.007 if m.fino else 0, n=2); m.fino and m.cilen((.0, -.024, 0), (.0, -.029, 0), .012, 'baliza', 14, bisel=.002)
@modelo('bar-apoyo', alcance=.20, **E)
def bar_apoyo(m):   # el apoyo de la punta: caño con su base y la horquilla con goma, a la altura del brazo (0,95)
    m.cil(0, 0, .008, .86, .032, 'plastN', 20, 0); m.placa(rr(.16, .16, .015, 3 if m.fino else 1), 0, .009, 'galva', r=.0015 if m.fino else 0)
    if not m.fino: m.caja(-.045, -.050, .85, .045, .050, 1.01, 'plastN', r=0) if m.q == 2 else [m.caja(-.045, s * .040 - .006, .86, .045, s * .040 + .006, 1.01, 'plastN', r=0) for s in (-1, 1)]; return
    [m.cil(a * .06, b * .06, .008, .016, .008, 'aro', 6, 0) for a in (-1, 1) for b in (-1, 1)]; m.caja(-.045, -.046, .855, .045, .046, .872, 'plastN', r=.004); [m.caja(-.045, s * .040 - .006, .860, .045, s * .040 + .006, 1.01, 'plastN', r=.005, n=2) for s in (-1, 1)]; m.caja(-.040, -.033, .872, .040, .033, .888, 'gomaN', r=.004)
@modelo('acc-columna', alcance=.20, **E)
def columna(m):   # columna baja para el lector de un vehículo: sube derecha y se inclina hacia la ventanilla; la cara del lector queda en y = −.095, a 1,10 m
    k = .003 if m.fino else 0; m.placa(rr(.20, .20, .02, 3 if m.fino else 1), 0, .010, 'galva', r=.002 if m.fino else 0); m.cano([(0, .06, .008), (0, .06, .86), (0, .045, .95), (0, .010, 1.02)] if m.medio else [(0, .06, 0), (0, .06, .98)], .080, .060, 'chapaN', r=.010 if m.fino else 0)
    m.caja(-.060, -.095, .985, .060, .035, 1.205, 'chapaN', r=.012 if m.fino else 0, n=3); m.caja(-.072, -.150, 1.200, .072, .040, 1.212, 'chapaN', r=k)   # cabezal con su visera
    m.fino and [m.cil(a * .078, b * .078, .010, .020, .008, 'aro', 6, 0) for a in (-1, 1) for b in (-1, 1)]
