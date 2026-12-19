#!/usr/bin/env python3
"""Suma los idiomas a una web ya armada (Olumi, Ondi y Kliva): la capa común /idiomas.js con el diccionario de las webs (/i18n/web/)
y el control para elegirlo en el pie. La llaman al final construir.py (Olumi, Ondi) y construir.mjs (Kliva); también se puede correr suelta:
    python3 servidor/web/idiomas_web.py ondi/index.html
IDIOMAS: los que la página ofrece. Se suma uno recién cuando su diccionario está completo para las tres webs (si no, la página saldría mezclada)."""
import sys
IDIOMAS = 'es,en,pt'
V_CAPA, V_DIC = '4', '22'   # subir V_DIC cada vez que cambia /i18n/web/*.json (el navegador guarda el diccionario)
# el control es el común de /idiomas.js (Christian 18/12: «una pestaña que elijas el idioma»); acá solo va dónde y la estética de cada marca
# (estilo: variables del control, por ejemplo '--idm-acento:#0B5FFF;--idm-acento-n:#6E9BFF;--idm-radio:4px' = color de día, de noche y esquinas)
def inyectar(s, estilo=''):
    if 'data-dic="/i18n/web/"' in s: return s
    for a in ('</head>', '</div></footer>'): assert s.count(a) == 1, (a, s.count(a))
    cab = (f'<script src="/idiomas.js?v={V_CAPA}" data-app="web" data-dic="/i18n/web/" data-v="{V_DIC}" data-langs="{IDIOMAS}"></script>\n'
           f'<style>.fidioma-fila{{margin-top:22px;grid-column:1/-1;{estilo}}}</style>\n')
    return s.replace('</head>', cab + '</head>').replace('</div></footer>', '<div class="fidioma-fila"><span data-idiomas></span></div>\n</div></footer>')
if __name__ == '__main__':   # python3 idiomas_web.py PAGINA [--estilo='--idm-acento:#…']
    ac = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--estilo=')), '')
    for p in (a for a in sys.argv[1:] if not a.startswith('--')):
        t = open(p, encoding='utf-8').read(); open(p, 'w', encoding='utf-8').write(inyectar(t, ac)); print('idiomas en', p)
