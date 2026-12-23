# Escritorios, islas de trabajo y cajoneras.
from taller import *
from catalogo import mueble
ESC = dict(tapa='mel-roble', canto='=tapa', pata='metal-negro', plastico='plastico-negro')

# ---------- lo que comparten ----------
def tapa(m, w, d, z, cx=0, cy=0, e=.025, r=.008, zona='tapa', canto='canto'): m.placa(rr(w, d, r, 3 if m.fino else 1, cx, cy) if m.medio else rr(w, d, 0, 1, cx, cy), z - e, z, zona, r=.0016, canto=canto)
def pasacables(m, x, y, z, R=.034):   # aro con su tapita partida
    if not m.medio: return
    with m.en(x, y, z): m.torno([(R + .005, 0), (R + .0045, .0018), (R + .002, .0026), (R - .002, .0022), (R - .0035, .0008)], 'plastico', 28); m.torno([(R - .003, .0009), (0, .0009)], 'plastico', 20)
    if m.fino: m.caja(x - .011, y - R * .1, z + .0009, x + .011, y + R * .86, z + .0022, 'goma', r=.0007)
def nivelador(m, x, y): m.cil(x, y, 0, .012, .014, 'plastico', 12, .002)
def portico(m, x, d, h, t=.045, e=.022, sale=.0, zona='pata'):   # pata en arco de caño rectangular; sale: cuánto se abre abajo
    y0 = d / 2 - .045; P = camino([(x, -y0 - sale, .010), (x, -y0, h - e / 2 - .002), (x, y0, h - e / 2 - .002), (x, y0 + sale, .010)], .028, 4 if m.fino else 1) if m.medio else camino([(x, -y0 - sale, .010), (x, -y0, h - e / 2), (x, y0, h - e / 2), (x, y0 + sale, .010)])
    m.cano(P, t, e, zona, .004, arriba=(0, 1, 0))
    for s in (-1, 1): nivelador(m, x, s * (y0 + sale))
def larguero(m, x0, x1, y, z, h=.045, e=.022, zona='pata'): m.caja(x0, y - e / 2, z - h, x1, y + e / 2, z, zona, r=.003, sin='-x +x')
def bandeja(m, x0, x1, y, z, w=.13, h=.075):   # canasto de chapa para los cables, abierto arriba, con su zapatilla
    if not m.medio: return
    t = .0016; m.caja(x0, y - w / 2, z - h, x1, y + w / 2, z - h + t, 'pata', r=0); m.caja(x0, y - w / 2, z - h, x1, y - w / 2 + t, z - .012, 'pata', r=0); m.caja(x0, y + w / 2 - t, z - h, x1, y + w / 2, z, 'pata', r=0)
    if m.fino:
        c = (x0 + x1) / 2; m.caja(c - .17, y - .028, z - h + t, c + .17, y + .028, z - h + .042, 'plastico', r=.004)
        for k in range(4): m.cil(c - .12 + k * .08, y, z - h + .040, z - h + .0428, .019, 'goma', 14, 0)
def cable(m, P, r=.0033, zona='goma', n=14): m.tubo(curva(P, n if m.fino else 6), r, zona, 6) if m.medio else None
def ruedita(m, x, y, h=.05, giro=.6):   # ruedita chica de cajonera
    with m.en(x, y, 0, rz=giro):
        m.caja(-.017, -.017, h - .004, .017, .017, h, 'cromo', r=.0008); m.caja(-.011, -.004, h * .42, .011, .022, h - .004, 'plastico', r=.003)
        with m.en(y=.012, z=h * .42, x=-.009, ry=pi / 2): m.cil(0, 0, 0, .018, h * .42, 'goma', 14, .003)

