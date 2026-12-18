#!/usr/bin/env python3
"""Inicio, versión A (18/12, vista previa): «el pedido en vivo, en vidrio».
Christian 18/12: «la parte de descargas está muy buena, pero la parte de inicio falta mejorar, con alguna animación como la de descargas».
Arma la página con construir.py (previa) y le cambia la portada: la tarjeta «Visitas cerradas hoy» pasa a ser la pila de placas (pila.html),
con su estilo (inicio-a.css) y su guion (inicio-a.js). Nada más de la página cambia.
uso: python3 servidor/web/olumi-v7/inicio-a/armar.py [SALIDA]      (por defecto nuevo/olumi-a/index.html)"""
import os, re, shutil, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); V7 = os.path.dirname(AQUI); WEB = os.path.abspath(os.path.join(V7, '..', '..', '..'))
SAL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WEB, 'nuevo', 'olumi-a', 'index.html')
rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read().strip()
if shutil.which('node'):
    r = subprocess.run(['node', '--check', os.path.join(AQUI, 'inicio-a.js')], capture_output=True, text=True); assert r.returncode == 0, 'inicio-a.js no pasa la revisión:\n' + r.stderr[:600]
os.makedirs(os.path.dirname(SAL), exist_ok=True)
subprocess.run([sys.executable, os.path.join(V7, 'construir.py'), SAL, 'previa'], check=True)
s = open(SAL, encoding='utf-8').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)
# la tarjeta suelta → la pila de placas
m = re.search(r'<div class="mini gl" id="mini">.*?<p class="vivo" id="miniV" aria-hidden="true"></p></div>', s, re.S); assert m, 'no está la tarjeta de la portada'
s = s[:m.start()] + rd('pila.html') + s[m.end():]
rep('\n.vprev{position:fixed;', '\n' + rd('inicio-a.css') + '\n.vprev{position:fixed;')
rep('window.__olumiOk=1;\n})();\n</script>', 'window.__olumiOk=1;\n})();\n</script>\n<script>\n' + rd('inicio-a.js') + '\n</script>')
rep('>Vista previa · todavía no es la página pública<', '>Vista previa A · todavía no es la página pública<')
rep('<!-- Esta página se arma con servidor/web/olumi-v7/construir.py', '<!-- Vista previa A del inicio: se arma con servidor/web/olumi-v7/inicio-a/armar.py (que llama a construir.py). Esta página se arma con servidor/web/olumi-v7/construir.py')
# el diccionario trae los textos nuevos de la pila: esta página lo pide con otra versión (la del resto de las webs sigue en idiomas_web.py)
s, n = re.subn(r'data-dic="/i18n/web/" data-v="(\d+)"', lambda x: 'data-dic="/i18n/web/" data-v="%sa"' % x.group(1), s); assert n == 1, n
assert 'id="mini"' not in s and 'id="pila"' in s
# los textos nuevos, en el diccionario de las webs (textos.json): se suman los que falten, nunca se cambia uno que ya esté
import json
T = json.load(open(os.path.join(AQUI, 'textos.json'), encoding='utf-8'))
for L in ('en', 'pt', 'fr', 'zh', 'hi'):
    f = os.path.join(WEB, 'i18n', 'web', L + '.json'); d = json.load(open(f, encoding='utf-8')); nuevos = [k for k in T if k not in d['t']]
    if nuevos:
        for k in nuevos: d['t'][k] = T[k][L]
        open(f, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':'))); print('idiomas:', L, len(nuevos), 'textos nuevos')
tmp = SAL + '.tmp'; open(tmp, 'w', encoding='utf-8').write(s); os.replace(tmp, SAL)
print('inicio A armado en', SAL, len(s), 'bytes')
