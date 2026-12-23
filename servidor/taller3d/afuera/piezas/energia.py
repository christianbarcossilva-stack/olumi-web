# Cableado y energía: plaqueta de red, cajas de paso y estancas, medidor de luz, tableros, toma industrial y semáforo. Diseño propio y genérico, sin marca.
# Lo de pared tiene la espalda en y = 0 y mira al frente (−y), centrado en su altura. Las cajas y los tableros se estiran a la medida de la pieza y toman su color («maq»).
from piezas.acceso import *; from acabados import AO_FIJO
ACAB.update(dict(cee=('#b52a22', .42, 0, .3, ''), ceeO=('#8f1f19', .5, 0, .1, ''), lcdG=('#a9b59c', .25, 0, .4, ''), etiq=('#e8c832', .6, 0, 0, ''), pvcB=('#f3f3ef', .38, 0, .25, ''), lenteV=('#0f3d24', .2, 0, .6, ''), lenteR=('#4a1310', .2, 0, .6, ''), tapaC=ACAB['maq'], pc=('#c4ced2', .05, 0, 0, 'v', .16))); exportar.PASAN.add('pc'); AO_FIJO['tapaC'] = 1
def rayo(m, cx, cz, h, y):   # el triángulo de riesgo eléctrico, sin textura
    a = h * 1.155 / 2; T = lambda k: [(cx - a * k, cz - h / 3 * k), (cx + a * k, cz - h / 3 * k), (cx, cz + h * 2 / 3 * k)]; v, f = plana(redondear(T(1), h * .05, 2), y); m.malla(v, f, 'junta'); v, f = plana(T(.80), y - .0003); m.malla(v, f, 'etiq')
    b = [(.10, .42), (-.13, .06), (.0, .06), (-.08, -.24), (.14, .14), (.015, .14)]; v, f = plana([(cx + p * h, cz + (q - .06) * h) for p, q in b][::-1], y - .0006); m.malla(v, f, 'junta')
def tapon(m, cx, cz, y, r):   # un precorte marcado en la chapa
    anillo(m, cx, cz, r, .0012, y, 'junta', n=16); anillo(m, cx, cz, r * .62, .0009, y, 'junta', n=14)

# ---------- plaqueta de red ----------
CEL = .030
def toma_base(m, c, f):   # la tapa, de c por f módulos, con el hueco donde van; arriba, el lugar de la etiqueta
    w, h = .04 + c * CEL, .07 + f * CEL; x, z = w / 2, h / 2
    if not m.fino: m.caja(-x, -.0060, -z, x, .0060, z, 'pvcB', r=0); return
    x1, z1 = c * CEL / 2, z - .035; z0 = z1 - f * CEL; m.caja(-x, -.0060, -z, x, .0060, z, 'pvcB', r=.0022, n=3, sin='-y'); frente(m, R(-x + .0022, -z + .0022, x - .0022, z - .0022), -.0060, 'pvcB', [R(-x1, z0, x1, z1)], .0115, 'pvcB', None); cuad(m, -x + .004, z - .0302, x - .004, z - .0298, -.0062, 'telaG')
for c_, f_ in ((1, 1), (2, 1), (2, 2), (3, 2), (3, 3), (3, 4)): modelo(f'toma-base-{c_}{f_}', apoyo='nada', alcance=.04, **E)(lambda m, c=c_, f=f_: toma_base(m, c, f))
@modelo('toma-boca', apoyo='nada', alcance=.03, **E)
def toma_boca(m):   # un módulo de 30 × 30 con su boca RJ45: marco, boca hueca y contactos
    if m.q: cuad(m, -.0070, -.0060, .0070, .0055, -.0075, 'hueco'); return
    q0 = R(-.0105, -.0105, .0105, .0095); v, f = plana(R(-CEL / 2, -CEL / 2, CEL / 2, CEL / 2), -.0060, [q0]); m.malla(v, f, 'pvcB'); n = 4; m.malla([(p, -.0060, q) for p, q in q0] + [(p * .93, -.0078, q * .93) for p, q in q0], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'plast', ang=30); w, a, b, c, t = .0059, -.0050, .0014, .0040, .0031; T = [(-w, a), (w, a), (w, b), (t, b), (t, c), (-t, c), (-t, b), (-w, b)]; frente(m, [(p * .93, q * .93) for p, q in q0], -.0078, 'plast', [T], .0105, 'rj')
    for i in range(8): x = (i - 3.5) * .00102; m.malla([(x - .0002, -.0062, a + .0003), (x + .0002, -.0062, a + .0003), (x + .0002, .0014, a + .0014), (x - .0002, .0014, a + .0014)], [(0, 1, 2, 3)], 'oro')
