# -*- coding: utf-8 -*-
"""Vistas previas «le falta algo tecnológico» (Christian 18/12 22:19): arma /nuevo/portada-t1/, -t2/ y -t3/ desde la portada oficial (index.html de la raíz).
Cada una es la portada de hoy, sin indexar y con su chapita, más su toque propio en tN.css y tN.js (en su carpeta).
    python3 servidor/web/portada/tecno.py        (volver a correrlo si cambia la portada)
"""
import os, re
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
NOM = {'t1': 'El icosaedro vivo', 't2': 'La red en vivo', 't3': 'Plano técnico'}
CHAPA = ('.vprev{position:fixed;z-index:60;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom,0px));margin:0;padding:7px 13px;border-radius:999px;'
         'background:var(--panel);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 0 0 1px var(--li2);color:var(--mut);font:600 12.5px var(--fb);pointer-events:none;white-space:nowrap}'
         '.vprev b{color:#E8813A;margin-left:4px}\n@media (max-width:760px){.vprev{left:auto;right:12px;transform:none;bottom:calc(12px + env(safe-area-inset-bottom,0px));font-size:11.5px;padding:6px 11px}}\n')
base = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read()
for v, nom in NOM.items():
    h = base.replace('<link rel="canonical" href="https://unitytech.uy/">', '<link rel="canonical" href="https://unitytech.uy/">\n<meta name="robots" content="noindex">', 1)
    h = h.replace('</style>\n<script src="/idiomas.js', CHAPA + '</style>\n<link rel="stylesheet" href="/nuevo/portada-%s/%s.css?v=1">\n<script src="/idiomas.js' % (v, v), 1)
    h = h.replace('</main>\n', '</main>\n<p class="vprev" aria-hidden="true"><span>Vista previa · todavía no es la página pública</span><b data-noi18n>%s</b></p>\n' % v.upper(), 1)
    h = h.replace('<script src="/inicio/portada.js?v=2" defer></script>\n', '<script src="/inicio/portada.js?v=2" defer></script>\n<script src="/nuevo/portada-%s/%s.js?v=1" defer></script>\n' % (v, v), 1)
    h = re.sub(r'(data-dic="/i18n/web/" data-v=")(\d+)"', lambda m: m.group(1) + str(max(int(m.group(2)), 20) + 1) + '"', h, count=1)   # diccionarios con los textos nuevos
    extra = os.path.join(RAIZ, 'nuevo', 'portada-' + v, 'html.py')   # lo que cada variante agrega al marcado
    if os.path.exists(extra): h = __import__('runpy').run_path(extra)['cambiar'](h)
    assert h.count('/nuevo/portada-%s/' % v) == 2 and 'noindex' in h and 'vprev' in h, v
    open(os.path.join(RAIZ, 'nuevo', 'portada-' + v, 'index.html'), 'w', encoding='utf-8').write(h)
    print(v, nom, 'listo')