# ---------- rectos ----------
@mueble('escritorio', 'Escritorio recto', 'Escritorios', ESC, 'mesa trabajo oficina puesto', dict(x=[-.42, .42], y=[.1, .6], z=[-.2, .2]), mesa=1, contra=1, u=dict(tapa=.74))
def escritorio(m, w=1.4, d=.7, h=.74):
    tapa(m, w, d, h); [portico(m, s * (w / 2 - .075), d - .03, h - .025) for s in (-1, 1)]
    for y in (-.2, .235): larguero(m, -w / 2 + .085, w / 2 - .085, y, h - .026)
    bandeja(m, -.42, .42, .15, h - .03); pasacables(m, w / 2 - .16, d / 2 - .075, h)
    if m.medio:   # faldón de chapa perforada: tapa las piernas de frente y no pesa a la vista
        m.caja(-w / 2 + .13, .262, h - .36, w / 2 - .13, .265, h - .03, 'pata', r=0)
    cable(m, [(w / 2 - .16, d / 2 - .075, h - .025), (w / 2 - .17, d / 2 - .09, h - .06), (.36, .17, h - .075), (.12, .15, h - .055)]); cable(m, [(-.12, .15, h - .055), (-.3, .19, h - .08), (-w / 2 + .11, .24, h - .12), (-w / 2 + .1, d / 2 - .065, h - .35), (-w / 2 + .1, d / 2 - .06, .01)])

@mueble('escritorio-altura', 'Escritorio de altura regulable', 'Escritorios', {**ESC, 'pata': 'metal-blanco'}, 'parado eléctrico motor sube baja', dict(x=[-.35, .35], y=[.30, .56], z=[-.05, .05]), mesa=1, contra=1, u=dict(tapa=.74))
def regulable(m, w=1.6, d=.8, h=.74):
    tapa(m, w, d, h, r=.012); xs = w / 2 - .27
    for s in (-1, 1):
        x = s * xs; m.placa(rr(.075, .70, .03, 4 if m.fino else 1) + V(x, 0), .008, .034, 'pata', r=.006, n=2)
        for q in (-1, 1): nivelador(m, x, q * .31)
        for a, b, z0, z1 in ((.095, .065, .034, .30), (.088, .058, .28, .56), (.081, .051, .54, h - .062)): m.placa(rr(a, b, .008, 2 if m.fino else 1) + V(x, 0), z0, z1, 'pata', r=.001)
        m.placa(rr(.10, .56, .006, 1) + V(x, 0), h - .062, h - .0255, 'pata', r=.002); m.placa(rr(.13, .085, .006, 1) + V(x, 0), h - .15, h - .062, 'plastico', r=.004)
    for y in (-.035, .035): m.caja(-xs + .04, y - .015, h - .055, xs - .04, y + .015, h - .028, 'pata', r=.002)
    bandeja(m, -.45, .45, .26, h - .03, .12); pasacables(m, w / 2 - .15, d / 2 - .08, h); pasacables(m, -w / 2 + .15, d / 2 - .08, h)
    if m.medio:   # el mando, abajo del borde de adelante
        with m.en(w / 2 - .30, -d / 2 + .012, h - .0255): m.placa(rr(.125, .045, .006, 2, 0, .02), -.018, 0, 'plastico', r=.003); m.caja(-.05, -.0030, -.0135, -.022, -.002, -.0045, 'led', r=0) if m.fino else 0; [m.cil(-.008 + k * .017, .004, -.0195, -.017, .0055, 'pata', 10, .0006) for k in range(4)] if m.fino else 0
    cable(m, [(xs, .05, h - .1), (.6 * xs, .2, h - .1), (.2, .26, h - .07)]); cable(m, [(-xs, .05, h - .1), (-.6 * xs, .2, h - .1), (-.2, .26, h - .07)]); cable(m, [(-.35, .27, h - .08), (-.5, .33, h - .2), (-.52, .36, .3), (-.5, .37, .008)])

