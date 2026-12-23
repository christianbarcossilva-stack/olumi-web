#!/usr/bin/env python3
"""Arma los planos inventados y lo que el lector tiene que encontrar en cada uno.
    python3 generar.py [carpeta] [nombre…]      (hace falta: pip install ezdxf shapely pillow numpy; y pdftoppm para las imágenes)
Los archivos quedan guardados en archivos/, así la prueba corre sin Python. Cada uno imita una forma distinta de dibujar: ver PLANOS."""
import json, math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from PIL import Image, ImageFilter
from shapely.geometry import box, Polygon
from dibujo import dibujar, gira
from escribir import Pdf, dxf, imagen, num
import plantas as PL

AQUI = Path(__file__).parent; K = 72 / 25.4; N, G, GG = (0, 0, 0), (0.45, 0.45, 0.45), (0.75, 0.75, 0.75)
def cotas(xs, ys, d=0.9, w=None, total=True):   # cadenas de cotas abajo y a la izquierda, con la total
    T = [('D', (a, ys[0]), (b, ys[0]), -d, 'cota') for a, b in zip(xs, xs[1:])] + [('D', (xs[0], a), (xs[0], b), d, 'cota') for a, b in zip(ys, ys[1:])]
    return T + ([('D', (xs[0], ys[0]), (xs[-1], ys[0]), -d - 0.5, 'cota'), ('D', (xs[0], ys[0]), (xs[0], ys[-1]), d + 0.5, 'cota')] if total else [])
def ejes(xs, ys, o=2.2):
    T = []; X, Y = xs[-1], ys[-1]
    for i, x in enumerate(xs): T += [('L', (x, -o), (x, Y + 0.8), 'eje'), ('C', (x, -o - 0.25), 0.25, 'globo'), ('T', str(i + 1), (x, -o - 0.25), 0.2, 0, 'globo', 'c')]
    for i, y in enumerate(ys): T += [('L', (-o, y), (X + 0.8, y), 'eje'), ('C', (-o - 0.25, y), 0.25, 'globo'), ('T', 'ABCDEFGH'[i], (-o - 0.25, y), 0.2, 0, 'globo', 'c')]
    return T
def hoja(W, H, titulo, esc, extra='', leyenda=False, doble=True):
    """El papel, en milímetros: marco doble, rótulo con sus renglones, norte, escala gráfica y leyenda."""
    r = lambda x0, y0, x1, y1, c='marco': ('P', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], True, c); t = lambda s, x, y, h=2.5, a='i': ('T', s, (x, y), h, 0, 'rotulo', a); x = W - 95; T = [r(5, 5, W - 5, H - 5)] + ([r(10, 10, W - 10, H - 10)] if doble else [])
    T += [r(x, 10, W - 10, 60)] + [('L', (x, 10 + k), (W - 10, 10 + k), 'marco') for k in (8, 16, 24, 36)] + [('L', (x + 42, 10), (x + 42, 34), 'marco')]
    T += [t('Obra: OFICINAS DE PRUEBA', x + 3, 52), t('Plano inventado, no es un lugar real', x + 3, 47, 1.8), t(titulo, x + 3, 38, 4), t('Escala', x + 3, 28), *([t(esc, x + 45, 28, 3)] if esc else []), t('Fecha', x + 3, 20), t('12/2026', x + 45, 20), t('Dibujó', x + 3, 12), t('Lámina A-01', x + 45, 12)]
    if extra: T.append(t(extra, x + 3, 32, 1.8))
    if leyenda:
        y = 118; T += [r(x, 70, W - 10, 125, 'leyenda'), t('REFERENCIAS', x + 3, y)]
        for i, s in enumerate(('Muro de ladrillo', 'Tabique de yeso', 'Cámara', 'Punto de acceso Wi-Fi', 'Toma de datos')): yy = y - 8 - i * 8; T += [r(x + 3, yy - 1.5, x + 13, yy + 2.5, 'leyenda'), t(s, x + 17, yy - 0.8, 2)]
    return T
