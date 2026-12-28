#!/usr/bin/env python3
# Ciudad de base · paso 1b (se corre en GitHub, rama ciudad-datos): mirar cómo viene cada capa (campos, cantidades, proyección) y cómo se piden las alturas.
import io, json, os, re, time, zipfile, requests
AQUI = os.path.dirname(os.path.abspath(__file__)); DATOS = os.path.join(AQUI, 'datos'); os.makedirs(DATOS, exist_ok=True)
S = requests.Session(); S.headers['User-Agent'] = 'unitytech-ciudad/1 (+https://unitytech.uy)'
L = []
def di(*a):
    t = ' '.join(str(x) for x in a); print(t, flush=True); L.append(t)
def trae(url, tope=400e6, **k):
    try:
        t0 = time.time(); r = S.get(url, timeout=240, stream=True, **k); b = bytearray()
        for c in r.iter_content(1 << 20):
            b += c
            if len(b) > tope: break
        di('·', r.status_code, r.headers.get('content-type'), len(b), '%.1fs' % (time.time() - t0), url); return r, bytes(b)
    except Exception as e:
        di('· ERROR', type(e).__name__, str(e)[:160], url); return None, b''
def limpio(t): return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', re.sub(r'<(script|style)[^>]*>.*?</\1>', '', t, flags=re.S)))
def lista(url):
    r, b = trae(url, 3e6); t = b.decode('utf-8', 'replace'); return [(h, s) for h, s in re.findall(r'<a href="([^"?][^"]*)"[^>]*>.*?</a>\s*</td>\s*<td[^>]*>\s*([^<]*)<', t, flags=re.S)] or [(h, '') for h in re.findall(r'href="([^"?/][^"]*)"', t)]