@modelo('toma-ciega', apoyo='nada', alcance=.03, **E)
def toma_ciega(m): cuad(m, -CEL / 2, -CEL / 2, CEL / 2, CEL / 2, -.0060 if m.fino else 0, 'pvcB')
@modelo('toma-piso', alcance=.05, **E)
def toma_piso(m):   # caja de piso: marco de acero, la plaqueta acostada y la tapa abierta
    m.caja(-.092, -.092, 0, .092, .092, .008, 'inox', r=.002 if m.fino else 0); m.caja(-.080, -.080, .008, .080, .080, .046, 'chapaG', r=.002 if m.fino else 0)
    if m.fino: m.cilen((-.070, .082, .046), (.070, .082, .046), .004, 'aro', 10); m.caja(-.080, .082, .048, .080, .087, .205, 'inox', r=.002); cuad(m, -.060, .060, .060, .190, .0818, 'gomaN')
@modelo('toma-techo', apoyo='techo', alcance=.06, **E)
def toma_techo(m): m.cil(0, 0, -.045, 0, .110, 'pvcB', 30, .004)

# ---------- cajas ----------
def tapa4(m, x, z, e, d, zona='maq'):   # la caja, la junta y la tapa con sus cuatro tornillos
    if not m.fino: m.caja(-x, -e, -z, x, 0, z, zona, r=0); return
    m.caja(-x, -e * .78, -z, x, 0, z, zona, r=.003, n=2); m.caja(-x + .002, -e * .81, -z + .002, x - .002, -e * .77, z - .002, 'gomaN', r=0); m.caja(-x - .002, -e, -z - .002, x + .002, -e * .80, z + .002, 'tapaC', r=.003, n=2); [tornillo(m, a * (x - d), b * (z - d), -e, .0052) for a in (-1, 1) for b in (-1, 1)]
@modelo('caja-paso', apoyo='pared', alcance=.10, **E)
def caja_paso(m):   # de chapa, 20 × 20 × 9, con precortes y dos caños que entran por arriba
    x, z, e = .10, .10, .09; tapa4(m, x, z, e, .016); r = .0125
    for s in (-1, 1): m.cil(s * .040, -.040, z, z + .028, r, 'aro', 16 if m.medio else 6, .001); m.fino and m.cil(s * .040, -.040, z, z + .010, .0175, 'aro', 6, .001)
    if m.fino:
        for lado, s in ((DER, 1), (IZQ, -1)):
            with m.en(s * x, 0, 0, **lado): [tapon(m, s * -.038, q, -.0004, .0125) for q in (-.045, 0, .045)]
        rayo(m, 0, -.004, .046, -e - .0004)
@modelo('caja-estanca', apoyo='pared', alcance=.10, **E)
def caja_estanca(m):   # plástica, 15 × 11 × 7, con conos de goma alrededor y su cable
    x, z, e = .075, .055, .07; tapa4(m, x, z, e, .012)
    if not m.fino: [m.cil(s * .030, -.030, z, z + .022, .012, 'gomaN', 6, 0) for s in (-1, 1)]; return
    pf = [(0, 0), (.0145, 0), (.0145, .003), (.0120, .006), (.0095, .013), (.0070, .018), (0, .018)]
    for s in (-1, 1):
        for t, T in ((1, dict()), (-1, dict(rx=pi))):
            with m.en(s * .030, -.030, t * z, **T): m.torno(pf, 'gomaN', 18, ang=40)
        with m.en(s * x, -.030, 0, ry=s * pi / 2): m.torno(pf, 'gomaN', 18, ang=40)
    [m.tubo(curva([(-.030 * k, -.030, k * (z + .010)), (-.030 * k, -.030, k * (z + .030)), (-.031 * k, -.016, k * (z + .052)), (-.031 * k, .002, k * (z + .062))], 9), .0050, 'cable', 8) for k in (1, -1)]   # el cable entra a la pared
