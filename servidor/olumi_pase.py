#!/usr/bin/env python3
"""Pase de Olumi: arma la app de los clientes (olumi/app/) a partir de la beta (olumi/beta/).

Uso, desde la raíz del repositorio:  python3 servidor/olumi_pase.py VERSION CACHE      (por ejemplo: 1.61 57)
Solo con el «sí» de Christian. olumi/app/ NO se edita a mano: se arma con este guion (y la demo con servidor/olumi_demo.py).

Qué cambia de la beta a la app (el index es el mismo: la app se da cuenta sola de que es la beta por la dirección /beta/):
- index.html: la versión que se informa (errores y «Escribirle a Unity Tech») y las llaves (abajo): tercerizadas, avisos por WhatsApp y cobro en el portal.
- sw.js: su propia caché (olumi-app-vNN) y borra solo las copias viejas de la app.
- manifest.webmanifest: «Olumi» (la beta dice «Olumi · pruebas»).
- version.json: versión, fecha y caché.
- No van a clientes: demo-cliente.html ni demo-relevar.html (las demos con datos inventados) ni avatares.html (el taller de avatares).
- El resto (oficina.html, config.js, motor/, 3d/, lib/, vendor/, i18n/, íconos) va igual; lo que la beta ya no tiene se borra de la app.
"""
import datetime, json, pathlib, re, shutil, sys
from partir import NUESTRO, partir

# LLAVE de las empresas tercerizadas (Técnicos › Tercerizadas, «Mandar a», partes diarios, foto y GPS del subcontratista y sus
# automatizaciones). Prendida el 17/12/2026: servidor/supabase/tercerizadas-1.61.sql ya está aplicado en la base (con el sí de Christian, 09:57).
# Para prenderla: aplicar ese SQL, poner True acá y volver a correr el pase con una caché nueva.
TERCERIZADAS = True
# LLAVE de los avisos automáticos de la visita por WhatsApp (1.63: «Salí para allá», llegó y terminó, función wa-aviso). Apagada el 20/12/2026:
# Christian pausó todo el WhatsApp → Olumi (19/12). Apagada, la app no llama nunca a wa-aviso, Ajustes los muestra sin poder prenderlos
# («falta activarlos») y el técnico avisa a mano como siempre. Para prenderla: el sí de Christian, poner True y volver a correr el pase.
WA_AVISOS = False
# LLAVE del cobro en el portal con Mercado Pago (1.65). Apagada hasta cargar en el servidor las claves MP_COBROS_* («ut clave») y probarlo:
# apagada, el portal no muestra «Pagar» ni «Pagar la seña» (muestra los datos para transferir), no hay «Link de pago» y Ajustes › Cobros
# dice que se está terminando de instalar. Para prenderla: cargar las claves, poner True y volver a correr el pase con una caché nueva.
# Prendida el 20/12/2026: claves MP_COBROS_* cargadas el 19/12 23:34 y probadas contra Mercado Pago (Christian 20/12 12:03: «pasa todo al cliente si»).
COBRO_PORTAL = True
# LLAVE de la jornada del técnico (1.67: «Empezar mi día» / «Terminar mi día», revisión del vehículo, colección 'jornadas'). Apagada hasta que
# Christian elija la versión (A «En Mi día» o B «Pantalla de arranque»: JRN_VER en la beta) y se aplique servidor/supabase/jornadas-1.67.sql.
# Apagada, en la app no aparece nada de la jornada (ni en Mi día ni en Ajustes). Para prenderla: lo de antes, poner True y volver a correr el pase.
# Prendida el 20/12/2026: jornadas-1.67.sql aplicado; las dos versiones quedan, con «Tarjeta en Mi día» predeterminada (Christian 20/12 11:34 y 12:03).
JORNADA = True
# LLAVE de la página partida (22/12/2026, servidor/partir.py): el código y los estilos salen de la página a archivos con nombre propio, que se
# bajan una sola vez por versión. Medido: abrir otra vez baja 20 KB en vez de 730 y con señal floja tarda 1 s en vez de 4,5. La persona no nota
# otra cosa. Hace falta esbuild (npm i -g esbuild). Prendida el 23/12/2026 con la 1.67a (Christian 02:22: «pasalas si»). La 1.67a es la 1.67 más
# cuatro cosas de la beta (PC viejas, Observaciones, íconos y esto): los relevamientos (1.68) siguen en la beta.
PARTIR = True

R = pathlib.Path(__file__).resolve().parent.parent / 'olumi'
B, A = R / 'beta', R / 'app'
if len(sys.argv) != 3 or not re.fullmatch(r'\d+\.\d+[a-z]?', sys.argv[1]) or not sys.argv[2].isdigit(): sys.exit(__doc__)
VER, N = sys.argv[1], int(sys.argv[2])
NO_VAN = {'rapida.html', 'demo-cliente.html', 'demo-relevar.html', 'demo-gestion.html', 'avatares.html', 'sw.js', 'manifest.webmanifest', 'version.json', 'index.html'}

