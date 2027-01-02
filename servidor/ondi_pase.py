#!/usr/bin/env python3
"""Pase de Ondi: arma la app oficial (/ondi/app/) a partir de la beta (/ondi/beta/).

Uso, desde la raíz del repositorio:  python3 servidor/ondi_pase.py N     (N = número nuevo de la caché, por ejemplo 4)
Solo con el «sí, pasalo» de Christian. Cambia lo que distingue a la app de la beta: cabecera de app instalable, sin el cartel de prueba,
el motor oficial (/motor/) en vez del beta y el guardado sin señal (sw.js). No se edita /ondi/app/index.html a mano.
"""
import sys, re, json, datetime, pathlib, shutil
R = pathlib.Path(__file__).resolve().parent.parent / 'ondi'
n = int(sys.argv[1]) if len(sys.argv) > 1 else sys.exit(__doc__)
s = (R / 'beta/index.html').read_text(encoding='utf8')
def rep(a, b):
    global s
    if s.count(a) != 1: sys.exit('No encontré una sola vez: ' + a[:70])
    s = s.replace(a, b)
rep('<meta name="robots" content="noindex">\n', '')
s, _k = re.subn(r'(<meta name="ondi-version" content=")[^"]*', lambda x: x[1] + 'ondi-app-v%d' % n, s)   # la que compara aldia.js con version.json
if _k != 1: sys.exit('No encontré la versión de la página')
rep('<title>Ondi · versión de prueba</title>', '<meta name="description" content="Ondi by Unity Tech: monitoreo multicliente de redes, cámaras y sensores, con la maqueta 3D de cada predio.">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="Ondi">\n<link rel="manifest" href="manifest.webmanifest">\n<title>Ondi</title>')
rep('href="../app/icono-192.png"', 'href="icono-192.png"'); rep('href="../app/icono-180.png"', 'href="icono-180.png"')
s, k = re.subn(r'<div class="beta"[^>]*>.*?</div>\n', '', s, count=1)   # desde el 13/12 lleva id="betab"; el código que lo busca se fija si está
if k != 1: sys.exit('No encontré el cartel de prueba')
# la beta le guarda 30 px al cartel; la oficial no lo tiene, así que lo que va pegado arriba empieza en el borde (en el teléfono, debajo de la muesca)
MUESCA = 'env(safe-area-inset-top)'
def sin_cartel(t, f):
    for a, b in (('inset:30px 0 0 0', f'inset:{MUESCA} 0 0 0'), ('top:30px', 'top:0'), ('calc(100vh - 30px)', '100vh'), ('calc(100dvh - 30px)', '100dvh'), ('calc(100% - 30px)', '100%'), (f'top:calc(max(5px,{MUESCA}) + 25px)!important', 'top:0!important')): t = t.replace(a, b)
    # el encabezado del teléfono, pegado al borde, deja lugar a la muesca
    t = re.sub(r'(\.mtop\{margin:0[^}]*top:0[^}]*;padding:)(\d+)px (\d+)px', lambda m: f'{m[1]}calc({m[2]}px + {MUESCA}) {m[3]}px {m[2]}px', t)
    if re.search(r'\btop:30px|(?:vh|%) - 30px|inset:30px', t): sys.exit('Quedó el lugar del cartel de prueba en ' + f)
    return t
s = sin_cartel(s, 'index.html')
m = re.search(r"const MOTOR = '\.\./\.\./motor/beta/\?app=ondi&v=(\d+)'", s)
if not m: sys.exit('No encontré la ruta del motor')
s = s.replace(m.group(0), "const MOTOR = '../../motor/?app=ondi&v=" + m.group(1) + "'")
rep('</body>', "<script>if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});</script>\n</body>")
s = s.replace('../herr-beta/', '../herr/')   # 18/12: la beta usa las herramientas en prueba (ondi/herr-beta/); la oficial, las de ondi/herr/
if '/beta/' in s.replace('../../olumi/beta/', '').replace("location.pathname.includes('/beta/')", ''): sys.exit('Quedó una ruta a una beta')   # lo segundo no es una ruta: los avisos de error dicen si salieron de la beta
(R / 'app/index.html').write_text(s, encoding='utf8')
# «Relevar con la red» (22/12) necesita Ondi Scanner 1.9.1 o más nuevo: mientras la publicada sea anterior, la oficial también baja la de prueba
v = tuple(int(x) for x in json.loads((R / 'scanner/descargas/version.json').read_text())['version'].split('.')[:3]); h = (R / 'beta/relevo.js').read_text(encoding='utf8')
(R / 'app/relevo.js').write_text(h.replace("'../scanner/descargas/prueba/'", "'../scanner/descargas/'").replace('Es la versión de prueba, ${VMIN} o más nueva.', 'Tiene que ser la ${VMIN} o más nueva.').replace(' o más nuevo (versión de prueba): cerrá', ' o más nuevo: cerrá') if v >= (1, 9, 1) else h, encoding='utf8')
for f in ('red.js', 'redes.js', 'armado.js', 'escenas/red-ejemplo.json', 'elegir.js', 'nativo.js', 'icono.svg'): shutil.copyfile(R / 'beta' / f, R / 'app' / f)   # nativo.js: el puente con el widget del iPhone (16/12); en el navegador no hace nada
# diseño «hilo» (15/12, apagado de fábrica): index.html los pide aunque esté apagado. hilo.js toma los íconos de motor/beta/iconos.js y el asistente de /asistente.js
# el lugar del cliente, el Panel y el buscador (22/12): lugar.js, red3d.js, fotos.js, panel.js y buscar.js
for f in ('hilo.js', 'hilo.css', 'lugar.js', 'lugar.css', 'red3d.js', 'fotos.js', 'panel.js', 'panel.css', 'buscar.js', 'puertas.js', 'aldia.js'):
    if (R / 'beta' / f).exists():
        h = (R / 'beta' / f).read_text(encoding='utf8').replace('../../motor/beta/', '../../motor/')   # la oficial usa los íconos del motor oficial
        if f.endswith('.css'): h = sin_cartel(h, f)
        if '/beta/' in h.replace('../../olumi/beta/', '').replace("location.pathname.includes('/beta/')", ''): sys.exit('Quedó una ruta a una beta en ' + f)
        (R / 'app' / f).write_text(h, encoding='utf8')
