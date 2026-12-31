# -*- coding: utf-8 -*-
"""Arma la portada 2027: junta los trazos con el guion y saca las dos versiones de prueba de la plantilla.
    python3 servidor/web/portada-2027/armar.py
    python3 servidor/web/portada-2027/armar.py oficial      además, la página oficial (/index.html y /inicio/2027/p27.js). Solo con el sí de Christian
Salen nuevo/portada-2027/index.html (abre con la maqueta), cable.html (abre con el cable) y p27.js. No se editan a mano: se tocan plantilla.html y guion.js, acá al lado."""
import hashlib, json, os, re, sys
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(A, '..', '..', '..'); D = os.path.join(R, 'nuevo', 'portada-2027'); lee = lambda *p: open(os.path.join(A, *p), encoding='utf-8').read()
C = json.loads(lee('trazos', 'corte.json')); corte = json.dumps({'r': C['r'], 'h': C['hilos'], 'rh': C['rh'], 'an': C.get('an', 10), 'dx': C.get('dx', 0), 'dy': C.get('dy', 0)}, separators=(',', ':'))
s = lee('guion.js').replace('/*TRAZOS*/0', lee('trazos', 'cable.json')).replace('/*CORTE*/0', corte).replace('/*LUGAR*/0', lee('trazos', 'lugar.json'))
open(os.path.join(D, 'p27.js'), 'w', encoding='utf-8').write(s); print('p27.js', len(s) // 1024, 'KB')
h = re.sub(r'([" ])img/', r'\1/inicio/2027/', lee('plantilla.html')); P = dict(re.findall(r'<!--\[(\w+)\]-->\n(.*?)<!--\[/\1\]-->\n', h, re.S)); h = re.sub(r'<!--\[(\w+)\]-->\n.*?<!--\[/\1\]-->\n', '', h, flags=re.S)
def pag(n, **k):
    o = h
    for a, b in k.items(): o = o.replace('{{' + a + '}}', b)
    assert '{{' not in o, re.findall(r'\{\{.*?\}\}', o); open(os.path.join(D, n), 'w', encoding='utf-8').write(o); print(n, len(o) // 1024, 'KB')
pag('index.html', PRE=P['prelugar'], HERO=P['herolugar'], PANTALLAS=P['pantallasplano'], HILOS=P['hiloscable'], A=' aria-current="page"', B='')
pag('cable.html', PRE=P['precable'], HERO=P['herocable'], PANTALLAS=P['pantallaslugar'], HILOS=P['hilosplano'], A='', B=' aria-current="page"')
if sys.argv[1:] == ['oficial']:   # la que abre con el cable, sin lo de la prueba (elegida por Christian el 30/12/2026)
    o = open(os.path.join(D, 'cable.html'), encoding='utf-8').read()
    def saca(patron, por=''):
        global o
        o, n = re.subn(patron, lambda m: por, o, flags=re.S); assert n == 1, (patron, n)
    saca(r'<meta name="robots" content="noindex,nofollow">', '<link rel="canonical" href="https://unitytech.uy/"><meta property="og:url" content="https://unitytech.uy/">')
    saca(r'<nav class="beta".*?</nav>\n<script>/\* solo en la versión de prueba \*/.*?</script>\n'); saca(r'\.beta\{position:absolute[^\n]*\n')
    saca(r'<meta charset="utf-8">', """<script>if(location.protocol==='http:'&&/(^|\\.)unitytech\\.uy$/.test(location.hostname))location.replace('https:'+location.href.slice(5))</script>\n<meta charset="utf-8">""")
    saca(r'src="p27\.js"', 'src="/inicio/2027/p27.js?v=' + hashlib.md5(s.encode()).hexdigest()[:8] + '"')
    assert 'beta"' not in o and 'nuevo/' not in o and 'noindex' not in o
    open(os.path.join(R, 'index.html'), 'w', encoding='utf-8').write(o); open(os.path.join(R, 'inicio', '2027', 'p27.js'), 'w', encoding='utf-8').write(s); print('OFICIAL', len(o) // 1024, 'KB')
