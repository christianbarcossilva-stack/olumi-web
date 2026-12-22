"""Planos inventados · las plantas. Ningún lugar es real: son oficinas, consultorios y locales armados para probar."""
import math
from shapely.geometry import Polygon, box
from modelo import Plano

def espejo(p, w):
    """La misma planta dada vuelta de izquierda a derecha (ancho w): cambian de lado las puertas."""
    m = lambda q: (w - q[0], q[1])
    for q in p.muros:
        q['a'], q['b'], q['f'] = m(q['a']), m(q['b']), -q['f']
        for h in q['h']: h['lado'] = -h['lado']
    for L in (p.amb, p.col, p.mue, p.eq):
        for q in L: q['p'] = m(q['p']); q['giro'] = -q.get('giro', 0) if 'giro' in q else 0
    for q in p.esc: q['p'] = (w - q['p'][0] - q['w'], q['p'][1])
    for q in p.mue:
        if 'pol' in q: q['pol'] = Polygon([m(c) for c in q['pol'].exterior.coords])
    if hasattr(p, 'cortes'): p.cortes = [[m(a), m(b)] for a, b in p.cortes]
    return p

def estudio(E=0.2, I=0.15, T=0.1):   # 14 × 9: recepción, pasillo al medio y ambientes a los dos lados
    p = Plano('estudio'); s, e, n, o = p.cadena([(0, 0), (14, 0), (14, 9), (0, 9)], E, True)
    a = p.muro((4.5, 0), (4.5, 9), I); b = p.muro((4.5, 4), (14, 4), I); c = p.muro((0, 5.4), (14, 5.4), I); p.muro((8, 0), (8, 4), T); p.muro((11.5, 0), (11.5, 4), T); p.muro((9, 5.4), (9, 9), T); p.muro((12, 5.4), (12, 9), T)
    p.hueco(s, 'doble', 2.2, 1.6, lado=1); p.puerta(a, 4.7, 0.9, 'a', -1); p.puerta(c, 3.6, 0.9, 'b', 1); p.puerta(b, 1.1, 0.8, 'a', -1); p.puerta(b, 4.6, 0.8, 'b', -1); p.hueco(b, 'paso', 8.2, 1.0)
    p.puerta(c, 6.0, 0.8, 'a', 1); p.puerta(c, 10.0, 0.8, 'b', 1); p.puerta(c, 13.0, 0.7, 'a', 1)
    for t, w in ((5.95, 1.5), (9.8, 1.5), (12.8, 1.2)): p.ventana(s, t, w)
    for t, w in ((1.0, 0.6), (7.4, 2.0), (11.8, 2.4)): p.ventana(n, t, w)
    p.ventana(o, 1.8, 1.8); p.ventana(o, 6.4, 2.0)
    for n_, x, y, t in (('Recepción', 2.2, 3.4, 'recepcion'), ('Sala de reuniones', 2.2, 6.0, 'reunion'), ('Pasillo', 9.0, 4.7, 'pasillo'), ('Oficina 1', 6.3, 2.4, 'oficina'), ('Oficina 2', 9.7, 2.4, 'oficina'), ('Kitchenette', 12.8, 2.6, 'cocina'), ('Gerencia', 6.7, 6.6, 'oficina'), ('Depósito', 10.5, 6.6, 'deposito'), ('Baño', 13.0, 7.0, 'bano')): p.ambiente(n_, x, y, t)
    for k, x, y, g in (('ESCRITORIO', 6.3, 0.6, 180), ('SILLA', 6.3, 1.2, 180), ('ESCRITORIO', 9.7, 0.6, 180), ('SILLA', 9.7, 1.2, 180), ('MESA_REUNION', 2.2, 7.3, 0), ('ESCRITORIO', 6.7, 8.2, 0), ('SILLA', 6.7, 7.6, 0), ('ESTANTERIA', 11.7, 7.4, 90), ('INODORO', 13.4, 8.55, 0), ('LAVATORIO', 12.35, 8.6, 0), ('MESADA', 12.8, 0.42, 180), ('SOFA', 0.55, 3.9, 90), ('ESCRITORIO', 3.4, 3.2, -90)): p.mueble(k, x, y, g)
    for k, x, y, n_ in (('CAMARA', 0.3, 5.1, 'CAM-01'), ('CAMARA', 13.6, 4.7, 'CAM-02'), ('AP', 7.4, 4.7, 'AP-1'), ('RACK', 9.5, 8.4, 'RACK'), ('TOMA', 5.2, 0.12, 'TD-01'), ('TOMA', 8.6, 0.12, 'TD-02')): p.equipo(k, x, y, n_)
    return p

