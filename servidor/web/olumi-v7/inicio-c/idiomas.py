#!/usr/bin/env python3
"""Textos nuevos del inicio C (la línea de estado del pedido) para el diccionario de las webs (/i18n/web/<idioma>.json).
Solo suma las claves que faltan: no cambia ninguna que ya esté. Inglés y portugués, hechos; francés, chino e hindi, en borrador (esas webs todavía no los ofrecen).
uso: python3 servidor/web/olumi-v7/inicio-c/idiomas.py   (si otro cambio pisa el diccionario, se vuelve a correr y listo)"""
import json, os
WEB = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
NUEVO = {   # «Ticket nuevo» ya estaba; la hora («7:43») no se traduce: la capa parte el texto en « · »
    'Lo toma Diego':   {'en': 'Diego takes it',   'pt': 'Diego assume',    'fr': 'Diego le prend', 'zh': 'Diego 接手',    'hi': 'Diego ने लिया'},
    'Diego en camino': {'en': 'Diego on the way', 'pt': 'Diego a caminho', 'fr': 'Diego en route', 'zh': 'Diego 在路上',  'hi': 'Diego रास्ते में'},
    'salió {n}:{n}':   {'en': 'left at {n}:{n}',  'pt': 'saiu às {n}:{n}', 'fr': 'parti à {n}:{n}', 'zh': '{n}:{n} 出发', 'hi': '{n}:{n} पर निकले'},
    'Firmado':         {'en': 'Signed',           'pt': 'Assinado',        'fr': 'Signé',          'zh': '已签字',        'hi': 'हस्ताक्षरित'},
}
for L in ('en', 'pt', 'fr', 'zh', 'hi'):
    p = os.path.join(WEB, 'i18n', 'web', L + '.json'); raw = open(p, encoding='utf-8').read(); d = json.loads(raw)
    assert json.dumps(d, ensure_ascii=False, separators=(',', ':')) == raw.strip(), p + ': el archivo no tiene el formato de siempre'
    n = 0
    for k, t in NUEVO.items():
        if k not in d['t']: d['t'][k] = t[L]; n += 1
    if n: open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
    print(L, n, 'nuevas')