NORTE = lambda x, y, s=1: [('C', (x, y), 0.5 * s, 'simbolo'), ('L', (x, y - 0.6 * s), (x, y + 0.6 * s), 'simbolo'), ('L', (x, y + 0.6 * s), (x - 0.15 * s, y + 0.2 * s), 'simbolo'), ('L', (x, y + 0.6 * s), (x + 0.15 * s, y + 0.2 * s), 'simbolo'), ('T', 'N', (x, y + 0.8 * s), 0.25 * s, 0, 'simbolo', 'c')]
M2 = lambda pre='', suf=' m²', sep=',': lambda v: pre + num(v, 2, sep) + suf
ESP = dict(muro=('MUROS', 7, 50), vidrio=('MAMPARAS', 4, 25), puerta=('PUERTAS', 1, 18), umbral=('PUERTAS', 1, 18), ventana=('VENTANAS', 4, 18), texto=('TEXTOS', 3, 18), etiqueta=('TEXTOS', 3, 18), etiqueta_eq=('DATOS', 6, 18), cota=('COTAS', 8, 13), revoque=('MUROS', 7, 18), rayado=('RAYADO', 8, 9), eje=('EJES', 9, 9, 'CENTER'), globo=('EJES', 9, 9), mueble=('MUEBLES', 9, 13), sanitario=('SANITARIOS', 9, 13), piso=('PISOS', 252, 5), equipo=('DATOS', 6, 18), columna=('ESTRUCTURA', 2, 35), escalera=('ESCALERA', 9, 13), simbolo=('SIMBOLOS', 7, 13), marco=('ROTULO', 7, 25), rotulo=('ROTULO', 7, 18), leyenda=('ROTULO', 7, 18), proy=('PROYECCION', 9, 9, 'DASHED'))

def esperado(ps, T, mpu, tipo='vector', **o): return dict(tipo=tipo, mpu=mpu, T=T, plantas=[dict(nombre=p.nombre, **p.esperado()) for p in ps], **o)
def enPdf(ox, oy, esc): k = 1000 / esc * K; return [k, 0, 0, k, ox * K, oy * K], esc / 1000 / K

def p01(f):   # doble línea con rayado, cotas del CAD, ejes, en metros
    p = PL.estudio(); T = dibujar(p, muro='rayado', hoja='rect', vent=[-0.2, 0.2], etiquetas=True)
    T += cotas([0, 4.5, 8, 11.5, 14], [0, 4, 5.4, 9]) + ejes([0, 4.5, 8, 11.5, 14], [0, 4, 5.4, 9], 2.6) + NORTE(16.5, 7.5)
    dxf(T, f, ESP, 1, 6, 'R2010', 'rect'); return esperado([p], [1, 0, 0, 1, 0, 0], 1)
def p02(f):   # una sola línea por pared, en centímetros, puertas en bloque y nombres en MTEXT
    p = PL.consultorio(); T = dibujar(p, muro='simple', bloques=True, vent=[-0.35, 0.35], nombres=str.upper)
    dxf(T, f, {**ESP, 'muro': ('PARED', 7, 50), 'puerta': ('CARPINTERIA', 1, 18), 'ventana': ('CARPINTERIA', 1, 18), '_bloques': {'PUERTA': 'P-080'}}, 100, 5, 'R2007', mtext=True); E = esperado([p], [100, 0, 0, 100, 0, 0], 0.01, sin_espesor=True); return E
def p03(f):   # capas americanas, milímetros, bloques dentro de bloques, atributos, una capa congelada con lo que se demolió
    p = PL.coworking(); T = dibujar(p, muro='doble', bloques=True, vent=[0], nombres=lambda s: s); C = {k: (n, 7, 18) for k, n in dict(muro='A-WALL', vidrio='A-GLAZ', puerta='A-DOOR', umbral='A-DOOR', ventana='A-GLAZ', texto='A-ANNO-TEXT', etiqueta='A-ANNO-TEXT', etiqueta_eq='E-COMM', cota='A-ANNO-DIMS', rayado='A-WALL-PATT', mueble='A-FURN', sanitario='P-FIXT', equipo='E-COMM', columna='S-COLS', demo='A-WALL-DEMO', simbolo='A-ANNO-SYMB').items()}
    T += [('L', (x, 0.2), (x, 7.5), 'demo') for x in (6.0, 6.15, 9.5, 9.65)] + cotas([0, 12, 18], [0, 5.2, 12], 1.0)
    dxf(T, f, {**C, '_bloques': {'PUERTA': 'M_Single-Flush', 'ESCRITORIO': 'Desk-1400', 'SILLA': 'Chair-Task', 'MESA_REUNION': 'Table-Conference', 'CAMARA': 'CCTV-DOME', 'AP': 'WAP', 'RACK': 'RACK-42U', 'TOMA': 'DATA-OUTLET', 'INODORO': 'WC-01', 'LAVATORIO': 'LAV-01', 'ESTANTERIA': 'Shelving', 'MESADA': 'Counter-Sink', 'HELADERA': 'Fridge'}}, 1000, 4, 'R2013', apagadas=(('A-WALL-DEMO', 'freeze'),), anida=1); return esperado([p], [1000, 0, 0, 1000, 0, 0], 0.001)