@mueble('escritorio-l', 'Escritorio en L', 'Escritorios', {**ESC, 'cuerpo': 'mel-blanca', 'frente': 'mel-blanca', 'manija': 'metal-negro', 'cromo': 'cromo'}, 'esquinero rincón gerencia', dict(x=[-.1, .55], y=[.1, .5], z=[-.5, .05]), mesa=1, contra=1, u=dict(tapa=.74))
def en_l(m, w=1.7, d=1.6, h=.74, a=.75, b=.6):   # el frente de trabajo mira a -y; el ala corta va a la izquierda y avanza
    P = redondear([(-w / 2, -d / 2), (-w / 2 + b, -d / 2), (-w / 2 + b, d / 2 - a), (w / 2, d / 2 - a), (w / 2, d / 2), (-w / 2, d / 2)], [.008, .008, .22, .008, .008, .008], 8 if m.fino else 4 if m.medio else 1); m.placa(P, h - .025, h, 'tapa', r=.0016, canto='canto')
    with m.en(0, d / 2 - a / 2, 0): portico(m, w / 2 - .075, a - .03, h - .025)
    x0 = -w / 2 + .03; m.caja(x0, -d / 2 + .02, .01, x0 + b - .06, -d / 2 + .5, h - .0255, 'cuerpo', r=.001)   # cajonera fija que sostiene el ala
    al = (h - .0255 - .012) / 4
    for k, n in ((0, 2), (2, 1), (3, 1)):
        z = .012 + k * al; fx = x0 + b - .06; m.caja(fx, -d / 2 + .023, z + .0015, fx + .018, -d / 2 + .497, z + n * al - .0015, 'frente', r=.0012, veta='y'); m.caja(fx + .017, -d / 2 + .12, z + n * al - .020, fx + .030, -d / 2 + .40, z + n * al - .0125, 'manija', r=.0015, veta='y') if m.medio else 0
    if m.fino: m.cilen((x0 + b - .043, -d / 2 + .45, h - .055), (x0 + b - .039, -d / 2 + .45, h - .055), .007, 'cromo', 12)
    m.cano([(-w / 2 + .055, d / 2 - .055, .010), (-w / 2 + .055, d / 2 - .055, h - .026)], .045, .045, 'pata', .004); nivelador(m, -w / 2 + .055, d / 2 - .055)
    larguero(m, -w / 2 + .08, w / 2 - .085, d / 2 - .10, h - .026); larguero(m, -w / 2 + .08, w / 2 - .085, d / 2 - a + .14, h - .026); m.caja(-w / 2 + .13, d / 2 - .082, h - .38, w / 2 - .13, d / 2 - .079, h - .03, 'pata', r=0)
    bandeja(m, -.25, .55, d / 2 - .19, h - .03); pasacables(m, -w / 2 + .12, d / 2 - .12, h); pasacables(m, w / 2 - .16, d / 2 - .075, h)

# ---------- islas de trabajo ----------
def isla(m, n, w=1.4, d=.7, h=.74, sep=.40):   # n puestos por lado, enfrentados; una pata compartida entre dos puestos y el separador tapizado en el medio
    L = n * w; g = .012; D = 2 * d + 2 * g
    for i in range(n):
        x = (i - (n - 1) / 2) * w
        for s in (-1, 1): tapa(m, w - .004, d, h, x, s * (g + d / 2)); pasacables(m, x + s * -.52, s * (g + .075), h)
        if m.medio:   # separador: panel tapizado de puntas redondas, con sus dos grampas
            with m.en(x, 0, h - .06, rx=pi / 2): m.placa(rr(w - .06, sep + .04, .045, 6 if m.fino else 2, 0, (sep + .04) / 2), -.0135, .0135, 'panel', r=.006, n=2)
            for q in (-1, 1): m.caja(x + q * .45 - .022, -.021, h - .075, x + q * .45 + .022, .021, h + .035, 'pata', r=.003)
        else: m.caja(x - w / 2 + .03, -.0135, h - .06, x + w / 2 - .03, .0135, h + sep - .02, 'panel', r=0)
        for s in (-1, 1): larguero(m, x - w / 2 + .03, x + w / 2 - .03, s * .48, h - .026)
        m.caja(x - w / 2 + .03, -.05, h - .075, x + w / 2 - .03, .05, h - .030, 'pata', r=.003, sin='-x +x')
        if m.medio:
            for s in (-1, 1): bandeja(m, x - .5, x + .5, s * .16, h - .03, .15, .085)
    for i in range(n + 1):   # patas en A
        x = -L / 2 + i * w; x += .06 if i == 0 else -.06 if i == n else 0; portico(m, x, D - .08, h - .025, .05, .025, .035)
        if i in (0, n) and m.medio: m.caja(x - .004, -.09, .10, x + .004, .09, h - .05, 'pata', r=.001)   # la bajada de cables, por adentro de la pata de la punta
PAN = {**ESC, 'panel': 'tela-gris', 'pata': 'metal-blanco'}
mueble('isla-2', 'Isla de 2 puestos enfrentados', 'Escritorios', PAN, 'bench puestos separador', dict(x=[-.35, .35], y=[.1, .55]), mesa=1, u=dict(tapa=.74))(lambda m: isla(m, 1))
mueble('isla-4', 'Isla de 4 puestos', 'Escritorios', PAN, 'bench puestos separador', mesa=1, u=dict(tapa=.74))(lambda m: isla(m, 2))
mueble('isla-6', 'Isla de 6 puestos', 'Escritorios', PAN, 'bench puestos separador', mesa=1, u=dict(tapa=.74))(lambda m: isla(m, 3))