def consultorio(E=0.15, I=0.15):   # 11 × 7,5: sala de espera y tres consultorios
    p = Plano('consultorio'); s, e, n, o = p.cadena([(0, 0), (11, 0), (11, 7.5), (0, 7.5)], E, True)
    a = p.muro((0, 3.6), (11, 3.6), I); b1 = p.muro((3.6, 3.6), (3.6, 7.5), I); b2 = p.muro((7.2, 3.6), (7.2, 7.5), I); c = p.muro((6.6, 0), (6.6, 3.6), I); d = p.muro((6.6, 1.9), (11, 1.9), I); q = p.muro((8.6, 0), (8.6, 1.9), I)
    p.puerta(s, 1.4, 0.9, 'b', 1); p.puerta(a, 2.6, 0.8, 'a', 1); p.puerta(a, 5.4, 0.8, 'b', 1); p.puerta(c, 2.75, 0.8, 'a', -1); p.puerta(a, 8.2, 0.8, 'a', 1); p.puerta(c, 0.95, 0.7, 'b', -1); p.puerta(d, 3.2, 0.7, 'a', -1)
    p.ventana(s, 4.4, 1.8); p.ventana(n, 1.9, 1.6); p.ventana(n, 5.6, 1.6); p.ventana(n, 9.2, 1.6); p.ventana(e, 1.0, 0.8)
    for n_, x, y, t in (('Sala de espera', 3.2, 1.9, 'espera'), ('Consultorio 1', 1.8, 5.6, 'consultorio'), ('Consultorio 2', 5.4, 5.6, 'consultorio'), ('Consultorio 3', 9.1, 5.6, 'consultorio'), ('Administración', 8.8, 2.8, 'oficina'), ('Baño', 7.6, 1.0, 'bano'), ('Archivo', 9.8, 1.0, 'deposito')): p.ambiente(n_, x, y, t)
    for k, x, y, g in (('ESCRITORIO', 1.2, 6.7, 0), ('ESCRITORIO', 5.0, 6.7, 0), ('ESCRITORIO', 9.0, 6.7, 0), ('SILLA', 1.2, 6.1, 0), ('SILLA', 5.0, 6.1, 0), ('SOFA', 5.3, 0.6, 180), ('INODORO', 7.0, 0.5, 180), ('LAVATORIO', 8.2, 0.4, 180), ('ARCHIVO', 10.6, 0.6, 90)): p.mueble(k, x, y, g)
    return p