@modelo('caja-octogonal', apoyo='techo', alcance=.08, **E)
def caja_octogonal(m):   # de chapa, para el techo: cuelga de z = 0
    P = [(.050 / cos(pi / 8) * cos(pi / 8 + i * pi / 4), .050 / cos(pi / 8) * sen(pi / 8 + i * pi / 4)) for i in range(8)]; m.placa(P, -.046, 0, 'maq', r=.001 if m.fino else 0); m.placa([(a * 1.04, b * 1.04) for a, b in P], -.050, -.046, 'maq', r=.0008 if m.fino else 0)
    if m.fino:
        with m.en(0, 0, -.050, rx=pi / 2): [tornillo(m, s * .036, 0, 0, .0042) for s in (-1, 1)]; tapon(m, 0, 0, -.0004, .012)
        [m.cilen((s * .050, 0, -.022), (s * .072, 0, -.022), .0125, 'aro', 16, bisel=.001) for s in (-1, 1)]
@modelo('caja-derivacion', apoyo='pared', alcance=.15, **E)
def caja_derivacion(m):   # grande, 40 × 30 × 15: tapa con bisagra y dos cierres, prensacables arriba y abajo
    x, z, e = .20, .15, .15
    if not m.fino: m.caja(-x, -e, -z, x, 0, z, 'maq', r=0); [m.cil(s * .08, -.07, z, z + .025, .014, 'plastN', 6, 0) for s in (-1, 1)]; return
    m.caja(-x, -e * .80, -z, x, 0, z, 'maq', r=.004, n=2); m.caja(-x + .003, -e * .83, -z + .003, x - .003, -e * .79, z - .003, 'gomaN', r=0); m.caja(-x - .003, -e, -z - .003, x + .003, -e * .82, z + .003, 'tapaC', r=.004, n=2)
    for s in (-1, 1): m.caja(x - .010, -e + .010, s * .085 - .018, x + .008, -e * .74, s * .085 + .018, 'plastG', r=.003, n=2); m.cil(-x - .002, -e * .80, s * .085 - .022, s * .085 + .022, .006, 'plastG', 12, .001)
    for t, T in ((1, dict()), (-1, dict(rx=pi))):
        for q in (-.10, 0, .10):
            with m.en(q, -.070, t * z, **T): m.cil(0, 0, 0, .006, .0170, 'plastN', 6, .0006); m.torno([(0, .024), (.0085, .024), (.0110, .019), (.0125, .010), (.0125, .004)][::-1], 'plastN', 16, ang=40)
    rayo(m, 0, -.005, .075, -e - .0004); [m.tubo(curva([(-.10 * k, -.070, k * (z + .02)), (-.10 * k, -.070, k * (z + .045)), (-.10 * k, -.040, k * (z + .085)), (-.10 * k, .002, k * (z + .10))], 9), .0062, 'cable', 9) for k in (1, -1)]
@modelo('caja-registro', alcance=.08, **E)
def caja_registro(m):   # registro de piso: marco y tapa de fundición con su dibujo y dos manijas
    m.caja(-.23, -.23, .002, .23, .23, .012, 'acero', r=.001 if m.fino else 0); m.caja(-.20, -.20, .011, .20, .20, .020, 'maq', r=.0015 if m.fino else 0)
    if m.fino: [m.caja(-.16 + i * .040 - .011, -.16 + j * .040 - .003, .0195, -.16 + i * .040 + .011, -.16 + j * .040 + .003, .0220, 'maq', r=0, sin='-z') if (i + j) % 2 else m.caja(-.16 + i * .040 - .003, -.16 + j * .040 - .011, .0195, -.16 + i * .040 + .003, -.16 + j * .040 + .011, .0220, 'maq', r=0, sin='-z') for i in range(9) for j in range(9) if not (j == 4 and i in (1, 7))]; [(cuad_arriba(m, s * .12 - .030, -.012, s * .12 + .030, .012, .0202, 'hueco'), m.tubo([(s * .12 - .024, 0, .018), (s * .12 - .024, 0, .024), (s * .12 + .024, 0, .024), (s * .12 + .024, 0, .018)], .0035, 'aro', 7)) for s in (-1, 1)]

