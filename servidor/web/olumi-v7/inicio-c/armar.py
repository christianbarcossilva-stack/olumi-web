#!/usr/bin/env python3
"""Inicio versión C (18/12, vista previa) · «la marca que se mueve».
Christian 18/12 11:54: «la parte de descargas está muy buena, pero la parte de inicio falta mejorar, con alguna animación como la de descargas».
Arma la vista previa de la web de Olumi con este inicio: corre construir.py (la página de hoy, en vista previa) y le cambia la portada de la historia.
uso: armar.py [SALIDA]   (por defecto nuevo/olumi-c/index.html, sin indexar y con la chapita «Vista previa C»)
Piezas: inicio.html (la portada: la marca, la bajada, los botones y la placa), capa.html (el lienzo del pedido, la línea de estado y la hora),
inicio.css, inicio.js. La pública no se toca: para pasarla, ver «Inicio versión C» en ../LEEME.md."""
import os, subprocess, sys, shutil, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__)); V7 = os.path.dirname(AQUI); WEB = os.path.abspath(os.path.join(V7, '..', '..', '..'))
SAL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WEB, 'nuevo', 'olumi-c', 'index.html')
rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read()
os.makedirs(os.path.dirname(SAL), exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    base = os.path.join(tmp, 'index.html'); subprocess.run([sys.executable, os.path.join(V7, 'construir.py'), base, 'previa'], check=True)
    s = open(base, encoding='utf-8').read()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)
# el guion se revisa antes de armar (como construir.py con v7.js)
js = rd('inicio.js').strip()
if shutil.which('node'):
    r = subprocess.run(['node', '--check', os.path.join(AQUI, 'inicio.js')], capture_output=True, text=True); assert r.returncode == 0, 'inicio.js no pasa la revisión:\n' + r.stderr[:600]
# la portada de la historia: la marca gigante en lugar del título solo
a = s.index('<article class="ch hero on"'); b = s.index('</article>', a) + len('</article>'); s = s[:a] + rd('inicio.html').strip() + s[b:]
# la capa del pedido, entre la maqueta y la historia
rep('  <div class="chs">', rd('capa.html').rstrip() + '\n  <div class="chs">')
# el estilo, al final del bloque grande (después de v7, descargas y pedido) y el guion, después del de la página
rep('.vprev{position:fixed;', rd('inicio.css').strip() + '\n.vprev{position:fixed;')
rep('  window.__olumiOk=1;\n})();\n</script>', '  window.__olumiOk=1;\n})();\n</script>\n<script>\n' + js + '\n</script>')
# la chapita: «Vista previa C» y, para comparar, la letra de la marca (la de hoy o Funnel Display)
rep('<p class="vprev gl" aria-hidden="true">Vista previa · todavía no es la página pública</p>',
    '<p class="vprev gl hc-vp" data-noi18n><span>Vista previa C<span class="hc-lg"> · todavía no es la página pública</span></span><span class="hc-letra" role="group" aria-label="Letra de la marca"><button type="button" data-l="" aria-pressed="true"><span class="hc-lg">Letra de hoy</span><span class="hc-sm">Hoy</span></button><button type="button" data-l="funnel" aria-pressed="false">Funnel<span class="hc-lg"> Display</span></button></span></p>')
# desde /nuevo/olumi-c/ el logo de la barra tiene que llevar a la página de Olumi, no a esta copia
rep('href="./"', 'href="/olumi/"', 2)
AVISO = '<!-- Vista previa C del inicio (18/12): se arma con servidor/web/olumi-v7/inicio-c/armar.py (que corre construir.py y le cambia la portada). No se edita a mano. -->'
i = s.lower().index('<!doctype html>') + len('<!doctype html>'); s = s[:i] + '\n' + AVISO + s[i:]
t = SAL + '.tmp'; open(t, 'w', encoding='utf-8').write(s); os.replace(t, SAL)
print('inicio C armado en', SAL, len(s), 'bytes')
