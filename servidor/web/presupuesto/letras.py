#!/usr/bin/env python3
"""Arma olumi/beta/gestion/letras.js: las letras del presupuesto en PDF (solo los signos que entran en un PDF común), con el ancho de cada una.
uso: python3 servidor/web/presupuesto/letras.py   (necesita fonttools y brotli)"""
import base64, io, json, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.subset import Subsetter, Options
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'); S = {}
U = [ord(bytes([c]).decode('cp1252', 'ignore') or ' ') for c in range(32, 256)]
for k, f, w in (('R', 'inter', 400), ('N', 'inter', 600), ('T', 'funnel-display', 600)):
    t = TTFont(f'{R}/letras/{f}.woff2'); t.flavor = None
    if 'fvar' in t: t = instantiateVariableFont(t, {a.axisTag: w if a.axisTag == 'wght' else a.defaultValue for a in t['fvar'].axes})
    o = Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True; o.name_IDs = [1, 2, 4, 6]; s = Subsetter(o); s.populate(unicodes=U); s.subset(t)
    e = 1000 / t['head'].unitsPerEm; m = t.getBestCmap(); h = t['hmtx']; b = io.BytesIO(); t.save(b); H = t['head']; O = t['OS/2']
    S[k] = dict(n=f'Olumi{k}', w=[round(h[m[u]][0] * e) if u in m else 0 for u in U], caja=[round(x * e) for x in (H.xMin, H.yMin, H.xMax, H.yMax)], sube=round(t['hhea'].ascent * e), baja=round(t['hhea'].descent * e), may=round(getattr(O, 'sCapHeight', 700) * e), b=base64.b64encode(b.getvalue()).decode())
    print(k, f, w, len(b.getvalue()) // 1024, 'KB')
open(f'{R}/olumi/beta/gestion/letras.js', 'w').write('// lo arma servidor/web/presupuesto/letras.py: Inter y Funnel Display (licencia OFL)\nexport default ' + json.dumps(S, separators=(',', ':')) + ';\n')
