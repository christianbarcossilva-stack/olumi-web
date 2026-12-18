#!/usr/bin/env python3
"""Textos del inicio D para el diccionario de las webs (/i18n/web/<idioma>.json). Casi todo ya estaba (la pila de A, la hora y el estado de C);
faltaban, en francés, chino e hindi (borrador: esas webs todavía no los ofrecen), dos textos de la portada que con la marca gigante quedan a la vista.
Solo suma las claves que faltan: no cambia ninguna que ya esté. uso: python3 servidor/web/olumi-v7/inicio-d/idiomas.py (se puede volver a correr)"""
import json, os
WEB = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
NUEVO = {
    'Más que un CRM':       {'en': 'More than a CRM', 'pt': 'Mais que um CRM', 'fr': 'Plus qu’un CRM', 'zh': '不只是 CRM', 'hi': 'CRM से कहीं ज़्यादा'},
    'Un día en tu empresa': {'en': 'A day at your company', 'pt': 'Um dia na sua empresa', 'fr': 'Une journée dans votre entreprise', 'zh': '你公司的一天', 'hi': 'आपकी कंपनी में एक दिन'},
}
for L in ('en', 'pt', 'fr', 'zh', 'hi'):
    p = os.path.join(WEB, 'i18n', 'web', L + '.json'); raw = open(p, encoding='utf-8').read(); d = json.loads(raw)
    assert json.dumps(d, ensure_ascii=False, separators=(',', ':')) == raw.strip(), p + ': el archivo no tiene el formato de siempre'
    n = 0
    for k, t in NUEVO.items():
        if k not in d['t']: d['t'][k] = t[L]; n += 1
    if n: open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
    print(L, n, 'nuevas')