def coworking():   # 18 × 12: mamparas de vidrio, islas, equipos
    p = Plano('coworking'); s, e, n, o = p.cadena([(0, 0), (18, 0), (18, 12), (0, 12)], 0.25, True)
    a = p.muro((0, 7.6), (12, 7.6), 0.08, tipo='vidrio'); v1 = p.muro((4, 7.6), (4, 12), 0.08, tipo='vidrio'); v2 = p.muro((8, 7.6), (8, 12), 0.08, tipo='vidrio'); b = p.muro((12, 5.2), (12, 12), 0.15); c = p.muro((12, 5.2), (18, 5.2), 0.15); d = p.muro((15, 5.2), (15, 12), 0.15); f = p.muro((12, 8.8), (18, 8.8), 0.15); g = p.muro((13.6, 0), (13.6, 5.2), 0.15)
    p.hueco(s, 'doble', 5, 1.8, lado=1); p.hueco(a, 'vidrio', 1.6, 0.9, 'a', -1); p.hueco(a, 'vidrio', 6.4, 0.9, 'b', -1); p.hueco(a, 'vidrio', 9.4, 0.9, 'a', -1); p.puerta(b, 1.6, 0.8, 'a', 1); p.puerta(f, 1.2, 0.8, 'b', 1); p.puerta(f, 4.6, 0.7, 'a', 1); p.puerta(d, 1.8, 0.8, 'b', -1); p.hueco(g, 'corred', 3.6, 1.6)
    for t, w in ((1.8, 2.2), (9, 2.4), (12, 1.6), (15.8, 2.4)): p.ventana(s, t, w)
    for t, w in ((1.5, 0.8), (4.5, 1.2), (8, 2.4), (12, 2.4), (16, 2.4)): p.ventana(n, t, w)
    p.ventana(o, 2.2, 2.4); p.ventana(o, 7.5, 3.0); p.ventana(e, 2.6, 2.4); p.ventana(e, 7.0, 1.2)
    for n_, x, y, t in (('Espacio abierto', 6, 4.2, 'abierta'), ('Sala 1', 2, 9.4, 'reunion'), ('Sala 2', 6, 9.4, 'reunion'), ('Dirección', 10, 9.4, 'oficina'), ('Data center', 13.4, 10.4, 'racks'), ('Baños', 16.4, 10.6, 'banos'), ('Hall', 13.4, 7.6, 'pasillo'), ('Archivo', 16.4, 7.4, 'deposito'), ('Cocina', 15.8, 3.2, 'cocina')): p.ambiente(n_, x, y, t)
    for i in range(3):
        for j in range(2):
            x, y = 2.6 + i * 3.4, 2.2 + j * 3.4; p.mueble('ESCRITORIO', x, y, 0); p.mueble('ESCRITORIO', x, y - 0.72, 180); p.mueble('SILLA', x, y + 0.6, 180); p.mueble('SILLA', x, y - 1.32, 0)
    for k, x, y, g_ in (('MESA_REUNION', 2, 10.4, 0), ('MESA_REUNION', 6, 10.4, 0), ('ESCRITORIO', 10, 11.0, 0), ('SILLA', 10, 10.4, 0), ('MESADA', 15.8, 0.45, 180), ('HELADERA', 17.5, 0.5, 180), ('INODORO', 15.6, 11.5, 0), ('INODORO', 16.6, 11.5, 0), ('LAVATORIO', 17.5, 9.4, -90), ('ESTANTERIA', 17.6, 7.0, 90)): p.mueble(k, x, y, g_)
    for k, x, y, n_ in (('CAMARA', 0.35, 0.35, 'CAM-01'), ('CAMARA', 11.7, 7.3, 'CAM-02'), ('CAMARA', 14.7, 8.5, 'CAM-03'), ('AP', 6.0, 5.6, 'AP-1'), ('AP', 13.4, 7.0, 'AP-2'), ('RACK', 12.7, 11.4, 'RACK-A'), ('RACK', 13.5, 11.4, 'RACK-B'), ('TOMA', 9.4, 11.86, 'TD-01')): p.equipo(k, x, y, n_)
    p.columna(9, 7.6, 0.3); p.columna(4.5, 3.6, 0.3); return p

