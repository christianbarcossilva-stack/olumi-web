# Mete adentro de Ondi Scanner las herramientas (Ondi Cámaras, Ondi Wifi…) para que anden sin internet.
# Copia ondi/herr/ y cada archivo que lista ondi/herr/<herramienta>/archivos.txt a src/ui/, con la misma ruta que tienen
# en la web (así las rutas relativas son iguales en unitytech.uy y en http://127.0.0.1:47800). Uso:
#   python3 armar/herramientas.py poner    (antes de compilar)   ·   python3 armar/herramientas.py sacar    (después)
#   python3 armar/herramientas.py poner --beta escaneo   (la versión de prueba: esas herramientas salen de ondi/herr-beta/,
#   con la misma ruta de adentro, ondi/herr/<herramienta>/; las demás, de lo publicado)
import os, shutil, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..', '..')); UI = os.path.join(AQUI, '..', 'src', 'ui')
LISTA = os.path.join(UI, '.copiados')   # lo que se copió, para sacarlo después (los archivos con punto no entran al programa)
BETA = sys.argv[sys.argv.index('--beta') + 1].split(',') if '--beta' in sys.argv else []
def origen(r):   # ondi/herr/<beta>/… se toma de ondi/herr-beta/<beta>/…
    p = r.split('/')
    return '/'.join(['ondi', 'herr-beta'] + p[2:]) if len(p) > 3 and p[:2] == ['ondi', 'herr'] and p[2] in BETA else r
def poner():
    herr = os.path.join(RAIZ, 'ondi', 'herr'); copia = []
    for b in BETA:
        if not os.path.isdir(os.path.join(RAIZ, 'ondi', 'herr-beta', b)): sys.exit(f'no existe ondi/herr-beta/{b}')
        for base, _, archivos in os.walk(os.path.join(RAIZ, 'ondi', 'herr-beta', b)):
            for a in archivos:
                if not a.startswith('.') and a != 'archivos.txt': copia.append('ondi/herr/' + b + '/' + os.path.relpath(os.path.join(base, a), os.path.join(RAIZ, 'ondi', 'herr-beta', b)))
    if not os.path.isdir(herr): print('sin herramientas'); return
    for base, _, archivos in os.walk(herr):
        for a in archivos:
            if a.startswith('.') or a == 'archivos.txt': continue
            r = os.path.relpath(os.path.join(base, a), RAIZ).replace(os.sep, '/')
            if r.split('/')[2] not in BETA: copia.append(r)
    for t in sorted(os.listdir(herr)):
        lista = os.path.join(RAIZ, origen(f'ondi/herr/{t}/archivos.txt'))
        if os.path.isfile(lista):
            for l in open(lista, encoding='utf-8'):
                l = l.split('#')[0].strip()
                if not l: continue
                if '..' in l.split('/') or l.startswith('/'): sys.exit(f'{lista}: ruta no permitida: {l}')
                if not os.path.isfile(os.path.join(RAIZ, origen(l))): sys.exit(f'{lista}: no existe {l}')
                copia.append(l)
    sacar()   # lo de un armado anterior que quedó a medias
    total = 0; hechas = []
    for r in sorted(set(copia)):
        d = os.path.join(UI, r)
        if os.path.exists(d): sys.exit(f'ya existe en src/ui y no es una copia: {r}')
        os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copyfile(os.path.join(RAIZ, origen(r)), d); total += os.path.getsize(d); hechas.append(r)
    open(LISTA, 'w').write('\n'.join(hechas))
    print(f'herramientas adentro: {len(hechas)} archivos, {total / 1e6:.1f} MB' + (f' (de prueba: {", ".join(BETA)})' if BETA else ''))
def sacar():
    if not os.path.exists(LISTA): return
    for r in open(LISTA).read().split('\n'):
        if not r: continue
        f = os.path.join(UI, r)
        if os.path.isfile(f): os.remove(f)
        d = os.path.dirname(f)
        while os.path.abspath(d) != os.path.abspath(UI) and os.path.isdir(d) and not os.listdir(d): os.rmdir(d); d = os.path.dirname(d)
    os.remove(LISTA)
{'poner': poner, 'sacar': sacar}[sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'poner']()