import shapefile
di('== Intendencia: cómo viene cada capa')
B = 'https://intgis.montevideo.gub.uy/sit/php/common/datos/generar_zip2.php?nom_tab=%s&tipo=gis'
for n in ['v_mdg_manzanas', 'v_sig_vias', 'v_mdg_accesos', 'v_mdg_parcelas_geom', 'mdg_costas', 'v_mdg_espacios_libres', 'v_mdg_espacios_publicos', 'mdg_espacios_libres']:
    r, b = trae(B % n)
    if b[:2] != b'PK': di('    no es zip:', limpio(b[:3000].decode('latin-1', 'replace'))[:500]); continue
    try:
        z = zipfile.ZipFile(io.BytesIO(b)); N = z.namelist(); di('    archivos:', [(x, z.getinfo(x).file_size) for x in N])
        shp = next(x for x in N if x.lower().endswith('.shp')); base = shp[:-4]; lee = lambda e: io.BytesIO(z.read(next(x for x in N if x.lower() == (base + e).lower())))
        prj = next((z.read(x).decode('latin-1')[:300] for x in N if x.lower().endswith('.prj')), ''); di('    prj:', prj)
        for enc in ('utf-8', 'latin-1'):
            try:
                sf = shapefile.Reader(shp=lee('.shp'), dbf=lee('.dbf'), shx=lee('.shx'), encoding=enc); rec = [sf.record(i).as_dict() for i in (0, len(sf) // 2, len(sf) - 1)]; break
            except UnicodeDecodeError: continue
        di('    letra:', enc, '· tipo', sf.shapeTypeName, '· cantidad', len(sf), '· caja', [round(v, 1) for v in sf.bbox]); di('    campos:', [(f[0], f[1], f[2]) for f in sf.fields[1:]])
        for q in rec: di('    ej:', json.dumps(q, ensure_ascii=False, default=str)[:600])
        s0 = sf.shape(len(sf) // 2); di('    forma ej:', s0.shapeTypeName, len(s0.points), 'puntos', len(s0.parts), 'partes', [tuple(round(v, 2) for v in p) for p in s0.points[:4]])
        if n == 'v_mdg_accesos':   # una calle cualquiera, para ver cómo viene una dirección
            k = [f[0] for f in sf.fields[1:]]; c = 0
            for i, q in enumerate(sf.iterRecords()):
                if any(isinstance(v, str) and 'DIECIOCHO DE JULIO' in v.upper() for v in q):
                    di('    18 de Julio:', json.dumps(q.as_dict(), ensure_ascii=False, default=str)[:400], [round(v, 2) for v in sf.shape(i).points[0]]); c += 1
                    if c >= 3: break
    except Exception as e: di('    ERROR al leer', type(e).__name__, str(e)[:200])

di('== IDE: hojas urbanas')
R = 'https://visualizador.ide.uy/descargas/datos/'
for d in ['Grillas/', 'CU_Remesa_01/01_MDT_MDS/', 'CU_Remesa_05/01_MDT_MDS/']:
    X = lista(R + d); di('   ', d, len(X), X[:40])
    for h, s in X[:3]:
        if h.endswith('/'):
            Y = lista(R + d + h); di('     ', h, len(Y), Y[:12])
            for h2, s2 in Y[:2]:
                if h2.endswith('/'): Z = lista(R + d + h + h2); di('       ', h2, len(Z), Z[:8])
di('== IDE: alturas por servicio')
for u in ['https://mapas.ide.uy/geoserver-raster/relieve/ows?service=WCS&version=2.0.1&request=GetCapabilities', 'https://mapas.ide.uy/geoserver-raster/ows?service=WCS&version=2.0.1&request=GetCapabilities',
          'https://mapas.ide.uy/geoserver-raster/relieve/ows?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=relieve__mds_urbana',
          'https://mapas.ide.uy/geoserver-raster/relieve/ows?service=WMS&version=1.1.1&request=GetCapabilities']:
    r, b = trae(u, 3e6); t = b.decode('utf-8', 'replace'); di('    ', limpio(t)[:1500]); di('    ids:', re.findall(r'<(?:wcs:)?CoverageId>([^<]+)<', t)[:20], re.findall(r'<Name>([^<]+)</Name>', t)[:20], re.findall(r'<BoundingBox[^>]+>', t)[:6])
# una prueba chica: 300 × 300 m en la Ciudad Vieja (Plaza Matriz), pedida como GeoTIFF, por los dos caminos
import numpy as np
try:
    import rasterio
    for nom, u in [('wcs', 'https://mapas.ide.uy/geoserver-raster/relieve/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=relieve__mds_urbana&format=image/tiff&subset=Lat(-34.9080,-34.9053)&subset=Long(-56.2030,-56.1997)'),
                   ('wcs1', 'https://mapas.ide.uy/geoserver-raster/relieve/ows?service=WCS&version=1.0.0&request=GetCoverage&coverage=relieve:mds_urbana&format=GeoTIFF&crs=EPSG:4326&bbox=-56.2030,-34.9080,-56.1997,-34.9053&width=600&height=600'),
                   ('wms', 'https://mapas.ide.uy/geoserver-raster/relieve/ows?service=WMS&version=1.1.1&request=GetMap&layers=relieve:mds_urbana&styles=&format=image/geotiff&srs=EPSG:4326&bbox=-56.2030,-34.9080,-56.1997,-34.9053&width=600&height=600')]:
        r, b = trae(u, 30e6)
        if not b or b[:2] not in (b'II', b'MM'): di('    ', nom, 'no es tiff:', limpio(b[:1500].decode('utf-8', 'replace'))[:400]); continue
        with rasterio.MemoryFile(b) as m, m.open() as ds:
            a = ds.read(1); di('    ', nom, 'tiff', ds.width, 'x', ds.height, 'bandas', ds.count, ds.dtypes, 'crs', ds.crs, 'res', ds.res, 'nodata', ds.nodata, 'min', float(np.nanmin(a)), 'max', float(np.nanmax(a)), 'media', float(np.nanmean(a)))
except Exception as e: di('   ERROR alturas', type(e).__name__, str(e)[:300])
open(os.path.join(DATOS, 'explorar2.txt'), 'w').write('\n'.join(L) + '\n')
