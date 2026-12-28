#!/usr/bin/env python3
# Ciudad de base · paso 1 (se corre en GitHub, rama ciudad-datos): mirar de dónde se baja cada capa pública. Lo que encuentra queda en datos/explorar.txt.
import json, os, re, time, requests
AQUI = os.path.dirname(os.path.abspath(__file__)); DATOS = os.path.join(AQUI, 'datos'); os.makedirs(DATOS, exist_ok=True)
S = requests.Session(); S.headers['User-Agent'] = 'unitytech-ciudad/1 (+https://unitytech.uy)'
L = []
def di(*a):
    t = ' '.join(str(x) for x in a); print(t, flush=True); L.append(t)
def ver(url, n=600, **k):
    try:
        t0 = time.time(); r = S.get(url, timeout=45, stream=True, **k); c = r.raw.read(n, decode_content=True) if n else b''
        di('·', r.status_code, r.headers.get('content-type'), r.headers.get('content-length'), '%.1fs' % (time.time() - t0), url); r.close(); return r, c
    except Exception as e:
        di('· ERROR', type(e).__name__, str(e)[:140], url); return None, b''
def texto(url, n=400000, **k):
    r, c = ver(url, n, **k); return c.decode('utf-8', 'replace') if r is not None and r.status_code == 200 else ''
def enlaces(t): return sorted(set(re.findall(r'(?:href|src)="([^"]+)"', t)))
def limpio(t): return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', re.sub(r'<(script|style)[^>]*>.*?</\1>', '', t, flags=re.S)))

di('== Intendencia: capas sueltas')
B = 'https://intgis.montevideo.gub.uy/sit/php/common/datos/generar_zip.php?nom_tab=%s&tipo=gis'
for n in ['v_vias_sentido', 'v_mdg_vias', 'v_mdg_manzanas', 'v_mdg_parcelas', 'v_mdg_parcelas_geom', 'v_mdg_accesos', 'v_mdg_espacios_libres', 'v_mdg_puertas', 'v_mdg_numeros_puerta', 'v_mdg_construcciones']:
    r, c = ver(B % n, 8); di('   ', n, c[:4])
di('== Intendencia: catálogo de mapas')
try:
    r = S.post('https://geoweb.montevideo.gub.uy/geonetwork/srv/api/search/records/_search', timeout=60, headers={'accept': 'application/json'},
               json={'from': 0, 'size': 600, '_source': ['resourceTitleObject.default', 'link'], 'query': {'match_all': {}}})
    di('· buscar', r.status_code, len(r.content))
    if r.ok:
        for h in r.json()['hits']['hits']:
            s = h['_source']; ti = (s.get('resourceTitleObject') or {}).get('default'); ls = []
            for l in s.get('link') or []:
                u = l.get('urlObject', {}).get('default') if isinstance(l.get('urlObject'), dict) else l.get('url')
                if u: ls.append(u)
            di('   ', ti, '|', ' , '.join(x for x in ls if re.search(r'zip|generar|shp|wfs|ows|descarg', x, re.I))[:500])
except Exception as e: di('· ERROR catálogo', type(e).__name__, str(e)[:200])
t = texto('https://geoweb.montevideo.gub.uy/geonetwork/srv/spa/q?_content_type=json&fast=index&from=1&to=600&buildSummary=false', 4000000)
if t:
    try:
        M = json.loads(t).get('metadata') or []; M = M if isinstance(M, list) else [M]
        for m in M:
            lk = m.get('link') or []; lk = lk if isinstance(lk, list) else [lk]
            di('   ', m.get('title') or m.get('defaultTitle'), '|', ' , '.join(x for x in lk if re.search(r'zip|generar|shp|wfs|ows|descarg', x, re.I))[:500])
    except Exception as e: di('· q no es json', e, t[:300])
for u in ['https://geoweb.montevideo.gub.uy/geoserver/ows?service=WFS&version=1.1.0&request=GetCapabilities', 'https://sig.montevideo.gub.uy/', 'https://sig.montevideo.gub.uy/content/datos-abiertos',
          'https://intgis.montevideo.gub.uy/sit/mapserv/data/fme/', 'https://intgis.montevideo.gub.uy/sit/php/common/datos/']:
    t = texto(u); di('   ', len(t), limpio(t)[:1200]); di('    enlaces:', ' '.join(enlaces(t))[:2500]); di('    capas:', ' '.join(re.findall(r'<Name>([^<]+)</Name>', t))[:6000])
di('== Catálogos de datos abiertos')
for base in ['https://ckan.montevideo.gub.uy', 'https://ckan-data.montevideo.gub.uy', 'https://catalogodatos.gub.uy']:
    for q in ['padrones montevideo', 'numeros de puerta', 'manzanas montevideo', 'vias montevideo', 'arbolado', 'espacios libres', 'alturas edificacion']:
        t = texto(base + '/api/3/action/package_search?rows=8&q=' + requests.utils.quote(q), 600000)
        try:
            for p in json.loads(t)['result']['results']: di('   ', q, '→', p['title'], '|', ' , '.join('%s %s' % (x.get('format'), x.get('url')) for x in p['resources'])[:600])
        except Exception as e:
            if t: di('    no json', str(e)[:80])
            else: break
di('== IDE Uruguay')
for u in ['https://visualizador.ide.uy/descargas/datos/', 'https://visualizador.ide.uy/descargas/datos/CU_Remesa_01/', 'https://visualizador.ide.uy/descargas/', 'https://visualizador.ide.uy/ideuy/core/load_public_project/ideuy/',
          'https://mapas.ide.uy/geoservicios/WMS/WMS_Uruguay_IDEuy_MDE?service=WMS&request=GetCapabilities', 'https://mapas.ide.uy/geoservicios/WMTS/WMTS_Uruguay_IDEuy_Ortofotos?service=WMTS&request=GetCapabilities']:
    t = texto(u); di('   ', len(t), limpio(t)[:1500]); di('    enlaces:', ' '.join(enlaces(t))[:3000]); di('    capas:', ' | '.join(re.findall(r'<(?:Name|ows:Identifier|ows:Title|Title)>([^<]+)<', t))[:2500])
di('== OpenStreetMap')
ver('https://download.geofabrik.de/south-america/uruguay-latest.osm.pbf', 0)
open(os.path.join(DATOS, 'explorar.txt'), 'w').write('\n'.join(L) + '\n')
