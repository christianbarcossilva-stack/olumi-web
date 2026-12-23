# -*- coding: utf-8 -*-
"""El símbolo de Unity Tech en el pie de las webs de producto (Olumi, Ondi, Kliva, Girvo) · 19/12/2026.
Christian 18/12: el símbolo es el icosaedro del Instagram (ver LEEME.md). En el pie de cada web, donde decía «Unity Tech» a secas
(o con la U vieja), va el mismo bloque que en la portada: el icosaedro y «UNITY TECH», con TECH en naranja.
Solo toca la web que se arma: familia.css y las apps de los clientes no cambian.
    import pie; s = pie.poner(s, viejo, noche, tinta)
  viejo: el texto exacto del pie que se reemplaza (tiene que estar una sola vez)
  noche: el selector del tema oscuro de esa web (los grises del símbolo y el naranja de TECH cambian con él)
  tinta: el color de «UNITY» (la variable de texto de esa web)
Kliva (construir.mjs) hace lo mismo leyendo los mismos archivos: simbolo.svg y pie.css."""
import os
AQUI = os.path.dirname(os.path.abspath(__file__))
BLOQUE = '<a class="utm" href="/" aria-label="Unity Tech" data-noi18n><svg aria-hidden="true"><use href="#ut"/></svg><span>Unity <b>Tech</b></span></a>'
def poner(s, viejo, noche, tinta, letra='inherit'):
    rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read().strip()
    assert s.count(viejo) == 1, ('pie', s.count(viejo), viejo[:80])
    assert s.count('<body>') == 1 and 'id="ut"' not in s
    css = rd('pie.css').replace('__NOCHE__', noche) + '\nfooter a.utm.utm{--utm-tinta:%s;--utm-letra:%s}' % (tinta, letra)
    i = s.rindex('</style>', 0, s.index('</head>'))
    s = s[:i] + css + '\n' + s[i:]
    return s.replace('<body>', '<body>\n' + rd('simbolo.svg'), 1).replace(viejo, BLOQUE)
FRASE = 'Software para empresas de instalaciones y servicio técnico.'   # la misma del pie de la portada (en vez de la frase vieja del pie)
if __name__ == '__main__':   # para construir.mjs de Kliva: python3 pie.py ARCHIVO VIEJO NUEVO NOCHE TINTA [LETRA]   (VIEJO puede usar {FRASE}; NUEVO, {BLOQUE} y {FRASE})
    import sys
    a = sys.argv[1:]; s = open(a[0], encoding='utf-8').read(); nuevo = a[2].replace('{BLOQUE}', BLOQUE).replace('{FRASE}', FRASE)
    s = poner(s, a[1].replace('{FRASE}', FRASE), a[3], a[4], *(a[5:6])).replace(BLOQUE, nuevo, 1)
    open(a[0] + '.tmp', 'w', encoding='utf-8').write(s); os.replace(a[0] + '.tmp', a[0])