# ---------- cajonera con ruedas ----------
@mueble('cajonera', 'Cajonera con ruedas', 'Guardado', dict(cuerpo='mel-blanca', frente='mel-blanca', tela='tela-gris', manija='metal-negro', plastico='plastico-negro', goma='goma', cromo='cromo'), 'cajones escritorio pedestal', dict(x=[-.1, .1], y=[.12, .3], z=[-.12, .12]), bajo=1)
def cajonera(m, w=.42, d=.54, h=.56):
    z0 = .062; t = .018; [ruedita(m, x * (w / 2 - .055), y * (d / 2 - .06), .062, .5 + x + 2 * y) for x in (-1, 1) for y in (-1, 1)]
    m.caja(-w / 2, -d / 2 + .02, z0, w / 2, d / 2, h - .035, 'cuerpo', r=.001, veta='y'); m.almohadon(lambda q: rr(w - 2 * q, d - 2 * q, max(.004, .02 - q), 4 if m.fino else 1), [(.004, h - .0345), (0, h - .030), (0, h - .012), (.003, h - .004), (.010, h), (.03, h + .0025), (.08, h + .004)] if m.medio else [(0, h - .035), (0, h - .008), (.012, h)], 'tela')
    H = h - .035 - z0
    for a, b, k in ((0, .5, 0), (.5, .75, 1), (.75, 1, 2)):
        m.caja(-w / 2 + .0015, -d / 2, z0 + a * H + .0015, w / 2 - .0015, -d / 2 + t, z0 + b * H - .0015, 'frente', r=.0012, veta='x')
        if m.medio: zt = z0 + b * H - .012; P = camino([(-.075, -d / 2 + .002, zt - .022), (-.075, -d / 2 - .020, zt - .022), (.075, -d / 2 - .020, zt - .022), (.075, -d / 2 + .002, zt - .022)], .009, 3 if m.fino else 1); m.tubo(P, .0045, 'manija', 8)
    if m.fino: m.cilen((w / 2 - .05, -d / 2 + .001, h - .058), (w / 2 - .05, -d / 2 - .0025, h - .058), .0085, 'cromo', 14); m.caja(w / 2 - .0508, -d / 2 - .0030, h - .062, w / 2 - .0492, -d / 2 - .0024, h - .054, 'goma', r=0)

@mueble('escritorio-gerencia', 'Escritorio de gerencia', 'Escritorios', dict(tapa='nogal', canto='=tapa', cuerpo='nogal', metal='metal-negro', pata='metal-negro', cuero='cuero-negro', plastico='plastico-negro', goma='goma'), 'dirección jefe ejecutivo', dict(x=[-.30, .30], y=[.12, .6], z=[-.12, .12]), mesa=1, u=dict(tapa=.74))
def gerencia(m, w=2.0, d=.9, h=.74):   # tapa gruesa que vuela, dos costados macizos separados por una sombra de metal, y el frente cerrado hacia la visita
    m.placa(rr(w, d, .012, 4 if m.fino else 1), h - .038, h, 'tapa', r=.002, canto='canto')
    for s in (-1, 1):
        x = s * (w / 2 - .16); m.caja(x - .022, -d / 2 + .07, .012, x + .022, d / 2 - .05, h - .052, 'cuerpo', r=.002, veta='z'); m.caja(x - .014, -d / 2 + .09, h - .052, x + .014, d / 2 - .07, h - .038, 'metal', r=0); m.caja(x - .018, -d / 2 + .08, 0, x + .018, d / 2 - .06, .012, 'goma', r=0)
    m.caja(-w / 2 + .182, d / 2 - .20, .14, w / 2 - .182, d / 2 - .182, h - .06, 'cuerpo', r=.0015, veta='x'); m.caja(-w / 2 + .182, d / 2 - .196, h - .06, w / 2 - .182, d / 2 - .186, h - .038, 'metal', r=0); bandeja(m, -.45, .45, .16, h - .042)
    if m.medio: m.placa(rr(.78, .42, .012, 4 if m.fino else 1, 0, -d / 2 + .26), h, h + .0035, 'cuero', r=.0015); m.caja(w / 2 - .33, d / 2 - .13, h, w / 2 - .17, d / 2 - .08, h + .0022, 'metal', r=.001)
