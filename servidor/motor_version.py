#!/usr/bin/env python3
"""Sube solos los ?v= de los módulos del motor beta que cambiaron respecto de origin/main.

Un módulo del motor se importa con UNA sola dirección (./nucleo.js?v=N igual en todos lados): si no, el navegador carga dos copias y el estado
se parte. Este guion mira qué cambió, sube el número de cada módulo cambiado y el de todos los que lo importan, hasta index.html, y el de la
dirección con que Ondi beta abre el motor. Se corre después de traer lo nuevo (git rebase origin/main) y justo antes de subir:
    python3 servidor/motor_version.py          (cambia los archivos)
    python3 servidor/motor_version.py --ver    (solo muestra)
"""
import hashlib, re, subprocess, sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[1]; M = RAIZ / 'motor/beta'; REF = re.compile(r"(\./|/)([a-z0-9_-]+)\.js\?v=(\d+)")
def base(p):
    r = subprocess.run(['git', 'show', f'origin/main:{p}'], cwd=RAIZ, capture_output=True); return r.stdout.decode() if r.returncode == 0 else None
arch = {f.name: f.read_text() for f in [*M.glob('*.js'), M / 'index.html']}; viejo = {n: base(f'motor/beta/{n}') for n in arch}
sin = lambda s: re.sub(r'\?v=\d+', '?v=', s)
# los estilos y las librerías (lib/) no cambian de nombre y el navegador los guarda 30 días: en vez de número llevan una huella del contenido, así
# lo que se cambia llega siempre (23/12: la lámina de íconos nueva se veía con los estilos de antes, corrida)
huella = set()
for h in ('index.html', 'gabinete.html'):
    s = s0 = arch.get(h) or (M / h).read_text()
    for f in [*sorted(M.glob('*.css')), *sorted((M / 'lib').glob('*.js'))]:
        n = f.relative_to(M).as_posix(); s = re.sub(rf'({re.escape(n)}\?v=)\w+', lambda m: m[1] + hashlib.sha1(f.read_bytes()).hexdigest()[:6], s)
    if s == s0: continue
    huella.add(h); print(f'  {h}: huella nueva en estilos o librerías')
    if h in arch: arch[h] = s
    elif '--ver' not in sys.argv: (M / h).write_text(s)
# las carpetas de módulos (lector/…) llevan un solo número: si cambió algo adentro, sube en todos los que las nombran
carpeta = set()
for d in sorted(q for q in M.iterdir() if q.is_dir()):
    js = {f: f.read_text() for f in sorted(d.glob('*.js'))}; de = re.compile(rf"(\./{d.name}/[a-z0-9_-]+\.js\?v=)(\d+)"); en = re.compile(r"(\./(?:%s)\.js\?v=)(\d+)" % ('|'.join(f.stem for f in js) or '-'))
    antes = {f: base(f'motor/beta/{d.name}/{f.name}') for f in js}; usan = [n for n, s in arch.items() if de.search(s)]
    if not usan or not any(en.search(s) for s in js.values()) or all(antes[f] is not None and sin(antes[f]) == sin(s) for f, s in js.items()): continue
    v0 = [int(v) for s in [*antes.values(), *(viejo[n] for n in usan)] if s for q in (de, en) for _, v in q.findall(s)]; v = str(max(v0) + 1 if v0 else 1)
    for f, s in js.items():
        s2 = en.sub(lambda m: m[1] + v, s)
        if s2 != s and '--ver' not in sys.argv: f.write_text(s2)
    for n in usan: arch[n] = de.sub(lambda m: m[1] + v, arch[n]); carpeta.add(n)
    print(f'  {d.name}/ → v={v}')
# index.html pide de entrada todos los módulos que hacen falta para abrir: los que se importan arriba de cada archivo, desde maqueta.js (los que se piden después, con import(), no)
def cierre(n, van):
    for k in re.findall(r"^\s*(?:import|export)\b[^;()]*?'\./([a-z0-9_-]+)\.js\?v=\d+'", arch[n], re.M):
        if k + '.js' in arch and k + '.js' not in van: van.append(k + '.js'); cierre(k + '.js', van)
    return van
num = {k: v for s in arch.values() for p, k, v in REF.findall(s) if p == './'}
lista = ', '.join(f"'./{n[:-3]}.js?v={num[n[:-3]]}'" for n in cierre('maqueta.js', ['maqueta.js']))
arch['index.html'] = re.sub(r'(/\*módulos\*/).*?(/\*fin\*/)', lambda m: m[1] + lista + m[2], arch['index.html'], flags=re.S)
cambio = carpeta | (huella & set(arch)) | {n for n, s in arch.items() if viejo[n] is None or sin(viejo[n]) != sin(s)}
# un módulo nombrado con dos números distintos se cargaría dos veces (pasa cuando un archivo nuevo llega con el número de antes): también sube, y quedan todos iguales
nom = {}
for s in arch.values():
    for p, k, v in REF.findall(s):
        if p == './' and k + '.js' in arch: nom.setdefault(k + '.js', set()).add(v)
cambio |= {n for n, vs in nom.items() if len(vs) > 1}
imp = {n: {k + '.js' for _, k, _ in REF.findall(s) if k + '.js' in arch} for n, s in arch.items()}
while True:   # quien importa algo cambiado también cambia (le cambia el número adentro)
    mas = {n for n, ds in imp.items() if ds & cambio} - cambio
    if not mas: break
    cambio |= mas
ver = {}
for n in cambio:
    k = n[:-3]
    if not n.endswith('.js'): continue
    vs = [int(v) for s in viejo.values() if s for _, q, v in REF.findall(s) if q == k]; aca = [int(v) for s in arch.values() for _, q, v in REF.findall(s) if q == k]
    if aca: ver[k] = max(vs) + 1 if vs else max(aca)
tocados = [n for n in carpeta | (huella & set(arch))]
for n, s in arch.items():
    s2 = REF.sub(lambda m: f"{m[1]}{m[2]}.js?v={ver[m[2]]}" if m[2] in ver and m[2] + '.js' in arch and m[1] == './' else m[0], s)
    if s2 != s: tocados.append(n) if n not in tocados else None; arch[n] = s2
for k in sorted(ver): print(f'  {k}.js → v={ver[k]}')
if '--ver' not in sys.argv:
    for n in tocados: (M / n).write_text(arch[n])
    o = RAIZ / 'ondi/beta/index.html'; s = o.read_text(); b = base('ondi/beta/index.html') or s; q = re.compile(r'(motor/beta/\?app=ondi&v=)(\d+)')
    if cambio and q.search(s): v = max(int(x) for _, x in q.findall(b)) + 1; s2 = q.sub(lambda m: m[1] + str(v), s); (o.write_text(s2) if s2 != s else None); print(f'  Ondi beta abre el motor con v={v}')
print('sin cambios en el motor' if not cambio else f'{len(tocados)} archivos con número nuevo')
