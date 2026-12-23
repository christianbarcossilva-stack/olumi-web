#!/usr/bin/env python3
"""Pase del motor común: copia /motor/beta/ a /motor/ (la versión oficial) arreglando las rutas.

Uso, desde la raíz del repositorio:  python3 servidor/motor_pase.py
- La beta sigue en /motor/beta/ (lo nuevo se prueba ahí). Los archivos compartidos (texturas.js, plano.js, avatar.js) viven en /motor/.
- La versión oficial anterior queda archivada en /motor/archivo/<fecha>/.
"""
import re, sys, pathlib
if len(sys.argv) > 1: sys.exit(__doc__)   # no lleva opciones: con cualquiera (--help) solo muestra esto y no pasa nada
R = pathlib.Path(__file__).resolve().parent.parent / 'motor'
B = R / 'beta'
CAMBIOS = [("'../texturas.js", "'./texturas.js"), ("'../plano.js", "'./plano.js"), ("'../avatar.js", "'./avatar.js"),
           ('../../olumi/beta/', '../olumi/beta/'), ("'../escenas/'", "'escenas/'"),
           ('"../../sonido.js', '"/sonido.js'), ("'../../sonido.js", "'/sonido.js")]   # sonido.js vive en la raíz del sitio (12/12)
n = 0
for f in sorted(B.iterdir()):
    if f.suffix not in ('.js', '.html', '.css'): continue
    t = f.read_text(encoding='utf8')
    for a, b in CAMBIOS: t = t.replace(a, b)
    if f.name == 'index.html':
        t = t.replace('<title>Maqueta · motor común (beta)</title>', '<title>Maqueta · motor común</title>')
        t = t.replace('// Maqueta con el motor común, versión beta (lo nuevo se prueba acá antes de pasar a /motor/).', '// Maqueta con el motor común, versión oficial (sale de /motor/beta/ con servidor/motor_pase.py; no se edita a mano).')
    if re.search(r"""['"(]\.\./(?!olumi/)""", t): sys.exit('Quedó una ruta hacia arriba sin arreglar en ' + f.name)
    (R / f.name).write_text(t, encoding='utf8'); n += 1
for d in sorted(x for x in B.iterdir() if x.is_dir()):   # carpetas de la beta, tal cual: datos (ciudades/), librerías (lib/, lamina/), muebles (3d/), íconos (iconos/) y el lector de planos (lector/)
    for f in sorted(x for x in d.iterdir() if x.is_file()):
        if f.suffix == '.js' and re.search(r"""['"(`]\.\./\.\./""", f.read_text(encoding='utf8')): sys.exit(f'Ruta que sale del motor sin arreglar en {d.name}/{f.name}')
        (R / d.name).mkdir(exist_ok=True); (R / d.name / f.name).write_bytes(f.read_bytes()); n += 1
    for f in (R / d.name).iterdir():   # lo que la beta ya no tiene
        if not (d / f.name).exists(): f.unlink(); print('  se borra del oficial (ya no está en la beta):', d.name + '/' + f.name)
print(n, 'archivos pasados de /motor/beta/ a /motor/')