def p04(f):   # inclinado y curvo, capas sin sentido, sin unidades, en centímetros y con cotas explotadas
    p = PL.esquina(); T = dibujar(p, muro='doble', hoja='linea', vent=[-0.3, 0, 0.3], alto=0.16); D = [('D', p.muros[i]['a'], p.muros[i]['b'], -0.8, 'cota') for i in range(5)]; C = {k: (n, c, 13) for k, (n, c) in dict(muro=('GRUESA', 7), vidrio=('1', 4), puerta=('2', 2), ventana=('2', 2), texto=('3', 3), cota=('FINA', 1), mueble=('0', 8), sanitario=('0', 8), columna=('GRUESA', 7), simbolo=('0', 7)).items()}
    dxf(T + D + NORTE(14.6, 1.2), f, C, 100, 0, 'R2000', cotas='explotadas', fmt=lambda v: num(v)); return esperado([p], [100, 0, 0, 100, 0, 0], 0.01)
def p05(f):   # dos plantas y un corte en el mismo dibujo, con el papel dibujado alrededor
    a, b = PL.planta(), PL.planta(True).mover(17, 0); T = dibujar(a, muro='doble', vent=[-0.2, 0.2], m2=M2('A: ', ' m2'), umbral=1) + dibujar(b, muro='doble', vent=[-0.2, 0.2], m2=M2('A: ', ' m2'), umbral=1)
    T += [('T', 'PLANTA BAJA', (6, -1.2), 0.35, 0, 'texto', 'c'), ('T', 'Esc. 1:50', (6, -1.75), 0.18, 0, 'texto', 'c'), ('T', 'PLANTA ALTA', (23, -1.2), 0.35, 0, 'texto', 'c'), ('T', 'CORTE A-A', (6, 14.4 - 3.6), 0.35, 0, 'texto', 'c')]
    r = lambda x0, y0, x1, y1, c='muro': ('P', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], True, c); y = 12.2; T += [r(-0.1, y, 12.1, y + 0.2), r(-0.1, y + 3, 12.1, y + 3.2), r(-0.1, y + 6, 12.1, y + 6.2), r(-0.1, y + 0.2, 0.1, y + 3), r(11.9, y + 0.2, 12.1, y + 3), r(4.9, y + 0.2, 5.1, y + 3), r(-0.1, y + 3.2, 0.1, y + 6), r(11.9, y + 3.2, 12.1, y + 6), r(7.9, y + 3.2, 8.1, y + 6), ('L', (-1.5, y), (14, y), 'simbolo')]
    T += [(k, [(-5 + q[0] / 20, -6 + q[1] / 20) for q in v[0]], *v[1:]) if k == 'P' else (k, *[(-5 + q[0] / 20, -6 + q[1] / 20) for q in v[:2]], v[2]) if k == 'L' else (k, v[0], (-5 + v[1][0] / 20, -6 + v[1][1] / 20), v[2] / 20, *v[3:]) for k, *v in hoja(841, 594, 'PLANTAS Y CORTE', '1:50')]
    dxf(T, f, ESP, 1, 6, 'R2010'); return esperado([a, b], [1, 0, 0, 1, 0, 0], 1)
