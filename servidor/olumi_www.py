#!/usr/bin/env python3
"""Arma la carpeta www de Olumi para iPhone y Android, desde la app de los clientes (olumi/app/).

Uso, desde la raíz del repositorio:  python3 servidor/olumi_www.py <carpeta-www>      (se borra y se arma de nuevo)
En el teléfono no hay más carpeta que la de la app: lo que la web lee de la raíz del sitio (colores, idiomas, seguridad, letras) y el motor 3D
(servidor/motor_adentro.py) van adentro. Ondi no viaja en la app: se abre en unitytech.uy.
Después: copiar a www/ y a ios/App/App/public/ (ahí se conservan cordova.js y cordova_plugins.js) y subir MARKETING_VERSION y CURRENT_PROJECT_VERSION.
Prueba: node servidor/pruebas/telefono/olumi.js <carpeta-www>
"""
import json, pathlib, re, shutil, subprocess, sys
R = pathlib.Path(__file__).resolve().parent.parent; A = R / 'olumi/app'
if len(sys.argv) != 2: sys.exit(__doc__)
W = pathlib.Path(sys.argv[1]).resolve()
if W.exists() and any(W.iterdir()) and not (W / 'oficina.html').exists(): sys.exit(f'{W} no parece una www de Olumi: no la borro.')
shutil.rmtree(W, ignore_errors=True)
h = (A / 'index.html').read_text(encoding='utf8')
viejo = lambda d, l: [n for n in l if pathlib.Path(d) == A and (n == 'sw.js' or re.fullmatch(r'(app|estilo\d)-\w+\.(js|css)', n) and n not in h)]   # lo de la versión anterior y la copia sin señal de la web
shutil.copytree(A, W, ignore=viejo)
for n in ['tema.js', 'idiomas.js', 'seguridad.js', 'apps.js', 'viejos.js']: shutil.copyfile(R / n, W / n)
t = (W / 'index.html').read_text(encoding='utf8'); n = t.replace('initial-scale=1,viewport-fit=cover', 'initial-scale=1,maximum-scale=1,viewport-fit=cover')   # con letra de menos de 16 en un campo, el iPhone agranda la página y queda más ancha que la pantalla
if n == t: sys.exit('index.html: no encontré el viewport')
# acostado, el menú y los botones de la derecha quedaban debajo de la isla
n = n.replace('</head>', '<style id="telefono">@media(orientation:landscape) and (min-width:700px){html:root{--gl:16px;--gr:16px}body>.app{padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)}}</style></head>', 1)
(W / 'index.html').write_text(n, encoding='utf8')
letras = set()
for f in [*W.glob('*.html'), *W.glob('*.js'), *W.glob('*.css')]:
    t = f.read_text(encoding='utf8'); letras |= set(re.findall(r'\.\./\.\./letras/([\w.-]+)', t))
    n = re.sub(r'\.\./\.\./(tema|idiomas|seguridad|apps|viejos)\.js', r'./\1.js', t).replace('../../letras/', './letras/').replace('../../ondi/', 'https://unitytech.uy/ondi/')
    fuera = re.findall(r"""["'(`](?:\.\./)+[\w.-][\w./-]*""", n)   # «../» solo, dentro de una cuenta, no es una ruta
    if fuera: sys.exit(f'{f.name}: ruta que sale de la app sin arreglar: {fuera[:3]}')
    if n != t: f.write_text(n, encoding='utf8')
subprocess.run([sys.executable, str(R / 'servidor/motor_adentro.py'), 'olumi', str(W)], check=True)
for f in (W / 'motor').glob('*.*'):   # el motor las pide desde la raíz del sitio
    if f.suffix in ('.js', '.css', '.html'): letras |= set(re.findall(r'/letras/([\w.-]+\.woff2)', f.read_text(encoding='utf8')))
(W / 'letras').mkdir()
for n in sorted(letras) + ['LICENCIA.txt']: shutil.copyfile(R / 'letras' / n, W / 'letras' / n)
L = [f for f in W.rglob('*') if f.is_file()]
print(f"www de Olumi {json.loads((W / 'version.json').read_text())['version']}: {len(L)} archivos, {sum(f.stat().st_size for f in L) / 1048576:.1f} MB")