def esquina():   # lote irregular: medianera inclinada, ochava, tabiques en ángulo y una sala curva
    p = Plano('esquina'); V = [(0, 0), (9.4, 0), (11.6, 2.2), (13.4, 8.6), (0.8, 9.6)]; s, k, e, n, o = p.cadena(V, 0.2, True)
    a = p.muro((4.2, 0), p.cruce(n, (4.2, 0), (4.8, 9.28)), 0.12); q = lambda t: p.en(a, t)
    c = p.muro(q(5.2), p.cruce(e, q(5.2), (12.42, 5.1)), 0.12); d = p.muro(p.cruce(c, (8.3, 5.1), (8.75, 9)), p.cruce(n, (8.3, 5.1), (8.75, 9)), 0.12)
    b = p.muro(p.cruce(o, (0.45, 5.4), q(5.45)), q(5.45), 0.12); r = p.muro((6.6, 0), (9.0, 2.6), 0.12, f=0.55); r2 = p.muro((9.0, 2.6), p.cruce(e, (9.0, 2.6), (12, 2.6)), 0.12)
    p.puerta(k, 1.5, 1.0, 'a', 1); p.puerta(a, 3.6, 0.8, 'a', 1); p.puerta(c, 2.0, 0.8, 'b', 1); p.puerta(c, 5.6, 0.8, 'a', 1); p.puerta(b, 2.9, 0.8, 'a', 1); p.puerta(r2, 1.2, 0.8, 'a', 1)
    p.ventana(s, 2.0, 2.0); p.ventana(s, 5.4, 1.2); p.ventana(e, 4.6, 1.6); p.ventana(n, 3.0, 1.8); p.ventana(n, 6.6, 1.8); p.ventana(o, 2.0, 1.4); p.ventana(o, 6.6, 1.6)
    for n_, x, y, t in (('Local', 2.1, 2.6, None), ('Hall', 7.0, 3.6, 'pasillo'), ('Sala', 8.4, 1.2, 'reunion'), ('Oficina técnica', 6.6, 7.0, 'oficina'), ('Estudio', 10.6, 7.0, 'oficina'), ('Depósito', 2.5, 7.4, 'deposito')): p.ambiente(n_, x, y, t)
    p.mueble('ESCRITORIO', 10.6, 8.2, -4.5); p.mueble('ESTANTERIA', 1.2, 7.6, 85); return p

def planta(alta=False):   # dos plantas de 12 × 8 con la misma escalera y las mismas columnas
    p = Plano('planta alta' if alta else 'planta baja'); s, e, n, o = p.cadena([(0, 0), (12, 0), (12, 8), (0, 8)], 0.2, True); p.escalera(5.1, 4.45, 1.1, 3.4, 0, 14); p.columna(5.0, 4.0, 0.3); p.columna(8.0, 4.0, 0.3)
    c = p.muro((5.0, 4.0), (5.0, 8.0), 0.15); d = p.muro((6.4, 4.0), (6.4, 8.0), 0.15); b = p.muro((0, 4.0), (12, 4.0), 0.15)
    if not alta:
        w = p.muro((8.0, 0), (8.0, 4.0), 0.15); p.hueco(s, 'doble', 3.0, 1.6, lado=1); p.puerta(b, 2.4, 0.8, 'a', 1); p.hueco(b, 'paso', 5.7, 0.95); p.puerta(b, 7.2, 0.8, 'b', 1); p.puerta(w, 2.6, 0.8, 'a', -1); p.ventana(s, 6.2, 1.8); p.ventana(s, 10, 2.0); p.ventana(n, 2.6, 2.0); p.ventana(n, 9.6, 2.0); p.ventana(e, 2.0, 1.6)
        for n_, x, y, t in (('Salón de ventas', 3.8, 2.2, None), ('Depósito', 2.4, 6.2, 'deposito'), ('Oficina', 10, 2.2, 'oficina'), ('Comedor', 9.2, 6.2, 'cocina'), ('Escalera', 5.7, 6.2, 'escalera')): p.ambiente(n_, x, y, t, mudo=n_ == 'Escalera')
    else:
        w = p.muro((4.0, 0), (4.0, 4.0), 0.1); w2 = p.muro((8.0, 0), (8.0, 4.0), 0.1); p.puerta(w, 3.2, 0.8, 'a', 1); p.hueco(b, 'paso', 5.7, 0.95); p.puerta(w2, 3.2, 0.8, 'a', -1); p.puerta(b, 7.4, 0.8, 'a', 1); p.puerta(b, 4.5, 0.7, 'b', 1)
        for t in (2, 6, 10): p.ventana(s, t, 2.0)
        p.ventana(n, 2.6, 2.0); p.ventana(n, 9.4, 1.0)
        for n_, x, y, t in (('Oficina 1', 2.0, 2.2, 'oficina'), ('Hall', 6.0, 2.2, 'pasillo'), ('Oficina 2', 10, 2.2, 'oficina'), ('Sala de reuniones', 9.2, 6.2, 'reunion'), ('Baño', 2.4, 6.2, 'bano'), ('Escalera', 5.7, 6.2, 'escalera')): p.ambiente(n_, x, y, t, mudo=n_ == 'Escalera')
    return p

