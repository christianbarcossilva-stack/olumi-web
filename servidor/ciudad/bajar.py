#!/usr/bin/env python3
# Ciudad de base · paso 1 (se corre en GitHub, rama ciudad-datos): baja los datos públicos, los recorta a las zonas y los deja en datos/.
#   · Intendencia de Montevideo (SIG, datos abiertos): manzanas, parcelas (padrones), vías, costas, espacios libres y direcciones oficiales (números de puerta).
#   · OpenStreetMap (extracto de Uruguay de Geofabrik, licencia ODbL): edificios, calles, vías, verde, muros, árboles.
#   · IDE Uruguay (vuelo 2017-2018, datos abiertos): hojas urbanas de 1 km del modelo de terreno (1 m) y de superficie (10 cm), para la altura real de cada edificio.
# Todo sale en latitud y longitud (WGS84). Nada de esto es de ningún cliente: las zonas son barrios enteros.
import gzip, io, json, os, re, subprocess, sys, time, zipfile, requests, shapefile
from pyproj import CRS, Transformer
AQUI = os.path.dirname(os.path.abspath(__file__)); DATOS = os.path.join(AQUI, 'datos'); CACHE = os.path.expanduser('~/ciudad-cache'); os.makedirs(DATOS, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
ZONAS = {'centro': (-34.920, -56.228, -34.878, -56.178)}   # sur, oeste, norte, este: el puerto, Ciudad Vieja, Centro y Aguada
S = requests.Session(); S.headers['User-Agent'] = 'unitytech-ciudad/1 (+https://unitytech.uy)'
L = []
def di(*a):
    t = ' '.join(str(x) for x in a); print(t, flush=True); L.append(t)
def baja(url, nombre, tope=900e6):   # a la carpeta de paso (se guarda entre corridas); devuelve el camino o None
    f = os.path.join(CACHE, nombre)
    if os.path.exists(f) and os.path.getsize(f) > 0: di('· ya estaba', nombre, os.path.getsize(f)); return f
    try:
        t0 = time.time(); n = 0
        with S.get(url, timeout=300, stream=True) as r:
            if r.status_code != 200: di('· ERROR', r.status_code, url); return None
            with open(f + '.p', 'wb') as o:
                for c in r.iter_content(1 << 20):
                    o.write(c); n += len(c)
                    if n > tope: di('· demasiado grande, se corta', url); return None
        os.replace(f + '.p', f); dt = time.time() - t0; di('· bajado', nombre, n, 'bytes en %.0f s (%.1f MB/s)' % (dt, n / 1e6 / max(dt, 0.01))); return f
    except Exception as e: di('· ERROR', type(e).__name__, str(e)[:160], url); return None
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
def val(v): return v.isoformat() if hasattr(v, 'isoformat') else v.strip() if isinstance(v, str) else v

# ---------------------------------------------------------------- Intendencia
def intendencia():
    di('== Intendencia de Montevideo'); B = 'https://intgis.montevideo.gub.uy/sit/'
    for capa, tab, toda in [('manzanas', 'v_mdg_manzanas', 0), ('vias', 'v_sig_vias', 0), ('costas', 'mdg_costas', 0), ('libres', 'v_mdg_espacios_libres', 0), ('parcelas', 'v_mdg_parcelas_geom', 0), ('puertas', 'v_mdg_accesos', 1)]:
        try:
            f = os.path.join(CACHE, tab + '.zip')
            if not os.path.exists(f):
                r = S.get(B + 'php/common/datos/generar_zip2.php?nom_tab=%s&tipo=gis' % tab, timeout=600); m = re.search(r"action\s*=\s*'([^']+\.zip)'", r.text)   # primero se pide que lo arme; después se baja
                if not m: di('· ERROR: no dio el archivo', tab, re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', r.text))[:200]); continue
                f = baja(requests.compat.urljoin(B, m.group(1)), tab + '.zip')
                if not f: continue
            sf, prj, enc = lector(f); C = [x[0] for x in sf.fields[1:]]; T = Transformer.from_crs(CRS.from_wkt(prj) if prj else CRS.from_epsg(31981), 4326, always_xy=True)
            di('  ', capa, '·', sf.shapeTypeName, len(sf), 'letra', enc, '· proyección', (CRS.from_wkt(prj).to_epsg() if prj else None), '· campos', [(x[0], x[1], x[2]) for x in sf.fields[1:]])
            for i in (0, len(sf) // 2): di('     ej:', json.dumps({k: val(v) for k, v in sf.record(i).as_dict().items()}, ensure_ascii=False, default=str)[:500])
            if toda:   # las direcciones van de toda la ciudad, en columnas (pesa menos): así cualquier dirección se encuentra sin volver a bajar nada
                cols = {k: [] for k in C}; X = []; Y = []
                for sr in sf.iterShapeRecords():
                    if not sr.shape.points: continue
                    x, y = T.transform(*sr.shape.points[0]); X.append(round(x, 7)); Y.append(round(y, 7))
                    for k, v in zip(C, sr.record): cols[k].append(val(v))
                guarda('ciudad/%s.json.gz' % capa, {'capa': tab, 'campos': C, 'lon': X, 'lat': Y, 'c': cols}); continue
            Ti = Transformer.from_crs(4326, CRS.from_wkt(prj) if prj else CRS.from_epsg(31981), always_xy=True)
            for z, (s_, w, n, e) in ZONAS.items():
                xs, ys = Ti.transform([w, e, w, e], [s_, s_, n, n]); x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); F = []
                for i, sh in enumerate(sf.iterShapes()):
                    if not sh.points: continue
                    b = sh.bbox
                    if b[2] < x0 or b[0] > x1 or b[3] < y0 or b[1] > y1: continue
                    F.append([[val(v) for v in sf.record(i)], anillos(sh, T)])
                guarda('%s/im-%s.json.gz' % (z, capa), {'capa': tab, 'campos': C, 'tipo': sf.shapeTypeName, 'f': F}); di('     ', z, len(F), 'de', len(sf))
        except Exception as e: di('· ERROR en', capa, type(e).__name__, str(e)[:300])

# ---------------------------------------------------------------- OpenStreetMap
def osm():
    di('== OpenStreetMap'); f = baja('https://download.geofabrik.de/south-america/uruguay-latest.osm.pbf', 'uruguay.osm.pbf')
    if not f: return
    CL = ('building', 'highway', 'railway', 'natural', 'leisure', 'landuse', 'waterway', 'barrier', 'man_made', 'amenity', 'aeroway', 'bridge', 'tourism', 'historic')
    for z, (s_, w, n, e) in ZONAS.items():
        try:
            a = os.path.join(CACHE, z + '.osm.pbf'); g = os.path.join(CACHE, z + '.geojsonseq')
            subprocess.run(['osmium', 'extract', '-O', '-b', '%f,%f,%f,%f' % (w, s_, e, n), '-s', 'smart', '-o', a, f], check=True); subprocess.run(['osmium', 'export', '-O', '-f', 'geojsonseq', '--geometry-types=point,linestring,polygon', '-o', g, a], check=True)
            F = []; cu = {}
            for ln in open(g, encoding='utf-8'):
                ln = ln.strip('\x1e\n ')
                if not ln: continue
                o = json.loads(ln); p = o.get('properties') or {}; ge = o.get('geometry') or {}; k = next((c for c in CL if c in p), None)
                if not k or (ge.get('type') == 'Point' and not (p.get('natural') == 'tree' or p.get('highway') in ('traffic_signals', 'street_lamp', 'bus_stop') or p.get('man_made') or p.get('amenity') in ('bench', 'waste_basket', 'fountain'))): continue
                red = lambda c: [[round(x, 7), round(y, 7)] for x, y in c]; t = ge.get('type'); c = ge.get('coordinates')
                c = red([c])[0] if t == 'Point' else red(c) if t == 'LineString' else [red(r) for r in c] if t == 'Polygon' else [[red(r) for r in pol] for pol in c] if t == 'MultiPolygon' else None
                if c is None: continue
                F.append([p, t, c]); cu[k] = cu.get(k, 0) + 1
            guarda('%s/osm.json.gz' % z, {'fuente': '© colaboradores de OpenStreetMap (ODbL), extracto de Geofabrik', 'f': F}); di('  ', z, len(F), 'cosas ·', cu)
        except Exception as e: di('· ERROR en OSM', z, type(e).__name__, str(e)[:300])

# ---------------------------------------------------------------- IDE Uruguay: qué hojas tocan cada zona, el terreno, y cuánto tarda una hoja de superficie
def ide():
    di('== IDE Uruguay'); R = 'https://visualizador.ide.uy/descargas/datos/'; G = {}
    for e in ('shp', 'dbf', 'shx', 'prj', 'cpg'):
        G[e] = baja(R + 'Grillas/Urbana/Articulacion_Ortoimagenes_Urbana.' + e, 'grilla-urbana.' + e)
    if not G['shp']: return
    prj = open(G['prj'], encoding='latin-1').read() if G['prj'] else ''; sf = shapefile.Reader(shp=open(G['shp'], 'rb'), dbf=open(G['dbf'], 'rb'), shx=open(G['shx'], 'rb'), encoding='latin-1'); C = [x[0] for x in sf.fields[1:]]
    crs = CRS.from_wkt(prj) if prj else CRS.from_epsg(5382); T = Transformer.from_crs(crs, 4326, always_xy=True); Ti = Transformer.from_crs(4326, crs, always_xy=True)
    di('   grilla urbana:', len(sf), 'hojas · proyección', crs.to_epsg(), crs.name, '· campos', C); di('     ej:', json.dumps(sf.record(0).as_dict(), ensure_ascii=False, default=str)[:400], [round(v, 1) for v in sf.shape(0).bbox])
    H = {}
    for z, (s_, w, n, e) in ZONAS.items():
        xs, ys = Ti.transform([w, e, w, e], [s_, s_, n, n]); x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); hs = []
        for i, sh in enumerate(sf.iterShapes()):
            b = sh.bbox
            if b[2] <= x0 or b[0] >= x1 or b[3] <= y0 or b[1] >= y1: continue
            hs.append({**{k: val(v) for k, v in sf.record(i).as_dict().items()}, 'caja': [round(v, 2) for v in b]})
        H[z] = hs; di('  ', z, len(hs), 'hojas:', [next((str(v) for v in h.values() if isinstance(v, str) and re.match(r'^[A-Z]\d\d[A-Z]\d[A-Z]\d$', v)), '?') for h in hs])
    json.dump({'proyeccion': crs.to_wkt(), 'epsg': crs.to_epsg(), 'zonas': H}, open(os.path.join(DATOS, 'ide-hojas.json'), 'w'), ensure_ascii=False, indent=0)
    # una hoja de superficie de prueba: cuánto pesa, cuánto tarda y cómo viene
    try:
        import rasterio, numpy as np
        nom = next((v for h in H.get('centro', []) for v in h.values() if isinstance(v, str) and re.match(r'^[A-Z]\d\d[A-Z]\d[A-Z]\d$', v)), None)
        if nom:
            B = R + 'CU_Remesa_01/01_MDT_MDS/01_Ciudad_MVD/'
            for tipo, carp in (('MDT', '04_MDT_GeoTIFF_Resolucion_100cm'), ('MDS', '02_MDS_GeoTIFF_Resolucion_10cm')):
                f = baja('%s%s/%s_%s_Remesa_01_MVD.tif' % (B, carp, nom, tipo), '%s_%s.tif' % (nom, tipo))
                if not f: continue
                with rasterio.open(f) as ds:
                    t0 = time.time(); a = ds.read(1, out_shape=(max(1, ds.height // 5), max(1, ds.width // 5))) if tipo == 'MDS' else ds.read(1); v = a[a != ds.nodata] if ds.nodata is not None else a
                    di('    ', tipo, nom, ds.width, 'x', ds.height, ds.dtypes, 'proyección', ds.crs, 'paso', ds.res, 'sin dato', ds.nodata, 'bloques', ds.block_shapes[0], 'compresión', ds.compression, 'vistas', ds.overviews(1), '· min %.2f max %.2f media %.2f' % (float(v.min()), float(v.max()), float(v.mean())), '· leído en %.1f s' % (time.time() - t0), 'caja', [round(x, 1) for x in ds.bounds])
    except Exception as e: di('· ERROR en la hoja de prueba', type(e).__name__, str(e)[:300])

if __name__ == '__main__':
    for paso in (intendencia, osm, ide):
        try: paso()
        except Exception as e: di('· ERROR en', paso.__name__, type(e).__name__, str(e)[:300])
    open(os.path.join(DATOS, 'bitacora.txt'), 'w').write('\n'.join(L) + '\n')
