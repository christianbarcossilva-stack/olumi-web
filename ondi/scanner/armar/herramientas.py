# Mete adentro de Ondi Scanner las herramientas (Ondi Cámaras, Ondi Wifi…) para que anden sin internet.
# Copia ondi/herr/ y cada archivo que lista ondi/herr/<herramienta>/archivos.txt a src/ui/, con la misma ruta que tienen
# en la web (así las rutas relativas son iguales en unitytech.uy y en http://127.0.0.1:47800). Uso:
#   python3 armar/herramientas.py poner    (antes de compilar)   ·   python3 armar/herramientas.py sacar    (después)
import os, shutil, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..', '..')); UI = os.path.join(AQUI, '..', 'src', 'ui')
LISTA = os.path.join(UI, '.copiados')   # lo que se copió, para sacarlo después (los archivos con punto no entran al programa)
def poner():
    herr = os.path.join(RAIZ, 'ondi', 'herr'); copia = []
    if not os.path.isdir(herr): print('sin herramientas'); return
    for base, _, archivos in os.walk(herr):
        for a in archivos:
            if a.startswith('.') or a == 'archivos.txt': continue
            copia.append(os.path.relpath(os.path.join(base, a), RAIZ))
    for t in sorted(os.listdir(herr)):
        lista = os.path.join(herr, t, 'archivos.txt')
        if os.path.isfile(lista):
            for l in open(lista, encoding='utf-8'):
                l = l.split('#')[0].strip()
                if not l: continue
                if '..' in l.split('/') or l.startswith('/'): sys.exit(f'{lista}: ruta no permitida: {l}')
                if not os.path.isfile(os.path.join(RAIZ, l)): sys.exit(f'{lista}: no existe {l}')
                copia.append(l)
    sacar()   # lo de un armado anterior que quedó a medias
    total = 0; hechas = []
    for r in sorted(set(copia)):
        d = os.path.join(UI, r)
        if os.path.exists(d): sys.exit(f'ya existe en src/ui y no es una copia: {r}')
        os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copyfile(os.path.join(RAIZ, r), d); total += os.path.getsize(d); hechas.append(r)
    open(LISTA, 'w').write('\n'.join(hechas))
    print(f'herramientas adentro: {len(hechas)} archivos, {total / 1e6:.1f} MB')
def sacar():
    if not os.path.exists(LISTA): return
    for r in open(LISTA).read().split('\n'):
        if not r: continue
        f = os.path.join(UI, r)
        if os.path.isfile(f): os.remove(f)
        d = os.path.dirname(f)
        while os.path.abspath(d) != os.path.abspath(UI) and os.path.isdir(d) and not os.listdir(d): os.rmdir(d); d = os.path.dirname(d)
    os.remove(LISTA)
{'poner': poner, 'sacar': sacar}[sys.argv[1] if len(sys.argv) > 1 else 'poner']()