def clinica():   # 16 × 10,5 con pasillo en L
    p = Plano('clinica'); s, e, n, o = p.cadena([(0, 0), (16, 0), (16, 10.5), (0, 10.5)], 0.2, True); I = 0.15; T = 0.1
    a = p.muro((0, 4.2), (10.4, 4.2), I); b = p.muro((0, 5.8), (12, 5.8), I); c = p.muro((10.4, 0), (10.4, 4.2), I); d = p.muro((12, 0), (12, 10.5), I)
    p.muro((3.4, 0), (3.4, 4.2), T); p.muro((7.0, 0), (7.0, 4.2), T); p.muro((4.0, 5.8), (4.0, 10.5), T); f = p.muro((8.0, 5.8), (8.0, 10.5), T); g = p.muro((12, 3.6), (16, 3.6), T); h = p.muro((12, 7.2), (16, 7.2), T); j = p.muro((4.0, 8.2), (8.0, 8.2), T)
    p.hueco(s, 'doble', 11.2, 1.3, lado=1); p.puerta(a, 1.0, 0.8, 'a', -1); p.puerta(a, 4.4, 0.8, 'b', -1); p.puerta(a, 8.6, 0.8, 'a', -1); p.puerta(b, 2.8, 0.9, 'b', 1); p.puerta(b, 6.0, 0.8, 'a', 1); p.puerta(j, 2.0, 0.7, 'b', 1); p.puerta(b, 10.4, 0.8, 'a', 1); p.puerta(d, 1.6, 0.8, 'a', -1); p.puerta(d, 5.0, 0.9, 'b', -1); p.puerta(d, 9.0, 0.8, 'b', 1)
    for t, w in ((1.7, 1.6), (5.2, 1.6), (8.8, 1.6), (14, 1.8)): p.ventana(s, t, w)
    for t, w in ((2.0, 1.8), (6.0, 2.0), (10, 0.8), (14, 2.0)): p.ventana(n, t, w)
    p.ventana(e, 5.4, 2.0); p.ventana(o, 5.5, 1.2)
    for n_, x, y, t in (('Box 1', 1.7, 2.2, None), ('Box 2', 5.2, 2.2, None), ('Farmacia', 8.7, 2.2, None), ('Enfermería', 2.0, 8.0, None), ('Office', 6.0, 7.0, 'cocina'), ('Baño', 6.0, 9.4, 'bano'), ('Laboratorio', 10.0, 8.0, None), ('Rack', 14, 1.8, 'racks'), ('Sala de reuniones', 14, 5.4, 'reunion'), ('Gerencia', 14, 8.8, 'oficina'), ('Pasillo', 6.0, 5.0, 'pasillo')): p.ambiente(n_, x, y, t)
    for k, x, y, g_ in (('INODORO', 4.5, 10.0, 0), ('LAVATORIO', 7.5, 9.0, -90), ('ESCRITORIO', 14, 9.8, 0), ('SILLA', 14, 9.2, 0), ('MESA_REUNION', 14, 5.0, 0), ('MESADA', 5.4, 7.75, 0), ('RACK', 15.4, 0.7, 0), ('ESTANTERIA', 9.6, 0.4, 0)): p.mueble(k, x, y, g_)
    p.mue.append(dict(k='CUADROS', p=(6, 9.4), pol=box(4.05, 8.25, 7.95, 10.4), giro=0, mudo=True)); return p