# las herramientas (Ondi Scanner, Wifi, Cámaras) desde el 14/12 son páginas propias en ondi/herr/ y van en un iframe:
# el herramientas.js viejo ya no existe en la beta, así que se saca de la oficial
if (R / 'beta/herramientas.js').exists():
    h = (R / 'beta/herramientas.js').read_text(encoding='utf8').replace('../../motor/beta/', '../../motor/')
    if '/beta/' in h.replace('../../olumi/beta/', ''): sys.exit('Quedó una ruta a una beta en herramientas.js')
    (R / 'app/herramientas.js').write_text(h, encoding='utf8')
elif (R / 'app/herramientas.js').exists():
    (R / 'app/herramientas.js').unlink()
# lo nuevo de Cámaras, Wifi y Escaneo (ondi/herr-beta/, en prueba desde el 18/12) pasa con la app, que lo abre adentro. Lo sirven también las páginas públicas; los
# programas ya bajados llevan su propia copia y no cambian hasta que se arme una versión nueva (servidor/…/scanner)
HB, H = R / 'herr-beta', R / 'herr'
for f in sorted(x for x in HB.rglob('*') if x.is_file() and x.name != 'LEEME.md'):
    d = H / f.relative_to(HB); d.parent.mkdir(parents=True, exist_ok=True); b = f.read_bytes()
    if f.suffix in ('.js', '.html', '.css') and re.search(rb'herr-beta|motor/beta/', b): sys.exit('Quedó una ruta a la beta en herr-beta/' + str(f.relative_to(HB)))
    if not d.exists() or d.read_bytes() != b: d.write_bytes(b)
for d in sorted(x for x in H.rglob('*') if x.is_file()):
    if not (HB / d.relative_to(H)).exists(): d.unlink(); print('  se borra de las herramientas (ya no está en prueba):', d.relative_to(H))
# el QR de un equipo (…~…) y «Mandar a Ondi» del programa ya los entiende la oficial
r = (R / 'r/index.html').read_text(encoding='utf8')
r = r.replace("if (/~/.test(q)) DESTINO = '/ondi/beta/';\n", '').replace("SCANNER = '/ondi/beta/?scanner=1", "SCANNER = '/ondi/app/?scanner=1").replace(" El de un equipo, /ondi/r/?<cliente>.<rack>~<equipo> (o ~<código> si no está en un rack):\n// eso lo entiende la beta; cuando pase a la oficial, sacar la línea de la «~».", " El de un equipo, /ondi/r/?<cliente>.<rack>~<equipo> (o ~<código> si no está en un rack).")
(R / 'r/index.html').write_text(r, encoding='utf8')
shutil.copytree(R / 'beta/i18n', R / 'app/i18n', dirs_exist_ok=True)  # diccionarios de idiomas.js
shutil.copytree(R / 'beta/escenas', R / 'app/escenas', dirs_exist_ok=True)  # la demostración del parque lee escenas/sim-parque.json al lado de la app (faltaba: en la oficial la simulación del parque fallaba)
sw = (R / 'app/sw.js').read_text(encoding='utf8'); sw, k = re.subn(r"const CACHE = 'ondi-app-v\d+'", "const CACHE = 'ondi-app-v%d'" % n, sw)
if k != 1: sys.exit('No encontré la caché en sw.js')
(R / 'app/sw.js').write_text(sw, encoding='utf8')
(R / 'app/version.json').write_text(json.dumps({'fecha': datetime.date.today().isoformat(), 'cache': 'ondi-app-v%d' % n}) + '\n', encoding='utf8')
# todo lo que la app pide al lado suyo tiene que estar: el 25/12 faltaba puertas.js (nuevo en la beta) y la maqueta de la oficial no abría
falta = set()
for f in [R / 'app/index.html', *(R / 'app').glob('*.js'), *(R / 'app').glob('*.css')]:
    for u in re.findall(r'''(?:from |import\(|import |src=|href=|url\()['"]?((?:\.\.?/)*[\w./-]+\.(?:js|css|json|webp|png|svg|woff2|webmanifest))[?'")]''', f.read_text(encoding='utf8')):
        if not u.startswith('/') and not (f.parent / u).exists(): falta.add(f'{f.name} pide {u}')
if falta: sys.exit('Falta en la oficial: ' + ' · '.join(sorted(falta)))
print('Ondi oficial armada desde la beta · caché ondi-app-v%d · motor v%s' % (n, m.group(1)))
