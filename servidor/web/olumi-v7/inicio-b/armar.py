#!/usr/bin/env python3
"""Inicio versión B (18/12, vista previa) · «La red de pedidos de tu empresa».
Christian 18/12 11:54: «la parte de descargas está muy buena, pero la parte de inicio falta mejorar, con alguna animación como la de descargas».
Arma la página como la vista previa de siempre (construir.py SALIDA previa) y le pone encima el inicio B:
  red.html   · el plano de calles con los pedidos (dos lienzos) y las chapitas de origen, dentro de la ventana de la maqueta (.cine .bg); la pastilla del teléfono
  placa.html · la placa de vidrio «Hoy en la bandeja» en lugar de la tarjeta «Visitas cerradas hoy» (que queda adentro, con sus mismos ids: v7.js la sigue moviendo)
  inicio.css · su estilo     red.js · su guion (va después del de v7.js)
uso: armar.py [SALIDA]   (por defecto nuevo/olumi-b/index.html; sin indexar y con la chapita «Vista previa B»)"""
import os, re, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); V7 = os.path.dirname(AQUI); WEB = os.path.abspath(os.path.join(V7, '..', '..', '..'))
SAL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WEB, 'nuevo', 'olumi-b', 'index.html')
rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read()
r = subprocess.run(['node', '--check', os.path.join(AQUI, 'red.js')], capture_output=True, text=True); assert r.returncode == 0, 'red.js no pasa la revisión:\n' + r.stderr[:600]
os.makedirs(os.path.dirname(os.path.abspath(SAL)), exist_ok=True)
subprocess.run([sys.executable, os.path.join(V7, 'construir.py'), SAL, 'previa'], check=True)
s = open(SAL, encoding='utf-8').read()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)
rep('<p class="vprev gl" aria-hidden="true">Vista previa · todavía no es la página pública</p>', '<p class="vprev gl" aria-hidden="true">Vista previa B · todavía no es la página pública</p>')
rep('\n.vprev{position:fixed;', '\n' + rd('inicio.css').strip() + '\n.vprev{position:fixed;')
rep('\n.vprev{position:fixed;', '\n@media (max-width:860px){.cb-cuenta{top:calc(126px + env(safe-area-inset-top,0px))}}   /* solo en la vista previa: arriba a la izquierda está la chapita «Vista previa B» */\n.vprev{position:fixed;')
rep('<canvas class="fund" id="fund" aria-hidden="true"></canvas>\n', '<canvas class="fund" id="fund" aria-hidden="true"></canvas>\n' + rd('red.html'))
s, n = re.subn(r'<div class="mini gl" id="mini">.*?<p class="vivo" id="miniV" aria-hidden="true"></p></div>', lambda m: rd('placa.html').strip(), s, flags=re.S); assert n == 1, n
rep('  window.__olumiOk=1;\n})();\n</script>', '  window.__olumiOk=1;\n})();\n</script>\n<script>\n' + rd('red.js').strip() + '\n</script>')
rep('<!-- Esta página se arma con servidor/web/olumi-v7/construir.py', '<!-- Vista previa del inicio B: se arma con servidor/web/olumi-v7/inicio-b/armar.py (construir.py más el inicio B). -->\n<!-- Esta página se arma con servidor/web/olumi-v7/construir.py')
tmp = SAL + '.tmp'; open(tmp, 'w', encoding='utf-8').write(s); os.replace(tmp, SAL)
print('inicio B armado en', SAL, len(s), 'bytes')
