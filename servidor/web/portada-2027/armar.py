# -*- coding: utf-8 -*-
"""Arma la portada 2027: junta los trazos con el guion y saca las dos versiones de prueba de la plantilla.
    python3 servidor/web/portada-2027/armar.py
Salen nuevo/portada-2027/index.html (abre con la maqueta), cable.html (abre con el cable) y p27.js. No se editan a mano: se tocan plantilla.html y guion.js, acá al lado."""
import json, os, re
A = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(A, '..', '..', '..', 'nuevo', 'portada-2027'); lee = lambda *p: open(os.path.join(A, *p), encoding='utf-8').read()
C = json.loads(lee('trazos', 'corte.json')); corte = json.dumps({'r': C['r'], 'h': C['hilos'], 'rh': C['rh'], 'an': C.get('an', 10), 'dx': C.get('dx', 0), 'dy': C.get('dy', 0)}, separators=(',', ':'))
s = lee('guion.js').replace('/*TRAZOS*/0', lee('trazos', 'cable.json')).replace('/*CORTE*/0', corte).replace('/*LUGAR*/0', lee('trazos', 'lugar.json'))
open(os.path.join(D, 'p27.js'), 'w', encoding='utf-8').write(s); print('p27.js', len(s) // 1024, 'KB')
h = lee('plantilla.html'); P = dict(re.findall(r'<!--\[(\w+)\]-->\n(.*?)<!--\[/\1\]-->\n', h, re.S)); h = re.sub(r'<!--\[(\w+)\]-->\n.*?<!--\[/\1\]-->\n', '', h, flags=re.S)
def pag(n, **k):
    o = h
    for a, b in k.items(): o = o.replace('{{' + a + '}}', b)
    assert '{{' not in o, re.findall(r'\{\{.*?\}\}', o); open(os.path.join(D, n), 'w', encoding='utf-8').write(o); print(n, len(o) // 1024, 'KB')
pag('index.html', PRE=P['prelugar'], HERO=P['herolugar'], PANTALLAS=P['pantallasplano'], HILOS=P['hiloscable'], A=' aria-current="page"', B='')
pag('cable.html', PRE=P['precable'], HERO=P['herocable'], PANTALLAS=P['pantallaslugar'], HILOS=P['hilosplano'], A='', B=' aria-current="page"')
