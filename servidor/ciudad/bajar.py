#!/usr/bin/env python3
# Ciudad de base · paso 1c (se corre en GitHub, rama ciudad-datos): cómo se baja una capa de la Intendencia y de dónde salen las alturas de la IDE.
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

di('== Intendencia: qué devuelve el pedido de una capa')
B = 'https://intgis.montevideo.gub.uy/sit/php/common/datos/generar_zip2.php?nom_tab=%s&tipo=gis'
r, b = trae(B % 'v_mdg_manzanas'); t = b.decode('latin-1', 'replace'); di('    crudo:', json.dumps(t)[:1500]); di('    cabeceras:', dict(r.headers) if r is not None else None)
for u in re.findall(r"""(?:href|src|location(?:\.href)?\s*=|url=)\s*["']?([^"'>\s;]+)""", t, flags=re.I):
    if u.startswith('#') or u.startswith('javascript'): continue
    u2 = requests.compat.urljoin(B % 'x', u); r2, b2 = trae(u2, 5e6); di('     →', u2, b2[:4], len(b2))

di('== IDE: hojas urbanas de Montevideo')
R = 'https://visualizador.ide.uy/descargas/datos/'
for d in ['Grillas/Urbana/', 'CU_Remesa_01/01_MDT_MDS/01_Ciudad_MVD/02_MDS_GeoTIFF_Resolucion_10cm/', 'CU_Remesa_01/01_MDT_MDS/01_Ciudad_MVD/04_MDT_GeoTIFF_Resolucion_100cm/', 'CU_Remesa_02/01_MDT_MDS/', 'CU_Remesa_03/01_MDT_MDS/', 'CU_Remesa_04/01_MDT_MDS/']:
    X = lista(R + d); di('   ', d, len(X), X[:14], '…', X[-3:])
    if 'GeoTIFF' in d: open(os.path.join(DATOS, 'ide-' + ('mds' if 'MDS' in d else 'mdt') + '-remesa01.txt'), 'w').write('\n'.join('%s\t%s' % x for x in X) + '\n')
di('== IDE: alturas por servicio (coberturas)')
r, b = trae('https://mapas.ide.uy/geoserver-raster/ows?service=WCS&version=2.0.1&request=GetCapabilities', 5e6); t = b.decode('utf-8', 'replace'); ids = re.findall(r'<(?:wcs:)?CoverageId>([^<]+)<', t)
di('    coberturas:', len(ids), [x for x in ids if re.search(r'md[st]|relieve|superficie|terreno|urban', x, re.I)])
import numpy as np, rasterio
for cid in [x for x in ids if re.search(r'md[st]|relieve', x, re.I)][:14]:
    r, b = trae('https://mapas.ide.uy/geoserver-raster/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=%s&format=image/tiff&subset=Lat(-34.9080,-34.9053)&subset=Long(-56.2030,-56.1997)' % cid, 60e6)
    if not b or b[:2] not in (b'II', b'MM'): di('     ', cid, 'no es tiff:', limpio(b[:800].decode('utf-8', 'replace'))[:260]); continue
    try:
        with rasterio.MemoryFile(b) as m, m.open() as ds:
            a = ds.read(1).astype('float64'); nd = ds.nodata; v = a[a != nd] if nd is not None else a
            di('     ', cid, 'tiff', ds.width, 'x', ds.height, 'bandas', ds.count, ds.dtypes, 'crs', ds.crs, 'res', ds.res, 'nodata', nd, 'min', float(v.min()) if v.size else None, 'max', float(v.max()) if v.size else None, 'media', float(v.mean()) if v.size else None)
    except Exception as e: di('     ', cid, 'ERROR', type(e).__name__, str(e)[:200])
open(os.path.join(DATOS, 'explorar3.txt'), 'w').write('\n'.join(L) + '\n')