def p06(f):   # PDF de CAD: líneas partidas, rayas hechas de trazos cortos, rayado, letra SHX en trazos, rótulo y leyenda
    p = PL.clinica(); T = dibujar(p, muro='rayado', hoja='linea', vent=[-0.2, 0.2], paso=0.07) + cotas([0, 3.4, 7, 10.4, 12, 16], [0, 4.2, 5.8, 10.5]) + ejes([0, 10.4, 12, 16], [0, 4.2, 5.8, 10.5], 2.2) + [('L', (4.1, 6.15), (7.9, 6.15), 'proy'), ('L', (12.2, 3.2), (15.8, 3.2), 'proy')]
    S = {'*': (N, 0.13), 'muro': (N, 0.4), 'rayado': (G, 0.09), 'eje': ((0.8, 0.1, 0.1), 0.09, (8, 1.5, 1, 1.5)), 'proy': (N, 0.13, (2, 1.2)), 'cota': ((0.1, 0.3, 0.6), 0.13), 'mueble': (G, 0.13), 'piso': (GG, 0.09), 'marco': (N, 0.35)}
    P = Pdf(); P.hoja(T, (594, 420), 50, (70, 120), S, pedazos=9, guiones=True, arcos='poli', letra='trazo', papel=hoja(594, 420, 'PLANTA BAJA', '1:50', leyenda=True)); P.guarda(f); M, u = enPdf(70, 120, 50); return esperado([p], M, u)
def p07(f):   # PDF de varias hojas, la del plano girada, 1:100, paredes llenas de negro, todo adentro de un formulario con su propia escala
    p = PL.local(); T = dibujar(p, muro='lleno', hoja='rect', vent=[0], m2=M2()) + NORTE(17.2, 9.6); S = {'*': (N, 0.13), 'muro': (N, 0.13), 'columna': (N, 0.13), 'mueble': (G, 0.1)}; P = Pdf()
    P.hoja([], (210, 297), 100, (0, 0), {'*': (N, 0.2)}, papel=[('T', 'MEMORIA DESCRIPTIVA', (105, 200), 7, 0, 'rotulo', 'c'), ('T', 'Oficinas de prueba. Plano inventado.', (105, 185), 3, 0, 'rotulo', 'c')] + [('L', (30, 170 - i * 7), (180, 170 - i * 7), 'marco') for i in range(12)])
    P.hoja(T, (297, 210), 100, (40, 55), S, giro=90, form=True, cm=0.06, papel=hoja(297, 210, 'PLANTA GENERAL', '1:100', doble=False)); P.guarda(f); M, u = enPdf(40, 55, 100); return esperado([p], M, u, hoja=2)
def p08(f):   # escaneo: torcido 1,7°, con ruido, manchas y la fotocopia gastada
    p = PL.chica(); T = dibujar(p, muro='lleno', hoja='linea', vent=[-0.2, 0.2], alto=0.2) + cotas([0, 4, 10], [0, 3.4, 7]); P = Pdf(); P.hoja(T, (297, 210), 50, (50, 40), {'*': (N, 0.18), 'mueble': (N, 0.13)}, papel=[('T', 'ESC 1:50', (240, 15), 4, 0, 'rotulo', 'c')]); P.guarda('/tmp/p08.pdf'); im = imagen('/tmp/p08.pdf', 150).convert('L'); g = 1.7
    W, H = im.size; im = im.rotate(g, Image.BICUBIC, fillcolor=255); a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)), float); q = np.random.default_rng(3); a = a * 0.86 + 20 + q.normal(0, 9, a.shape) + 10 * np.sin(np.arange(a.shape[1]) / 300)[None]; Y, X = q.integers(0, a.shape[0], 700), q.integers(0, a.shape[1], 700); a[Y, X] = 40; a[Y[:300], (X[:300] + 1) % a.shape[1]] = 60; Image.fromarray(np.clip(np.round(a / 17) * 17, 0, 255).astype('uint8')).quantize(16).save(f, optimize=True)
    k = 1000 / 50 * 150 / 25.4; c, s = math.cos(math.radians(g)), math.sin(math.radians(g)); ox, oy = 50 / 25.4 * 150, H - 40 / 25.4 * 150; cx, cy = W / 2, H / 2; M = [k * c, -k * s, -k * s, -k * c, cx + (ox - cx) * c + (oy - cy) * s, cy - (ox - cx) * s + (oy - cy) * c]; return esperado([p], M, 1 / k, 'imagen', torcido=g)