s = (B / 'index.html').read_text(encoding='utf8')
def rep(a, b, n=1):
    global s
    if s.count(a) != n: sys.exit(f'index.html: esperaba {n} vez/veces y encontré {s.count(a)}: {a[:80]}')
    s = s.replace(a, b)
def sub(pat, b, n=1):
    global s
    s, k = re.subn(pat, b, s)
    if k != n: sys.exit(f'index.html: esperaba {n} vez/veces y encontré {k}: {pat[:80]}')

# la versión que la app informa
sub(r"const ERR=\{n:0,v:new Map\(\),ver:'[\w.]+'", f"const ERR={{n:0,v:new Map(),ver:'{VER}'")
sub(r"const AY=\{ver:'[\w.]+'", f"const AY={{ver:'{VER}'")

# tercerizadas: con la llave apagada no se cargan sus datos, no hay pestaña ni botones, el subcontratista trabaja como antes
# (Llegué / Terminar y su parte del día de siempre) y las dos automatizaciones de tercerizadas no aparecen. Lo demás de Operación queda.
rep("COLS.push('tercerizadas','partes');", f"const TERCERIZADAS={'true' if TERCERIZADAS else 'false'};   // llave: la pone servidor/olumi_pase.py (apagada hasta aplicar tercerizadas-1.61.sql)\nif(TERCERIZADAS)COLS.push('tercerizadas','partes');")
rep("const canTz=()=>isLead()&&!readonly;", "const canTz=()=>TERCERIZADAS&&isLead()&&!readonly;")
rep("const esSub=()=>ROLE==='subcontratista';", "const esSub=()=>TERCERIZADAS&&ROLE==='subcontratista';")
rep("['actividades','trabajos','tickets','tercerizadas','partes'].every(c=>liveCol(c).loaded)", "['actividades','trabajos','tickets',...(TERCERIZADAS?['tercerizadas','partes']:[])].every(c=>liveCol(c).loaded)")
sub(r"\$\{(fila\('papeles',[^\n]*?\))\}\n", r"${TERCERIZADAS?\1:''}\n")
sub(r"\$\{(fila\('parte',[^\n]*?\))\}`;", r"${TERCERIZADAS?\1:''}`;")
rep("<h2>Por técnico, cuadrilla o tercerizada</h2>", "<h2>${TERCERIZADAS?'Por técnico, cuadrilla o tercerizada':'Por técnico o cuadrilla'}</h2>")

# avisos automáticos por WhatsApp (1.63): con la llave apagada no sale ninguno; el aviso a mano (abrir WhatsApp o copiar) queda igual
rep("const waAuto=k=>waApi()&&", f"const WA_AVISOS={'true' if WA_AVISOS else 'false'};   // llave: la pone servidor/olumi_pase.py (WhatsApp → Olumi en pausa)\nconst waAuto=k=>WA_AVISOS&&waApi()&&")
rep("async function waAviso(id,k,eta,min){const j=D.trabajos[id];if(!j||", "async function waAviso(id,k,eta,min){const j=D.trabajos[id];if(!WA_AVISOS||!j||")
rep("api=waApi(),co=CFG.nombre||'tu empresa';", "api=WA_AVISOS&&waApi(),co=CFG.nombre||'tu empresa';")
rep("'Necesitan el WhatsApp de la empresa conectado (WhatsApp automático, en tu plan). Mientras tanto, el técnico le avisa a mano con un toque cuando sale.'",
    "(WA_AVISOS?'Necesitan el WhatsApp de la empresa conectado (WhatsApp automático, en tu plan). Mientras tanto, el técnico le avisa a mano con un toque cuando sale.':'Todavía no salen solos: falta activarlos. Mientras tanto, el técnico le avisa a mano con un toque cuando sale.')")

# cobro en el portal (1.65): con la llave apagada no hay botón de pago (el portal muestra los datos para transferir) ni conexión en Ajustes
rep("const mpOn=()=>!NATIVE&&", f"const COBRO_PORTAL={'true' if COBRO_PORTAL else 'false'};   // llave: la pone servidor/olumi_pase.py (faltan las claves MP_COBROS_*)\nconst mpOn=()=>COBRO_PORTAL&&!NATIVE&&")
rep("const on=mpOn(),c=CFG.mpCobros||{},E=L65.est;", "const on=mpOn(),c=CFG.mpCobros||{},E=COBRO_PORTAL?L65.est:{falta:true};")

# jornada del técnico (1.67): con la llave apagada no aparece (los datos de la colección igual se cargan, vacíos)
rep("const jrnOn=()=>true;", f"const jrnOn=()=>{'true' if JORNADA else 'false'};")

