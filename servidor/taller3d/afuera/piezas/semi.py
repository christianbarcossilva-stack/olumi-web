# Semirremolque portacontenedor de tres ejes, con sus trabas (twistlocks), patas de apoyo, elásticos y defensas. Va de x = -6,2 a 6,15; el contenedor se apoya en z = 1,38.
from banco import *
from acabados import modelo
EJES, ALTO, PATAS = (-5.1, -3.8, -2.5), 1.38, 2.35

@modelo('semi')
def semi(m):
    q = m.q
    with m.espejo(1):
        # larguero doble T: fino en el cuello, alto en el resto
        E = [(1, .34), (1, .34), (1, 1), (1, 1)]; m.perfil_i([(6.06, .47, 1.29), (3.35, .47, 1.29), (2.75, .47, 1.145), (-6.10, .47, 1.145)], .43, .15, 'chasis', escala=E, ang=50) if m.medio else m.barrido([(6.06, .47, 1.29), (3.35, .47, 1.29), (2.75, .47, 1.145), (-6.10, .47, 1.145)], rr(.15, .43, 0), 'chasis', escala=E)
        for x in EJES:
            m.rueda(x, 1.07, an=.285, tipo='arrastre', doble=.335)
            if m.medio: guardas(m, x)
        if m.medio:
            for x in EJES:   # elástico, brida y pulmón de freno
                m.barrido([(x + .56, .47, .74), (x + .28, .47, .655), (x, .47, .63), (x - .28, .47, .655), (x - .56, .47, .74)], rr(.08, .07, 0), 'fierro'); m.caja(x - .07, .41, .46, x + .07, .53, .69, 'chasis', r=0)
                if m.fino: m.cilen((x - .20, .34, .60), (x - .20, .34, .80), .085, 'chasis', 10, .015)
            for x in (-5.75, -4.45, -3.15, -1.85): m.caja(x - .05, .42, .68, x + .05, .52, .94, 'chasis', r=0)
            # defensa del costado: dos caños chatos con cinta reflectiva y sus parantes
            for z in (.60, .88): m.caja(-1.62, 1.185, z - .05, 1.86, 1.215, z + .05, 'alu', r=.006, sin='-y')
            for x in (-1.45, .12, 1.70): m.caja(x - .03, 1.13, .50, x + .03, 1.185, 1.24, 'galva', r=0); m.caja(x - .03, .50, 1.19, x + .03, 1.185, 1.24, 'galva', r=0)
            if m.fino:
                for i in range(8): m.caja(-1.58 + i * .43, 1.2155, .855, -1.28 + i * .43, 1.2165, .905, 'cintaR' if i % 2 else 'cintaB', r=0, sin='-y +x -x +z -z')
            # barrero, luces de costado
            m.caja(-5.84, .66, .28, -5.82, 1.235, .98, 'negro', r=0)
            for x in (5.55, 2.35, -.62, -4.45): m.caja(x - .05, 1.195, 1.262, x + .05, 1.222, 1.298, 'giro', r=0); m.caja(x - .03, .52, 1.27, x + .03, 1.196, 1.30, 'chasis', r=0)
        # patas de apoyo: abajo si está suelto, recogidas si va enganchado (las elige el motor)
        m.caja(PATAS - .065, .72, .50, PATAS + .065, .85, 1.22, 'chasis', r=0)
        for z, c in ((.10, 'pataB'), (.34, 'pataA')): m.caja(PATAS - .048, .737, z, PATAS + .048, .833, .52, c, r=0); m.caja(PATAS - .16, .66, z - .02, PATAS + .16, .91, z + .012, c, r=0)
        if m.medio: m.cano([(PATAS + .05, .785, .74), (PATAS + .62, .52, 1.10)], .05, .05, 'chasis', 0); m.caja(PATAS - .10, .69, .84, PATAS + .10, .88, 1.04, 'chasis', r=.02)
        # traba en cada esquina y en el medio
        for x in (5.99, -5.99): m.caja(x - .085, 1.03, 1.30, x + .085, 1.225, 1.376, 'chasis', r=0)
        if m.fino:
            for x in (5.99, -5.99): m.torno([(.034, 1.374), (.034, 1.40), (.045, 1.41), (.018, 1.46), (0, 1.465)], 'acero', 8, cx=x, cy=1.13)
        # atrás: grupo de luces a cada lado
        m.caja(-6.17, .66, .78, -6.10, 1.20, .97, 'negro', r=.01 if m.fino else 0)
        for a, b, z in ((.94, 1.18, 'stop'), (.81, .925, 'giro'), (.68, .795, 'blanco')) if m.medio else ((.68, 1.18, 'stop'),): m.caja(-6.182, a, .80, -6.168, b, .95, z, r=0, sin='+x +y -y +z -z' if m.q == 2 else '+x')
        if m.medio: m.caja(-6.12, .44, .52, -6.06, .52, .95, 'chasis', r=0)
    # travesaños: los de las puntas y el medio son los que llevan las trabas
    for x in (5.99, -5.99, .16, -.16): m.caja(x - .075, -1.19, 1.24, x + .075, 1.19, 1.355, 'chasis', r=0)
    if m.medio:
        for x in (4.4, 3.0, 1.55, -1.5, -3.15, -4.45): m.caja(x - .05, -.46, 1.10 if x < 2.8 else 1.24, x + .05, .46, 1.30, 'chasis', r=0)
        for x in EJES: m.cilen((x, -.95, .52), (x, .95, .52), .072, 'chasis', 10, 0)
        m.caja(4.15, -.55, 1.195, 6.06, .55, 1.215, 'chasis', r=0)
        m.cilen((PATAS, -.72, .94), (PATAS, .72, .94), .02, 'galva', 6, 0); m.tubo([(PATAS, .86, .94), (PATAS, .95, .94), (PATAS + .02, .95, .74), (PATAS + .02, 1.05, .74)], .012, 'galva', 5)
        # cajón de herramientas, tanque de aire y auxilio
        m.caja(.42, -1.12, .56, 1.42, -.58, 1.04, 'negro', r=.02); m.cilen((-1.30, .60, .92), (-.45, .60, .92), .125, 'chasis', 12, .03)
        for x, z in ((6.07, 'rojo'), (6.07, 'amarillo')): y = -.22 if z == 'rojo' else .02; m.cilen((x, y, 1.33), (x + .06, y, 1.33), .035, z, 8, 0)
    # paragolpes de atrás con franjas rojas y blancas, y la patente en blanco
    m.caja(-6.19, -1.20, .46, -6.10, 1.20, .58, 'galva', r=.008 if m.fino else 0)
    if m.medio:
        for i in range(8): y = -1.17 + i * .2925; m.caja(-6.1935, y, .467, -6.191, y + .2925, .573, 'cintaR' if i % 2 else 'cintaB', r=0, sin='+x +y -y +z -z')
        m.caja(-6.135, -.20, .80, -6.12, .20, .93, 'patente', r=0); m.caja(-6.12, -.46, .84, -6.08, .46, .90, 'chasis', r=0)
    if m.fino:
        with m.en(-.95, -.10, .66, rx=pi / 2): m.torno([(.29, -.12), (.42, -.14), (.50, -.10), (.52, 0), (.50, .10), (.42, .14), (.29, .12)], 'goma', 18); m.torno([(0, -.02), (.27, -.02), (.29, -.12)][::-1], 'llanta', 14)
