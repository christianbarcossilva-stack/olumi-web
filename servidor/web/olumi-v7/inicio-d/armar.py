#!/usr/bin/env python3
"""Inicio versión D (18/12, vista previa) · la mezcla de A, B y C. Christian 18/12 15:36: «Mezcla sí y vemos qué sale».
Arma la vista previa de la web de Olumi con este inicio: corre construir.py (la página de hoy, en vista previa) y le cambia la portada de la historia.
uso: armar.py [SALIDA]   (por defecto nuevo/olumi-d/index.html, sin indexar y con la chapita «Vista previa · mezcla»)
Piezas: inicio.html (la portada: la marca de C, la bajada, los botones y la pila de A), capa.html (el lienzo del pedido, la chapita del WhatsApp y la hora),
red.html (el lienzo del plano de B, dentro de la ventana de la maqueta), inicio.css, inicio.js. Los textos nuevos: idiomas.py.
La pública no se toca: para pasarla, ver «Inicio versión D · mezcla» en ../LEEME.md."""
import os, subprocess, sys, shutil, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__)); V7 = os.path.dirname(AQUI); WEB = os.path.abspath(os.path.join(V7, '..', '..', '..'))
SAL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WEB, 'nuevo', 'olumi-d', 'index.html')
rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read()
if shutil.which('node'):   # el guion se revisa antes de armar (como construir.py con v7.js)
    r = subprocess.run(['node', '--check', os.path.join(AQUI, 'inicio.js')], capture_output=True, text=True); assert r.returncode == 0, 'inicio.js no pasa la revisión:\n' + r.stderr[:600]
os.makedirs(os.path.dirname(SAL), exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    base = os.path.join(tmp, 'index.html'); subprocess.run([sys.executable, os.path.join(V7, 'construir.py'), base, 'previa'], check=True)
    s = open(base, encoding='utf-8').read()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)
# la portada de la historia: la marca gigante y la pila en lugar del título solo y la tarjeta
a = s.index('<article class="ch hero on"'); b = s.index('</article>', a) + len('</article>'); s = s[:a] + rd('inicio.html').strip() + s[b:]
assert 'id="mini"' not in s and 'id="pila"' in s
# el plano, dentro de la ventana de la maqueta (arriba de la escena y su sombra); la capa del pedido, entre la maqueta y la historia
rep('<canvas class="fund" id="fund" aria-hidden="true"></canvas>\n', '<canvas class="fund" id="fund" aria-hidden="true"></canvas>\n' + rd('red.html'))
rep('  <div class="chs">', rd('capa.html').rstrip() + '\n  <div class="chs">')
# el estilo, al final del bloque grande (después de v7, descargas y pedido) y el guion, después del de la página
rep('.vprev{position:fixed;', rd('inicio.css').strip() + '\n.vprev{position:fixed;')
rep('  window.__olumiOk=1;\n})();\n</script>', '  window.__olumiOk=1;\n})();\n</script>\n<script>\n' + rd('inicio.js').strip() + '\n</script>')
# la chapita: «Vista previa · mezcla» y, para comparar, la letra de la marca (la de hoy o Funnel Display), como en C
rep('<p class="vprev gl" aria-hidden="true">Vista previa · todavía no es la página pública</p>',
    '<p class="vprev gl hc-vp" data-noi18n><span><span class="hd-vpl">Vista previa · mezcla</span><span class="hd-vps">Mezcla</span><span class="hc-lg"> · todavía no es la página pública</span></span><span class="hc-letra" role="group" aria-label="Letra de la marca"><button type="button" data-l="" aria-pressed="true"><span class="hc-lg">Letra de hoy</span><span class="hc-sm">Hoy</span></button><button type="button" data-l="funnel" aria-pressed="false">Funnel<span class="hc-lg"> Display</span></button></span></p>')
# desde /nuevo/olumi-d/ el logo de la barra tiene que llevar a la página de Olumi, no a esta copia
rep('href="./"', 'href="/olumi/"', 2)
AVISO = '<!-- Vista previa D del inicio (18/12, la mezcla de A, B y C): se arma con servidor/web/olumi-v7/inicio-d/armar.py (que corre construir.py y le cambia la portada). No se edita a mano. -->'
i = s.lower().index('<!doctype html>') + len('<!doctype html>'); s = s[:i] + '\n' + AVISO + s[i:]
t = SAL + '.tmp'; open(t, 'w', encoding='utf-8').write(s); os.replace(t, SAL)
print('inicio D armado en', SAL, len(s), 'bytes')