def p09(f):   # grande: 40 y pico de ambientes, milímetros, pisos de cerámica, muebles y equipos sueltos (sin bloques)
    p = PL.grande(); T = dibujar(p, muro='doble', hoja='linea', vent=[-0.16, 0.16], m2=M2('', ' m²', '.')) + cotas([0, 3.6, 7.8, 11.8, 17, 20.4, 24.8, 28.6, 33.2, 38.2, 41.8, 48], [0, 7, 9.4, 13, 16.6, 19, 26], 1.2); dxf(T, f, {**ESP, 'muro': ('ALB-MUROS', 7, 50), 'puerta': ('ALB-CARP', 1, 18), 'ventana': ('ALB-CARP', 1, 18), 'texto': ('ALB-TXT', 3, 18)}, 1000, 4, 'R2018'); return esperado([p], [1000, 0, 0, 1000, 0, 0], 0.001)
def p10(f):   # R12, todo explotado en la capa 0, encuentros sin limpiar, líneas repetidas y corridas, basura y cosas a mano alzada
    p = PL.taller(); q = random.Random(5); mano = lambda x, y, r: ('S', [(x + r * math.cos(i * 0.6) * q.uniform(0.7, 1.2), y + r * math.sin(i * 0.6) * q.uniform(0.7, 1.2)) for i in range(12)], 'mueble'); T = dibujar(p, muro='sucio', hoja='rect', vent=[-0.25, 0.25], umbral=2) + [mano(3, 2, 0.8), mano(10.5, 10, 0.7), mano(22, 3, 1.0)] + [('T', 'ver detalle en obra', (21.2, 5), 0.15, 12, 'etiqueta', 'i')]
    C = {k: ('0', c, 0) for k, c in dict(muro=7, puerta=1, umbral=1, ventana=4, texto=2, etiqueta=2, etiqueta_eq=6, equipo=6, columna=7, mueble=8, cota=3, simbolo=7).items()}; dxf(T + cotas([0, 13, 20], [0, 4, 8, 12]), f, C, 100, 0, 'R12', 'rect', sucio=0.12, cotas='explotadas', fmt=lambda v: num(v * 100, 0), basura=40, splines=False); return esperado([p], [100, 0, 0, 100, 0, 0], 0.01)
def p11(f):   # PDF con capas, sin escala escrita ni cotas y a una escala rara: queda el ancho de las puertas
    p = PL.espejo(PL.vivienda(), 9); T = dibujar(p, muro='doble', vent=[-0.2, 0, 0.2], alto=0.2); P = Pdf(); P.hoja(T, (210, 297), 73, (45, 90), {'*': (N, 0.13), 'muro': (N, 0.3), 'mueble': (G, 0.1)}, capas=True, arcos='bezier'); P.guarda(f); M, u = enPdf(45, 90, 73); return esperado([p], M, u, escala_aprox=True)
def p12(f):   # PDF ajustado a la hoja: dice «S/E», pero trae cotas en centímetros; todo del mismo grosor y en colores
    p = PL.espejo(PL.estudio(0.2, 0.15, 0.15), 14); T = dibujar(p, muro='doble', hoja='linea', vent=[-0.2, 0.2], nombres=str.title) + cotas([0, 2.5, 6, 9.5, 14], [0, 4, 5.4, 9]); E = {'*': ((0.2, 0.2, 0.2), 0.1), 'muro': ((0.75, 0.1, 0.1), 0.1), 'puerta': ((0.1, 0.5, 0.1), 0.1), 'ventana': ((0.1, 0.3, 0.8), 0.1), 'cota': ((0.5, 0.2, 0.6), 0.1), 'mueble': (GG, 0.1)}; P = Pdf(); P.hoja(T, (420, 297), 66.6, (60, 70), E, fmt=lambda v: num(v * 100, 0), papel=hoja(420, 297, 'PLANTA', 'S/E', doble=False)); P.guarda(f); M, u = enPdf(60, 70, 66.6); return esperado([p], M, u)
