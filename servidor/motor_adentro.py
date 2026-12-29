#!/usr/bin/env python3
"""Pone el motor común adentro de un programa que se instala (iPhone, Android, Kliva en la compu), que no puede leerlo del sitio.

El motor es uno solo: se programa en /motor/beta/ y pasa a /motor/ con motor_pase.py. Las webs lo leen de ahí; ninguna lleva copia.
La de un programa instalado se arma con este guion al generar la versión y NO se edita a mano (control.js frena cualquier otra copia).

Uso, desde la raíz del repositorio:
  python3 servidor/motor_adentro.py kliva             refresca servidor/instaladores/kliva/app/web/dist/motor/. OJO: subir esa carpeta arma y PUBLICA los instaladores: solo con una versión nueva de Kliva
  python3 servidor/motor_adentro.py olumi <www>       en la app de Olumi ya copiada a <www> (index.html, oficina.html, lib/, 3d/, vendor/), cambia la puerta motor/ por el motor oficial
"""
import pathlib, re, shutil, sys
R = pathlib.Path(__file__).resolve().parent.parent; M = R / 'motor'; FUERA = {'beta', 'archivo', 'taller', 'escenas'}
def del_motor(): return [f for f in sorted(M.rglob('*')) if f.is_file() and f.relative_to(M).parts[0] not in FUERA]
def poner(D, cambia=lambda n, b: b):
    if D.exists(): shutil.rmtree(D)
    for f in del_motor(): n = f.relative_to(M); p = D / n; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(cambia(n.as_posix(), f.read_bytes()))
def olumi(n, b):   # en el teléfono no hay más carpeta que la de la app: todo queda adentro
    if not n.endswith(('.js', '.html', '.css')): return b
    t = b.decode('utf8').replace('../olumi/beta/', '../').replace('"/sonido.js', '"./sonido.js').replace("'/sonido.js", "'./sonido.js")
    raro = [m for m in re.findall(r"""['"(`](\.\./[^'"`)\s]*)""", t) if n.count('/') == 0 and not m.startswith(('../lib/', '../3d/', '../vendor/', '../escenas/'))]
    if raro: sys.exit(f'{n}: ruta que sale de la app sin arreglar: {raro[:3]}')
    return t.encode('utf8')
if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['kliva']: poner(R / 'servidor/instaladores/kliva/app/web/dist/motor')
    elif len(a) == 2 and a[0] == 'olumi' and (pathlib.Path(a[1]) / 'oficina.html').is_file():
        W = pathlib.Path(a[1]); poner(W / 'motor', olumi); shutil.copyfile(R / 'sonido.js', W / 'motor/sonido.js')
    else: sys.exit(__doc__)
    print('motor común puesto adentro:', len(del_motor()), 'archivos')