def local():   # 15 × 11 con columnas exentas y un entrepaño grande
    p = Plano('local'); s, e, n, o = p.cadena([(0, 0), (15, 0), (15, 11), (0, 11)], 0.3, True)
    a = p.muro((0, 6.4), (15, 6.4), 0.15); b = p.muro((5.2, 6.4), (5.2, 11), 0.15); c = p.muro((9.6, 6.4), (9.6, 11), 0.15); d = p.muro((9.6, 8.8), (15, 8.8), 0.1); f = p.muro((12.4, 8.8), (12.4, 11), 0.1)
    p.hueco(s, 'doble', 7.5, 2.0, lado=1); p.puerta(a, 3.8, 0.9, 'a', 1); p.puerta(a, 7.4, 0.9, 'b', 1); p.puerta(a, 11.4, 0.9, 'a', 1); p.puerta(d, 1.4, 0.7, 'a', 1); p.puerta(d, 4.2, 0.7, 'b', 1)
    for t, w in ((2.8, 3.2), (12.2, 3.2)): p.ventana(s, t, w)
    for t, w in ((1.3, 0.6), (4.0, 0.6), (7.6, 2.0), (12.4, 2.4)): p.ventana(n, t, w)
    p.ventana(e, 7.6, 1.2); p.ventana(o, 7.5, 2.2)
    for x in (5, 10):
        for y in (2.2,): p.columna(x, y, 0.35)
    for n_, x, y, t in (('Showroom', 7.5, 3.8, None), ('Administración', 2.6, 8.6, 'oficina'), ('Sala de capacitación', 7.4, 8.4, 'capacitacion'), ('Vestuario', 12.2, 7.6, None), ('Baño damas', 11.0, 9.8, 'bano'), ('Baño caballeros', 13.7, 9.8, 'bano')): p.ambiente(n_, x, y, t, **({'txt': 'BAÑO\nCABALLEROS'} if 'cab' in n_ else {}))
    return p

def chica():   # 10 × 7
    p = Plano('chica'); s, e, n, o = p.cadena([(0, 0), (10, 0), (10, 7), (0, 7)], 0.2, True); a = p.muro((4, 0), (4, 7), 0.15); b = p.muro((4, 3.4), (10, 3.4), 0.15); c = p.muro((7.4, 3.4), (7.4, 7), 0.15)
    p.puerta(s, 1.2, 0.9, 'a', 1); p.puerta(a, 2.4, 0.8, 'b', -1); p.puerta(a, 5.0, 0.8, 'a', -1); p.puerta(b, 4.2, 0.8, 'a', 1)
    p.ventana(s, 7.0, 2.0); p.ventana(n, 1.3, 1.2); p.ventana(n, 4.4, 1.8); p.ventana(o, 2.2, 1.8); p.ventana(n, 8.0, 1.8)
    for n_, x, y, t in (('Recepción', 2.0, 3.6, 'recepcion'), ('Oficina', 7.0, 1.8, 'oficina'), ('Sala', 5.7, 5.2, 'reunion'), ('Archivo', 8.7, 5.2, 'deposito')): p.ambiente(n_, x, y, t)
    p.mueble('ESCRITORIO', 7, 0.6, 180); p.mueble('SILLA', 7, 1.2, 180); return p

def taller():   # galpón con oficinas: 20 × 12, portón, columnas en grilla
    p = Plano('taller'); s, e, n, o = p.cadena([(0, 0), (20, 0), (20, 12), (0, 12)], 0.2, True); a = p.muro((13, 0), (13, 12), 0.15); b = p.muro((13, 4), (20, 4), 0.12); c = p.muro((13, 8), (20, 8), 0.12); d = p.muro((16.6, 8), (16.6, 12), 0.12)
    p.hueco(o, 'porton', 6.0, 4.0); p.puerta(s, 11.6, 0.9, 'a', 1); p.puerta(a, 2.0, 0.8, 'a', -1); p.puerta(a, 6.0, 0.9, 'b', -1); p.puerta(a, 10.0, 0.8, 'a', -1); p.puerta(c, 5.0, 0.8, 'a', 1)
    for t, w in ((16.5, 2.0), (6.0, 3.0)): p.ventana(s, t, w)
    for t, w in ((1.8, 1.2), (5.0, 1.2), (12, 3.0)): p.ventana(n, t, w)
    p.ventana(e, 6.0, 2.0)
    for x in (4.3, 8.6):
        for y in (4, 8): p.columna(x, y, 0.3)
    for n_, x, y, t in (('Taller', 6.4, 6.0, 'deposito'), ('Oficina técnica', 16.5, 2.0, 'oficina'), ('Comedor', 16.5, 6.0, 'cocina'), ('Vestuario', 14.8, 10.0, None), ('Baño', 18.3, 10.0, 'bano')): p.ambiente(n_, x, y, t)
    p.equipo('CAMARA', 0.4, 11.6, 'CAM 1'); p.equipo('AP', 6.4, 9.8, 'WIFI 1'); return p