def p13(f):   # captura de pantalla de un plano a color
    p = PL.espejo(PL.consultorio(0.2, 0.15), 11); T = dibujar(p, muro='doble', vent=[-0.2, 0.2], alto=0.2) + cotas([0, 4.4, 11], [0, 3.6, 7.5]); P = Pdf(); P.hoja(T, (297, 210), 50, (45, 40), {'*': ((0.15, 0.15, 0.15), 0.18), 'muro': (N, 0.5), 'puerta': ((0.8, 0.2, 0.1), 0.18), 'ventana': ((0.1, 0.4, 0.8), 0.18), 'mueble': ((0.6, 0.6, 0.6), 0.13), 'cota': ((0.2, 0.55, 0.3), 0.13)}); P.guarda('/tmp/p13.pdf'); im = imagen('/tmp/p13.pdf', 160); im.quantize(64).save(f, optimize=True); k = 1000 / 50 * 160 / 25.4; return esperado([p], [k, 0, 0, -k, 45 / 25.4 * 160, im.size[1] - 40 / 25.4 * 160], 1 / k, 'imagen')
def p14(f):   # paredes como polilíneas con ancho, y la lámina (espacio papel) con su ventana y sus textos
    p = PL.espejo(PL.chica(), 10); T = dibujar(p, muro='ancho', hoja='linea', vent=[-0.5, 0.5], caras=False)
    def lam(d, u):
        L = d.layout('Layout1'); L.page_setup(size=(420, 297), margins=(5, 5, 5, 5), units='mm'); L.add_viewport(center=(180, 150), size=(300, 220), view_center_point=(5, 3.5), view_height=11); L.add_text('PLANTA DE OFICINAS  ESC 1:50', height=5).set_placement((60, 20)); L.add_lwpolyline([(0, 0), (410, 0), (410, 287), (0, 287)], close=True)
    dxf(T, f, {**ESP, 'muro': ('Muros nuevos', 7, 50), 'texto': ('Nombres', 3, 18)}, 1, 6, 'R2010', laminas=lam); return esperado([p], [1, 0, 0, 1, 0, 0], 1)
def p15(f):   # muros con revoque (cuatro líneas) y los de afuera dobles con cámara (seis), todo en la capa 0, en metros pero el archivo dice pulgadas (la plantilla de fábrica del CAD), con líneas repetidas y partidas
    p = PL.estudio(0.3, 0.15, 0.12); T = dibujar(p, muro='doble', hoja='rect', vent=[-0.2, 0.2], revoque=0.02, camara=(-0.03, 0.02), umbral=1); C = {k: ('0', 7, 0) for k in ESP}
    dxf(T + cotas([0, 4.5, 8, 11.5, 14], [0, 4, 5.4, 9]), f, C, 1, 1, 'R2010', 'rect', sucio=0.15, cotas='explotadas', fmt=lambda v: num(v)); return esperado([p], [1, 0, 0, 1, 0, 0], 1)
def p16(f):   # puertas sin arco (hoja abierta, hoja a 45°, hoja cerrada, el vano pelado), una sola capa, en centímetros pero el archivo dice milímetros
    p = PL.espejo(PL.consultorio(0.2, 0.12), 11); V = ['hoja', 'media', 'cerrada', None]; i = 0
    for m in p.muros:
        for g in m['h']:
            if g['k'] == 'puerta': v = V[i % 4]; i += 1; g.update(v=v) if v else g.update(k='paso')
    T = dibujar(p, muro='doble', vent=[0], alto=0.2, m2=M2()); C = {k: ('DIBUJO', c, 0) for k, c in dict(muro=7, puerta=1, ventana=4, texto=2, mueble=8, sanitario=8, simbolo=7).items()}
    dxf(T, f, C, 100, 4, 'R2007', sucio=0.1); return esperado([p], [100, 0, 0, 100, 0, 0], 0.01)
def p17(f):   # muro doble con las dos hojas rayadas y la cámara vacía, en milímetros pero el archivo dice metros; nombres con el número y los m² en el mismo texto
    p = PL.espejo(PL.vivienda(), 9)
    for m in p.muros[:4]: m['e'] = 0.3
    T = dibujar(p, muro='doble', hoja='linea', vent=[-0.3, 0, 0.3], camara=(-0.03, 0.03), alto=0.16)
    for m in p.muros[:4]:   # el rayado de cada hoja, cortado en los huecos
        L = p.largo(m); t = 0.15
        for a, b in [(g['s'], g['s'] + g['w']) for g in sorted(m['h'], key=lambda g: g['s'])] + [(L - 0.15, L)]: T += [('H', Polygon([p.en(m, t, x), p.en(m, a, x), p.en(m, a, y), p.en(m, t, y)]), 'rayado', 45, 0.05) for x, y in ((-0.15, -0.03), (0.03, 0.15))]; t = b
    dxf(T, f, {**ESP, 'muro': ('ALBAÑILERIA', 7, 50), 'revoque': ('ALBAÑILERIA', 7, 50), 'texto': ('LOCALES', 3, 18)}, 1000, 6, 'R2013'); return esperado([p], [1000, 0, 0, 1000, 0, 0], 0.001)

