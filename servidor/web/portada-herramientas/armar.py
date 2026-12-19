#!/usr/bin/env python3
"""Portada de unitytech.uy (la de «Lo difícil lo hacemos nosotros», pública desde el 18/12 21:08) + las herramientas gratis de Ondi.
Christian 18/12 20:56: Ondi Scanner, Cámaras y Wifi «no se están promocionando en la web y estaría bueno que aparezcan en descargar».
Parte de index.html y le suma, en «Lo que ya construimos»:
  - una fila «Herramientas gratis de Ondi» debajo de los cuatro productos, con las mismas tarjetas (herramientas.html, estilo.css, guion.js):
    cada una con «Descargar gratis» (el programa de esta compu, de la lista de /descargas.js) y «Ver más»; en el teléfono y la tablet, solo «Ver más»;
  - en la tarjeta de Ondi, la línea «Herramientas de Ondi: Ondi Scanner, gratis / Ondi Cámaras y Ondi Wifi, en prueba» pasa a un enlace a esa fila
    (las tres ya se bajan, versión 1.5.0, y la fila queda justo debajo);
  - en el menú Productos, el pie nombra las tres con su página;
  - la franja de descargas dice «Olumi, Ondi y sus herramientas».
uso: armar.py SALIDA [previa]
  python3 servidor/web/portada-herramientas/armar.py nuevo/portada-herramientas/index.html previa   # la vista previa (sin indexar, con la chapita)
  python3 servidor/web/portada-herramientas/armar.py index.html                                     # la pública (solo con el «sí» de Christian)"""
import os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.abspath(os.path.join(AQUI, '..', '..', '..'))
rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read()
s = open(os.path.join(WEB, 'index.html'), encoding='utf-8').read(); previa = len(sys.argv) > 2 and sys.argv[2] == 'previa'
assert 'id="herramientas"' not in s, 'la portada ya tiene las herramientas'
def rep(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)
vdl = re.search(r'/descargas\.js\?v=(\d+)', open(os.path.join(WEB, 'descargas', 'index.html'), encoding='utf-8').read()).group(1)   # la misma versión que ya guardó el navegador
rep('\n</style>\n<script src="/idiomas.js', '\n' + rd('estilo.css').strip() + '\n</style>\n<script src="/idiomas.js')
rep('  <div class="bajar" data-a><p>Descargas de Olumi, Ondi y Ondi Scanner, con un botón para cada sistema.</p>', rd('herramientas.html') + '  <div class="bajar" data-a><p>Descargas de Olumi, Ondi y sus herramientas, con un botón para cada sistema.</p>')
rep('<p class="h"><span>Herramientas de Ondi:</span> <a href="/ondi/scanner/">Ondi Scanner, gratis</a><br><span>Ondi Cámaras y Ondi Wifi, en prueba</span></p>', '<p class="h"><a href="#herramientas">Sus herramientas, gratis</a></p>')
rep('<p class="bp-pie"><span>Herramientas de Ondi:</span><a href="/ondi/scanner/">Ondi Scanner, gratis</a><span>Ondi Cámaras y Ondi Wifi, en prueba</span></p>', '<p class="bp-pie"><span>Herramientas gratis de Ondi:</span><a href="/ondi/scanner/">Scanner</a><a href="/ondi/camaras/">Cámaras</a><a href="/ondi/wifi/">Wifi</a></p>')
rep('</body>', rd('guion.js').strip().replace('__VDL__', vdl) + '\n</body>')
if previa:
    rep('<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"')
    s, n = re.subn(r'(src="/idiomas\.js[^"]*"[^>]*data-v=")(\d+)', lambda m: m.group(1) + str(int(m.group(2)) + 1), s); assert n == 1   # el diccionario nuevo (la pública lo sube al pasar)
    rep('\n</style>\n<script src="/idiomas.js', '\n.vprev{position:fixed;z-index:60;left:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));margin:0;padding:7px 13px;border-radius:999px;background:var(--panel);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 0 0 1px var(--li2);color:var(--mut);font:600 12.5px var(--fb);pointer-events:none}\n@media (max-width:760px){.vprev{bottom:calc(12px + env(safe-area-inset-bottom,0px));left:12px;font-size:11.5px;padding:6px 11px}}\n</style>\n<script src="/idiomas.js')
    rep('<footer>', '<p class="vprev" aria-hidden="true">Vista previa · todavía no es la página pública</p>\n<footer>')
out = sys.argv[1]; os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
open(out + '.tmp', 'w', encoding='utf-8').write(s); os.replace(out + '.tmp', out)
print('portada armada en', out, len(s), 'bytes', '(vista previa)' if previa else '')
