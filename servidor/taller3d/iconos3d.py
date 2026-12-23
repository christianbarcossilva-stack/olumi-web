# Íconos con volumen del editor del motor 3D (22/12/2026). Christian: «mejorar todos los iconos del editor, colores, quiero lo mejor»; con volumen y detalle, no planos.
# Cada ícono es una pieza de maqueta de taller, con su material de verdad (ladrillo, madera, chapa, vidrio, esmalte), la misma cámara y la misma luz de estudio.
# Uso (por la cola: herr/turno.sh):  venv/bin/python iconos3d.py <carpeta de salida> [nombre nombre…]   → un PNG de 384 con fondo transparente por ícono y su sombra aparte.
# Después, iconos_lamina.py los junta en las láminas webp de motor/beta/iconos/. Con --equipos salen los equipos uno por uno (domo, PTZ, sirena…), para los relevamientos.
import bpy, bmesh, math, os, random, sys
from mathutils import Matrix, Vector

TAM, MUESTRAS = int(os.environ.get('TAM', 384)), int(os.environ.get('MUESTRAS', 72))
GIRO, PICADO, LEJOS = math.radians(33), math.radians(27), 13.0   # la cámara: siempre la misma
def lin(h, a=1): h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4; return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)

# ---------- materiales ----------
MAT = {}
def mat(nombre, color, rug=.5, metal=0, capa=0, brillo=.5, veta=None, luz=0, grano=0):
    """color liso, metal, esmalte (capa) o con veta de madera; se arma una vez y se reusa"""
    if nombre in MAT: return MAT[nombre]
    m = bpy.data.materials.new(nombre); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = rug; p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = capa; p.inputs['Coat Roughness'].default_value = .12; p.inputs['Specular IOR Level'].default_value = brillo
    if luz: p.inputs['Emission Color'].default_value = lin(color); p.inputs['Emission Strength'].default_value = luz
    if veta:   # madera: vetas largas a lo largo del eje que se diga
        eje, otro, k = veta; co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = [1.1 if e == eje else 7.5 * k for e in 'xyz']
        rd = n.new('ShaderNodeTexNoise'); rd.inputs['Scale'].default_value = 1.6; rd.inputs['Detail'].default_value = 4; rd.inputs['Distortion'].default_value = .5
        rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .34; rp.color_ramp.elements[1].position = .66; rp.color_ramp.elements[0].color = lin(otro); rp.color_ramp.elements[1].color = lin(color)
        l.new(co.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], rd.inputs['Vector']); l.new(rd.outputs['Fac'], rp.inputs['Fac']); l.new(rp.outputs['Color'], p.inputs['Base Color'])
    if grano:
        rd = n.new('ShaderNodeTexNoise'); rd.inputs['Scale'].default_value = grano; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .02
        l.new(rd.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], p.inputs['Normal'])
    MAT[nombre] = m; return m
YESO = lambda: mat('yeso', '#F3EEE6', .62)
MORTERO = lambda: mat('mortero', '#EBDFCC', .8)
LAD = lambda i: mat(f'ladrillo{i}', ['#C9603C', '#B84E2F', '#D67650', '#A8452A'][i % 4], .62, grano=30)
MADERA = lambda e='z': mat('madera' + e, '#C98B4E', .42, capa=.25, veta=(e, '#9A5C2B', 1))
MADERAC = lambda e='x': mat('maderac' + e, '#E2B377', .45, capa=.2, veta=(e, '#C68F50', 1))
METAL = lambda: mat('metal', '#D3D8DD', .27, 1)
ACERO = lambda: mat('acero', '#7E8893', .32, 1)
LATON = lambda: mat('laton', '#EDB64A', .26, 1)
GRAFITO = lambda: mat('grafito', '#39414A', .38, capa=.35)
GOMA = lambda: mat('goma', '#2B3037', .7)
BLANCO = lambda: mat('blanco', '#E9ECEE', .35, capa=.4)
VIDRIO = lambda: mat('vidrio', '#8CC7EA', .06, capa=1, brillo=.9)
HORMIGON = lambda: mat('hormigon', '#BDBBB4', .8, grano=22)
ESM = lambda c, n=None: mat('esm' + c, c, .34, capa=.55)
TELA = lambda c: mat('tela' + c, c, .85, brillo=.25, grano=40)
AZUL, ROJO, VERDE, AMAR, NARA, VIOL, TEJA, PETR = '#2C74E0', '#D8443B', '#4C9B46', '#F3BC2E', '#EE7F2D', '#8061CF', '#C9603C', '#1F97A0'

# ---------- formas ----------
OBJ = []
def alta(me, mt, pos=(0, 0, 0), rot=None, suave=True, b=0, seg=3, ang=35):
    o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); o.location = pos
    if rot: o.rotation_euler = [math.radians(a) for a in rot]
    me.materials.append(mt)
    if b: q = o.modifiers.new('b', 'BEVEL'); q.width = b; q.segments = seg; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(ang); q.harden_normals = False
    if suave:
        for f in me.polygons: f.use_smooth = True
        q = o.modifiers.new('n', 'WEIGHTED_NORMAL'); q.keep_sharp = True
    OBJ.append(o); return o
def malla(fn): me = bpy.data.meshes.new('m'); bm = bmesh.new(); fn(bm); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me
def caja(x, y, z, pos, mt, b=.035, rot=None):   # pos: centro de la base
    def f(bm): bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(x, y, z), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, z / 2), verts=bm.verts)
    return alta(malla(f), mt, pos, rot, b=min(b, x * .45, y * .45, z * .45))
def cil(r, h, pos, mt, eje='z', b=.03, r2=None, v=56, rot=None):
    def f(bm): bmesh.ops.create_cone(bm, cap_ends=True, segments=v, radius1=r, radius2=r if r2 is None else r2, depth=h)
    R = rot or {'z': None, 'x': (0, 90, 0), 'y': (90, 0, 0)}[eje]; return alta(malla(f), mt, pos, R, b=b, ang=50)
def esf(r, pos, mt, esc=(1, 1, 1), rot=None):
    o = alta(malla(lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=r)), mt, pos, rot); o.scale = esc; return o
def torno(perfil, mt, pos=(0, 0, 0), rot=None, v=56, b=0, tapas=True):   # gira un perfil (radio, altura) alrededor del eje
    def f(bm):
        A = [[bm.verts.new((r * math.cos(2 * math.pi * i / v), r * math.sin(2 * math.pi * i / v), z)) for i in range(v)] if r > 1e-4 else [bm.verts.new((0, 0, z))] for r, z in perfil]
        for p, q in zip(A, A[1:]):
            for i in range(v):
                j = (i + 1) % v; c = [p[i % len(p)], p[j % len(p)], q[j % len(q)], q[i % len(q)]]; c = [k for n, k in enumerate(c) if k not in c[:n]]
                if len(c) > 2: bm.faces.new(c)
        for p in (A[0], A[-1]) if tapas and len(A) > 2 else ():
            if len(p) > 2: bm.faces.new(p)
    return alta(malla(f), mt, pos, rot, b=b, ang=40)
def placa(P, esp, mt, pos=(0, 0, 0), rot=None, b=.03, huecos=()):   # contorno en el plano (x, z) con espesor en y; de frente a la cámara
    def f(bm):
        E = []
        for C in (P, *huecos): v = [bm.verts.new((x, 0, z)) for x, z in C]; E += [bm.edges.new((v[i], v[(i + 1) % len(v)])) for i in range(len(v))]
        bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=True, edges=E); r = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces)); bmesh.ops.translate(bm, vec=(0, esp, 0), verts=[k for k in r['geom'] if isinstance(k, bmesh.types.BMVert)]); bmesh.ops.translate(bm, vec=(0, -esp / 2, 0), verts=bm.verts)
    return alta(malla(f), mt, pos, rot, b=b, ang=30)
def losa(P, esp, mt, z=0, b=.03): return placa(P, esp, mt, (0, 0, z + esp / 2), (-90, 0, 0), b)   # el mismo contorno, acostado
def tubo(P, r, mt, cerrado=False, pos=(0, 0, 0), rot=None, suave=True):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True; c.resolution_u = 14
    s = c.splines.new('BEZIER' if suave else 'POLY'); K = s.bezier_points if suave else s.points; K.add(len(P) - 1)
    for k, q in zip(K, P):
        if suave: k.co = q; k.handle_left_type = k.handle_right_type = 'AUTO'
        else: k.co = (*q, 1)
    s.use_cyclic_u = cerrado; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); o.location = pos
    if rot: o.rotation_euler = [math.radians(a) for a in rot]
    c.materials.append(mt); OBJ.append(o); return o
def arco(r, a0, a1, n=24, cx=0, cy=0): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def redondo(x, z, r, cx=0, cz=0, n=6): return [q for (sx, sz, a) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for q in arco(r, a, a + 90, n, cx + sx * (x / 2 - r), cz + sz * (z / 2 - r))]
def capsula(bm, a, b, ra, rb):
    a, b = Vector(a), Vector(b)
    for c, r in ((a, ra), (b, rb)): bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r, matrix=Matrix.Translation(c))
    d = b - a
    if d.length > 1e-3: bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=ra, radius2=rb, depth=d.length, matrix=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
def fundido(partes, mt, vox=.035, vueltas=5, pos=(0, 0, 0), rot=None):   # cápsulas fundidas en una sola piel (mano, personas)
    def f(bm):
        for p in partes: capsula(bm, *p)
    o = alta(malla(f), mt, pos, rot, suave=False); q = o.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = vox; q.use_smooth_shade = True; q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = vueltas; return o
def juntos(desde, rot=(0, 0, 0), pos=(0, 0, 0), esc=1):   # gira o corre de una vez todo lo hecho desde ese punto
    v = bpy.data.objects.new('v', None); bpy.context.scene.collection.objects.link(v)
    for o in OBJ[desde:]:
        if o.parent is None: o.parent = v
    v.rotation_euler = [math.radians(a) for a in rot]; v.location = pos; v.scale = (esc,) * 3; return v

# ---------- piezas que se repiten ----------
def ladrillos(largo, filas, x0=0, y=0, z0=0, esp=.42, lad=.62, alto=.27, junta=.045, semilla=1):
    rn = random.Random(semilla); H = filas * alto; caja(largo - junta - .07, esp - .07, H - .02, (x0, y, z0), MORTERO(), .01)
    for f in range(filas):
        x = -largo / 2; a = lad / 2 if f % 2 else lad
        while x < largo / 2 - .02:
            w = min(a, largo / 2 - x); a = lad
            if w > .1: caja(w - junta, esp, alto - junta, (x0 + x + w / 2, y, z0 + f * alto + junta / 2), LAD(rn.randrange(4)), .03)
            x += w
def hoja(w, h, pos, rot=None, mt=None, pica=1):   # hoja de puerta con dos paneles y picaporte, girando sobre su borde izquierdo
    n = len(OBJ); mt = mt or MADERA('z'); e = .09; caja(w, e, h, (w / 2, 0, 0), mt, .02)
    for z0, z1 in ((.1, .4), (.54, .92)): caja(w * .64, .06, h * (z1 - z0), (w * .46, -e / 2, h * z0), mt, .03)
    cil(.09, .05, (w * .86, -e / 2 - .02, h * .475), LATON(), 'y', .01); cil(.05, .12, (w * .86, -e / 2 - .08, h * .475), LATON(), 'y', .01); caja(.36 * pica, .08, .1, (w * .86 - .12 * pica, -e / 2 - .15, h * .475 - .05), LATON(), .03)
    return juntos(n, rot or (0, 0, 0), pos)

def marco(w, h, m, esp, mt, pos=(0, 0, 0), b=.025): return placa([(-w / 2 - m, 0), (w / 2 + m, 0), (w / 2 + m, h + 2 * m), (-w / 2 - m, h + 2 * m)], esp, mt, pos, b=b, huecos=([(-w / 2, m), (w / 2, m), (w / 2, h + m), (-w / 2, h + m)],))   # de una sola pieza: dos caras en el mismo plano salen negras
def flecha(P, w, punta=2.3, largo=1.5):   # contorno de una flecha gorda que sigue un camino
    N = []
    for i in range(len(P)):
        (x0, y0), (x1, y1) = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; d = math.hypot(x1 - x0, y1 - y0); N.append((-(y1 - y0) / d, (x1 - x0) / d))
    (x, y), (nx, ny) = P[-1], N[-1]; tx, ty = ny, -nx; L = [(p[0] + n[0] * w / 2, p[1] + n[1] * w / 2) for p, n in zip(P, N)]; R = [(p[0] - n[0] * w / 2, p[1] - n[1] * w / 2) for p, n in zip(P, N)]; k = w * punta / 2
    return L + [(x + nx * k, y + ny * k), (x + tx * w * largo, y + ty * w * largo), (x - nx * k, y - ny * k)] + R[::-1]