def p18(f):   # foto con el celular: la hoja sobre una mesa oscura, en perspectiva, con sombra y poca nitidez
    p = PL.espejo(PL.chica(), 10); T = dibujar(p, muro='lleno', hoja='linea', vent=[-0.3, 0.3], alto=0.2) + cotas([0, 6, 10], [0, 3.4, 7]); P = Pdf(); P.hoja(T, (297, 210), 50, (50, 45), {'*': (N, 0.2), 'mueble': (N, 0.15)}); P.guarda('/tmp/p18.pdf'); im = imagen('/tmp/p18.pdf', 200).convert('L'); W, H = im.size; q = np.random.default_rng(8)
    C = [(170, 150), (2060, 70), (2210, 1590), (70, 1660)]; S = [(0, 0), (W, 0), (W, H), (0, H)]; A = [];
    for (x, y), (u, v) in zip(S, C): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]
    A = np.array(A, float); h = np.append(np.linalg.solve(A[:, :8], A[:, 8]), 1).reshape(3, 3); hi = np.linalg.inv(h); hi /= hi[2, 2]; tam = (2300, 1740); mesa = Image.new('L', tam, 70); foto = im.transform(tam, Image.PERSPECTIVE, hi.ravel()[:8], Image.BICUBIC); masc = Image.new('L', im.size, 255).transform(tam, Image.PERSPECTIVE, hi.ravel()[:8]); mesa.paste(foto, (0, 0), masc); a = np.asarray(mesa.filter(ImageFilter.GaussianBlur(0.9)), float); Y, X = np.mgrid[0:tam[1], 0:tam[0]]
    a = a * (0.62 + 0.36 * (X / tam[0]) * (0.6 + 0.4 * Y / tam[1])) + q.normal(0, 3.5, a.shape); Image.fromarray(np.clip(np.round(a / 10) * 10, 0, 255).astype('uint8')).quantize(26).save(f, optimize=True)
    k = 1000 / 50 * 200 / 25.4; M = h @ np.array([[k, 0, 50 / 25.4 * 200], [0, -k, H - 45 / 25.4 * 200], [0, 0, 1]]); return esperado([p], [1, 0, 0, 1, 0, 0], 1 / k, 'imagen', H=[list(map(float, r)) for r in M])

PLANOS = {'01-rayado-m.dxf': p01, '02-simple-cm.dxf': p02, '03-bloques-mm.dxf': p03, '04-inclinado-curvo.dxf': p04, '05-dos-plantas.dxf': p05, '06-cad-partido.pdf': p06, '07-hoja-girada.pdf': p07, '08-escaneo.png': p08, '09-grande.dxf': p09, '10-explotado-r12.dxf': p10, '11-sin-escala.pdf': p11, '12-con-cotas.pdf': p12, '13-captura.png': p13, '14-lamina.dxf': p14, '15-revoque-capa0.dxf': p15, '16-sin-arco.dxf': p16, '17-muro-doble.dxf': p17, '18-foto.png': p18}
if __name__ == '__main__':
    d = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI / 'archivos'; d.mkdir(exist_ok=True, parents=True)
    for n, f in PLANOS.items():
        if len(sys.argv) > 2 and not any(a in n for a in sys.argv[2:]): continue
        E = f(d / n); (d / (n + '.json')).write_text(json.dumps(E, ensure_ascii=False, separators=(',', ':'))); print(f"{n:26} {(d / n).stat().st_size / 1024:7.0f} KB   " + ' · '.join(f"{q['nombre']}: {len(q['paredes'])} paredes, {len(q['aberturas'])} aberturas, {len(q['ambientes'])} ambientes" for q in E['plantas']))
