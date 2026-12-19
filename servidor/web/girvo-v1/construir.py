#!/usr/bin/env python3
"""Arma la web pública de Girvo (unitytech.uy/girvo/) a partir de estas piezas. No editar girvo/index.html a mano: es el resultado.
    python3 servidor/web/girvo-v1/construir.py                 → escribe girvo/index.html
    python3 servidor/web/girvo-v1/construir.py /tmp/x.html     → otra salida (para probar)
Pega web.css y web.js en pagina.html, suma los idiomas (la capa común /idiomas.js con el diccionario propio de esta web, /i18n/girvo/)
y controla que cada texto que se ve esté traducido en los cinco diccionarios: si falta uno, no escribe nada y dice cuál."""
import json, os, re, sys
from html.parser import HTMLParser
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(AQUI, '../../..'))
IDIOMAS = ['es', 'en', 'pt', 'fr', 'zh', 'hi']
V_CAPA, V_DIC = '4', '3'   # subir V_DIC cada vez que cambia /i18n/girvo/*.json (el navegador guarda el diccionario)
# textos que no están en el HTML: los pone el guion (web.js) o la pieza común del interruptor de día y noche (/tema.js)
EXTRA = ['Abrir tu Girvo', 'Si falla', 'Modo noche']
# el idioma elegido acá vale también para las otras webs de Unity Tech (data-comparte="web"); el control es el común de /idiomas.js, con el aguamarina de Girvo
CAB = (f'<script src="/idiomas.js?v={V_CAPA}" data-app="girvo-web" data-comparte="web" data-dic="/i18n/girvo/" data-v="{V_DIC}" data-langs="{",".join(IDIOMAS)}"></script>\n'
       '<style>.fidioma-fila{margin-top:22px;--idm-acento:#0B8F78;--idm-acento-n:#1FD1B2}</style>\n')
PIE = '<div class="fidioma-fila"><span data-idiomas></span></div>\n'

def leer(n): return open(os.path.join(AQUI, n), encoding='utf-8').read()

class Textos(HTMLParser):
    """Junta lo que la capa de idiomas traduce: cada texto (sin scripts, estilos ni data-noi18n) y los atributos title, aria-label y placeholder."""
    VACIOS = {'img', 'br', 'meta', 'link', 'input', 'source', 'hr', 'circle', 'path', 'rect', 'ellipse'}
    def __init__(s): super().__init__(); s.pila = []; s.t = set()
    def handle_starttag(s, tag, a):
        a = dict(a)
        for k in ('title', 'aria-label', 'placeholder'):
            if a.get(k) and not s.no(): s.t.add(a[k].strip())
        if tag in s.VACIOS: return
        s.pila.append((tag, 'data-noi18n' in a))
    def handle_startendtag(s, tag, a): s.handle_starttag(tag, a); (tag not in s.VACIOS) and s.pila.pop()
    def handle_endtag(s, tag):
        while s.pila:
            t, _ = s.pila.pop()
            if t == tag: break
    def no(s): return any(n for _, n in s.pila) or any(t in ('script', 'style', 'title', 'textarea') for t, _ in s.pila)
    def handle_data(s, d):
        d = re.sub(r'\s+', ' ', d).strip()
        if d and re.search(r'[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]', d) and not s.no(): s.t.add(d)

def main(salida):
    s = leer('pagina.html').replace('{{CSS}}', leer('web.css').strip()).replace('{{JS}}', leer('web.js').strip())
    for a in ('</head>', '</div></footer>'): assert s.count(a) == 1, a
    s = s.replace('</head>', CAB + '</head>').replace('</div></footer>', PIE + '</div></footer>')
    # el pie: el símbolo de Unity Tech (el icosaedro) con «UNITY TECH», y la frase de la portada (servidor/web/marca/pie.py)
    sys.path.insert(0, os.path.join(AQUI, '..', 'marca')); import pie
    s = pie.poner(s, '<div><b>Unity Tech</b><p>Software hecho en Montevideo por gente que instala fibra, cámaras y redes todos los días.</p></div>', ':root[data-modo=dark]', 'var(--ti)', 'var(--fd)')
    s = s.replace(pie.BLOQUE, '<div>' + pie.BLOQUE + '<p>' + pie.FRASE + '</p></div>', 1)
    p = Textos(); p.feed(s)
    titulo = re.search(r'<title>(.*?)</title>', s).group(1)
    textos = sorted(p.t | set(EXTRA) | {titulo})
    faltan = []
    for l in IDIOMAS[1:]:
        dic = json.load(open(os.path.join(RAIZ, 'i18n/girvo', l + '.json'), encoding='utf-8'))['t']
        faltan += [f'{l}: {t}' for t in textos if t not in dic]
        sobran = [k for k in dic if k not in textos]
        if sobran: print(f'aviso · {l}: {len(sobran)} textos que ya no están en la página (se pueden borrar):', *sobran[:5], sep='\n  ')
    if faltan: sys.exit('Faltan traducciones (no se escribió nada):\n  ' + '\n  '.join(faltan))
    open(salida, 'w', encoding='utf-8').write(s)
    print(f'listo: {salida} · {len(s) // 1024} KB · {len(textos)} textos traducidos en {len(IDIOMAS) - 1} idiomas')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'girvo/index.html'))