def nube(mt, k=1, pos=(0, 0, 0)): return fundido([((x * k, y * k, z * k), (x * k, y * k, z * k), r * k, r * k) for x, y, z, r in ((-.62, 0, .42, .42), (-.12, 0, .72, .58), (.5, .02, .56, .46), (.86, 0, .36, .34), (0, -.05, .36, .42), (.4, -.05, .34, .4))], mt, .05, 4, pos)
def cuerpo(h=.72, w=1.5, f=1.2):   # la casita blanca abajo de cada techo
    caja(w, f, h, (0, 0, 0), YESO(), .02); caja(.3, .06, .46, (-.38, -f / 2, 0), MADERA('z'), .015); caja(.36, .05, .28, (.3, -f / 2, .24), VIDRIO(), .01)
def faldon(L, base, z0, z1, mt, filas=5, e=.07):   # techo por hiladas que se pisan: base = (medio ancho x, medio fondo y) abajo; L = lo mismo arriba
    def f(bm):
        for i in range(filas):
            t0, t1 = i / filas, (i + 1) / filas; q = lambda t, dz: [bm.verts.new((sx * (base[0] + (L[0] - base[0]) * t), sy * (base[1] + (L[1] - base[1]) * t), z0 + (z1 - z0) * t + dz)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            A, B, C = q(t0, 0), q(t0, e), q(t1, e * .35); bm.faces.new(A)
            for p, r in ((A, B), (B, C)):
                for j in range(4): bm.faces.new((p[j], p[(j + 1) % 4], r[(j + 1) % 4], r[j]))
            bm.faces.new(C)
    return alta(malla(f), mt, suave=False, b=.018, seg=2)
def dosaguas(z, mt, w=.95, f=.86, alto=.72, filas=5):   # techo a dos aguas con sus hiladas y los dos frontones
    s = math.hypot(f, alto); an = math.degrees(math.atan2(alto, f)) - 3.5; mt = mt if isinstance(mt, list) else [mt]
    for lado in (-1, 1):
        for i in range(filas): t = (i + .5) / filas; caja(2 * w, s / filas + .06, .075, (0, lado * f * (1 - t), z + alto * t - .02), mt[i % len(mt)], .02, (-lado * an, 0, 0))
    cil(.075, 2 * w + .04, (0, 0, z + alto + .03), mt[0], 'x', .02); placa([(-f * .82, 0), (f * .82, 0), (0, alto * .82)], 2 * w - .36, YESO(), (0, 0, z - .02), (0, 0, 90), .005)
def tacho(tapa, giro=0, z=1.3):
    torno([(.0, 0), (.5, 0), (.54, .04), (.66, 1.26), (.6, 1.3), (.0, 1.3)], ESM('#8FA0B1'), b=.02)
    for i in range(12): a = math.radians(30 * i + 8); caja(.07, .05, .86, (math.cos(a) * .57, math.sin(a) * .57, .2), ESM('#7A8FA4'), .02, (0, 5.5, math.degrees(a)))
    n = len(OBJ); torno([(.0, .0), (.74, .0), (.76, .05), (.7, .13), (.0, .2)], ESM(tapa), b=.01); tubo([(-.2, 0, .14), (-.18, 0, .32), (.18, 0, .32), (.2, 0, .14)], .05, ESM(tapa)); return juntos(n, (0, giro, 0), (0, 0, z))
def rueda(x, y, r=.24, a=.16): cil(r, a, (x, y, r), GOMA(), 'y', .04); cil(r * .52, a + .02, (x, y, r), METAL(), 'y', .015)
def copa(L, tonos):   # follaje: bolas con la superficie quebrada
    t = bpy.data.textures.new('tx', 'CLOUDS'); t.noise_scale = .32
    for i, (x, y, z, r) in enumerate(L): o = esf(r, (x, y, z), mat(f'hoja{i % len(tonos)}', tonos[i % len(tonos)], .75, brillo=.25, grano=9)); q = o.modifiers.new('d', 'DISPLACE'); q.texture = t; q.strength = r * .42; q.mid_level = .5; q.texture_coords = 'GLOBAL'
PZ = lambda: [mat('piz0', '#5F788F', .5, capa=.3), mat('piz1', '#4F677D', .5, capa=.3)]
TJ = lambda: [mat('tj0', '#CC6540', .55, capa=.2), mat('tj1', '#B75233', .55, capa=.2)]
CHAPA, PLATA = lambda: ESM('#8FA0B1'), lambda: ESM('#CBD3DA')
LED = lambda c='#3BE07A', k=1.6: mat('led' + c, c, .4, luz=k)

ICONOS = {}
def icono(f): ICONOS[f.__name__.rstrip('_')] = f; return f

# ---------- construir ----------
@icono
def pared(): ladrillos(2.0, 3, esp=.56, lad=1.06, alto=.54, junta=.085, semilla=2)
@icono
def curva():
    r, n = 1.35, 4
    for f in range(3):
        for i in range(n + (f % 2)):
            a0, a1 = -152 + (i - .5 * (f % 2)) * 124 / n, -152 + (i + 1 - .5 * (f % 2)) * 124 / n; a0, a1 = max(-152, a0), min(-28, a1)
            losa(arco(r, a0 + 1.6, a1 - 1.6, 8) + arco(r - .5, a1 - 2.6, a0 + 2.6, 8), .45, LAD((i * 3 + f * 2) % 4), f * .53 + .04, .03)
    losa(arco(r - .035, -151, -29, 26) + arco(r - .465, -29.5, -150.5, 26), 1.56, MORTERO(), 0, .005)
@icono
def media(): ladrillos(2.2, 2, esp=.52, lad=1.0, alto=.4, junta=.075, semilla=6); caja(2.34, .7, .13, (0, 0, .8), MADERAC('x'), .03)
@icono
def recinto():
    a, h, e = 2.0, .95, .17; caja(a, a, .1, (0, 0, 0), HORMIGON(), .02); y, t = YESO(), ESM(TEJA)   # el corte de las paredes en color, como en una maqueta de arquitecto
    for i in range(5): caja(a - 2 * e - .02, (a - 2 * e) / 5 - .022, .05, (0, -a / 2 + e + (a - 2 * e) / 5 * (i + .5), .09), mat(f'tabla{i % 3}', ['#E0AE70', '#CF9553', '#EBC18B'][i % 3], .45, capa=.2), .01)
    m = a / 2; alta_ = [(-m, -m + e), (-m + e, -m + e), (-m + e, m - e), (m - e, m - e), (m - e, -.66), (m, -.66), (m, m), (-m, m)]
    for P, z in ((alta_, h), ([(-m, -m), (-.2, -m), (-.2, -m + e), (-m, -m + e)], h * .42), ([(.3, -m), (m, -m), (m, -.66), (m - e, -.66), (m - e, -m + e), (.3, -m + e)], h * .42)): losa(P, z, y, .08, .012); losa(P, .08, t, .081 + z, .015)
@icono
def plataforma():
    caja(2.1, 1.5, .66, (0, .1, 0), HORMIGON(), .025); caja(2.16, 1.56, .1, (0, .1, .661), mat('losa', '#DEDBD3', .7), .02); caja(.92, .46, .34, (.5, -.88, 0), HORMIGON(), .025); caja(2.1, .07, .17, (0, -.67, .5), ESM(AMAR), .015)
    for i in range(5): caja(.17, .09, .165, (-.84 + .42 * i, -.675, .502), ESM('#53616F'), .005, (0, 28, 0))
@icono
def zona():
    c = ESM(TEJA); caja(2.1, 2.1, .1, (0, 0, 0), YESO(), .03)
    for k in range(4):
        for i in range(3): u = -.72 + .72 * i; x, y = ((u, -.9), (.9, u), (u, .9), (-.9, u))[k]; caja(*((.42, .12) if k % 2 == 0 else (.12, .42)), .06, (x, y, .08), c, .02)
    for x in (-.3, .3): cil(.045, .7, (x, .1, .45), METAL(), b=.01)
    caja(1.15, .12, .56, (0, .06, .62), c, .06); caja(.72, .05, .1, (0, -.02, .94), BLANCO(), .02); caja(.44, .05, .1, (-.14, -.02, .76), BLANCO(), .02)

# ---------- aberturas ----------
@icono
def puerta():
    w, h, m = 1.08, 1.9, .15; placa([(-w / 2 - m, 0), (-w / 2, 0), (-w / 2, h), (w / 2, h), (w / 2, 0), (w / 2 + m, 0), (w / 2 + m, h + m), (-w / 2 - m, h + m)], .34, BLANCO(), b=.03); caja(w + .56, .62, .08, (0, -.05, -.081), HORMIGON(), .02)
    caja(1.02, .02, 1.6, (-.39, .63, 0), mat('adentro', '#FFDF9E', .8, luz=.9), .001); caja(1.1, .48, .03, (-.33, .4, -.03), MADERAC('x'), .001); hoja(w - .04, h - .04, (-w / 2 + .03, -.08, .015), (0, 0, 25))   # del otro lado, un cuarto con la luz prendida
@icono
def ventana():
    w, h, m = 1.6, 1.36, .17; caja(w + .04, .05, h + .04, (0, .02, m - .02), VIDRIO(), .005); marco(w, h, m, .3, BLANCO()); caja(.13, .22, h, (0, 0, m), BLANCO(), .02); caja(w + .7, .56, .14, (0, -.08, -.142), ESM('#D9A24A'), .03); r = mat('reflejo', '#EAF7FF', .1, capa=1)
    for x, z, k in ((-.7, .3, .62), (-.44, .3, .4), (.22, .82, .52)): placa([(0, 0), (.14, 0), (.14 + k * .72, k), (k * .72, k)], .02, r, (x, -.012, z), b=.001)
@icono
def paso():
    w, h, a = 1.0, 1.42, 1.0; placa([(-a, 0), (-w / 2, 0)] + arco(w / 2, 180, 0, 16, 0, h - w / 2) + [(w / 2, 0), (a, 0), (a, 1.8), (-a, 1.8)], .46, YESO(), b=.02); caja(2 * a, .46, .09, (0, 0, 1.801), ESM(TEJA), .015); caja(w - .01, 1.0, .06, (0, -.1, -.02), MADERAC('y'), .01)
@icono
def porton():
    w, h, a = 1.56, 1.2, 1.05; placa([(-a, 0), (-w / 2, 0), (-w / 2, h), (w / 2, h), (w / 2, 0), (a, 0), (a, 1.7), (-a, 1.7)], .4, YESO(), b=.02); caja(2 * a + .1, .5, .1, (0, 0, 1.701), ESM('#D9A24A'), .02); caja(w + .02, .03, h, (0, .16, 0), mat('fondo', '#46525F', .8), .001); caja(.3, .07, .06, (0, -.09, .45), GRAFITO(), .015)
    for i in range(4): caja(w - .02, .09, .2, (0, -.02, .4 + i * .205), METAL(), .03)

# ---------- techos y pisos ----------
@icono
def techo(): cuerpo(); dosaguas(.72, PZ())
@icono
def tdos():
    cuerpo(); dosaguas(.72, PZ()[0], filas=1)
    for i in range(7): caja(.07, 1.12, .05, (-.84 + .28 * i, -.43, 1.1), PZ()[1], .02, (36.5, 0, 0))
@icono
def tplano():
    cuerpo(.8); caja(1.86, 1.56, .12, (0, 0, .801), PZ()[1], .025); placa([(-.93, -.78), (.93, -.78), (.93, .78), (-.93, .78)], .15, PZ()[0], (0, 0, .996), (-90, 0, 0), .025, ([(-.8, -.65), (.8, -.65), (.8, .65), (-.8, .65)],)); caja(1.62, 1.32, .02, (0, 0, .921), HORMIGON(), .002)
@icono
def tuna():
    placa([(-.6, 0), (.6, 0), (.6, 1.34), (-.6, .7)], 1.5, YESO(), rot=(0, 0, 90), b=.015); caja(.3, .06, .46, (-.38, -.6, 0), MADERA('z'), .015); caja(.36, .05, .28, (.3, -.6, .24), VIDRIO(), .01)
    n = len(OBJ); caja(1.9, 1.72, .1, (0, 0, 0), PZ()[1], .025); [caja(.08, 1.72, .06, (-.84 + .28 * i, 0, .1), PZ()[0], .02) for i in range(7)]; juntos(n, (28, 0, 0), (0, -.02, 1.03))
@icono
def tcuatro(): cuerpo(); faldon((.36, .02), (1.0, .86), .721, 1.5, PZ()[0]); cil(.07, .74, (0, 0, 1.52), PZ()[1], 'x', .02)
@icono
def tejas(): cuerpo(); dosaguas(.72, TJ())
@icono
def tejascuatro(): cuerpo(); faldon((.36, .02), (1.0, .86), .721, 1.5, TJ()[0]); cil(.07, .74, (0, 0, 1.52), TJ()[1], 'x', .02)
@icono
def tlosa(): cuerpo(.8); caja(1.9, 1.6, .24, (0, 0, .801), HORMIGON(), .035); caja(1.98, 1.68, .07, (0, 0, .86), mat('canto', '#A8A69F', .8), .02)
@icono
def piso():
    caja(2.1, 2.1, .16, (0, 0, 0), HORMIGON(), .025); T = ['#E0AE70', '#CF9553', '#EBC18B', '#D6A162']
    for i in range(3): caja(.97, .3, .09, (-.5, -1 + (i + .5) / 3, .15), mat(f't{i}', T[i], .4, capa=.3), .015); caja(.97, .3, .09, (.5, (i + .5) / 3, .15), mat(f't{i + 1}', T[i + 1], .4, capa=.3), .015)
    for i in range(2):
        for j in range(2): caja(.47, .47, .09, (.25 + .5 * i, -.75 + .5 * j, .15), ESM('#C9D3DC') if (i + j) % 2 else PZ()[0], .02); caja(.47, .47, .09, (-.75 + .5 * i, .25 + .5 * j, .15), ESM('#C9D3DC') if (i + j) % 2 == 0 else PZ()[0], .02)
@icono
def pelar():
    a, f, e, y, t = .85, .68, .16, YESO(), ESM(TEJA); caja(2 * a, 2 * f, .08, (0, 0, 0), MADERAC('x'), .015); P, H = [(-a, -f), (a, -f), (a, f), (-a, f)], [(-a + e, -f + e), (a - e, -f + e), (a - e, f - e), (-a + e, f - e)]
    placa(P, .46, y, (0, 0, .31), (-90, 0, 0), .012, (H,)); placa(P, .08, t, (0, 0, .582), (-90, 0, 0), .015, (H,)); n = len(OBJ); dosaguas(0, PZ(), .98, .84, .6, 4); juntos(n, (0, 0, 0), (0, 0, 1.14))

# ---------- terreno y verde ----------
@icono
def arbol():
    torno([(.0, 0), (.92, 0), (.98, .08), (.9, .16), (.0, .19)], ESM('#7DAE5C')); cil(.13, .95, (0, 0, .6), MADERA('z'), r2=.09); copa(((0, 0, 1.56, .6), (-.44, -.1, 1.3, .4), (.44, .02, 1.34, .42), (.06, -.34, 1.2, .38), (-.06, .1, 1.98, .4)), ('#4E8F45', '#5F9E4F', '#437D3C'))
@icono
def vista():
    losa(redondo(2.2, 1.9, .3), .16, ESM('#7DAE5C'), 0, .04); caja(1.2, .95, .72, (-.08, .08, .15), BLANCO(), .02); caja(.27, .06, .46, (-.36, -.4, .15), MADERA('z'), .015); caja(.36, .05, .27, (.2, -.4, .4), VIDRIO(), .01); caja(.2, .2, .6, (.3, .26, 1.1), LAD(1), .02)
    n = len(OBJ); dosaguas(0, TJ(), .76, .7, .56, 4); juntos(n, (0, 0, 0), (-.08, .08, .86)); cil(.05, .3, (.84, -.5, .28), MADERA('z')); copa(((.84, -.5, .58, .25),), ('#4E8F45',)); caja(.26, .53, .03, (-.37, -.68, .155), HORMIGON(), .005)

# ---------- muebles y luces ----------
@icono
def sillon():
    c, d = TELA('#944664'), TELA('#AE6080')
    for x in (-.66, .66):
        for y in (-.4, .42): cil(.05, .2, (x, y, .1), MADERA('z'), r2=.07)
    caja(1.5, 1.05, .34, (0, 0, .18), c, .08); caja(1.06, .92, .26, (0, -.1, .5), d, .1); caja(1.5, .34, 1.15, (0, .42, .3), c, .13, (-7, 0, 0)); caja(1.0, .24, .66, (0, .2, .7), d, .11, (-9, 0, 0))
    for x in (-.72, .72): caja(.34, 1.1, .66, (x, -.03, .2), c, .13)
@icono
def lampara():
    torno([(.0, 0), (.5, 0), (.52, .06), (.46, .12), (.0, .14)], LATON()); cil(.05, 1.1, (0, 0, .65), LATON(), b=.01); torno([(.86, .0), (.88, .03), (.52, .92), (.49, .92), (.83, .03)], mat('pantalla', '#FFCB4A', .6, luz=.22), (0, 0, 1.0)); torno([(0, .86), (.5, .86)], mat('foco', '#FFF3CF', .5, luz=1.6), (0, 0, 1.0))

# ---------- red, equipos y seguridad ----------
@icono
def camara():
    b = BLANCO(); n = len(OBJ); caja(.62, 1.35, .56, (0, 0, 0), b, .16); caja(.74, 1.62, .1, (0, -.1, .58), b, .045); cil(.25, .1, (0, -.7, .28), GRAFITO(), 'y', .03); cil(.18, .06, (0, -.76, .28), mat('lente', '#2A5BB8', .05, capa=1), 'y', .02); esf(.055, (-.06, -.79, .35), mat('brillo', '#EAF2FF', .1, luz=.8)); juntos(n, (13, 0, -27), (-.12, -.1, .92))
    tubo([(-.1, .02, 1.0), (-.1, .06, .55), (.36, .4, .46)], .1, CHAPA()); caja(.7, .14, .86, (.4, .46, .04), CHAPA(), .05); cil(.05, .03, (.62, .38, .75), ESM(ROJO), 'y', .01)
@icono
def campos():
    for r0, r1, c in ((.14, .9, VERDE), (.94, 1.5, AMAR), (1.54, 2.05, NARA)): losa(arco(r1, -118, -32, 20) + arco(r0, -32, -118, 20), .09, ESM(c), 0, .02)
    n = len(OBJ); caja(.36, .74, .34, (0, 0, 0), BLANCO(), .1); caja(.44, .9, .07, (0, -.05, .35), BLANCO(), .03); cil(.14, .08, (0, -.39, .17), GRAFITO(), 'y', .02); juntos(n, (10, 0, 15), (0, 0, .78)); cil(.06, .82, (0, .02, .41), CHAPA()); cil(.22, .06, (0, .02, .03), CHAPA())
@icono
def wifi():
    torno([(.0, 0), (.86, 0), (.95, .07), (.93, .17), (.8, .25), (.0, .29)], BLANCO(), b=.01); torno([(.3, .285), (.42, .28), (.42, .3), (.3, .305)], LED('#3D8BFF', 1.1))
    for r in (.5, .86, 1.22): placa(arco(r + .085, 45, 135, 18) + arco(r - .085, 135, 45, 18), .2, ESM(AZUL), (0, 0, .42), (0, 0, 33), .05)
@icono
def rack():
    g = ESM('#718396'); caja(1.1, .95, .1, (0, 0, .06), g, .02); caja(1.1, .95, .1, (0, 0, 2.0), g, .02); caja(1.0, .05, 1.9, (0, .42, .12), mat('fondo', '#46525F', .8), .01); caja(.06, .74, 1.82, (.5, 0, .17), ESM('#8697A8'), .01)
    for x in (-.5, .5):
        for y in (-.42, .42): caja(.1, .1, 1.86, (x, y, .15), g, .02)
    for z, h, c, k in ((.2, .3, '#7D8B99', 1), (.56, .2, '#DDE3E8', 3), (.82, .2, '#DDE3E8', 3), (1.1, .2, AZUL, 0), (1.38, .2, '#DDE3E8', 3), (1.66, .24, '#7D8B99', 1)):
        caja(.88, .78, h, (0, -.06, z), ESM(c), .02)
        if k == 3: [caja(.075, .03, .085, (-.33 + .12 * i, -.455, z + .055), GRAFITO(), .005) for i in range(5)]
        for i in range(2): cil(.028, .02, (.31 + .08 * i, -.46, z + h / 2), LED(), 'y', .004)
@icono
def switch():
    caja(2.1, 1.0, .54, (0, 0, 0), PLATA(), .06); caja(1.98, .04, .44, (0, -.5, .05), mat('frente', '#46525F', .5), .01); caja(.28, .05, .3, (-.8, -.52, .12), ESM(AZUL), .03)
    for i in range(6):
        for j in range(2): caja(.15, .05, .13, (-.5 + .21 * i, -.52, .1 + .19 * j), mat('boca', '#EDC25A', .4), .01)
    for i in range(3): cil(.034, .03, (.86, -.53, .14 + .13 * i), LED(), 'y', .005)
@icono
def fibra():
    c = ESM(AMAR); P = [(math.cos(math.radians(a)), math.sin(math.radians(a)), .14 + (a + 30) / 360 * .27) for a in range(-30, 1021, 15)]; tubo(P, .135, c)
    x, y, z = P[-1]; tubo([(x, y, z), (x + .28, y + .02, z + .06), (x + .5, y - .22, z + .1)], .1, c); caja(.2, .5, .2, (x + .52, y - .46, z), ESM(AZUL), .04); cil(.05, .2, (x + .52, y - .78, z + .1), BLANCO(), 'y')
@icono
def sensor():
    n = len(OBJ); torno([(.0, 0), (.95, 0), (1.0, .08), (1.0, .2), (.9, .27), (.0, .28)], BLANCO(), b=.01); torno([(.66, .28), (.64, .5), (.52, .62), (.0, .66)], BLANCO(), b=.01); torno([(.7, .27), (.72, .36), (.66, .37)], ESM('#73869A')); cil(.1, .06, (.52, -.6, .28), LED('#F0362B', .5), b=.02)
    [caja(.34, .06, .05, (math.cos(math.radians(a)) * .4, math.sin(math.radians(a)) * .4, .625), CHAPA(), .015, (0, 0, a)) for a in range(0, 360, 60)]; juntos(n, (48, 0, 0), (0, 0, .4))
@icono
def acceso():
    caja(.92, .3, 1.62, (-.2, .1, 0), ESM('#6A7D90'), .1); placa(arco(.29, 0, 350, 30), .05, LED('#3CCB78', .7), (-.2, -.06, 1.08), huecos=(arco(.2, 0, 350, 30),), b=.01); [cil(.05, .04, (-.42 + .22 * i, -.06, .5 - .2 * j), PLATA(), 'y', .01) for i in range(3) for j in range(2)]
    n = len(OBJ); placa(redondo(1.12, .74, .1), .05, BLANCO(), b=.015); caja(1.12, .055, .17, (0, 0, .12), ESM(ROJO), .005); caja(.28, .06, .3, (-.32, 0, -.25), CHAPA(), .02); juntos(n, (-14, -18, 14), (.42, -.42, .62))
@icono
def escudo():
    P = [(0, 2.1), (.35, 1.95), (.92, 1.82)] + [(.92 * math.cos(math.radians(a)) ** .8, 1.05 - 1.05 * math.sin(math.radians(a))) for a in range(0, 90, 10)] + [(0, 0)]; Q = P + [(-x, z) for x, z in P[-2:0:-1]]
    placa(Q, .34, METAL(), b=.05); placa([(x * .8, 1.08 + (z - 1.08) * .8) for x, z in Q], .42, ESM(ROJO), b=.03); placa([(-.42, 1.04), (-.24, 1.22), (-.08, 1.06), (.3, 1.44), (.48, 1.26), (-.08, .7)], .52, BLANCO(), b=.03)

# ---------- logística, personas y vehículos ----------
@icono
def contenedor():
    c, d = ESM(NARA), ESM('#D96A1C'); caja(2.3, .94, .98, (0, 0, .06), c, .02); [caja(.1, .06, .76, (-1.0 + .2 * i, -.48, .17), c, .025) for i in range(11)]; [caja(2.36, 1.0, .13, (0, 0, z), d, .02) for z in (0, .97)]
    [caja(.13, .13, .9, (x, y, .1), d, .02) for x in (-1.12, 1.12) for y in (-.44, .44)]; [cil(.03, .84, (1.18, y, .55), METAL()) for y in (-.28, -.1, .1, .28)]; [caja(.05, .16, .05, (1.21, y, .5), METAL(), .01) for y in (-.19, .19)]
@icono
def camion():
    c = ESM(NARA); caja(1.5, .92, 1.05, (-.42, 0, .42), BLANCO(), .04); caja(2.36, .8, .14, (0, 0, .28), ESM('#53616F'), .03); placa([(0, 0), (.72, 0), (.72, .42), (.5, .9), (0, .9)], .9, c, (.42, 0, .32), b=.07); placa([(.18, .47), (.63, .47), (.47, .82), (.18, .82)], .93, mat('vidrioo', '#BFE3F7', .06, capa=1), (.42, 0, .32), b=.02)
    caja(1.2, .02, .2, (-.42, -.465, .84), c, .005); [rueda(x, y, .25) for x in (-.88, -.32, .8) for y in (-.4, .4)]; [caja(.05, .2, .1, (1.15, y, .4), LED('#FFF3CF', .8), .01) for y in (-.28, .28)]
@icono
def auto():
    placa([(-1.08, .3), (-1.12, .62), (-1.0, .78), (-.72, .84), (-.38, 1.22), (.34, 1.24), (.66, .84), (1.02, .72), (1.14, .55), (1.1, .3)], .98, ESM(PETR), b=.09); v = mat('vidrioo', '#BFE3F7', .06, capa=1)
    placa([(-.6, .85), (-.34, 1.13), (-.04, 1.15), (-.04, .85)], 1.01, v, b=.02); placa([(.05, .85), (.05, 1.15), (.28, 1.15), (.52, .85)], 1.01, v, b=.02); caja(.05, .78, .3, (.51, 0, .85), v, .02, (0, -39, 0)); [rueda(x, y, .27, .2) for x in (-.64, .66) for y in (-.42, .42)]; [caja(.06, .22, .13, (1.1, y, .5), LED('#FFF3CF', .8), .02) for y in (-.32, .32)]
PIEL, PELO = lambda: mat('piel', '#E0A67E', .6, brillo=.3), lambda: mat('pelo', '#5A4030', .7)
@icono
def caminar():
    fundido([((0, 0, 1.12), (0, 0, 1.52), .27, .3), ((0, -.3, 1.58), (-.3, -.36, 1.24), .12, .1), ((0, .3, 1.58), (.32, .34, 1.26), .12, .1), ((-.3, -.36, 1.24), (-.2, -.36, .98), .1, .085), ((.32, .34, 1.26), (.52, .34, 1.36), .1, .085)], TELA(PETR), .035, 5)
    fundido([((0, -.13, 1.0), (.36, -.14, .62), .17, .135), ((.36, -.14, .62), (.4, -.14, .2), .135, .105), ((0, .13, 1.0), (-.18, .14, .58), .17, .135), ((-.18, .14, .58), (-.56, .14, .3), .135, .105)], TELA('#5B6E84'), .035, 4)
    fundido([((.4, -.14, .1), (.62, -.14, .08), .12, .1)], BLANCO(), .03, 3); fundido([((-.62, .14, .24), (-.52, .14, .06), .12, .1)], BLANCO(), .03, 3); esf(.085, (-.2, -.36, .93), PIEL()); esf(.085, (.56, .34, 1.38), PIEL()); cil(.1, .2, (0, 0, 1.84), PIEL())
    esf(.27, (.02, 0, 2.08), PIEL(), (.95, .92, 1.05)); esf(.285, (-.03, 0, 2.13), PELO(), (.98, 1, .92)); juntos(0, (0, 0, -14))
@icono
def persona():
    torno([(0, 0), (.98, 0), (1.02, .06), (1.0, .34), (.9, .6), (.7, .8), (.42, .95), (.22, 1.03), (0, 1.05)], TELA(PETR), b=.02).scale = (1, .66, 1); torno([(.2, 0), (.27, .05), (.24, .13), (.17, .14)], BLANCO(), (0, 0, .98)); cil(.17, .3, (0, 0, 1.2), PIEL()); esf(.46, (0, 0, 1.68), PIEL(), (.92, .92, 1.04)); esf(.49, (0, .07, 1.77), PELO(), (.95, .92, .95))

# ---------- elegir, mover y herramientas ----------
@icono
def mano():   # guante de trabajo: dedos largos y separados, muñeca fina y puño de color
    P = [((-.13, 0, .55), (-.2, 0, .98), .24, .22), ((.11, 0, .55), (.2, 0, .98), .22, .21), ((0, 0, .5), (0, 0, .9), .25, .28)]
    for x, l, a in ((-.33, .72, -15), (-.115, .88, -4.5), (.115, .84, 5.5), (.33, .64, 17)): s, k = math.sin(math.radians(a)), math.cos(math.radians(a)); P.append(((x * .8, 0, .98), (x + s * l, -.02, 1.04 + k * l), .115, .092))
    P += [((-.2, -.04, .6), (-.62, -.1, .96), .15, .115), ((-.62, -.1, .96), (-.8, -.1, 1.22), .115, .095)]; o = fundido(P, TELA('#F4CE94'), .024, 4); o.scale = (1.1, .74, 1)
    torno([(.3, 0), (.38, .02), (.41, .08), (.35, .44), (.28, .48)], ESM(AZUL), (0, 0, .0), b=.02).scale = (1, .74, 1); torno([(.34, 0), (.385, .02), (.385, .09), (.34, .11)], TELA('#F8F1E4'), (0, 0, .4)).scale = (1, .74, 1); juntos(0, (0, 8, 26))
@icono
def varias():
    c = ESM(AZUL)
    for k in range(4):
        for i in range(2): u = -.5 + i; x, y = ((u, -1), (1, u), (u, 1), (-1, u))[k]; caja(*((.62, .19) if k % 2 == 0 else (.19, .62)), .14, (x, y, 0), c, .04)
    caja(.86, .86, .86, (-.36, .3, .0), ESM(NARA), .06)
    P = [(0, 0), (0, -1.12), (.26, -.88), (.43, -1.26), (.62, -1.18), (.45, -.8), (.8, -.8)]; n = len(OBJ); placa(P, .15, GRAFITO(), b=.02); placa([(.075, -.17), (.075, -.93), (.27, -.75), (.45, -1.14), (.51, -1.11), (.34, -.72), (.61, -.72)], .2, BLANCO(), b=.01); juntos(n, (-16, 0, 33), (.1, -.72, 1.4), 1.2)
@icono
def pintar():
    n = len(OBJ); cil(.33, 1.3, (0, 0, 1.5), TELA(VIOL), 'x', .07); [cil(.2, .07, (x, 0, 1.5), METAL(), 'x', .02) for x in (-.68, .68)]
    tubo([(.7, 0, 1.5), (.95, 0, 1.5), (.95, 0, 1.0), (.88, 0, .92), (.08, 0, .92), (0, 0, .84), (0, 0, .6)], .06, METAL(), suave=False); torno([(.0, 0), (.12, .0), (.16, .08), (.12, .3), (.155, .52), (.12, .64), (0, .66)], ESM(NARA), (0, 0, -.04)); juntos(n, (0, 26, 0), (-.35, 0, .12))
@icono
def balde():
    torno([(.0, 0), (.62, 0), (.66, .04), (.8, 1.3), (.74, 1.3), (.7, 1.1), (0, 1.1)], ESM('#C3CDD7'), b=.01); torno([(.79, 1.26), (.85, 1.29), (.85, 1.37), (.76, 1.39), (.74, 1.3)], ESM('#AEBAC6'), tapas=False); torno([(0, .0), (.72, 0), (.72, -.05), (0, -.05)], ESM(VIOL), (0, 0, 1.27)); torno([(.71, .0), (.735, .03), (.735, .42), (.71, .45)], ESM('#AEBAC6'), (0, 0, .5), tapas=False); tubo([(-.8, 0, 1.16), (-.7, -.3, 1.95), (0, -.5, 2.2), (.7, -.3, 1.95), (.8, 0, 1.16)], .05, CHAPA())
    fundido([((-.2, -.76, 1.34), (-.2, -.72, .62), .15, .13), ((.06, -.8, 1.34), (.06, -.76, .95), .13, .12), ((-.46, -.68, 1.34), (-.46, -.64, 1.0), .13, .11), ((-.5, -.62, 1.33), (.16, -.72, 1.33), .11, .11)], ESM(VIOL), .035, 4)
@icono
def pincel():
    n = len(OBJ); placa([(-.4, 0), (.4, 0), (.44, .72), (-.44, .72)], .34, TELA('#EBD9B4'), b=.05); placa([(-.38, -.18), (-.2, -.1), (0, -.22), (.2, -.12), (.38, -.2), (.42, .3), (.2, .38), (0, .28), (-.2, .36), (-.42, .28)], .4, ESM(VIOL), b=.05); caja(.98, .42, .36, (0, 0, .7), METAL(), .04); torno([(.0, 0), (.3, .0), (.2, .16), (.13, .4), (.155, .8), (.11, .98), (0, 1.0)], ESM(NARA), (0, 0, 1.04)).scale = (1, .75, 1); juntos(n, (0, 38, 0), (-.5, 0, .1))
@icono
def gotero():
    n = len(OBJ); torno([(.0, 0), (.07, .0), (.085, .16), (.2, .46), (.2, 1.0), (0, 1.0)], ESM(VIOL)); torno([(.2, 1.001), (.2, 1.3), (0, 1.3)], VIDRIO()); cil(.3, .2, (0, 0, 1.38), METAL(), b=.04); torno([(.2, 0), (.3, .1), (.33, .32), (.26, .56), (.12, .68), (0, .7)], ESM('#53616F'), (0, 0, 1.46)); juntos(n, (0, 42, 0), (-.72, 0, .46))
    torno([(0, 0), (.13, .05), (.17, .16), (.13, .3), (.05, .44), (0, .52)], ESM(VIOL), (-.86, 0, -.06))
@icono
def maza():
    ladrillos(1.3, 1, .02, .05, 0, esp=.66, lad=.7, alto=.42, junta=.07, semilla=4); [caja(s * 1.4, s, s * .8, (x, y, 0), LAD(int(r)), .02, (12, 8, r)) for x, y, r, s in ((.98, -.25, 30, .28), (-.98, -.25, 60, .22))]
    n = len(OBJ); cil(.105, 2.0, (0, 0, .95), MADERA('z'), b=.03); cil(.125, .5, (0, 0, .28), ESM(AZUL), b=.03); caja(1.0, .54, .56, (0, 0, 1.7), ESM('#8595A5'), .07); [caja(.13, .62, .64, (x, 0, 1.66), METAL(), .06) for x in (-.56, .56)]; caja(.22, .58, .6, (0, 0, 1.68), ESM(ROJO), .03); juntos(n, (0, 38, 0), (-1.12, 0, .4), 1.22)
@icono
def catalogo():
    w, f, h = 1.7, 1.25, .84
    for z in (0, .29, .58): [caja(w, .08, .24, (0, y, z), MADERAC('x'), .02) for y in (-f / 2, f / 2)]; [caja(.08, f - .1, .24, (x, 0, z), MADERAC('y'), .02) for x in (-w / 2 + .05, w / 2 - .05)]
    [caja(.15, .06, h, (x, -f / 2 - .07, 0), MADERA('z'), .02) for x in (-w / 2 + .06, w / 2 - .06)]; caja(w - .2, f - .2, .5, (0, 0, .02), mat('sombra', '#7A5630', .9), .01)
    cil(.045, 1.1, (.48, .1, 1.0), LATON()); torno([(.46, 0), (.48, .03), (.27, .5), (.25, .5), (.43, .03)], mat('pantalla', '#FFD15C', .6, luz=.4), (.48, .1, 1.36)); torno([(0, .47), (.26, .47)], mat('foco', '#FFF3CF', .5, luz=1.6), (.48, .1, 1.36)); torno([(.0, 0), (.24, 0), (.32, .44), (.0, .44)], ESM(TEJA), (-.42, .05, .5))
    copa(((-.42, .05, 1.32, .38), (-.7, 0, 1.16, .26), (-.16, 0, 1.16, .26), (-.44, -.18, 1.12, .24)), ('#4E8F45', '#5F9E4F', '#437D3C')); caja(.5, .3, .5, (.12, -.26, .62), ESM(AZUL), .05, (0, 0, 14))
@icono
def herramientas():
    c = ESM(ROJO); caja(2.0, .95, .78, (0, 0, 0), c, .06); caja(2.06, 1.0, .1, (0, 0, .74), ESM('#8595A5'), .03); placa([(-.96, 0), (.96, 0), (.74, .3), (-.74, .3)], .9, c, (0, 0, .841), b=.05); tubo([(-.42, 0, 1.1), (-.4, 0, 1.42), (.4, 0, 1.42), (.42, 0, 1.1)], .075, ESM('#53616F')); [caja(.24, .08, .28, (x, -.5, .62), METAL(), .03) for x in (-.56, .56)]; caja(.5, .04, .2, (0, -.48, .28), BLANCO(), .02)

# ---------- acciones ----------
ACC = lambda: mat('accion', '#7090AF', .5, capa=.2)
def vuelta(d): placa([(x * d, z) for x, z in flecha([(-.12, .3)] + arco(.53, -90, 90, 16, .28, .83) + [(-.5, 1.36)], .36, 2.5, 1.5)], .4, ACC(), b=.06)
@icono
def deshacer(): vuelta(1)
@icono
def rehacer(): vuelta(-1)
@icono
def girar(): losa(flecha(arco(1.0, -75, 200, 40), .3, 2.3, 1.45), .2, ESM(NARA), 0, .05); caja(.78, .78, .78, (0, 0, .02), BLANCO(), .05)
@icono
def duplicar(): caja(1.1, 1.1, 1.1, (-.36, .36, .18), ESM('#A9C8F2'), .07); caja(1.1, 1.1, 1.1, (.36, -.36, 0), ESM(AZUL), .07)
@icono
def enfocar():
    for sx, sz in ((1, 1), (-1, 1), (1, -1), (-1, -1)): placa([(sx * (-1 + x), 1 + sz * (-1 + z)) for x, z in ((0, 0), (.62, 0), (.62, .2), (.2, .2), (.2, .62), (0, .62))], .3, ACC(), b=.045)
    esf(.37, (0, 0, 1), ESM(NARA))
@icono
def borrar(): tacho(ROJO)
@icono
def restaurar(): tacho(VERDE, -24, 1.5); placa(flecha([(0, 0), (0, .62)], .3, 2.3, 1.5), .26, ESM(VERDE), (.92, -.42, .5), (0, 0, 33), .05)
def candado_(c, sube): tubo([(-.42, 0, .9), (-.42, 0, 1.4 + sube), (-.3, 0, 1.72 + sube), (0, 0, 1.86 + sube), (.3, 0, 1.72 + sube), (.42, 0, 1.4 + sube), (.42, 0, .9 if not sube else 1.42)], .13, METAL()); caja(1.4, .62, 1.12, (0, 0, 0), ESM(c), .13); cil(.15, .06, (0, -.32, .66), ESM('#53616F'), 'y', .01); caja(.13, .06, .32, (0, -.32, .3), ESM('#53616F'), .02)
@icono
def candado(): candado_(AMAR, 0)
@icono
def abierto(): candado_(VERDE, .26)
@icono
def guardar():
    placa([(-.95, 0), (.95, 0), (.95, 1.55), (.62, 1.88), (-.95, 1.88)], .24, ESM(AZUL), b=.04); caja(1.3, .06, .82, (0, -.12, .08), BLANCO(), .02); [caja(.9 - .25 * i, .04, .09, (-.12 * i, -.155, .56 - .24 * i), ESM('#A9C8F2'), .01) for i in range(2)]; caja(.98, .07, .6, (-.06, -.12, 1.27), METAL(), .02); caja(.22, .08, .42, (.18, -.14, 1.36), ESM('#53616F'), .01)
@icono
def editar():
    n = len(OBJ); cil(.2, 1.3, (0, 0, 1.12), ESM(AMAR), v=6, b=.02); torno([(.0, 0), (.055, .13), (.0, .13)], GRAFITO()); torno([(.055, .131), (.2, .48), (0, .48)], MADERAC('z')); cil(.215, .2, (0, 0, 1.84), METAL(), b=.03); cil(.2, .26, (0, 0, 2.04), ESM('#EE8E98'), b=.07); juntos(n, (0, 40, 0), (-.8, 0, 0))
@icono
def ajustes():
    placa(redondo(2.0, 1.7, .22, 0, .85), .26, BLANCO(), b=.04)
    for z, x, c in ((1.33, .4, AZUL), (.85, -.38, NARA), (.37, .16, VERDE)): caja(1.5, .05, .11, (0, -.13, z - .055), ESM('#A9B5C1'), .02); cil(.21, .2, (x, -.2, z), ESM(c), 'y', .05)
@icono
def engranaje():
    P = [(r * math.cos(math.radians(45 * i + d)), 1 + r * math.sin(math.radians(45 * i + d))) for i in range(8) for r, d in ((.74, -13), (1.0, -9), (1.0, 9), (.74, 13))]; placa(P, .44, ESM('#8595A5'), b=.05, huecos=(arco(.34, 0, 348, 28, 0, 1),)); placa(arco(.5, 0, 350, 30, 0, 1), .56, ESM(NARA), b=.04, huecos=(arco(.26, 0, 348, 28, 0, 1),))
@icono
def regla():
    placa(redondo(1.35, 1.35, .3, -.35, .7), .66, ESM(AMAR), b=.07); cil(.42, .05, (-.35, -.35, .74), ESM('#53616F'), 'y', .015); cil(.24, .06, (-.35, -.37, .74), ESM(AMAR), 'y', .015); caja(1.2, .36, .045, (.86, 0, .06), mat('cinta', '#FFF2C4', .5), .01); [caja(.035, .36 if i % 2 else .2, .012, (.42 + .19 * i, 0 if i % 2 else -.08, .1), GRAFITO(), .002) for i in range(5)]; caja(.05, .42, .3, (1.45, 0, -.08), METAL(), .01)
@icono
def imagen():
    marco(1.7, 1.2, .16, .22, MADERA('x')); caja(1.74, .04, 1.24, (0, .04, .14), ESM('#8CC7EA'), .005); cil(.19, .06, (.42, 0, 1.02), ESM(AMAR), 'y', .02); placa([(-.85, .16), (.5, .16), (-.2, .9)], .07, ESM(VERDE), b=.01); placa([(-.1, .16), (.85, .16), (.85, .5), (.52, .68)], .1, ESM('#7DAE5C'), (0, -.01, 0), b=.01)
@icono
def foto():
    c = ESM('#4A5764'); caja(2.05, .74, 1.24, (0, 0, 0), c, .16); caja(2.07, .755, .3, (0, 0, .3), ESM('#2E3841'), .02); caja(.86, .6, .26, (.02, 0, 1.2), c, .09); cil(.17, .12, (-.7, 0, 1.28), ESM(ROJO), b=.03); caja(.36, .04, .17, (.7, -.375, .92), mat('flash2', '#FFF4DA', .15, capa=1, luz=.7), .03)
    cil(.56, .24, (0, -.46, .6), METAL(), 'y', .04); cil(.48, .3, (0, -.5, .6), GRAFITO(), 'y', .04); cil(.35, .3, (0, -.54, .6), mat('lente2', '#2A5BB8', .05, capa=1), 'y', .05); esf(.09, (-.12, -.7, .73), mat('brillo2', '#EAF2FF', .1, luz=.8), (1, .3, 1))
@icono
def traerplano():
    c = mat('azulplano', '#2E6FC9', .7); b = mat('linea', '#F4F9FF', .6, luz=.15); caja(2.2, 1.75, .06, (0, 0, 0), c, .01); cil(.15, 1.78, (1.12, 0, .13), c, 'y', .01); cil(.09, 1.8, (1.12, 0, .13), b, 'y', .005)
    [caja(w, d, .02, (x, y, .055), b, .003) for x, y, w, d in ((-.5, -.62, .95, .06), (-.94, -.3, .06, .7), (.4, -.62, .5, .06))]
    [caja(w, d, h, (x, y, .06), YESO() if h > .3 else MADERAC('x'), .015) for x, y, w, d, h in ((-.08, .62, 1.78, .13, .62), (-.9, .22, .13, .7, .62), (.76, .12, .13, .9, .62), (.02, .2, .12, .72, .62), (-.44, .2, .8, .72, .05), (.4, .2, .66, .72, .05))]; caja(.36, .15, .3, (-.42, .62, .28), VIDRIO(), .01); caja(.36, .15, .3, (.4, .62, .28), VIDRIO(), .01)
@icono
def toma(): EQUIPOS['plaqueta']()
@icono
def doc():
    placa(redondo(1.5, 1.95, .12, 0, .97), .13, MADERA('z'), b=.025); placa(redondo(1.24, 1.62, .04, 0, .86), .05, BLANCO(), (0, -.09, 0), b=.01); caja(.62, .16, .24, (0, -.1, 1.72), METAL(), .05); [caja(w, .03, .1, (x, -.12, z), ESM(c), .01) for w, x, z, c in ((.52, -.26, 1.28, AZUL), (.92, 0, 1.0, '#A9B5C1'), (.92, 0, .74, '#A9B5C1'), (.6, -.16, .48, '#A9B5C1'))]
@icono
def capas(): [losa(redondo(1.9, 1.9, .16), .15, ESM(c), i * .5, .035) for i, c in enumerate((VERDE, '#EDEAE3', AZUL))]
@icono
def grilla(): caja(2.16, 2.16, .16, (0, 0, 0), ESM(AZUL), .03); [caja(.56, .56, .12, (-.69 + .69 * i, -.69 + .69 * j, .13), ESM('#C6D2DE'), .03) for i in range(3) for j in range(3)]
@icono
def paredes(): [(caja(.7, .5, h, (-.74 + .74 * i, 0, 0), YESO(), .015), caja(.7, .5, .1, (-.74 + .74 * i, 0, h + .001), ESM(TEJA), .02)) for i, h in enumerate((1.55, .82, .2))]
@icono
def plano():
    n = len(OBJ); c = mat('azulplano', '#2E6FC9', .7); b = mat('linea', '#F4F9FF', .6, luz=.15); caja(2.0, 1.55, .05, (0, 0, 0), c, .01); cil(.17, 1.58, (1.02, 0, .15), c, 'y', .01); cil(.1, 1.6, (1.02, 0, .15), b, 'y', .005)
    for i, (x, y, w, d) in enumerate(((-.12, .56, 1.51, .08), (-.12, -.56, 1.51, .08), (-.83, 0, .08, 1.03), (.59, 0, .08, 1.03), (-.1, .25, .08, .53), (-.5, -.06, .57, .08), (.38, -.1, .34, .08))): caja(w, d, .02 + .001 * i, (x, y, .045), b, .003)
    juntos(n, (24, 0, 0), (0, 0, .4))
@icono
def full():
    placa(redondo(2.2, 1.5, .12, 0, 1.0), .14, ESM('#53616F'), b=.03); placa(redondo(1.96, 1.26, .05, 0, 1.0), .17, ESM('#8CC7EA'), b=.01); cil(.09, .3, (0, .02, .16), ESM('#8595A5')); caja(.8, .44, .07, (0, .02, 0), ESM('#8595A5'), .03); [placa([(d * x, 1.0 + d * z) for x, z in flecha([(.12, .08), (.48, .32)], .13, 2.8, 1.5)], .24, BLANCO(), b=.01) for d in (1, -1)]
@icono
def ojo():
    A = arco(1.35, 41, 139, 22, 0, -.05); P = A + [(x, 1.68 - z) for x, z in A[::-1]][1:-1]; placa([(x * 1.06, .84 + (z - .84) * 1.24) for x, z in P], .3, ACC(), b=.06); placa([(x * .86, .84 + (z - .84) * .92) for x, z in P], .42, BLANCO(), b=.05); cil(.35, .12, (0, -.2, .84), ESM(AZUL), 'y', .03); cil(.17, .06, (0, -.27, .84), GRAFITO(), 'y', .02); esf(.07, (-.1, -.3, .95), mat('brillo', '#FFFFFF', .2, luz=1))
@icono
def play(): placa(arco(1.0, 0, 354, 60, 0, 1), .4, ESM(VERDE), b=.08); placa([(-.36, .46), (.6, 1.0), (-.36, 1.54)], .56, BLANCO(), b=.05)
@icono
def desarmar(): [caja(.98, .8, .82, (x, y, z), c, .05, (0, g, 0)) for x, y, z, c, g in ((-.62, 0, 0, YESO(), 0), (.62, 0, 0, ESM(TEJA), 0), (-.62, 0, 1.08, MADERAC('x'), 0), (.7, -.1, 1.22, YESO(), 14))]
@icono
def teclado():
    n = len(OBJ); caja(2.3, 1.25, .2, (0, 0, 0), ESM('#53616F'), .07)
    for j in range(3):
        for i in range(5 if j else 1): caja(.35 if j else 1.3, .3, .14, (-.82 + .41 * i if j else 0, -.38 + .38 * j, .17), ESM({(1, 2): AMAR, (4, 1): NARA}[(i, j)]) if (i, j) in ((1, 2), (4, 1)) else BLANCO(), .04)
    juntos(n, (18, 0, 0), (0, 0, .24))
@icono
def pisos():
    for i, c in enumerate(('#D3D9DF', AZUL, '#D3D9DF')): caja(1.7, 1.4, .14, (0, 0, i * .62), ESM(c), .025); [caja(.13, .13, .5, (x, y, i * .62 + .13), YESO() if i != 1 else ESM('#A9C8F2'), .01) for x in (-.74, .74) for y in (-.58, .58)]
    caja(1.7, 1.4, .14, (0, 0, 1.86), ESM('#D3D9DF'), .025)
@icono
def maqueta():
    caja(2.2, 1.7, .16, (0, 0, 0), MADERA('x'), .03); caja(1.1, .9, .7, (-.26, .16, .15), BLANCO(), .02); n = len(OBJ); dosaguas(0, BLANCO(), .7, .66, .5, 3); juntos(n, (0, 0, 0), (-.26, .16, .84)); caja(.62, .6, .46, (.62, -.2, .15), BLANCO(), .02); torno([(0, 0), (.24, .02), (.0, .62)], BLANCO(), (.78, .5, .26)); cil(.04, .2, (.78, .5, .2), BLANCO())
@icono
def edificio():
    caja(2.1, 1.35, .8, (0, 0, 0), PLATA(), .015); [caja(.05, .04, .74, (-.98 + .14 * i, -.68, .03), ESM('#C3CCD4'), .01) for i in range(15)]; caja(.8, .07, .6, (-.45, -.69, 0), ESM('#8595A5'), .01); [caja(.8, .09, .1, (-.45, -.7, .05 + .14 * i), METAL(), .02) for i in range(4)]; caja(.26, .08, .5, (.55, -.69, 0), ESM(AZUL), .015)
    n = len(OBJ); dosaguas(0, PZ()[0], 1.12, .82, .36, 1); [caja(.06, .9, .05, (-1.0 + .25 * i, -.41, .2), PZ()[1], .02, (20, 0, 0)) for i in range(9)]; juntos(n, (0, 0, 0), (0, 0, .8))
@icono
def etiqueta():
    n = len(OBJ); placa([(-.52, 0), (.52, 0), (.52, 1.25), (.24, 1.62), (-.24, 1.62), (-.52, 1.25)], .16, ESM(NARA), b=.04, huecos=(arco(.12, 0, 340, 18, 0, 1.33),)); [caja(.66, .04, .11, (0, -.085, z), BLANCO(), .015) for z in (.72, .46)]; tubo([(0, 0, 1.33), (.1, -.22, 1.62), (.42, -.1, 2.0), (.3, .1, 2.12), (.02, .16, 1.75), (0, .06, 1.38)], .045, mat('hilo', '#8595A5', .8)); juntos(n, (0, 34, 0), (-.5, 0, .1))

# ---------- hora y clima ----------
def sol(c, c2, r=.52, n=8, desde=0, hasta=360, z=1.0, largo=.3, esp=.36):
    cil(r, esp, (0, 0, z), ESM(c), 'y', .1)
    for i in range(n): a = desde + (hasta - desde) * i / (n if hasta - desde == 360 else n - 1); d = math.radians(a); caja(.17, .2, largo, (math.cos(d) * (r + .17), 0, z + math.sin(d) * (r + .17)), ESM(c2), .07, (0, 90 - a, 0))
def horizonte(c, c2): caja(2.3, .7, .44, (0, 0, 0), ESM(c), .08); caja(2.36, .76, .1, (0, 0, -.1), ESM(c2), .03)
@icono
def dia(): sol(AMAR, '#F59A23')
@icono
def manana(): sol('#F59A23', AMAR, .66, 5, 18, 162, .46, .3); horizonte('#7DBB62', '#5E9C4A')
@icono
def tarde(): sol('#EE6F5B', '#F2B34C', .66, 5, 18, 162, .46, .24); horizonte('#B65A86', '#8B3F6B')
@icono
def azul():
    A = arco(.62, 62, 298, 34, 0, 0); x, z = A[0]; cx = .34; an = math.degrees(math.atan2(z, x - cx)); placa([(px, pz + 1.16) for px, pz in A + arco(math.hypot(x - cx, z), 360 - an, an, 24, cx, 0)[1:-1]], .34, ESM('#DCE6F7'), (-.06, .04, 0), b=.08)
    [placa([(r * k * math.cos(math.radians(a + 72 * i)), r * k * math.sin(math.radians(a + 72 * i))) for i in range(5) for r, a in ((.26, 90), (.115, 126))], .16, ESM('#8FB4F5'), (sx, 0, sz), b=.025) for sx, sz, k in ((.62, 1.5, 1), (-.86, 1.5, .72))]; horizonte('#3D63C9', '#27418F')
@icono
def noche():
    A = arco(1.0, 55, 305, 40, 0, 1.0); x, z = A[0]; cx = .5; an = math.degrees(math.atan2(z - 1, x - cx)); placa(A + arco(math.hypot(x - cx, z - 1), 360 - an, an, 30, cx, 1.0)[1:-1], .42, ESM('#F6DE8E'), b=.09)
    placa([(r * math.cos(math.radians(a + 72 * i)), r * math.sin(math.radians(a + 72 * i))) for i in range(5) for r, a in ((.34, 90), (.15, 126))], .22, ESM('#8FB4F5'), (.66, 0, 1.2), b=.03)
@icono
def reloj():
    placa(arco(1.0, 0, 355, 60, 0, 1), .4, ACC(), b=.08); placa(arco(.8, 0, 355, 60, 0, 1), .46, BLANCO(), b=.02); [caja(.09, .05, .16, (math.sin(math.radians(a)) * .62, -.23, 1 + math.cos(math.radians(a)) * .62 - .08), ACC(), .01) for a in (0, 90, 180, 270)]
    caja(.13, .08, .56, (0, -.27, .98), ESM('#53616F'), .03); caja(.13, .08, .46, (0, -.271, 1.0), ESM(NARA), .03, (0, 115, 0)); cil(.1, .12, (0, -.28, 1), ESM('#53616F'), 'y', .02)
@icono
def buscar():   # la lupa: aro esmaltado, vidrio con su brillo y mango de madera con virola
    n = len(OBJ); c = arco(.92, 0, 354, 60, 0, 1.24); placa(c, .3, ESM(AZUL), b=.08, huecos=(arco(.66, 0, 354, 60, 0, 1.24),)); cil(.68, .1, (0, 0, 1.24), VIDRIO(), 'y', .02); placa(arco(.52, 105, 165, 14, 0, 1.24) + arco(.4, 165, 105, 14, 0, 1.24), .04, mat('brillo', '#EAF2FF', .1, luz=.8), (0, -.07, 0), b=.012)
    for r, h, d, m, b in ((.17, .3, 1.02, METAL(), .03), (.24, .82, 1.5, MADERA('z'), .1), (.25, .1, 1.14, LATON(), .03)): cil(r, h, (d * .7071, 0, 1.24 - d * .7071), m, rot=(0, 135, 0), b=b)
    juntos(n, (0, 0, 0), (-.24, 0, .06))
@icono
def nubes(): nube(ESM('#C3D0DD'))
@icono
def lluvia(): nube(ESM('#9FB2C6'), 1, (0, 0, .62)); [torno([(0, 0), (.13, .05), (.17, .15), (.12, .3), (.05, .44), (0, .54)], ESM(AZUL), (x, 0, z)) for x, z in ((-.55, .0), (.08, -.16), (.7, .02))]
@icono
def niebla(): nube(ESM('#C3D0DD'), 1, (0, 0, .78)); [fundido([((a, 0, z), (b, 0, z), .1, .1)], ESM('#9FB2C6'), .03, 2) for a, b, z in ((-.8, .55, .5), (-.45, .95, .2), (-.75, .3, -.1))]
@icono
def tiempo(): sol(AMAR, '#F59A23', .5, 8); juntos(0, (0, 0, 0), (.42, .55, .52)); nube(ESM('#CDD8E2'), 1.0, (-.15, 0, 0))
@icono
def estrella(): placa([(r * math.cos(math.radians(a + 72 * i)), 1 + r * math.sin(math.radians(a + 72 * i))) for i in range(5) for r, a in ((1.05, 90), (.5, 126))], .5, ESM(AMAR), b=.12)

# ---------- equipos, uno por uno (para los relevamientos de Olumi; salen sueltos, no van en la lámina del editor) ----------
EQUIPOS = {}
def equipo(f): EQUIPOS[f.__name__.rstrip('_')] = f; return f
LENTE, HUMO = lambda: mat('lente', '#2A5BB8', .05, capa=1), lambda: mat('humo', '#26303A', .06, capa=1, brillo=.9)
def ojo_de(x, y, z, r=.2, eje='y'): cil(r, .1, (x, y, z), GRAFITO(), eje, .03); cil(r * .72, .06, (x, y - .05, z), LENTE(), eje, .02); esf(r * .2, (x - r * .28, y - .08, z + r * .3), mat('brillo', '#EAF2FF', .1, luz=.8))   # lente mirando al frente
def ondas(x, y, z, n=3, giro=33, a0=45, a1=135, r0=.42, c=AZUL): [placa(arco(r0 + .32 * i + .075, a0, a1, 18) + arco(r0 + .32 * i - .075, a1, a0, 18), .18, ESM(c), (x, y, z), (0, 0, giro), .045) for i in range(n)]
def tornillo(x, y, z, r=.05): cil(r, .03, (x, y, z), CHAPA(), 'y', .008)
@equipo
def bullet(): ICONOS['camara']()
@equipo
def domo():
    torno([(0, 0), (.96, 0), (1.02, .07), (1.0, .3), (.9, .4), (.74, .43), (0, .43)], BLANCO(), b=.01); esf(.7, (0, 0, .42), HUMO(), (1, 1, .92)); torno([(.71, .42), (.78, .42), (.77, .5), (.71, .52)], CHAPA(), tapas=False); n = len(OBJ); cil(.2, .12, (0, 0, .66), GRAFITO(), b=.03); cil(.14, .05, (0, 0, .73), LENTE(), b=.02); esf(.045, (-.05, -.04, .77), mat('brillo', '#EAF2FF', .1, luz=.8)); juntos(n, (52, 0, 0), (0, -.02, .42)); juntos(0, (38, 0, 0), (0, 0, .5))
@equipo
def torreta():
    torno([(0, 0), (.96, 0), (1.02, .07), (.98, .26), (.8, .42), (0, .42)], BLANCO(), b=.01); esf(.72, (0, 0, .56), BLANCO()); n = len(OBJ); torno([(0, .5), (.55, .46), (.57, .52), (.5, .74), (.42, .79), (0, .79)], GRAFITO(), b=.01); torno([(.2, .78), (.3, .78), (.29, .86), (.2, .86)], mat('aro', '#8595A5', .3, capa=.5), tapas=False); cil(.2, .06, (0, 0, .82), LENTE(), b=.02); esf(.055, (-.07, .07, .855), mat('brillo', '#EAF2FF', .1, luz=.8))
    [cil(.05, .03, (.385 * math.cos(math.radians(a)), .385 * math.sin(math.radians(a)), .795), LED('#C9433A', .4), b=.01) for a in range(30, 390, 60)]; juntos(n, (66, 0, 12), (0, -.21, .82)); juntos(0, (22, 0, 0), (0, 0, .3))   # lo que ya tiene grupo no entra en el segundo: el ojo va con la cuenta hecha
@equipo
def ptz():
    caja(.16, .7, .8, (.98, .1, 1.5), CHAPA(), .05); tubo([(.92, .1, 1.98), (.2, .1, 2.12), (0, 0, 2.08), (0, 0, 1.86)], .1, BLANCO()); torno([(0, 1.9), (.24, 1.9), (.4, 1.8), (.72, 1.42), (.76, 1.0), (.7, .92), (0, .92)][::-1], BLANCO(), b=.01); torno([(.735, .0), (.79, .02), (.79, .13), (.735, .15)], ESM(AZUL), (0, 0, 1.02), tapas=False); esf(.66, (0, 0, .92), HUMO(), (1, 1, 1)); ojo_de(-.14, -.62, .74, .23)
@equipo
def ojopez():
    torno([(0, 0), (.98, 0), (1.04, .08), (1.0, .24), (.86, .32), (0, .36)], BLANCO(), b=.01); torno([(.42, .33), (.56, .34), (.54, .42), (.42, .44)], CHAPA(), tapas=False); esf(.42, (0, 0, .34), HUMO(), (1, 1, .7)); esf(.16, (0, 0, .56), LENTE(), (1, 1, .6)); esf(.05, (-.1, -.12, .62), mat('brillo', '#EAF2FF', .1, luz=.8)); cil(.05, .03, (.72, -.12, .34), LED(), b=.01); juntos(0, (42, 0, 0), (0, 0, .5))
@equipo
def matricula():
    n = len(OBJ); ICONOS['camara'](); juntos(n, (0, 0, 0), (0, .2, .72), .82); placa(redondo(1.9, .66, .09, -.05, .36), .1, BLANCO(), (0, -.62, 0), b=.02); caja(.24, .03, .52, (-.86, -.68, .1), ESM(AZUL), .02); [caja(.13, .03, h, (-.55 + .235 * i, -.68, .2), ESM('#3D4853'), .02) for i, h in enumerate((.32, .32, .32, .0001, .32, .32, .32)) if h > .1]
@equipo
def grabador():
    caja(2.2, 1.3, .52, (0, 0, .06), PLATA(), .05); caja(2.08, .05, .42, (0, -.65, .11), mat('frente', '#46525F', .4, capa=.5), .015); cil(.15, .07, (.76, -.69, .32), METAL(), 'y', .02); [cil(.035, .03, (-.86 + .13 * i, -.68, .4), LED(c, .9), 'y', .008) for i, c in enumerate(('#3BE07A', '#3BE07A', '#F0A52B'))]; caja(.72, .04, .1, (-.12, -.67, .2), GRAFITO(), .02); caja(.2, .04, .1, (-.74, -.67, .18), GRAFITO(), .015); [caja(.7, .05, .02, (-.5 + 1.0 * j, -.2 + .14 * i, .57), CHAPA(), .008) for i in range(4) for j in range(2)]; [cil(.09, .07, (x, y, .03), GOMA()) for x in (-.9, .9) for y in (-.5, .5)]
@equipo
def aptecho(): ICONOS['wifi']()
@equipo
def appared(): n = len(OBJ); caja(1.0, .22, 1.5, (-.3, 0, 0), BLANCO(), .11); caja(.5, .03, .07, (-.3, -.12, .22), LED('#3D8BFF', 1.0), .02); cil(.09, .03, (-.3, -.115, 1.18), CHAPA(), 'y', .01); placa([(x, z) for x, z in arco(.42, -48, 48, 16, .38, .75) + arco(.27, 48, -48, 16, .38, .75)], .16, ESM(AZUL), b=.045); placa(arco(.76, -48, 48, 18, .38, .75) + arco(.61, 48, -48, 18, .38, .75), .16, ESM(AZUL), b=.045)
@equipo
def apexterior():
    cil(.13, 2.2, (.12, .34, 1.1), CHAPA()); caja(.86, .36, 1.12, (0, 0, .34), BLANCO(), .1); caja(.36, .05, .06, (0, -.19, .52), LED('#3D8BFF', 1.0), .02); [(cil(.075, .84, (x, 0, 1.86), ESM('#53616F'), b=.03), cil(.1, .12, (x, 0, 1.46), METAL(), b=.02)) for x in (-.27, .27)]; [caja(.5, .14, .1, (.08, .24, z), METAL(), .02) for z in (.52, 1.12)]; ondas(0, -.05, 1.72, 2, 33, 52, 128, .62)
@equipo
def enlace():
    cil(.1, 1.3, (.24, .3, .65), CHAPA()); cil(.42, .08, (.24, .3, .04), CHAPA(), b=.02); n = len(OBJ); torno([(0, 0), (.4, .06), (.75, .22), (.92, .4), (.96, .4), (.78, .16), (.4, -.03), (0, -.08)], BLANCO(), b=.005, tapas=False); cil(.04, .56, (0, 0, .28), METAL()); cil(.13, .16, (0, 0, .58), ESM('#53616F'), b=.03); juntos(n, (74, 0, -42), (.2, .2, 1.4)); [placa(arco(r + .075, 138, 222, 18) + arco(r - .075, 222, 138, 18), .16, ESM(AZUL), (-.3, -.62, 1.5), b=.045) for r in (.42, .76)]
@equipo
def plaqueta():
    placa(redondo(1.6, 1.6, .16, 0, .8), .2, BLANCO(), b=.05); placa(redondo(1.24, .98, .08, 0, .74), .26, PLATA(), b=.02)
    for x, c in ((-.29, AZUL), (.29, NARA)): caja(.46, .07, .6, (x, -.13, .44), ESM(c), .03); caja(.3, .04, .26, (x, -.165, .54), GRAFITO(), .02); caja(.13, .05, .09, (x, -.165, .78), GRAFITO(), .01); [caja(.02, .02, .1, (x - .08 + .053 * i, -.185, .55), mat('boca', '#EDC25A', .4), .002) for i in range(4)]
    caja(.7, .03, .12, (0, -.115, 1.33), ESM('#A9B5C1'), .02)
@equipo
def plaquetauna():
    placa(redondo(1.6, 1.6, .16, 0, .8), .2, BLANCO(), b=.05); placa(redondo(1.24, .98, .08, 0, .74), .26, PLATA(), b=.02)
    caja(.66, .07, .74, (0, -.13, .37), ESM(AZUL), .03); caja(.44, .04, .34, (0, -.165, .48), GRAFITO(), .02); caja(.19, .05, .11, (0, -.165, .81), GRAFITO(), .01); [caja(.026, .02, .13, (-.105 + .03 * i, -.185, .5), mat('boca', '#EDC25A', .4), .002) for i in range(8)]
    caja(.7, .03, .12, (0, -.115, 1.33), ESM('#A9B5C1'), .02)
@equipo
def rack(): ICONOS['rack']()
@equipo
def rackpared():
    g = ESM('#718396'); caja(1.9, 1.1, .1, (0, 0, .1), g, .02); caja(1.9, 1.1, .1, (0, 0, 1.36), g, .02); [caja(.1, 1.08, 1.18, (x, 0, .19), g, .02) for x in (-.9, .9)]; caja(1.8, .05, 1.2, (0, .5, .18), mat('fondo', '#46525F', .8), .01)
    for z, c, k in ((.28, '#7D8B99', 0), (.56, '#DDE3E8', 1), (.84, AZUL, 0), (1.1, '#DDE3E8', 1)): caja(1.66, .8, .2, (0, -.08, z), ESM(c), .02); [caja(.09, .03, .09, (-.64 + .135 * i, -.49, z + .055), GRAFITO(), .005) for i in range(7) if k]; [cil(.03, .02, (.6 + .1 * i, -.49, z + .1), LED(), 'y', .004) for i in range(2)]
@equipo
def switch(): ICONOS['switch']()
@equipo
def lector(): ICONOS['acceso']()
@equipo
def iman():
    caja(2.1, .16, 1.25, (0, .1, 0), MADERA('x'), .02); caja(2.3, .3, .34, (0, .12, 1.62), BLANCO(), .03); caja(1.75, .36, .32, (0, -.14, 1.3), METAL(), .03); caja(1.5, .37, .07, (0, -.145, 1.265), ESM('#8595A5'), .015); caja(1.3, .14, .26, (0, -.05, .96), ESM('#8595A5'), .03); cil(.055, .03, (.7, -.33, 1.48), LED('#F0362B', .8), 'y', .01)
    n = len(OBJ); candado_(AMAR, 0); juntos(n, (0, 0, 0), (.46, -.62, -.12), .6)
@equipo
def salida(): placa(redondo(1.3, 1.7, .14, 0, .85), .16, METAL(), b=.04); placa(arco(.5, 0, 354, 50, 0, .92), .24, ESM('#53616F'), b=.03); placa(arco(.42, 0, 354, 50, 0, .92), .44, ESM('#35A85A'), b=.08); placa(flecha([(-.2, .92), (.03, .92)], .13, 2.5, 1.35), .5, BLANCO(), b=.02); [tornillo(0, -.09, z) for z in (.2, 1.52)]
@equipo
def portero():
    caja(1.0, .26, 1.95, (0, 0, 0), ESM('#6A7D90'), .1); caja(.84, .05, .72, (0, -.13, 1.1), HUMO(), .04); ojo_de(0, -.16, 1.58, .15); [caja(.44, .04, .045, (0, -.135, .74 + .1 * i), GRAFITO(), .012) for i in range(3)]; cil(.2, .08, (0, -.15, .4), METAL(), 'y', .03); placa(arco(.155, 0, 350, 30, 0, .4), .03, LED('#3D8BFF', 1.0), (0, -.2, 0), b=.004, huecos=(arco(.115, 0, 350, 30, 0, .4),))
@equipo
def molinete():
    caja(.66, 1.5, 1.3, (.5, 0, 0), PLATA(), .1); caja(.72, 1.56, .1, (.5, 0, 1.28), METAL(), .03); caja(.4, .04, .16, (.5, -.76, 1.02), LED('#59D98A', .8), .02); n = len(OBJ); cil(.24, .34, (0, 0, 0), ESM('#8595A5'), b=.05); [(cil(.075, 1.2, (.62 * math.cos(math.radians(a)), .62 * math.sin(math.radians(a)), .12), ESM(NARA), rot=(0, 90, a)), esf(.1, (1.22 * math.cos(math.radians(a)), 1.22 * math.sin(math.radians(a)), .12), METAL())) for a in (100, 220, 340)]; juntos(n, (0, -64, 0), (.02, -.12, .98))
@equipo
def barrera():
    caja(.62, .62, 1.3, (.86, 0, 0), ESM(NARA), .07); caja(.7, .7, .1, (.86, 0, 1.3), ESM('#53616F'), .03); caja(.86, .86, .08, (.86, 0, -.06), HORMIGON(), .02); esf(.1, (.86, 0, 1.46), LED('#FFB43B', .8)); n = len(OBJ); [caja(.4, .15, .19, (-.2 - .4 * i, 0, -.095), ESM(ROJO) if i % 2 else BLANCO(), .02) for i in range(5)]; caja(.5, .19, .26, (.14, 0, -.13), ESM('#53616F'), .04); juntos(n, (0, 17, 0), (.7, -.42, .98))
@equipo
def movimiento():
    n = len(OBJ); caja(1.05, .5, 1.7, (0, 0, 0), BLANCO(), .2); caja(.84, .12, .82, (0, -.23, .3), mat('fresnel', '#D5E1EA', .25, capa=.6), .06); [caja(.76, .02, .025, (0, -.295, .4 + .13 * i), ESM('#9FB2C6'), .004) for i in range(5)]; [caja(.025, .02, .7, (-.24 + .24 * i, -.296, .35), ESM('#9FB2C6'), .004) for i in range(3)]; cil(.06, .03, (0, -.255, 1.36), LED('#F0362B', .9), 'y', .01); juntos(n, (-8, 0, 12), (0, 0, .2))
@equipo
def magnetico():
    caja(.62, .14, 2.0, (-.68, .12, 0), BLANCO(), .02); caja(1.2, .12, 2.0, (.3, .14, 0), MADERA('z'), .02); caja(.4, .26, 1.1, (-.62, -.08, .5), BLANCO(), .06); caja(.32, .26, .92, (-.12, -.06, .59), BLANCO(), .06); cil(.05, .03, (-.62, -.22, 1.44), LED('#3BE07A', 1.0), 'y', .01); [placa(arco(r + .05, -52, 52, 14, .1, 1.05) + arco(r - .05, 52, -52, 14, .1, 1.05), .1, ESM(VERDE), (0, -.12, 0), b=.02) for r in (.24, .46)]
@equipo
def sirena():
    placa([(-.86, 0), (.86, 0), (.72, 1.3), (-.72, 1.3)], .5, BLANCO(), b=.12); [caja(.84, .05, .075, (0, -.26, .3 + .16 * i), ESM('#53616F'), .02) for i in range(4)]; cil(.36, .12, (0, 0, 1.36), ESM('#8595A5'), b=.03); torno([(0, 0), (.3, 0), (.3, .22), (.22, .42), (0, .5)], mat('baliza', '#E8382C', .2, capa=1, luz=.5), (0, 0, 1.42), b=.01); [placa(arco(r + .055, g - 38, g + 38, 14, 0, 1.68) + arco(r - .055, g + 38, g - 38, 14, 0, 1.68), .12, ESM(AMAR), b=.03) for g in (12, 168) for r in (.5, .76)]
@equipo
def tecladoalarma():
    placa(redondo(1.7, 1.75, .18, 0, .88), .24, BLANCO(), b=.06); caja(1.3, .05, .42, (0, -.13, 1.16), mat('pantalla2', '#7FD6A0', .3, capa=.6, luz=.25), .03); [caja(.33, .08, .19, (-.45 + .45 * i, -.14, .2 + .28 * j), ESM(ROJO if (i, j) == (0, 0) else VERDE if (i, j) == (2, 0) else '#A9B5C1'), .04) for i in range(3) for j in range(3)]
@equipo
def central():
    caja(1.8, .56, 1.75, (0, 0, 0), PLATA(), .06); caja(1.62, .05, 1.57, (0, -.28, .09), ESM('#C3CDD7'), .03); cil(.07, .05, (.62, -.32, .86), METAL(), 'y', .015); P = [(0, 1.42), (.2, 1.34), (.42, 1.3), (.42, .92), (.3, .66), (0, .46)]; placa(P + [(-x, z) for x, z in P[-2:0:-1]], .14, ESM(VERDE), (-.08, -.3, 0), b=.03); placa([(-.3, .94), (-.2, 1.04), (-.12, .96), (.08, 1.16), (.18, 1.06), (-.12, .76)], .2, BLANCO(), (0, -.3, 0), b=.015); [cil(.035, .03, (-.6 + .13 * i, -.32, .24), LED(c, .9), 'y', .008) for i, c in enumerate(('#3BE07A', '#3BE07A', '#F0A52B'))]
@equipo
def humo(): ICONOS['sensor'](); g = ESM('#A3B1BF'); fundido([((x, y, z), (x, y, z), r, r) for x, y, z, r in ((-.86, -.95, .3, .3), (-.5, -1.02, .46, .36), (-.12, -1.0, .3, .3), (-.5, -1.0, .2, .28))], g, .04, 4)
@equipo
def calor():
    ICONOS['sensor'](); n = len(OBJ); fundido([((0, 0, .2), (0, 0, .2), .27, .27), ((0, 0, .2), (0, 0, 1.24), .15, .15)], BLANCO(), .03, 3); esf(.19, (0, -.11, .2), ESM(ROJO)); cil(.075, .8, (0, -.11, .55), ESM(ROJO), b=.03); [caja(.12, .03, .03, (.09, -.15, .62 + .16 * i), GRAFITO(), .005) for i in range(4)]; juntos(n, (0, 14, 0), (-.62, -.95, .02))
@equipo
def extintor():
    r = ESM('#D3352B'); torno([(0, 0), (.5, 0), (.55, .06), (.55, 1.36), (.47, 1.58), (.27, 1.72), (.2, 1.76), (0, 1.76)], r, b=.01); torno([(.552, .42), (.566, .44), (.566, 1.06), (.552, 1.08)], BLANCO(), tapas=False); placa([(-.17, .56), (0, .5), (.17, .56), (.2, .72), (.1, .84), (.06, .76), (-.03, .98), (-.12, .82), (-.2, .74)], .06, ESM(NARA), (0, -.56, 0), b=.015)
    cil(.17, .16, (0, 0, 1.82), METAL(), b=.02); caja(.3, .3, .2, (0, 0, 1.88), GRAFITO(), .04); cil(.12, .07, (0, -.17, 1.98), BLANCO(), 'y', .015); cil(.045, .05, (0, -.2, 1.98), LED('#2F9E57', .5), 'y', .01); n = len(OBJ); caja(.78, .2, .07, (.34, 0, 0), GRAFITO(), .03); juntos(n, (0, -16, 0), (.04, 0, 2.1)); n = len(OBJ); caja(.68, .18, .06, (.3, 0, 0), GRAFITO(), .03); juntos(n, (0, 8, 0), (.06, 0, 1.98))
    tubo([(-.12, -.02, 1.98), (-.5, -.06, 1.98), (-.74, -.12, 1.62), (-.72, -.2, 1.05), (-.66, -.24, .74)], .062, GOMA()); cil(.09, .4, (-.65, -.25, .55), GRAFITO(), r2=.06, rot=(0, 180, 0))
@equipo
def pulsador(): placa(redondo(1.8, 1.8, .16, 0, .9), .42, ESM('#D3352B'), b=.08); placa(redondo(1.26, .92, .06, 0, .86), .5, BLANCO(), b=.02); cil(.17, .06, (0, -.26, .86), GRAFITO(), 'y', .02); [placa(flecha([(d * .54, .86), (d * .4, .86)], .1, 2.6, 1.4), .54, GRAFITO(), b=.01) for d in (1, -1)]; caja(.9, .05, .11, (0, -.215, 1.5), BLANCO(), .02); caja(.28, .05, .06, (0, -.215, .2), GRAFITO(), .015)
@equipo
def sirenaluz(): placa(redondo(1.5, 1.95, .2, 0, .98), .34, ESM('#D3352B'), b=.08); caja(1.04, .2, .62, (0, -.22, 1.12), mat('flash', '#FFF1D0', .12, capa=1, luz=.7), .1); placa(arco(.4, 0, 354, 40, 0, .56), .4, ESM('#B12A22'), b=.03); [caja(.52, .04, .06, (0, -.21, .4 + .14 * i), ESM('#7E1E18'), .015) for i in range(3)]
@equipo
def centralincendio():
    caja(2.0, .46, 1.6, (0, 0, 0), ESM('#D3352B'), .06); caja(1.76, .05, 1.36, (0, -.23, .12), ESM('#E9ECEE'), .03); caja(1.0, .05, .44, (-.26, -.26, .9), mat('pantalla3', '#8CC7EA', .3, capa=.6, luz=.3), .02); [cil(.055, .04, (.5 + .0 * i, -.27, 1.26 - .17 * i), LED(c, .9), 'y', .01) for i, c in enumerate(('#F0362B', '#F0A52B', '#3BE07A'))]; [caja(.2, .06, .16, (-.64 + .3 * i, -.27, .54 - .24 * j), ESM('#8595A5'), .025) for i in range(4) for j in range(2)]; cil(.11, .06, (.62, -.27, .42), ESM(ROJO), 'y', .02)
@equipo
def toma():
    placa(redondo(2.1, 1.4, .16, 0, .7), .18, BLANCO(), b=.05); placa(redondo(1.8, .98, .08, 0, .7), .24, PLATA(), b=.02)
    for x in (-.44, .44): placa(redondo(.8, .86, .08, x, .7), .3, BLANCO(), b=.025); [cil(.062, .04, (x + d, -.15, .7), GRAFITO(), 'y', .005) for d in (-.22, 0, .22)]
@equipo
def luminaria(): n = len(OBJ); placa(redondo(2.1, 2.1, .06, 0, 1.05), .14, CHAPA(), b=.03); placa(redondo(1.86, 1.86, .03, 0, 1.05), .17, mat('panelled', '#FFF6DF', .4, luz=1.0), b=.01); [caja(.03, .02, 1.84, (x, -.09, .13), ESM('#E3D9BE'), .004) for x in (-.3, .32)]; juntos(n, (-34, 0, 0), (0, 0, 0))
@equipo
def tablero():
    m = ESM('#A9B5C1'); placa(redondo(1.7, 2.1, .06, 0, 1.05), .5, m, b=.04); caja(1.48, .06, 1.88, (0, -.24, .11), BLANCO(), .02)
    for j in range(2): caja(1.34, .05, .56, (0, -.27, .72 + .62 * j), ESM('#DDE3E8'), .02); [(caja(.21, .1, .44, (-.5 + .25 * i, -.3, .78 + .62 * j), BLANCO(), .02), caja(.12, .09, .17, (-.5 + .25 * i, -.37, .95 + .62 * j), ESM(ROJO if (i, j) == (0, 1) else AZUL), .02)) for i in range(5)]
    placa([(-.36, .14), (.36, .14), (0, .7)], .09, ESM(AMAR), (0, -.32, 0), b=.03); placa([(.05, .56), (-.12, .34), (0, .34), (-.05, .2), (.13, .42), (.02, .42)], .13, GRAFITO(), (0, -.32, 0), b=.004)
@equipo
def ups():
    c = ESM('#6A7D90'); caja(.95, 1.35, 1.75, (0, 0, .05), c, .08); caja(.81, .05, 1.6, (0, -.67, .12), mat('frente', '#46525F', .4, capa=.5), .02); caja(.56, .05, .42, (0, -.7, 1.18), mat('pantalla4', '#8CC7EA', .3, capa=.6, luz=.35), .03); [caja(.1, .03, .1 + .07 * i, (-.16 + .15 * i, -.735, 1.26), LED('#2F9E57', .5), .01) for i in range(3)]; cil(.13, .05, (0, -.71, .9), METAL(), 'y', .02); [caja(.56, .04, .045, (0, -.7, .24 + .1 * i), GRAFITO(), .01) for i in range(5)]; [cil(.08, .1, (x, y, .05), GOMA()) for x in (-.36, .36) for y in (-.52, .52)]
@equipo
def cajapase():
    c = ESM('#A9B5C1'); caja(1.5, .56, 1.5, (0, .04, .3), c, .08); caja(1.6, .14, 1.6, (0, -.29, .25), PLATA(), .07); [(cil(.09, .05, (x, -.37, z), METAL(), 'y', .012), caja(.1, .02, .022, (x, -.4, z - .011), GRAFITO(), .002)) for x in (-.62, .62) for z in (.44, 1.66)]
    [(cil(.27, .16, (d * .84, .04, 1.05), ESM('#53616F'), 'x', .03), cil(.17, .5, (d * 1.1, .04, 1.05), ESM(NARA), 'x', .02)) for d in (1, -1)]; cil(.27, .16, (0, .04, .22), ESM('#53616F'), b=.03); cil(.17, .4, (0, .04, .02), ESM(NARA), b=.02)
    placa([(.1, 1.58), (-.3, .98), (-.04, .98), (-.12, .52), (.3, 1.14), (.03, 1.14)], .07, ESM(AMAR), (0, -.38, 0), b=.015)
@equipo
def bandeja():
    g, W, F, H = mat('zinc', '#B9C4CE', .34, .55), 2.5, 1.05, .46; caja(W, F, .06, (0, 0, 0), g, .02)
    for y in (-F / 2, F / 2): placa([(-W / 2, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)], .06, g, (0, y, 0), b=.015, huecos=tuple([(x - .14, .17), (x + .14, .17), (x + .14, .29), (x - .14, .29)] for x in (-.98, -.49, 0, .49, .98))); cil(.045, W, (0, y, H), g, 'x', .01)
    [tubo([(-W / 2 - .16, y, .16 + h), (-.6, y + .03 * k, .17 + h), (.2, y - .03 * k, .16 + h), (W / 2 + .16, y, .17 + h)], .1, ESM(c)) for y, h, c, k in ((-.32, 0, AZUL, 1), (-.1, 0, NARA, -1), (.12, 0, '#53616F', 1), (.34, 0, VERDE, -1), (.0, .17, AMAR, 1))]
@equipo
def cano():
    g, u = ESM('#B4BFCA'), ESM('#6A7D90')
    for d, c in ((0, AZUL), (.52, NARA)):
        k = .62 - d; tubo([(-.62 + d, 0, 0), (-.62 + d, 0, .5 + k * .0), (-.62 + d, 0, 1.06 - d)] + [(-.62 + d + .5 - .5 * math.cos(math.radians(a)), 0, 1.06 - d + .5 * math.sin(math.radians(a))) for a in (22, 45, 68, 90)] + [(.6, 0, 1.56 - d), (1.02, 0, 1.56 - d)], .17, g)
        cil(.215, .2, (-.62 + d, 0, .84 - d * .9), u, b=.03); cil(.215, .2, (.22 + d * .55, 0, 1.56 - d), u, 'x', .03); tubo([(.98, 0, 1.56 - d), (1.2, -.02, 1.55 - d), (1.42, -.06, 1.48 - d)], .075, ESM(c))
    caja(1.0, .12, .14, (-.36, .16, .2), METAL(), .02); [caja(.13, .06, .3, (x, -.17, .12), METAL(), .03) for x in (-.62, -.1)]

# ---------- estudio ----------
def estudio():
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = MUESTRAS; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = TAM; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = 0; s.render.threads_mode = 'FIXED'; s.render.threads = 2
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']
    g = n.new('ShaderNodeTexGradient'); co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, math.radians(90), 0); rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (.16, .18, .22, 1); rp.color_ramp.elements[1].color = (.95, .97, 1, 1)
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; sp = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Generated'], sp.inputs['Vector']); l.new(sp.outputs['Z'], mr.inputs['Value']); l.new(mr.outputs['Result'], rp.inputs['Fac']); l.new(rp.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = .55
    def luz(pos, tam, w, col): d = bpy.data.lights.new('l', 'AREA'); d.size = tam; d.energy = w; d.color = col; o = bpy.data.objects.new('l', d); o.location = pos; o.rotation_euler = (Vector((0, 0, .8)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); return o
    luz((-4.2, -5.2, 7.2), 3.6, 620, (1, .965, .91)); luz((7, -3, 3), 5, 120, (.84, .92, 1)); luz((2.6, 6.5, 5.5), 2.4, 760, (1, .98, .95)); luz((-6.5, 3.5, 3.2), 2, 380, (.9, .95, 1)); luz((6.5, 3.8, 4.4), 1.6, 300, (.92, .96, 1))
    c = bpy.data.cameras.new('c'); c.sensor_width = 36; cam = bpy.data.objects.new('c', c); s.collection.objects.link(cam); s.camera = cam
    cam.location = Vector((math.sin(GIRO) * math.cos(PICADO), -math.cos(GIRO) * math.cos(PICADO), math.sin(PICADO))) * LEJOS; return s, cam

def encuadra(cam):   # la pieza llena el cuadro siempre igual: lo largo, un poco más; lo cuadrado, un poco menos
    dg = bpy.context.evaluated_depsgraph_get(); V = []
    for o in OBJ: e = o.evaluated_get(dg); m = e.to_mesh(); V += [e.matrix_world @ v.co for v in m.vertices]; e.to_mesh_clear()
    a, b = [Vector([f(v[i] for v in V) for i in range(3)]) for f in (min, max)]; c = (a + b) / 2; d = cam.location.normalized(); cam.location = c + d * LEJOS; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update(); inv = cam.matrix_world.inverted(); P = [inv @ v for v in V]
    X, Y = [p.x / -p.z for p in P], [p.y / -p.z for p in P]; w, h = max(X) - min(X), max(Y) - min(Y); r = min(w, h) / max(w, h); lado = max(w, h) / (.94 - .1 * r * r); cam.data.angle = 2 * math.atan(lado / 2); cam.data.shift_x = (max(X) + min(X)) / 2 / lado; cam.data.shift_y = (max(Y) + min(Y)) / 2 / lado; return a.z

def hacer(nombres, sale, eq=False):
    os.makedirs(sale, exist_ok=True)
    for n in nombres:
        bpy.ops.wm.read_factory_settings(use_empty=True); MAT.clear(); OBJ.clear(); s, cam = estudio(); (EQUIPOS if eq else ICONOS)[n](); bpy.context.view_layer.update(); z = encuadra(cam); s.render.filepath = os.path.join(sale, n + '.png'); bpy.ops.render.render(write_still=True)
        # la sombra, aparte y más chica: solo la que cae en la mesa
        me = malla(lambda bm: bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=9)); p = bpy.data.objects.new('mesa', me); s.collection.objects.link(p); p.location = (0, 0, z - .002); p.is_shadow_catcher = True
        for o in OBJ: o.visible_camera = False
        s.render.resolution_x = s.render.resolution_y = TAM // 2; s.cycles.samples = 48; s.render.filepath = os.path.join(sale, n + '.sombra.png'); bpy.ops.render.render(write_still=True); print('ícono', n, flush=True)

if __name__ == '__main__': eq = '--equipos' in sys.argv; A = [a for a in sys.argv[1:] if a != '--equipos']; hacer(A[1:] or list(EQUIPOS if eq else ICONOS), A[0], eq)
