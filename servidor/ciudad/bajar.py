#!/usr/bin/env python3
# Ciudad de base · paso 1 (se corre en GitHub, rama ciudad-datos): baja los datos públicos, los recorta a las zonas y los deja en datos/.
#   · Intendencia de Montevideo (SIG, datos abiertos): manzanas, parcelas (padrones), vías, costas, espacios libres y direcciones oficiales (números de puerta).
#   · OpenStreetMap (extracto de Uruguay de Geofabrik, licencia ODbL): edificios, calles, vías, verde, muros, árboles.
#   · IDE Uruguay (vuelo 2017-2018, datos abiertos): hojas urbanas de 1 km del modelo de terreno (1 m) y de superficie (10 cm), para la altura real de cada edificio.
# Todo sale en latitud y longitud (WGS84). Nada de esto es de ningún cliente: las zonas son barrios enteros.
import gzip, io, json, os, re, struct, subprocess, sys, time, zipfile, requests, shapefile
from concurrent.futures import ThreadPoolExecutor
from pyproj import CRS, Transformer
AQUI = os.path.dirname(os.path.abspath(__file__)); DATOS = os.path.join(AQUI, 'datos'); CACHE = os.path.expanduser('~/ciudad-cache'); os.makedirs(DATOS, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
ZONAS = {'centro': (-34.920, -56.228, -34.878, -56.178),   # sur, oeste, norte, este: el puerto, Ciudad Vieja, Centro y Aguada
         'este': (-34.8515, -56.1128, -34.8334, -56.0855)}       # unas 20 baldosas al este, sobre Camino Maldonado
S = requests.Session(); S.headers['User-Agent'] = 'unitytech-ciudad/1 (+https://unitytech.uy)'
L = []
def di(*a):
    t = ' '.join(str(x) for x in a); print(t, flush=True); L.append(t)
def pide(url, veces=4, **k):   # con paciencia: estos servidores a veces no contestan a la primera
    for i in range(veces):
        try: return S.get(url, **k)
        except requests.RequestException as e:
            di('· reintento', i + 1, type(e).__name__, url[:120]); time.sleep(25 * (i + 1))
    raise RuntimeError('no contestó: ' + url)
def baja(url, nombre, tope=900e6):   # a la carpeta de paso (se guarda entre corridas); devuelve el camino o None
    f = os.path.join(CACHE, nombre)
    if os.path.exists(f) and os.path.getsize(f) > 0: di('· ya estaba', nombre, os.path.getsize(f)); return f
    for i in range(3):
        try:
            t0 = time.time(); n = 0
            with pide(url, timeout=300, stream=True) as r:
                if r.status_code != 200: di('· ERROR', r.status_code, url); return None
                with open(f + '.p', 'wb') as o:
                    for c in r.iter_content(1 << 20):
                        o.write(c); n += len(c)
                        if n > tope: di('· demasiado grande, se corta', url); return None
            os.replace(f + '.p', f); dt = time.time() - t0; di('· bajado', nombre, n, 'bytes en %.0f s (%.1f MB/s)' % (dt, n / 1e6 / max(dt, 0.01))); return f
        except Exception as e: di('· ERROR', type(e).__name__, str(e)[:160], url); time.sleep(20)
    return None
def guarda(nombre, o):
    f = os.path.join(DATOS, nombre); os.makedirs(os.path.dirname(f), exist_ok=True)
    with gzip.open(f, 'wt', encoding='utf-8', compresslevel=9) as z: json.dump(o, z, ensure_ascii=False, separators=(',', ':'))
    di('  →', nombre, os.path.getsize(f), 'bytes')
def lector(zf):   # un shapefile adentro de un zip, con la letra que tenga
    z = zipfile.ZipFile(zf); N = z.namelist(); shp = next(x for x in N if x.lower().endswith('.shp')); base = shp[:-4]; lee = lambda e: io.BytesIO(z.read(next(x for x in N if x.lower() == (base + e).lower())))
    prj = next((z.read(x).decode('latin-1') for x in N if x.lower().endswith('.prj')), ''); cpg = next((z.read(x).decode('latin-1').strip() for x in N if x.lower().endswith('.cpg')), '')
    for enc in ([cpg] if cpg else []) + ['utf-8', 'latin-1']:
        try:
            sf = shapefile.Reader(shp=lee('.shp'), dbf=lee('.dbf'), shx=lee('.shx'), encoding=enc); sf.record(0); sf.record(len(sf) - 1); return sf, prj, enc
        except (UnicodeDecodeError, LookupError): continue
def anillos(s, T):   # las partes de una forma, en longitud y latitud
    P = list(s.parts) + [len(s.points)]; out = []
    for i in range(len(P) - 1):
        pts = s.points[P[i]:P[i + 1]]
        if not pts: continue
        xs, ys = T.transform([p[0] for p in pts], [p[1] for p in pts]); out.append([[round(x, 7), round(y, 7)] for x, y in zip(xs, ys)])
    return out
def forma(sf, i):   # una forma, o None si vino vacía (hay manzanas sin dibujo)
    try:
        sh = sf.shape(i); return sh if sh.points else None
    except Exception: return None
def val(v): return v.isoformat() if hasattr(v, 'isoformat') else v.strip() if isinstance(v, str) else v

# ---------------------------------------------------------------- Intendencia
def intendencia():
    di('== Intendencia de Montevideo'); B = 'https://intgis.montevideo.gub.uy/sit/'
    for capa, tab, toda in [('puertas', 'v_mdg_accesos', 1), ('manzanas', 'v_mdg_manzanas', 0), ('vias', 'v_sig_vias', 0), ('costas', 'mdg_costas', 0), ('libres', 'v_mdg_espacios_libres', 0), ('parcelas', 'v_mdg_parcelas_geom', 0)]:
        try:
            if all(os.path.exists(os.path.join(DATOS, ('ciudad/%s.json.gz' % capa) if toda else '%s/im-%s.json.gz' % (z, capa))) for z in ZONAS): di('  ', capa, 'ya está'); continue
            f = os.path.join(CACHE, tab + '.zip')
            if not os.path.exists(f):
                r = pide(B + 'php/common/datos/generar_zip2.php?nom_tab=%s&tipo=gis' % tab, timeout=600); m = re.search(r"action\s*=\s*'([^']+\.zip)'", r.text)   # primero se pide que lo arme; después se baja
                if not m: di('· ERROR: no dio el archivo', tab, re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', r.text))[:200]); continue
                f = baja(requests.compat.urljoin(B, m.group(1)), tab + '.zip')
                if not f: continue
            sf, prj, enc = lector(f); C = [x[0] for x in sf.fields[1:]]; T = Transformer.from_crs(CRS.from_wkt(prj) if prj else CRS.from_epsg(31981), 4326, always_xy=True)
            di('  ', capa, '·', sf.shapeTypeName, len(sf), 'letra', enc, '· proyección', (CRS.from_wkt(prj).to_epsg() if prj else None), '· campos', [(x[0], x[1], x[2]) for x in sf.fields[1:]])
            for i in (0, len(sf) // 2): di('     ej:', json.dumps({k: val(v) for k, v in sf.record(i).as_dict().items()}, ensure_ascii=False, default=str)[:500])
            if toda:   # las direcciones van de toda la ciudad, en columnas (pesa menos): así cualquier dirección se encuentra sin volver a bajar nada
                cols = {k: [] for k in C}; X = []; Y = []
                for i in range(len(sf)):
                    sh = forma(sf, i)
                    if sh is None: continue
                    x, y = T.transform(*sh.points[0]); X.append(round(x, 7)); Y.append(round(y, 7))
                    for k, v in zip(C, sf.record(i)): cols[k].append(val(v))
                guarda('ciudad/%s.json.gz' % capa, {'capa': tab, 'campos': C, 'lon': X, 'lat': Y, 'c': cols}); continue
            Ti = Transformer.from_crs(4326, CRS.from_wkt(prj) if prj else CRS.from_epsg(31981), always_xy=True)
            for z, (s_, w, n, e) in ZONAS.items():
                xs, ys = Ti.transform([w, e, w, e], [s_, s_, n, n]); x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); F = []
                for i in range(len(sf)):
                    sh = forma(sf, i)
                    if sh is None: continue
                    b = sh.bbox
                    if b[2] < x0 or b[0] > x1 or b[3] < y0 or b[1] > y1: continue
                    F.append([[val(v) for v in sf.record(i)], anillos(sh, T)])
                guarda('%s/im-%s.json.gz' % (z, capa), {'capa': tab, 'campos': C, 'tipo': sf.shapeTypeName, 'f': F}); di('     ', z, len(F), 'de', len(sf))
        except Exception as e: di('· ERROR en', capa, type(e).__name__, str(e)[:300])

# ---------------------------------------------------------------- OpenStreetMap
# Por la API Overpass (el extracto entero de Geofabrik no contesta desde GitHub): solo lo de la zona.
def osm():
    di('== OpenStreetMap')
    for z, (s_, w, n, e) in ZONAS.items():
        if os.path.exists(os.path.join(DATOS, z, 'osm.json.gz')): di('  ', z, 'ya está'); continue
        caja = '(%f,%f,%f,%f)' % (s_, w, n, e)
        q = '[out:json][timeout:240][maxsize:536870912];(' + ''.join(t + caja + ';' for t in ['way["building"]', 'relation["building"]["type"="multipolygon"]', 'way["highway"]', 'way["railway"]', 'node["natural"="tree"]', 'way["barrier"]',
            'way["leisure"]', 'way["landuse"]', 'way["natural"]', 'way["man_made"]', 'way["waterway"]', 'way["amenity"="parking"]', 'node["highway"~"traffic_signals|bus_stop|street_lamp"]']) + ');out tags geom;'
        d = None
        for srv in ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']:
            try:
                t0 = time.time(); r = S.post(srv, data={'data': q}, timeout=400); di('·', r.status_code, len(r.content), 'bytes en %.0f s' % (time.time() - t0), srv)
                if r.status_code == 200 and r.content[:1] == b'{': d = r.json(); break
            except Exception as ex: di('· ERROR', type(ex).__name__, str(ex)[:120], srv)
            time.sleep(10)
        if not d: di('  ', z, 'sin OpenStreetMap esta vez'); continue
        F = []; cu = {}; red = lambda g: [[round(p['lon'], 7), round(p['lat'], 7)] for p in g]
        for o in d.get('elements', []):
            p = o.get('tags') or {}; k = next((c for c in ('building', 'highway', 'railway', 'natural', 'leisure', 'landuse', 'waterway', 'barrier', 'man_made', 'amenity') if c in p), None)
            if not k: continue
            if o['type'] == 'node': F.append([p, 'Point', [round(o['lon'], 7), round(o['lat'], 7)]])
            elif o['type'] == 'way' and o.get('geometry'):
                g = red(o['geometry']); cerr = len(g) >= 4 and g[0] == g[-1]; lin = k in ('highway', 'railway', 'barrier', 'waterway') and p.get('area') != 'yes' or p.get('natural') == 'coastline'
                F.append([p, 'Polygon', [g]] if cerr and not lin else [p, 'LineString', g])
            elif o['type'] == 'relation':
                for m in o.get('members', []):   # cada contorno de afuera que venga cerrado, como un polígono suelto
                    if m.get('role') == 'outer' and m.get('geometry'):
                        g = red(m['geometry'])
                        if len(g) >= 4 and g[0] == g[-1]: F.append([p, 'Polygon', [g]])
            else: continue
            cu[k] = cu.get(k, 0) + 1
        guarda('%s/osm.json.gz' % z, {'fuente': '© colaboradores de OpenStreetMap (ODbL), por la API Overpass', 'f': F}); di('  ', z, len(F), 'cosas ·', cu)

# ---------------------------------------------------------------- IDE Uruguay: el terreno y la superficie de cada hoja, a 1 m
# Una hoja de superficie pesa unos 265 MB (10 cm, sin comprimir) y el servidor da medio MB por segundo. No hace falta bajarla entera: viene una fila por tira,
# así que se pide una fila de cada diez (un pedido con muchos rangos) y de cada fila se promedian las columnas de a diez. Queda una grilla de 1 m con la décima parte del tráfico.
def tiff_remoto(url):
    def rng(a, b):
        r = pide(url, headers={'Range': 'bytes=%d-%d' % (a, b)}, timeout=180); assert r.status_code == 206, r.status_code; return r.content
    h = rng(0, 131071); E = '<' if h[:2] == b'II' else '>'; big = struct.unpack(E + 'H', h[2:4])[0] == 43
    def trozo(o, n): return h[o:o + n] if o + n <= len(h) else rng(o, o + n - 1)
    if big: ifd = struct.unpack(E + 'Q', h[8:16])[0]; nt = struct.unpack(E + 'Q', trozo(ifd, 8))[0]; ent = trozo(ifd + 8, nt * 20); te, off = 20, 8
    else: ifd = struct.unpack(E + 'I', h[4:8])[0]; nt = struct.unpack(E + 'H', trozo(ifd, 2))[0]; ent = trozo(ifd + 2, nt * 12); te, off = 12, 4
    TAM = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8}; LET = {1: 'B', 3: 'H', 4: 'I', 11: 'f', 12: 'd', 16: 'Q'}; T = {}
    for i in range(nt):
        e = ent[i * te:(i + 1) * te]; tag, tipo = struct.unpack(E + 'HH', e[:4]); n = struct.unpack(E + ('Q' if big else 'I'), e[4:4 + off])[0]
        if tipo not in LET or tag not in (256, 257, 258, 259, 273, 278, 279, 339, 33550, 33922): continue
        tot = TAM[tipo] * n; dat = e[4 + off:4 + off + tot] if tot <= off else trozo(struct.unpack(E + ('Q' if big else 'I'), e[4 + off:4 + 2 * off])[0], tot); T[tag] = struct.unpack(E + '%d%s' % (n, LET[tipo]), dat)
    assert T[259][0] == 1 and T[258][0] == 32 and T.get(339, (1,))[0] == 3 and T[278][0] == 1, ('formato no esperado', {k: v[:3] for k, v in T.items()})
    return {'E': E, 'w': T[256][0], 'h': T[257][0], 'pos': T[273], 'esc': T[33550], 'ata': T[33922]}
def filas(url, pos, n):   # varias filas de n bytes en un solo pedido; devuelve {posición: bytes}
    out = {}
    for i in range(0, len(pos), 120):
        P = pos[i:i + 120]; r = pide(url, headers={'Range': 'bytes=' + ','.join('%d-%d' % (a, a + n - 1) for a in P)}, timeout=600, stream=True)
        if r.status_code != 206: r.close(); raise RuntimeError('el servidor no da rangos: %s' % r.status_code)
        ct = r.headers.get('content-type', ''); b = r.content
        if 'multipart' not in ct:   # dio un solo rango
            m = re.search(r'bytes (\d+)-', r.headers.get('content-range', '')); out[int(m.group(1))] = b[:n]; continue
        lim = b'--' + re.search(r'boundary=([^;]+)', ct).group(1).strip().strip('"').encode()
        for parte in b.split(lim)[1:]:
            j = parte.find(b'\r\n\r\n')
            if j < 0: continue
            m = re.search(rb'bytes (\d+)-(\d+)', parte[:j], re.I)
            if m: out[int(m.group(1))] = parte[j + 4:j + 4 + n]
    return out
def hoja(nom, base):   # deja datos/ide/<hoja>.npz: s (superficie) y t (terreno) en centímetros, a 1 m, y geo [x del borde oeste, y del borde norte, paso]
    import numpy as np, rasterio
    sal = os.path.join(DATOS, 'ide', nom + '.npz')
    if os.path.exists(sal): return 'ya estaba'
    t0 = time.time(); url = '%s02_MDS_GeoTIFF_Resolucion_10cm/%s_MDS_Remesa_01_MVD.tif' % (base, nom); I = tiff_remoto(url); w, h, sx, sy = I['w'], I['h'], I['esc'][0], I['esc'][1]; k = round(1 / sx)
    x0 = I['ata'][3] - I['ata'][0] * sx; y0 = I['ata'][4] + I['ata'][1] * sy; R = list(range(k // 2, h, k)); D = filas(url, [I['pos'][r] for r in R], w * 4); W = w // k; s = np.full((len(R), W), np.nan, 'float32')
    for i, r in enumerate(R):
        d = D.get(I['pos'][r])
        if d is None or len(d) < w * 4: continue
        a = np.frombuffer(d, I['E'] + 'f4')[:W * k].astype('float32').reshape(W, k); a = np.where(a < -1000, np.nan, a); c = np.sum(~np.isnan(a), axis=1); s[i] = np.where(c > 0, np.nansum(a, axis=1) / np.maximum(c, 1), np.nan)
    f = baja('%s04_MDT_GeoTIFF_Resolucion_100cm/%s_MDT_Remesa_01_MVD.tif' % (base, nom), nom + '_MDT.tif'); t = np.full(s.shape, np.nan, 'float32')
    if f:
        with rasterio.open(f) as ds:
            a = ds.read(1).astype('float32'); a = np.where(a < -1000, np.nan, a); xs = x0 + (np.arange(W) + 0.5) * sx * k; ys = y0 - (np.arange(len(R)) + 0.5) * sy * k
            ci = np.floor((xs - ds.bounds.left) / ds.res[0]).astype(int); ri = np.floor((ds.bounds.top - ys) / ds.res[1]).astype(int); ok = (ri[:, None] >= 0) & (ri[:, None] < ds.height) & (ci[None, :] >= 0) & (ci[None, :] < ds.width)
            t = np.where(ok, a[np.clip(ri, 0, ds.height - 1)[:, None], np.clip(ci, 0, ds.width - 1)[None, :]], np.nan)
    cm = lambda a: np.where(np.isnan(a), -32768, np.clip(np.round(a * 100), -32000, 32000)).astype('int16')
    os.makedirs(os.path.dirname(sal), exist_ok=True); np.savez_compressed(sal, s=cm(s), t=cm(t), geo=np.array([x0, y0, sx * k], 'float64'))
    return '%d x %d · superficie de %.1f a %.1f m · %d %% con dato · %.0f s · %d KB' % (W, len(R), float(np.nanmin(s)), float(np.nanmax(s)), 100 * float(np.mean(~np.isnan(s))), time.time() - t0, os.path.getsize(sal) // 1024)
def ide():
    di('== IDE Uruguay'); R = 'https://visualizador.ide.uy/descargas/datos/'; G = {}
    for e in ('shp', 'dbf', 'shx', 'prj', 'cpg'): G[e] = baja(R + 'Grillas/Urbana/Articulacion_Ortoimagenes_Urbana.' + e, 'grilla-urbana.' + e)
    if not G['shp']: return
    prj = open(G['prj'], encoding='latin-1').read() if G['prj'] else ''; sf = shapefile.Reader(shp=open(G['shp'], 'rb'), dbf=open(G['dbf'], 'rb'), shx=open(G['shx'], 'rb'), encoding='latin-1')
    crs = CRS.from_wkt(prj) if prj else CRS.from_epsg(5381); Ti = Transformer.from_crs(4326, crs, always_xy=True); H = {}; todas = []
    for z, (s_, w, n, e) in ZONAS.items():
        xs, ys = Ti.transform([w, e, w, e], [s_, s_, n, n]); x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); hs = []
        for i in range(len(sf)):
            sh = forma(sf, i)
            if sh is None: continue
            b = sh.bbox
            if b[2] <= x0 or b[0] >= x1 or b[3] <= y0 or b[1] >= y1: continue
            q = sf.record(i).as_dict()
            if q.get('Depto') == 'Montevideo' or q.get('Remesa') == 1: hs.append(q['Nombre'])
        H[z] = hs; todas += [x for x in hs if x not in todas]; di('  ', z, len(hs), 'hojas')
    json.dump({'epsg_grilla': crs.to_epsg(), 'epsg_hojas': 5382, 'zonas': H}, open(os.path.join(DATOS, 'ide-hojas.json'), 'w'), ensure_ascii=False)
    base = R + 'CU_Remesa_01/01_MDT_MDS/01_Ciudad_MVD/'; fin = time.time() + 25 * 60   # si no alcanza el tiempo, la próxima corrida sigue donde quedó
    def una(nom):
        if time.time() > fin: return nom, 'quedó para la próxima'
        try: return nom, hoja(nom, base)
        except Exception as e: return nom, 'ERROR %s %s' % (type(e).__name__, str(e)[:200])
    with ThreadPoolExecutor(4) as ex:
        for nom, que in ex.map(una, todas): di('    ', nom, que)

if __name__ == '__main__':
    for paso in (intendencia, osm, ide):
        try: paso()
        except Exception as e: di('· ERROR en', paso.__name__, type(e).__name__, str(e)[:300])
    open(os.path.join(DATOS, 'bitacora.txt'), 'w').write('\n'.join(L) + '\n')
