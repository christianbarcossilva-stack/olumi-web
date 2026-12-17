#!/usr/bin/env python3
"""Íconos de Ondi Scanner para iPhone: los mismos de la versión de compu (src/ui/app.js) y los comunes (motor/beta/iconos.js),
con trazo 1,8 sobre grilla de 24, como PDF de plantilla en el catálogo de la app y en el del widget. Uso, desde la raíz: python3 ondi/scanner/armar/iconos-iphone.py"""
import json, pathlib, re, subprocess
R = pathlib.Path(__file__).resolve().parents[3]
P = R / 'ondi/scanner/iphone/Ondi Scanner'
CATALOGOS = [P / 'App/Assets.xcassets', P / 'OndiScannerWidget/Assets.xcassets']
ui = (R / 'ondi/scanner/src/ui/app.js').read_text(); comun = (R / 'motor/beta/iconos.js').read_text()
tipos = {k: re.sub(r'</?svg[^>]*>', '', v) for k, v in re.findall(r"^\s+(\w+): '(<svg viewBox=\"0 0 24 24\">.*?</svg>)'", ui, re.M)}
acc = {'a-buscar': re.search(r"buscar: '([^']*)'", comun).group(1), 'a-compartir': re.search(r"subir: '([^']*)'", comun).group(1) + '<path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/>',
       'a-parar': '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>',
       'a-ping': re.search(r"radar: '([^']*)'", comun).group(1)}   # el radar de Ondi: el botón «Ping» del widget y de la app
todos = {**{'t-' + k: v for k, v in tipos.items()}, **acc}
assert len(tipos) == 10, tipos.keys()
for A, n, c in [(A, n, c) for A in CATALOGOS for n, c in todos.items() if 'Widget' not in A.parts[-2] or n[0] == 't' or n == 'a-ping']:   # el widget: tipos y ping
    d = A / f'{n}.imageset'; d.mkdir(parents=True, exist_ok=True)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{c}</g></svg>'
    subprocess.run(['rsvg-convert', '-f', 'pdf', '-w', '24', '-h', '24', '-o', str(d / f'{n}.pdf')], input=svg.encode(), check=True)
    (d / 'Contents.json').write_text(json.dumps({'images': [{'filename': f'{n}.pdf', 'idiom': 'universal'}], 'info': {'author': 'xcode', 'version': 1},
        'properties': {'preserves-vector-representation': True, 'template-rendering-intent': 'template'}}, indent=2) + '\n')
print('Listo:', ', '.join(sorted(todos)))