def vivienda():   # casa hecha oficina: 9 × 8
    p = Plano('vivienda'); s, e, n, o = p.cadena([(0, 0), (9, 0), (9, 8), (0, 8)], 0.2, True); a = p.muro((0, 4.6), (9, 4.6), 0.15); b = p.muro((3.4, 4.6), (3.4, 8), 0.15); c = p.muro((5.4, 4.6), (5.4, 8), 0.15); d = p.muro((5.6, 0), (5.6, 4.6), 0.15)
    p.puerta(s, 2.0, 0.9, 'a', 1); p.puerta(a, 1.2, 0.8, 'a', 1); p.puerta(a, 4.4, 0.7, 'b', 1); p.puerta(d, 3.6, 0.8, 'a', 1); p.puerta(c, 1.0, 0.8, 'a', -1); p.puerta(a, 7.6, 0.8, 'b', 1)
    p.ventana(s, 4.0, 1.4); p.ventana(s, 7.3, 1.6); p.ventana(n, 1.8, 1.4); p.ventana(n, 4.6, 0.6); p.ventana(n, 7.2, 1.4)
    for n_, x, y, t in (('Estar', 2.8, 2.4, 'living'), ('Cocina', 7.3, 2.4, 'cocina'), ('Dormitorio 1', 1.7, 6.4, 'dormitorio'), ('Baño', 4.4, 6.4, 'bano'), ('Dormitorio 2', 7.2, 6.4, 'dormitorio')): p.ambiente(n_, x, y, t)
    for k, x, y, g in (('CAMA', 1.0, 6.9, 0), ('CAMA', 8.0, 6.9, 0), ('INODORO', 4.9, 7.5, 0), ('LAVATORIO', 3.8, 7.6, 0), ('SOFA', 0.6, 2.4, 90), ('MESADA', 7.4, 0.45, 180), ('HELADERA', 8.5, 0.5, 180)): p.mueble(k, x, y, g)
    return p