# ninguna ruta a la beta (las pruebas de /beta/ en la dirección son de la app y quedan)
raro = re.findall(r"""["'(`][^"'(`\s]*\bbeta/[^"'`)\s]*""", s)
if raro: sys.exit(f'index.html: quedó una ruta a la beta: {raro[:3]}')

# copia de todo lo demás (lo que la beta ya no tiene, se borra de la app)
def copiar(src, dst):
    for f in sorted(src.iterdir()):
        if src == B and (f.name in NO_VAN or NUESTRO.fullmatch(f.name)): continue   # rapida.html y sus archivos: la beta partida, para probar
        d = dst / f.name
        if f.is_dir(): d.mkdir(exist_ok=True); copiar(f, d)
        elif not d.exists() or d.read_bytes() != f.read_bytes(): shutil.copyfile(f, d)
    for d in sorted(dst.iterdir()):
        if dst == A and d.name in NO_VAN:
            if d.name in ('demo-cliente.html', 'demo-relevar.html', 'demo-gestion.html', 'avatares.html'): d.unlink()
            continue
        if (src / d.name).exists() or dst == A and NUESTRO.fullmatch(d.name): continue
        print('  se borra de la app (ya no está en la beta):', d.relative_to(R)); shutil.rmtree(d) if d.is_dir() else d.unlink()
copiar(B, A)
for f in sorted((A / 'motor').iterdir()): f.write_text(f.read_text(encoding='utf8').replace('/motor/beta/', '/motor/'), encoding='utf8')   # la puerta: la beta abre el motor beta y los clientes, el oficial
for f in ('oficina.html',) + tuple(str(p.relative_to(A)) for p in (A / 'motor').rglob('*.html')):
    t = (A / f).read_text(encoding='utf8')
    if re.search(r"""["'(`][^"'(`\s]*\.\./(?:\.\./)*olumi/beta/""", t): sys.exit(f'{f}: quedó una ruta a la beta')
# la página partida: quedan también los archivos de la versión anterior, para quien justo la tenga abierta durante el cambio
antes = set(NUESTRO.findall((A / 'index.html').read_text(encoding='utf8')))
s, partes = partir(s) if PARTIR else (s, {})
for n, t in partes.items(): (A / n).write_text(t, encoding='utf8')
for f in A.iterdir():
    if NUESTRO.fullmatch(f.name) and f.name not in antes | set(partes): f.unlink()
(A / 'index.html').write_text(s, encoding='utf8')

sw = (B / 'sw.js').read_text(encoding='utf8')
sw, k1 = re.subn(r"const CACHE = 'olumi-beta-v\d+'", f"const CACHE = 'olumi-app-v{N}'", sw)
sw, k2 = re.subn(r"k\.startsWith\('olumi-beta-'\)", "k.startsWith('olumi-app-')", sw)
if (k1, k2) != (1, 1): sys.exit('sw.js: no encontré la caché de la beta')
sw = sw.replace('En el mismo dominio viven la Olumi oficial, Ondi y Kliva', 'En el mismo dominio viven la beta, Ondi y Kliva').replace('cada actualización de la beta les borraba', 'cada actualización de Olumi les borraba')
if partes:   # se guardan al instalar y se usan siempre del equipo: su nombre cambia con el contenido
    for a, b in (('const SHELL = [', 'const SHELL = [' + ''.join(f"'{n}?v=1', " for n in partes)), (r'/^\/olumi\/\w+\/(3d|lib)\//', r'/^\/olumi\/app\/((3d|lib)\/|(app|estilo)\d?-[0-9a-f]{8}\.(js|css)$)/')):
        if sw.count(a) != 1: sys.exit(f'sw.js: no encontré {a}')
        sw = sw.replace(a, b)
(A / 'sw.js').write_text(sw, encoding='utf8')

m = json.loads((B / 'manifest.webmanifest').read_text(encoding='utf8')); m.update(name='Olumi', short_name='Olumi')
(A / 'manifest.webmanifest').write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
(A / 'version.json').write_text(json.dumps({'version': VER, 'fecha': datetime.date.today().isoformat(), 'cache': f'olumi-app-v{N}'}) + '\n', encoding='utf8')
print(f'Olumi {VER} para clientes armada desde la beta · caché olumi-app-v{N} · tercerizadas {"prendidas" if TERCERIZADAS else "apagadas"}'
      f' · avisos por WhatsApp {"prendidos" if WA_AVISOS else "apagados"} · cobro en el portal {"prendido" if COBRO_PORTAL else "apagado"}')

# la demo (olumi/beta/demo-cliente.html) se vuelve a armar con la beta de hoy
import subprocess; subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name('olumi_demo.py'))], check=True)