# ---------- medidor, tableros y toma industrial ----------
@modelo('medidor', apoyo='pared', alcance=.14, **E)
def medidor_luz(m):   # caja de medidor: tapa transparente con el medidor adentro (pantalla, luz, etiqueta) y abajo la llave térmica con su tapita
    x, z, e = .125, .20, .150
    if m.q == 2: m.caja(-x, -e, -z, x, 0, z, 'plastG', r=0); m.caja(-.08, -e - .002, -.03, .08, -e, .15, 'cristal', r=0, sin='+y'); return
    k = .008 if m.fino else 0; m.caja(-x, -.062, -z, x, 0, z, 'plastG', r=k, n=3); marco(m, -x + .004, -z + .004, x - .004, z - .004, -.066, -.061, .005, 'gomaN', r=0)
    m.caja(-.082, -.125, -.050, .082, -.060, .160, 'plast', r=.006 if m.fino else 0, n=2); cuad(m, -.060, .078, .060, .124, -.1256, 'cristal'); cuad(m, -.052, .084, .036, .118, -.1262, 'lcdG'); m.caja(-.100, -.108, -.172, .100, -.060, -.075, 'plast', r=.005 if m.fino else 0, n=2)
    if m.fino:
        [digito(m, c, -.043 + i * .0142, .0905, .021, -.1266, 'junta') for i, c in enumerate('048215')]; m.cilen((.049, -.1255, .108), (.049, -.1275, .108), .0032, 'ir', 12, bisel=.0006); m.cilen((.049, -.1255, .093), (.049, -.1275, .093), .0032, 'estado', 12, bisel=.0006)
        cuad(m, -.060, .010, .060, .062, -.1254, 'blanco'); [cuad(m, -.052 + i * .0050, .034, -.052 + i * .0050 + (.0030 if i * 7 % 3 else .0014), .054, -.1257, 'junta') for i in range(21)]; [cuad(m, -.052, q, -.052 + w, q + .0028, -.1257, 'chapaG') for q, w in ((.026, .070), (.018, .050))]; m.caja(-.070, -.1270, -.046, .070, -.1240, -.006, 'plastG', r=.002); [tornillo(m, s * .055, -.026, -.127, .0052) for s in (-1, 1)]
        for i in range(2): m.caja(-.030 + i * .018, -.116, -.160, -.0128 + i * .018, -.107, -.088, 'blanco', r=.001); m.caja(-.0255 + i * .018, -.124, -.128, -.0175 + i * .018, -.114, -.112, 'junta', r=.001)
        rayo(m, .062, -.128, .042, -.1086); cuad(m, -.088, -.150, -.050, -.100, -.1084, 'etiq'); [cuad(m, -.084, q, -.054, q + .003, -.1087, 'junta') for q in (-.110, -.120, -.130, -.140)]
        P = rr(2 * x - .014, 2 * z - .014, .014, 5); m.malla([(a, -.066, b) for a, b in P] + [(a * .965, -e, b * .978) for a, b in P], [(i, (i + 1) % len(P), len(P) + (i + 1) % len(P), len(P) + i) for i in range(len(P))], 'pc', ang=40); v, f = plana([(a * .965, b * .978) for a, b in P], -e); m.malla(v, f, 'pc'); [m.cilen((a * .108, -.060, b * .182), (a * .108, -.0700, b * .182), .0065, 'aro', 12, bisel=.0008) for a in (-1, 1) for b in (-1, 1)]
    else: m.caja(-x + .01, -e, -.055, x - .01, -.06, .17, 'plastG', r=0); cuad(m, -.060, .078, .060, .124, -e - .001, 'cristal'); cuad(m, -.052, .084, .036, .118, -e - .002, 'lcdG'); cuad(m, -.060, .010, .060, .062, -e - .001, 'blanco')