def grande():   # 48 × 26: dos pasillos, un núcleo y unas 40 salas
    p = Plano('grande'); W, H = 48, 26; s, e, n, o = p.cadena([(0, 0), (W, 0), (W, H), (0, H)], 0.25, True); I = 0.15; T = 0.1
    h1, h2, h3, h4 = [p.muro((0, y), (W, y), I) for y in (7, 9.4, 16.6, 19)]
    v = p.muro((22.8, 9.4), (22.8, 16.6), I); v2 = p.muro((25.2, 9.4), (25.2, 16.6), I)
    Q = [3.6, 4.2, 4.0, 5.2, 3.4, 4.4, 3.8, 4.6, 5.0, 3.6, 6.2]; nombres = ['Contaduría', 'Compras', 'Ventas 1', 'Sala de reuniones 1', 'Archivo', 'Legales', 'Oficina 101', 'Oficina 102', 'Capacitación', 'Baño damas', 'Recepción']; tipos = ['oficina', 'oficina', 'oficina', 'reunion', 'deposito', 'oficina', 'oficina', 'oficina', 'capacitacion', 'bano', 'recepcion']; x = 0
    for i, (w, nm, t) in enumerate(zip(Q, nombres, tipos)):
        if i: p.muro((x, 0), (x, 7), T)
        c = x + w / 2; p.puerta(h1, x + (0.75 if i % 2 else w - 0.75), 0.7 if 'Baño' in nm else 0.8, 'ab'[i % 2], -1); p.ventana(s, c, 0.8 if 'Baño' in nm else 1.8) if i < 10 else p.hueco(s, 'doble', c, 1.8, lado=1); p.ambiente(nm, c, 3.4, t); x += w
    Q = [5.0, 3.6, 4.4, 4.0, 3.2, 5.6, 4.2, 4.0, 4.6, 3.4, 6.0]; nombres = ['Directorio', 'Gerencia general', 'Secretaría', 'Oficina 201', 'Baño caballeros', 'Sala de reuniones 2', 'Oficina 202', 'Oficina 203', 'Ventas 2', 'Fotocopias', 'Comedor']; tipos = ['directorio', 'oficina', 'oficina', 'oficina', 'bano', 'reunion', 'oficina', 'oficina', 'oficina', 'deposito', 'cocina']; x = 0
    for i, (w, nm, t) in enumerate(zip(Q, nombres, tipos)):
        if i: p.muro((x, 19), (x, H), T)
        c = x + w / 2; p.puerta(h4, x + (0.75 if i % 3 else w - 0.75), 0.7 if 'Baño' in nm else 0.8, 'ba'[i % 2], 1); p.ventana(n, W - c, 0.8 if 'Baño' in nm else 1.8); p.ambiente(nm, c, 22.4, t); x += w
    for (x0, x1, L) in ((0, 22.8, [('Data center', 4.2, 'racks'), ('Taller', 4.6, None), ('Oficina 301', 3.8, 'oficina'), ('Call center', 6.0, 'callcenter'), ('Office', 4.2, 'cocina')]), (25.2, W, [('Depósito 1', 4.0, 'deposito'), ('Oficina 302', 3.8, 'oficina'), ('Oficina 303', 3.8, 'oficina'), ('Laboratorio', 6.2, None), ('Enfermería', 5.0, None)])):
        m = p.muro((x0, 13), (x1, 13), T); x = x0
        for i, (nm, w, t) in enumerate(L):
            if i: p.muro((x, 9.4), (x, 16.6), T)
            c = x + w / 2; p.puerta(h2, x + 0.8, 0.8, 'ab'[i % 2], 1); p.puerta(h3, x + w - 0.8, 0.8, 'ab'[i % 2], -1); p.ambiente(nm, c, 11.2, t); p.ambiente({'Data center': 'Tableros', 'Taller': 'Pañol', 'Oficina 301': 'Oficina 401', 'Call center': 'Sala de espera', 'Office': 'Vestuario', 'Depósito 1': 'Depósito 2', 'Oficina 302': 'Oficina 402', 'Oficina 303': 'Oficina 403', 'Laboratorio': 'Muestras', 'Enfermería': 'Consultorio'}[nm], c, 14.8, None); x += w
    p.ambiente('Pasillo sur', 12, 8.2, 'pasillo'); p.ambiente('Pasillo norte', 12, 17.8, 'pasillo'); p.ambiente('Hall', 24, 13, 'pasillo'); p.hueco(h2, 'paso', 24, 1.6); p.hueco(h3, 'paso', 24, 1.6); p.hueco(o, 'doble', H - 8.2, 1.4, lado=1); p.ventana(o, H - 17.8, 1.2); p.ventana(e, 8.2, 1.2); p.ventana(e, 17.8, 1.2)
    for a in p.amb:
        x, y = a['p']
        if a['tipo'] == 'oficina': d = -1 if y < 7 else 1; p.mueble('ESCRITORIO', x, y + (d * 1.6 if y < 7 or y > 19 else -0.75), 0); p.mueble('SILLA', x, y + (d * 1.6 if y < 7 or y > 19 else -0.75) - 0.6, 0)
        if a['tipo'] == 'reunion': p.mueble('MESA_REUNION', x, y + 1.6, 0)
        if a['tipo'] == 'bano': p.mueble('INODORO', x, 0.6 if y < 7 else H - 0.6, 180 if y < 7 else 0); p.mueble('LAVATORIO', x + 1.0, 0.5 if y < 7 else H - 0.5, 180 if y < 7 else 0); p.mue.append(dict(k='CUADROS', p=(x, y), giro=0, mudo=True, pol=box(x - 1.5, 0.13 if y < 7 else 19.08, x + 1.5, 6.92 if y < 7 else H - 0.13)))
    for i, (x, y) in enumerate(((1, 8.2), (20, 8.2), (46, 8.2), (1, 17.8), (24, 17.8), (46, 17.8), (24, 10.2))): p.equipo('CAMARA', x, y, f'CAM-{i + 1:02d}')
    for i, (x, y) in enumerate(((10, 8.2), (32, 8.2), (10, 17.8), (32, 17.8))): p.equipo('AP', x, y, f'AP-{i + 1}')
    for i in range(3): p.equipo('RACK', 0.9 + i * 0.75, 12.4, f'RACK-{i + 1}')
    return p
