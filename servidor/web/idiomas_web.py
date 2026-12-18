#!/usr/bin/env python3
"""Suma los idiomas a una web ya armada (Olumi, Ondi y Kliva): la capa común /idiomas.js con el diccionario de las webs (/i18n/web/)
y el selector en el pie. La llaman al final construir.py (Olumi, Ondi) y construir.mjs (Kliva); también se puede correr suelta:
    python3 servidor/web/idiomas_web.py ondi/index.html
IDIOMAS: los que la página ofrece. Se suma uno recién cuando su diccionario está completo para las tres webs (si no, la página saldría mezclada)."""
import sys
IDIOMAS = 'es,en,pt'
V_CAPA, V_DIC = '3', '18'   # subir V_DIC cada vez que cambia /i18n/web/*.json (el navegador guarda el diccionario)
CAB = (f'<script src="/idiomas.js?v={V_CAPA}" data-app="web" data-dic="/i18n/web/" data-v="{V_DIC}" data-langs="{IDIOMAS}"></script>\n'
       '<style>.fidioma-fila{margin-top:22px;grid-column:1/-1}.fidioma{appearance:none;-webkit-appearance:none;background:transparent;color:inherit;font:inherit;font-size:13px;'
       'border:1px solid currentColor;opacity:.75;border-radius:999px;padding:5px 12px;cursor:pointer}.fidioma option{color:#1d1d1f}</style>\n')
PIE = '<div class="fidioma-fila"><select class="fidioma" aria-label="Idioma" data-noi18n></select></div>\n'
GUION = ("<script>/* idioma: el selector del pie se arma con los idiomas que ofrece la página */(function(){var s=document.querySelector('.fidioma'),I=window.idiomas;"
         "if(!s||!I){if(s)s.parentNode.remove();return}s.innerHTML=I.lista.map(function(x){return '<option value=\"'+x[0]+'\" lang=\"'+x[0]+'\">'+x[1]+'</option>'}).join('');"
         "s.value=I.actual();s.onchange=function(){I.cambiar(s.value)}})()</script>\n")
def inyectar(s):
    if 'data-dic="/i18n/web/"' in s: return s
    for a in ('</head>', '</div></footer>', '</body>'): assert s.count(a) == 1, (a, s.count(a))
    return s.replace('</head>', CAB + '</head>').replace('</div></footer>', PIE + '</div></footer>').replace('</body>', GUION + '</body>')
if __name__ == '__main__':
    for p in sys.argv[1:]:
        t = open(p, encoding='utf-8').read(); open(p, 'w', encoding='utf-8').write(inyectar(t)); print('idiomas en', p)