def puerta_tab(m, x0, x1, z0, z1, y, bis=-1, zona='maq'):   # hoja de chapa: canto plegado, burlete, bisagras y cierre
    r = .0025 if m.fino else 0; m.caja(x0, y - .014, z0, x1, y, z1, zona, r=r, n=2)
    if not m.fino: return
    m.caja(x0 + .003, y - .001, z0 + .003, x1 - .003, y + .003, z1 - .003, 'junta', r=0); xb, xc = (x0, x1) if bis < 0 else (x1, x0); H = z1 - z0; [m.cil(xb - bis * -.002 * 0 + bis * .003, y - .004, z - .032, z + .032, .0060, 'aro', 12, .001) for z in ((z0 + H * .14, z1 - H * .14) if H < 1.2 else (z0 + H * .10, z0 + H * .5, z1 - H * .10))]
def cierre(m, x, z, y, k=1):   # cierre de giro con su manija
    if not m.fino: cuad(m, x - .012, z - .035, x + .012, z + .035, y - .001, 'plastN'); return
    m.caja(x - .013, y - .004, z - .055 * k, x + .013, y, z + .055 * k, 'plastN', r=.004, n=2); m.caja(x - .0075, y - .0170, z - .045 * k, x + .0075, y - .003, z + .018 * k, 'plastN', r=.004, n=2); m.cilen((x, y - .003, z + .036 * k), (x, y - .0075, z + .036 * k), .0070, 'aro', 14, bisel=.0008); cuad(m, x - .0007, z + .036 * k - .004, x + .0007, z + .036 * k + .004, y - .0078, 'junta')
def pilotos(m, xs, z, y, Z=('verdeE', 'etiq', 'cee'), r=.0115):
    for x, zo in zip(xs, Z): m.cilen((x, y, z), (x, y - .006, z), r * 1.22, 'plastN', 18, bisel=.001) if m.fino else None; m.cilen((x, y - .004, z), (x, y - .015, z), r, zo, 18 if m.fino else 6, bisel=.004 if m.fino else 0)
def seccionador(m, x, z, y, k=1.):   # llave general: placa amarilla y perilla roja
    m.caja(x - .034 * k, y - .003, z - .034 * k, x + .034 * k, y, z + .034 * k, 'etiq', r=.001 if m.fino else 0)
    if m.fino: m.cilen((x, y - .002, z), (x, y - .016, z), .025 * k, 'cee', 26, bisel=.002); m.caja(x - .0085 * k, y - .036, z - .027 * k, x + .0085 * k, y - .014, z + .027 * k, 'cee', r=.004, n=2); [cuad(m, x + a * k - .0035, z + b * k - .0008, x + a * k + .0035, z + b * k + .0008, y - .0033, 'junta') for a, b in ((0, .0300), (.0290, 0))]
    else: m.caja(x - .014 * k, y - .03, z - .024 * k, x + .014 * k, y - .003, z + .024 * k, 'cee', r=0)
@modelo('tablero-pared', apoyo='pared', alcance=.18, **E)
def tablero_pared(m):   # 50 × 70 × 21 (se estira): puerta con bisagras y cierre, pilotos, llave general y el triángulo de riesgo
    x, z, e = .25, .35, .200; m.caja(-x, -e, -z, x, 0, z, 'maq', r=.003 if m.fino else 0, n=2)
    if m.q == 2: cuad(m, -.07, -.05, .07, .09, -e - .012, 'etiq'); m.caja(-x + .012, -e - .010, -z + .012, x - .012, -e, z - .012, 'maq', r=0); return
    puerta_tab(m, -x + .010, x - .010, -z + .010, z - .010, -e); y = -e - .014; cierre(m, .205, -.02, y); pilotos(m, (-.050, 0, .050), .262, y); seccionador(m, 0, .150, y); rayo(m, 0, -.045, .115, y - .0004)
    if m.fino: [cuad(m, -.065 + i * .050, .236, -.035 + i * .050, .241, y - .0004, 'serig') for i in range(3)]; [cuad(m, -.10, -.245 + i * .016, .10, -.239 + i * .016, y - .0005, 'junta') for i in range(5)]; m.placa(R(-.16, -.15, .16, -.03), z, z + .004, 'plastG', r=.001)
