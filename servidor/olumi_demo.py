#!/usr/bin/env python3
"""Arma la demo de Olumi (olumi/beta/demo-cliente.html): la app de hoy de la beta con una base simulada y datos inventados.

Uso, desde la raíz del repositorio:  python3 servidor/olumi_demo.py      (el pase a clientes la arma solo, con servidor/olumi_pase.py)
- No se edita la demo a mano. Los datos están en servidor/olumi-demo/datos.json (escritos como si hoy fuera su campo «hoy»:
  la demo corre las fechas a la fecha del día) y la base simulada en servidor/olumi-demo/base-simulada.js.
- Abre como la ve un cliente en su portal (rol «cliente» de datos.json), con el cartel «Demo · datos inventados». No guarda nada ni
  instala el guardado sin señal. Nunca nombres reales de clientes: el guion se niega a armarla si aparece alguno.
"""
import json, pathlib, re, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent
F, D = RAIZ / 'servidor' / 'olumi-demo', RAIZ / 'olumi' / 'beta' / 'demo-cliente.html'
REALES = r'phitel|polo oeste|\bstl\b|maosol|humanova|montecon|\btcp\b|giancarlo|christian'   # clientes y gente de verdad

s = (RAIZ / 'olumi' / 'beta' / 'index.html').read_text(encoding='utf8')
datos = json.loads((F / 'datos.json').read_text(encoding='utf8'))
base = (F / 'base-simulada.js').read_text(encoding='utf8')
for nom, t in (('datos.json', json.dumps(datos, ensure_ascii=False)), ('base-simulada.js', base)):
    m = re.search(REALES, t, re.I)
    if m: sys.exit(f'{nom}: aparece un nombre real («{m.group(0)}»). La demo lleva solo datos inventados.')

def rep(a, b, ultimo=False):
    global s
    if ultimo: i = s.rfind(a); s = s[:i] + b + s[i + len(a):] if i >= 0 else sys.exit('No encontré: ' + a); return
    if s.count(a) != 1: sys.exit(f'No encontré una sola vez: {a[:70]}')
    s = s.replace(a, b)
mock = '<script>window.__MOCK=' + json.dumps(datos, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n' + base + '</script>'
rep('<script src="vendor/supabase.js"></script>', mock)
rep('<title>Olumi</title>', '<meta name="robots" content="noindex"><title>Demo portal · Olumi</title>')
rep("navigator.serviceWorker.register('sw.js')", 'navigator.serviceWorker.getRegistration()')   # la demo no instala el guardado sin señal
rep('placeholder="Debajo de la firma (ej.: Ing. Giancarlo Federico)"', 'placeholder="Debajo de la firma (ej.: Ing. Laura Méndez)"')
rep('</body>', '<div id="demoCli" role="note" style="position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;'
    'background:#111;color:#fff;font:600 13px/1.3 system-ui,-apple-system,sans-serif;padding:9px 14px;border-radius:99px;box-shadow:0 6px 24px rgba(0,0,0,.25);'
    'white-space:nowrap;pointer-events:none">Demo · así lo ve un cliente · datos inventados</div>\n</body>', ultimo=True)
D.write_text(s, encoding='utf8')
print('Demo armada:', D.relative_to(RAIZ), f'({len(s) // 1024} KB)')