def guardas(m, x):
    from .camion import guardabarros
    guardabarros(m, x, .52, .59, .64, 1.235, 22, 158, 'negro', labio=.03)

# Caja de furgón (con su equipo de frío): paneles lisos con sus juntas, perfiles de aluminio, puertas con barras de cierre y luces de gálibo. Apoyada en z = 0; las puertas, en +x como en un contenedor
@modelo('furgon')
def furgon(m):
    X, Y, H = 6.15, 1.27, 2.75; f = m.fino; r = .012 if f else 0; c = 'carga'
    if m.q == 2: m.caja(-X, -Y, 0, X, Y, H, c, r=0, sin='-z'); m.caja(-X - .3, -.95, .95, -X, .95, 2.5, 'equipo', r=0, sin='+x'); return
    y = Y - .012; p = X - .07; q = lambda *P: m.pon(np.array(P, float), np.tile(uni(np.cross(np.subtract(P[1], P[0]), np.subtract(P[2], P[0]))), (4, 1)), np.zeros((4, 2)), [(0, 1, 2, 3)], 'carga1')
    q((-p, -y, .16), (p, -y, .16), (p, -y, H - .1), (-p, -y, H - .1)); q((p, y, .16), (-p, y, .16), (-p, y, H - .1), (p, y, H - .1)); q((-p, -Y + .05, H - .01), (p, -Y + .05, H - .01), (p, Y - .05, H - .01), (-p, Y - .05, H - .01)); q((-X + .01, Y - .07, .1), (-X + .01, -Y + .07, .1), (-X + .01, -Y + .07, H - .05), (-X + .01, Y - .07, H - .05)); m.caja(-X + .02, -Y + .02, .06, X - .02, Y - .02, .10, 'negro', r=0)
    with m.espejo(1):
        m.caja(-X + .06, Y - .06, 0, X - .06, Y + .004, .16, 'alu', r=r); m.caja(-X + .06, Y - .05, H - .10, X - .06, Y + .002, H, 'alu', r=r)
        for x in (-1, 1): m.caja(x * X, Y + .002, 0, x * (X - .07), Y - .07, H, 'alu' if x < 0 else 'galva', r=.02 if f else 0, n=2)
        for i in range(1, 10): x = -X + i * 1.23; m.caja(x - .035, Y - .013, .16, x + .035, Y - .006, H - .10, 'carga1', r=0, sin='-y +z -z')
        for x in (-5.0, -2.5, 0, 2.5, 5.0): m.caja(x - .05, Y + .003, .06, x + .05, Y + .02, .10, 'giro', r=0)
        if f:
            for i in range(14): x = -5.6 + i * .86; m.caja(x - .15, Y + .0045, .02, x + .15, Y + .0055, .05, 'cintaR' if i % 2 else 'cintaB', r=0, sin='-y +x -x +z -z')
    # puertas
    x = X + .002; m.caja(X - .03, -Y + .07, .02, X, Y - .07, .14, 'galva', r=0); m.caja(X - .03, -Y + .07, H - .13, X, Y - .07, H - .01, 'galva', r=0)
    for s in (-1, 1):
        m.caja(X - .04, s * .006, .15, x, s * (Y - .075), H - .14, c, r=.008 if f else 0)
        for y in (s * .30, s * .86):
            m.cilen((x + .026, y, .06), (x + .026, y, H - .05), .014, 'galva', 6 if f else 4, 0)
            if f: [m.caja(x, y - .04, z - .03, x + .045, y + .04, z + .03, 'galva', r=0) for z in (.09, H - .09, .75, 1.9)]
        if f: m.caja(x + .02, s * .30, 1.0, x + .036, s * .74, 1.028, 'galva', r=0); [m.caja(X - .01, s * (Y - .16), z - .04, x + .012, s * (Y - .03), z + .04, 'galva', r=0) for z in (.35, 1.0, 1.75, 2.4)]
        for y, z in ((.55, 'stop'), (.95, 'giro')): m.caja(x, s * y - .07, H - .085, x + .014, s * y + .07, H - .05, z, r=0)
    if f: m.caja(x - .001, -.004, .15, x + .001, .004, H - .14, 'junta', r=0)
    # equipo de frío, al frente
    m.caja(-X - .30, -.98, 1.05, -X, .98, 2.52, 'equipo', r=.06 if f else 0, n=3 if f else 1); m.caja(-X - .306, -.80, 1.55, -X - .29, .80, 2.35, 'negro', r=.01 if f else 0)
    if f: [m.caja(-X - .314, -.78, 1.60 + i * .075, -X - .30, .78, 1.63 + i * .075, 'equipo', r=0) for i in range(10)]; m.caja(-X - .306, -.55, 1.14, -X - .295, .55, 1.44, 'blanco', r=.005)