@modelo('tablero-armario', alcance=.35, **E)
def tablero_armario(m):   # armario de tableros, 1,40 × 2,60 × .60: zócalo, dos puertas altas con sus instrumentos y el tramo de arriba con rejillas
    x, y, H = .70, .60, 2.60; m.caja(-x, -y, .10, x, 0, H, 'maq', r=.004 if m.fino else 0, n=2); m.caja(-x + .010, -y + .030, 0, x - .010, 0, .10, 'plastN', r=0)
    if m.q == 2: [cuad(m, s * .35 - .09, 1.10, s * .35 + .09, 1.28, -y - .003, 'etiq') for s in (-1, 1)]; return
    for s in (-1, 1):
        a, b = sorted((s * .004, s * (x - .008))); puerta_tab(m, a, b, .115, 1.965, -y, bis=s); puerta_tab(m, a, b, 1.985, H - .012, -y, bis=s); Y = -y - .014; cierre(m, s * .045, 1.05, Y, 1.5); rayo(m, s * .35, 1.12, .17, Y - .0004); pilotos(m, [s * .35 + d for d in (-.10, 0, .10)], 1.80, Y, r=.014)
        for d in (-.10, .10):   # instrumentos
            m.caja(s * .35 + d - .048, Y - .010, 1.600, s * .35 + d + .048, Y, 1.696, 'plastN', r=.003 if m.fino else 0); cuad(m, s * .35 + d - .040, 1.608, s * .35 + d + .040, 1.688, Y - .0105, 'blanco' if s < 0 else 'lcd')
            if m.fino: s < 0 and (anillo(m, s * .35 + d + .028, 1.618, .056, .0022, Y - .0110, 'junta', pi / 2, pi, 10), m.malla([(s * .35 + d + .028, Y - .0112, 1.616), (s * .35 + d + .030, Y - .0112, 1.619), (s * .35 + d - .012, Y - .0112, 1.662)], [(0, 1, 2)], 'cee')); s > 0 and [digito(m, c, s * .35 + d - .022 + i * .0215, 1.632, .032, Y - .0110, 'lcdG') for i, c in enumerate(('380', '221')[d > 0])]
        s < 0 and seccionador(m, s * .35, 1.45, Y, 1.4)
        if m.fino: [cuad(m, s * .35 - .16, .22 + i * .022, s * .35 + .16, .230 + i * .022, Y - .0006, 'junta') for i in range(12)]; [cuad(m, s * .35 - .16, 2.20 + i * .022, s * .35 + .16, 2.210 + i * .022, Y - .0006, 'junta') for i in range(9)]
