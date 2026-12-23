#!/usr/bin/env python3
"""Arma la copia del motor común que lleva Olumi adentro (olumi/beta/motor/), desde /motor/beta/.

Uso, desde la raíz del repositorio:  python3 servidor/olumi_motor.py
- La copia no se edita a mano: se vuelve a armar con este guion cada vez que el motor cambia.
- Va adentro de la app porque el iPhone no puede leer /motor/beta/ del sitio: todas las rutas quedan dentro de olumi/beta/.
- Todos los módulos llevan el mismo ?v= (sale del contenido), así un cambio del motor baja entero.
"""
import hashlib, pathlib, re, shutil, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent
B, D = RAIZ / 'motor' / 'beta', RAIZ / 'olumi' / 'beta' / 'motor'
SUELTOS = [RAIZ / 'motor' / n for n in ('texturas.js', 'plano.js', 'avatar.js')] + [RAIZ / 'sonido.js']
CAMBIOS = [("'../texturas.js", "'./texturas.js"), ("'../plano.js", "'./plano.js"), ("'../avatar.js", "'./avatar.js"),
           ('"../../sonido.js', '"./sonido.js'), ('../../olumi/beta/', '../'),
           ('<title>Maqueta · motor común (beta)</title>', '<title>Maqueta · Olumi</title>')]

archivos = {}
for f in sorted(B.rglob('*')):
    if f.is_file() and f.suffix in ('.js', '.html', '.css', '.json', '.txt'): archivos[f.relative_to(B).as_posix()] = f.read_text(encoding='utf8')
for f in SUELTOS: archivos.setdefault(f.name, f.read_text(encoding='utf8'))   # si la beta tiene su propia copia (texturas.js desde el 16/12), manda la de la beta
crudos = {f.relative_to(B).as_posix(): f.read_bytes() for f in sorted(B.rglob('*')) if f.is_file() and f.suffix in ('.bin', '.webp')}   # muebles (3d/): van tal cual
ver = hashlib.sha1(''.join(k + v for k, v in sorted(archivos.items())).encode() + b''.join(k.encode() + v for k, v in crudos.items())).hexdigest()[:8]

if D.exists(): shutil.rmtree(D)
for k, t in archivos.items():
    if k.endswith(('.js', '.html', '.css')):
        for a, b in CAMBIOS: t = t.replace(a, b)
        t = re.sub(r"""(\.(?:js|css|html))\?v=[\w.]+""", r'\1?v=' + ver, t)
        raro = [m for m in re.findall(r"""['"(`](\.\./[^'"`)\s]*)""", t) if not m.startswith(('../lib/', '../3d/', '../vendor/', '../escenas/'))]
        if raro: sys.exit(f'{k}: ruta que sale de la app sin arreglar: {raro[:3]}')
    p = D / k; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(t, encoding='utf8')
for k, t in crudos.items(): p = D / k; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(t)
(D / 'LEEME.txt').write_text(f'Copia armada del motor común (versión {ver}). NO se edita acá: la fuente es /motor/beta/ '
                             'y se arma con servidor/olumi_motor.py.\n', encoding='utf8')
print(len(archivos) + len(crudos), 'archivos en olumi/beta/motor/, versión', ver)