@modelo('toma-cee', apoyo='pared', alcance=.10, **E)
def toma_cee(m):   # toma industrial: base con sus tornillos, boca roja inclinada con su tapa a resorte y prensacable arriba
    x, z, e = .058, .115, .062; m.caja(-x, -e, -z, x, 0, z, 'plast', r=.008 if m.fino else 0, n=3); a = .62
    if m.fino: m.caja(-x + .003, -e * .62, -z - .0008, x - .003, -e * .58, z + .0008, 'gomaN', r=0); [tornillo(m, s * .042, q, -e, .0052) for s in (-1, 1) for q in (-.098, .098)]; m.cil(0, -.032, z, z + .006, .0170, 'plastN', 6, .0006); m.cil(0, -.032, z, z + .020, .0125, 'plastN', 16, .002); m.cilen((0, -e, .070), (0, -e - .006, .070), .0140, 'plastN', 20, bisel=.0015); m.cilen((0, -e - .005, .070), (0, -e - .0085, .070), .0085, 'verdeE', 18, bisel=.0015)
    with m.en(0, -e + .012, -.022, rx=pi / 2 + a):   # z de acá sale hacia el frente y para abajo
        k = 28 if m.fino else 8
        if m.q == 2: m.cil(0, 0, 0, .085, .043, 'cee', 7, 0); return
        m.torno([(.041, 0), (.041, .030), (.046, .034), (.046, .060), (.040, .062), (0, .062)] if m.fino else [(.041, 0), (.046, .034), (.046, .062), (0, .062)], 'cee', k, ang=40)
        if m.fino: m.torno([(.0485, .060), (.0490, .064), (.0490, .074), (.044, .080), (0, .083)], 'ceeO', k, ang=40); m.cilen((-.022, .050, .068), (.022, .050, .068), .0060, 'ceeO', 12); m.caja(-.018, .034, .062, .018, .052, .078, 'ceeO', r=.003); m.caja(-.012, -.060, .064, .012, -.044, .076, 'ceeO', r=.004, n=2)
        else: m.cil(0, 0, .062, .080, .048, 'ceeO', k, 0)

# ---------- semáforo ----------
def cabezal(m, prende):   # dos luces con su visera; prende: cuál va prendida (toma el color de la copia)
    H = .76; x, y0, y1 = .15, -.085, .085; z0 = -.38
    if m.q == 2: m.caja(-x, y0, z0, x, y1, z0 + H, 'plastN', r=0); z = -.16 if prende == 'v' else .16; m.caja(-.115, y0 - .012, z - .115, .115, y0, z + .115, 'estado', r=0, sin='+y'); return
    with m.en(0, 0, 0, rx=pi / 2): m.placa(rr(2 * x, H, .045, m.n(6)), -y1, -y0, 'plastN', r=.010 if m.fino else 0, n=3)
    for q, z in (('v', -.17), ('r', .17)):
        on = q == prende; zo = 'estado' if on else ('lenteV' if q == 'v' else 'lenteR'); k = 30 if m.fino else 10
        with m.en(0, y0 + .002, z, rx=pi / 2):
            m.torno([(.122, 0), (.122, .010), (.108, .012)] if m.fino else [(.12, 0), (.12, .012), (.108, .012)], 'plastN', k); m.torno([(.108, .010), (.090, .018), (.055, .024), (0, .027)] if m.fino else [(.108, .012), (0, .022)], zo, k, ang=60)
            if m.fino: [m.torno([(.0985 - i * .018, .0165 + i * .0022), (.0965 - i * .018, .0185 + i * .0022), (.0945 - i * .018, .0172 + i * .0022)], zo, k, ang=60) for i in range(4)]   # el dibujo del vidrio
        n = 16 if m.fino else 7; A = np.linspace(-.35, pi + .35, n); L = [.155 - .085 * abs(sen(a - pi / 2)) ** 1.5 if m.fino else .13 for a in A]   # visera
        v = [(.119 * cos(a), y0 - .004, z + .119 * sen(a)) for a in A] + [(.124 * cos(a), y0 - q_, z + .124 * sen(a)) for a, q_ in zip(A, L)]; F = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]; m.malla(v, F, 'plastN', ang=60); m.malla(v, [f[::-1] for f in F], 'chapaO', ang=60)
for q_, id_ in (('v', 'sem-verde'), ('r', 'sem-roja')): modelo(id_, apoyo='nada', alcance=.15, **E)(lambda m, q=q_: cabezal(m, q))
@modelo('sem-poste', alcance=.20, **E)
def sem_poste(m):   # 2,20 m (se estira): caño con su base
    m.cil(0, 0, .012, 2.20, .044, 'chapaG', 20, 0); m.placa(rr(.22, .22, .02, m.n(3)), 0, .012, 'galva', r=.002 if m.fino else 0); m.fino and [m.cil(a * .085, b * .085, .012, .024, .010, 'aro', 6, 0) for a in (-1, 1) for b in (-1, 1)]
